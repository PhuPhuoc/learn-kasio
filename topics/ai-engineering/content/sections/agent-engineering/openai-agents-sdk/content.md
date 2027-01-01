---
schema: 1
id: openai-agents-sdk
legacyId: phase-14-agent-engineering/16-openai-agents-sdk
title: "OpenAI Agents SDK: bàn giao, guardrail và trace"
order: 16
numLabel: "16"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 01 và 06, Phase 14.
summary: OpenAI Agents SDK là framework nhiều tác nhân dựa trên Responses API.
  Năm đối tượng chính là Agent, Handoff, Guardrail, Session và Tracing. Mô hình
  thấy handoff như tool `transfer_to_<agent>`. Guardrail xử lý dữ liệu nhập,
  xuất hoặc gọi công cụ. Trace được bật mặc định theo tài liệu bài dẫn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/16-openai-agents-sdk/docs/en.md
---

## Mục tiêu học tập

- Gọi tên năm đối tượng của OpenAI Agents SDK.
- Giải thích tên tool handoff, lý do dùng tool và ngữ cảnh chuyển đi thế nào.
- Phân biệt guardrail đầu vào, đầu ra, công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* và chế độ `run_in_parallel` hay chạy chặn.
- Viết runtime bàn giao, guardrail và span bằng thư viện chuẩn.

## Vấn đề

Nếu khó giao việc, tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* có xu hướng dồn mọi chỉ dẫn vào một prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Thiếu guardrail gây rò PII, vi phạm chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* hoặc lặp quá lâu. SDK cung cấp đối tượng để quản lý việc bàn giao, kiểm soát và quan sát.

## Khái niệm

### Năm đối tượng

1. **Agent:** LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*, chỉ dẫn, công cụ và handoff.
2. **Handoff:** Giao sang tác nhân khác, biểu diễn với mô hình thành tên `transfer_to_<agent_name>`.
3. **Guardrail:** Xác thực đầu vào tác nhân đầu, đầu ra tác nhân cuối, hoặc lời gọi đến từng function tool.
4. **Session:** Tự lưu hội thoại qua các lượt.
5. **Tracing:** Span cho sinh nội dung, tool, handoff và guardrail.

### Handoff dưới dạng công cụ

Khi mô hình gọi `transfer_to_billing_agent`, runtime sao chép context hoặc tóm tắt qua `nest_handoff_history` beta, khởi tạo tác nhân đích cùng chỉ dẫn, rồi tiếp tục lượt ở đó. Đây là một triển khai của điều phối trong bài 13 và 28.

### Guardrail

Input guardrail kiểm yêu cầu đầu của tác nhân đầu. Output guardrail kiểm kết quả của tác nhân cuối, gồm PII, vi phạm và định dạng sai. Tool guardrail chạy mỗi function tool, kiểm đối số, quyền và audit.

- **Song song (mặc định):** Guardrail chạy cùng LLM chính, giảm độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* đuôi. Nếu chặn, phần công việc LLM chính đã làm bị bỏ.
- **Chặn (`run_in_parallel=False`):** Kiểm trước. Nếu chặn thì chưa tốn token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* cho lượt chính.

Tripwire báo `InputGuardrailTripwireTriggered` hoặc `OutputGuardrailTripwireTriggered`.

### Trace

Mặc định mỗi lời gọi LLM, tool, handoff và guardrail phát span. Tắt bằng `OPENAI_AGENTS_DISABLE_TRACING=1`. `add_trace_processor(processor)` chuyển thêm span đến backend riêng.

### Session

`Session` lưu lịch sử qua SQLite, Redis hoặc backend tùy chỉnh. `Runner.run(agent,input,session=session)` tải và nối lượt tự động.

### Những điểm dễ hỏng

- **Handoff vòng:** A giao B rồi B giao lại A. Giới hạn hop.
- **Biên tool:** Tool guardrail ở function tool. Built-in file reader hoặc web fetch cần policy riêng.
- **Trace quá mức:** Nội dung nhạy cảm vào span. Áp quy tắc thu dữ liệu OTel GenAI ở bài 23, lưu riêng và tham chiếu bằng ID.

```mermaid
flowchart TD
    N0["Yêu cầu"]
    N1["Input guardrail"]
    N2["Từ chối"]
    N3["Tác nhân tiếp nhận"]
    N4["transfer_to_billing_agent"]
    N5["Tác nhân thanh toán"]
    N6["transfer_to_support"]
    N7["Tác nhân hỗ trợ"]
    N8["Output guardrail"]
    N9["Kết quả"]
    N0 --> N1
    N1 --> N2
    N1 --> N3
    N3 --> N4
    N4 --> N5
    N3 --> N6
    N6 --> N7
    N5 --> N8
    N7 --> N8
    N8 --> N9
```

[Hình PNG · Bàn giao được biểu diễn bằng tool](/api/media/ai-engineering/sections/agent-engineering/assets/16-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/openai-agents-sdk/code/main.py) có `Agent`, `FunctionTool`, `Handoff`, `Runner` với guardrail và đếm hop, bộ phát span, tác nhân phân loại rồi giao billing hoặc support. Một đầu vào bị guardrail chặn.

```
python3 code/main.py
```

Trace có hai bàn giao thành công, một input guardrail chặn và cây span giống cấu trúc SDK.

## Sử dụng

OpenAI Agents SDK phù hợp sản phẩm dùng OpenAI. Với Claude xem bài 17. LangGraph (bài 13) phù hợp state tường minh và tiếp tục từ checkpoint. Cách tự dựng cho trường hợp cần kiểm soát sâu như giọng nói, đa nhà cung cấp hay triển khai liên kết.

## Đóng gói để dùng lại

[`outputs/skill-agents-sdk-scaffold.md`](/api/resources/ai-engineering/agent-engineering/openai-agents-sdk/outputs/skill-agents-sdk-scaffold.md) dựng tác nhân tiếp nhận, handoff, ba loại guardrail, kho session và trace processor.

## Bài tập

1. Thêm trần N handoff và ghi trace của lần bị từ chối.
2. Thêm tùy chọn `nest_handoff_history` tóm gọn các lượt trước thành một thông điệp trước bàn giao.
3. Viết output guardrail chạy chặn. Đo độ trễ ở prompt bị chặn và prompt đạt.
4. Gắn `add_trace_processor` vào logger JSON. Mỗi span có dạng gì?
5. Đọc tài liệu SDK, chuyển mẫu sang `openai-agents-python`. Tìm phần mô phỏng chưa đúng.

## Thuật ngữ chính

| Thuật ngữ | Tên thường gọi | Ý nghĩa |
|---|---|---|
| Agent | LLM và chỉ dẫn | Đối tượng giữ tool và handoff |
| Handoff | Bàn giao | Tool chuyển sang tác nhân khác |
| Guardrail | Kiểm chính sách | Xác thực input, output hoặc lời gọi tool |
| Tripwire | Cơ chế chặn | Exception ứng với từ chối |
| Session | Kho hội thoại | Lịch sử qua nhiều lượt chạy |
| Tracing | Span | Quan sát LLM, tool, handoff, guardrail |
| Blocking guardrail | Kiểm tuần tự | Chạy trước nên tránh hao token nếu chặn |
| Parallel guardrail | Kiểm đồng thời | Giảm thời gian đợi, có thể bỏ phần LLM đã chạy |

## Đọc thêm

- Thành phần cơ bản, handoff, guardrail và tracing. [OpenAI Agents SDK docs](https://openai.github.io/openai-agents-python/)
- SDK tương ứng trong hệ Claude. [Claude Agent SDK overview](https://platform.claude.com/docs/en/agent-sdk/overview)
- Khi nào nên dùng handoff. [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- Chuẩn ánh xạ span của Agents SDK. [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/crewai-role-based-crews) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/claude-agent-sdk)
