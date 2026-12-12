/**
 * Express request augmentation: after `requireAuth` runs, `req.user` holds
 * the authenticated identity decoded from the JWT.
 */
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
      };
    }
  }
}

export {};
