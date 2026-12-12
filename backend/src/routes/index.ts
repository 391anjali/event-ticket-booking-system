/**
 * API root router: all feature routers are mounted here under /api.
 */
import { Router } from 'express';
import { authRouter } from '../modules/auth/auth.routes';
import { eventsRouter } from '../modules/events/events.routes';

export const apiRouter = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/events', eventsRouter);
