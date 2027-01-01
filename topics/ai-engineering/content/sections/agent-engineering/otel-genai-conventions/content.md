---
schema: 1
id: otel-genai-conventions
legacyId: phase-14-agent-engineering/23-otel-genai-conventions
title: Quy ước ngữ nghĩa GenAI của OpenTelemetry
order: 23
numLabel: "23"
durationMin: 60
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 13 và 24, Phase 14.
summary: Nhóm GenAI SIG thành lập tháng 4/2024 để định nghĩa schema telemetry
  tác nhân. Tên span, thuộc tính và quy tắc thu nội dung chung giúp Datadog,
  Grafana, Jaeger và Honeycomb diễn giải cùng trace.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/23-otel-genai-conventions/docs/en.md
---

## Mục tiêu học tập

- Nêu loại span mô hình/client, tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* và tool.
- Phân biệt `invoke_agent` thuộc CLIENT và INTERNAL.
- Dùng thuộc tính nhà cung cấp, model yêu cầu và ID nguồn dữ liệu.
- Giải thích opt-in thu nội dung, `OTEL_SEMCONV_STABILITY_OPT_IN` và lưu tham chiếu ngoài.

## Vấn đề

Tên span khác nhau theo nhà cung cấp buộc nhóm vận hành viết dashboard riêng cho từng framework. GenAI SIG chuẩn hóa schema để cùng phân tích được dữ liệu từ nhiều stack.

## Khái niệm

### Ba loại span

1. **Model/client:** Lời gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* thô từ SDK nhà cung cấp hoặc adapter framework.
2. **Agent:** `create_agent` khi tạo và `invoke_agent` khi chạy.
3. **Tool:** Một span mỗi lượt gọi, liên kết cha con với span tác nhân.

### Tên và loại span

Dùng `invoke_agent {gen_ai.agent.name}` khi tác nhân có tên, hoặc `invoke_agent`. Loại CLIENT cho cuộc gọi dịch vụ agent từ xa như OpenAI Assistants API hoặc Bedrock Agents. INTERNAL cho xử lý trong tiến trình như LangChain, CrewAI hoặc ReAct cục bộ.

### Thuộc tính quan trọng

- `gen_ai.provider.name`, ví dụ `anthropic`, `openai`, `aws.bedrock`, `google.vertex`.
- `gen_ai.request.model` cho model đã yêu cầu.
- `gen_ai.response.model` cho model thực được phục vụ sau định tuyến.
- `gen_ai.agent.name` định danh agent.
- `gen_ai.operation.name`, ví dụ `chat`, `completion`, `invoke_agent`, `tool_call`.
- `gen_ai.data_source.id` ghi corpus hay kho được tra trong RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)*.

Anthropic, Azure AI Inference *(chú thích: chạy mô hình đã huấn luyện để dự đoán/sinh kết quả)*, AWS Bedrock và OpenAI có quy ước theo công nghệ.

### Thu nội dung

Instrumentation mặc định nên bỏ nội dung input/output. Khi bật theo chủ đích, các trường gồm `gen_ai.system_instructions`, `gen_ai.input.messages` và `gen_ai.output.messages`. Bài đề xuất giữ nội dung ở kho riêng như S3 hoặc kho log có quyền và ghi ID tham chiếu trên span, tránh đưa nguyên văn dữ liệu chưa tin cậy vào telemetry.

### Độ ổn định

Tại mốc tháng 3/2026 của bài, nhiều quy ước còn thử nghiệm. Có thể chọn bật bản quy ước mới:

```
OTEL_SEMCONV_STABILITY_OPT_IN=gen_ai_latest_experimental
```

Bài nêu Datadog v1.37+ ánh xạ trực tiếp thuộc tính GenAI vào schema LLM Observability. Grafana, Honeycomb và Jaeger hỗ trợ các thuộc tính thô.

### Lỗi thường gặp

- Đưa prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* đầy đủ lên span làm lộ PII, bí mật, dữ liệu khách hàng.
- Thiếu `gen_ai.provider.name` gây lỗi phân nhóm đa provider.
- Không truyền context tạo span tool mồ côi.
- Thiếu cấu hình opt-in làm tên thuộc tính có thể đổi khi nâng backend.

```mermaid
flowchart TD
    N0["create_agent"]
    N1["invoke_agent"]
    N2["chat CLIENT"]
    N3["execute_tool"]
    N4["invoke_agent con"]
    N5["Tham chiếu nội dung nếu bật"]
    N6["Thuộc tính nguồn dữ liệu"]
    N0 --> N1
    N1 --> N2
    N1 --> N3
    N1 --> N4
    N2 --> N5
    N3 --> N6
```

[Hình PNG · Cây span GenAI có liên kết cha con](/api/media/ai-engineering/sections/agent-engineering/assets/23-01.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/otel-genai-conventions/code/main.py) có `Span` theo schema GenAI, `Tracer.start_span` và context lồng nhau. Agent mô phỏng phát `create_agent`, `invoke_agent` INTERNAL, span từng tool và `chat`. Chế độ opt-in lưu prompt riêng và ghi ID lên span.

```
python3 code/main.py
```

Đầu ra cho cây span, thuộc tính GenAI và kho tham chiếu ngoài khi bật thu nội dung.

## Sử dụng

Datadog có ánh xạ trực tiếp. Langfuse, Phoenix, Opik ở bài 24 có auto-instrumentation. Jaeger, Honeycomb, Grafana Tempo nhận trace OTel thô. Tự vận hành có thể dùng OTel Collector cùng processor phù hợp.

## Đóng gói để dùng lại

[`outputs/skill-otel-genai.md`](/api/resources/ai-engineering/agent-engineering/otel-genai-conventions/outputs/skill-otel-genai.md) ghép span GenAI vào agent đang có cùng chính sách mặc định và kho lưu tham chiếu.

## Bài tập

1. Gắn span `invoke_agent` INTERNAL và span tool vào ReAct bài 01, gửi sang Jaeger.
2. Bật thu chỉ tham chiếu: lưu prompt vào SQLite và span chỉ giữ row ID.
3. Đọc quy ước `gen_ai.data_source.id`, gắn vào truy xuất Mem0 bài 09.
4. Đặt `OTEL_SEMCONV_STABILITY_OPT_IN=gen_ai_latest_experimental`, kiểm collector giữ tên thuộc tính.
5. Dựng dashboard cho lỗi tool liên quan mô hình nào, chỉ dùng thuộc tính GenAI.

## Thuật ngữ chính

| Thuật ngữ | Tên ngắn | Ý nghĩa |
|---|---|---|
| GenAI SIG | Nhóm OTel GenAI | Nhóm định nghĩa schema |
| `invoke_agent` | Span tác nhân | Đại diện một lượt chạy agent |
| CLIENT | Gọi từ xa | Span dịch vụ agent bên ngoài |
| INTERNAL | Trong tiến trình | Span của agent local |
| `gen_ai.provider.name` | Nhà cung cấp | Ví dụ Anthropic hoặc OpenAI |
| `gen_ai.data_source.id` | Nguồn RAG | Corpus hay kho đã tra |
| Content capture | Ghi nội dung | Opt-in, có thể lưu riêng |
| Stability opt-in | Chọn quy ước | Biến env bật quy ước thử nghiệm |

## Đọc thêm

- Đặc tả quy ước. [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
- Span GenAI mặc định. [OpenAI Agents SDK](https://openai.github.io/openai-agents-python/)
- Span OTel tích hợp. [AutoGen v0.4 (Microsoft Research)](https://www.microsoft.com/en-us/research/articles/autogen-v0-4-reimagining-the-foundation-of-agentic-ai-for-scale-extensibility-and-robustness/)
- Truyền trace context W3C. [Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/voice-agents-pipecat-livekit) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/agent-observability-platforms)
