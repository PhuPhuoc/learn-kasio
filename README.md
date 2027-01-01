# Kasio — Góc học tập nhỏ của bạn

Web app học tập chạy bằng **Nuxt 4 (SSR + Nitro)**, lưu tài khoản và tiến độ trong **SQLite**, nội dung đặt ngoài `public/` và chỉ mở sau khi đăng nhập. Mỗi chủ đề có content package theo quy ước chung và có thể có giao diện riêng bằng **Nuxt Layers**.

- Chủ đề đầu tiên: **AI Engineering from Scratch** — bản tiếng Việt của khóa [AI Engineering from Scratch](https://github.com/rohitg00/ai-engineering-from-scratch) (20 phase · 542 bài · 392 bộ quiz · giao diện Kasio Đêm).
- Tài khoản: tự đăng ký **username + mật khẩu** (open registration), session cookie HttpOnly. Passkey/WebAuthn dự kiến bổ sung sau.
- Mô hình bảo vệ: chặn ẩn danh/crawler bằng đăng nhập; **không phải DRM** — chủ đề mặc định `public` cho mọi tài khoản, còn chủ đề `visibility: private` chỉ mở cho username trong `allowedUsers` (kiểm tra ở mọi API nội dung/media/tài nguyên).
- Tiến độ: lưu server theo tài khoản (bài đã xong, đã mở, đọc tiếp, heatmap/chuỗi ngày); có nhập tiến độ từ bản Astro cũ trong `localStorage` và xuất/nhập JSON.
- Nội dung: Markdown + KaTeX + Shiki + Mermaid + quiz tự chấm (không lưu điểm) + `extra/*.md` đọc thêm + mã nguồn/tài nguyên bảo vệ bằng session; mã thực hành xem trực tiếp ngay trong bài.
- Pre-render: `content:build` render sẵn từng bài (HTML, TOC, quiz, extra, preview code) thành JSON nén trong `.content-build/`; runtime chỉ đọc JSON, không render lại Markdown mỗi request.
- UI từng chủ đề: `topics/<slug>/ui/` là Nuxt Layer tự động gắn vào app; không có UI riêng thì dùng fallback chung.

## Chạy local

Dùng `make help` để xem các lệnh Makefile (`make dev`, `make build`, `make validate`, `make typecheck`, `make check`, `make docker-up`…).

Yêu cầu **Bun 1.4.2+** (đã dùng Bun cho cả package manager, dev/build và chạy production).

```bash
bun install
bun run dev            # http://localhost:3000
bun run typecheck
bun run content:validate
bun run content:build
```

- DB mặc định: `data/kasio.db` (tạo tự động; có thể đổi bằng `DB_PATH`).
- Đăng ký tài khoản tại `/register` rồi vào chủ đề từ trang chủ.
- Build production: `bun run build && bun run preview`. Có thể dùng `make` / `make help` cho các lệnh thường dùng.

### Lệnh hữu ích

```bash
bun run content:validate          # kiểm tra toàn bộ content package
bun run content:build             # pre-render JSON vào .content-build (bỏ qua nếu chưa đổi)
bun run content:new -- <slug> --title "Tên chủ đề" [--ui]
bun run user:reset -- <username> [new-password]   # reset mật khẩu, thu hồi session
bun run db:backup -- [thư-mục-đích]                # backup SQLite an toàn khi chạy
```

### Thêm chủ đề mới từ tài liệu có sẵn

Bỏ tài liệu gốc (PDF, PPTX, DOCX, MD, URL list…) vào một thư mục con trong
`sources/<slug>/`, ví dụ `sources/aws-saa/`, rồi giao cho agent dùng skill
`kasio-content-pipeline`. Agent đọc từ `sources/<slug>/`, trích xuất làm việc
vào `.kasio-work/<slug>/` và ghi content package vào `topics/<slug>/`.
Hướng dẫn chi tiết: [`sources/README.md`](sources/README.md). Nội dung
`sources/*` được gitignore mặc định và không đưa vào Docker image.

## Cấu trúc

```text
app/                    # Nuxt root app: landing, auth, dashboard, account, fallback chung
server/                 # Nitro API: auth, progress, content, resource/media
  utils/                # db.ts, auth.ts, content.ts (đọc manifest + JSON pre-render, kiểm tra quyền)
  api/                  # /api/auth, /api/progress, /api/topics, /api/resources, /api/media
sources/<slug>/         # inbox tài liệu gốc cho agent (gitignored, trừ sources/README.md)
topics/
  ai-engineering/
    topic.yaml
    content/sections/   # content package đã migrate (content.md, quiz.json, extra, code, assets)
    ui/                 # Nuxt layer UI riêng (Kasio Đêm)
shared/                 # schema Zod + helper content dùng chung
.content-build/         # pre-render JSON của content (gitignored, sinh lúc build)
.kasio-work/            # staging của agent (gitignored): extracts, outline, QA report
scripts/                # validate, content build, new-topic, reset-password, backup
docs/                   # CONTENT_SPEC.md, ADD_TOPIC.md
.agents/skills/         # Agent Skills import nội dung (tiếng Anh, đa agent) — xem .agents/skills/README.md
deploy/Caddyfile        # reverse proxy HTTPS cho Docker Compose
```

Quy ước nội dung: [docs/CONTENT_SPEC.md](docs/CONTENT_SPEC.md) · Thêm chủ đề: [docs/ADD_TOPIC.md](docs/ADD_TOPIC.md) · Agent skills: [.agents/skills/README.md](.agents/skills/README.md) · Nguồn gốc: [sources/README.md](sources/README.md)

## Triển khai VPS bằng Docker

```bash
DOMAIN=learn.example.com docker compose up -d --build
```

- Caddy tự xin TLS cho `DOMAIN` và reverse proxy vào app (`X-Forwarded-Proto: https` → cookie tự đặt `Secure`).
- SQLite + cache media nằm trên volume `kasio_data` tại `/data` (bền vững qua container restart).
- Chạy lệnh trong container:
  ```bash
  docker compose exec app bun scripts/reset-password.mjs <username>
  docker compose exec app bun scripts/backup-db.mjs /data/backups
  ```
- Dockerfile dùng `oven/bun:1.4.2-slim`, chạy `bun install --frozen-lockfile`, `content:validate` và pre-render content trước khi build Nuxt; image runtime nhận `.content-build/` và `topics/`, không nằm trong thư mục public.
- Có thể mount thêm volume cho `/data/backups` và đẩy ra ngoài định kỳ.

## Ghi chú bảo mật

- Nội dung được pre-render lúc build nhưng không copy vào `public/`; API content/media/resources đều yêu cầu session hợp lệ; trang `/topics/**` redirect SSR về `/login` khi chưa đăng nhập.
- Chủ đề `visibility: private` chỉ cho phép username trong `allowedUsers` xem qua mọi API; người khác nhận 404 và không thấy trong danh sách. Đây là kiểm soát truy cập web, không phải DRM hay mã hóa nội dung trong repo.
- Mật khẩu hash Argon2id; session token ngẫu nhiên lưu hash trong DB, cookie `HttpOnly`, `SameSite=Lax`, `Secure` khi HTTPS; có rate limit login/register và kiểm tra `Origin` cho mutation.
- Đăng ký mở: cần cân nhắc captcha/duyệt tài khoản nếu mở công khai quy mô lớn.
- Không có email khôi phục; dùng CLI reset ở trên.
