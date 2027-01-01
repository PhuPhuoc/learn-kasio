#!/usr/bin/env bun
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
function loadPkg(name) {
  for (const candidate of [name, path.resolve(process.cwd(), '.output/server/node_modules', name), path.resolve(here, '../.output/server/node_modules', name)]) {
    try { return require(candidate); } catch {}
  }
  throw new Error(`Không nạp được package "${name}".`);
}
const Database = loadPkg('better-sqlite3');
const source = process.env.DB_PATH || path.resolve(process.cwd(), 'data/kasio.db');
if (!fs.existsSync(source)) {
  console.error(`Không tìm thấy DB tại ${source}.`);
  process.exit(1);
}
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const destDir = process.argv[2] ? path.resolve(process.argv[2]) : path.dirname(source);
fs.mkdirSync(destDir, { recursive: true });
const dest = path.join(destDir, `kasio-backup-${stamp}.db`);
const db = new Database(source, { readonly: true });
try {
  await db.backup(dest);
  console.log(`Đã backup SQLite (an toàn khi đang chạy, gồm WAL) → ${dest}`);
} finally {
  db.close();
}
