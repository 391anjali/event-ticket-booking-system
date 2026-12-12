/**
 * Events feature tests, cycle 1: creation (admin-only, unique event code),
 * the upcoming-events list, and the search endpoint with all its filters.
 *
 * Business rules covered here (from the kata):
 *  - every /api/events route requires authentication
 *  - POST is admin-only
 *  - event codes are unique -> 409 with a clear error
 *  - the list only shows upcoming events
 *  - search filters: name, venue, category, date range, price range
 */
import {
  api,
  authHeader,
  createAdmin,
  createEvent,
  eventPayload,
  daysFromNow,
  registerUser,
  resetDatabase,
} from './helpers';
import { prisma } from '../src/lib/prisma';

describe('POST /api/events (admin only)', () => {
  beforeEach(resetDatabase);

  it('lets an admin create an event and echoes the stored fields', async () => {
    const admin = await createAdmin();
    const res = await api
      .post('/api/events')
      .set(authHeader(admin))
      .send(eventPayload({ name: 'Coldplay Live', price: 59.99 }));

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      eventCode: expect.any(String),
      name: 'Coldplay Live',
      venue: 'Grand Arena',
      category: 'concert',
      ticketPrice: 59.99,
      seatsAvailable: 50,
    });
    expect(typeof res.body.dateTime).toBe('string');
    expect(new Date(res.body.dateTime).getTime()).not.toBeNaN();
    expect(res.body.id).toEqual(expect.any(String));
  });

  it('rejects a missing token with 401', async () => {
    const res = await api.post('/api/events').send(eventPayload());
    expect(res.status).toBe(401);
  });

  it('rejects a non-admin user with 403', async () => {
    const { token } = await registerUser();
    const res = await api.post('/api/events').set(authHeader(token)).send(eventPayload());
    expect(res.status).toBe(403);
    expect(res.body.error.message).toMatch(/admin/i);
  });

  it('rejects a duplicate event code with 409 and a clear message', async () => {
    const admin = await createAdmin();
    await createEvent(admin, { eventCode: 'UNIQUE-1' });

    const res = await api
      .post('/api/events')
      .set(authHeader(admin))
      .send(eventPayload({ eventCode: 'UNIQUE-1', name: 'Another Event' }));

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/event code/i);
    expect(res.body.error.message).toMatch(/UNIQUE-1/);
  });

  it('rejects a missing name with 400', async () => {
    const admin = await createAdmin();
    const payload = eventPayload() as Record<string, unknown>;
    delete payload.name;

    const res = await api.post('/api/events').set(authHeader(admin)).send(payload);

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/name/i);
  });

  it('rejects an unknown category with 400', async () => {
    const admin = await createAdmin();
    const res = await api
      .post('/api/events')
      .set(authHeader(admin))
      .send(eventPayload({ category: 'party' }));

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/category/i);
  });

  it('rejects a negative price with 400', async () => {
    const admin = await createAdmin();
    const res = await api
      .post('/api/events')
      .set(authHeader(admin))
      .send(eventPayload({ price: -10 }));

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/price/i);
  });

  it('rejects a price with more than two decimal places with 400', async () => {
    const admin = await createAdmin();
    const res = await api
      .post('/api/events')
      .set(authHeader(admin))
      .send(eventPayload({ price: 10.555 }));

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/price/i);
  });

  it('rejects a non-integer or negative seat count with 400', async () => {
    const admin = await createAdmin();

    const nonInteger = await api
      .post('/api/events')
      .set(authHeader(admin))
      .send(eventPayload({ seatsAvailable: 10.5 }));
    expect(nonInteger.status).toBe(400);

    const negative = await api
      .post('/api/events')
      .set(authHeader(admin))
      .send(eventPayload({ seatsAvailable: -5 }));
    expect(negative.status).toBe(400);
  });

  it('rejects an invalid dateTime with 400', async () => {
    const admin = await createAdmin();
    const res = await api
      .post('/api/events')
      .set(authHeader(admin))
      .send(eventPayload({ dateTime: 'not-a-date' }));

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/date/i);
  });
});

describe('GET /api/events (upcoming list)', () => {
  beforeEach(resetDatabase);

  it('requires authentication', async () => {
    const res = await api.get('/api/events');
    expect(res.status).toBe(401);
  });

  it('returns only upcoming events, sorted by date ascending', async () => {
    const admin = await createAdmin();
    const early = await createEvent(admin, { name: 'Early', dateTime: daysFromNow(3).toISOString() });
    const late = await createEvent(admin, { name: 'Late', dateTime: daysFromNow(10).toISOString() });

    // A past event that must never appear.
    await prisma.event.create({
      data: {
        eventCode: 'PAST-1',
        name: 'Already Happened',
        venue: 'Old Venue',
        category: 'concert',
        dateTime: daysFromNow(-2),
        priceCents: 10000,
        seatsAvailable: 10,
      },
    });

    const res = await api.get('/api/events').set(authHeader(admin));

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body.map((e: { id: string }) => e.id)).toEqual([early.id, late.id]);
    expect(res.body.some((e: { name: string }) => e.name === 'Already Happened')).toBe(false);
  });

  it('returns ticket prices as decimal numbers, not cents', async () => {
    const admin = await createAdmin();
    await createEvent(admin, { price: 2500 });

    const res = await api.get('/api/events').set(authHeader(admin));

    expect(res.status).toBe(200);
    expect(res.body[0].ticketPrice).toBe(2500);
    expect(res.body[0]).not.toHaveProperty('priceCents');
  });
});

describe('GET /api/events/search', () => {
  beforeEach(resetDatabase);

  it('requires authentication', async () => {
    const res = await api.get('/api/events/search?name=x');
    expect(res.status).toBe(401);
  });

  it('filters by name substring, case-insensitively', async () => {
    const admin = await createAdmin();
    await createEvent(admin, { name: 'Coldplay Music of the Spheres' });
    await createEvent(admin, { name: 'Rock Legends Night' });

    const res = await api.get('/api/events/search?name=coldplay').set(authHeader(admin));

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].name).toBe('Coldplay Music of the Spheres');
  });

  it('filters by venue substring', async () => {
    const admin = await createAdmin();
    await createEvent(admin, { venue: 'DY Patil Stadium, Mumbai' });
    await createEvent(admin, { venue: 'Narendra Modi Stadium, Ahmedabad' });

    const res = await api.get('/api/events/search?venue=mumbai').set(authHeader(admin));

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].venue).toBe('DY Patil Stadium, Mumbai');
  });

  it('filters by exact category', async () => {
    const admin = await createAdmin();
    await createEvent(admin, { name: 'Rock Show', category: 'concert' });
    await createEvent(admin, { name: 'Finals Match', category: 'sports' });

    const res = await api.get('/api/events/search?category=sports').set(authHeader(admin));

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].name).toBe('Finals Match');
  });

  it('filters by date range (dateFrom/dateTo)', async () => {
    const admin = await createAdmin();
    await createEvent(admin, { name: 'Too early', dateTime: daysFromNow(3).toISOString() });
    const inRange = await createEvent(admin, { name: 'In range', dateTime: daysFromNow(10).toISOString() });
    await createEvent(admin, { name: 'Too late', dateTime: daysFromNow(20).toISOString() });

    const res = await api
      .get(`/api/events/search?dateFrom=${daysFromNow(5).toISOString()}&dateTo=${daysFromNow(15).toISOString()}`)
      .set(authHeader(admin));

    expect(res.status).toBe(200);
    expect(res.body.map((e: { id: string }) => e.id)).toEqual([inRange.id]);
  });

  it('filters by price range (minPrice/maxPrice)', async () => {
    const admin = await createAdmin();
    await createEvent(admin, { name: 'Cheap', price: 100 });
    const mid = await createEvent(admin, { name: 'Mid', price: 500 });
    await createEvent(admin, { name: 'Expensive', price: 5000 });

    const res = await api
      .get('/api/events/search?minPrice=200&maxPrice=900')
      .set(authHeader(admin));

    expect(res.status).toBe(200);
    expect(res.body.map((e: { id: string }) => e.id)).toEqual([mid.id]);
  });

  it('combines multiple filters', async () => {
    const admin = await createAdmin();
    await createEvent(admin, { name: 'Goa Concert', venue: 'Goa', category: 'concert', price: 100 });
    const match = await createEvent(admin, {
      name: 'Goa Concert Special',
      venue: 'Goa',
      category: 'concert',
      price: 800,
    });
    await createEvent(admin, { name: 'Goa Conference', venue: 'Goa', category: 'conference', price: 800 });

    const res = await api
      .get('/api/events/search?name=goa&category=concert&minPrice=500')
      .set(authHeader(admin));

    expect(res.status).toBe(200);
    expect(res.body.map((e: { id: string }) => e.id)).toEqual([match.id]);
  });

  it('never returns past events even when they match the filters', async () => {
    const admin = await createAdmin();
    await createEvent(admin, { name: 'Past Goa Concert', venue: 'Goa' });
    await prisma.event.create({
      data: {
        eventCode: 'PAST-2',
        name: 'Old Goa Concert',
        venue: 'Goa',
        category: 'concert',
        dateTime: daysFromNow(-1),
        priceCents: 10000,
        seatsAvailable: 10,
      },
    });

    const res = await api.get('/api/events/search?name=goa').set(authHeader(admin));

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].name).toBe('Past Goa Concert');
  });

  it('returns an empty array when nothing matches', async () => {
    const admin = await createAdmin();
    const res = await api.get('/api/events/search?name=zzz-no-match').set(authHeader(admin));

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('rejects an invalid dateFrom with 400', async () => {
    const admin = await createAdmin();
    const res = await api
      .get('/api/events/search?dateFrom=not-a-date')
      .set(authHeader(admin));

    expect(res.status).toBe(400);
  });
});

describe('PUT /api/events/:id (admin only)', () => {
  beforeEach(resetDatabase);

  it('updates the provided fields and returns the fresh event', async () => {
    const admin = await createAdmin();
    const event = await createEvent(admin, { name: 'Original Name', price: 100 });

    const res = await api
      .put(`/api/events/${event.id}`)
      .set(authHeader(admin))
      .send({ name: 'New Name', price: 250.5 });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe('New Name');
    expect(res.body.ticketPrice).toBe(250.5);
    expect(res.body.venue).toBe('Grand Arena'); // untouched field
    expect(new Date(res.body.dateTime).toISOString()).toBe(new Date(event.dateTime).toISOString());
  });

  it('rejects a non-admin user with 403', async () => {
    const admin = await createAdmin();
    const event = await createEvent(admin);
    const { token } = await registerUser();

    const res = await api
      .put(`/api/events/${event.id}`)
      .set(authHeader(token))
      .send({ name: 'Hijacked' });

    expect(res.status).toBe(403);
  });

  it('rejects an update to a duplicate event code with 409', async () => {
    const admin = await createAdmin();
    const first = await createEvent(admin, { eventCode: 'CODE-A' });
    const second = await createEvent(admin, { eventCode: 'CODE-B' });

    const res = await api
      .put(`/api/events/${second.id}`)
      .set(authHeader(admin))
      .send({ eventCode: 'CODE-A' });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/CODE-A/);

    // The first event keeps its own code without a self-conflict.
    const keepOwn = await api
      .put(`/api/events/${first.id}`)
      .set(authHeader(admin))
      .send({ eventCode: 'CODE-A' });
    expect(keepOwn.status).toBe(200);
  });

  it('returns 404 for an unknown event id', async () => {
    const admin = await createAdmin();
    const res = await api
      .put('/api/events/does-not-exist')
      .set(authHeader(admin))
      .send({ name: 'New Name' });

    expect(res.status).toBe(404);
  });

  it('rejects an empty update body with 400', async () => {
    const admin = await createAdmin();
    const event = await createEvent(admin);

    const res = await api.put(`/api/events/${event.id}`).set(authHeader(admin)).send({});

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/at least one field/i);
  });

  it('validates updated fields with the same rules as creation', async () => {
    const admin = await createAdmin();
    const event = await createEvent(admin);

    const badCategory = await api
      .put(`/api/events/${event.id}`)
      .set(authHeader(admin))
      .send({ category: 'opera' });
    expect(badCategory.status).toBe(400);

    const badPrice = await api
      .put(`/api/events/${event.id}`)
      .set(authHeader(admin))
      .send({ price: 1.999 });
    expect(badPrice.status).toBe(400);
  });
});

describe('DELETE /api/events/:id (admin only)', () => {
  beforeEach(resetDatabase);

  it('deletes an event with 204 and removes it from the list', async () => {
    const admin = await createAdmin();
    const event = await createEvent(admin);

    const del = await api.delete(`/api/events/${event.id}`).set(authHeader(admin));
    expect(del.status).toBe(204);

    const list = await api.get('/api/events').set(authHeader(admin));
    expect(list.body).toHaveLength(0);
  });

  it('rejects a non-admin user with 403', async () => {
    const admin = await createAdmin();
    const event = await createEvent(admin);
    const { token } = await registerUser();

    const res = await api.delete(`/api/events/${event.id}`).set(authHeader(token));

    expect(res.status).toBe(403);
  });

  it('returns 404 for an unknown event id', async () => {
    const admin = await createAdmin();
    const res = await api.delete('/api/events/does-not-exist').set(authHeader(admin));
    expect(res.status).toBe(404);
  });

  it('refuses to delete an event that still has confirmed bookings (409)', async () => {
    const admin = await createAdmin();
    const { user } = await registerUser();
    const event = await createEvent(admin, { seatsAvailable: 10 });

    // A confirmed booking blocks deletion (row inserted directly so this
    // cycle only depends on the events module).
    await prisma.booking.create({
      data: { userId: user.id, eventId: event.id, tickets: 2, totalCents: 200, status: 'confirmed' },
    });

    const res = await api.delete(`/api/events/${event.id}`).set(authHeader(admin));

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/booking/i);

    // Still listed: the delete was rejected.
    const list = await api.get('/api/events').set(authHeader(admin));
    expect(list.body.map((e: { id: string }) => e.id)).toContain(event.id);
  });

  it('allows deleting an event whose bookings were all cancelled', async () => {
    const admin = await createAdmin();
    const { user } = await registerUser();
    const event = await createEvent(admin, { seatsAvailable: 10 });

    await prisma.booking.create({
      data: { userId: user.id, eventId: event.id, tickets: 2, totalCents: 200, status: 'cancelled' },
    });

    const res = await api.delete(`/api/events/${event.id}`).set(authHeader(admin));
    expect(res.status).toBe(204);
  });
});

describe('POST /api/events/:id/add-seats (admin only)', () => {
  beforeEach(resetDatabase);

  it('increases seatsAvailable by the given amount', async () => {
    const admin = await createAdmin();
    const event = await createEvent(admin, { seatsAvailable: 50 });

    const res = await api
      .post(`/api/events/${event.id}/add-seats`)
      .set(authHeader(admin))
      .send({ seats: 25 });

    expect(res.status).toBe(200);
    expect(res.body.seatsAvailable).toBe(75);
  });

  it('rejects zero, negative, fractional or missing seat counts with 400', async () => {
    const admin = await createAdmin();
    const event = await createEvent(admin);

    for (const seats of [0, -5, 2.5, 'x', undefined]) {
      const res = await api
        .post(`/api/events/${event.id}/add-seats`)
        .set(authHeader(admin))
        .send(seats === undefined ? {} : { seats });
      expect(res.status).toBe(400);
    }
  });

  it('returns 404 for an unknown event id', async () => {
    const admin = await createAdmin();
    const res = await api
      .post('/api/events/does-not-exist/add-seats')
      .set(authHeader(admin))
      .send({ seats: 10 });
    expect(res.status).toBe(404);
  });

  it('rejects a non-admin user with 403', async () => {
    const admin = await createAdmin();
    const event = await createEvent(admin);
    const { token } = await registerUser();

    const res = await api
      .post(`/api/events/${event.id}/add-seats`)
      .set(authHeader(token))
      .send({ seats: 10 });

    expect(res.status).toBe(403);
  });
});
