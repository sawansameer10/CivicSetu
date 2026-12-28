import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../services/dataStore.ts';
import type { UserRole } from '../../src/types/civic.ts';

const RUNTIME_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');
export const SESSION_COOKIE_NAME = 'civicsetu_session';

function getJwtSecret(): string {
  return process.env.JWT_SECRET?.trim() || RUNTIME_FALLBACK_SECRET;
}

export interface AuthTokenPayload {
  userId: string;
  role: UserRole;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    role: UserRole;
    email: string;
    fullName: string;
    departmentId: string | null;
  };
  authMethod?: 'bearer' | 'cookie';
}

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure || String(req.headers['x-forwarded-proto'] || '').includes('https');
  const maxAgeMs = 7 * 24 * 60 * 60 * 1000;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(maxAgeMs / 1000)}`,
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Strict');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure || String(req.headers['x-forwarded-proto'] || '').includes('https');
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Strict');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function extractToken(req: Request): { token: string | null; method: 'bearer' | 'cookie' | null } {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return { token: header.slice(7).trim(), method: 'bearer' };
  }
  const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
  if (cookies && cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], method: 'cookie' };
  }
  return { token: null, method: null };
}

function hasValidCsrfCheck(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  if (req.headers['x-requested-with']) return true;
  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  if (!origin || !host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { token, method } = extractToken(req);
    if (!token || !method) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    if (method === 'cookie' && !hasValidCsrfCheck(req)) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }

    const decoded = jwt.verify(token, getJwtSecret()) as AuthTokenPayload;
    const user = await db.findUserById(decoded.userId);
    if (!user || !user.isActive) {
      res.status(401).json({ error: 'Account unavailable or session expired.' });
      return;
    }
    if (user.role === 'staff' && !user.isApproved) {
      res.status(403).json({ error: 'Your staff account is pending administrator approval.' });
      return;
    }
    req.user = {
      id: user.id,
      role: user.role,
      email: user.email,
      fullName: user.fullName,
      departmentId: user.departmentId,
    };
    req.authMethod = method;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

/** Rejects objects containing MongoDB operator keys (`$` or `.`) from user input. */
export function sanitizePlainObject(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (key.startsWith('$') || key.includes('.')) continue;
    clean[key] = value;
  }
  return clean;
}

export function validateAttachmentDataUrl(
  value: string,
  kind: 'image' | 'video'
): boolean {
  if (typeof value !== 'string') return false;
  if (value.startsWith('/src/assets/images/')) return true;
  if (/^https:\/\//i.test(value)) {
    try {
      const u = new URL(value);
      return u.protocol === 'https:';
    } catch {
      return false;
    }
  }
  if (kind === 'image') {
    if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(value)) return false;
    // Max ~4MB base64 payload (~3MB binary)
    return value.length <= 4 * 1024 * 1024;
  }
  if (!/^data:video\/(mp4|webm);base64,/i.test(value)) return false;
  return value.length <= 10 * 1024 * 1024;
}
