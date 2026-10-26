import { Router, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { AppDataSource } from "../data-source";
import { AlumniProfile } from "../entities/AlumniProfile";
import { Event } from "../entities/Event";
import { EventRegistration } from "../entities/EventRegistration";
import { User, UserRole } from "../entities/User";
import { authenticate, type AuthenticatedRequest } from "../middleware/auth";
import { sendEmail } from "../utils/mailer";

const router = Router();
router.use(authenticate(["admin"]));
const bannerDirectory = path.resolve(process.cwd(), "uploads", "events");
fs.mkdirSync(bannerDirectory, { recursive: true });
const bannerExtensions: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};
const bannerUpload = multer({
  storage: multer.diskStorage({
    destination: bannerDirectory,
    filename: (_req, file, callback) => {
      const extension = bannerExtensions[file.mimetype];
      callback(
        extension ? null : new Error("Only JPEG, PNG, and WebP images are allowed."),
        `event-${Date.now()}${extension ?? ""}`,
      );
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    callback(null, Object.hasOwn(bannerExtensions, file.mimetype));
  },
});

function csvCell(value: unknown): string {
  let text = value instanceof Date ? value.toISOString() : String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

router.get("/stats", async (_req, res: Response) => {
  try {
    const [users, events, registrations, alumni] = await Promise.all([
      AppDataSource.getRepository(User).count(),
      AppDataSource.getRepository(Event).count(),
      AppDataSource.getRepository(EventRegistration).count(),
      AppDataSource.getRepository(AlumniProfile)
        .createQueryBuilder("profile")
        .innerJoin("profile.user", "user")
        .where("profile.is_approved = :approved", { approved: true })
        .andWhere("user.is_active = :active", { active: true })
        .andWhere("user.role = :role", { role: UserRole.ALUMNI })
        .getCount(),
    ]);
    return res.status(200).json({ users, events, registrations, activeAlumni: alumni });
  } catch (error) {
    console.error("Admin Stats Error:", error);
    return res.status(500).json({ message: "Unable to load dashboard statistics." });
  }
});

router.get("/events", async (_req, res: Response) => {
  try {
    const events = await AppDataSource.getRepository(Event)
      .createQueryBuilder("event")
      .leftJoinAndSelect("event.organizer", "organizer")
      .orderBy("event.date", "DESC")
      .getMany();
    return res.status(200).json({
      events: events.map((event) => ({
        id: event.event_id,
        title: event.title,
        description: event.description,
        date: event.date,
        venue: event.venue,
        capacity: event.capacity,
        category: event.category,
        registrationDeadline: event.registration_deadline,
        bannerUrl: event.banner_url,
        organizerId: event.organizer_id,
      })),
    });
  } catch (error) {
    console.error("Admin List Events Error:", error);
    return res.status(500).json({ message: "Unable to load events for management." });
  }
});

function validateEvent(input: Record<string, unknown>) {
  const capacity = Number(input.capacity);
  const date = typeof input.date === "string" ? new Date(input.date) : null;
  const deadline =
    typeof input.registrationDeadline === "string"
      ? new Date(input.registrationDeadline)
      : null;
  const bannerUrl =
    typeof input.bannerUrl === "string" ? input.bannerUrl.trim() : "";
  if (
    typeof input.title !== "string" ||
    input.title.trim().length < 3 ||
    input.title.trim().length > 200 ||
    typeof input.description !== "string" ||
    input.description.trim().length < 10 ||
    typeof input.venue !== "string" ||
    input.venue.trim().length < 2 ||
    typeof input.category !== "string" ||
    input.category.trim().length < 2 ||
    !Number.isSafeInteger(capacity) ||
    capacity < 1 ||
    !date ||
    Number.isNaN(date.getTime()) ||
    !deadline ||
    Number.isNaN(deadline.getTime()) ||
    (bannerUrl.length > 0 &&
      !(
        /^https:\/\//i.test(bannerUrl) ||
        /^\/uploads\/events\/[a-zA-Z0-9._-]+$/.test(bannerUrl)
      ))
  ) {
    return null;
  }
  return {
    title: input.title.trim(),
    description: input.description.trim(),
    venue: input.venue.trim(),
    category: input.category.trim(),
    capacity,
    date,
    registration_deadline: deadline,
    banner_url: bannerUrl ? bannerUrl.slice(0, 2048) : null,
  };
}

router.post("/events", async (req: AuthenticatedRequest, res: Response) => {
  const values = validateEvent(req.body ?? {});
  if (!values) return res.status(400).json({ message: "Provide valid event details." });
  try {
    const event = AppDataSource.getRepository(Event).create({
      ...values,
      organizer_id: req.user!.userId,
    });
    await AppDataSource.getRepository(Event).save(event);
    return res.status(201).json({ message: "Event created.", id: event.event_id });
  } catch (error) {
    console.error("Admin Create Event Error:", error);
    return res.status(500).json({ message: "Unable to create the event." });
  }
});

router.put(
  "/events/:id",
  async (req: AuthenticatedRequest<{ id: string }>, res: Response) => {
    const eventId = Number(req.params.id);
    const values = validateEvent(req.body ?? {});
    if (!Number.isSafeInteger(eventId) || eventId < 1 || !values) {
      return res.status(400).json({ message: "Provide a valid event and event details." });
    }
    try {
      const repository = AppDataSource.getRepository(Event);
      const event = await repository.findOneBy({ event_id: eventId });
      if (!event) return res.status(404).json({ message: "Event not found." });
      Object.assign(event, values);
      await repository.save(event);
      return res.status(200).json({ message: "Event updated.", id: event.event_id });
    } catch (error) {
      console.error("Admin Update Event Error:", error);
      return res.status(500).json({ message: "Unable to update the event." });
    }
  },
);

router.put(
  "/events/:id/banner",
  bannerUpload.single("banner"),
  async (req: AuthenticatedRequest<{ id: string }>, res: Response) => {
    const eventId = Number(req.params.id);
    if (!Number.isSafeInteger(eventId) || eventId < 1) {
      if (req.file) await fs.promises.unlink(req.file.path);
      return res.status(400).json({ message: "Provide a valid event identifier." });
    }
    if (!req.file) {
      return res.status(400).json({ message: "Select a JPEG, PNG, or WebP image under 5 MB." });
    }
    try {
      const repository = AppDataSource.getRepository(Event);
      const event = await repository.findOneBy({ event_id: eventId });
      if (!event) {
        await fs.promises.unlink(req.file.path);
        return res.status(404).json({ message: "Event not found." });
      }
      event.banner_url = `${(process.env.API_URL || "http://localhost:5000").replace(/\/+$/, "")}/uploads/events/${req.file.filename}`;
      await repository.save(event);
      return res.status(200).json({ message: "Event banner uploaded.", bannerUrl: event.banner_url });
    } catch (error) {
      await fs.promises.unlink(req.file.path).catch((unlinkError: unknown) => {
        console.error("Failed to clean up an unsuccessful event banner:", unlinkError);
      });
      console.error("Admin Upload Event Banner Error:", error);
      return res.status(500).json({ message: "Unable to upload the event banner." });
    }
  },
);

router.delete(
  "/events/:id",
  async (req: AuthenticatedRequest<{ id: string }>, res: Response) => {
    const eventId = Number(req.params.id);
    if (!Number.isSafeInteger(eventId) || eventId < 1) {
      return res.status(400).json({ message: "Provide a valid event identifier." });
    }
    try {
      const result = await AppDataSource.getRepository(Event).delete(eventId);
      if (!result.affected) return res.status(404).json({ message: "Event not found." });
      return res.status(200).json({ message: "Event deleted." });
    } catch (error) {
      console.error("Admin Delete Event Error:", error);
      return res.status(500).json({ message: "Unable to delete the event." });
    }
  },
);

router.get("/users", async (req, res: Response) => {
  const search = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
  try {
    const query = AppDataSource.getRepository(User).createQueryBuilder("user");
    if (search) {
      query.where("(user.name LIKE :search OR user.email LIKE :search)", {
        search: `%${search}%`,
      });
    }
    const users = await query
      .select([
        "user.user_id AS id",
        "user.name AS name",
        "user.email AS email",
        "user.role AS role",
        "user.is_active AS isActive",
        "user.is_verified AS isVerified",
      ])
      .orderBy("user.name", "ASC")
      .take(100)
      .getRawMany();
    return res.status(200).json({ users });
  } catch (error) {
    console.error("Admin List Users Error:", error);
    return res.status(500).json({ message: "Unable to load users." });
  }
});

router.put(
  "/users/:id",
  async (req: AuthenticatedRequest<{ id: string }>, res: Response) => {
    const userId = Number(req.params.id);
    const { role, isActive } = req.body ?? {};
    if (
      !Number.isSafeInteger(userId) ||
      userId < 1 ||
      !Object.values(UserRole).includes(role) ||
      typeof isActive !== "boolean"
    ) {
      return res.status(400).json({ message: "Provide a valid role and account status." });
    }
    if (userId === req.user!.userId && (role !== UserRole.ADMIN || !isActive)) {
      return res.status(400).json({ message: "You cannot demote or suspend your own admin account." });
    }
    try {
      const repository = AppDataSource.getRepository(User);
      const user = await repository.findOneBy({ user_id: userId });
      if (!user) return res.status(404).json({ message: "User not found." });
      if (role === UserRole.ALUMNI) {
        const alumniProfile = await AppDataSource.getRepository(AlumniProfile).findOneBy({
          user_id: userId,
        });
        if (!alumniProfile) {
          return res.status(409).json({
            message: "A complete alumni profile is required before assigning the alumni role.",
          });
        }
      }
      user.role = role;
      if (role !== UserRole.ALUMNI) {
        const alumniProfile = await AppDataSource.getRepository(AlumniProfile).findOneBy({
          user_id: userId,
        });
        if (alumniProfile) {
          alumniProfile.is_approved = false;
          await AppDataSource.getRepository(AlumniProfile).save(alumniProfile);
        }
      }
      user.is_active = isActive;
      await repository.save(user);
      return res.status(200).json({ message: "User account updated." });
    } catch (error) {
      console.error("Admin Update User Error:", error);
      return res.status(500).json({ message: "Unable to update the user." });
    }
  },
);

router.get("/alumni", async (_req, res: Response) => {
  try {
    const profiles = await AppDataSource.getRepository(AlumniProfile)
      .createQueryBuilder("profile")
      .innerJoinAndSelect("profile.user", "user")
      .orderBy("profile.is_approved", "ASC")
      .addOrderBy("user.name", "ASC")
      .getMany();
    return res.status(200).json({
      alumni: profiles.map((profile) => ({
        userId: profile.user_id,
        name: profile.user.name,
        email: profile.user.email,
        graduationYear: profile.graduation_year,
        degree: profile.degree,
        isApproved: profile.is_approved,
      })),
    });
  } catch (error) {
    console.error("Admin List Alumni Error:", error);
    return res.status(500).json({ message: "Unable to load alumni approvals." });
  }
});

router.put(
  "/alumni/:userId/approval",
  async (req: AuthenticatedRequest<{ userId: string }>, res: Response) => {
    const userId = Number(req.params.userId);
    const { isApproved } = req.body ?? {};
    if (!Number.isSafeInteger(userId) || userId < 1 || typeof isApproved !== "boolean") {
      return res.status(400).json({ message: "Provide a valid alumni approval status." });
    }
    try {
      const repository = AppDataSource.getRepository(AlumniProfile);
      const profile = await repository.findOneBy({ user_id: userId });
      if (!profile) return res.status(404).json({ message: "Alumni profile not found." });
      profile.is_approved = isApproved;
      await repository.save(profile);
      return res.status(200).json({ message: isApproved ? "Alumni approved." : "Alumni approval revoked." });
    } catch (error) {
      console.error("Admin Update Alumni Approval Error:", error);
      return res.status(500).json({ message: "Unable to update alumni approval." });
    }
  },
);

router.get(
  "/events/:id/registrations.csv",
  async (req: AuthenticatedRequest<{ id: string }>, res: Response) => {
    const eventId = Number(req.params.id);
    if (!Number.isSafeInteger(eventId) || eventId < 1) {
      return res.status(400).json({ message: "Provide a valid event identifier." });
    }
    try {
      const rows = await AppDataSource.getRepository(EventRegistration)
        .createQueryBuilder("registration")
        .innerJoin("users", "user", "user.user_id = registration.user_id")
        .select([
          "user.name AS name",
          "user.email AS email",
          "registration.registered_at AS registeredAt",
          "registration.status AS status",
        ])
        .where("registration.event_id = :eventId", { eventId })
        .orderBy("registration.registered_at", "ASC")
        .getRawMany();
      const header = ["name", "email", "registeredAt", "status"].join(",");
      const csv = [header, ...rows.map((row) => [row.name, row.email, row.registeredAt, row.status].map(csvCell).join(","))].join("\r\n");
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="event-${eventId}-registrations.csv"`);
      return res.status(200).send(csv);
    } catch (error) {
      console.error("Admin Export Registrations Error:", error);
      return res.status(500).json({ message: "Unable to export registrations." });
    }
  },
);

router.post(
  "/events/:id/notify",
  async (req: AuthenticatedRequest<{ id: string }>, res: Response) => {
    const eventId = Number(req.params.id);
    const { subject, message } = req.body ?? {};
    if (
      !Number.isSafeInteger(eventId) ||
      eventId < 1 ||
      typeof subject !== "string" ||
      subject.trim().length < 3 ||
      subject.trim().length > 200 ||
      /[\r\n]/.test(subject) ||
      typeof message !== "string" ||
      message.trim().length < 3 ||
      message.trim().length > 5000
    ) {
      return res.status(400).json({ message: "Provide an event and valid notification content." });
    }
    try {
      const event = await AppDataSource.getRepository(Event).findOneBy({ event_id: eventId });
      if (!event) return res.status(404).json({ message: "Event not found." });
      const registrations = await AppDataSource.getRepository(EventRegistration)
        .createQueryBuilder("registration")
        .innerJoin("users", "user", "user.user_id = registration.user_id")
        .select(["user.email AS email", "user.name AS name"])
        .where("registration.event_id = :eventId", { eventId })
        .andWhere("registration.status IN (:...statuses)", {
          statuses: ["confirmed", "waitlisted"],
        })
        .getRawMany<{ email: string; name: string }>();
      let sent = 0;
      const failed: string[] = [];
      for (const recipient of registrations) {
        try {
          await sendEmail(
            recipient.email,
            subject.trim(),
            `<p>Hello ${recipient.name.replace(/[&<>"']/g, "")},</p><p>${message
              .trim()
              .replace(/[&<>"']/g, (char) => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;",
              })[char]!)}</p><p>Event: ${event.title.replace(/[&<>"']/g, "")}</p>`,
          );
          sent += 1;
        } catch (error) {
          console.error(`Failed to send event notification to ${recipient.email}:`, error);
          failed.push(recipient.email);
        }
      }
      return res.status(failed.length ? 207 : 200).json({
        message: `Sent ${sent} of ${registrations.length} notifications.`,
        sent,
        failed: failed.length,
      });
    } catch (error) {
      console.error("Admin Bulk Event Email Error:", error);
      return res.status(500).json({ message: "Unable to send event notifications." });
    }
  },
);

export default router;
