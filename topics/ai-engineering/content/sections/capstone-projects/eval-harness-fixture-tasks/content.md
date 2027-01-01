---
schema: 1
id: eval-harness-fixture-tasks
legacyId: phase-19-capstone-projects/27-eval-harness-fixture-tasks
title: Bộ khung đánh giá với các nhiệm vụ fixture
order: 25
numLabel: "27"
durationMin: 90
type: Xây dựng
language: Python (thư viện chuẩn)
prereq: Phase 19 · 25 (cổng kiểm chứng), Phase 19 · 26 (bộ chạy hộp cát ), Phase
  14 · 30 (phát triển tác nhân dựa trên đánh giá), Phase 14 · 19 (bộ đánh giá
  chuẩn SWE-bench và GAIA)
summary: Một tác nhân lập trình chỉ tốt bằng bộ nhiệm vụ mà bạn đo nó theo. Bài
  học này xây dựng một bộ khung đánh giá nhận một thư mục các nhiệm vụ fixture,
  chạy từng nhiệm vụ qua một tác nhân ứng viên, chấm đạt hoặc trượt qua một bộ
  kiểm chứng tất định, và tổng hợp kết quả thành pass@1, pass@k, độ trễ trung
  bình, và chi phí trung bình. Bộ khung là nguồn sự thật cho phép bạn phân biệt
  một hồi quy với một lần tái cấu trúc.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/27-eval-harness-fixture-tasks/docs/en.md
---

## Mục tiêu học tập

- Định nghĩa một nhiệm vụ fixture là bộ ba gồm mục tiêu, thiết lập, và bộ kiểm chứng.
- Chấm nhiều lần chạy mẫu cho mỗi nhiệm vụ và tính pass@1 và pass@k.
- Tổng hợp độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* và chi phí thành các chỉ số trung bình và phân vị thứ 95.
- Nối các bộ kiểm chứng tất định (so sánh diff tệp, mã thoát, khớp biểu thức chính quy) vào các hàm tái sử dụng được.
- Phát ra một báo cáo JSON có cấu trúc mà một kịch bản theo dõi hồi quy có thể tiếp nhận.

## Vấn đề

Ba chế độ thất bại đeo bám các bộ đánh giá chuẩn (benchmark) của tác nhân được dựng mà không có bộ khung đánh giá.

Thứ nhất là đạt không được kiểm chứng. Tác nhân nói nó đã sửa lỗi, con người liếc qua diff, bộ kiểm thử được đánh dấu xanh, và ba tuần sau bài kiểm tra hồi quy lộ ra đúng lỗi đó. Tác nhân đã lý luận nghe xuôi tai mà không thực sự sửa được gì.

Thứ hai là hồi quy không được phát hiện. Một thay đổi trong mẫu prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* làm tác nhân tốt hơn 4% ở nhiệm vụ ồn ào và tệ hơn 14% ở nhiệm vụ yên lặng. Không có tập chuẩn (goldset) và điểm theo từng nhiệm vụ, hồi quy lọt vào nhánh main và chỉ lộ ra khi khách hàng phàn nàn.

Thứ ba là trôi theo từng nhiệm vụ. Việc đánh giá được chạy vào thứ Hai với 100 nhiệm vụ và vào thứ Sáu với 95 trong số đó, bởi ai đó đã đổi tên năm fixture. Tỷ lệ đạt trông như cải thiện 5%. Thực tế không phải.

Bộ khung là chương trình biến những thất bại này thành sự thật. Nó chạy mọi fixture, mỗi lần, theo một thứ tự có thể tái lập, dựa trên một bộ kiểm chứng trả về đúng hoặc sai qua một phép kiểm tra tất định.

## Khái niệm

```mermaid
flowchart LR
  F1[fixtures/task_001/<br/>task.json + expected/] --> Harness
  F2[fixtures/task_002/<br/>...] --> Harness
  Harness[Harness<br/>for each task:<br/>setup / run agent k samples /<br/>verify each sample /<br/>record latency, cost]
  Harness --> Report[EvalReport<br/>pass@1 / pass@k<br/>mean ms / p95 ms<br/>mean cost]
```

Một `FixtureTask` là một tệp JSON nhỏ cộng với một thư mục `expected/` tùy chọn. Tệp JSON khai báo một `id`, một `goal` (prompt đưa cho tác nhân), một khối `setup` (các tệp cần thả vào thư mục tạm), và một khối `verifier`. Khối verifier nêu tên một hàm trong sổ đăng ký bộ kiểm chứng của bộ khung và cung cấp các đối số của nó.

Ba dạng bộ kiểm chứng bao phủ phần lớn các nhiệm vụ hữu ích.

Dạng thứ nhất là `file_equals`. Sau khi tác nhân chạy, so sánh một tệp được nêu tên với nội dung mong đợi. Điều này bắt các nhiệm vụ kiểu "sửa lỗi này theo đúng cách này".

Dạng thứ hai là `regex_match`. Nội dung tệp được nêu tên được khớp với một biểu thức chính quy. Điều này bắt các nhiệm vụ kiểu "hàm phải tồn tại và trả về X" nơi có nhiều lời giải khả thi.

Dạng thứ ba là `shell_exit_zero`. Bộ khung chạy một lệnh shell (qua hộp cát của bài 26) và chỉ chấm đạt nhiệm vụ nếu lệnh thoát mã 0. Điều này bắt các nhiệm vụ kiểu "các bài kiểm thử phải đạt".

Bộ khung chạy mỗi nhiệm vụ `k` lần. Pass@k là `1 - (1 - p)^k` với p là tỷ lệ đạt thực nghiệm; bộ khung cũng báo cáo số đếm thô để bạn có thể nhận ra phương sai. Độ trễ là thời gian đồng hồ thực cho mỗi mẫu. Chi phí là bất cứ thứ gì tác nhân tự báo cáo (số token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, USD, hoặc cả hai); bộ khung cộng nó qua các mẫu và trình bày các con số theo từng nhiệm vụ và tổng hợp.

![Sơ đồ minh họa](assets/pass-at-k.png)

## Kiến trúc

```mermaid
flowchart TD
  Harness[EvalHarness] -->|load| Task[FixtureTask<br/>goal / setup / verifier]
  Harness --> Loop[for each task:<br/>prepare scratch dir from setup<br/>for sample in range k:<br/>run candidate task, scratch_dir -> SampleResult<br/>verify sample, task -> bool<br/>record per-task aggregate]
  Loop --> TaskReport[TaskReport<br/>task_id / k / passes / pass_rate<br/>mean_latency / mean_cost]
  TaskReport -->|aggregate| EvalReport[EvalReport<br/>total tasks / pass@1 / pass@k / p95 latency]
```

Ứng viên là một callable: `Callable[[FixtureTask, str], SampleResult]`. Bộ khung tạo thư mục tạm qua `tempfile.mkdtemp()` và truyền đường dẫn của nó dưới dạng một chuỗi thuần. Bộ khung không quan tâm ứng viên hoạt động thế nào. Ứng viên có thể là một bộ áp dụng bản vá tất định (hữu ích cho tự kiểm thử bộ khung), một tác nhân LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* thật, một bộ fuzzer. Hợp đồng là SampleResult.

## Những gì bạn sẽ xây dựng

`main.py` gồm:

1. Dataclass `FixtureTask`.
2. Dataclass `SampleResult`: success_self_reported, latency_ms, cost_units, edits.
3. Các dataclass `TaskReport`, `EvalReport` với `to_dict()`.
4. `VerifierRegistry` ánh xạ tên bộ kiểm chứng sang hàm. Bộ kiểm chứng dựng sẵn: file_equals, regex_match, shell_exit_zero.
5. Lớp `EvalHarness`. Chạy một thư mục nhiệm vụ đối với một ứng viên. Trả về EvalReport.
6. Năm nhiệm vụ fixture gói sẵn trong `tasks/`:
   - lệch một đơn vị trong `fizzbuzz`
   - thiếu lệnh return trong `factorial`
   - lỗi chính tả trong thông báo lỗi
   - thân hàm rỗng
   - lệch một đơn vị trong duyệt danh sách liên kết
7. Một ứng viên tham chiếu tất định (`apply_known_fixes`) mà bộ khung dùng để minh họa pass@1 sạch là 1.0.
8. Bản demo in EvalReport dạng JSON và thoát mã 0.

Các nhiệm vụ fixture được gói dạng tệp JSON trong `tasks/` cộng với các tệp nguồn đi kèm trong `tasks/<id>/buggy/` và `tasks/<id>/expected/`. Bộ khung sao chép thư mục buggy vào một thư mục tạm, giao nó cho ứng viên, và kiểm chứng đối chiếu với expected.

## Vì sao dùng pass@k chứ không chỉ pass@1

Các tác nhân LLM thật mang tính ngẫu nhiên. Pass@1 là 0.6 trông như thất bại. Pass@5 là 0.95 nói rằng tác nhân cho ra đáp án đúng phần lớn thời gian nhưng chọn sai ở các mẫu đầu. Cách khắc phục là lấy mẫu và xếp hạng, không phải lúc nào cũng huấn luyện thêm. Pass@k làm điều đó trở nên thấy được.

Pass@k được báo cáo cạnh pass@1 vì pass@k che giấu một thất bại thật: nếu mô hình cho ra đáp án đúng một lần trong hai mươi lần thử, bạn không có một tác nhân hữu ích. Bộ khung trình bày cả hai.

## Cách bài này khớp với phần còn lại của Track A

Bài 25 tạo ra chuỗi cổng. Bài 26 tạo ra hộp cát. Bộ khung dùng hộp cát cho bất kỳ bộ kiểm chứng `shell_exit_zero` nào. Bài 28 bọc mỗi lần chạy bộ khung trong một dấu vết OTel. Bài 29 chạy bản demo đầu-cuối đối với một trong các fixture gói sẵn và khẳng định pass@1 = 1.0 cho ứng viên tham chiếu.

## Chạy nó

```bash
cd phases/19-capstone-projects/27-eval-harness-fixture-tasks
python3 code/main.py
python3 -m pytest code/tests/ -v
```

Bản demo in EvalReport dạng JSON, bao gồm pass@1, pass@5, độ trễ trung bình, và phân tích theo từng nhiệm vụ. Mã thoát là 0. Các bài kiểm thử bao phủ các hàm kiểm chứng, phép toán pass@k, nạp fixture, và bộ khung đầu-cuối đối với ứng viên tham chiếu đi kèm.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/sandbox-runner-denylist) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/observability-otel-traces)
