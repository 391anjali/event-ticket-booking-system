/** Shared domain types mirroring the backend DTOs. */

export type UserRole = 'user' | 'admin';
export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';
export type BookingStatus = 'confirmed' | 'cancelled';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory | string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface Booking {
  id: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  event: EventItem;
}

export interface EventFilters {
  name?: string;
  venue?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  minPrice?: number;
  maxPrice?: number;
}

/** Payload for create/update event forms. */
export interface EventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  price: number;
  seatsAvailable: number;
}
