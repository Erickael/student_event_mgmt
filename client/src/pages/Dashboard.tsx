import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/button";
import PortalHeader from "../components/PortalHeader";
import { useAuth } from "../lib/auth-context";
import {
  ApiError,
  cancelRegistration,
  getEvents,
  getMyRegistrations,
  registerForEvent,
  type EventRegistration,
  type EventSummary,
} from "../lib/api";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

export default function Dashboard() {
  const { user } = useAuth();
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [category, setCategory] = useState("");
  const [date, setDate] = useState("");
  const [sort, setSort] = useState<"date_asc" | "date_desc">("date_asc");
  const [isLoading, setIsLoading] = useState(true);
  const [busyEventId, setBusyEventId] = useState<number | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const result = await getEvents({ page, category, date, sort });
      const registrationResult = await getMyRegistrations();
      setEvents(result.events);
      setRegistrations(registrationResult.registrations);
      setCategories(result.categories);
      setTotalPages(Math.max(1, result.pagination.totalPages));
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : "Unable to load events. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [page, category, date, sort]);

  useEffect(() => {
    void Promise.resolve().then(loadEvents);
  }, [loadEvents]);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const handleRegister = async (event: EventSummary) => {
    setBusyEventId(event.id);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await registerForEvent(event.id);
      setNotice(
        result.emailSent
          ? result.message
          : `${result.message} We could not send the confirmation email.`,
      );
      await loadEvents();
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : "Unable to register for this event. Please try again.",
      );
    } finally {
      setBusyEventId(null);
    }
  };

  const handleCancel = async (event: EventSummary, registrationId: number) => {
    setBusyEventId(event.id);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await cancelRegistration(registrationId);
      setNotice(
        result.promoted && !result.promotionEmailSent
          ? `${result.message} We could not send the promotion email.`
          : result.message,
      );
      await loadEvents();
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : "Unable to cancel this registration.",
      );
    } finally {
      setBusyEventId(null);
    }
  };

  const activeRegistrations = new Map(
    registrations
      .filter((registration) => registration.status !== "cancelled")
      .map((registration) => [registration.event.id, registration]),
  );

  return (
    <div className="min-h-screen bg-background">
      <PortalHeader />
      <main className="mx-auto w-full max-w-screen-2xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-accent">
              Discover
            </p>
            <h1 className="text-3xl font-bold tracking-tight">Campus events</h1>
            <p className="mt-2 text-muted-foreground">
              Find your next opportunity to learn, connect, and take part.
            </p>
          </div>
        </div>

        <section
          aria-label="Filter events"
          className="mb-6 grid gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]"
        >
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Category
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border bg-background px-3"
            >
              <option value="">All categories</option>
              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Event date
            <input
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border bg-background px-3"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Sort by date
            <select
              value={sort}
              onChange={(event) =>
                setSort(event.target.value as "date_asc" | "date_desc")
              }
              className="h-10 rounded-xl border bg-background px-3"
            >
              <option value="date_asc">Soonest first</option>
              <option value="date_desc">Latest first</option>
            </select>
          </label>
          <Button
            type="button"
            variant="outline"
            className="self-end"
            onPress={() => {
              setCategory("");
              setDate("");
              setSort("date_asc");
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        </section>

        {notice && (
          <p
            role="status"
            className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800"
          >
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
            Loading events...
          </p>
        ) : events.length === 0 ? (
          <div className="rounded-2xl bg-card py-16 text-center ring-1 ring-foreground/10">
            <h2 className="text-lg font-semibold">No events found</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Try changing or clearing your filters.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => {
              const registrationClosed =
                now !== null &&
                new Date(event.registrationDeadline).getTime() < now;
              const registration = activeRegistrations.get(event.id);
              return (
                <article
                  key={event.id}
                  className="flex min-w-0 flex-col overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-foreground/10 transition-shadow hover:shadow-md"
                >
                  {event.bannerUrl ? (
                    <img
                      src={event.bannerUrl}
                      alt=""
                      className="h-44 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-44 items-end bg-gradient-to-br from-blue-500/20 via-accent/20 to-violet-500/30 p-5">
                      <span className="rounded-full bg-card/80 px-3 py-1 text-xs font-semibold">
                        {event.category}
                      </span>
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-5">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      {event.bannerUrl && (
                        <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">
                          {event.category}
                        </span>
                      )}
                      <span
                        className={`ml-auto rounded-full px-2.5 py-1 text-xs font-semibold ${
                          registrationClosed
                            ? "bg-muted text-muted-foreground"
                            : event.seatsLeft > 0
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {registrationClosed
                          ? "Registration closed"
                          : event.seatsLeft > 0
                            ? `${event.seatsLeft} seats left`
                            : "Waitlist available"}
                      </span>
                    </div>
                    {registration && (
                      <p
                        className={`mb-2 w-fit rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                          registration.status === "confirmed"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {registration.status}
                      </p>
                    )}
                    <h2 className="text-xl font-semibold leading-tight">
                      <Link
                        to={`/events/${event.id}`}
                        className="hover:text-accent"
                      >
                        {event.title}
                      </Link>
                    </h2>
                    <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">
                      {event.description}
                    </p>
                    <dl className="mt-4 space-y-2 text-sm">
                      <div className="flex gap-2">
                        <dt className="font-medium">When</dt>
                        <dd className="text-muted-foreground">
                          {dateFormatter.format(new Date(event.date))}
                        </dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="font-medium">Where</dt>
                        <dd className="text-muted-foreground">{event.venue}</dd>
                      </div>
                    </dl>
                    <div className="mt-auto flex gap-2 pt-5">
                      <Link
                        to={`/events/${event.id}`}
                        className="inline-flex h-11 flex-1 items-center justify-center rounded-full border border-border px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      >
                        Details
                      </Link>
                      <Button
                        className="flex-1"
                        isDisabled={
                          busyEventId === event.id ||
                          (!registration &&
                            (registrationClosed ||
                              user?.role !== "student"))
                        }
                        onPress={() =>
                          registration
                            ? void handleCancel(event, registration.id)
                            : void handleRegister(event)
                        }
                      >
                        {busyEventId === event.id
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
                                ? "Register"
                                : "Join waitlist"}
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <nav
          aria-label="Event pages"
          className="mt-8 flex items-center justify-center gap-4"
        >
          <Button
            variant="outline"
            isDisabled={page <= 1 || isLoading}
            onPress={() => setPage((current) => Math.max(1, current - 1))}
          >
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            isDisabled={page >= totalPages || isLoading}
            onPress={() => setPage((current) => Math.min(totalPages, current + 1))}
          >
            Next
          </Button>
        </nav>
      </main>
    </div>
  );
}
