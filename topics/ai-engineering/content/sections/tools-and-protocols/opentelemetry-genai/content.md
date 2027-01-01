---
schema: 1
id: opentelemetry-genai
legacyId: phase-13-tools-and-protocols/20-opentelemetry-genai
title: OpenTelemetry GenAI để theo dấu lời gọi công cụ đầu-cuối
order: 20
numLabel: "20"
durationMin: 75
type: Thực hành xây dựng
language: Python, thư viện chuẩn
prereq: Bài 07 và 08, Phase 13
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/20-opentelemetry-genai/docs/en.md
---

## Mục tiêu học tập

- Dựng cây span của tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))*, mô hình, công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* và MCP.
- Gắn thuộc tính GenAI, chọn loại span và truyền trace context.
- Tách metric, log nội dung có bật rõ ràng và exporter.

## Vấn đề

Tác nhân có thể gọi nhiều mô hình, chạy công cụ và giao việc tiếp trong cùng yêu cầu. Chỉ nhìn tổng thời gian hay một log lỗi khó xác định chặng nào chậm, sai hay tiêu tốn token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*. Chuẩn ngữ nghĩa GenAI giúp tương quan những chặng này.

## Khái niệm

### Cây span

```
agent.invoke_agent  (top, INTERNAL span)
 ├── llm.chat       (CLIENT span)
 ├── tool.execute   (INTERNAL)
 │    └── mcp.call  (CLIENT span)
 ├── llm.chat       (CLIENT span)
 └── subagent.invoke (INTERNAL)
```

Toàn bộ cây chia sẻ một trace ID. Span ID và ID cha thể hiện chuỗi nhân quả và quan hệ cha con.

### Thuộc tính cần có

Theo semconv trong bài gốc, đặt `gen_ai.operation.name` (`chat`, `text_completion`, `embeddings`, `execute_tool`, `invoke_agent`), `gen_ai.provider.name`, mô hình yêu cầu `gen_ai.request.model` và mô hình thực phục vụ `gen_ai.response.model`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `gen_ai.response.id`. Span công cụ có `gen_ai.tool.name`, `gen_ai.tool.call.id` và mô tả tùy chọn. Span tác nhân có `gen_ai.agent.name`, `gen_ai.agent.id` và `gen_ai.agent.description`.

### Loại span

`SpanKind.CLIENT` cho cuộc gọi vượt ranh giới tiến trình, như nhà cung cấp LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* hoặc máy chủ MCP. `SpanKind.INTERNAL` cho bước vòng lặp và phần thực thi công cụ nội bộ.

### Thu thập nội dung theo lựa chọn

Mặc định chỉ ghi số liệu và thời gian. Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, completion, payload lớn và PII không được ghi mặc định. `OTEL_SEMCONV_STABILITY_OPT_IN=gen_ai_latest_experimental` và biến môi trường thu nội dung cụ thể bật các sự kiện. Rà soát dữ liệu trước khi dùng trong production.

### Sự kiện trong span

`gen_ai.content.prompt` ghi đầu vào, `gen_ai.content.completion` ghi đầu ra và `gen_ai.content.tool_call` ghi lời gọi công cụ. Sự kiện có thứ tự thời gian bên trong span để tra diễn tiến.

### Exporter

Jaeger/Tempo chạy mã nguồn mở hoặc nội bộ. Langfuse hiển thị mức dùng token. Arize Phoenix kết hợp eval và trace. Datadog đọc thuộc tính `gen_ai.*`. Honeycomb tập trung truy vấn dạng cột. OTLP giúp tách code đo đạc khỏi nơi nhận.

### Truyền trace qua MCP

Với Streamable HTTP, dùng header W3C `traceparent`. stdio không có header HTTP. Bài mẫu đặt `_meta.traceparent` bằng thỏa thuận triển khai để máy chủ ghi trace ID. Đây là cơ chế trong bài, cần xác nhận SDK và phiên bản khi tích hợp.

### Metric

Dùng histogram `gen_ai.client.token.usage`, `gen_ai.client.operation.duration` và `gen_ai.tool.execution.duration` cho dashboard tổng hợp. Span cung cấp chi tiết từng cuộc gọi.

### Lớp AgentOps

Theo bài gốc, AgentOps có thể bọc LangGraph, Pydantic AI và CrewAI để phát span. Nếu không dùng framework được hỗ trợ, thêm instrumentation trực tiếp.

```mermaid
flowchart TD
    N0["invoke_agent INTERNAL"]
    N1["chat CLIENT"]
    N2["execute_tool INTERNAL"]
    N3["MCP CLIENT"]
    N4["subagent INTERNAL"]
    N5["Cùng trace ID và parent span"]
    N0 --> N1
    N0 --> N2
    N2 --> N3
    N0 --> N4
    N3 --> N5
```

[Hình PNG · Cây span cho tác nhân và MCP](/api/media/ai-engineering/sections/tools-and-protocols/assets/20-01.png)

## Sử dụng

`code/main.py` in JSON dạng OTLP lên stdout cho một lượt tác nhân, gọi mô hình, điều phối hai công cụ và một vòng MCP. Mẫu không kết nối exporter. Kiểm trace ID chung, `parentSpanId`, các thuộc tính `gen_ai.*` và mặc định tắt thu nội dung. Một kịch bản bật nội dung bằng biến môi trường.

## Đóng gói để dùng lại

`outputs/skill-otel-genai-instrumentation.md` lập kế hoạch vị trí span, thuộc tính và exporter cho repo tác nhân.

## Bài tập

1. Chạy `code/main.py`, đếm span và phân biệt CLIENT với INTERNAL.
2. Bật thu nội dung qua biến môi trường. Xác nhận sự kiện `gen_ai.content.prompt` và `gen_ai.content.completion`, rồi xem hệ quả với PII.
3. Thêm histogram `gen_ai.tool.execution.duration` với một mẫu mỗi lời gọi.
4. Truyền traceparent từ span tác nhân vào `_meta.traceparent` của MCP. Kiểm tra máy chủ nhận cùng trace ID.
5. Đọc semconv GenAI, tìm một thuộc tính demo chưa phát rồi thêm.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|---|---|
| Trace | Tập span chung ID cho một hoạt động phân tán |
| Span | Khoảng theo dõi một thao tác |
| `parentSpanId` | ID span cha |
| Semconv | Quy ước đặt tên, thuộc tính và metric |
| CLIENT | Span gọi hệ thống khác |
| INTERNAL | Span xử lý nội bộ |
| OTLP | Giao thức xuất telemetry |
| traceparent | Trường W3C truyền trace context |
| Content capture | Thu prompt, completion và các nội dung có chọn lọc |

## Đọc thêm

- [OpenTelemetry — GenAI semconv](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
- [OpenTelemetry — GenAI spans](https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-spans/)
- [OpenTelemetry — GenAI agent spans](https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-agent-spans/)
- [open-telemetry/semantic-conventions — GenAI spans](https://github.com/open-telemetry/semantic-conventions/blob/main/docs/gen-ai/gen-ai-spans.md)
- [Datadog — LLM OTel semantic convention](https://www.datadoghq.com/blog/llm-otel-semantic-convention/)

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/a2a-protocol) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/llm-routing-layer)
