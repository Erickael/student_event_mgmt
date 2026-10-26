import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import PortalHeader from "../components/PortalHeader";
import { ApiError, createJob, getJobs, type JobListing } from "../lib/api";
import { useAuth } from "../lib/auth-context";

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export default function JobsBoard() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState({ title: "", company: "", location: "", description: "", deadline: "" });
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadJobs = useCallback(async (search = "") => {
    setIsLoading(true);
    try {
      const result = await getJobs(search);
      setJobs(result.jobs);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to load job listings.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadJobs());
  }, [loadJobs]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void loadJobs(query);
  };

  const submitJob = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");
    setNotice("");
    try {
      const result = await createJob(form);
      setNotice(result.message);
      setForm({ title: "", company: "", location: "", description: "", deadline: "" });
      await loadJobs(query);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to publish the job.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <PortalHeader />
      <main className="mx-auto w-full max-w-screen-2xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-accent">Alumni community</p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Career opportunities</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">Explore roles shared by verified alumni.</p>
        </header>
        {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        {error && <p role="alert" className="mb-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

        {user?.role === "alumni" && (
          <details className="mb-6 rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/10">
            <summary className="cursor-pointer font-semibold">Post an opportunity</summary>
            <form onSubmit={(event) => void submitJob(event)} className="mt-5 grid gap-4 sm:grid-cols-2">
              {([
                ["title", "Job title"],
                ["company", "Company"],
                ["location", "Location"],
              ] as const).map(([field, label]) => (
                <label key={field} className="flex flex-col gap-1.5 text-sm font-medium">
                  {label}
                  <Input required value={form[field]} onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))} />
                </label>
              ))}
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Application deadline
                <Input type="date" required value={form.deadline} onChange={(event) => setForm((current) => ({ ...current, deadline: event.target.value }))} />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
                Description
                <textarea required minLength={10} maxLength={10000} className="min-h-32 rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
              </label>
              <Button type="submit" className="sm:col-span-2 sm:justify-self-start" isDisabled={isSubmitting}>
                {isSubmitting ? "Publishing..." : "Publish job"}
              </Button>
            </form>
          </details>
        )}

        <form onSubmit={submitSearch} className="mb-6 flex flex-col gap-3 rounded-2xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:flex-row">
          <Input aria-label="Search opportunities" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search job title, company, or location" />
          <Button type="submit" className="sm:min-w-32">Search</Button>
        </form>
        {isLoading ? (
          <p role="status" className="py-16 text-center text-muted-foreground">Loading opportunities...</p>
        ) : jobs.length === 0 ? (
          <section className="rounded-2xl bg-card px-6 py-16 text-center shadow-sm ring-1 ring-foreground/10">
            <h2 className="text-lg font-semibold">No open opportunities</h2>
            <p className="mt-2 text-sm text-muted-foreground">New jobs posted by alumni will appear here.</p>
          </section>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <article key={job.id} className="flex flex-col rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/10">
                <p className="text-sm font-semibold text-accent">{job.company}</p>
                <h2 className="mt-1 text-xl font-semibold">{job.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{job.location}</p>
                <p className="mt-4 flex-1 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{job.description}</p>
                <dl className="mt-5 border-t pt-4 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Apply by</dt>
                    <dd className="font-medium">{dateFormatter.format(new Date(job.deadline))}</dd>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">Posted by {job.postedBy}</div>
                </dl>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
