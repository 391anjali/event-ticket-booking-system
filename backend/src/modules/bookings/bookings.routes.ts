/**
 * Bookings routes (all protected by requireAuth):
 *   GET  /api/bookings/me      - my bookings
 *   POST /api/bookings/:id/cancel
 *
 * POST /api/events/:id/book lives in the events router because its URL is
 * nested under /events, but delegates to the bookings controller.
 */
import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import * as bookingsController from './bookings.controller';

export const bookingsRouter = Router();

bookingsRouter.use(requireAuth);

bookingsRouter.get('/me', bookingsController.listMine);
bookingsRouter.post('/:id/cancel', bookingsController.cancel);
