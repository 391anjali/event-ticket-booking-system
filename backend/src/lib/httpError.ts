/**
 * Typed HTTP errors.
 *
 * Routes throw these (or let zod/db errors bubble) and the central error
 * handler converts them into a consistent JSON envelope:
 *
 *   { "error": { "message": "..." } }
 */

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export const badRequest = (message: string) => new HttpError(400, message);

export const unauthorized = (message = 'Authentication required') => new HttpError(401, message);

export const forbidden = (message = 'You do not have permission to perform this action') =>
  new HttpError(403, message);

export const notFound = (message = 'Resource not found') => new HttpError(404, message);

export const conflict = (message: string) => new HttpError(409, message);
