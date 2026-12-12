/**
 * API root router: all feature routers are mounted here under /api.
 */
import { Router } from 'express';
import { authRouter } from '../modules/auth/auth.routes';
import { eventsRouter } from '../modules/events/events.routes';
import { bookingsRouter } from '../modules/bookings/bookings.routes';

export const apiRouter = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/events', eventsRouter);
apiRouter.use('/bookings', bookingsRouter);
