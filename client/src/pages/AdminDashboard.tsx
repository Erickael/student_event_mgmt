import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import PortalHeader from "../components/PortalHeader";
import {
  ApiError,
  deleteAdminEvent,
  exportEventRegistrations,
  getAdminAlumni,
  getAdminEvents,
  getAdminStats,
  getAdminUsers,
  notifyEventRegistrants,
  saveAdminEvent,
  updateAdminUser,
  updateAlumniApproval,
  uploadEventBanner,
  type AdminEvent,
} from "../lib/api";

interface EventForm {
  title: string;
  description: string;
  date: string;
  venue: string;
  capacity: string;
  category: string;
  registrationDeadline: string;
  bannerUrl: string;
  bannerFile: File | null;
}

const emptyEvent: EventForm = {
  title: "",
  description: "",
  date: "",
  venue: "",
  capacity: "50",
  category: "",
  registrationDeadline: "",
  bannerUrl: "",
  bannerFile: null,
};

const eventDateInput = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    users: 0,
    events: 0,
    registrations: 0,
    activeAlumni: 0,
  });
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [users, setUsers] = useState<Array<{
    id: number;
    name: string;
    email: string;
    role: "student" | "alumni" | "admin";
    isActive: boolean | number;
    isVerified: boolean | number;
  }>>([]);
  const [alumni, setAlumni] = useState<Array<{
    userId: number;
    name: string;
    email: string;
    graduationYear: number;
    degree: string;
    isApproved: boolean;
  }>>([]);
  const [eventForm, setEventForm] = useState<EventForm>(emptyEvent);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [notificationEvent, setNotificationEvent] = useState<number | null>(null);
  const [notification, setNotification] = useState({ subject: "", message: "" });
  const [isLoading, setIsLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadDashboard = useCallback(async (userSearch = search) => {
    setIsLoading(true);
    setError("");
    try {
      const [statsResult, eventResult, userResult, alumniResult] = await Promise.all([
        getAdminStats(),
        getAdminEvents(),
        getAdminUsers(userSearch),
        getAdminAlumni(),
      ]);
      setStats(statsResult);
      setEvents(eventResult.events);
      setUsers(userResult.users);
      setAlumni(alumniResult.alumni);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to load the admin dashboard.");
    } finally {
      setIsLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void Promise.resolve().then(() => loadDashboard());
  }, [loadDashboard]);

  const handleSaveEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusyKey("event");
    setError("");
    setNotice("");
    try {
      const { bannerFile, ...input } = eventForm;
      const result = await saveAdminEvent(
        { ...input, capacity: Number(input.capacity) },
        editingId ?? undefined,
      );
      const eventId = editingId ?? result.id;
      if (bannerFile && eventId) await uploadEventBanner(eventId, bannerFile);
      setNotice(editingId ? "Event updated." : "Event created.");
      setEventForm(emptyEvent);
      setEditingId(null);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to save the event.");
    } finally {
      setBusyKey("");
    }
  };

  const beginEdit = (event: AdminEvent) => {
    setEditingId(event.id);
    setEventForm({
      title: event.title,
      description: event.description,
      date: eventDateInput(event.date),
      venue: event.venue,
      capacity: String(event.capacity),
      category: event.category,
      registrationDeadline: eventDateInput(event.registrationDeadline),
      bannerUrl: event.bannerUrl ?? "",
      bannerFile: null,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteEvent = async (event: AdminEvent) => {
    if (!window.confirm(`Delete "${event.title}" and its registrations?`)) return;
    setBusyKey(`delete-${event.id}`);
    setError("");
    setNotice("");
    try {
      const result = await deleteAdminEvent(event.id);
      setNotice(result.message);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to delete the event.");
    } finally {
      setBusyKey("");
    }
  };

  const handleUserUpdate = async (
    userId: number,
    role: "student" | "alumni" | "admin",
    isActive: boolean,
  ) => {
    setBusyKey(`user-${userId}`);
    setError("");
    setNotice("");
    try {
      const result = await updateAdminUser(userId, { role, isActive });
      setNotice(result.message);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to update this account.");
    } finally {
      setBusyKey("");
    }
  };

  const handleApproval = async (userId: number, isApproved: boolean) => {
    setBusyKey(`alumni-${userId}`);
    setError("");
    setNotice("");
    try {
      const result = await updateAlumniApproval(userId, isApproved);
      setNotice(result.message);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to update alumni verification.");
    } finally {
      setBusyKey("");
    }
  };

  const downloadCsv = async (event: AdminEvent) => {
    setBusyKey(`csv-${event.id}`);
    setError("");
    try {
      const blob = await exportEventRegistrations(event.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `event-${event.id}-registrations.csv`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to export registrations.");
    } finally {
      setBusyKey("");
    }
  };

  const sendBulkNotification = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!notificationEvent) return;
    setBusyKey("notify");
    setError("");
    setNotice("");
    try {
      const result = await notifyEventRegistrants(notificationEvent, notification);
      setNotice(result.message);
      setNotification({ subject: "", message: "" });
      setNotificationEvent(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to send notifications.");
    } finally {
      setBusyKey("");
    }
  };

  const searchUsers = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void loadDashboard(search);
  };

  return (
    <div className="min-h-screen bg-background">
      <PortalHeader />
      <main className="mx-auto w-full max-w-screen-2xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-accent">Administration</p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Admin dashboard</h1>
          <p className="mt-2 text-muted-foreground">Manage events, accounts, alumni approvals, and communications.</p>
        </header>
        {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        {error && <p role="alert" className="mb-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {isLoading ? (
          <p role="status" className="py-16 text-center text-muted-foreground">Loading admin dashboard...</p>
        ) : (
          <>
            <section aria-label="Portal statistics" className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ["Total users", stats.users],
                ["Total events", stats.events],
                ["Total registrations", stats.registrations],
                ["Approved alumni", stats.activeAlumni],
              ].map(([label, value]) => (
                <article key={label} className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/10">
                  <p className="text-sm font-medium text-muted-foreground">{label}</p>
                  <p className="mt-2 text-3xl font-bold tabular-nums">{value}</p>
                </article>
              ))}
            </section>

            <section className="mb-8 rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/10 sm:p-6">
              <h2 className="text-xl font-semibold">{editingId ? "Edit event" : "Create event"}</h2>
              <form onSubmit={(event) => void handleSaveEvent(event)} className="mt-5 grid gap-4 sm:grid-cols-2">
                {([
                  ["title", "Event title"],
                  ["venue", "Venue"],
                  ["category", "Category"],
                ] as const).map(([field, label]) => (
                  <label key={field} className="flex flex-col gap-1.5 text-sm font-medium">
                    {label}
                    <Input required value={eventForm[field]} onChange={(event) => setEventForm((current) => ({ ...current, [field]: event.target.value }))} />
                  </label>
                ))}
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Capacity
                  <Input type="number" required min={1} value={eventForm.capacity} onChange={(event) => setEventForm((current) => ({ ...current, capacity: event.target.value }))} />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Event date and time
                  <Input type="datetime-local" required value={eventForm.date} onChange={(event) => setEventForm((current) => ({ ...current, date: event.target.value }))} />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Registration deadline
                  <Input type="datetime-local" required value={eventForm.registrationDeadline} onChange={(event) => setEventForm((current) => ({ ...current, registrationDeadline: event.target.value }))} />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
                  Description
                  <textarea required minLength={10} maxLength={10000} className="min-h-28 rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" value={eventForm.description} onChange={(event) => setEventForm((current) => ({ ...current, description: event.target.value }))} />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Banner image
                  <Input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setEventForm((current) => ({ ...current, bannerFile: event.target.files?.[0] ?? null }))} />
                  <span className="text-xs font-normal text-muted-foreground">JPEG, PNG, or WebP · max 5 MB</span>
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Or banner image URL
                  <Input type="url" placeholder="https://example.com/banner.jpg" value={eventForm.bannerUrl} onChange={(event) => setEventForm((current) => ({ ...current, bannerUrl: event.target.value }))} />
                </label>
                <div className="flex flex-wrap gap-2 sm:col-span-2">
                  <Button type="submit" isDisabled={busyKey === "event"}>{busyKey === "event" ? "Saving..." : editingId ? "Save changes" : "Create event"}</Button>
                  {editingId !== null && <Button type="button" variant="outline" onPress={() => { setEditingId(null); setEventForm(emptyEvent); }}>Cancel edit</Button>}
                </div>
              </form>
            </section>

            <section className="mb-8">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold">Event management</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Edit events, export attendance, or notify registrants.</p>
                </div>
              </div>
              {events.length === 0 ? (
                <p className="rounded-2xl bg-card p-5 text-sm text-muted-foreground ring-1 ring-foreground/10">No events have been created.</p>
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  {events.map((event) => (
                    <article key={event.id} className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/10">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-lg font-semibold">{event.title}</h3>
                          <p className="mt-1 text-sm text-muted-foreground">{dateFormatter.format(new Date(event.date))} · {event.venue} · Capacity {event.capacity}</p>
                        </div>
                        <span className="rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">{event.category}</span>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button variant="outline" onPress={() => beginEdit(event)}>Edit</Button>
                        <Button variant="outline" isDisabled={busyKey === `csv-${event.id}`} onPress={() => void downloadCsv(event)}>
                          {busyKey === `csv-${event.id}` ? "Exporting..." : "Export CSV"}
                        </Button>
                        <Button variant="outline" onPress={() => { setNotificationEvent(event.id); setNotification({ subject: `Update: ${event.title}`, message: "" }); }}>Notify registrants</Button>
                        <Button variant="destructive" isDisabled={busyKey === `delete-${event.id}`} onPress={() => void handleDeleteEvent(event)}>
                          {busyKey === `delete-${event.id}` ? "Deleting..." : "Delete"}
                        </Button>
                      </div>
                      {notificationEvent === event.id && (
                        <form onSubmit={(formEvent) => void sendBulkNotification(formEvent)} className="mt-4 space-y-3 rounded-xl bg-muted/50 p-4">
                          <label className="flex flex-col gap-1.5 text-sm font-medium">
                            Email subject
                            <Input required maxLength={200} value={notification.subject} onChange={(formEvent) => setNotification((current) => ({ ...current, subject: formEvent.target.value }))} />
                          </label>
                          <label className="flex flex-col gap-1.5 text-sm font-medium">
                            Message
                            <textarea required maxLength={5000} className="min-h-24 rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" value={notification.message} onChange={(formEvent) => setNotification((current) => ({ ...current, message: formEvent.target.value }))} />
                          </label>
                          <div className="flex gap-2">
                            <Button type="submit" isDisabled={busyKey === "notify"}>{busyKey === "notify" ? "Sending..." : "Send to registrants"}</Button>
                            <Button type="button" variant="outline" onPress={() => setNotificationEvent(null)}>Cancel</Button>
                          </div>
                        </form>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="mb-8 rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/10 sm:p-6">
              <div className="mb-4">
                <h2 className="text-xl font-semibold">User management</h2>
                <form onSubmit={searchUsers} className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <Input aria-label="Search users by name or email" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or email" />
                  <Button type="submit" variant="outline" className="sm:min-w-28">Search</Button>
                </form>
              </div>
              <div className="space-y-3">
                {users.map((managedUser) => (
                  <article key={managedUser.id} className="grid gap-3 rounded-xl border p-4 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{managedUser.name}</p>
                      <p className="truncate text-sm text-muted-foreground">{managedUser.email}</p>
                      {!managedUser.isVerified && <p className="mt-1 text-xs text-amber-700">Email not verified</p>}
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      Role
                      <select
                        aria-label={`Role for ${managedUser.name}`}
                        className="h-11 rounded-xl border border-input bg-background px-3"
                        value={managedUser.role}
                        onChange={(event) => void handleUserUpdate(managedUser.id, event.target.value as "student" | "alumni" | "admin", !!managedUser.isActive)}
                      >
                        <option value="student">Student</option>
                        <option value="alumni">Alumni</option>
                        <option value="admin">Admin</option>
                      </select>
                    </label>
                    <Button
                      variant={managedUser.isActive ? "outline" : "secondary"}
                      isDisabled={busyKey === `user-${managedUser.id}`}
                      onPress={() => void handleUserUpdate(managedUser.id, managedUser.role, !managedUser.isActive)}
                    >
                      {managedUser.isActive ? "Suspend" : "Reactivate"}
                    </Button>
                  </article>
                ))}
                {users.length === 0 && <p className="text-sm text-muted-foreground">No users match your search.</p>}
              </div>
            </section>

            <section className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/10 sm:p-6">
              <h2 className="text-xl font-semibold">Alumni verification</h2>
              <p className="mt-1 text-sm text-muted-foreground">Only approved alumni appear in the public directory or can publish jobs.</p>
              <div className="mt-4 space-y-3">
                {alumni.map((person) => (
                  <article key={person.userId} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                    <div className="min-w-0">
                      <p className="font-semibold">{person.name}</p>
                      <p className="text-sm text-muted-foreground">{person.email} · Class of {person.graduationYear} · {person.degree}</p>
                    </div>
                    <Button
                      variant={person.isApproved ? "outline" : "default"}
                      isDisabled={busyKey === `alumni-${person.userId}`}
                      onPress={() => void handleApproval(person.userId, !person.isApproved)}
                    >
                      {person.isApproved ? "Revoke approval" : "Approve alumni"}
                    </Button>
                  </article>
                ))}
                {alumni.length === 0 && <p className="text-sm text-muted-foreground">No alumni profiles to verify.</p>}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
