import crypto from 'node:crypto';
import { hash as argonHash, verify as argonVerify } from '@node-rs/argon2';
import { createError, getCookie, setCookie, deleteCookie } from 'h3';
import type { H3Event } from 'h3';
import { useDb } from './db';

export interface SessionUser {
  id: number;
  username: string;
  displayName: string | null;
}

export const SESSION_COOKIE = 'kasio_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

// Argon2id nhẹ hơn mức OWASP mặc định (m=19456, t=2) cho VPS nhỏ.
// Hash cũ vẫn verify được vì tham số được lưu trong chuỗi hash Argon2.
export async function hashPassword(password: string) {
  return argonHash(password, {
    algorithm: 2, // Argon2id — enum trong @node-rs/argon2 là const enum, không dùng được với verbatimModuleSyntax
    memoryCost: 8192,
    timeCost: 2,
    parallelism: 1,
  });
}

export async function verifyPassword(storedHash: string, password: string) {
  try {
    return await argonVerify(storedHash, password);
  } catch {
    return false;
  }
}

export function createSession(event: H3Event, userId: number) {
  const db = useDb();
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at, last_seen_at, user_agent)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, userId, sha256(token), now, now + SESSION_TTL_MS, now, String(event.node.req.headers['user-agent'] || '').slice(0, 255));
  setCookie(event, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === '1' || event.node.req.headers['x-forwarded-proto'] === 'https' || Boolean((event.node.req.socket as any)?.encrypted),
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
  return id;
}

export function destroySession(event: H3Event) {
  const token = getCookie(event, SESSION_COOKIE);
  if (token) {
    useDb().prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  }
  deleteCookie(event, SESSION_COOKIE, { path: '/' });
}

export function findSessionUser(event: H3Event): SessionUser | null {
  const token = getCookie(event, SESSION_COOKIE);
  if (!token) return null;
  const db = useDb();
  const row = db.prepare(
    `SELECT u.id, u.username, u.display_name, s.id AS session_id, s.last_seen_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`
  ).get(sha256(token), Date.now()) as any;
  if (!row) return null;
  // Touch last_seen at most every 5 minutes to avoid write amplification.
  if (Date.now() - row.last_seen_at > 5 * 60 * 1000) {
    db.prepare('UPDATE sessions SET last_seen_at = ? WHERE id = ?').run(Date.now(), row.session_id);
  }
  return { id: row.id, username: row.username, displayName: row.display_name };
}

export function requireUser(event: H3Event): SessionUser {
  const user = event.context.user || findSessionUser(event);
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: 'Bạn cần đăng nhập để tiếp tục.' });
  }
  return user as SessionUser;
}

export function checkOrigin(event: H3Event) {
  const origin = event.node.req.headers.origin;
  if (!origin) return;
  const host = event.node.req.headers.host;
  try {
    const parsed = new URL(origin);
    if (parsed.host !== host) {
      throw createError({ statusCode: 403, statusMessage: 'Origin không hợp lệ.' });
    }
  } catch (err: any) {
    if (err?.statusCode) throw err;
    throw createError({ statusCode: 403, statusMessage: 'Origin không hợp lệ.' });
  }
}

// Simple in-memory fixed-window limiter for auth attempts.
const attempts = new Map<string, number[]>();
export function rateLimit(key: string, max = 12, windowMs = 60_000) {
  const now = Date.now();
  const list = (attempts.get(key) || []).filter((t) => now - t < windowMs);
  if (list.length >= max) {
    throw createError({ statusCode: 429, statusMessage: 'Quá nhiều yêu cầu, vui lòng thử lại sau ít phút.' });
  }
  list.push(now);
  attempts.set(key, list);
  if (attempts.size > 5000) attempts.clear();
}
