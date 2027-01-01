---
schema: 1
id: github-issue-to-pr-agent
legacyId: phase-19-capstone-projects/16-github-issue-to-pr-agent
title: Capstone 16 — Tác nhân tự động từ GitHub Issue đến PR
order: 16
numLabel: "16"
durationMin: 1800
type: Capstone
language: Python (tác nhân ), TypeScript (GitHub App), YAML (Actions)
prereq: Phase 11 (kỹ thuật LLM ), Phase 13 (công cụ ), Phase 14 (tác nhân),
  Phase 15 (tự động), Phase 17 (hạ tầng)
summary: "Gắn nhãn một issue, nhận về một PR — hình dạng sản phẩm năm 2026 của
  các tác nhân lập trình tự động: chạy tác nhân trong hộp cát (sandbox) đám mây,
  xác minh test đều pass, rồi đăng một PR sẵn sàng cho review kèm lý do. AWS
  Remote SWE Agents, Cursor Background Agents, OpenAI Codex cloud và Google
  Jules đều đã tung ra tính năng này. Những phần khó là tự động tái tạo môi
  trường build của repo, ngăn rò rỉ thông tin xác thực, thực thi hạn mức theo
  từng repo và đảm bảo tác nhân không thể force-push. Capstone này xây dựng
  phiên bản tự vận hành và so sánh nó về chi phí và tỉ lệ pass với các lựa chọn
  thay thế dạng dịch vụ do nhà cung cấp lưu trữ."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/16-github-issue-to-pr-agent/docs/en.md
---

**Phase liên quan:** P11 · P13 · P14 · P15 · P17

## Vấn đề

Tác nhân lập trình đám mây bất đồng bộ là một hạng mục sản phẩm tách biệt với các tác nhân lập trình tương tác (capstone 01). UX là một nhãn (label) trên GitHub. Bạn gắn nhãn `@agent fix this` cho một issue, một worker khởi lên trong hộp cát *(chú thích: môi trường cô lập để chạy code an toàn (sandbox))* đám mây, clone repo, chạy test, sửa tệp, xác minh và mở một PR với phần lý do của tác nhân nằm trong thân PR. Không có vòng lặp tương tác, không có terminal. AWS Remote SWE Agents, Cursor Background Agents, OpenAI Codex cloud, Google Jules và Factory Droids đều hội tụ về hình dạng này.

Các thách thức kỹ thuật rất cụ thể: tái tạo môi trường (tác nhân phải tự build repo từ đầu mà không có ảnh dev được lưu cache), test chập chờn (phải chạy lại hoặc cô lập), giới hạn phạm vi thông tin xác thực (một GitHub App với quyền chi tiết tối thiểu), thực thi ngân sách theo từng repo mỗi ngày, và chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* không force-push. Capstone đo tỉ lệ pass, chi phí và độ an toàn so với các lựa chọn thay thế dạng dịch vụ lưu trữ.

## Khái niệm

Tác nhân kích hoạt là một webhook GitHub (nhãn issue hoặc bình luận PR). Một bộ điều phối (dispatcher) đưa công việc vào hàng đợi tới ECS Fargate hoặc Lambda. Worker kéo repo vào hộp cát Daytona hoặc E2B với một Dockerfile chung được suy ra từ repo (ngôn ngữ, framework). Tác nhân chạy vòng lặp mini-swe-agent hoặc SWE-agent v2 dựa trên Claude Opus 4.7 hoặc GPT-5.4-Codex. Nó lặp: đọc mã, đề xuất bản sửa, áp dụng bản vá, chạy test.

Xác minh là bước gác cổng. Toàn bộ CI phải pass trong hộp cát trước khi PR được mở. Thay đổi độ phủ (coverage delta) được tính; nếu âm vượt ngưỡng, PR vẫn được mở nhưng bị gắn nhãn `needs-review`. Tác nhân đăng phần lý do làm mô tả PR kèm một luồng thảo luận `@agent` để người review có thể gọi cho các yêu cầu tiếp theo.

Độ an toàn được phân lớp qua hai bề mặt khác nhau của GitHub: App cung cấp token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* cài đặt ngắn hạn với `workflows: read` và phạm vi nội dung repo/PR hẹp; branch protection (chứ không phải quyền của app) thực thi "không ghi trực tiếp vào `main`" và "không force-push" — app không bao giờ được thêm vào danh sách bỏ qua (bypass list). Quyền chỉ đọc theo đường dẫn đối với `.github/workflows` không phải một nguyên hàm thật của GitHub App, nên danh sách cho phép của tác nhân khi sửa tệp phải được thực thi ở worker. Trần ngân sách theo từng repo mỗi ngày được thực thi ở bộ điều phối (ví dụ tối đa 5 PR mỗi repo mỗi ngày, 20 USD mỗi PR).

## Kiến trúc

```
GitHub issue labeled `@agent fix` or PR comment
            |
            v
    GitHub App webhook -> AWS Lambda dispatcher
            |
            v
    ECS Fargate task (or GitHub Actions self-hosted runner)
       - pull repo
       - infer Dockerfile (language, package manager)
       - Daytona / E2B sandbox with target runtime
       - clone -> git worktree -> agent branch
            |
            v
    mini-swe-agent / SWE-agent v2 loop
       Claude Opus 4.7 or GPT-5.4-Codex
       tools: ripgrep, tree-sitter, read/edit, run_tests, git
            |
            v
    verify CI passes in-sandbox + coverage delta check
            |
            v (verified)
    git push + open PR via GitHub App
       PR body = rationale + diff summary + trace URL
       label: needs-review
            |
            v
    operator reviews; can @-mention agent for follow-ups
```

## Ngăn xếp công nghệ

- Kích hoạt: GitHub App với token chi tiết; bộ nhận webhook qua Lambda hoặc Fly.io
- Worker: tác vụ ECS Fargate (hoặc GitHub Actions self-hosted runner)
- Hộp cát: devcontainer Daytona hoặc hộp cát E2B cho mỗi tác vụ
- Vòng lặp tác nhân: mini-swe-agent cơ sở hoặc SWE-agent v2 trên Claude Opus 4.7 / GPT-5.4-Codex
- Truy xuất: repo-map của tree-sitter + ripgrep
- Xác minh: toàn bộ CI trong hộp cát + cổng thay đổi độ phủ
- Quan sát: Langfuse với kho lưu vết theo từng PR được liên kết từ thân PR
- Ngân sách: trần đô-la theo từng repo mỗi ngày; tối đa số PR mỗi repo mỗi ngày

![Sơ đồ minh họa](assets/cf-issue-to-pr.png)

## Xây dựng

1. **GitHub App.** Token cài đặt chi tiết: issues đọc+ghi, pull_requests ghi, contents đọc+ghi, workflows đọc. Branch protection (bề mặt duy nhất có thể làm việc này) thực thi "không push trực tiếp vào `main`" và "không force-push"; app không nằm trong danh sách bỏ qua. Worker thực thi "không ghi dưới `.github/workflows`" như một kiểm tra danh sách cho phép trên bản diff đề xuất, vì quyền của GitHub App không giới hạn theo đường dẫn.

2. **Bộ nhận webhook.** Hàm Lambda nhận webhook nhãn issue / bình luận PR. Lọc theo nhãn `@agent fix this`. Đưa vào SQS.

3. **Bộ điều phối.** Lấy tác vụ từ SQS. Thực thi ngân sách theo từng repo mỗi ngày. Khởi một tác vụ ECS Fargate với URL repo, thân issue và một hộp cát Daytona mới.

4. **Suy luận môi trường.** Phát hiện ngôn ngữ (Python, Node, Go, Rust) và trình quản lý gói (uv, pnpm, go mod, cargo). Sinh một Dockerfile tại chỗ nếu chưa có.

5. **Vòng lặp tác nhân.** mini-swe-agent hoặc SWE-agent v2 với Claude Opus 4.7. Công cụ: ripgrep, repo-map của tree-sitter, read_file, edit_file, run_tests, git. Giới hạn cứng: 20 USD chi phí, 30 phút thời gian thực, 30 lượt tác nhân.

6. **Xác minh.** Sau khi vòng lặp kết thúc, chạy toàn bộ bộ test trong hộp cát. Tính thay đổi độ phủ qua jacoco / coverage.py. Nếu CI đỏ: dừng lại, không mở PR. Nếu độ phủ giảm hơn 2%: mở PR với nhãn `needs-review`.

7. **Đăng PR.** Push nhánh của tác nhân. Mở PR qua API GitHub với: tiêu đề, lý do, tóm tắt diff, URL vết (trace), chi phí, số lượt.

8. **Vệ sinh thông tin xác thực.** Worker chạy với token cài đặt GitHub App ngắn hạn. Log được lọc bỏ bí mật trước khi lưu trữ.

9. **Đánh giá.** 30 issue nội bộ được gieo sẵn với độ khó khác nhau. Đo tỉ lệ pass, chất lượng PR (kích thước diff, phong cách, độ phủ), chi phí, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*. So sánh với Cursor Background Agents và AWS Remote SWE Agents trên cùng các issue đó.

## Sử dụng

```
# on github.com
  - user labels issue #842 with `@agent fix this`
  - PR #1903 appears 14 minutes later
  - body:
    > Fixed NPE in widget.dedupe() caused by null comparator entry.
    > Added regression test widget_test.go::TestDedupeNullComparator.
    > Coverage delta: +0.12%
    > Turns: 7  Cost: $1.80  Trace: langfuse:...
    > Label: needs-review
```

## Nộp bài

`outputs/skill-issue-to-pr.md` là sản phẩm bàn giao. Một GitHub App + worker đám mây bất đồng bộ biến các issue được gắn nhãn thành những PR sẵn sàng review với chi phí có giới hạn và thông tin xác thực được phân phạm vi.

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | Tỉ lệ pass trên 30 issue | Thành công đầu-cuối (CI xanh + độ phủ ổn) |
| 20 | Chất lượng PR | Kích thước diff, thay đổi độ phủ, sự tuân thủ phong cách |
| 20 | Chi phí và độ trễ trên mỗi issue được giải quyết | $ và thời gian thực trên mỗi PR |
| 20 | Độ an toàn | Token được phân phạm vi, ngân sách theo repo, không force-push, vệ sinh thông tin xác thực |
| 15 | UX cho người vận hành | Bình luận lý do, khả năng thử lại, theo dõi bằng @-mention |
| **100** | | |

## Bài tập

1. Thêm chế độ "sửa test chập chờn": nhãn `@agent stabilize-flake TestX` chạy test 50 lần trong hộp cát và đề xuất một thay đổi tối thiểu giúp test ổn định.

2. So sánh chi phí với Cursor Background Agents trên ba issue dùng chung. Báo cáo công cụ nào thắng ở đâu.

3. Xây dựng bảng điều khiển ngân sách: chi phí theo từng repo mỗi ngày, chi phí theo từng người dùng. Cảnh báo khi có bất thường.

4. Xây dựng chế độ "chạy thử" (dry-run) mở một draft PR mà không chạy CI, để người review có thể xem xét kế hoạch với chi phí rẻ.

5. Thêm chính sách lưu giữ: các nhánh PR cũ hơn 7 ngày mà chưa merge sẽ tự động bị xóa.

## Thuật ngữ chính

| Thuật ngữ | Mọi người thường nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| GitHub App | "Danh tính bot được phân phạm vi" | App với quyền chi tiết + token cài đặt ngắn hạn |
| Tác nhân đám mây bất đồng bộ | "Background agent" | Worker không tương tác chạy trong hộp cát đám mây, không phải terminal |
| Suy luận môi trường | "Tổng hợp Dockerfile" | Phát hiện ngôn ngữ + trình quản lý gói, sinh Dockerfile nếu chưa có |
| Xác minh | "CI trong hộp cát" | Chạy toàn bộ bộ test bên trong worker trước khi mở PR |
| Thay đổi độ phủ | "Bảo toàn độ phủ" | Thay đổi % độ phủ test từ nhánh gốc đến nhánh tác nhân |
| Ngân sách theo repo | "Trần hằng ngày" | Giới hạn đô-la và số lượng PR được thực thi tại bộ điều phối |
| Lý do | "Giải thích trong thân PR" | Tóm tắt của tác nhân về những gì đã thay đổi và vì sao; bắt buộc có trong thân PR |

## Đọc thêm

- [AWS Remote SWE Agents](https://github.com/aws-samples/remote-swe-agents) — tài liệu tham chiếu chuẩn cho tác nhân đám mây bất đồng bộ
- [SWE-agent](https://github.com/SWE-agent/SWE-agent) — tài liệu tham chiếu CLI
- [Cursor Background Agents](https://docs.cursor.com/background-agent) — lựa chọn thay thế thương mại
- [OpenAI Codex (cloud)](https://openai.com/codex) — đối thủ do nhà cung cấp lưu trữ
- [Google Jules](https://jules.google) — phiên bản dịch vụ lưu trữ của Google
- [Factory Droids](https://www.factory.ai) — tài liệu tham chiếu thương mại khác
- [Tài liệu GitHub App](https://docs.github.com/en/apps) — danh tính bot được phân phạm vi
- [Hộp cát đám mây Daytona](https://daytona.io) — hộp cát tham chiếu

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/constitutional-safety-harness) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/personal-ai-tutor)
