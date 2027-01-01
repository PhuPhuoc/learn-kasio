---
schema: 1
id: end-to-end-coding-task-demo
legacyId: phase-19-capstone-projects/29-end-to-end-coding-task-demo
title: Tác nhân lập trình đầu-cuối trên bộ khung
order: 27
numLabel: "29"
durationMin: 90
type: Xây dựng
language: Python (thư viện chuẩn)
prereq: Phase 19 · 25 (cổng kiểm chứng), Phase 19 · 26 (hộp cát ), Phase 19 · 27
  (bộ khung đánh giá), Phase 19 · 28 (lớp quan sát), Phase 14 · 38 (cổng kiểm
  chứng), Phase 14 · 41 (bàn làm việc cho kho mã thật), Phase 14 · 42 (bài tổng
  kết bàn làm việc tác nhân )
summary: "Phần thưởng của Track A. Bài học này khâu chuỗi cổng, hộp cát, bộ
  khung đánh giá, và các span OTel thành một tác nhân lập trình hoạt động được,
  sửa một lỗi thật (nhỏ, ở quy mô fixture) trong một dự án Python nhiều tệp. Tác
  nhân là một chính sách tất định, không phải LLM; việc thay thế này làm cho bài
  học có thể tái lập và cho thấy bộ khung mới là phần thú vị suốt từ đầu. Hợp
  đồng thì y hệt: một mô hình thật cắm vào đúng chỗ nối của chính sách."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/29-end-to-end-coding-task-demo/docs/en.md
---

## Mục tiêu học tập

- Ghép chuỗi cổng, hộp cát, bộ khung đánh giá, và bộ dựng span thành một vòng lặp tác nhân duy nhất.
- Triển khai một chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* tất định dùng read_file, run_tests, và write_file để sửa một lỗi fixture.
- Thực thi một ngân sách số bước toàn cục cộng với một ngân sách token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* quan sát xuyên suốt một lần chạy đầu-cuối.
- Phát ra các dấu vết OTel GenAI hoàn chỉnh và chỉ số Prometheus cho toàn bộ lần chạy.
- Xác minh rằng tác nhân giải quyết fixture trong ít hơn 12 bước với không lần nào bị cổng chặn trên các công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* hợp lệ.

## Vấn đề

Hầu hết các bản demo tác nhân hoạt động tách biệt: một hộp cát riêng, một bộ khung đánh giá riêng, một bộ phát span riêng. Chúng trông ổn. Ghép chúng lại thì các chỗ nối lộ ra.

Chuỗi cổng nói ALLOW nhưng hộp cát từ chối vì một lý do mà chuỗi không lường trước. Bộ khung đánh giá ghi một lần đạt nhưng các span OTel nói rằng cổng đã từ chối một công cụ mà tác nhân cho là nó đã dùng. Bộ đếm Prometheus được tăng hai lần khi lẽ ra phải tăng một lần. Ngân sách quan sát bị vượt nhưng tác nhân vẫn tiếp tục vì ngân sách được theo dõi trong chuỗi còn hộp cát không biết.

Bài học này là bài kiểm tra tích hợp cho toàn bộ track. Tác nhân phải làm sáu việc theo thứ tự: đọc dự án, chạy các bài kiểm thử, xác định lỗi từ thông báo kiểm thử thất bại, viết bản sửa, chạy lại các bài kiểm thử, và dừng. Mọi thao tác đều đi qua chuỗi cổng. Mọi lần thực thi công cụ đều đi qua hộp cát. Mọi bước đều được bọc trong một span. Bộ khung đánh giá chấm điểm toàn bộ ở cuối.

## Khái niệm

```mermaid
flowchart TD
  Repo[Repo fixture<br/>src/fizz.py buggy<br/>tests/test_fizz.py] --> Harness
  Policy[Policy<br/>deterministic stand-in<br/>for the model] -->|tool call| Harness
  Harness[Harness<br/>gate chain / sandbox<br/>span builder / observation ledger] -->|observation| Policy
  Harness --> Out[EvalReport + JSONL<br/>+ Prometheus exposition]
```

Chính sách của tác nhân là một máy trạng thái. Năm trạng thái.

`SURVEY`: tác nhân đọc danh sách dự án. Trạng thái tiếp theo là RUN_TESTS.

`RUN_TESTS`: tác nhân chạy lệnh kiểm thử. Nếu các bài kiểm thử đạt, máy trạng thái dừng lại với thành công. Ngược lại trạng thái tiếp theo là INSPECT.

`INSPECT`: tác nhân đọc tệp nguồn đang thất bại. Trạng thái tiếp theo là FIX.

`FIX`: tác nhân ghi tệp đã sửa. Trạng thái tiếp theo là VERIFY.

`VERIFY`: tác nhân chạy lệnh kiểm thử lần nữa. Nếu các bài kiểm thử đạt, dừng với thành công. Ngược lại dừng với thất bại.

Mỗi trạng thái tương ứng với một lời gọi công cụ. Mỗi lời gọi công cụ đi qua chuỗi cổng. Nếu một lời gọi công cụ bị từ chối, tác nhân báo cáo sự từ chối trong dấu vết và dừng.

Lỗi fixture là một lỗi lệch một đơn vị trong `fizz.py`. Chính sách tất định phát hiện lỗi từ thông báo thất bại của bài kiểm thử qua một biểu thức chính quy và phát ra tệp đã sửa. Thay chính sách bằng một LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* không làm thay đổi hợp đồng của bộ khung.

![Sơ đồ minh họa](assets/cg-harness-weave.png)

## Kiến trúc

```mermaid
flowchart TD
  Policy -->|step| Dispatcher[StepDispatcher]
  Dispatcher --> Gate[GateChain.evaluate]
  Gate -->|ALLOW| Sandbox
  Gate -->|DENY| Refuse[refuse note]
  Sandbox --> Obs[Observation<br/>append to ledger]
  Obs --> Span
  Refuse --> SpanErr[Span ERROR]
  Span --> Back[back to Policy]
  SpanErr --> Back
  Back --> Policy
```

Bài học tự chứa. Mỗi gốc nguyên thủy từ bài học trước được triển khai lại ở quy mô tối thiểu trong `main.py` (cổng, hộp cát, sổ cái, span) để bài học chạy mà không nhập các bài anh em. Các tên khớp chính xác với bài 25-28 để ánh xạ khái niệm không mơ hồ.

## Những gì bạn sẽ xây dựng

`main.py` gồm:

1. Các gốc nguyên thủy tối thiểu của bộ khung, được sao chép với cùng tên như bài 25-28: `GateChain`, `Sandbox`, `ObservationLedger`, `SpanBuilder`, `MetricsRegistry`.
2. Lớp `CodingAgentPolicy`: máy trạng thái với năm trạng thái.
3. Trợ giúp `Repo`: chuẩn bị một thư mục tạm với fixture lỗi đã gói sẵn.
4. Lớp `AgentRun`: điều khiển chính sách, phân phối qua bộ khung, trả về một `AgentRunReport`.
5. Một fixture gói sẵn (`fixture_repo/`) với src/fizz.py, tests/test_fizz.py, và một cây expected/ cho bộ khung đánh giá.
6. Demo: chạy chính sách đầu-cuối, in dấu vết từng bước, khẳng định đạt, in chỉ số.

Fixture gói sẵn có cùng hình dạng với cấu trúc nhiệm vụ của bài 27: một tệp lỗi và một tệp kiểm thử. Thông báo thất bại của bài kiểm thử chứa đủ thông tin để chính sách tất định xác định bản sửa. Một LLM thật sẽ làm cùng công việc đó, chậm hơn và với khả năng gợi nhớ rộng hơn, nhưng nó sẽ không thay đổi kỳ vọng của bộ khung.

## Vì sao chính sách không phải là LLM

Một LLM thật đòi hỏi một khóa API, một lời gọi mạng, và tính ngẫu nhiên không kiểm chứng được. Bộ khung là phần mà bài học quan tâm. Thay vào đó bằng một chính sách tất định cho phép bài học chạy trên bất kỳ máy tính xách tay của lập trình viên nào mà không có phụ thuộc bên ngoài, và cho phép bộ kiểm thử khẳng định số bước chính xác.

Chính sách của bài học là một tập con chặt chẽ của những gì một tác nhân LLM làm. Chính sách đọc kho mã, thấy bài kiểm thử thất bại, xác định dòng, và phát ra bản sửa. Một LLM đi qua cùng vòng lặp đó với cùng hợp đồng bộ khung; việc ghi chép là y hệt.

## Bản demo khẳng định điều gì

Bản demo đầu-cuối khẳng định năm điều lúc thoát, và bộ kiểm thử khẳng định lại chúng một cách có lập trình.

Chính sách giải quyết fixture trong ít hơn 12 bước.

Ngân sách quan sát không bao giờ bị vượt.

Không lần từ chối nào của cổng xảy ra trên các công cụ hợp lệ. (Tác nhân không bao giờ bịa ra một tên công cụ bị cấm.)

Mỗi bước có một span tương ứng trong traces.jsonl.

Phần phơi bày Prometheus chứa một mục `tools_called_total{tool="read_file"}` và một biểu đồ tần suất `tool_latency_ms`.

## Cách bài này khớp với phần còn lại của Track A

Bài học này là sự tích hợp. Bài 25 viết chuỗi cổng. Bài 26 viết hộp cát. Bài 27 viết bộ khung đánh giá. Bài 28 viết lớp quan sát. Bài 29 chứng minh chúng hoạt động như một hệ thống. Một bộ khung tác nhân thật mở rộng từ đây: thay chính sách tất định bằng một mô hình, thay fixture gói sẵn bằng một nhiệm vụ kho mã thật, thay bộ xuất JSONL bằng OTLP.

## Chạy nó

```bash
cd phases/19-capstone-projects/29-end-to-end-coding-task-demo
python3 code/main.py
python3 -m pytest code/tests/ -v
```

Bản demo in dấu vết từng bước, báo cáo đánh giá cuối cùng, và phần phơi bày Prometheus. Mã thoát là 0. Các bài kiểm thử bao phủ các chuyển trạng thái của chính sách, các lần từ chối của cổng trên các lời gọi công cụ tổng hợp, lần chạy đầu-cuối trên fixture gói sẵn, và các bất biến của ngân sách số bước.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/observability-otel-traces) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/bpe-tokenizer-from-scratch)
