/**
 * Bookings domain service.
 *
 * Business rules enforced here (straight from the kata):
 *  - tickets must be a whole number >= 1 and <= seats available,
 *    and seats only ever change on success (conditional UPDATE)
 *  - an event that already started cannot be booked
 *  - the booking stores the total price at *booking time* (price x tickets)
 *  - only the owner can cancel, only before the event starts, and only once;
 *    cancellation restores the tickets to the event
 */
import type { Booking, Event } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { badRequest, conflict, forbidden, notFound } from '../../lib/httpError';
import { toEventDTO, type EventDTO } from '../events/events.service';
import type { BookInput } from './bookings.schema';

export interface BookingDTO {
  id: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: string;
  event: EventDTO;
}

type BookingWithEvent = Booking & { event: Event };

function toBookingDTO(booking: BookingWithEvent): BookingDTO {
  return {
    id: booking.id,
    tickets: booking.tickets,
    totalPrice: booking.totalCents / 100,
    bookedAt: booking.bookedAt.toISOString(),
    status: booking.status,
    event: toEventDTO(booking.event),
  };
}

/** Book `tickets` seats for an event, atomically. */
export async function book(userId: string, eventId: string, input: BookInput): Promise<BookingDTO> {
  return prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw notFound('Event not found.');
    }

    // Rule: past (or in-progress) events cannot be booked.
    if (event.dateTime.getTime() <= Date.now()) {
      throw badRequest(
        'This event has already started or has already taken place and can no longer be booked.',
      );
    }

    // Conditional update: only decrements while enough seats remain, which
    // makes overbooking impossible even under concurrent requests.
    const updated = await tx.event.updateMany({
      where: { id: eventId, seatsAvailable: { gte: input.tickets } },
      data: { seatsAvailable: { decrement: input.tickets } },
    });

    if (updated.count === 0) {
      // Seats were never touched - throw a clear, honest message.
      throw badRequest(`Not enough seats available: only ${event.seatsAvailable} seat(s) remain.`);
    }

    const booking = await tx.booking.create({
      data: {
        userId,
        eventId,
        tickets: input.tickets,
        // Price locked at booking time.
        totalCents: event.priceCents * input.tickets,
        status: 'confirmed',
      },
      include: { event: true }, // read after the decrement -> already lowered
    });

    return toBookingDTO(booking);
  });
}

/** All bookings of the signed-in user, newest first. */
export async function myBookings(userId: string): Promise<BookingDTO[]> {
  const bookings = await prisma.booking.findMany({
    where: { userId },
    include: { event: true },
    orderBy: { bookedAt: 'desc' },
  });
  return bookings.map(toBookingDTO);
}

/** Cancel a booking: owner-only, before the event starts, only once. */
export async function cancel(userId: string, bookingId: string): Promise<BookingDTO> {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { event: true },
    });
    if (!booking) {
      throw notFound('Booking not found.');
    }

    if (booking.userId !== userId) {
      throw forbidden('You can only cancel your own bookings.');
    }

    if (booking.status === 'cancelled') {
      throw conflict('This booking has already been cancelled.');
    }

    if (booking.event.dateTime.getTime() <= Date.now()) {
      throw badRequest(
        'This event has already started or has already taken place; its bookings can no longer be cancelled.',
      );
    }

    const updated = await tx.booking.update({
      where: { id: bookingId },
      data: { status: 'cancelled' },
    });

    // Return the tickets to the event's pool.
    const event = await tx.event.update({
      where: { id: booking.eventId },
      data: { seatsAvailable: { increment: booking.tickets } },
    });

    return toBookingDTO({ ...updated, event });
  });
}
