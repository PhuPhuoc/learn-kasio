---
schema: 1
id: agent-observability-platforms
legacyId: phase-14-agent-engineering/24-agent-observability-platforms
title: Khả năng quan sát tác nhân với Langfuse, Phoenix và Opik
order: 24
numLabel: "24"
durationMin: 45
type: Tìm hiểu
language: Python (thư viện chuẩn)
prereq: Bài 23, Phase 14.
summary: Langfuse (MIT) kết hợp trace, quản lý prompt, eval và replay. Phoenix
  (Elastic License 2.0) đi sâu vào eval tác nhân, độ liên quan RAG và
  auto-instrumentation OpenInference. Opik (Apache 2.0) hỗ trợ tối ưu prompt,
  guardrail và bộ chấm LLM phát hiện lỗi dữ kiện.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/24-agent-observability-platforms/docs/en.md
---

## Mục tiêu học tập

- Nêu ba nền tảng có thể tự host và giấy phép. Nhận biết Elastic License 2.0 không nằm trong nhóm mã nguồn mở được OSI phê chuẩn.
- Phân biệt lợi thế prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*/session, RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)*/auto-instrumentation và tối ưu/guardrail.
- Hiểu ngữ cảnh con số 89% tổ chức có observability trong khảo sát bài dẫn.
- Viết pipeline từ trace tới dashboard và bộ chấm bằng thư viện chuẩn.

## Vấn đề

OTel GenAI cho schema. Nhóm còn cần nơi nhận span, chạy eval, lưu phiên bản prompt và phát hiện hồi quy. Ba nền tảng ưu tiên những bước khác nhau trong vòng đời.

## Khái niệm

### Langfuse (MIT)

- Bài gốc ghi hơn 6 triệu lượt cài SDK mỗi tháng và hơn 19 nghìn sao.
- Tracing, prompt versioning và playground, eval bằng LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* hoặc phản hồi người dùng, replay phiên.
- Tháng 6/2025, các module trước đó thương mại như LLM-as-judge, annotation queues, prompt experiments và Playground chuyển sang MIT theo bài.
- Mạnh khi cần nối trace với quản lý prompt trong cùng vòng phát triển.

### Arize Phoenix (Elastic License 2.0)

- Eval chuyên sâu cho tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))*, trace clustering, tìm bất thường và độ liên quan truy xuất.
- OpenInference auto-instrumentation, có thể kết hợp dịch vụ Arize AX.
- Bài định vị Phoenix cho drift và hồi quy hành vi, không đặt quản lý version prompt làm trọng tâm.

### Comet Opik (Apache 2.0)

- Tối ưu prompt qua A/B, guardrail che PII và kiểm chủ đề.
- LLM-as-judge phát hiện dữ kiện sai.
- Theo benchmark do Comet công bố, ghi log và đánh giá 23,44 giây ở Opik so với 327,15 giây ở Langfuse, khoảng 14 lần. Đây là số đo của nhà cung cấp. Đo trên corpus của mình.
- Mạnh về vòng tối ưu, thử nghiệm tự động và guardrail.

### Dữ liệu ngành

Theo phân tích của Maxim năm 2026 được bài trích, 89% tổ chức đã có observability cho agent. 32% người trả lời nêu vấn đề chất lượng là rào cản chính khi đưa vào production.

### Chọn nền tảng

| Nhu cầu | Nền tảng gợi ý trong bài |
|---|---|
| Giải pháp chung có quản lý prompt | Langfuse |
| Eval RAG sâu và phân tích drift | Phoenix |
| Tối ưu tự động và guardrail | Opik |
| Giấy phép mở không dùng ELv2 | Langfuse hoặc Opik |
| Tích hợp Datadog/New Relic | Cả ba theo đường OTel |

### Những điểm dễ hỏng

- Có trace mà không có eval sẽ tốn chi phí log nhưng chậm tìm hồi quy.
- Bộ chấm LLM tự dựng thiếu căn cứ cho dữ kiện. Dùng kiểm bằng tool theo CRITIC khi phù hợp.
- Thiếu liên kết prompt version với trace thì khó khoanh vùng lần thay đổi gây lỗi.

```mermaid
flowchart TD
    N0["SDK và OTel"]
    N1["Collector"]
    N2["Nhóm theo session"]
    N3["Replay"]
    N4["Rubric và judge"]
    N5["Điểm"]
    N6["Gắn prompt version"]
    N7["Phát hiện hồi quy"]
    N8["Dashboard"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N2 --> N4
    N4 --> N5
    N2 --> N6
    N6 --> N7
    N5 --> N8
    N7 --> N8
```

[Hình PNG · Từ thu span tới chẩn đoán theo phiên](/api/media/ai-engineering/sections/agent-engineering/assets/24-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/agent-observability-platforms/code/main.py) thu span dạng GenAI, nhóm theo phiên, gắn nhãn lỗi guardrail hoặc điểm yếu, dùng bộ chấm mô phỏng theo rubric và tổng hợp tỷ lệ lỗi, nguyên nhân hàng đầu cùng phân bố điểm.

```
python3 code/main.py
```

Đầu ra có điểm từng phiên và loại lỗi, tương tự chế độ xem của các nền tảng bài so sánh.

## Sử dụng

Langfuse tự host/cloud qua OTel hoặc SDK. Phoenix tự host và auto-instrument theo OpenInference. Opik tự host/cloud cho vòng tối ưu. Datadog LLM Observability hữu ích nếu đội ops và ML đã dùng Datadog.

## Đóng gói để dùng lại

[`outputs/skill-obs-platform-wiring.md`](/api/resources/ai-engineering/agent-engineering/agent-observability-platforms/outputs/skill-obs-platform-wiring.md) chọn nền tảng, nối trace, eval và phiên bản prompt vào agent đang có.

## Bài tập

1. Xuất một tuần trace OTel sang Langfuse cloud ở gói miễn phí. Tìm phiên thất bại và lý do.
2. Viết rubric theo độ đúng dữ kiện, giọng điệu và phạm vi. Thử trên 50 trace.
3. So version prompt của Langfuse với trace clustering của Phoenix. Cách nào giúp tìm lỗi nhanh hơn trong ca này?
4. Đọc guardrail Opik và nối cơ chế che PII vào một lần chạy agent.
5. Đo ba nền tảng trên corpus bạn có quyền dùng, lấy số đo thực thay cho benchmark nhà cung cấp.

## Thuật ngữ chính

| Thuật ngữ | Tên ngắn | Ý nghĩa |
|---|---|---|
| Tracing | Bộ gom span | Nhận span OTel/SDK, đánh chỉ mục theo session |
| Prompt management | Kho prompt | Phiên bản prompt gắn trace |
| LLM-as-judge | Chấm tự động | LLM riêng chấm theo rubric |
| Session replay | Xem lại trace | Duyệt từng bước lần chạy cũ |
| RAG relevancy | Chất lượng truy xuất | Mức liên quan của context với truy vấn |
| Trace clustering | Gom mẫu hành vi | Nhóm trace tương tự để tìm drift |
| Guardrail enforcement | Áp chính sách | Rà PII, độc hại và phạm vi khi xử lý nội dung |

## Đọc thêm

- Trace, eval và quản lý prompt. [Langfuse docs](https://langfuse.com/)
- Tự động gắn đo lường và phát hiện drift. [Arize Phoenix docs](https://docs.arize.com/phoenix)
- Tối ưu và guardrail. [Comet Opik](https://www.comet.com/site/products/opik/)
- Schema mà cả ba công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* dùng. [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/otel-genai-conventions) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/multi-agent-debate)
