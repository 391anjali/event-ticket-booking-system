/**
 * Events controllers: thin HTTP adapters over the events service.
 */
import type { Request, Response } from 'express';
import * as eventsService from './events.service';
import type { CreateEventInput } from './events.schema';

/** POST /api/events (admin) */
export async function create(req: Request, res: Response): Promise<void> {
  const event = await eventsService.create(req.body as CreateEventInput);
  res.status(201).json(event);
}

/** GET /api/events */
export async function list(_req: Request, res: Response): Promise<void> {
  res.json(await eventsService.listUpcoming());
}

/** GET /api/events/search */
export async function search(_req: Request, res: Response): Promise<void> {
  // Parsed & validated by validateQuery(searchEventsSchema).
  const query = res.locals.query as Parameters<typeof eventsService.search>[0];
  res.json(await eventsService.search(query));
}
