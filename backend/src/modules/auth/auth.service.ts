/**
 * Auth domain service: registration and login.
 * Passwords are hashed with bcrypt; sessions are JWTs signed with the
 * server secret. Responses never expose password material.
 */
import type { User } from '@prisma/client';
import { signToken } from '../../lib/jwt';
import { conflict, unauthorized } from '../../lib/httpError';
import { hashPassword, verifyPassword } from '../../lib/password';
import { prisma } from '../../lib/prisma';
import type { LoginInput, RegisterInput } from './auth.schema';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface Session {
  token: string;
  user: PublicUser;
}

function toPublicUser(user: User): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

/** Sign a JWT for the user and build the client-facing session object. */
function issueSession(user: User): Session {
  return {
    token: signToken({ sub: user.id, email: user.email, role: user.role }),
    user: toPublicUser(user),
  };
}

/** Register a new (always non-admin) account. */
export async function register(input: RegisterInput): Promise<Session> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw conflict('An account with this email already exists. Please log in instead.');
  }

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      role: 'user',
    },
  });

  return issueSession(user);
}

/** Verify credentials and issue a session. */
export async function login(input: LoginInput): Promise<Session> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  // Same error for unknown email and wrong password: no user enumeration.
  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw unauthorized('Invalid email or password.');
  }

  return issueSession(user);
}
