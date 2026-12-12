/**
 * Express application factory.
 *
 * Kept separate from `server.ts` (which only starts the listener) so that
 * Supertest can boot the app in-process for the test suite.
 */
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { apiNotFound, errorHandler } from './middleware/errorHandler';
import { apiRouter } from './routes';

export function createApp(): express.Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((o) => o.trim()),
    }),
  );
  app.use(express.json({ limit: '256kb' }));

  // Liveness probe for the frontend dev proxy and health checks.
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptime: process.uptime() });
  });

  app.use('/api', apiRouter);

  // JSON 404 for unknown API routes, then the central error handler.
  app.use('/api', apiNotFound);
  app.use(errorHandler);

  return app;
}

/** Default app instance (used by the server entry point and the test suite). */
export const app = createApp();
