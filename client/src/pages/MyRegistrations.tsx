import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/button";
import PortalHeader from "../components/PortalHeader";
import {
  ApiError,
  cancelRegistration,
  getMyRegistrations,
  type EventRegistration,
} from "../lib/api";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const statusStyles: Record<EventRegistration["status"], string> = {
  confirmed: "bg-emerald-100 text-emerald-800",
  waitlisted: "bg-amber-100 text-amber-800",
  cancelled: "bg-muted text-muted-foreground",
};

export default function MyRegistrations() {
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  const loadRegistrations = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const result = await getMyRegistrations();
      setRegistrations(result.registrations);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : "Unable to load your registrations.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadRegistrations);
  }, [loadRegistrations]);

  const handleCancel = async (registration: EventRegistration) => {
    setBusyId(registration.id);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await cancelRegistration(registration.id);
      setNotice(
        result.promoted && !result.promotionEmailSent
          ? `${result.message} We could not send the promotion email.`
          : result.message,
      );
      await loadRegistrations();
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : "Unable to cancel this registration.",
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <PortalHeader />
      <main className="mx-auto w-full max-w-screen-2xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-accent">
            Your events
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">My registrations</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Review your event status or cancel a registration.
          </p>
        </div>

        {notice && (
          <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
            {notice}
          </p>
        )}
        {errorMessage && (
          <p role="alert" className="mb-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
            {errorMessage}
          </p>
        )}

        {isLoading ? (
          <p className="py-16 text-center text-muted-foreground">
            Loading registrations...
          </p>
        ) : registrations.length === 0 ? (
          <section className="rounded-2xl bg-card py-16 text-center ring-1 ring-foreground/10">
            <h2 className="text-lg font-semibold">No registrations yet</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Browse events and register to see them here.
            </p>
            <Link
              to="/dashboard"
              className="mt-4 inline-block text-sm font-medium text-accent hover:underline"
            >
              Browse events
            </Link>
          </section>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {registrations.map((registration) => (
              <article
                key={registration.id}
                className="flex min-w-0 flex-col rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/10 transition-shadow hover:shadow-md"
              >
                <div className="min-w-0 flex-1">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">
                      {registration.event.category}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                        statusStyles[registration.status]
                      }`}
                    >
                      {registration.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold">
                      <Link
                        to={`/events/${registration.event.id}`}
                        className="hover:text-accent"
                      >
                        {registration.event.title}
                      </Link>
                    </h2>
                  </div>
                  <dl className="mt-4 space-y-3 border-t pt-4 text-sm">
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Date and time
                      </dt>
                      <dd className="mt-1 font-medium">
                        {dateFormatter.format(new Date(registration.event.date))}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Venue
                      </dt>
                      <dd className="mt-1 text-muted-foreground">
                        {registration.event.venue}
                      </dd>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Registered{" "}
                      {dateFormatter.format(new Date(registration.registeredAt))}
                    </div>
                  </dl>
                </div>
                <Button
                  className="mt-5 w-full"
                  variant="outline"
                  isDisabled={
                    registration.status === "cancelled" ||
                    busyId === registration.id
                  }
                  onPress={() => void handleCancel(registration)}
                >
                  {busyId === registration.id
                    ? "Cancelling..."
                    : registration.status === "cancelled"
                      ? "Cancelled"
                      : "Cancel registration"}
                </Button>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
