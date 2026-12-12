/**
 * Events domain service.
 *
 * Owns the event business rules:
 *  - event codes are unique (clear 409 on duplicates, race-safe)
 *  - money is stored as integer cents, surfaced as decimals
 *  - browsing (list & search) only ever shows *upcoming* events
 */
import type { Event } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { conflict, notFound } from '../../lib/httpError';
import type { CreateEventInput, SearchEventsQuery, UpdateEventInput } from './events.schema';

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

/** Convert a DB row (integer cents) into the API shape (decimal currency). */
export function toEventDTO(event: Event): EventDTO {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime.toISOString(),
    ticketPrice: event.priceCents / 100,
    seatsAvailable: event.seatsAvailable,
  };
}

export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

/** Create a new event as admin. Duplicate codes are rejected with 409. */
export async function create(input: CreateEventInput): Promise<EventDTO> {
  const existing = await prisma.event.findUnique({ where: { eventCode: input.eventCode } });
  if (existing) {
    throw conflict(`Event code "${input.eventCode}" is already in use. Event codes must be unique.`);
  }

  try {
    const event = await prisma.event.create({
      data: {
        eventCode: input.eventCode,
        name: input.name,
        venue: input.venue,
        category: input.category,
        dateTime: input.dateTime,
        priceCents: toCents(input.price),
        seatsAvailable: input.seatsAvailable,
      },
    });
    return toEventDTO(event);
  } catch (error) {
    // Race safety: a concurrent insert with the same code hits the unique index.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw conflict(`Event code "${input.eventCode}" is already in use. Event codes must be unique.`);
    }
    throw error;
  }
}

/** All upcoming events, chronologically. Past events are never listed. */
export async function listUpcoming(): Promise<EventDTO[]> {
  const events = await prisma.event.findMany({
    where: { dateTime: { gt: new Date() } },
    orderBy: { dateTime: 'asc' },
  });
  return events.map(toEventDTO);
}

/**
 * Search upcoming events by name / venue / category / date range / price range.
 * Because browsing is for booking, past events are excluded even when they
 * match the given filters.
 */
export async function search(query: SearchEventsQuery): Promise<EventDTO[]> {
  const now = new Date();

  const dateTime: Prisma.EventWhereInput['dateTime'] = {
    // Never surface events that have already started, regardless of filters.
    gt: query.dateFrom && query.dateFrom > now ? query.dateFrom : now,
  };
  if (query.dateTo) {
    dateTime.lt = query.dateTo;
  }

  const where: Prisma.EventWhereInput = { dateTime };

  if (query.name) where.name = { contains: query.name };
  if (query.venue) where.venue = { contains: query.venue };
  if (query.category) where.category = query.category;
  if (query.minPrice !== undefined) where.priceCents = { gte: toCents(query.minPrice) };
  if (query.maxPrice !== undefined) {
    where.priceCents = { ...(where.priceCents as object), lte: toCents(query.maxPrice) };
  }

  const events = await prisma.event.findMany({ where, orderBy: { dateTime: 'asc' } });
  return events.map(toEventDTO);
}

/** Fetch a single event row or throw 404 (shared by update/delete/add-seats). */
export async function getEventOr404(id: string): Promise<Event> {
  const event = await prisma.event.findUnique({ where: { id } });
  if (!event) {
    throw notFound('Event not found.');
  }
  return event;
}

/**
 * Update an event. When a new event code is supplied it must not collide
 * with a *different* event (keeping the event's own code is fine).
 */
export async function update(id: string, input: UpdateEventInput): Promise<EventDTO> {
  const event = await getEventOr404(id);

  if (input.eventCode && input.eventCode !== event.eventCode) {
    const existing = await prisma.event.findUnique({ where: { eventCode: input.eventCode } });
    if (existing) {
      throw conflict(`Event code "${input.eventCode}" is already in use by another event.`);
    }
  }

  try {
    const updated = await prisma.event.update({
      where: { id },
      data: {
        ...(input.eventCode !== undefined && { eventCode: input.eventCode }),
        ...(input.name !== undefined && { name: input.name }),
        ...(input.venue !== undefined && { venue: input.venue }),
        ...(input.category !== undefined && { category: input.category }),
        ...(input.dateTime !== undefined && { dateTime: input.dateTime }),
        ...(input.price !== undefined && { priceCents: toCents(input.price) }),
        ...(input.seatsAvailable !== undefined && { seatsAvailable: input.seatsAvailable }),
      },
    });
    return toEventDTO(updated);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw conflict(`Event code "${input.eventCode}" is already in use by another event.`);
    }
    throw error;
  }
}

/**
 * Delete an event. Business rule: an event with confirmed bookings cannot
 * be deleted - cancel those bookings first. Cancelled-only bookings are
 * removed with the event (cascade).
 */
export async function remove(id: string): Promise<void> {
  await getEventOr404(id);

  const confirmed = await prisma.booking.count({ where: { eventId: id, status: 'confirmed' } });
  if (confirmed > 0) {
    throw conflict(
      `This event cannot be deleted: ${confirmed} confirmed booking(s) exist. Cancel them first.`,
    );
  }

  await prisma.event.delete({ where: { id } });
}

/** Add seats to an event (admin capacity management). Returns the updated event. */
export async function addSeats(id: string, seats: number): Promise<EventDTO> {
  await getEventOr404(id);

  const updated = await prisma.event.update({
    where: { id },
    data: { seatsAvailable: { increment: seats } },
  });
  return toEventDTO(updated);
}
