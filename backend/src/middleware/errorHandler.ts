/**
 * Central error handler.
 *
 * Every error thrown anywhere in the request pipeline ends up here and is
 * converted into the JSON envelope `{ "error": { "message": "..." } }`.
 * HttpErrors keep their status; anything else is a 500 (full details only
 * outside production).
 */
import type { ErrorRequestHandler, Request, Response } from 'express';
import { env } from '../config/env';
import { HttpError } from '../lib/httpError';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const status = err instanceof HttpError ? err.status : 500;
  const message = err.message || 'Internal server error';

  if (status >= 500) {
    // eslint-disable-next-line no-console
    console.error('[error]', err);
  }

  res.status(status).json({
    error: {
      message: status >= 500 && env.nodeEnv === 'production' ? 'Internal server error' : message,
    },
  });
};

/**
 * JSON 404 for unknown API paths (keeps the API contract consistent;
 * non-API paths fall through to Express' default HTML 404).
 */
export function apiNotFound(req: Request, res: Response): void {
  res.status(404).json({ error: { message: `Cannot ${req.method} ${req.path}` } });
}
