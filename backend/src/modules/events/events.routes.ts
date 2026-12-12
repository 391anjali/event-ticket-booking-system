/**
 * Events routes.
 *
 * Per the assessment, every /api/events endpoint is protected:
 *  - list/search: any authenticated user
 *  - create (and later update/delete/add-seats): admin only
 */
import { Router } from 'express';
import { requireAdmin, requireAuth } from '../../middleware/auth';
import { validateBody, validateQuery } from '../../middleware/validate';
import * as eventsController from './events.controller';
import { addSeatsSchema, createEventSchema, searchEventsSchema, updateEventSchema } from './events.schema';

export const eventsRouter = Router();

eventsRouter.use(requireAuth);

// Declare /search before any /:id-style route so it is never shadowed.
eventsRouter.get('/search', validateQuery(searchEventsSchema), eventsController.search);
eventsRouter.get('/', eventsController.list);
eventsRouter.post('/', requireAdmin, validateBody(createEventSchema), eventsController.create);
eventsRouter.put('/:id', requireAdmin, validateBody(updateEventSchema), eventsController.update);
eventsRouter.delete('/:id', requireAdmin, eventsController.remove);
eventsRouter.post(
  '/:id/add-seats',
  requireAdmin,
  validateBody(addSeatsSchema),
  eventsController.addSeats,
);
