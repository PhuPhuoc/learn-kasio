---
schema: 1
id: llm-observability-dashboard
legacyId: phase-19-capstone-projects/11-llm-observability-dashboard
title: Bảng điều khiển Quan sát & Đánh giá LLM
order: 11
numLabel: "11"
durationMin: 1500
type: Capstone
language: TypeScript (giao diện), Python / TypeScript (tiếp nhận + đánh giá),
  SQL (ClickHouse)
prereq: Phase 11 (kỹ thuật LLM ), Phase 13 (công cụ ), Phase 17 (hạ tầng), Phase
  18 (an toàn)
summary: Langfuse đã chuyển sang mô hình mở một phần. Arize Phoenix công bố các
  ánh xạ semconv GenAI năm 2026. Helicone và Braintrust đều dồn sức vào việc quy
  kết chi phí theo từng người dùng. OpenLLMetry của Traceloop trở thành bộ SDK
  đo lường thực tế chuẩn mực. Hình dạng production là ClickHouse cho trace,
  Postgres cho metadata, Next.js cho giao diện, và một đội quân nhỏ các tác vụ
  đánh giá (DeepEval, RAGAS, LLM-judge) chạy trên các trace được lấy mẫu. Hãy
  xây dựng một bản tự lưu trữ, tiếp nhận từ ít nhất bốn họ SDK, và chứng minh
  khả năng bắt một hồi quy được chèn vào trong dưới năm phút.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/11-llm-observability-dashboard/docs/en.md
---

**Phase liên quan:** P11 · P13 · P17 · P18

## Vấn đề

Mọi đội AI chạy lưu lượng production năm 2026 đều giữ một mặt phẳng quan sát song song với mô hình. Quy kết chi phí. Phát hiện ảo giác. Giám sát trôi dạt. Tín hiệu jailbreak. Bảng điều khiển SLO. Cảnh báo rò rỉ PII. Các tài liệu tham chiếu mã nguồn mở — Langfuse, Phoenix, OpenLLMetry — đã hội tụ về các quy ước ngữ nghĩa OpenTelemetry GenAI làm lược đồ tiếp nhận. Giờ đây bạn có thể đo lường OpenAI, Anthropic, Google, LangChain, LlamaIndex, và vLLM bằng một SDK và gửi đi các span tương thích.

Bạn sẽ xây dựng một bảng điều khiển tự lưu trữ tiếp nhận từ ít nhất bốn họ SDK, chạy một tập nhỏ các tác vụ đánh giá trên các trace được lấy mẫu, phát hiện trôi dạt, và cảnh báo. Mức chuẩn đo lường: khi được cấy một hồi quy có chủ đích (một prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* bắt đầu tạo ra PII), bảng điều khiển bắt được nó và phát cảnh báo trong dưới năm phút.

## Khái niệm

Việc tiếp nhận là OTLP HTTP. SDK tạo ra các span GenAI-semconv: `gen_ai.system`, `gen_ai.request.model`, `gen_ai.usage.input_tokens`, `gen_ai.response.id`, `llm.prompts`, `llm.completions`. Các span đáp xuống ClickHouse cho phân tích dạng cột; metadata (người dùng, phiên, ứng dụng) đáp xuống Postgres.

Các tác vụ đánh giá chạy theo lô trên các trace được lấy mẫu. DeepEval chấm điểm mức trung thực, độc tính, và độ liên quan của câu trả lời. RAGAS chấm điểm các chỉ số truy xuất khi trace mang theo ngữ cảnh truy xuất. Các LLM-judge tùy chỉnh chạy những kiểm tra theo miền (rò rỉ PII, phản hồi ngoài chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*). Các lượt đánh giá ghi trở lại cùng ClickHouse dưới dạng span đánh giá liên kết với trace cha.

Phát hiện trôi dạt quan sát sự phân bố trong không gian embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* theo thời gian (PSI hoặc phân kỳ KL trên embedding của prompt) cùng với xu hướng điểm đánh giá. Cảnh báo đổ về Prometheus Alertmanager rồi tới Slack / PagerDuty. Giao diện là Next.js 15 với Recharts.

## Kiến trúc

```
production apps:
  OpenAI SDK  +  Anthropic SDK  +  Google GenAI SDK
  LangChain + LlamaIndex + vLLM
       |
       v
  OpenTelemetry SDK with GenAI semconv
       |
       v  OTLP HTTP
  collector (ingest, sample, fan-out)
       |
       +-------------+-----------+
       v             v           v
   ClickHouse    Postgres    S3 archive
   (spans)       (metadata)  (raw events)
       |
       +---> eval jobs (DeepEval, RAGAS, LLM-judge)
       |     sampled or all-trace
       |     write eval spans back
       |
       +---> drift detector (PSI / KL on prompt embeddings)
       |
       +---> Prometheus metrics -> Alertmanager -> Slack / PagerDuty
       |
       v
   Next.js 15 dashboard (Recharts)
```

## Bộ công cụ

- Tiếp nhận: OpenTelemetry SDK + quy ước ngữ nghĩa GenAI; truyền tải OTLP HTTP
- Bộ thu thập: OpenTelemetry Collector với bộ xử lý lấy mẫu đuôi (để kiểm soát chi phí)
- Lưu trữ: ClickHouse cho span, Postgres cho metadata, S3 cho lưu trữ sự kiện thô
- Đánh giá: DeepEval, RAGAS 0.2, gói bộ đánh giá Arize Phoenix, LLM-judge tùy chỉnh
- Trôi dạt: PSI / KL trên embedding prompt được gộp (sentence-transformers) hàng tuần
- Cảnh báo: Prometheus Alertmanager -> Slack / PagerDuty
- Giao diện: Next.js 15 App Router + Recharts + server actions
- SDK hỗ trợ sẵn: OpenAI, Anthropic, Google GenAI, LangChain, LlamaIndex, vLLM

![Sơ đồ minh họa](assets/ce-otel-drift.png)

## Xây dựng

1. **Cấu hình bộ thu thập.** OpenTelemetry Collector với bộ nhận OTLP HTTP, một bộ lấy mẫu đuôi giữ 100% trace lỗi và 10% trace thành công, và các bộ xuất tới ClickHouse và S3.

2. **Lược đồ ClickHouse.** Bảng `spans` với các cột phản chiếu GenAI semconv: `gen_ai_system`, `gen_ai_request_model`, `input_tokens`, `output_tokens`, `latency_ms`, `prompt_hash`, `trace_id`, `parent_span_id`, cộng thêm túi JSON cho các tải lớn. Thêm chỉ mục thứ cấp theo user_id và app_id.

3. **Kiểm tra độ phủ SDK.** Viết một ứng dụng khách nhỏ dùng từng SDK (OpenAI, Anthropic, Google, LangChain, LlamaIndex, vLLM) với tự động đo lường của OpenLLMetry. Xác minh mỗi SDK tạo ra các span GenAI chuẩn tắc đáp xuống ClickHouse.

4. **Tác vụ đánh giá.** Một tác vụ định kỳ đọc các trace được lấy mẫu trong 15 phút gần nhất và chạy DeepEval về mức trung thực, độc tính, và độ liên quan của câu trả lời. Đầu ra là các span đánh giá liên kết với trace cha.

5. **LLM-judge tùy chỉnh.** Một bộ chấm rò rỉ PII: khi được cho một phản hồi, gọi một LLM gác cổng để chấm khả năng rò rỉ PII. Những phản hồi điểm cao đáp vào một hàng đợi phân loại.

6. **Phát hiện trôi dạt.** Tác vụ hàng tuần tính PSI giữa embedding prompt được gộp của tuần này và đường cơ sở 4 tuần trước. Nếu PSI vượt ngưỡng, cảnh báo.

7. **Bảng điều khiển.** Next.js 15 với các trang: tổng quan (span/giây, chi phí/người dùng, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* p95), trace (tìm kiếm + thác nước), đánh giá (xu hướng mức trung thực, độc tính), trôi dạt (PSI theo thời gian), cảnh báo.

8. **Chuỗi cảnh báo.** Bộ xuất Prometheus đọc các giá trị tổng hợp điểm đánh giá và các phân vị độ trễ; Alertmanager định tuyến tới Slack cho cảnh báo và PagerDuty cho vi phạm nghiêm trọng.

9. **Phép thử hồi quy.** Cấy một lỗi: chatbot được đánh giá bắt đầu rò rỉ SSN giả 1% số lần. Đo thời gian phát hiện (MTTD): từ lúc lỗi được triển khai tới cảnh báo trên Slack. Phát hiện là phần của MTTR mà bảng điều khiển sở hữu; việc sửa và triển khai lại đến sau.

## Sử dụng

```
$ curl -X POST https://my-otel-collector/v1/traces -d @trace.json
[collector]  accepted 1 trace, 3 spans
[clickhouse] inserted 3 spans (app=chat, user=u_42)
[eval]       DeepEval faithfulness 0.82, toxicity 0.03
[drift]      weekly PSI 0.08 (below 0.2 threshold)
[ui]         live at https://obs.example.com
```

## Nộp bài

`outputs/skill-llm-observability.md` là sản phẩm bàn giao. Được cho một ứng dụng LLM, bảng điều khiển tiếp nhận các trace của nó, chạy đánh giá, cảnh báo khi trôi dạt, và trình bày phân tích chi phí/người dùng trong Next.js.

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | Độ phủ lược đồ trace | Số họ SDK tạo ra span GenAI chuẩn tắc (mục tiêu: 6+) |
| 20 | Độ đúng của đánh giá | Điểm DeepEval / RAGAS so với tập gán nhãn thủ công |
| 20 | Trải nghiệm bảng điều khiển | MTTD trên hồi quy được chèn (mục tiêu dưới 5 phút) |
| 20 | Chi phí / quy mô | Tiếp nhận liên tục ở 1k span/giây không bị tồn đọng |
| 15 | Cảnh báo + phát hiện trôi dạt | Chuỗi Prometheus/Alertmanager được chạy đầu-cuối |
| **100** | | |

## Bài tập

1. Thêm đo lường tùy chỉnh cho khung Haystack. Xác minh các span chuẩn tắc đáp xuống ClickHouse với các thuộc tính `gen_ai.*` trung thành.

2. Đổi DeepEval sang các bộ đánh giá Phoenix trên cùng các trace. Đo độ lệch điểm giữa hai cỗ máy đánh giá.

3. Tinh chỉnh bộ phát hiện trôi dạt: tính PSI theo từng app-id thay vì toàn cục. Trình bày các vệt trôi dạt theo từng ứng dụng.

4. Thêm trang "tác động người dùng": chi phí mỗi người dùng và tỉ lệ thất bại mỗi người dùng kèm sparkline.

5. Xây dựng chính sách lấy mẫu đuôi giữ 100% trace có độc tính > 0.5 cộng với mẫu phân tầng 10% phần còn lại. Đo độ lệch lấy mẫu được tạo ra.

## Thuật ngữ chính

| Thuật ngữ | Người ta thường nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| GenAI semconv | "Thuộc tính OTel LLM" | Đặc tả OpenTelemetry 2025 cho thuộc tính span LLM (hệ thống, mô hình, token) |
| Lấy mẫu đuôi | "Mẫu sau trace" | Bộ thu thập quyết định giữ hay bỏ một trace sau khi nó hoàn tất (có thể nhìn thấy lỗi) |
| PSI | "Population stability index" | Chỉ số trôi dạt so sánh hai phân bố; > 0.2 thường báo hiệu trôi dạt có ý nghĩa |
| LLM-judge | "Đánh giá như mô hình" | Một LLM chấm điểm đầu ra của một LLM khác theo thang tiêu chí (trung thực, độc tính, PII) |
| Chính sách lấy mẫu đuôi | "Quy tắc giữ" | Quy tắc quyết định trace nào được lưu hay bỏ; trace lỗi + tỉ lệ mẫu |
| Span đánh giá | "Trace đánh giá liên kết" | Span con mang điểm đánh giá liên kết với span gọi LLM gốc |
| Chi phí mỗi người dùng | "Kinh tế đơn vị" | Chi phí đô la quy cho một user_id trong một khoảng thời gian; chỉ số sản phẩm then chốt |

## Đọc thêm

- [Langfuse](https://github.com/langfuse/langfuse) — nền tảng quan sát mở một phần tham chiếu
- [Arize Phoenix](https://github.com/Arize-ai/phoenix) — tài liệu tham chiếu thay thế với hỗ trợ trôi dạt mạnh
- [OpenLLMetry (Traceloop)](https://github.com/traceloop/openllmetry) — họ SDK tự động đo lường
- [Quy ước ngữ nghĩa OpenTelemetry GenAI](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — lược đồ tiếp nhận
- [Helicone](https://www.helicone.ai) — dịch vụ quan sát lưu trữ thay thế
- [Braintrust](https://www.braintrust.dev) — nền tảng ưu tiên đánh giá thay thế
- [Tài liệu ClickHouse](https://clickhouse.com/docs) — kho span dạng cột
- [DeepEval](https://github.com/confident-ai/deepeval) — thư viện đánh giá

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/multi-agent-software-team) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/video-understanding-pipeline)
