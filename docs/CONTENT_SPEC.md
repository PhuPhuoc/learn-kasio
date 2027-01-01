# Quy ước nội dung (Content Specification v1)

Mọi chủ đề trong Kasio đều phải có **một content package** đúng chuẩn này trước khi dựng UI riêng. Validator là nguồn kiểm tra tự động: `bun run content:validate`.

## 1. Cấu trúc thư mục

```text
topics/<topic-id>/
  topic.yaml
  content/
    sections/
      <section-id>/
        section.yaml
        assets/                  # tuỳ chọn — ảnh dùng chung cho cả chương
        <lesson-id>/
          content.md             # BẮT BUỘC: nội dung chính + frontmatter
          quiz.json              # tuỳ chọn
          extra/                 # tuỳ chọn: *.md đọc thêm trong cùng bài
            <page-id>.md
          code/                  # tuỳ chọn: mã thực hành
          outputs/               # tuỳ chọn: mẫu kết quả
          assets/                # tuỳ chọn: ảnh riêng của bài
  ui/                            # tuỳ chọn: Nuxt layer giao diện riêng
    nuxt.config.ts
    app/
      pages/topics/<topic-id>/...
```

- `<topic-id>`, `<section-id>`, `<lesson-id>` là slug chữ thường, số, gạch ngang (`^[a-z0-9][a-z0-9-]*$`).
- Tên thư mục phải khớp `id` trong manifest tương ứng.
- Nếu `topics/<topic-id>/ui/nuxt.config.ts` tồn tại, root `nuxt.config.ts` tự động thêm thư mục đó vào `extends` (Nuxt Layers). Không có `ui/` thì app dùng **giao diện mặc định** tại `/topics/<topic-id>`.

## 2. `topic.yaml`

```yaml
schema: 1
id: ai-engineering
title: AI Engineering from Scratch
description: Mô tả chủ đề.
order: 1
sectionLabel: Phase          # nhãn số ít hiển thị cho section
sectionLabelPlural: Phase    # nhãn số nhiều
lessonLabel: Bài
theme: kasio                 # gợi ý theme cho UI layer
visibility: public           # public (mặc định) | private
allowedUsers: []             # username được xem khi visibility: private
regions:                     # tuỳ chọn: nhóm section để vẽ bản đồ/tổng quan
  - id: nen-tang
    name: Nền tảng
    color: c1                # biến màu CSS (--c1 … --c6)
    range: 00–03
    blurb: ...
    sections: [setup-and-tooling, math-foundations]
```

- `schema` hiện tại là `1`.
- `regions[].sections` phải trỏ tới `section-id` tồn tại.
- Có thể đổi `sectionLabel` thành `Chương`, `Module`… tuỳ chủ đề; dữ liệu vẫn lưu trong `content/sections/`.
- `visibility: private` ẩn chủ đề khỏi danh sách, tìm kiếm, media, tài nguyên và bài học với mọi tài khoản không nằm trong `allowedUsers`; `allowedUsers` nhận username Kasio (không phân biệt hoa thường) và nên có tài khoản của chính bạn nếu muốn tự xem.
- Nội dung private vẫn nằm trong thư mục chủ đề và repo (nếu bạn commit); đây là phân quyền truy cập web, không phải mã hóa hay DRM.

## 3. `section.yaml`

```yaml
schema: 1
id: setup-and-tooling
legacyId: phase-00-setup-and-tooling   # tuỳ chọn — dùng khi migrate/import tiến độ cũ
numLabel: "00"
title: Thiết lập môi trường & công cụ
short: Thiết lập môi trường
description: ...
prereq: ...
startCommand: ...
order: 0
```

## 4. `content.md` (bài học)

Frontmatter bắt buộc có `id` và `title`:

```markdown
---
schema: 1
id: dev-environment
legacyId: phase-00-setup-and-tooling/01-dev-environment
title: Môi trường phát triển
order: 1
numLabel: "01"
durationMin: 45
type: Thực hành
language: Python, Node.js, Rust
prereq: Không có
summary: Tóm tắt ngắn hiển thị đầu bài.
originalUrl: https://...
---

## Mục tiêu học tập

Nội dung...
```

- **ID tiến độ** là `<section-id>/<lesson-id>`, ví dụ `setup-and-tooling/dev-environment`. Không đổi `id` sau khi người học đã có tiến độ (nếu buộc phải đổi, viết migration DB).
- `order` quyết định thứ tự; `numLabel` là số hiển thị (có thể bỏ, hệ thống tự sinh từ `order`).
- `durationMin` mặc định 45 nếu thiếu.
- Hỗ trợ Markdown: bảng, ảnh, danh sách, HTML hữu hạn; công thức `$...$` / `$$...$$` render bằng KaTeX; khối code highlight Shiki; fence ` ```mermaid ` render sơ đồ phía client; cú pháp chú thích thuật ngữ `*(chú thích: nội dung giải thích)*` biến thành tooltip.
- Ảnh tương đối `assets/foo.png` được tìm theo thứ tự: `assets/` trong thư mục bài → `assets/` của section → `content/assets/` của topic. Ảnh được phục vụ qua route yêu cầu đăng nhập `/api/media/...`, có tối ưu WebP.
- Link tương đối tới file `.md` khác được tự map sang route bài học tương ứng; link `/api/resources/...` dùng cho tài nguyên bài học.

## 5. `extra/*.md`

- Là **trang đọc thêm trong cùng bài**, không phải bài riêng, không tính thêm vào tiến độ.
- Frontmatter: `title` (bắt buộc), `order` (tuỳ chọn).
- Hiển thị dạng tab trong trang bài học; URL `?extra=<page-id>` (page-id là tên file không có `.md`).

## 6. `quiz.json`

```json
{
  "questions": [
    {
      "stage": "pre",
      "question": "Câu hỏi?",
      "options": ["A", "B", "C", "D"],
      "correct": 1,
      "explanation": "Giải thích đáp án."
    }
  ]
}
```

- `correct` là index 0-based của đáp án đúng trong `options`.
- Quiz chỉ để **ôn tập**: chấm tương tác phía client, **không lưu điểm**, không có bảng DB cho quiz, không ảnh hưởng tiến độ hoàn thành bài.
- Có thể bỏ trống `stage`/`explanation`. Validator kiểm tra cấu trúc và index hợp lệ.

## 7. `code/`, `outputs/` và tài nguyên khác

- Mọi file trong thư mục bài học (trừ `content.md`, `quiz.json`, `extra/`, `assets/`) được xem là tài nguyên học tập và được liệt kê ở mục **Mã & mẫu kèm theo**.
- File chỉ được đọc qua route `/api/resources/<topic-id>/<section-id>/<lesson-id>/<path...>` sau khi đăng nhập; không copy vào `public/`.
- File văn bản/code được pre-render bản xem trước (HTML tô màu cú pháp + số dòng) lúc build; UI xem trực tiếp trong bài qua `?preview=1`; file nhị phân mở tab mới.
- Có thể trỏ link trong Markdown tới `/api/resources/<topic>/<section>/<lesson>/<path>`.

## 8. Giao diện riêng của từng chủ đề (UI layer)

- Đặt tại `topics/<topic-id>/ui/` theo chuẩn Nuxt Layer (`nuxt.config.ts` + `app/`).
- Có thể thêm `app/pages/topics/<topic-id>/...`, layout, component, CSS riêng. Route nên theo quy ước chung:
  - `/topics/<topic-id>` — tổng quan chủ đề
  - `/topics/<topic-id>/sections/<section-id>` — danh sách bài trong chương
  - `/topics/<topic-id>/sections/<section-id>/lessons/<lesson-id>` — bài học
- Dùng API server dùng chung: `GET /api/topics`, `GET /api/topics/:topic`, `GET /api/topics/:topic/sections/:section/lessons/:lesson`, `/api/progress`, `/api/resources/...`, `/api/media/...`.
- Dùng composable dùng chung: `useAuth()`, `useProgress()`, `useToast()`, `useAiTopic()` (trong layer AI), component `UiIcon`, `QuizPanel`, `ToastHost`; CSS dùng chung ở `app/assets/css/` (token `--bg`, `--fg`, `--accent`, `--ring`, font, KaTeX…).
- **Không** tự viết auth/DB/progress API riêng trong layer topic; UI layer chỉ giao diện + gọi API dùng chung.
- Layer được ghép lúc **build**; không tải mã lạ lúc runtime.

## 9. Kiểm tra trước khi dùng UI

```bash
bun run content:validate
bun run content:build
```

- `content:validate` kiểm tra manifest, slug/id khớp thư mục, trùng ID, quiz schema, ảnh tồn tại, link `.md` tương đối, region trỏ đúng section.
- `content:build` render sẵn toàn bộ bài thành JSON (`html`, `toc`, `quiz`, `extras`, `resources`, preview code) trong `.content-build/`; runtime chỉ đọc JSON này, không đọc `.md`. `bun run dev` và `bun run build` tự chạy bước này; build Docker cũng vậy.
