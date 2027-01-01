---
schema: 1
id: terminal-native-coding-agent
legacyId: phase-19-capstone-projects/01-terminal-native-coding-agent
title: Tác nhân lập trình gốc terminal (Capstone)
order: 1
numLabel: "01"
durationMin: 2100
type: Capstone
language: TypeScript / Bun (harness), Python (script đánh giá)
prereq: Phase 11 (kỹ thuật LLM ), Phase 13 (công cụ và giao thức), Phase 14 (tác
  nhân ), Phase 15 (hệ thống tự trị), Phase 17 (hạ tầng)
summary: Đến năm 2026, hình hài của một tác nhân lập trình đã định hình rõ ràng.
  Một khung điều khiển (harness) TUI, một kế hoạch có trạng thái, một bề mặt
  công cụ chạy trong hộp cát (sandbox), một vòng lặp lập kế hoạch – hành động –
  quan sát – khôi phục. Claude Code, Cursor 3 và OpenCode trông đều giống nhau
  từ xa. Capstone này yêu cầu bạn xây dựng một tác nhân như vậy từ đầu đến cuối
  — nhận lệnh CLI, xuất ra pull request — và đo nó so với mini-swe-agent và
  Live-SWE-agent trên SWE-bench Pro. Bạn sẽ hiểu vì sao phần khó không nằm ở lời
  gọi model mà ở vòng lặp công cụ, hộp cát, và giới hạn chi phí trên một lượt
  chạy 50 vòng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/01-terminal-native-coding-agent/docs/en.md
---

**Phase liên quan:** P0 · P5 · P7 · P10 · P11 · P13 · P14 · P15 · P17 · P18

## Bài toán

Các tác nhân lập trình đã trở thành hạng mục ứng dụng AI thống lĩnh trong năm 2026. Claude Code (Anthropic), Cursor 3 với Composer 2 và Agent Tabs (Cursor), Amp (Sourcegraph), OpenCode (112k sao), Factory Droids, và Google Jules đều phát hành những biến thể của cùng một kiến trúc: một khung điều khiển terminal, một bề mặt công cụ có phân quyền, một hộp cát *(chú thích: môi trường cô lập để chạy code an toàn (sandbox))*, và một vòng lặp lập kế hoạch – hành động – quan sát xoay quanh một model tiên phong. Biên giới tiên phong thì hẹp — Live-SWE-agent đạt 79,2% trên SWE-bench Verified với Opus 4.5 — nhưng tay nghề kỹ thuật thì rộng. Phần lớn các kiểu thất bại không phải là lỗi model. Đó là vòng lặp công cụ bất ổn, ngữ cảnh bị nhiễm độc, chi phí token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* vượt kiểm soát, và các thao tác hệ thống tệp mang tính phá hủy.

Bạn không thể suy luận về những tác nhân này từ bên ngoài. Bạn phải xây một cái, xem vòng lặp sụp ở vòng thứ 47 khi ripgrep trả về 8MB kết quả khớp, rồi xây lại lớp cắt tỉa (truncation). Đó chính là mục đích của capstone này.

## Khái niệm

Khung điều khiển có bốn bề mặt. **Lập kế hoạch (Plan)** duy trì một đối tượng trạng thái kiểu TodoWrite mà model viết lại mỗi vòng. **Hành động (Act)** điều phối các lời gọi công cụ (đọc, sửa, chạy, tìm kiếm, git). **Quan sát (Observe)** thu stdout / stderr / mã thoát, cắt tỉa, và đưa phần tóm tắt trở lại. **Khôi phục (Recover)** xử lý lỗi công cụ mà không làm nổ cửa sổ ngữ cảnh *(chú thích: giới hạn token mô hình nhìn thấy mỗi lượt)* hay lặp mãi không dừng. Hình hài năm 2026 thêm một thứ nữa: **hook**. `PreToolUse`, `PostToolUse`, `SessionStart`, `SessionEnd`, `UserPromptSubmit`, `Notification`, `Stop`, và `PreCompact` — các điểm mở rộng có thể cấu hình, nơi người vận hành cài cắm chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*, telemetry, và rào chắn (guardrail).

Hộp cát là E2B hoặc Daytona. Mỗi tác vụ chạy trong một devcontainer mới với một git worktree được gắn đọc-ghi. Khung điều khiển không bao giờ chạm vào hệ thống tệp của máy chủ. Worktree bị dọn dù thành công hay thất bại. Kiểm soát chi phí được thực thi ở ba lớp: một trần token mỗi vòng, một ngân sách đô-la mỗi phiên, và một giới hạn số vòng cứng (thường là 50). Lớp khả năng quan sát là các span OpenTelemetry với quy ước ngữ nghĩa GenAI, gửi về một Langfuse tự lưu trữ.

## Kiến trúc

```
  user CLI  ->  harness (Bun + Ink TUI)
                  |
                  v
           plan / act / observe loop  <--->  Claude Sonnet 4.7 / GPT-5.4-Codex / Gemini 3 Pro
                  |                          (via OpenRouter, model-agnostic)
                  v
           tool dispatcher (MCP StreamableHTTP client)
                  |
     +------------+------------+----------+
     v            v            v          v
  read/edit    ripgrep     tree-sitter   git/run
     |            |            |          |
     +------------+------------+----------+
                  |
                  v
           E2B / Daytona sandbox  (worktree isolated)
                  |
                  v
           hooks: Pre/Post, Session, Prompt, Compact
                  |
                  v
           OpenTelemetry -> Langfuse (spans, tokens, $)
                  |
                  v
           PR via GitHub app
```

## Ngăn xếp công nghệ

- Môi trường chạy harness: Bun 1.2 + Ink 5 (React trong terminal)
- Truy cập model: API thống nhất OpenRouter với Claude Sonnet 4.7, GPT-5.4-Codex, Gemini 3 Pro, Opus 4.5 (cho các tác vụ khó nhất)
- Vận chuyển công cụ: Model Context Protocol StreamableHTTP (bản sửa đổi MCP 2026)
- Hộp cát: E2B sandboxes (SDK JS) hoặc Daytona devcontainers
- Tìm kiếm mã: tiến trình con ripgrep, trình phân tích cú pháp tree-sitter cho 17 ngôn ngữ (biên dịch sẵn)
- Cô lập: `git worktree add` cho mỗi tác vụ, dọn dẹp dù thành công / thất bại
- Khung đánh giá: SWE-bench Pro (tập con đã xác minh) + Terminal-Bench 2.0 + bộ holdout 30 tác vụ của riêng bạn
- Quan sát: OpenTelemetry SDK với semconv `gen_ai.*` → Langfuse tự lưu trữ
- Đăng PR: GitHub App với token chi tiết mịn, phạm vi giới hạn ở repo đích

![Sơ đồ minh họa](assets/ce-agent-loop.png)

## Xây dựng

1. **TUI và vòng lặp lệnh.** Dựng khung dự án Bun với Ink. Nhận `agent run <repo> "<task>"`. In giao diện chia khung: khung kế hoạch (trên), dòng lời gọi công cụ (giữa), ngân sách token (dưới). Thêm huỷ bằng Ctrl-C, kích hoạt hook `SessionEnd` trước khi thoát.

2. **Trạng thái kế hoạch.** Định nghĩa một schema TodoWrite có kiểu (mục pending / in_progress / done kèm ghi chú). Model viết lại toàn bộ trạng thái mỗi vòng như một lời gọi công cụ — đừng để nó sửa tăng dần. Lưu kế hoạch vào `.agent/state.json` để có thể tiếp tục sau khi sập.

3. **Bề mặt công cụ.** Định nghĩa sáu công cụ: `read_file`, `edit_file` (kèm xem trước diff), `ripgrep`, `tree_sitter_symbols`, `run_shell` (kèm timeout), `git` (status / diff / commit / push). Phơi ra qua MCP StreamableHTTP để harness độc lập với transport. Mọi công cụ trả về kết quả đã cắt tỉa (chặn tối đa 4k token mỗi lời gọi).

4. **Bọc hộp cát.** Mỗi tác vụ khởi tạo một hộp cát E2B. `git worktree add -b agent/$TASK_ID` một nhánh mới. Mọi lời gọi công cụ thực thi bên trong hộp cát. Hệ thống tệp máy chủ không thể chạm tới.

5. **Hook.** Triển khai cả tám loại hook năm 2026. Cài ít nhất bốn hook do người dùng tự viết: (a) rào chắn *(chú thích: lớp giới hạn để mô hình không vượt phạm vi (guardrail))* lệnh phá hủy ở `PreToolUse` chặn `rm -rf` ngoài worktree, (b) hạch toán token ở `PostToolUse`, (c) khởi tạo ngân sách ở `SessionStart`, (d) `Stop` ghi một gói vết (trace bundle) cuối cùng.

6. **Vòng đánh giá.** Nhân bản một tập con 30 issue của SWE-bench Pro Python. Chạy harness của bạn trên từng issue. So sánh với mini-swe-agent (baseline tối giản) trên pass@1, số vòng mỗi tác vụ, và đô-la mỗi tác vụ. Ghi kết quả vào `eval/results.jsonl`.

7. **Kiểm soát chi phí.** Các ngưỡng cắt cứng: 50 vòng, ngữ cảnh 200k, 5 đô-la mỗi tác vụ. Hook `PreCompact` tóm tắt các vòng cũ thành một khối trạng thái trước đó ở mốc 150k, mở chỗ cho quan sát mới mà không mất kế hoạch.

8. **Đăng PR.** Khi thành công, bước cuối là `git push` + một lời gọi GitHub API mở PR với kế hoạch và tóm tắt diff trong phần thân.

## Cách dùng

```
$ agent run ./my-repo "Fix the race condition in worker.rs"
[plan]  1 locate worker.rs and enumerate mutex uses
        2 identify shared state under contention
        3 propose fix, verify tests
[tool]  ripgrep mutex.*lock -t rust           (44 matches, truncated)
[tool]  read_file src/worker.rs 120..180
[tool]  edit_file src/worker.rs (+8 -3)
[tool]  run_shell cargo test worker::          (passed)
[plan]  1 done · 2 done · 3 done
[done]  PR opened: #482   turns=9   tokens=38k   cost=$0.41
```

## Bàn giao

Kỹ năng bàn giao nằm ở `outputs/skill-terminal-coding-agent.md`. Cho một đường dẫn repo và mô tả tác vụ, nó chạy toàn bộ vòng lặp lập kế hoạch – hành động – quan sát trong hộp cát và trả về URL của PR cùng một gói vết. Tiêu chí chấm cho capstone này:

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | pass@1 trên SWE-bench Pro so với baseline | Harness của bạn so với mini-swe-agent trên 30 tác vụ Python khớp cặp |
| 20 | Sự rõ ràng của kiến trúc | Tách bạch plan/act/observe, bề mặt hook, schema công cụ — đối chiếu với bố cục Live-SWE-agent |
| 20 | An toàn | Kiểm thử thoát hộp cát, hỏi quyền, rào chắn lệnh phá hủy vượt qua red-team |
| 20 | Khả năng quan sát | Độ đầy đủ của vết (100% lời gọi công cụ có span), hạch toán token mỗi vòng |
| 15 | Trải nghiệm nhà phát triển | Khởi động nguội < 2 giây, khôi phục sau sập tiếp tục kế hoạch, Ctrl-C huỷ sạch giữa lúc chạy công cụ |
| **100** | | |

## Bài tập

1. Đổi model nền từ Claude Sonnet 4.7 sang Qwen3-Coder-30B phục vụ trên vLLM. So sánh pass@1 và đô-la mỗi tác vụ. Nêu nơi model mở kém hơn.

2. Thêm một tác nhân con `reviewer` đọc diff trước khi đăng PR và có thể yêu cầu một vòng sửa. Đo xem các review dương tính giả có kéo tỉ lệ pass SWE-bench xuống dưới baseline đơn tác nhân không (gợi ý: thường là có).

3. Thử nghiệm sức chịu đựng của hộp cát: viết một tác vụ cố `curl` một URL bên ngoài và một tác vụ ghi ra ngoài worktree. Xác nhận cả hai đều bị hook PreToolUse chặn. Ghi lại các nỗ lực.

4. Triển khai tóm tắt `PreCompact` bằng một model nhỏ hơn (Haiku 4.5). Đo mức trung thành của kế hoạch bị mất đi sau 3 lần nén (compaction).

5. Đổi transport MCP StreamableHTTP sang stdio. Đo khởi động nguội và độ trễ mỗi lời gọi. Chọn phương án thắng cho nhu cầu chỉ chạy cục bộ.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Thực chất nghĩa là gì |
|------|-----------------|------------------------|
| Harness | "Vòng lặp tác nhân" | Phần mã bao quanh model, điều phối công cụ, duy trì trạng thái kế hoạch, và thực thi ngân sách |
| Hook | "Trình lắng nghe sự kiện tác nhân" | Một script do người dùng viết, chạy trên một trong tám sự kiện vòng đời bởi khung điều khiển |
| Worktree | "Hộp cát git" | Một bản checkout git liên kết ở đường dẫn riêng; có thể bỏ đi mà không chạm bản clone chính |
| TodoWrite | "Trạng thái kế hoạch" | Một danh sách có kiểu các mục pending/in-progress/done mà model viết lại mỗi vòng |
| StreamableHTTP | "Transport MCP" | Bản sửa đổi MCP 2026: kết nối HTTP dài hạn với truyền dòng hai chiều; thay thế SSE |
| Trần token | "Ngân sách ngữ cảnh" | Giới hạn token vào+ra mỗi vòng hoặc mỗi phiên; kích hoạt nén hoặc kết thúc |
| pass@1 | "Tỉ lệ pass một lần thử" | Phần các tác vụ SWE-bench giải được ngay lần chạy đầu mà không thử lại hay nhòm tập kiểm thử |

## Đọc thêm

- [Tài liệu Claude Code](https://docs.anthropic.com/en/docs/claude-code) — khung điều khiển tham chiếu của Anthropic
- [Nhật ký thay đổi Cursor 3](https://cursor.com/changelog) — ghi chú sản phẩm về Agent Tabs và Composer 2
- [mini-swe-agent](https://github.com/SWE-agent/mini-swe-agent) — baseline tối giản để so sánh khung điều khiển SWE-bench
- [Live-SWE-agent](https://github.com/OpenAutoCoder/live-swe-agent) — 79,2% SWE-bench Verified với Opus 4.5
- [OpenCode](https://opencode.ai) — khung điều khiển mở, 112k sao
- [Bảng xếp hạng SWE-bench Pro](https://www.swebench.com) — bài đánh giá mà capstone này nhắm tới
- [Lộ trình Model Context Protocol 2026](https://blog.modelcontextprotocol.io/posts/2026-mcp-roadmap/) — StreamableHTTP, siêu dữ liệu năng lực
- [Quy ước ngữ nghĩa GenAI của OpenTelemetry](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — schema span cho lời gọi công cụ và lượng token dùng

---

[Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/rag-over-codebase)
