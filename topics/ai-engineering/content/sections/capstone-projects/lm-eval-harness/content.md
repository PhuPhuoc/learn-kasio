---
schema: 1
id: lm-eval-harness
legacyId: phase-19-capstone-projects/49-lm-eval-harness
title: Khung đánh giá mô hình ngôn ngữ (harness)
order: 47
numLabel: "49"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 bài 42 đến 45
summary: Một mô hình làm tốt trên một nhiệm vụ mà bạn không thể định nghĩa là
  một mô hình làm tốt một cách tình cờ. Khung đánh giá (harness) là định nghĩa
  nhiệm vụ, thước đo, bộ chạy, và bảng xếp hạng, gói trong một hình dáng ngắn
  gọn, có thể thay thế được.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/49-lm-eval-harness/docs/en.md
---

## Mục tiêu học tập

- Định nghĩa một nhiệm vụ dưới dạng tệp JSONL với `prompt`, `targets`, `metric`, và `extras` tùy chọn cho từng ví dụ.
- Cài đặt năm thước đo: khớp tuyệt đối (exact match), rouge-l F1, kiểm tra thực thi được, trắc nghiệm nhiều lựa chọn, và kiểm tra chứa chuỗi con.
- Xây dựng bộ chạy chia ví dụ thành batch *(chú thích: nhóm mẫu xử lý cùng lúc)* theo nhiệm vụ và điều phối tới một adapter mô hình có thể thay thế.
- Xuất JSON bảng xếp hạng với điểm từng nhiệm vụ, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, và điểm trung bình tổng thể có thể tái tạo.

## Vấn đề

Một mô hình ngôn ngữ mới xuất hiện mỗi tuần. Lời quảng cáo nói rằng nó làm tốt. Câu hỏi trung thực là: tốt ở việc gì? Câu trả lời trung thực là bảng xếp hạng do chính bạn viết, bởi bảng xếp hạng của nhà cung cấp là bảng họ đã tinh chỉnh theo.

Không có harness trong repo, bạn so sánh hai mô hình bằng cảm giác. Có harness, bạn so sánh chúng bằng điểm trên một tập nhiệm vụ cố định với một thước đo cố định, trên một đầu ra JSON mà bạn có thể diff. Harness là hợp đồng giữa lần chạy hôm qua và lần chạy hôm nay. Không có nó, các hồi quy sẽ lọt ra bản phát hành.

Cái bẫy là overfit harness cho một mô hình duy nhất. Cách khắc phục là giữ mọi lựa chọn riêng cho mô hình ra khỏi harness: harness đủ nhỏ để đọc trong mười lăm phút, các nhiệm vụ đủ nhỏ để đưa vào repo, các thước đo được viết từ đầu để đồng nghiệp có thể kiểm toán, và adapter là nơi duy nhất chứa mã riêng cho mô hình. Đổi adapter, bảng xếp hạng thay đổi; đổi nhiệm vụ, bảng xếp hạng thay đổi. Không thứ gì khác nên thay đổi.

## Khái niệm

```mermaid
flowchart TD
  tasks[task JSONLs: prompt, targets, metric, extras] --> loader[load_all_tasks]
  loader --> runner[run_leaderboard]
  runner --> adapter[ModelAdapter.generate batch]
  adapter --> metrics[METRIC_FNS dispatch by name]
  metrics --> scores[per example score]
  scores --> board[Leaderboard: per task + overall]
  board --> out[leaderboard.json]
```

### Đặc tả nhiệm vụ

Mỗi ví dụ là một dòng JSONL:

```json
{"id": "arith-00", "prompt": "compute: 2 + 2", "targets": ["4"], "metric": "exact_match"}
```

Với các thước đo cần hàm hỗ trợ chấm điểm, `extras` mang dữ liệu phụ:

```json
{
  "id": "code-00",
  "prompt": "python: write a function f that doubles its input",
  "targets": ["ok"],
  "metric": "code_exec",
  "extras": {"io_pairs": [[1, 2], [3, 6]]}
}
```

Một nhiệm vụ là một tệp `.jsonl` dưới `outputs/tasks/`. Tên tệp là tên nhiệm vụ. Tất cả ví dụ trong một tệp dùng chung một thước đo.

### Năm nhiệm vụ mẫu

| Nhiệm vụ | Thước đo | Nó kiểm tra gì |
|----------|----------|----------------|
| arithmetic | exact_match | Tính đúng đắn ở mức token trên một đáp án tất định |
| summary | rouge_l | F1 của chuỗi con chung dài nhất so với một tóm tắt tham chiếu một dòng |
| code-exec | code_exec | Kiểm tra thực thi: hàm dự đoán phải thỏa mãn một danh sách cặp vào-ra |
| multiple-choice | multiple_choice | Chữ cái đầu của dự đoán phải khớp một chữ cái được phép |
| generation | substring_contains | Văn bản tự do phải chứa ít nhất một chuỗi con mục tiêu |

### Hợp đồng của thước đo

Mọi thước đo là một hàm từ `(prediction, targets, extras) -> float in [0.0, 1.0]`. Harness lấy trung bình điểm từng ví dụ để có điểm nhiệm vụ, rồi lấy trung bình điểm nhiệm vụ để có điểm tổng thể. Các hàm thước đo rất nhỏ:

- `exact_match`: chữ thường, gộp khoảng trắng, so sánh bằng.
- `substring_contains`: cùng chuẩn hóa, kiểm tra chuỗi con.
- `multiple_choice`: ký tự đầu viết hoa.
- `rouge_l`: độ dài LCS chia cho độ dài dự đoán và tham chiếu, F1 của precision và recall.
- `code_exec`: thực thi dự đoán trong một namespace hạn chế, gọi `f(x)` trên mọi cặp vào-ra, đếm số lần khớp.

Thước đo code_exec chạy dự đoán trong một namespace builtins đã bị lược bỏ. Test của bài khẳng định rằng `import os` sẽ lỗi vì `os` không có trong namespace; bạn không thể chạm tới hệ thống tệp từ một dự đoán mã.

### Adapter mô hình

```python
class ModelAdapter(Protocol):
    def generate(self, prompts: Sequence[str]) -> List[str]: ...
    @property
    def name(self) -> str: ...
```

Adapter là đường nối. Bài cung cấp `ToyAdapter`, một bộ khớp mẫu tất định trả về đáp án đúng cho mọi prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* trong năm nhiệm vụ mẫu. Một adapter thật gọi mô hình và trả về đầu ra của nó. Harness không quan tâm cái nào.

### Bộ chạy

`run_task` chia `batch_size` prompt mỗi lần và điều phối tới hàm thước đo. `run_leaderboard` duyệt mọi nhiệm vụ và lấy trung bình. `write_leaderboard` xuất JSON kèm một chuỗi schema để những thay đổi định dạng sau này không âm thầm làm hỏng bảng điều khiển.

```mermaid
flowchart LR
  examples[N examples] --> batches[B-sized batches]
  batches --> adapter[adapter.generate]
  adapter --> per[per example score 0..1]
  per --> avg[task score]
  avg --> over[overall = mean of task scores]
```

![Sơ đồ minh họa](assets/eval-harness-matrix.png)

## Xây dựng nó

`code/main.py` là sản phẩm chạy được.

### Bước 1: gieo các nhiệm vụ mẫu

`seed_fixture_tasks(target_dir)` ghi năm tệp `.jsonl`. Lần chạy đầu tiên của `main.py` gieo chúng khi thư mục trống.

### Bước 2: nạp nhiệm vụ

`load_all_tasks(task_dir)` đọc mọi `.jsonl` và trả về một dict từ tên nhiệm vụ tới danh sách bản ghi `Example`. Các dòng chú thích bắt đầu bằng `#` và dòng trống được bỏ qua để người đóng góp có thể ghi chú trong tệp.

### Bước 3: cài đặt các thước đo

Mỗi thước đo là một hàm nhỏ kèm một unit test. Bộ test của bài gồm 13 trường hợp bao quát chuẩn hóa, chồng lấn một phần, thực thi mã, và từ chối mã không an toàn.

### Bước 4: viết bộ chạy

`run_task` duyệt các batch và tạo một `TaskResult` với điểm, số đúng, tổng số, và độ trễ. `run_leaderboard` duyệt mọi nhiệm vụ và tạo một `Leaderboard` với điểm trung bình tổng thể.

### Bước 5: xuất JSON

`write_leaderboard` tuần tự hóa bảng. Cờ `--include-per-example` kết xuất các bản ghi từng ví dụ để bạn có thể diff dự đoán với lần chạy trước khi điểm thay đổi.

Chạy nó:

```bash
python3 code/main.py
```

Script gieo các mẫu ở lần chạy đầu, chấm điểm chúng bằng adapter đồ chơi (đáp đúng mọi mẫu), và ghi `outputs/leaderboard.json`. Điểm tổng thể là 1.0 với adapter đồ chơi; test adapter rỗng trong `test_main.py` cho thấy cùng harness đó tạo ra 0.0 khi adapter không thể trả lời.

## Sử dụng nó

Để cắm một mô hình thật vào, viết một adapter. Hình dáng:

```python
class HttpAdapter:
    name = "vendor.v1"

    def __init__(self, endpoint, api_key):
        self.endpoint = endpoint
        self.api_key = api_key

    def generate(self, prompts):
        out = []
        for prompt in prompts:
            response = http_post(self.endpoint, prompt, self.api_key)
            out.append(response["text"])
        return out
```

Thay `ToyAdapter` bằng `HttpAdapter` ở đầu `main()`. Harness, nhiệm vụ, thước đo, và bảng xếp hạng giữ nguyên.

Ba mẫu nên áp dụng khi đưa harness vào một dự án thật:

- **Ghim các tệp nhiệm vụ.** leaderboard.json mang theo nội dung nhiệm vụ được ghim bằng hash hoặc mang các tệp JSONL đi cùng; nếu không, điểm thay đổi khi tệp nhiệm vụ thay đổi và bạn không thể biết cái nào gây ra.
- **Diff dự đoán, không chỉ điểm.** Cờ `--include-per-example` cho bạn thấy mô hình đã nói gì vào ngày điểm tụt.
- **Giới hạn batch size.** Adapter thật có giới hạn tốc độ. Batch size nhỏ giữ harness tương thích giữa các nhà cung cấp.

## Giao đi

`outputs/skill-lm-eval-harness.md` mang theo công thức: đặc tả nhiệm vụ JSONL, năm thước đo, adapter thay thế được, bộ chạy theo batch, JSON bảng xếp hạng kèm chuỗi schema. Các tệp nhiệm vụ trong `outputs/tasks/` là bộ mẫu; hãy sao chép chúng vào một dự án thật làm điểm xuất phát.

## Bài tập

1. Thêm nhiệm vụ thứ sáu với một thước đo tùy chỉnh bạn viết từ đầu (chồng lấn kiểu BLEU, chấm điểm tham chiếu kiểu BLEURT, bất cứ thứ gì có hợp đồng rõ ràng).
2. Mở rộng `code_exec` để bắt stdout và chấp nhận một danh sách stdout mong đợi làm targets.
3. Thêm lệnh diff bảng xếp hạng: cho hai tệp `leaderboard.json`, in ra nhiệm vụ nào đã thay đổi và thay đổi bao nhiêu.
4. Giới hạn độ trễ cho từng ví dụ. Bọc lời gọi adapter trong timeout; hiển thị một cột `timeouts` riêng trong bảng xếp hạng.
5. Ghim nội dung nhiệm vụ bằng sha256 trong bảng xếp hạng để người đọc sau có thể kiểm chứng họ đã chấm cùng các nhiệm vụ.

## Thuật ngữ chính

| Thuật ngữ | Người ta nói gì | Nó thực sự nghĩa là gì |
|-----------|-----------------|------------------------|
| Đặc tả nhiệm vụ | "Định dạng eval" | Tệp JSONL với prompt, targets, metric, extras tùy chọn cho từng ví dụ |
| Thước đo | "Cách bạn chấm điểm" | Hàm từ (prediction, targets, extras) tới một số thực trong [0, 1] |
| Adapter | "Client mô hình" | Đối tượng có phương thức generate(prompts) -> list[str]; mã duy nhất riêng cho mô hình |
| Bảng xếp hạng | "Bảng điểm" | JSON với điểm từng nhiệm vụ, tổng số, độ trễ, và điểm trung bình tổng thể |
| Thước đo code exec | "Chạy nó rồi kiểm tra" | Thực thi dự đoán trong namespace hạn chế, so với các cặp vào-ra |

## Đọc thêm

- lm-evaluation-harness gốc để tham khảo bản sản xuất, lớn hơn nhiều nhưng cùng hình dáng.
- lighteval của HuggingFace cho một cài đặt khác của cùng hợp đồng.
- Phase 19 bài 46 về các mẫu tích lũy gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* dùng trong chồng huấn luyện mà harness chấm điểm.
- Phase 19 bài 47 về định dạng checkpoint bạn chấm điểm; hãy ghim hash checkpoint trong bảng xếp hạng.
- Phase 19 bài 48 về chồng huấn luyện phân tán đã tạo ra mô hình đang được kiểm thử.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/distributed-fsdp-ddp) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/hypothesis-generator)
