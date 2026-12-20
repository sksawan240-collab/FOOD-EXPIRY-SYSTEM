import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { db, UserDoc } from '../db/store';

export interface AuthPayload {
  userId: string;
  email: string;
  role: 'admin' | 'customer';
}

declare global {
  namespace Express {
    interface Request {
      user?: UserDoc;
      auth?: AuthPayload;
    }
  }
}

export const REFRESH_COOKIE_NAME = 'fg_refresh';

export function signAccessToken(user: UserDoc): string {
  return jwt.sign(
    { userId: user._id, email: user.email, role: user.role },
    env.jwtAccessSecret,
    { expiresIn: '2h' }
  );
}

export function signRefreshToken(user: UserDoc, rememberMe: boolean): string {
  return jwt.sign(
    { userId: user._id, email: user.email, role: user.role },
    env.jwtRefreshSecret,
    { expiresIn: rememberMe ? '30d' : '1d' }
  );
}

export function parseCookies(header?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    out[key] = val;
  }
  return out;
}

export function setRefreshCookie(res: Response, token: string, rememberMe: boolean): void {
  const maxAgeSec = rememberMe ? 30 * 24 * 60 * 60 : 24 * 60 * 60;
  // Emit HttpOnly; Secure; SameSite=None; Partitioned directly so cookies work inside AI Studio HTTPS iframe
  const parts = [
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/api/auth',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
    `Max-Age=${maxAgeSec}`,
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearRefreshCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${REFRESH_COOKIE_NAME}=; Path=/api/auth; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
  );
}

export function verifyCookieOrigin(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }
  try {
    const originHost = new URL(origin).host;
    const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
    const expectedHost = forwardedHost || String(req.headers.host || '');
    const appHost = env.appUrl ? new URL(env.appUrl).host : '';
    const allowed = new Set<string>([expectedHost, appHost, ...env.allowedOrigins.map((o) => {
      try { return new URL(o).host; } catch { return o; }
    })].filter(Boolean));
    if (allowed.has(originHost)) {
      next();
      return;
    }
    res.status(403).json({ error: 'Cross-origin request denied.' });
  } catch {
    res.status(403).json({ error: 'Invalid request origin.' });
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token missing.' });
    return;
  }

  try {
    const payload = jwt.verify(token, env.jwtAccessSecret) as AuthPayload;
    const user = await db.findUserById(payload.userId);
    if (!user || !user.isActive) {
      res.status(401).json({ error: 'Account not found or deactivated.' });
      return;
    }
    req.user = user;
    req.auth = { userId: user._id, email: user.email, role: user.role };
    next();
  } catch {
    res.status(401).json({ error: 'Session expired or invalid token.' });
  }
}

export function requireRole(role: 'admin' | 'customer') {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (req.user.role !== role) {
      res.status(403).json({ error: 'You do not have permission to access this resource.' });
      return;
    }
    next();
  };
}

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait a few minutes.' },
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down.' },
});
