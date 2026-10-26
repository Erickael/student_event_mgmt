const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

export interface AuthUser {
  id: number;
  name: string;
  role: string;
}

export interface AlumniProfileData {
  userId: number;
  name: string;
  graduationYear: number;
  degree: string;
  company: string | null;
  designation: string | null;
  linkedinUrl: string | null;
  bio: string | null;
  workHistory: string | null;
  profilePicUrl: string | null;
}

export interface AlumniDirectoryResult {
  alumni: AlumniProfileData[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface JobListing {
  id: number;
  title: string;
  company: string;
  location: string;
  description: string;
  deadline: string;
  postedAt: string;
  postedBy: string;
}

export interface AdminEvent {
  id: number;
  title: string;
  description: string;
  date: string;
  venue: string;
  capacity: number;
  category: string;
  registrationDeadline: string;
  bannerUrl: string | null;
  organizerId: number;
}

interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

export interface EventSummary {
  id: number;
  title: string;
  description: string;
  date: string;
  venue: string;
  category: string;
  capacity: number;
  registrationDeadline: string;
  bannerUrl: string | null;
  seatsTaken: number;
  seatsLeft: number;
  organizer: {
    id: number;
    name: string;
  };
}

export interface EventRegistration {
  id: number;
  status: "confirmed" | "waitlisted" | "cancelled";
  registeredAt: string;
  event: EventSummary;
}

interface EventListResponse {
  events: EventSummary[];
  categories: string[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

interface EventRegistrationResponse {
  message: string;
  status: "confirmed" | "waitlisted";
  emailSent: boolean;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

let accessToken: string | null = null;
let refreshRequest: Promise<AuthResponse | null> | null = null;

async function request<T>(
  path: string,
  options: RequestInit = {},
  authenticated = false,
  retryAfterRefresh = true,
): Promise<T> {
  const headers = new Headers(options.headers);

  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  if (authenticated && accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (response.status === 401 && authenticated && retryAfterRefresh) {
    const refreshed = await refreshSession();
    if (refreshed) {
      return request<T>(path, options, authenticated, false);
    }
  }

  let data: unknown;
  try {
    data = response.headers.get("Content-Type")?.includes("text/csv")
      ? await response.blob()
      : await response.json();
  } catch {
    throw new ApiError("The server returned an invalid response.", response.status);
  }

  if (!response.ok) {
    if (
      (response.status === 401 && authenticated) ||
      response.status === 403 ||
      response.status === 429
    ) {
      const message =
        response.status === 401
          ? "Your session expired. Sign in again to continue."
          : response.status === 403
            ? "You do not have permission to complete that action."
            : "Too many requests. Please wait a moment and try again.";
      window.dispatchEvent(
        new CustomEvent("portal:toast", {
          detail: {
            message,
            tone: response.status === 401 ? "warning" : "error",
          },
        }),
      );
    }
    const message =
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string"
        ? data.message
        : "The request failed.";
    throw new ApiError(message, response.status);
  }

  return data as T;
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const result = await request<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  accessToken = result.accessToken;
  return result.user;
}

export async function register(input: {
  name: string;
  email: string;
  role: "student" | "alumni";
  college_id: string;
  password: string;
  graduationYear?: number;
  degree?: string;
  company?: string;
  designation?: string;
  linkedinUrl?: string;
}): Promise<{ message: string }> {
  return request("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function requestPasswordReset(
  email: string,
): Promise<{ message: string }> {
  return request("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<{ message: string }> {
  return request(`/auth/reset-password/${encodeURIComponent(token)}`, {
    method: "POST",
    body: JSON.stringify({ newPassword }),
  });
}

export async function getEvents(filters: {
  page?: number;
  category?: string;
  date?: string;
  sort?: "date_asc" | "date_desc";
} = {}): Promise<EventListResponse> {
  const params = new URLSearchParams();
  params.set("page", String(filters.page ?? 1));
  if (filters.category) params.set("category", filters.category);
  if (filters.date) params.set("date", filters.date);
  if (filters.sort) params.set("sort", filters.sort);
  return request(`/events?${params.toString()}`);
}

export async function getEvent(id: number): Promise<{ event: EventSummary }> {
  return request(`/events/${id}`);
}

export async function registerForEvent(
  id: number,
): Promise<EventRegistrationResponse> {
  return request(
    `/events/${id}/register`,
    { method: "POST" },
    true,
  );
}

export async function getMyRegistrations(): Promise<{
  registrations: EventRegistration[];
}> {
  return request("/my-registrations", {}, true);
}

export async function cancelRegistration(
  id: number,
): Promise<{
  message: string;
  promoted: boolean;
  promotionEmailSent: boolean;
}> {
  return request(`/registrations/${id}`, { method: "DELETE" }, true);
}

export function refreshSession(): Promise<AuthResponse | null> {
  if (!refreshRequest) {
    refreshRequest = request<AuthResponse>("/auth/refresh", {
      method: "POST",
    })
      .then((result) => {
        accessToken = result.accessToken;
        return result;
      })
      .catch((error: unknown) => {
        accessToken = null;
        if (error instanceof ApiError && error.status < 500) {
          return null;
        }
        throw error;
      })
      .finally(() => {
        refreshRequest = null;
      });
  }

  return refreshRequest;
}

export async function logout(): Promise<void> {
  try {
    await request<{ message: string }>("/auth/logout", { method: "POST" });
  } finally {
    accessToken = null;
  }
}

export async function getAlumniDirectory(filters: {
    q?: string;
    year?: string;
    degree?: string;
    company?: string;
    page?: number;
  } = {}): Promise<AlumniDirectoryResult> {
    const params = new URLSearchParams();
    for (const key of ["q", "year", "degree", "company"] as const) {
      if (filters[key]) params.set(key, filters[key]!);
    }
    params.set("page", String(filters.page ?? 1));
    return request(`/alumni?${params}`, {}, true);
  }

export async function getAlumniProfile(): Promise<{
    profile: AlumniProfileData;
    isApproved: boolean;
  }> {
    return request("/alumni/profile", {}, true);
  }

export async function updateAlumniProfile(input: {
    graduationYear: number;
    degree: string;
    company: string;
    designation: string;
    linkedinUrl: string;
    bio: string;
    workHistory: string;
  }): Promise<{ message: string }> {
    return request(
      "/alumni/profile",
      { method: "PUT", body: JSON.stringify(input) },
      true,
    );
  }

export async function uploadProfilePicture(file: File): Promise<{
    profilePicUrl: string;
  }> {
    const form = new FormData();
    form.set("profilePic", file);
    return request("/alumni/profile/picture", { method: "PUT", body: form }, true);
  }

export async function getJobs(q = ""): Promise<{ jobs: JobListing[] }> {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    return request(`/jobs?${params}`, {}, true);
  }

export async function createJob(input: {
    title: string;
    company: string;
    location: string;
    description: string;
    deadline: string;
  }): Promise<{ message: string }> {
    return request("/jobs", { method: "POST", body: JSON.stringify(input) }, true);
  }

export async function getNews(): Promise<{
    news: Array<{ id: number; title: string; body: string; createdAt: string; author: string }>;
  }> {
    return request("/news", {}, true);
  }

export async function getNewsComments(
    newsId: number,
    page = 1,
  ): Promise<{
    comments: Array<{ id: number; body: string; createdAt: string; author: string }>;
    pagination: { page: number; pageSize: number; total: number; totalPages: number };
  }> {
    return request(`/news/${newsId}/comments?page=${page}`, {}, true);
  }

export async function addNewsComment(
    newsId: number,
    body: string,
  ): Promise<{ message: string }> {
    return request(
      `/news/${newsId}/comments`,
      { method: "POST", body: JSON.stringify({ body }) },
      true,
    );
  }

export async function publishNews(input: {
    title: string;
    body: string;
  }): Promise<{ message: string }> {
    return request("/news", { method: "POST", body: JSON.stringify(input) }, true);
  }

export async function getConnections(): Promise<{
    connections: Array<{
      id: number;
      requesterId: number;
      receiverId: number;
      status: "pending" | "accepted" | "rejected";
      requesterName: string;
      receiverName: string;
    }>;
    network: Array<{ id: number; userId: number; name: string }>;
  }> {
    return request("/connections", {}, true);
  }

export async function sendConnectionRequest(userId: number): Promise<{ message: string }> {
    return request(`/connections/${userId}`, { method: "POST" }, true);
  }

export async function respondToConnection(
    id: number,
    status: "accepted" | "rejected",
  ): Promise<{ message: string }> {
    return request(
      `/connections/${id}`,
      { method: "PUT", body: JSON.stringify({ status }) },
      true,
    );
  }

export async function getAdminStats(): Promise<{
    users: number;
    events: number;
    registrations: number;
    activeAlumni: number;
  }> {
    return request("/admin/stats", {}, true);
  }

export async function getAdminEvents(): Promise<{ events: AdminEvent[] }> {
    return request("/admin/events", {}, true);
  }

export async function saveAdminEvent(
    input: Omit<AdminEvent, "id" | "organizerId">,
    id?: number,
  ): Promise<{ message: string; id?: number }> {
    return request(
      id ? `/admin/events/${id}` : "/admin/events",
      { method: id ? "PUT" : "POST", body: JSON.stringify(input) },
      true,
    );
  }

export async function uploadEventBanner(id: number, file: File): Promise<{
    message: string;
    bannerUrl: string;
  }> {
    const form = new FormData();
    form.set("banner", file);
    return request(`/admin/events/${id}/banner`, { method: "PUT", body: form }, true);
  }

export async function deleteAdminEvent(id: number): Promise<{ message: string }> {
    return request(`/admin/events/${id}`, { method: "DELETE" }, true);
  }

export async function getAdminUsers(q = ""): Promise<{
    users: Array<{
      id: number;
      name: string;
      email: string;
      role: "student" | "alumni" | "admin";
      isActive: boolean | number;
      isVerified: boolean | number;
    }>;
  }> {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    return request(`/admin/users?${params}`, {}, true);
  }

export async function updateAdminUser(
    id: number,
    input: { role: "student" | "alumni" | "admin"; isActive: boolean },
  ): Promise<{ message: string }> {
    return request(
      `/admin/users/${id}`,
      { method: "PUT", body: JSON.stringify(input) },
      true,
    );
  }

export async function getAdminAlumni(): Promise<{
    alumni: Array<{
      userId: number;
      name: string;
      email: string;
      graduationYear: number;
      degree: string;
      isApproved: boolean;
    }>;
  }> {
    return request("/admin/alumni", {}, true);
  }

export async function updateAlumniApproval(
    userId: number,
    isApproved: boolean,
  ): Promise<{ message: string }> {
    return request(
      `/admin/alumni/${userId}/approval`,
      { method: "PUT", body: JSON.stringify({ isApproved }) },
      true,
    );
  }

export async function exportEventRegistrations(id: number): Promise<Blob> {
    return request(`/admin/events/${id}/registrations.csv`, {}, true);
  }

export async function notifyEventRegistrants(
    id: number,
    input: { subject: string; message: string },
  ): Promise<{ message: string; sent: number; failed: number }> {
    return request(
      `/admin/events/${id}/notify`,
      { method: "POST", body: JSON.stringify(input) },
      true,
    );
  }
