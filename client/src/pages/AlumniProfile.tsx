import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import PortalHeader from "../components/PortalHeader";
import {
  ApiError,
  getAlumniProfile,
  updateAlumniProfile,
  uploadProfilePicture,
} from "../lib/api";

interface ProfileForm {
  graduationYear: number;
  degree: string;
  company: string;
  designation: string;
  linkedinUrl: string;
  bio: string;
  workHistory: string;
}

const emptyProfile: ProfileForm = {
  graduationYear: new Date().getFullYear(),
  degree: "",
  company: "",
  designation: "",
  linkedinUrl: "",
  bio: "",
  workHistory: "",
};
const currentYear = new Date().getFullYear();

export default function AlumniProfilePage() {
  const [form, setForm] = useState<ProfileForm>(emptyProfile);
  const [name, setName] = useState("");
  const [profilePicUrl, setProfilePicUrl] = useState<string | null>(null);
  const [isApproved, setIsApproved] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    getAlumniProfile()
      .then(({ profile, isApproved: approved }) => {
        if (!active) return;
        setName(profile.name);
        setIsApproved(approved);
        setProfilePicUrl(profile.profilePicUrl);
        setForm({
          graduationYear: profile.graduationYear,
          degree: profile.degree,
          company: profile.company ?? "",
          designation: profile.designation ?? "",
          linkedinUrl: profile.linkedinUrl ?? "",
          bio: profile.bio ?? "",
          workHistory: profile.workHistory ?? "",
        });
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : "Unable to load your profile.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateField = <K extends keyof ProfileForm>(field: K, value: ProfileForm[K]) =>
    setForm((current) => ({ ...current, [field]: value }));

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await updateAlumniProfile(form);
      setNotice(result.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to save your profile.");
    } finally {
      setIsSaving(false);
    }
  };

  const handlePicture = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setNotice("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setError("Choose a JPEG, PNG, or WebP image that is 2 MB or smaller.");
      event.target.value = "";
      return;
    }
    try {
      const result = await uploadProfilePicture(file);
      setProfilePicUrl(result.profilePicUrl);
      setNotice("Profile picture updated.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to upload your profile picture.");
    } finally {
      event.target.value = "";
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <PortalHeader />
      <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-accent">Alumni community</p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">My profile</h1>
          <p className="mt-2 text-muted-foreground">Keep your education and career details current.</p>
        </header>
        {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        {error && <p role="alert" className="mb-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {isLoading ? (
          <p role="status" className="py-12 text-center text-muted-foreground">Loading your profile...</p>
        ) : (
          <>
            <section className="mb-6 flex flex-wrap items-center gap-5 rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/10">
              {profilePicUrl ? (
                <img src={profilePicUrl} alt="" className="size-20 rounded-full object-cover" />
              ) : (
                <div aria-hidden="true" className="flex size-20 items-center justify-center rounded-full bg-accent/10 text-2xl font-bold text-accent">
                  {name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-semibold">{name}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {isApproved ? "Approved alumni profile" : "Pending admin verification"}
                </p>
              </div>
              <label className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border px-4 text-sm font-medium hover:bg-muted">
                Upload photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) => void handlePicture(event)}
                />
              </label>
            </section>
            <form onSubmit={(event) => void saveProfile(event)} className="space-y-6 rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/10 sm:p-7">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Graduation year
                  <Input type="number" min={1950} max={currentYear + 10} required value={form.graduationYear} onChange={(event) => updateField("graduationYear", Number(event.target.value))} />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Degree / program
                  <Input required maxLength={100} value={form.degree} onChange={(event) => updateField("degree", event.target.value)} />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Current company
                  <Input maxLength={150} value={form.company} onChange={(event) => updateField("company", event.target.value)} />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Designation
                  <Input maxLength={150} value={form.designation} onChange={(event) => updateField("designation", event.target.value)} />
                </label>
              </div>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                LinkedIn profile
                <Input type="url" placeholder="https://www.linkedin.com/in/..." value={form.linkedinUrl} onChange={(event) => updateField("linkedinUrl", event.target.value)} />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                About me
                <textarea className="min-h-28 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20" maxLength={5000} value={form.bio} onChange={(event) => updateField("bio", event.target.value)} />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Work history
                <textarea className="min-h-36 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20" maxLength={10000} placeholder="Add one role per line: title, company, years." value={form.workHistory} onChange={(event) => updateField("workHistory", event.target.value)} />
              </label>
              <Button type="submit" className="w-full sm:w-auto" isDisabled={isSaving}>
                {isSaving ? "Saving..." : "Save profile"}
              </Button>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
