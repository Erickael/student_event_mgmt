const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

export interface AuthUser {
  id: number;
  name: string;
  role: string;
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

  if (options.body && !headers.has("Content-Type")) {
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
    data = await response.json();
  } catch {
    throw new ApiError("The server returned an invalid response.", response.status);
  }

  if (!response.ok) {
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
