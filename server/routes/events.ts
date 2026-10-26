import { Router, type Request, type Response } from "express";
import { AppDataSource } from "../data-source";
import { Event } from "../entities/Event";
import {
  EventRegistration,
  RegistrationStatus,
} from "../entities/EventRegistration";
import { User } from "../entities/User";
import { authenticate, type AuthenticatedRequest } from "../middleware/auth";
import { sendEmail } from "../utils/mailer";

const router = Router();
const PAGE_SIZE = 10;

function parsePositiveInteger(value: unknown, fallback: number): number | null {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

async function getSeatCounts(
  eventIds: number[],
  manager = AppDataSource.manager,
): Promise<Map<number, number>> {
  if (eventIds.length === 0) return new Map();

  const rows = await manager
    .getRepository(EventRegistration)
    .createQueryBuilder("registration")
    .select("registration.event_id", "eventId")
    .addSelect("COUNT(*)", "count")
    .where("registration.event_id IN (:...eventIds)", { eventIds })
    .andWhere("registration.status = :status", {
      status: RegistrationStatus.CONFIRMED,
    })
    .groupBy("registration.event_id")
    .getRawMany<{ eventId: number | string; count: number | string }>();

  return new Map(rows.map((row) => [Number(row.eventId), Number(row.count)]));
}

function eventSummary(event: Event, seatsTaken: number) {
  return {
    id: event.event_id,
    title: event.title,
    description: event.description,
    date: event.date,
    venue: event.venue,
    category: event.category,
    capacity: event.capacity,
    registrationDeadline: event.registration_deadline,
    bannerUrl: event.banner_url,
    seatsTaken,
    seatsLeft: Math.max(0, event.capacity - seatsTaken),
    organizer: {
      id: event.organizer.user_id,
      name: event.organizer.name,
    },
  };
}

async function sendRegistrationEmail(
  recipient: string,
  recipientName: string,
  event: Event,
  status: RegistrationStatus,
): Promise<void> {
  const date = new Date(event.date).toLocaleString("en", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "UTC",
  });
  const subject =
    status === RegistrationStatus.CONFIRMED
      ? `Registration confirmed: ${event.title}`
      : `You are on the waitlist: ${event.title}`;
  const statusText =
    status === RegistrationStatus.CONFIRMED ? "confirmed" : "waitlisted";
  const html = `
    <div style="font-family: Arial, sans-serif; padding: 20px;">
      <h2>Event registration ${statusText}</h2>
      <p>Hello ${escapeHtml(recipientName)},</p>
      <p>Your registration for <strong>${escapeHtml(event.title)}</strong> is ${statusText}.</p>
      <ul>
        <li><strong>Date:</strong> ${escapeHtml(date)} UTC</li>
        <li><strong>Venue:</strong> ${escapeHtml(event.venue)}</li>
        <li><strong>Category:</strong> ${escapeHtml(event.category)}</li>
        <li><strong>Organizer:</strong> ${escapeHtml(event.organizer?.name ?? "Event team")}</li>
      </ul>
      <p>${escapeHtml(event.description)}</p>
    </div>
  `;
  await sendEmail(recipient, subject, html);
}

router.get("/", async (req: Request, res: Response) => {
  const page = parsePositiveInteger(req.query.page, 1);
  if (page === null) {
    return res.status(400).json({ message: "Page must be a positive integer." });
  }

  const category =
    typeof req.query.category === "string" ? req.query.category.trim() : "";
  const date =
    typeof req.query.date === "string" ? req.query.date.trim() : "";
  if (date && !isValidDate(date)) {
    return res.status(400).json({ message: "Provide a valid date." });
  }
  const sort =
    req.query.sort === "date_desc" ? "DESC" : ("ASC" as const);

  try {
    const query = AppDataSource.getRepository(Event)
      .createQueryBuilder("event")
      .leftJoinAndSelect("event.organizer", "organizer");
    if (category) {
      query.andWhere("event.category = :category", { category });
    }
    if (date) {
      query.andWhere("DATE(event.date) = :date", { date });
    }

    const [events, total] = await query
      .orderBy("event.date", sort)
      .addOrderBy("event.event_id", "ASC")
      .skip((page - 1) * PAGE_SIZE)
      .take(PAGE_SIZE)
      .getManyAndCount();
    const counts = await getSeatCounts(events.map((event) => event.event_id));
    const categories = await AppDataSource.getRepository(Event)
      .createQueryBuilder("event")
      .select("DISTINCT event.category", "category")
      .orderBy("event.category", "ASC")
      .getRawMany<{ category: string }>();

    return res.status(200).json({
      events: events.map((event) =>
        eventSummary(event, counts.get(event.event_id) ?? 0),
      ),
      pagination: {
        page,
        pageSize: PAGE_SIZE,
        total,
        totalPages: Math.ceil(total / PAGE_SIZE),
      },
      categories: categories.map(({ category }) => category),
    });
  } catch (error) {
    console.error("List Events Error:", error);
    return res.status(500).json({ message: "Unable to load events." });
  }
});

router.get("/:id", async (req: Request<{ id: string }>, res: Response) => {
  const eventId = parsePositiveInteger(req.params.id, 0);
  if (!eventId) {
    return res.status(400).json({ message: "Event ID must be a positive integer." });
  }

  try {
    const event = await AppDataSource.getRepository(Event).findOne({
      where: { event_id: eventId },
      relations: { organizer: true },
    });
    if (!event) {
      return res.status(404).json({ message: "Event not found." });
    }
    const counts = await getSeatCounts([eventId]);
    return res
      .status(200)
      .json({ event: eventSummary(event, counts.get(eventId) ?? 0) });
  } catch (error) {
    console.error("Get Event Error:", error);
    return res.status(500).json({ message: "Unable to load this event." });
  }
});

router.post(
  "/:id/register",
  authenticate(["student"]),
  async (req: AuthenticatedRequest<{ id: string }>, res: Response) => {
    const eventId = parsePositiveInteger(req.params.id, 0);
    const userId = req.user?.userId;
    if (!eventId || !userId) {
      return res.status(400).json({ message: "A valid event is required." });
    }

    try {
      const result = await AppDataSource.transaction(async (manager) => {
        const eventRepository = manager.getRepository(Event);
        const event = await eventRepository.findOne({
          where: { event_id: eventId },
          lock: { mode: "pessimistic_write" },
        });
        if (!event) return { kind: "not-found" as const };
        if (event.registration_deadline.getTime() < Date.now()) {
          return { kind: "closed" as const };
        }

        const registrationRepository = manager.getRepository(EventRegistration);
        const existing = await registrationRepository.findOneBy({
          user_id: userId,
          event_id: eventId,
        });
        if (
          existing &&
          existing.status !== RegistrationStatus.CANCELLED
        ) {
          return { kind: "duplicate" as const };
        }

        const seatsTaken = await registrationRepository.countBy({
          event_id: eventId,
          status: RegistrationStatus.CONFIRMED,
        });
        const status =
          seatsTaken < event.capacity
            ? RegistrationStatus.CONFIRMED
            : RegistrationStatus.WAITLISTED;
        const user = await manager.getRepository(User).findOneBy({
          user_id: userId,
        });
        if (!user) return { kind: "user-not-found" as const };
        const organizer = await manager.getRepository(User).findOneBy({
          user_id: event.organizer_id,
        });
        if (!organizer) return { kind: "not-found" as const };
        event.organizer = organizer;

        if (existing) {
          existing.status = status;
          existing.registered_at = new Date();
          await registrationRepository.save(existing);
        } else {
          await registrationRepository.save(
            registrationRepository.create({
              user_id: userId,
              event_id: eventId,
              status,
            }),
          );
        }
        return { kind: "registered" as const, event, user, status };
      });

      if (result.kind === "not-found") {
        return res.status(404).json({ message: "Event not found." });
      }
      if (result.kind === "closed") {
        return res.status(409).json({ message: "Registration for this event is closed." });
      }
      if (result.kind === "duplicate") {
        return res.status(409).json({ message: "You are already registered for this event." });
      }
      if (result.kind === "user-not-found") {
        return res.status(401).json({ message: "Your account could not be found." });
      }

      let emailSent = true;
      try {
        await sendRegistrationEmail(
          result.user.email,
          result.user.name,
          result.event,
          result.status,
        );
      } catch (error) {
        emailSent = false;
        console.error("Event Registration Email Error:", error);
      }

      return res.status(201).json({
        message:
          result.status === RegistrationStatus.CONFIRMED
            ? "Your event registration is confirmed."
            : "The event is full. You have been added to the waitlist.",
        status: result.status,
        emailSent,
      });
    } catch (error) {
      console.error("Register for Event Error:", error);
      return res.status(500).json({ message: "Unable to register for this event." });
    }
  },
);

export const myRegistrationsRouter = Router();

myRegistrationsRouter.get(
  "/",
  authenticate(),
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ message: "Authentication is required." });
    }

    try {
      const registrations = await AppDataSource.getRepository(EventRegistration)
        .createQueryBuilder("registration")
        .leftJoinAndSelect("registration.event", "event")
        .leftJoinAndSelect("event.organizer", "organizer")
        .where("registration.user_id = :userId", { userId })
        .orderBy("event.date", "ASC")
        .addOrderBy("registration.registered_at", "DESC")
        .getMany();
      const counts = await getSeatCounts(
        [...new Set(registrations.map((registration) => registration.event_id))],
      );

      return res.status(200).json({
        registrations: registrations.map((registration) => ({
          id: registration.reg_id,
          status: registration.status,
          registeredAt: registration.registered_at,
          event: eventSummary(
            registration.event,
            counts.get(registration.event_id) ?? 0,
          ),
        })),
      });
    } catch (error) {
      console.error("List My Registrations Error:", error);
      return res
        .status(500)
        .json({ message: "Unable to load your registrations." });
    }
  },
);

export const registrationsRouter = Router();

registrationsRouter.delete(
  "/:id",
  authenticate(),
  async (req: AuthenticatedRequest<{ id: string }>, res: Response) => {
    const registrationId = parsePositiveInteger(req.params.id, 0);
    const userId = req.user?.userId;
    if (!registrationId || !userId) {
      return res
        .status(400)
        .json({ message: "A valid registration is required." });
    }

    try {
      const registrationRepository =
        AppDataSource.getRepository(EventRegistration);
      const registrationSnapshot = await registrationRepository.findOneBy({
        reg_id: registrationId,
        user_id: userId,
      });
      if (!registrationSnapshot) {
        return res.status(404).json({ message: "Registration not found." });
      }

      const result = await AppDataSource.transaction(async (manager) => {
        const event = await manager.getRepository(Event).findOne({
          where: { event_id: registrationSnapshot.event_id },
          lock: { mode: "pessimistic_write" },
        });
        if (!event) return { kind: "event-not-found" as const };

        const repository = manager.getRepository(EventRegistration);
        const registration = await repository.findOneBy({
          reg_id: registrationId,
          user_id: userId,
        });
        if (!registration) return { kind: "not-found" as const };
        if (registration.status === RegistrationStatus.CANCELLED) {
          return { kind: "already-cancelled" as const };
        }

        const wasConfirmed =
          registration.status === RegistrationStatus.CONFIRMED;
        registration.status = RegistrationStatus.CANCELLED;
        await repository.save(registration);

        let promoted: { email: string; name: string } | null = null;
        if (wasConfirmed) {
          const nextInLine = await repository
            .createQueryBuilder("registration")
            .innerJoinAndSelect("registration.user", "user")
            .where("registration.event_id = :eventId", {
              eventId: event.event_id,
            })
            .andWhere("registration.status = :status", {
              status: RegistrationStatus.WAITLISTED,
            })
            .orderBy("registration.registered_at", "ASC")
            .addOrderBy("registration.reg_id", "ASC")
            .setLock("pessimistic_write")
            .getOne();
          if (nextInLine) {
            nextInLine.status = RegistrationStatus.CONFIRMED;
            await repository.save(nextInLine);
            promoted = {
              email: nextInLine.user.email,
              name: nextInLine.user.name,
            };
          }
        }

        return { kind: "cancelled" as const, event, promoted };
      });

      if (result.kind === "event-not-found" || result.kind === "not-found") {
        return res.status(404).json({ message: "Registration not found." });
      }
      if (result.kind === "already-cancelled") {
        return res
          .status(409)
          .json({ message: "This registration is already cancelled." });
      }

      let promotionEmailSent = true;
      if (result.promoted) {
        try {
          const eventWithOrganizer = await AppDataSource.getRepository(Event)
            .findOne({
              where: { event_id: result.event.event_id },
              relations: { organizer: true },
            });
          if (eventWithOrganizer) {
            await sendRegistrationEmail(
              result.promoted.email,
              result.promoted.name,
              eventWithOrganizer,
              RegistrationStatus.CONFIRMED,
            );
          }
        } catch (error) {
          promotionEmailSent = false;
          console.error("Waitlist Promotion Email Error:", error);
        }
      }

      return res.status(200).json({
        message: result.promoted
          ? "Registration cancelled and the next waitlisted attendee was confirmed."
          : "Registration cancelled.",
        promoted: Boolean(result.promoted),
        promotionEmailSent,
      });
    } catch (error) {
      console.error("Cancel Registration Error:", error);
      return res
        .status(500)
        .json({ message: "Unable to cancel this registration." });
    }
  },
);

export default router;
