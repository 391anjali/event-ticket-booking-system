/**
 * Bookings controllers: thin HTTP adapters over the bookings service.
 */
import type { Request, Response } from 'express';
import * as bookingsService from './bookings.service';
import type { BookInput } from './bookings.schema';

/** POST /api/events/:id/book */
export async function book(req: Request, res: Response): Promise<void> {
  const booking = await bookingsService.book(
    req.user!.id,
    req.params.id as string,
    req.body as BookInput,
  );
  res.status(201).json(booking);
}

/** GET /api/bookings/me */
export async function listMine(req: Request, res: Response): Promise<void> {
  res.json(await bookingsService.myBookings(req.user!.id));
}

/** POST /api/bookings/:id/cancel */
export async function cancel(req: Request, res: Response): Promise<void> {
  res.json(await bookingsService.cancel(req.user!.id, req.params.id as string));
}
