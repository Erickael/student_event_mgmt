import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import PortalHeader from "../components/PortalHeader";
import {
  ApiError,
  getAlumniDirectory,
  sendConnectionRequest,
  type AlumniProfileData,
} from "../lib/api";
import { useAuth } from "../lib/auth-context";

export default function AlumniDirectory() {
  const { user } = useAuth();
  const [alumni, setAlumni] = useState<AlumniProfileData[]>([]);
  const [q, setQ] = useState("");
  const [year, setYear] = useState("");
  const [degree, setDegree] = useState("");
  const [company, setCompany] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadDirectory = useCallback(async (filters?: {
    q?: string;
    year?: string;
    degree?: string;
    company?: string;
  }) => {
    setIsLoading(true);
    setError("");
    try {
      const result = await getAlumniDirectory(filters);
      setAlumni(result.alumni);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to load the alumni directory.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadDirectory());
  }, [loadDirectory]);

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void loadDirectory({ q, year, degree, company });
  };

  const handleConnect = async (person: AlumniProfileData) => {
    setBusyId(person.userId);
    setError("");
    setNotice("");
    try {
      const result = await sendConnectionRequest(person.userId);
      setNotice(result.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to send the request.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <PortalHeader />
      <main className="mx-auto w-full max-w-screen-2xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-accent">Alumni community</p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Alumni directory</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Find alumni by name, graduation year, degree, or company.
          </p>
        </header>

        <form
          onSubmit={handleSearch}
          className="mb-6 grid gap-3 rounded-2xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1.5fr_1.5fr_auto]"
        >
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Name
            <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search alumni" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Graduation year
            <Input inputMode="numeric" value={year} onChange={(event) => setYear(event.target.value)} placeholder="2020" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Degree
            <Input value={degree} onChange={(event) => setDegree(event.target.value)} placeholder="Computer Science" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Company
            <Input value={company} onChange={(event) => setCompany(event.target.value)} placeholder="Company name" />
          </label>
          <Button type="submit" className="self-end">Search</Button>
        </form>

        {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        {error && <p role="alert" className="mb-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {isLoading ? (
          <p role="status" className="py-16 text-center text-muted-foreground">Loading alumni...</p>
        ) : alumni.length === 0 ? (
          <section className="rounded-2xl bg-card px-6 py-16 text-center shadow-sm ring-1 ring-foreground/10">
            <h2 className="text-lg font-semibold">No alumni found</h2>
            <p className="mt-2 text-sm text-muted-foreground">Try different filters or check back later.</p>
          </section>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
            {alumni.map((person) => (
              <article key={person.userId} className="flex min-w-0 flex-col rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/10">
                <div className="flex items-center gap-4">
                  {person.profilePicUrl ? (
                    <img src={person.profilePicUrl} alt="" className="size-14 shrink-0 rounded-full object-cover" />
                  ) : (
                    <div aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-full bg-accent/10 text-lg font-bold text-accent">
                      {person.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-semibold">{person.name}</h2>
                    <p className="truncate text-sm text-muted-foreground">{person.designation || person.degree}</p>
                  </div>
                </div>
                <dl className="mt-5 flex-1 space-y-3 border-t pt-4 text-sm">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Class of</dt>
                    <dd className="mt-1 font-medium">{person.graduationYear} · {person.degree}</dd>
                  </div>
                  {person.company && (
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Company</dt>
                      <dd className="mt-1 font-medium">{person.company}</dd>
                    </div>
                  )}
                  {person.bio && <p className="line-clamp-3 text-muted-foreground">{person.bio}</p>}
                </dl>
                <div className="mt-5 flex gap-2">
                  {person.linkedinUrl && (
                    <a
                      href={person.linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      LinkedIn
                    </a>
                  )}
                  {user?.role === "alumni" && person.userId !== user.id && (
                    <Button className="flex-1" isDisabled={busyId === person.userId} onPress={() => void handleConnect(person)}>
                      {busyId === person.userId ? "Sending..." : "Connect"}
                    </Button>
                  )}
                  {user?.role !== "alumni" && (
                    <Link to="/jobs" className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-accent px-3 text-sm font-medium text-white hover:bg-accent/90">
                      View opportunities
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
