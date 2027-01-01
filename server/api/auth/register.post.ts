import { createError, getRequestIP, readBody } from 'h3';
import { z } from 'zod';

const registerSchema = z.object({
  username: usernameSchema,
  password: z.string().min(8).max(128),
  displayName: z.string().trim().max(60).optional(),
});

export default defineEventHandler(async (event) => {
  checkOrigin(event);
  rateLimit(`register:${getRequestIP(event, { xForwardedFor: true }) || 'local'}`, 10, 60_000);
  const body = parseBody(registerSchema, await readBody(event));
  const username = body.username.toLowerCase();
  const db = useDb();
  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (exists) throw createError({ statusCode: 409, statusMessage: 'Tên đăng nhập đã được sử dụng.' });
  const now = Date.now();
  const passwordHash = await hashPassword(body.password);
  const info = db.prepare(
    'INSERT INTO users (username, display_name, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
  ).run(username, body.displayName?.trim() || null, passwordHash, now, now);
  const userId = Number(info.lastInsertRowid);
  createSession(event, userId);
  return { user: { id: userId, username, displayName: body.displayName?.trim() || null } };
});
