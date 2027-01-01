# Thêm một chủ đề mới

Tài liệu dành cho người viết nội dung và cho agent tự động hoá. Quy ước dữ liệu xem chi tiết tại [CONTENT_SPEC.md](./CONTENT_SPEC.md).

## 1. Thu thập nguồn → Markdown

Với nguồn từ PDF, PPTX, trang web, tài liệu nội bộ:

Bỏ tài liệu gốc của chủ đề vào **`sources/<slug>/`** ở repo root (mỗi chủ đề một thư mục con; xem `sources/README.md`). Agent dùng skill đọc trực tiếp từ đó, trích xuất vào `.kasio-work/<slug>/sources/` và không sửa/xoá file gốc. Nội dung `sources/*` được gitignore mặc định để tránh commit file lớn/bản quyền; có thể đặt `urls.txt` (mỗi dòng một URL) hoặc `SOURCES.md` (thứ tự đọc/ghi chú) trong thư mục chủ đề.

1. Trích xuất nội dung thành Markdown (giữ tiêu đề, bảng, danh sách, công thức nếu có).
2. Tổ chức theo `section` (chương/phase/module) → `lesson` (bài nhỏ). Mỗi bài nhỏ = một thư mục, tối thiểu có `content.md`.
3. Không copy toàn bộ trang web thô; tóm tắt/cấu trúc lại theo mục tiêu học tập. Ghi nguồn ở frontmatter `originalUrl` nếu có.
4. Tách code mẫu vào `code/`, mẫu kết quả vào `outputs/`, ảnh vào `assets/` của bài hoặc chương.
5. Viết `quiz.json` ôn tập nếu có (không lưu điểm).

## 2. Scaffold content package

```bash
bun run content:new -- networking --title "Networking nền tảng" \
  --description "Mạng máy tính từ mô hình OSI tới TLS" \
  --section "Mạng căn bản" --lesson "Mô hình OSI" --ui
```

Tùy chọn:
- `--ui`: tạo luôn Nuxt layer starter tại `topics/<slug>/ui/` với trang `/topics/<slug>`.
- Bỏ `--ui`: dùng giao diện fallback mặc định (vẫn đọc được toàn bộ nội dung, có tiến độ, quiz, tìm kiếm).

Script tạo cấu trúc tối thiểu; sau đó thêm các bài khác bằng cách tạo thư mục mới dưới `content/sections/<section-id>/<lesson-id>/`.

## 3. Viết nội dung

Mỗi bài:

```text
<lesson-id>/
  content.md      # frontmatter id/title/order + nội dung
  quiz.json       # tuỳ chọn
  extra/*.md      # tuỳ chọn — đọc thêm trong cùng bài
  code/           # tuỳ chọn
  outputs/        # tuỳ chọn
  assets/         # tuỳ chọn
```

- Giữ `id` ổn định vì tiến độ DB lưu theo `section-id/lesson-id`.
- Ảnh dùng đường dẫn tương đối `assets/...`.
- `extra/*.md` có frontmatter `title`, `order`; không phải bài riêng, không tính tiến độ riêng.
- Quiz chỉ để ôn, không lưu điểm.

## 4. Kiểm tra và xem thử

```bash
bun run content:validate
bun run dev
```

Đăng nhập rồi mở `/topics/<slug>`. Nếu chưa có UI layer, fallback chung sẽ hiển thị chủ đề, chương, bài và cho phép đánh dấu hoàn thành, quiz, tìm kiếm.

## 5. Dựng UI riêng cho chủ đề

Khi muốn trải nghiệm học phù hợp hơn:

1. Tạo/duy trì layer tại `topics/<slug>/ui/` với `nuxt.config.ts`:
   ```ts
   export default defineNuxtConfig({});
   ```
2. Thêm trang riêng dưới `topics/<slug>/ui/app/pages/topics/<slug>/...`, theo route quy ước:
   - `index.vue` — tổng quan chủ đề
   - `sections/[section]/index.vue` — chương
   - `sections/[section]/lessons/[lesson].vue` — bài học
3. Gọi dữ liệu qua API chung:
   - `GET /api/topics` — danh sách chủ đề
   - `GET /api/topics/:topic` — manifest topic (sections + lessons)
   - `GET /api/topics/:topic/sections/:section/lessons/:lesson` — chi tiết bài đã render HTML, TOC, quiz, extra, resources
   - `GET /api/progress`, `POST /api/progress/visit`, `POST /api/progress/complete`, `POST /api/progress/import`
   - `GET /api/search?q=...`, `/api/resources/...`, `/api/media/...`
   - Khi SSR, nhớ chuyển cookie: `useRequestHeaders(['cookie'])`.
4. Dùng lại composable/component/CSS chung: `useAuth`, `useProgress`, `useToast`, `UiIcon`, `QuizPanel`, `ToastHost`, token trong `app/assets/css/`. Có thể tham khảo `topics/ai-engineering/ui/` (giao diện Kasio Đêm đầy đủ).
5. Không viết lại auth/DB; không copy nội dung vào `public/`; mọi ảnh/code phải qua API có kiểm tra đăng nhập.

> Với marketing/landing bên ngoài, các chủ đề cần hiệu ứng riêng có thể thêm component/CSS/animation trong layer của topic mà không ảnh hưởng topic khác.

## 6. Agent skills cho import nội dung

Bộ skill chuẩn nằm tại [`.agents/skills/`](../.agents/skills/README.md) (Agent Skills
portable: `.agents/skills/<name>/SKILL.md`, dùng được với OMP, Codex, Cursor,
Gemini CLI, OpenCode…; xem README để biết cách link cho client khác):

| Skill | Vai trò |
|---|---|
| `kasio-content-pipeline` | Điều phối end-to-end từ nguồn thô tới topic đã validate |
| `kasio-content-ingest` | Trích xuất PDF/PPTX/DOCX/EPUB/HTML/Markdown lộn xộn thành Markdown làm việc + provenance/media |
| `kasio-content-outline` | Lập `outline.md`, coverage map, `topic.yaml` + `section.yaml` |
| `kasio-content-write` | Viết `content.md`, `quiz.json`, `extra/`, `code/`, `outputs/`, `assets/` |
| `kasio-content-verify` | Chạy validator, QA coverage/fidelity, smoke test (DB tạm) |
| `kasio-topic-ui` | Tuỳ chọn: dựng Nuxt layer UI riêng theo mục 5 |

Quy ước vùng làm việc: tài liệu gốc người dùng bỏ vào `sources/<slug>/` (gitignore
mặc định, agent không sửa); nguồn đã trích xuất/plan/report nằm trong
`.kasio-work/<slug>/` (đã gitignore); content công bố nằm trong `topics/<slug>/`.
Không bao giờ xoá/sửa `data/` khi kiểm thử.

Gợi ý câu lệnh cho agent (sau khi bỏ tài liệu vào `sources/<slug>/`):

```text
Dùng kasio-content-pipeline trên sources/<slug>/ để tạo topic mới
slug "<slug>" bằng tiếng Việt, chưa cần UI riêng.
```

Hoặc gọi lẻ từng bước (`kasio-content-ingest` → `kasio-content-outline` →
`kasio-content-write` → `kasio-content-verify` → `kasio-topic-ui`). Các skill
viết bằng tiếng Anh để dùng chung giữa nhiều agent; nội dung học vẫn mặc định
tiếng Việt nếu không có yêu cầu khác.
