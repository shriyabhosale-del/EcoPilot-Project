import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import {
  SESSION_COOKIE_NAME,
  SESSION_DURATION_SECONDS,
  SessionPayload,
  createSessionToken,
  verifySessionToken,
} from "./session";

export {
  SESSION_COOKIE_NAME,
  SESSION_DURATION_SECONDS,
  createSessionToken,
  verifySessionToken,
  type SessionPayload,
};

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export interface AuthenticatedContext {
  user: {
    id: string;
    name: string;
    email: string;
  };
  business: {
    id: string;
    businessName: string;
    businessCategory: string;
    location: string;
    isDemo: boolean;
  };
}

/**
 * Derives the authenticated user and their owned restaurant strictly from the
 * server-side verified session cookie and database lookup. Never trusts client IDs.
 */
export async function getAuthenticatedContext(): Promise<AuthenticatedContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await verifySessionToken(token);
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      name: true,
      email: true,
      businessProfile: {
        select: {
          id: true,
          businessName: true,
          businessCategory: true,
          location: true,
          isDemo: true,
        },
      },
    },
  });

  if (!user || !user.businessProfile) {
    return null;
  }

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
    business: user.businessProfile,
  };
}
