---
schema: 1
id: end-to-end-eval-runner
legacyId: phase-19-capstone-projects/75-end-to-end-eval-runner
title: Trình chạy đánh giá đầu-cuối
order: 73
numLabel: "75"
durationMin: 90
type: Xây dựng
language: Python
prereq: Nền tảng Phase 19 Track B, các bài 70 đến 74
summary: Năm bài học về phần nối ghép, và một bài để gắn chúng lại. Trình chạy
  đọc đặc tả tác vụ từ bài 70, gọi một mô hình qua adapter, chấm điểm bằng bài
  71 và 72, đính kèm báo cáo hiệu chuẩn từ bài 73, và xuất bảng xếp hạng từ bài
  74. Bản demo tự kết thúc.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/75-end-to-end-eval-runner/docs/en.md
---

## Mục tiêu học tập

- Định nghĩa giao diện `ModelAdapter` mà bất kỳ mô hình nào (mock, cục bộ, API) đều có thể đáp ứng với bề mặt phương thức nhỏ gọn.
- Chạy đánh giá trên tệp JSONL fixture với các tác vụ được thực thi song song qua một nhóm worker.
- Kết hợp lớp metric (exact_match, F1, BLEU-4, ROUGE-L, code_exec) với lớp hiệu chuẩn trong một lượt duy nhất.
- Xuất bản ghi `EvalRun` theo từng mô hình và đưa thẳng vào bộ tổng hợp bảng xếp hạng.
- Xuất cả báo cáo JSON lẫn bảng markdown; tự kết thúc với mã thoát 0 khi chạy sạch, mã khác 0 khi kiểm tra hợp lệ hoặc thực thi thất bại.

![Sơ đồ minh họa](assets/eval-grid.png)

## Đường ống

```mermaid
flowchart TD
    A[tasks.jsonl from lesson 70] --> B[validate]
    B --> C[render prompts]
    C --> D[model adapter generate]
    D --> E[post_process]
    E --> F{metric_name}
    F -->|exact_match/f1/bleu_4/rouge_l/accuracy| G[score from lesson 71]
    F -->|code_exec| H[run_candidate from lesson 72]
    G --> R[EvalRun record]
    H --> R
    D --> S[confidence and per-token nll]
    S --> T[CalibrationReport from lesson 73]
    R --> U[aggregate from lesson 74]
    T --> V[per-model calibration block]
    U --> W[leaderboard JSON + markdown]
    V --> W
```

Trình chạy là điểm tích hợp. Mỗi bài từ 70 đến 74 sở hữu một module mà trình chạy kết hợp lại. Trình chạy không lặp lại bất kỳ logic nào từ các module đó: nó import chúng.

## Giao diện adapter

Adapter là ranh giới giữa trình chạy và bất kỳ mô hình nào. Giao diện được cố ý thiết kế nhỏ gọn.

```python
class ModelAdapter:
    model_id: str

    def generate(self, prompt: str, task: TaskSpec) -> Generation: ...
```

`Generation` là một dataclass gồm:

- `text`: đầu ra dạng văn bản tự do của mô hình
- `confidence`: một số thực trong `[0, 1]` biểu diễn xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* do mô hình tự báo cáo cho câu trả lời
- `token_nll`: tổng tùy chọn của negative log-likelihood trên các token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* được sinh
- `token_count`: số lượng token được sinh, tùy chọn

Các adapter mock trong trình chạy có ba loại: `RuleBasedAdapter` (tất định, gần như hoàn hảo), `NoisyAdapter` (tự tin thái quá, thường sai), và `BiasedAdapter` (giỏi một hạng mục, tệ ở hạng mục khác). Bản demo chạy cả ba trên fixture của bài 70.

## Thực thi song song

Trình chạy dùng `concurrent.futures.ThreadPoolExecutor` để chạy các tác vụ song song theo từng mô hình. Số worker mặc định là giá trị nhỏ hơn giữa tám và số tác vụ. Luồng là đủ vì nút nghẽn của các lời gọi mô hình thật là I/O mạng. Đường code_exec tự khởi tạo tiến trình con riêng bên trong tác vụ và executor chỉ lên lịch việc chờ.

Để kiểm thử tất định, trình chạy cung cấp `run_eval(adapters, tasks, parallel=False)` để các bài kiểm thử có thể cố định thứ tự thực thi.

## Vòng lặp chấm điểm một lượt

Với mỗi tác vụ:

1. Kết xuất prompt (tiền tố few-shot cộng với phần thân prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*).
2. Gọi adapter và đo thời gian gọi.
3. Hậu xử lý đầu ra sinh theo quy tắc của tác vụ.
4. Điều phối tới lớp metric.
5. Tạo bản ghi `EvalRun` với điểm số và siêu dữ liệu metric.
6. Thêm cặp `(confidence, correct)` vào bộ đệm hiệu chuẩn.

Tín hiệu `correct` là `score >= 1.0` cho các metric kiểu exact_match (`exact_match`, `accuracy`, `code_exec`) và `score >= 0.5` cho các metric có thang điểm. Ngưỡng nằm trong `_correct_from_score` và trình chạy không cung cấp cách ghi đè công khai.

## Tổng hợp

Sau khi mọi tác vụ đều có kết quả, trình chạy gọi `aggregate` và `pairwise_diffs` từ bài 74 và `CalibrationReport.from_predictions` từ bài 73. Đầu ra là một phong bì JSON duy nhất:

```json
{
  "leaderboard": [...],
  "pairwise": [...],
  "calibration": {
    "model_id_a": {"ece": 0.04, "brier": 0.10, "populated_bins": 8, ...},
    ...
  },
  "summary": {
    "tasks": 10,
    "models": 3,
    "wall_seconds": 1.2
  }
}
```

Trình chạy cũng ghi một bảng markdown ra stdout để người dùng có thể dán kết quả vào phần review PR.

## Bản demo tự kết thúc

Bản demo chạy ba adapter mock trên mười tác vụ fixture từ bài 70. Thời gian chạy thực tế nên dưới mười giây. Mã thoát là 0 khi chạy sạch.

Tiêu chí chạy sạch là:

- Mọi tác vụ được kiểm tra hợp lệ theo bài 70.
- Mọi tác vụ được chấm điểm theo bài 71 và 72.
- Báo cáo hiệu chuẩn được tổng hợp theo bài 73 không lỗi.
- Bảng xếp hạng xếp adapter dựa trên quy tắc cao hơn hẳn adapter ngẫu nhiên.

Nếu bất kỳ tiêu chí nào không đạt, trình chạy thoát với mã khác 0 kèm một lỗi có cấu trúc trong phong bì JSON.

## Những gì bài này không làm

Nó không gọi mô hình thật. Nó không cài đặt luồng API key hay xử lý giới hạn tốc độ. Nó không cài đặt streaming hay sinh từng phần; adapter trả về một lần sinh cho mỗi lời gọi. Nó không thử lại hay lưu cache. Những mối quan tâm đó nằm ở lớp adapter; trình chạy không phụ thuộc metric và không phụ thuộc nhà cung cấp.

## Cách đọc mã

`main.py` là phần tích hợp. Nó import từ năm module bài học kia thông qua một helper nhỏ `_load_sibling` để giải đường dẫn tương đối. Các dataclass `Generation`, `EvalReport`, và `ModelAdapter` được định nghĩa cục bộ. Các adapter mock nằm ở cuối tệp.

Đọc `main.py` từ đầu đến cuối. Lướt qua các import, rồi xem `run_eval`, rồi `_score_one`, rồi các adapter. Bản demo ở cuối là điểm vào.

Các bài kiểm thử trong `code/tests/test_runner.py` cố định giao diện adapter, vòng lặp một lượt, sự tương đương giữa song song và tuần tự, bộ đệm hiệu chuẩn, và hình dạng phong bì JSON.

## Đi xa hơn

Trình chạy này là mức tối thiểu. Một hệ thống đánh giá cho sản phẩm sẽ bổ sung: cache kết quả được khóa theo `(task_id, model_id, model_version)`, sổ chi phí theo dõi tiền và token mỗi lần chạy, lớp thử lại có backoff khi gặp giới hạn tốc độ, chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* lấy mẫu cho các tác vụ pass-at-k, và định dạng đầu ra dạng streaming cho các bộ kiểm thử dài. Mỗi thứ đó là một mối quan tâm đơn lẻ bọc quanh trình chạy mà không thay đổi lớp metric hay lớp tổng hợp. Sự tách bạch đó chính là điểm của hợp đồng.

Thêm adapter cho một nhà cung cấp thật sau khi bạn đã chạy được các bản mock. Chọn một nhà cung cấp có gói miễn phí, viết ba mươi dòng keo nối, rồi xem bảng xếp hạng sáng lên. Sau đó thêm nhà cung cấp thứ hai và để khung điều khiển làm phần việc còn lại.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/leaderboard-aggregation) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/collective-ops-from-scratch)
