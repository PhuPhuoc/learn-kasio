---
schema: 1
id: task-spec-format
legacyId: phase-19-capstone-projects/70-task-spec-format
title: Định dạng đặc tả tác vụ
order: 68
numLabel: "70"
durationMin: 90
type: Build
language: Python
prereq: Nền tảng Track B của Phase 19
summary: Một khung điều khiển đánh giá tốt đến đâu phụ thuộc vào hợp đồng mà các
  tác vụ của nó tuân theo. Đóng băng hình dạng JSONL và từ vựng chỉ số trước khi
  bạn viết một hàm chấm điểm nào.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/70-task-spec-format/docs/en.md
---

## Mục tiêu học tập

- Định nghĩa một lược đồ bản ghi tác vụ JSONL bao gồm số học, trắc nghiệm, thực thi mã, phân loại, và tóm tắt văn bản tự do trong một hình dạng.
- Ghim một từ vựng đóng các tên chỉ số để các bài sau (71-73) điều phối theo một trường duy nhất.
- Đặc tả ví dụ few-shot và quy tắc hậu xử lý như một phần của tác vụ, không phải của bộ chạy, để cùng một prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* tạo ra cùng một đích trên mọi model.
- Cài đặt một bộ kiểm tra nghiêm ngặt từ chối các bản ghi sai dạng trước khi chúng tới bộ chạy.
- Cung cấp một tập fixture 10 tác vụ chạy qua mọi nhánh của đặc tả để bộ kiểm tra có thứ thực sự để nhai.

![Sơ đồ minh họa](assets/ci-task-spec-gate.png)

## Vì sao cần đặc tả đóng băng

Một codebase nghiên cứu sẽ tích lũy script đánh giá nhanh hơn nó tích lũy test. Sau sáu tháng, notebook nào cũng có hình dạng JSON riêng, chỉ số nào cũng được cài lại hai lần, và không gì có thể so sánh giữa các lần chạy. Cách khắc phục thật nhàm chán. Chọn một lược đồ. Viết một bộ kiểm tra. Từ chối mọi thứ khác. Đó là việc bài này làm.

Hình dạng mượn ý tưởng từ các khung kiểu BIG-bench, HELM, và lm-eval, nhưng tên trường là của chúng ta. Mỗi trường có một chủ sở hữu duy nhất. Bộ chạy đọc tác vụ. Chỉ số đọc các đích. Bước hậu xử lý chuẩn hóa phần sinh. Không trường nào bị thay đổi giữa chừng trong pipeline.

## Hình dạng bản ghi

Một tác vụ là một đối tượng JSON trên một dòng. Khung điều khiển đọc `tasks.jsonl` và kiểm tra từng dòng độc lập. Một dòng lỗi hủy bản ghi đó, không hủy cả lần chạy.

```json
{
  "task_id": "arith_001",
  "category": "arithmetic",
  "prompt": "Compute the result. Question: 17 + 24\nAnswer:",
  "targets": ["41"],
  "metric_name": "exact_match",
  "few_shot_examples": [
    {"prompt": "Question: 2 + 2\nAnswer:", "completion": "4"}
  ],
  "post_process": "strip_whitespace",
  "metadata": {"difficulty": "easy"}
}
```

Các trường bắt buộc là `task_id`, `category`, `prompt`, `targets`, `metric_name`, `post_process`. `few_shot_examples` và `metadata` là tùy chọn. Các trường cấp cao nhất không biết đến bị từ chối khi kiểm tra.

## Quy tắc trường

`task_id` là một chuỗi không có khoảng trắng. Bộ kiểm tra bắt buộc tính duy nhất trên cả tệp.

`category` là một trong `arithmetic`, `mcq`, `code_exec`, `classification`, `summary`. Loại tác vụ ràng buộc cặp chỉ số và hậu xử lý nào hợp lệ. Một tác vụ `code_exec` phải dùng `metric_name = code_exec` và một tác vụ `mcq` phải dùng `metric_name = exact_match` với đích là một chữ cái.

`prompt` là một chuỗi không rỗng. Bộ kiểm tra cấm khoảng trắng cuối dòng và từ chối các bản ghi đã chứa khối few-shot trong thân prompt. Việc hiển thị few-shot diễn ra trong bộ chạy, không phải ở người viết.

`targets` là một danh sách chuỗi không rỗng. Với `exact_match`, bất kỳ phần tử nào trùng đều tính. Với `f1` và `rouge_l`, đích có điểm cao nhất thắng. Với `mcq`, danh sách chứa đúng một phần tử.

`metric_name` là một trong `exact_match`, `f1`, `bleu_4`, `rouge_l`, `accuracy`, `code_exec`. Từ vựng này đóng. Một chỉ số mới cần một bài mới và một mục mới ở đây.

`few_shot_examples` là danh sách các cặp `{prompt, completion}`. Bộ kiểm tra giới hạn danh sách ở tám mục để giữ prompt trong giới hạn.

`post_process` là một trong `none`, `strip_whitespace`, `lower`, `extract_letter`, `extract_code_block`, `extract_first_line`. Mỗi quy tắc có một hành vi tất định duy nhất. Bộ kiểm tra cấm kết hợp các quy tắc.

## Hành vi bộ kiểm tra

```mermaid
flowchart TD
    A[read tasks.jsonl] --> B[parse line as JSON]
    B -->|error| Z[record error, continue]
    B --> C[check required fields]
    C -->|missing| Z
    C --> D[check field types]
    D -->|bad type| Z
    D --> E[check category-metric pair]
    E -->|illegal| Z
    E --> F[check task_id uniqueness]
    F -->|dup| Z
    F --> G[append to validated set]
    Z --> H{more lines?}
    G --> H
    H -->|yes| B
    H -->|no| I[return validated, errors]
```

Bộ kiểm tra trả về hai danh sách: các bản ghi hợp lệ và các bản ghi lỗi kèm dòng vi phạm, quy tắc bị vi phạm, và trường gây lỗi. Bộ chạy từ chối khởi động nếu danh sách lỗi không rỗng, trừ khi cờ `--allow-bad-tasks` được đặt rõ ràng.

## Hiển thị few-shot

Bộ chạy nối các ví dụ few-shot vào phía trước prompt với một dòng trống làm dấu phân cách. Cùng một đường mã chạy cho mọi model, nên nguồn biến thiên duy nhất là bản thân model. Người viết viết ví dụ một lần, không phải một lần cho mỗi nhà cung cấp.

```python
def render(task):
    parts = []
    for ex in task.get("few_shot_examples", []):
        parts.append(ex["prompt"] + " " + ex["completion"])
    parts.append(task["prompt"])
    return "\n\n".join(parts)
```

## Quy tắc hậu xử lý

Bước hậu xử lý chạy sau khi sinh, trước khi chấm chỉ số. Nó tất định và không lưu trạng thái.

- `none` trả lại chuỗi không đổi.
- `strip_whitespace` cắt khoảng trắng đầu và cuối.
- `lower` chuyển chuỗi thành chữ thường.
- `extract_letter` trả ký tự đầu tiên khớp `[A-E]`, dùng cho MCQ.
- `extract_code_block` trả phần thân của khối rào bằng ba dấu backtick đầu tiên, dùng cho thực thi mã.
- `extract_first_line` trả dòng không rỗng đầu tiên, dùng cho phân loại tóm tắt.

Một tác vụ cần quy tắc ngoài danh sách này thuộc về một bài mới.

## Bài này không làm gì

Nó không chấm điểm. Nó không gọi model. Nó không chạy mã. Những việc đó đến ở các bài 71, 72, và 75. Bài này đóng băng hợp đồng mà tất cả chúng tuân theo.

Tập fixture 10 tác vụ gồm hai mục số học, hai mục MCQ, hai mục thực thi mã, hai mục phân loại, và hai mục tóm tắt. Bộ kiểm tra chấp nhận cả 10. Một fixture riêng (`tasks_bad.jsonl`) vi phạm mọi quy tắc và bộ kiểm tra trả về đúng chừng đó lỗi.

## Cách đọc mã

`main.py` định nghĩa `TaskSpec`, `validate_task`, `validate_file`, và một điểm vào CLI. Bộ nạp fixture là `load_fixtures`. Các helper hiển thị và hậu xử lý nằm cạnh phần kiểm tra để bộ chạy ở bài 75 nhập một module duy nhất.

Đọc `main.py` từ đầu đến cuối. Rồi đọc `code/tests/test_spec.py`. Các test ghim mọi quy tắc kiểm tra và mọi hành vi hậu xử lý. Demo ở cuối `main.py` kiểm tra fixture đi kèm và in bản tóm tắt.

## Đi xa hơn

Các bộ đánh giá thật mọc thêm loại theo cách lược đồ mọc thêm cột. Nước đi tỉnh táo là từ chối thêm một loại mà không đồng thời thêm một chỉ số, một quy tắc hậu xử lý, và ít nhất một tác vụ fixture. Hãy đối xử với đặc tả như một migration cơ sở dữ liệu. Mọi thay đổi được review, đánh phiên bản, và kèm test. Bộ kiểm tra trong bài này là cổng chặn.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/end-to-end-rag-system) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/classical-metrics)
