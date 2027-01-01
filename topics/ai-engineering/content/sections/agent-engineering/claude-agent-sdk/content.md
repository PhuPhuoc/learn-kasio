---
schema: 1
id: claude-agent-sdk
legacyId: phase-14-agent-engineering/17-claude-agent-sdk
title: "Harness dưới dạng thư viện: tác nhân con và kho phiên"
order: 17
numLabel: "17"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 01 và 10, Phase 14.
summary: Có thể import một harness với công cụ có sẵn, subagent cách ly ngữ
  cảnh, hook, W3C trace context và lưu phiên. Claude Agent SDK là bản thư viện
  của harness Claude Code. Bài cũng mô tả Managed Agents cho công việc nền chạy
  dài trên dịch vụ quản lý.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/17-claude-agent-sdk/docs/en.md
---

## Mục tiêu học tập

- Phân biệt Anthropic Client SDK gọi API với Claude Agent SDK cung cấp harness.
- Giải thích subagent chạy song song và cách ly ngữ cảnh, cùng thời điểm sử dụng.
- Nêu `append`, `load`, `list_sessions`, `delete`, `list_subkeys` và vai trò `--session-mirror`.
- Viết harness mẫu có tools, subagent, hook và session store bằng thư viện chuẩn.

## Vấn đề

Một lần gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* chỉ tạo một lượt trao đổi. Tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* production còn cần thực thi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, máy chủ MCP, hook, tác nhân con, lưu phiên và truyền trace. Claude Agent SDK đóng gói hình dạng đó thành thư viện để tái sử dụng.

## Khái niệm

### Client SDK và Agent SDK

- **`anthropic`:** Gọi Messages API. Ứng dụng tự quản lý vòng lặp, tool và state.
- **`claude-agent-sdk`:** Có thực thi tool, MCP, hook, tạo tác nhân con và kho phiên, theo hình dạng vòng Claude Code.

### Công cụ tích hợp

SDK có hơn mười công cụ theo bài, gồm đọc/ghi tệp, shell, grep, glob và web fetch. Tool tùy chỉnh đăng ký qua schema tool chuẩn.

### Tác nhân con

1. **Chạy song song:** Chia việc độc lập, ví dụ tìm test cho 20 module.
2. **Cách ly ngữ cảnh:** Mỗi subagent có cửa sổ riêng. Chỉ đưa kết quả cần thiết về cho orchestrator để giữ ngân sách.

Bài gốc nêu các API Python `list_subagents()` và `get_subagent_messages()` dùng để đọc bản ghi của subagent.

### Kho phiên

Python và TypeScript cùng kiểu giao diện: `append(session_id,message)` nối lượt, `load(session_id)` khôi phục, `list_sessions()` liệt kê, `delete(session_id)` xóa lan sang phiên con, `list_subkeys(session_id)` lấy khóa con. Cờ CLI `--session-mirror` chép transcript ra tệp ngoài trong khi stream để gỡ lỗi.

### Hook

- `PreToolUse`/`PostToolUse` chặn, cho phép hay audit tool.
- `SessionStart`/`SessionEnd` thiết lập và dọn.
- `UserPromptSubmit` xử lý đầu vào trước mô hình.
- `PreCompact` chạy trước nén ngữ cảnh.
- `Stop` dọn khi tác nhân thoát.
- `Notification` gửi báo trạng thái theo kênh phụ.

pro-workflow và các hệ thống tương tự dùng hook cho hành vi dùng chung.

### W3C trace context

Span OTel của caller được nối sang tiến trình con CLI qua context W3C. Backend trace có thể hiển thị toàn bộ dưới cùng một trace ID.

### Claude Managed Agents

Bài mô tả dịch vụ quản lý có header beta `managed-agents-2026-04-01`, hỗ trợ tác vụ nền dài, cache prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* và nén. Dịch vụ nhận bớt phần hạ tầng; mức kiểm soát runtime nhỏ hơn tự host.

### Những điểm dễ hỏng

- Tạo 100 subagent cho 100 việc vụn làm overhead lấn át. Gom theo lô.
- Hook tăng dần do nhiều nhóm cài đặt làm thời gian khởi động tăng. Rà định kỳ.
- Phiên cũ tích tụ. Dùng `list_sessions` và thời hạn giữ dữ liệu.

```mermaid
flowchart TD
    N0["Tác vụ"]
    N1["Tác nhân chính"]
    N2["Ngữ cảnh con A"]
    N3["Kết quả A"]
    N4["Ngữ cảnh con B"]
    N5["Kết quả B"]
    N6["Tổng hợp"]
    N7["Kho phiên"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N1 --> N4
    N4 --> N5
    N3 --> N6
    N5 --> N6
    N6 --> N7
    N7 --> N1
```

[Hình PNG · Subagent cách ly context và trả kết quả](/api/media/ai-engineering/sections/agent-engineering/assets/17-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/claude-agent-sdk/code/main.py) mô phỏng `Tool` và `ToolRegistry` với `read_file`, `write_file`, `list_dir`, lớp `Subagent` có context riêng, `SessionStore` có append/load/list/delete/list_subkeys, và hook pre/post tool cùng start/end phiên. Demo có ba tác nhân con chạy song song, gom kết quả và lưu phiên.

```
python3 code/main.py
```

Trace cho thấy context orchestrator được giới hạn, các hook được kích hoạt và session được lưu.

## Sử dụng

Claude Agent SDK cho sản phẩm dùng Claude. Managed Agents cho công việc nền do nhà cung cấp vận hành. OpenAI Agents SDK (bài 16) là lựa chọn khi dùng OpenAI. LangGraph phối tool tùy chỉnh nếu cần máy trạng thái dạng graph.

## Đóng gói để dùng lại

[`outputs/skill-claude-agent-scaffold.md`](/api/resources/ai-engineering/agent-engineering/claude-agent-sdk/outputs/skill-claude-agent-scaffold.md) dựng dự án có subagent, hook, session store, kết nối MCP và truyền trace W3C.

## Bài tập

1. Gom 20 việc theo từng nhóm năm subagent chạy song song. Đo kích thước context của orchestrator so với chạy mỗi việc một tác nhân.
2. Thêm `PreToolUse` giới hạn `write_file` ở năm lượt/phút mỗi phiên, rồi xem trace.
3. Dùng `list_subkeys` hiển thị cây subagent. Cây lồng sâu trông thế nào?
4. Chuyển sang gói `claude-agent-sdk` thật. Đăng ký tool thay đổi ở đâu?
5. Đọc tài liệu Claude Managed Agents và giải thích thời điểm chuyển từ tự host sang quản lý.

## Thuật ngữ chính

| Thuật ngữ | Tên ngắn | Ý nghĩa |
|---|---|---|
| Agent SDK | Claude Code dạng thư viện | Harness có tool, MCP, hook, subagent, kho phiên |
| Subagent | Tác nhân con | Context và ngân sách riêng, trả kết quả về trên |
| Session store | Kho hội thoại | Lưu, đọc, liệt kê, xóa lượt và phiên con |
| Hook | Callback vòng đời | Chạy quanh tool, phiên, gửi prompt, nén và dừng |
| W3C trace context | Trace liên tiến trình | Nối span cha qua tiến trình CLI |
| Managed Agents | Harness được host | Dịch vụ dành cho tác vụ nền dài |
| `--session-mirror` | Sao transcript | Ghi lượt ra file ngoài khi stream |
| MCP server | Nguồn công cụ | Tool và resource bên ngoài gắn vào agent |

## Đọc thêm

- Claude Code dưới dạng thư viện. [Claude Agent SDK overview](https://platform.claude.com/docs/en/agent-sdk/overview)
- Mẫu triển khai production. [Anthropic, Building agents with the Claude Agent SDK](https://www.anthropic.com/engineering/building-agents-with-the-claude-agent-sdk)
- Lựa chọn được lưu trữ và quản lý. [Claude Managed Agents overview](https://platform.claude.com/docs/en/managed-agents/overview)
- SDK tương ứng của OpenAI. [OpenAI Agents SDK](https://openai.github.io/openai-agents-python/)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/openai-agents-sdk) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/agno-and-mastra-runtimes)
