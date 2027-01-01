import { createError, getRequestIP, readBody } from 'h3';
import { z } from 'zod';

const loginSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1).max(128),
});

export default defineEventHandler(async (event) => {
  checkOrigin(event);
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'local';
  rateLimit(`login-ip:${ip}`, 30, 60_000);
  const body = parseBody(loginSchema, await readBody(event));
  const username = body.username.toLowerCase();
  rateLimit(`login-user:${username}`, 12, 60_000);
  const db = useDb();
  const user = db.prepare('SELECT id, username, display_name, password_hash FROM users WHERE username = ?').get(username) as any;
  const ok = user ? await verifyPassword(user.password_hash, body.password) : false;
  if (!user || !ok) throw createError({ statusCode: 401, statusMessage: 'Tên đăng nhập hoặc mật khẩu không đúng.' });
  createSession(event, user.id);
  return { user: { id: user.id, username: user.username, displayName: user.display_name || null } };
});
