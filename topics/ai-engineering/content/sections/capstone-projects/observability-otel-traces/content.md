---
schema: 1
id: observability-otel-traces
legacyId: phase-19-capstone-projects/28-observability-otel-traces
title: Lớp quan sát với span OTel GenAI và chỉ số Prometheus
order: 26
numLabel: "28"
durationMin: 90
type: Xây dựng
language: Python (thư viện chuẩn)
prereq: Phase 19 · 25 (cổng kiểm chứng), Phase 19 · 26 (hộp cát ), Phase 19 · 27
  (bộ khung đánh giá), Phase 13 · 20 (OpenTelemetry GenAI), Phase 14 · 23 (quy
  ước OTel GenAI)
summary: Một bộ khung tác nhân không có lớp quan sát là một hộp đen tốn tiền.
  Bài học này tự viết tay một bộ dựng span phát ra các bản ghi tuân theo quy ước
  ngữ nghĩa GenAI của OpenTelemetry, ghi chúng vào một tệp JSON-Lines mỗi dòng
  một span, và phơi bày các bộ đếm và biểu đồ tần suất theo định dạng văn bản
  Prometheus. Toàn bộ là Python thư viện chuẩn và chạy ngoại tuyến.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/28-observability-otel-traces/docs/en.md
---

## Mục tiêu học tập

- Xây dựng một dataclass span mang hình dạng của quy ước ngữ nghĩa GenAI của OpenTelemetry.
- Triển khai một bộ xuất JSONL ghi mỗi dòng một span tự chứa.
- Xây dựng các bộ đếm và biểu đồ tần suất có nhãn và phơi bày theo định dạng văn bản Prometheus.
- Bọc bất kỳ callable nào trong một trình quản lý ngữ cảnh span ghi lại thời lượng, trạng thái, và ngoại lệ.
- Kiểm chứng rằng các span phát ra khứ hồi qua `json.loads` và khớp hình dạng của đặc tả.

## Vấn đề

Một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* lập trình trong môi trường sản xuất tạo ra ba loại tạo tác mỗi lượt: một lời gọi mô hình, một lần thực thi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, và một quyết định của cổng kiểm chứng. Không loại nào hữu ích nếu thiếu đo từ xa (telemetry) có cấu trúc.

Chế độ thất bại thứ nhất là dấu vết bị thiếu. Có gì đó đã sai vào thứ Ba nhưng bản ghi duy nhất là một nhật ký trò chuyện 500 dòng. Không có bản ghi về công cụ nào đã chạy, mất bao lâu, bao nhiêu token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đi vào prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, hay cổng có từ chối gì không. Tác giả tác nhân phải đoán.

Chế độ thất bại thứ hai là dấu vết không phân tích được. Bộ khung đã ghi span nhưng dùng tên trường tự chế riêng. Không gì trong Grafana, Honeycomb, Jaeger, hay CLI cục bộ đọc được chúng. Bất kỳ công cụ nào trong chồng công nghệ của nhóm đều bị lãng phí vì các span không theo chuẩn.

Chế độ thất bại thứ ba là chỉ số không được tổng hợp. Bạn thấy được một lời gọi công cụ chậm trong dấu vết, nhưng bạn không thể trả lời "độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* p95 của các lời gọi read_file trong giờ qua là bao nhiêu?" vì chỉ có dấu vết chứ không có chỉ số.

Các quy ước ngữ nghĩa GenAI của OpenTelemetry tồn tại chính vì lý do này. Chúng định nghĩa một tập nhỏ các thuộc tính chuẩn mà các bộ phát span trong các khung LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* chia sẻ. Nếu bộ khung của bạn ghi các thuộc tính đó, mọi backend tương thích OTel đều đọc được.

## Khái niệm

```mermaid
flowchart TD
  Call[tool call / model call / gate decision] --> Span["SpanBuilder.span()<br/>context manager"]
  Span --> GenAI[GenAISpan<br/>trace_id / span_id / name<br/>attributes:<br/>gen_ai.system<br/>gen_ai.request.*<br/>gen_ai.usage.*<br/>start, end, status]
  GenAI --> Writer[JSONLWriter]
  GenAI --> Metrics[MetricsRegistry]
  Writer --> Traces[traces.jsonl]
  Metrics --> Prom[/metrics text/]
```

Mọi thao tác trong bộ khung tạo ra một span. Một span có một trace id (toàn bộ lần gọi tác nhân), một span id (thao tác này), một tên (ví dụ `gen_ai.chat`, `gen_ai.tool.execution`), các thuộc tính theo quy ước GenAI, thời điểm bắt đầu và kết thúc, và một trạng thái.

Các quy ước GenAI chuẩn hóa các khóa thuộc tính này: `gen_ai.system` (nhà cung cấp nào, ví dụ `anthropic`, `openai`), `gen_ai.request.model` (mã mô hình), `gen_ai.request.max_tokens`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `gen_ai.response.model`, `gen_ai.response.id`, `gen_ai.operation.name`, cộng thêm các khóa riêng cho công cụ là `gen_ai.tool.name` và `gen_ai.tool.call.id`.

Bộ xuất ghi JSONL. Mỗi dòng một đối tượng JSON. Đây là định dạng đơn giản nhất mà công cụ hạ nguồn có thể truyền phát, grep, và nhập. Một bộ xuất OTel thật sẽ nói OTLP gRPC; bộ xuất JSONL của bài học là tương đương ngoại tuyến và thoát mã 0 trên mọi máy trạm.

Các chỉ số nằm cạnh dấu vết. Một bộ đếm tăng mỗi lần gọi công cụ: `tools_called_total{tool="read_file"}`. Một biểu đồ tần suất ghi lại độ trễ quan sát được: `tool_latency_ms{tool="read_file"}`. Cả hai tuần tự hóa vào định dạng phơi bày văn bản Prometheus, vốn là chuẩn trên thực tế cho các chỉ số theo mô hình kéo (pull-based).

![Sơ đồ minh họa](assets/trace-spans.png)

## Kiến trúc

```mermaid
flowchart LR
  Harness[AgentHarness<br/>lessons 25-27] --> Span[SpanBuilder<br/>context mgr / attrs / status]
  Span --> Exporter[JSONLExporter<br/>traces.jsonl]
  Span --> Metrics[MetricsRegistry<br/>counters / histograms]
  Metrics --> Prom[Prometheus text<br/>exposition]
```

Bộ dựng span là một lớp nhỏ với phương thức `span(name, attrs)` trả về một trình quản lý ngữ cảnh. Trình quản lý ngữ cảnh ghi thời điểm bắt đầu khi vào, ghi thời điểm kết thúc khi ra, đính kèm một ngoại lệ nếu có ngoại lệ được ném ra, và đẩy span đã hoàn tất tới bộ xuất.

Sổ đăng ký chỉ số là hai dict. Các bộ đếm có dạng `{(name, frozen_labels): int}`. Các biểu đồ tần suất giữ các mẫu thô trong một danh sách và tuần tự hóa thành các nhóm (bucket) biểu đồ tần suất Prometheus lúc phơi bày.

## Những gì bạn sẽ xây dựng

`main.py` gồm:

1. Dataclass `GenAISpan`: trace_id, span_id, parent_span_id, name, attributes, start_unix_nano, end_unix_nano, status, status_message, events.
2. Lớp `SpanBuilder` với trình quản lý ngữ cảnh `span(name, attrs, parent=None)`.
3. Lớp `JSONLExporter` với `export(span)` nối thêm một dòng.
4. Các lớp `Counter` và `Histogram` cộng với `MetricsRegistry`.
5. `prometheus_exposition(registry)` tạo ra đầu ra định dạng văn bản.
6. Decorator `wrap_tool_call(name)` phát ra một span và cập nhật chỉ số.
7. Demo: tổng hợp một lần gọi tác nhân hoàn chỉnh (span gen_ai.chat bọc quanh các span công cụ), ghi traces.jsonl, in phần phơi bày Prometheus, thoát mã 0.

Trace id là một giá trị 16 byte (32 ký tự hex) và span id là một giá trị 8 byte (16 ký tự hex), cả hai được cắt từ hex `uuid4` ngẫu nhiên. Điều đó khớp với kích thước W3C Trace Context mà OTel dùng. Bộ xuất không bao giờ ném lỗi; lỗi IO được nêu ra nhưng bộ khung tiếp tục chạy.

Biểu đồ tần suất có một tập bucket cố định cho độ trễ tính bằng mili giây: 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, +Inf. Đây là một phiên bản rút gọn của các biên mặc định trong OTel SDK, vốn còn gồm 0, 75, 750, và 7500. Các mẫu được lưu dưới dạng một danh sách; phơi bày tính số đếm theo từng bucket khi cần.

## Vì sao tự viết tay thay vì opentelemetry-sdk

OTel Python SDK là một phụ thuộc thật. Nó cũng là vài nghìn dòng mã, một luồng xuất nền cho bộ xuất OTLP, và một chi phí lúc chạy lấn át ngân sách của một bài học. Bản tự viết tay dạy định dạng truyền trên đường dây. Trong sản xuất, bạn nối cùng các thuộc tính đó vào SDK thật và có được bộ xuất OTLP, gom lô, và phát hiện tài nguyên miễn phí.

Các quy ước GenAI vẫn được đánh dấu là Development trong đặc tả, và chúng đã đổi tên thuộc tính trước đây: `gen_ai.usage.prompt_tokens` trở thành `gen_ai.usage.input_tokens`. Hãy ghim phiên bản semantic-conventions mà bạn phát ra và kiểm tra nó khi bạn nâng cấp SDK.

## Cách bài này khớp với phần còn lại của Track A

Bài 25 tạo ra chuỗi cổng. Bài 26 tạo ra hộp cát. Bài 27 tạo ra bộ khung đánh giá. Bài 28 làm cho cả ba quan sát được. Bài 29 bọc mọi bước của bản demo đầu-cuối trong span và in văn bản Prometheus ở cuối.

## Chạy nó

```bash
cd phases/19-capstone-projects/28-observability-otel-traces
python3 code/main.py
python3 -m pytest code/tests/ -v
```

Bản demo phát ra một tệp `traces.jsonl` trong thư mục làm việc của bài học (được dọn dẹp ở cuối), rồi in một mẫu gồm ba span, sau đó in phần phơi bày Prometheus cho các bộ đếm và biểu đồ tần suất. Các bài kiểm thử xác minh rằng các span tuần tự hóa khứ hồi, rằng các thuộc tính GenAI chuẩn tắc có mặt, rằng các bộ đếm tăng đúng, và rằng phần phơi bày biểu đồ tần suất chứa số đếm bucket mong đợi.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/eval-harness-fixture-tasks) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/end-to-end-coding-task-demo)
