---
schema: 1
id: llm-observability
legacyId: phase-17-infrastructure-and-production/13-llm-observability
title: Chọn stack observability cho LLM
order: 13
numLabel: "13"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng lấy mẫu trace), có demo TypeScript đi kèm
prereq: Phase 17 · 08 (Chỉ số suy luận), Phase 14 (Kỹ thuật tác nhân).
summary: Bài mô tả hai nhóm công cụ năm 2026. Nền tảng phát triển như LangSmith,
  Langfuse và Comet Opik gộp giám sát, eval, quản lý prompt và phát lại phiên.
  Nhóm gateway hoặc thu thập tín hiệu như Helicone, SigNoz, OpenLLMetry và
  Phoenix tập trung telemetry. Langfuse có lõi mở và gói cloud 50.000 sự
  kiện/tháng ở mốc bài. Phoenix lấy OpenTelemetry làm nền, dùng Elastic License
  2.0 và phù hợp trực quan hóa RAG, drift trong phát triển.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/13-llm-observability/docs/en.md
---

Arize AX quảng bá đọc Iceberg/Parquet theo kiểu zero-copy với chi phí giảm tới khoảng 100 lần so với stack thu thập nguyên khối ở quy mô lớn. LangSmith nổi trội trong hệ LangChain/LangGraph, giá 39 USD/người/tháng theo bài, tự host ở Enterprise. Helicone dùng proxy, thiết lập khoảng 15–30 phút, mức miễn phí 100.000 yêu cầu/tháng trong mốc bài, và có trace tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* đơn giản hơn. Mẫu ghép thường dùng gateway Helicone/Portkey với nền tảng eval như Phoenix/TruLens qua OpenTelemetry.



## Mục tiêu học tập

- Phân biệt nền tảng phát triển có eval, prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, phiên và công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* gateway/telemetry tập trung trace, metric.
- Ghép Langfuse, LangSmith, Phoenix, Arize AX, Helicone và Opik với giấy phép, chi phí và tải phù hợp.
- Giải thích cách OpenTelemetry kết nối gateway với nền tảng eval riêng.
- Nêu tuyên bố giảm chi phí khoảng 100 lần của cách đọc zero-copy so với thu nạp telemetry nguyên khối trong điều kiện được dẫn.

## Vấn đề

Bạn đã phát hành một tính năng LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* nhưng chưa thấy rõ prompt nào hỏng, tác nhân có gọi công cụ lặp, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* trôi thế nào, chi phí tăng ở đâu hoặc cache trúng bao nhiêu. Tám công cụ observability được tìm thấy có thể nghe tương tự nhưng trả lời các câu hỏi khác.

LangSmith giải thích lượt LangGraph bị lỗi, Phoenix giúp quan sát RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* trôi, Helicone cho thấy ứng dụng tiêu token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* ở đâu, Langfuse cung cấp stack có thể tự host. Chọn theo bốn trục. Đó là framework/SDK và số nhà cung cấp, chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* giấy phép, ngân sách và yêu cầu tự host.

## Khái niệm

### Hai nhóm công cụ

**Nền tảng phát triển** gộp observability với eval, quản lý prompt, quản lý phiên bản dataset và phát lại phiên, hỗ trợ thử prompt mới trên tập thắng trước đó. Ví dụ LangSmith, Langfuse và Comet Opik.

**Gateway và thu thập telemetry** ghi thông tin lượt suy luận như model, token, độ trễ, chi phí, và tùy cấu hình prompt/phản hồi. Ví dụ Helicone, SigNoz, OpenLLMetry và Phoenix. Có thể ghép công cụ eval riêng qua OpenTelemetry.

### Langfuse — Cân bằng tính năng và mã nguồn mở

- Bài gốc mô tả lõi mở (MIT, có nhắc Apache trong phần thân) và tự host bằng Docker. Kiểm giấy phép từng gói khi phân phối hoặc tự host.
- Gói cloud miễn phí 50.000 sự kiện/tháng, gói nhóm khoảng 29 USD/tháng theo mốc bài.
- Có eval, quản lý prompt, trace và dataset.
- Phù hợp khi cần các tính năng kiểu LangSmith cùng khả năng tự host hoặc chính sách dùng mã nguồn mở.

### Phoenix (Arize) — Telemetry với OpenTelemetry

- Elastic License 2.0 theo bài, có đường tự host.
- Trực quan hóa RAG và drift, gồm biểu đồ phân tán trong không gian embedding.
- Bài dùng chủ yếu cho phát triển và eval. Với backend sản xuất lâu dài, kiểm yêu cầu lưu giữ, HA và hạ tầng lưu trữ.
- Hợp gỡ lỗi RAG, có thể ghép gateway riêng lúc chạy sản xuất.

### Arize AX — Tải telemetry lớn

- Thương mại, đọc hồ dữ liệu Iceberg/Parquet theo kiểu zero-copy.
- Hãng tuyên bố rẻ hơn khoảng 100 lần so với ingest tập trung kiểu Datadog ở quy mô lớn. Mô hình bài mô tả là giữ Parquet trên S3 của mình rồi Arize đọc trực tiếp.
- Đáng xem khi có hơn 10 triệu trace/ngày, đã có data lake và muốn dashboard chuyên cho LLM.

### LangSmith — Ưu tiên LangChain và LangGraph

- Sản phẩm thương mại. Mốc trong bài là 39 USD/người/tháng, tự host ở Enterprise.
- Tích hợp sâu với LangChain và LangGraph, đặc biệt phù hợp nếu đội đã chọn hai framework này.

### Helicone — Đo qua proxy để bắt đầu nhanh

- Đổi `OPENAI_API_BASE` sang proxy Helicone theo mẫu trong bài, thiết lập khoảng 15–30 phút.
- MIT theo bài, gói miễn phí 100.000 lượt/tháng, trả phí từ 20 USD/tháng ở mốc bài.
- Có failover, caching, rate limit và các tính năng gateway.
- Trace tác nhân nhiều bước ít chi tiết hơn các nền tảng chuyên.
- Hợp một stack đơn giản cần cả gateway lẫn observability nhanh.

### Opik (Comet) — Nền tảng phát triển mở

- Apache 2.0 theo bài. Tính năng tương tự Langfuse, trong hệ Comet.
- Hợp đội ML đã dùng Comet và muốn theo dõi LLM trong cùng giao diện.

### SigNoz — APM tổng quát trên OpenTelemetry

- Apache 2.0 theo bài. Kết hợp giám sát hiệu năng ứng dụng (APM) với dữ liệu LLM thu qua OpenTelemetry.
- Phù hợp khi cần theo dõi cả dịch vụ thường và lượt gọi model.

### Kết nối bằng OpenTelemetry và quy ước GenAI

Bài dẫn quy ước GenAI từ cuối 2025 với `gen_ai.system`, `gen_ai.request.model` và `gen_ai.usage.input_tokens`. Quy ước chung giúp công cụ trao đổi dữ liệu. Trong các bản quy ước mới, xem `gen_ai.provider.name` thay cho `gen_ai.system` đã bị ngừng khuyến nghị. Ghi rõ phiên bản quy ước dùng trong pipeline.

1. Phát telemetry OpenTelemetry theo quy ước GenAI từ lượt gọi LLM.
2. Đưa dữ liệu quan sát vận hành tới stack quanh gateway như Helicone hoặc Portkey.
3. Gửi thêm dữ liệu phù hợp tới Phoenix hoặc Langfuse để kiểm hồi quy.
4. Lưu dài hạn vào Iceberg để phân tích qua Arize AX hoặc DuckDB.

### Bẫy đo sai lớp

Đo sâu trong framework tác nhân như qua tích hợp LangSmith cho trace công cụ và các bước nghĩ ở mức ứng dụng. Nó cũng tăng phụ thuộc vào framework. Đo ở lớp HTTP hoặc SDK tương thích OpenAI, chẳng hạn với OpenLLMetry hay gateway, dễ chuyển giữa framework hơn. Chọn lớp theo lượng chi tiết cần quan sát.

### Lấy mẫu trace

Ở hơn một triệu yêu cầu/ngày, giữ toàn bộ trace có thể đắt hơn chính lượt gọi LLM trong cấu hình bài mô tả. Ví dụ giữ 100% lỗi, 100% yêu cầu chi phí cao và 5% thành công. Giữ metric tổng hợp cho toàn bộ lưu lượng, giữ trace gốc theo chính sách lấy mẫu và lưu giữ.

### Số liệu cần nhớ

- Langfuse cloud miễn phí 50.000 sự kiện/tháng theo mốc bài.
- LangSmith 39 USD/người/tháng theo mốc bài.
- Helicone miễn phí 100.000 yêu cầu/tháng theo mốc bài.
- Arize AX tuyên bố giảm khoảng 100 lần chi phí so với ingest nguyên khối tại quy mô lớn.
- Bài mô tả OpenTelemetry GenAI ra mắt năm 2025 và được áp dụng rộng hơn vào năm 2026.

![OpenTelemetry nối ứng dụng với nhiều đích theo dõi](assets/13-llm-observability.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/llm-observability/code/main.py) mô phỏng một triệu trace mỗi ngày với ingest toàn bộ, lấy mẫu và lấy mẫu kèm giữ lỗi. Xem phí lưu và loại dấu vết mỗi cách có thể bỏ qua. Repo có thêm bản demo TypeScript [`code/main.ts`](/api/resources/ai-engineering/infrastructure-and-production/llm-observability/code/main.ts).

## Đưa vào dự án

[`outputs/skill-observability-stack.md`](/api/resources/ai-engineering/infrastructure-and-production/llm-observability/outputs/skill-observability-stack.md) nhận stack, quy mô, ngân sách và chính sách giấy phép rồi đề xuất công cụ.

## Bài tập

1. Đội dùng LangChain cần observability tự host và mở. Chọn Langfuse hoặc Opik, giải thích theo yêu cầu.
2. Với năm triệu trace/ngày và báo giá Datadog 150.000 USD/tháng, tính điểm hòa vốn cho Arize AX.
3. Thiết kế bộ thuộc tính OpenTelemetry GenAI bắt buộc cho mỗi lượt gọi model của tổ chức.
4. Phân tích Phoenix dùng một mình có đáp ứng sản xuất không. Trường hợp nào cần thêm thành phần?
5. Proxy Helicone thêm 20 ms. Mức đó chấp nhận được khi TTFT P99 là 300 ms không? Nếu SLA là 100 ms thì sao?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| OpenLLMetry | OTel cho LLM | Thu telemetry OpenTelemetry mã nguồn mở |
| GenAI conventions | Thuộc tính OTel | Tên trường telemetry chuẩn cho lượt gọi LLM |
| LangSmith | Observability LangChain | Nền tảng thương mại gắn với hệ LangChain |
| Langfuse | Nền tảng OSS cho LLM | Hệ tính năng tương tự, có đường tự host |
| Phoenix | Công cụ phát triển Arize | OTel cho quan sát và eval |
| Arize AX | Observability quy mô lớn | Đọc Iceberg/Parquet trực tiếp theo mô hình zero-copy |
| Helicone | Proxy observability | Proxy HTTP thu telemetry và có tính năng gateway |
| Opik | Nền tảng LLM của Comet | Nền phát triển mở Apache 2.0 theo bài |
| Session replay | Phát lại phiên | Xem lại lượt tác nhân với các lời gọi công cụ |
| Eval | Kiểm thử offline | Chạy ứng viên model/prompt trên tập đã gắn nhãn |

## Đọc thêm

- So sánh bộ công cụ observability. [SigNoz — Top LLM Observability Tools 2026](https://signoz.io/comparisons/llm-observability-tools/)
- Đối chiếu phương án với Arize AX. [Langfuse — Arize AX Alternative analysis](https://langfuse.com/faq/all/best-phoenix-arize-alternatives)
- Cách thiết lập các nền tảng chính. [PremAI — Setting Up Langfuse, LangSmith, Helicone, Phoenix](https://blog.premai.io/llm-observability-setting-up-langfuse-langsmith-helicone-phoenix/)
- Quy ước telemetry GenAI chính thức. [OpenTelemetry GenAI Semantic Conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
- Tài liệu Phoenix. [Arize Phoenix docs](https://docs.arize.com/phoenix)
- Tài liệu Helicone. [Helicone docs](https://docs.helicone.ai/)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/edge-inference) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/prompt-semantic-caching)
