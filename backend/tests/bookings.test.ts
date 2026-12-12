/**
 * Bookings feature tests: the heart of the kata's business rules.
 *
 * Covered:
 *  - POST /api/events/:id/book: seats decrease, total = price at booking
 *    time * tickets, record stored with status confirmed
 *  - ticket count must be a whole number >= 1 and <= seats available,
 *    seats must not change on rejected requests
 *  - past events and sold-out events cannot be booked
 *  - GET /api/bookings/me: only the caller's bookings, with event info
 *  - POST /api/bookings/:id/cancel: owner-only, before the event starts,
 *    returns tickets to the event, cannot be cancelled twice
 */
import {
  api,
  authHeader,
  createAdmin,
  createEvent,
  daysFromNow,
  registerUser,
  resetDatabase,
} from './helpers';
import { prisma } from '../src/lib/prisma';

describe('POST /api/events/:id/book', () => {
  beforeEach(resetDatabase);

  it('books tickets, records the total price and decreases seats', async () => {
    const admin = await createAdmin();
    const { token } = await registerUser();
    const event = await createEvent(admin, { price: 500, seatsAvailable: 10 });

    const res = await api
      .post(`/api/events/${event.id}/book`)
      .set(authHeader(token))
      .send({ tickets: 2 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      tickets: 2,
      totalPrice: 1000,
      status: 'confirmed',
    });
    expect(res.body.id).toEqual(expect.any(String));
    expect(new Date(res.body.bookedAt).toString()).not.toBe('Invalid Date');
    expect(res.body.event.id).toBe(event.id);
    expect(res.body.event.seatsAvailable).toBe(8);

    // Database state: seats really decreased.
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(8);
  });

  it('locks in the ticket price at booking time', async () => {
    const admin = await createAdmin();
    const { token } = await registerUser();
    const event = await createEvent(admin, { price: 100, seatsAvailable: 10 });

    const booking = await api
      .post(`/api/events/${event.id}/book`)
      .set(authHeader(token))
      .send({ tickets: 2 });
    expect(booking.body.totalPrice).toBe(200);

    // Admin raises the price afterwards.
    await api.put(`/api/events/${event.id}`).set(authHeader(admin)).send({ price: 999 });

    const mine = await api.get('/api/bookings/me').set(authHeader(token));
    expect(mine.body[0].totalPrice).toBe(200);
  });

  it('rejects an unauthenticated request with 401', async () => {
    const admin = await createAdmin();
    const event = await createEvent(admin);

    const res = await api.post(`/api/events/${event.id}/book`).send({ tickets: 1 });

    expect(res.status).toBe(401);
  });

  it('returns 404 for an unknown event', async () => {
    const { token } = await registerUser();

    const res = await api.post('/api/events/nope/book').set(authHeader(token)).send({ tickets: 1 });

    expect(res.status).toBe(404);
  });

  it('rejects zero, negative, fractional and missing ticket counts with 400', async () => {
    const admin = await createAdmin();
    const { token } = await registerUser();
    const event = await createEvent(admin, { seatsAvailable: 10 });

    for (const tickets of [0, -3, 2.5, 'x', undefined]) {
      const res = await api
        .post(`/api/events/${event.id}/book`)
        .set(authHeader(token))
        .send(tickets === undefined ? {} : { tickets });
      expect(res.status).toBe(400);
    }
  });

  it('rejects booking more tickets than available and leaves seats untouched', async () => {
    const admin = await createAdmin();
    const { token } = await registerUser();
    const event = await createEvent(admin, { seatsAvailable: 5 });

    const res = await api
      .post(`/api/events/${event.id}/book`)
      .set(authHeader(token))
      .send({ tickets: 6 });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/5/);

    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(5);

    const mine = await api.get('/api/bookings/me').set(authHeader(token));
    expect(mine.body).toHaveLength(0);
  });

  it('rejects booking an event that has already started or passed', async () => {
    const admin = await createAdmin();
    const { token } = await registerUser();
    const pastEvent = await createEvent(admin, {
      dateTime: daysFromNow(-1).toISOString(),
      seatsAvailable: 10,
    });

    const res = await api
      .post(`/api/events/${pastEvent.id}/book`)
      .set(authHeader(token))
      .send({ tickets: 1 });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/started|passed|past/i);
  });

  it('rejects booking a sold-out event', async () => {
    const admin = await createAdmin();
    const { token } = await registerUser();
    const soldOut = await createEvent(admin, { seatsAvailable: 0 });

    const res = await api.post(`/api/events/${soldOut.id}/book`).set(authHeader(token)).send({ tickets: 1 });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/seat/i);
  });

  it('allows booking exactly the remaining seats (boundary case)', async () => {
    const admin = await createAdmin();
    const { token } = await registerUser();
    const event = await createEvent(admin, { seatsAvailable: 4 });

    const res = await api
      .post(`/api/events/${event.id}/book`)
      .set(authHeader(token))
      .send({ tickets: 4 });

    expect(res.status).toBe(201);
    expect(res.body.event.seatsAvailable).toBe(0);
  });
});

describe('GET /api/bookings/me', () => {
  beforeEach(resetDatabase);

  it('lists my bookings with event details, newest first', async () => {
    const admin = await createAdmin();
    const { token } = await registerUser();
    const first = await createEvent(admin, { name: 'First Event', dateTime: daysFromNow(5).toISOString() });
    const second = await createEvent(admin, { name: 'Second Event', dateTime: daysFromNow(9).toISOString() });

    const b1 = await api.post(`/api/events/${first.id}/book`).set(authHeader(token)).send({ tickets: 1 });
    // bookedAt has millisecond resolution: keep the two timestamps apart.
    await new Promise((resolve) => setTimeout(resolve, 10));
    const b2 = await api.post(`/api/events/${second.id}/book`).set(authHeader(token)).send({ tickets: 3 });

    const res = await api.get('/api/bookings/me').set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body.map((b: { id: string }) => b.id)).toEqual([b2.body.id, b1.body.id]);

    const withEvent = res.body.find((b: { id: string }) => b.id === b1.body.id);
    expect(withEvent.event).toMatchObject({ name: 'First Event', id: first.id });
    expect(withEvent.totalPrice).toEqual(expect.any(Number));
  });

  it('only shows bookings belonging to the caller', async () => {
    const admin = await createAdmin();
    const event = await createEvent(admin, { seatsAvailable: 10 });
    const alice = await registerUser({ email: 'alice@example.com' });
    const bob = await registerUser({ email: 'bob@example.com' });

    await api.post(`/api/events/${event.id}/book`).set(authHeader(alice.token)).send({ tickets: 2 });

    const res = await api.get('/api/bookings/me').set(authHeader(bob.token));

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(0);
  });

  it('returns an empty array when the user has no bookings', async () => {
    const { token } = await registerUser();
    const res = await api.get('/api/bookings/me').set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('requires authentication', async () => {
    const res = await api.get('/api/bookings/me');
    expect(res.status).toBe(401);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  beforeEach(resetDatabase);

  async function bookOne(tickets = 2, eventOverrides: Record<string, unknown> = {}) {
    const admin = await createAdmin();
    const { token } = await registerUser();
    const event = await createEvent(admin, { seatsAvailable: 10, ...eventOverrides });
    const booking = await api
      .post(`/api/events/${event.id}/book`)
      .set(authHeader(token))
      .send({ tickets });
    return { admin, token, event, booking };
  }

  it('marks the booking cancelled and returns the tickets to the event', async () => {
    const { token, event, booking } = await bookOne(3);

    const res = await api.post(`/api/bookings/${booking.body.id}/cancel`).set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('cancelled');

    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(10); // 10 - 3 + 3
  });

  it('rejects cancelling twice with 409', async () => {
    const { token, booking } = await bookOne();

    await api.post(`/api/bookings/${booking.body.id}/cancel`).set(authHeader(token));
    const second = await api.post(`/api/bookings/${booking.body.id}/cancel`).set(authHeader(token));

    expect(second.status).toBe(409);
    expect(second.body.error.message).toMatch(/cancelled/i);
  });

  it('rejects cancellation by anyone other than the owner with 403', async () => {
    const admin = await createAdmin();
    const event = await createEvent(admin, { seatsAvailable: 10 });
    const alice = await registerUser({ email: 'alice@example.com' });
    const mallory = await registerUser({ email: 'mallory@example.com' });

    const booking = await api
      .post(`/api/events/${event.id}/book`)
      .set(authHeader(alice.token))
      .send({ tickets: 2 });

    const res = await api.post(`/api/bookings/${booking.body.id}/cancel`).set(authHeader(mallory.token));

    expect(res.status).toBe(403);
    expect(res.body.error.message).toMatch(/own/i);
  });

  it('rejects cancellation after the event has started', async () => {
    // Book on an event starting in the near future, then move it into the past.
    const { token, event, booking } = await bookOne(2, { dateTime: daysFromNow(0.02).toISOString() });
    await prisma.event.update({
      where: { id: event.id },
      data: { dateTime: daysFromNow(-1) },
    });

    const res = await api.post(`/api/bookings/${booking.body.id}/cancel`).set(authHeader(token));

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/started|passed/i);
  });

  it('returns 404 for an unknown booking id', async () => {
    const { token } = await registerUser();

    const res = await api.post('/api/bookings/does-not-exist/cancel').set(authHeader(token));

    expect(res.status).toBe(404);
  });

  it('requires authentication', async () => {
    const res = await api.post('/api/bookings/xyz/cancel');
    expect(res.status).toBe(401);
  });

  it('keeps cancelled bookings visible in my bookings with their status', async () => {
    const { token, booking } = await bookOne();

    await api.post(`/api/bookings/${booking.body.id}/cancel`).set(authHeader(token));

    const mine = await api.get('/api/bookings/me').set(authHeader(token));
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0].status).toBe('cancelled');
  });
});
