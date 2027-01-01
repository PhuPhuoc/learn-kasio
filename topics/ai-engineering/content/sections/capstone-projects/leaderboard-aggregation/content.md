---
schema: 1
id: leaderboard-aggregation
legacyId: phase-19-capstone-projects/74-leaderboard-aggregation
title: Tổng hợp bảng xếp hạng
order: 72
numLabel: "74"
durationMin: 90
type: Xây dựng
language: Python
prereq: Nền tảng Phase 19 Track B, các bài 70, 71, 73
summary: Điểm theo từng tác vụ thì dễ. Xếp hạng theo từng mô hình qua các tác vụ
  khác nhau thì khó hơn. Ý nghĩa thống kê trên một bảng xếp hạng nghìn dự đoán
  là phần mà mọi người bỏ qua. Bài học này không bỏ qua nó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/74-leaderboard-aggregation/docs/en.md
---

## Mục tiêu học tập

- Tổng hợp điểm theo từng tác vụ qua nhiều mô hình và nhiều tác vụ thành một hàng gọn cho mỗi mô hình.
- Chuẩn hóa các điểm khác thang đo để tỷ lệ vượt qua và giá trị BLEU không ảnh hưởng quá mức đến giá trị tổng hợp.
- Xếp hạng mô hình theo trung bình và theo tỷ lệ thắng, và giải thích khi nào mỗi cách là tóm tắt đúng.
- Tính khoảng tin cậy bootstrap cho điểm trung bình mỗi mô hình và cho khác biệt theo cặp.
- Xuất bảng xếp hạng dưới dạng báo cáo JSON và dưới dạng bảng markdown mà runner trong bài 75 có thể dán vào bình luận CI.

![Sơ đồ minh họa](assets/ci-leaderboard-ci.png)

## Hình dạng đầu vào

Bộ tổng hợp tiêu thụ một danh sách các bản ghi `EvalRun`:

```python
@dataclass
class EvalRun:
    model_id: str
    task_id: str
    metric_name: str
    score: float          # in [0, 1]
    category: str
```

Runner trong bài 75 phát ra một bản ghi cho mỗi cặp `(model, task)`. Bộ tổng hợp không quan tâm điểm được tạo ra thế nào. Nó mong đợi việc chuẩn hóa đã diễn ra rồi: mọi điểm đều nằm trong `[0, 1]`.

## Đầu ra

Ba bảng đi ra:

```mermaid
flowchart LR
    A[list of EvalRun] --> B[per-task pivot model x task]
    B --> C[per-model mean]
    B --> D[per-model win rate]
    C --> E[bootstrap CI on mean]
    D --> F[pairwise CI on diff]
    E --> G[leaderboard rows]
    F --> G
    G --> H[JSON + markdown table]
```

Hàng của bảng xếp hạng chứa: `model_id`, `mean_score`, `mean_ci_lo`, `mean_ci_hi`, `win_rate`, `tasks_completed`, và một ánh xạ `categories` tùy chọn cho trung bình theo danh mục.

## Chuẩn hóa

Nếu một tác vụ chấm điểm trong `[0, 1]` và một tác vụ khác trong `[0, 100]`, tác vụ thứ hai âm thầm chi phối giá trị trung bình. Bộ tổng hợp xác thực rằng mọi điểm đầu vào nằm trong `[0, 1]` và từ chối lần chạy nếu không. Cách khắc phục nằm ở thượng nguồn: chỉ số nên trả về một phân số. Các bài 71 đến 73 áp dụng hợp đồng đó.

## Trung bình và tỷ lệ thắng

Hai cách xếp hạng phục vụ các mục tiêu khác nhau.

Điểm trung bình là trung bình các điểm theo từng tác vụ của một mô hình. Đó là con số tiêu đề mà bảng xếp hạng báo cáo. Nó nhạy với giá trị ngoại lệ và với sự mất cân bằng tác vụ.

Tỷ lệ thắng đếm số lần một mô hình thắng mọi mô hình khác trên cùng tác vụ. Với mỗi tác vụ, mô hình có điểm cao nhất thắng (hòa thì tất cả mô hình hòa đều được trọn một lần thắng). Tỷ lệ thắng bằng số lần thắng chia cho số tác vụ mà mô hình có điểm. Nó ít nhạy với giá trị ngoại lệ và khác biệt thang đo hơn nhưng mất thông tin.

```python
def win_rate(model_id, runs_by_task, all_models):
    wins, total = 0, 0
    for task_id, runs in runs_by_task.items():
        scores = {r.model_id: r.score for r in runs if r.model_id in all_models}
        if model_id not in scores:
            continue
        total += 1
        best = max(scores.values())
        if scores[model_id] >= best:
            wins += 1
    return wins / total if total else 0.0
```

Khung điều khiển báo cáo cả hai. Runner trong bài 75 xếp hạng theo trung bình mặc định; cột markdown cho tỷ lệ thắng ở ngay đó trong trường hợp người dùng thích nó hơn.

## Khoảng tin cậy bootstrap

Trung bình mỗi mô hình đi kèm một khoảng tin cậy ước lượng bằng lấy mẫu lại bootstrap trên các tác vụ. Ta lấy mẫu lại các id tác vụ có hoàn lại, tính trung bình trên tập đã lấy mẫu, lặp `B` lần, và lấy khoảng phần trăm ở mức `alpha`.

```mermaid
flowchart TD
    A[per-task scores for model M] --> B[loop B times]
    B --> C[sample N tasks with replacement]
    C --> D[mean of sampled scores]
    D --> E[record bootstrap mean]
    E --> B
    E --> F[sort B means]
    F --> G[take alpha/2 and 1 - alpha/2 percentiles]
    G --> H[CI lo, CI hi]
```

Với so sánh theo cặp, ta bootstrap hiệu `score_A - score_B` theo từng tác vụ, lấy khoảng phần trăm và báo cáo. Người dùng đọc xem khoảng có loại trừ số không hay không. Nếu có, khác biệt có ý nghĩa thống kê ở mức alpha. Nếu không, bảng xếp hạng coi hai mô hình là hòa.

Các hàm hỗ trợ cấp thấp (`bootstrap_mean_ci`, `bootstrap_pairwise_diff`) mặc định `B=1000`; các bộ tổng hợp công khai (`aggregate`, `pairwise_diffs`) mặc định `b=500` để bản demo và test giữ nhanh. Alpha mặc định là 0.05. Bài học giữ bootstrap thuần numpy, không dùng scipy.

## Danh mục

Nếu `EvalRun.category` được đặt, bộ tổng hợp còn báo cáo trung bình theo danh mục. Đây là cột trên mọi bảng xếp hạng ghi `math`, `reasoning`, `code`, `safety`. Nó cho runner thấy mô hình có thể tốt tổng thể nhưng yếu ở mã, một thông tin mà con số trung bình tiêu đề che khuất.

## Kết xuất Markdown

Bảng xếp hạng được kết xuất thành một bảng markdown:

```text
| Rank | Model | Mean | 95% CI | Win rate | Tasks |
|------|-------|------|--------|----------|-------|
| 1    | gpt   | 0.78 | 0.74-0.82 | 0.62 | 50 |
| 2    | claude| 0.75 | 0.71-0.79 | 0.34 | 50 |
| 3    | random| 0.10 | 0.07-0.13 | 0.04 | 50 |
```

Bảng được sắp xếp theo điểm trung bình. Khoảng tin cậy được kết xuất với hai chữ số thập phân. Các id mô hình dài bị cắt còn hai mươi ký tự.

## Những gì bài học này không làm

Nó không chạy mô hình. Nó không gọi lớp chỉ số. Nó không cài đặt ECE thích ứng hay các biến thể hiệu chuẩn khác; đó là bài 73. Nó không cài đặt trọng số tác vụ. Mọi tác vụ đều được tính như nhau ở đây. Bảng xếp hạng thực tế đặt trọng số cho tác vụ; ta để mở điểm móc đó qua trường `weight` nhưng bỏ qua nó trong bộ tổng hợp. Hãy thêm trọng số trong một bài tiếp theo nếu bạn cần.

## Cách đọc mã nguồn

`main.py` định nghĩa `EvalRun`, `LeaderboardRow`, `aggregate`, `bootstrap_mean_ci`, `bootstrap_pairwise_diff` và `render_markdown`. Bản demo dựng một bộ tổng hợp gồm ba mô hình và mười hai tác vụ, tổng hợp, và in bảng xếp hạng cùng bảng khác biệt theo cặp. Các bài test trong `code/tests/test_leaderboard.py` cố định bootstrap, kết xuất markdown, các trường hợp biên tỷ lệ thắng và hành vi đầu vào rỗng.

Hãy đọc `main.py` từ trên xuống dưới. Hình dạng dữ liệu (EvalRun, LeaderboardRow) đến trước, bộ tổng hợp tiếp theo, bootstrap thứ ba, kết xuất cuối cùng. Mỗi hàm có một hợp đồng tập trung.

## Đi xa hơn

Các khoảng mỗi mô hình là không ghép cặp, nhưng so sánh mô hình nên ghép cặp. Nếu mô hình A và B cùng chạy một trăm tác vụ giống nhau, phép kiểm phù hợp là bootstrap ghép cặp trên khác biệt từng tác vụ, mà `bootstrap_pairwise_diff` đã cài đặt. Ngoài ra, bạn muốn một bootstrap phân cấp tôn trọng họ tác vụ (các bài toán số học không độc lập với nhau; một mẫu lỗi tính toán ảnh hưởng đến mười bài). Đó là một việc tiếp theo. Điểm của bài học này là làm đúng mức sàn để quá trình đánh giá báo cáo một con số bạn có thể bảo vệ được.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/perplexity-calibration) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/end-to-end-eval-runner)
