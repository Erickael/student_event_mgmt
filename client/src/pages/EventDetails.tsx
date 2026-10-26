import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "../components/ui/button";
import PortalHeader from "../components/PortalHeader";
import {
  ApiError,
  cancelRegistration,
  getEvent,
  getMyRegistrations,
  registerForEvent,
  type EventRegistration,
  type EventSummary,
} from "../lib/api";
import { useAuth } from "../lib/auth-context";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "full",
  timeStyle: "short",
});

function getCountdown(target: number, now: number): string {
  const remaining = target - now;
  if (remaining <= 0) return "This event has started.";
  const days = Math.floor(remaining / 86_400_000);
  const hours = Math.floor((remaining % 86_400_000) / 3_600_000);
  const minutes = Math.floor((remaining % 3_600_000) / 60_000);
  const seconds = Math.floor((remaining % 60_000) / 1_000);
  return `${days}d ${hours}h ${minutes}m ${seconds}s`;
}

export default function EventDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const eventId = Number(id);
  const [event, setEvent] = useState<EventSummary | null>(null);
  const [registration, setRegistration] = useState<EventRegistration | null>(
    null,
  );
  const [now, setNow] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  const loadEvent = useCallback(async (showLoading = true) => {
    if (!Number.isSafeInteger(eventId) || eventId <= 0) {
      setErrorMessage("This event link is invalid.");
      setIsLoading(false);
      return;
    }
    if (showLoading) setIsLoading(true);
    setErrorMessage("");
    try {
      const [eventResult, registrationResult] = await Promise.all([
        getEvent(eventId),
        getMyRegistrations(),
      ]);
      setEvent(eventResult.event);
      setRegistration(
        registrationResult.registrations.find(
          (item) => item.event.id === eventId && item.status !== "cancelled",
        ) ?? null,
      );
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : "Unable to load this event.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    void Promise.resolve().then(() => loadEvent());
  }, [loadEvent]);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const handleRegister = async () => {
    if (!event) return;
    setIsSubmitting(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await registerForEvent(event.id);
      setNotice(
        result.emailSent
          ? result.message
          : `${result.message} We could not send the confirmation email.`,
      );
      await loadEvent(false);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : "Unable to register for this event.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!registration) return;
    setIsSubmitting(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await cancelRegistration(registration.id);
      setNotice(
        result.promoted && !result.promotionEmailSent
          ? `${result.message} We could not send the promotion email.`
          : result.message,
      );
      await loadEvent(false);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : "Unable to cancel this registration.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const registrationClosed =
    event !== null &&
    now !== null &&
    new Date(event.registrationDeadline).getTime() < now;

  return (
    <div className="min-h-screen bg-background">
      <PortalHeader />
      <main className="mx-auto w-full max-w-screen-2xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/dashboard"
          className="mb-6 inline-flex min-h-10 items-center rounded-full px-3 text-sm font-medium text-accent transition-colors hover:bg-accent/5 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          ← Back to events
        </Link>
        {isLoading ? (
          <p className="py-16 text-center text-muted-foreground">
            Loading event...
          </p>
        ) : errorMessage && !event ? (
          <p role="alert" className="rounded-xl bg-destructive/10 p-4 text-destructive">
            {errorMessage}
          </p>
        ) : event ? (
          <article className="mx-auto w-full max-w-6xl overflow-hidden rounded-3xl bg-card shadow-sm ring-1 ring-foreground/10">
            {event.bannerUrl ? (
              <img
                src={event.bannerUrl}
                alt=""
                className="aspect-[16/7] max-h-[420px] w-full object-cover"
              />
            ) : (
              <div className="aspect-[16/7] max-h-[420px] w-full bg-gradient-to-br from-blue-500/20 via-accent/20 to-violet-500/30" />
            )}
            <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
              <section className="min-w-0">
                <span className="inline-flex rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
                  {event.category}
                </span>
                <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
                  {event.title}
                </h1>
                <p className="mt-5 max-w-3xl whitespace-pre-wrap leading-relaxed text-muted-foreground">
                  {event.description}
                </p>
              </section>

              <aside className="min-w-0 space-y-4 lg:border-l lg:pl-8">
                <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                  <div className="rounded-2xl bg-muted/60 p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Date and time
                    </dt>
                    <dd className="mt-2 font-medium">
                      {dateFormatter.format(new Date(event.date))}
                    </dd>
                  </div>
                  <div className="rounded-2xl bg-muted/60 p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Venue
                    </dt>
                    <dd className="mt-2 font-medium">{event.venue}</dd>
                  </div>
                  <div className="rounded-2xl bg-muted/60 p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Organized by
                    </dt>
                    <dd className="mt-2 font-medium">{event.organizer.name}</dd>
                  </div>
                  <div className="rounded-2xl bg-muted/60 p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Availability
                    </dt>
                    <dd className="mt-2 font-medium">
                      {event.seatsLeft > 0
                        ? `${event.seatsLeft} of ${event.capacity} seats available`
                        : `Full — ${event.seatsTaken} registered`}
                    </dd>
                  </div>
                </dl>

                <div className="rounded-2xl border border-accent/20 bg-accent/5 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Countdown
                  </p>
                  <p className="mt-2 text-xl font-semibold tabular-nums">
                    {now === null
                      ? "Starting countdown..."
                      : getCountdown(new Date(event.date).getTime(), now)}
                  </p>
                </div>
              </aside>

              {notice && (
                <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 lg:col-span-2">
                  {notice}
                </p>
              )}
              {errorMessage && (
                <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive lg:col-span-2">
                  {errorMessage}
                </p>
              )}

              <div className="lg:col-start-2">
                {registration && (
                  <p className="mb-3 rounded-xl bg-accent/10 p-3 text-sm font-medium capitalize text-accent">
                    Your registration is {registration.status}.
                  </p>
                )}
                <Button
                  className="w-full"
                  isDisabled={
                    isSubmitting ||
                    (!registration &&
                      (registrationClosed || user?.role !== "student"))
                  }
                  onPress={() =>
                    registration
                      ? void handleCancel()
                      : void handleRegister()
                  }
                >
                  {isSubmitting
                    ? registration
                      ? "Cancelling..."
                      : "Registering..."
                    : registration
                      ? "Cancel registration"
                      : user?.role !== "student"
                        ? "Student registration only"
                        : registrationClosed
                          ? "Registration closed"
                          : event.seatsLeft > 0
                            ? "Register for event"
                            : "Join waitlist"}
                </Button>
                <p className="mt-3 text-xs text-muted-foreground">
                  Registration closes{" "}
                  {dateFormatter.format(new Date(event.registrationDeadline))}.
                </p>
              </div>
            </div>
          </article>
        ) : null}
      </main>
    </div>
  );
}
