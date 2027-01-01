---
schema: 1
id: minimal-agent-workbench
legacyId: phase-14-agent-engineering/32-minimal-agent-workbench
title: Agent Workbench tối thiểu
order: 32
numLabel: "32"
durationMin: 45
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 31, Phase 14.
summary: "Workbench nhỏ nhất hữu ích có ba tệp: bộ định tuyến chỉ dẫn ở gốc, tệp
  state và bảng tác vụ. Các lớp khác được xây phía trên."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/32-minimal-agent-workbench/docs/en.md
---

## Mục tiêu học tập

- Nêu vai trò từng tệp trong workbench tối thiểu.
- Giải thích lợi ích của router gốc ngắn.
- Viết state đọc được mỗi lượt và ghi được cuối lượt.
- Dựng bảng tác vụ tồn tại qua nhiều phiên khi lịch sử chat mất.

## Vấn đề

Một `AGENTS.md` 3.000 dòng có thể khiến mô hình chỉ lướt, bỏ quy tắc ở giữa và vẫn lỗi như cũ. Tệp gốc nên ngắn để trỏ tới tài liệu chi tiết khi liên quan. Agent đọc state lưu bền trước khi làm và ghi lại sau khi làm. Bảng tác vụ cho biết đang chạy gì, bị chặn ở đâu và việc tiếp theo.

Ba tệp có nhiệm vụ riêng và đủ cấu trúc để mở rộng thành cơ chế tự động.

## Khái niệm

```mermaid
flowchart TD
    N0["Tác nhân"]
    N1["AGENTS.md"]
    N2["agent_state.json"]
    N3["task_board.json"]
    N0 --> N1
    N1 --> N2
    N1 --> N3
    N2 --> N0
    N3 --> N0
```

[Hình PNG · Ba tệp của workbench tối thiểu](/api/media/ai-engineering/sections/agent-engineering/assets/32-00.png)

### AGENTS.md là bộ định tuyến chỉ dẫn

Tệp gốc ngắn dẫn tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* tới state, bảng tác vụ, quy tắc sâu hơn ở `docs/agent-rules.md` và lệnh xác minh. Chi tiết dài nằm ở tài liệu chủ đề được mở khi cần. Giữ đường đọc ngắn để dễ theo.

### agent_state.json là hồ sơ chính

State giữ ID task, tệp đã chạm, giả định, blocker và bước kế. Tác nhân đọc mỗi lượt. Phiên kế đọc file đó để tiếp tục. Chat có thể bị đóng hoặc cắt, vì vậy dữ liệu tiếp tục cần lưu ngoài lịch sử chat.

### task_board.json là hàng đợi

Mỗi task có trạng thái `todo | in_progress | done | blocked`, ID, mục tiêu, bên sở hữu `builder`, `reviewer` hoặc `human` và tiêu chí nghiệm thu. Khi state chưa có việc, tác nhân lấy task trên bảng. Giữ bảng gọn để phát hiện bế tắc và ưu tiên rõ.

### Ba tệp là nền tảng

Các bài sau thêm hợp đồng phạm vi, runner thu phản hồi, cổng kiểm, checklist review và gói bàn giao. Tất cả giả định ba tệp cơ sở đã có.

```mermaid
flowchart TD
    N0["Quy tắc khởi động"]
    N1["AGENTS.md"]
    N2["Sự kiện và điều đã biết"]
    N3["agent_state.json"]
    N4["Trạng thái đầu việc"]
    N5["task_board.json"]
    N6["Bắt đầu phiên"]
    N0 --> N1
    N2 --> N3
    N4 --> N5
    N1 --> N6
    N3 --> N6
    N5 --> N6
```

[Hình PNG · Thông tin nào lưu trong tệp nào](/api/media/ai-engineering/sections/agent-engineering/assets/32-01.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/minimal-agent-workbench/code/main.py) ghi workbench vào repo thử trống, minh họa một lượt:

1. Đọc `agent_state.json`.
2. Nếu chưa có task, lấy việc tiếp theo trong `task_board.json`.
3. Sửa đúng một tệp nằm trong scope.
4. Ghi state cập nhật.

```
python3 code/main.py
```

Script tạo `workdir/` cạnh nó, đặt ba tệp, chạy và in diff. Chạy lượt hai để quan sát cách tiếp tục.

## Sử dụng

- **Claude Code:** `AGENTS.md` hoặc `CLAUDE.md` điều hướng, tệp kiểu `.claude/state.json` giữ state và hook hỗ trợ board.
- **Codex/Cursor:** Quy tắc workspace làm router, session memory làm state, hàng đợi chat làm board.
- **Agent Python tự dựng:** Dùng đúng ba tệp trong bài.

Tên tệp cụ thể thay đổi theo sản phẩm, ba chức năng vẫn tương ứng.

## Mẫu triển khai thực tế

**Chỉ dẫn lồng theo mức gần.** Bài nêu repo OpenAI có 88 `AGENTS.md`, một số cho thư mục con. Hệ sản phẩm áp dụng quy tắc phạm vi và thứ tự khác nhau theo phiên bản. Trong Codex, `AGENTS.override.md` là cơ chế thay thế riêng, cần cân nhắc khi muốn dùng chung nhiều tool. Phép đo của Augment Code trong bài cho thấy tài liệu tốt có thể tạo bước nhảy chất lượng cỡ nâng Haiku lên Opus, trong khi tệp tệ có thể kéo lùi chất lượng.

**Dạng chỉ dẫn gây lỗi.** Quy tắc xung đột có thể làm giảm tỷ lệ giải quyết, mốc AMBIG-SWE bài dẫn là 48,8% xuống 28%. Đặt thứ tự ưu tiên. Nối quy tắc phong cách với lệnh lint cụ thể để tránh tự báo tuân thủ. Để lệnh kiểm trước, hướng dẫn phong cách sau và giữ văn bản đủ ngắn.

**Symlink xuyên tool.** Một file gốc có thể nối sang `CLAUDE.md`, `.github/copilot-instructions.md` và `.cursorrules` bằng `ln -s` để giữ nguồn chung. `nx ai-setup` hỗ trợ tạo cấu hình cho các công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* trong bài nêu.

## Đóng gói để dùng lại

[`outputs/skill-minimal-workbench.md`](/api/resources/ai-engineering/agent-engineering/minimal-agent-workbench/outputs/skill-minimal-workbench.md) sinh router `AGENTS.md` theo dự án, state có khóa đúng và task board chứa backlog hiện tại.

## Bài tập

1. Thêm `last_run` vào state. Từ chối chạy khi quá 24 giờ nếu người vận hành chưa xác nhận.
2. Thêm `priority` lên board, luôn lấy `todo` có ưu tiên cao nhất.
3. Chuyển board sang JSON Lines để một tác vụ một dòng và diff dễ xem.
4. Viết `lint_workbench.py` lỗi nếu `AGENTS.md` quá 80 dòng hoặc có đường dẫn không tồn tại.
5. Chọn tệp mà việc mất nó gây hại nhất, rồi bảo vệ lựa chọn.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Ý nghĩa |
|---|---|---|
| Router | `AGENTS.md` | Tệp gốc ngắn trỏ đến nơi có chi tiết |
| State file | Ghi chú trạng thái | Bản ghi máy đọc được, cập nhật mỗi lượt |
| Task board | Backlog | Hàng đợi JSON có trạng thái, owner và nghiệm thu |
| System of record | Hồ sơ chính | Tệp có thẩm quyền nếu chat mất |

## Đọc thêm

- Được Cursor, Codex, Claude Code, Copilot, Gemini và OpenCode hỗ trợ theo bài. [agents.md — the open spec](https://agents.md/)
- Số đo thay đổi chất lượng. [Augment Code, A good AGENTS.md is a model upgrade. A bad one is worse than no docs at all](https://www.augmentcode.com/blog/how-to-write-good-agents-dot-md-files)
- Khảo sát mẫu thực sự đổi hành vi. [Blake Crosley, AGENTS.md Patterns: What Actually Changes Agent Behavior](https://blakecrosley.com/blog/agents-md-patterns)
- Độ ưu tiên lồng nhau trong thực tế. [Datadog Frontend, Steering AI Agents in Monorepos with AGENTS.md](https://dev.to/datadog-frontend-dev/steering-ai-agents-in-monorepos-with-agentsmd-13g0)
- Sinh hướng dẫn cho sáu công cụ từ một nguồn. [Nx Blog, Teach Your AI Agent How to Work in a Monorepo](https://nx.dev/blog/nx-ai-agent-skills)
- Thứ tự mục thuận tiện khi review. [The Prompt Shelf, AGENTS.md Best Practices: Structure, Scope, and Real Examples](https://thepromptshelf.dev/blog/agents-md-best-practices/)
- [Anthropic, Claude Code subagents](https://code.claude.com/docs/en/sub-agents)
- Kiểu lỗi mà workbench tối thiểu xử lý. [bài 31](/topics/ai-engineering/sections/agent-engineering/lessons/agent-workbench-why-models-fail)
- Schema trạng thái bền được giới thiệu trước. [bài 34](/topics/ai-engineering/sections/agent-engineering/lessons/repo-memory-and-state)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/agent-workbench-why-models-fail) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/instructions-as-executable-constraints)
