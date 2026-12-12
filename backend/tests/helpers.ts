/**
 * Shared test helpers: a Supertest agent bound to the app, database reset,
 * fixture factories for users/admins/events and small date utilities.
 */
import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';

export const api = request(app);

export interface EventDTO {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface BookingDTO {
  id: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: string;
  event: EventDTO;
}

/** A date `days` in the future (or past for negative values). */
export function daysFromNow(days: number, hours = 0): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000 + hours * 60 * 60 * 1000);
}

/** Wipe all rows between tests so every test starts from a clean database. */
export async function resetDatabase(): Promise<void> {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}

const uniqueEmail = (prefix: string): string =>
  `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@example.com`;

/** Register a fresh user through the public API and return { token, user }. */
export async function registerUser(overrides: { name?: string; email?: string; password?: string } = {}) {
  const payload = {
    name: 'Test User',
    email: uniqueEmail('user'),
    password: 'Password@123',
    ...overrides,
  };
  const res = await api.post('/api/auth/register').send(payload);
  return res.body as { token: string; user: { id: string; name: string; email: string; role: string } };
}

/** Register a user, promote them to admin in the database, and return their JWT. */
export async function createAdmin(): Promise<string> {
  const email = uniqueEmail('admin');
  await api
    .post('/api/auth/register')
    .send({ name: 'Admin User', email, password: 'Password@123' });
  await prisma.user.update({ where: { email }, data: { role: 'admin' } });
  const res = await api.post('/api/auth/login').send({ email, password: 'Password@123' });
  return res.body.token as string;
}

/** Standard Authorization header factory. */
export const authHeader = (token: string) => ({ Authorization: `Bearer ${token}` });

/** A valid "create event" payload with randomised defaults. */
export function eventPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    eventCode: `EVT-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`,
    name: 'Test Event',
    venue: 'Grand Arena',
    category: 'concert',
    dateTime: daysFromNow(7).toISOString(),
    price: 100,
    seatsAvailable: 50,
    ...overrides,
  };
}

/** Create an event as an admin through the API and return the stored DTO. */
export async function createEvent(adminToken: string, overrides: Record<string, unknown> = {}): Promise<EventDTO> {
  const res = await api
    .post('/api/events')
    .set(authHeader(adminToken))
    .send(eventPayload(overrides));
  return res.body as EventDTO;
}
