#!/usr/bin/env bun
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));

function loadPkg(name) {
  const candidates = [
    name,
    path.resolve(process.cwd(), '.output/server/node_modules', name),
    path.resolve(here, '../.output/server/node_modules', name),
  ];
  for (const candidate of candidates) {
    try {
      const mod = require(candidate);
      return mod?.default && !mod.hash && mod.default.hash ? mod.default : mod;
    } catch {}
  }
  throw new Error(`Không nạp được package "${name}". Hãy chạy trong thư mục dự án hoặc container.`);
}

const Database = loadPkg('better-sqlite3');
const argon = loadPkg('@node-rs/argon2');
const dbPath = process.env.DB_PATH || path.resolve(process.cwd(), 'data/kasio.db');
const username = String(process.argv[2] || '').trim().toLowerCase();
if (!username) {
  console.error('Cách dùng: bun run user:reset -- <username> [new-password]');
  console.error('Nếu bỏ trống mật khẩu mới, script sẽ sinh mật khẩu ngẫu nhiên và in ra một lần.');
  process.exit(1);
}
if (!fs.existsSync(dbPath)) {
  console.error(`Không tìm thấy DB tại ${dbPath}. Kiểm tra DB_PATH.`);
  process.exit(1);
}
let password = process.argv[3] || '';
let generated = false;
if (!password) {
  password = crypto.randomBytes(12).toString('base64url');
  generated = true;
}
if (password.length < 8) {
  console.error('Mật khẩu mới cần ít nhất 8 ký tự.');
  process.exit(1);
}
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('busy_timeout = 5000');
const user = db.prepare('SELECT id, username FROM users WHERE username = ?').get(username);
if (!user) {
  console.error(`Không có tài khoản "${username}".`);
  db.close();
  process.exit(1);
}
const passwordHash = await argon.hash(password, {
  algorithm: argon.Algorithm?.Argon2id ?? 2,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
});
db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(passwordHash, Date.now(), user.id);
const removed = db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
db.close();
console.log(`Đã reset mật khẩu cho "${user.username}" và thu hồi ${removed.changes} phiên đăng nhập.`);
if (generated) console.log(`Mật khẩu mới (chỉ in một lần): ${password}`);
else console.log('Mật khẩu mới đã được cập nhật.');
