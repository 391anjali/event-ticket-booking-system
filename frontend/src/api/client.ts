/**
 * Thin fetch wrapper around the backend API.
 *
 * - Always uses relative /api URLs (same origin, dev server proxies to Express)
 * - Attaches the JWT from localStorage as a Bearer token
 * - Normalises backend errors into ApiError with the server's message
 */
import type {
  AuthResponse,
  Booking,
  EventFilters,
  EventItem,
  EventInput,
} from '../types';

const TOKEN_KEY = 'ticketflow:token';
const USER_KEY = 'ticketflow:user';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): AuthResponse['user'] | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthResponse['user']) : null;
  } catch {
    return null;
  }
}

export function setSession(token: string, user: AuthResponse['user']): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`/api${path}`, { ...init, headers });

  // 204 and empty bodies resolve to an empty object.
  const data =
    response.status === 204 ? {} : await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      response.status,
      (data as { error?: { message?: string } })?.error?.message ??
        `Request failed with status ${response.status}`,
    );
  }

  return data as T;
}

/** Builds a query string, skipping empty/undefined values. */
function toQuery(filters: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '' && !Number.isNaN(value)) {
      params.set(key, String(value));
    }
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

export const authApi = {
  register: (data: { name: string; email: string; password: string }) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  login: (data: { email: string; password: string }) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
};

export const eventsApi = {
  list: () => request<EventItem[]>('/events'),
  search: (filters: EventFilters) =>
    request<EventItem[]>(`/events/search${toQuery(filters as Record<string, string | number | undefined>)}`),
  create: (data: EventInput) =>
    request<EventItem>('/events', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Partial<EventInput>) =>
    request<EventItem>(`/events/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  remove: (id: string) => request<void>(`/events/${id}`, { method: 'DELETE' }),
  addSeats: (id: string, seats: number) =>
    request<EventItem>(`/events/${id}/add-seats`, { method: 'POST', body: JSON.stringify({ seats }) }),
  book: (id: string, tickets: number) =>
    request<Booking>(`/events/${id}/book`, { method: 'POST', body: JSON.stringify({ tickets }) }),
};

export const bookingsApi = {
  mine: () => request<Booking[]>('/bookings/me'),
  cancel: (id: string) =>
    request<Booking>(`/bookings/${id}/cancel`, { method: 'POST', body: JSON.stringify({}) }),
};
