---
schema: 1
id: result-evaluator
legacyId: phase-19-capstone-projects/53-result-evaluator
title: Bộ đánh giá kết quả
order: 51
numLabel: "53"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 Track A bài 20-29
summary: Trình chạy đã tạo ra các con số. Bộ đánh giá quyết định những con số đó
  là cải thiện, hồi quy, hay nhiễu. Hãy xây dựng đường đi phán quyết biến
  metrics thành một kết luận một dòng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/53-result-evaluator/docs/en.md
---

## Mục tiêu học tập
- So sánh một lần chạy ứng viên với đường cơ sở bằng mức cải thiện có nhận biết hướng và một ngưỡng cố định.
- Chạy kiểm định t theo cặp từ đầu trên metrics theo từng seed và đọc giá trị p thu được.
- Chuẩn hóa các metrics theo thang log để báo cáo hạ nguồn có thể trộn chúng với các metrics tuyến tính.
- Xuất ra một phán quyết theo từng giả thuyết mà bộ điều phối có thể gắn vào hàng đợi từ bài năm mươi.
- Giữ mọi bước thuần khiết để cùng đầu vào luôn cho ra cùng phán quyết.

## Vì sao kiểm định theo cặp

Một con số đơn lẻ từ trình chạy không cho biết thay đổi có thật hay không. Cùng một cấu hình với một seed khác cho ra perplexity khác. Thay đổi có thể chỉ là nhiễu. So sánh đúng nên là theo cặp: cùng các seed với cùng dữ liệu, chạy một lần với ứng viên và một lần với đường cơ sở. Mỗi seed đóng góp một hiệu số. Giá trị trung bình của các hiệu số đó là hiệu ứng. Sai số chuẩn của các hiệu số đó là mức nền nhiễu.

Bài học hiện thực bài kiểm định từ đầu. Không dùng `scipy.stats`. Phép toán đủ nhỏ để đọc trong một màn hình.

```text
diffs    = [a_i - b_i for i in seeds]
mean     = sum(diffs) / n
variance = sum((d - mean) ** 2 for d in diffs) / (n - 1)
t_stat   = mean / sqrt(variance / n)
df       = n - 1
p_value  = two_sided_p(t_stat, df)
```

Giá trị p hai phía dùng một hàm beta không đầy đủ được chính quy hóa *(chú thích: thêm hình phạt để giảm quá khớp)*. Bài học cung cấp một hiện thực nhỏ dùng liên phân số Lentz. Toàn bộ là sáu mươi dòng toán thư viện chuẩn.

## Cải thiện có nhận biết hướng

Một số metrics cải thiện khi chúng tăng (accuracy, thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)*). Số khác cải thiện khi chúng giảm (loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*, perplexity, thời gian chạy). Bộ đánh giá mang một trường `direction` trên mỗi metric.

```text
if direction == "higher_is_better":
    improvement = (candidate - baseline) / abs(baseline)
elif direction == "lower_is_better":
    improvement = (baseline - candidate) / abs(baseline)
```

Mức cải thiện có dấu. Mức cải thiện âm trên một metric càng cao càng tốt nghĩa là ứng viên kém hơn. Đường đi phán quyết đọc dấu và độ lớn cùng lúc.

Một ngưỡng phẳng (`improvement_threshold=0.02`, hai phần trăm) quyết định thay đổi có đủ lớn để kết luận hay không. Dưới ngưỡng đó phán quyết là "noise" bất kể giá trị p; vòng lặp không quan tâm tới những thay đổi mà người dùng không thể đo được.

![Sơ đồ minh họa](assets/cg-paired-verdict.png)

## Kiến trúc

```mermaid
flowchart TD
    A[ExperimentResult candidate] --> N[normalise metrics]
    B[ExperimentResult baseline] --> N
    N --> I[direction aware improvement]
    N --> T[paired t test]
    I --> V[verdict path]
    T --> V
    V --> O[Verdict record]
    O --> Q[attach to hypothesis queue]
```

Bộ đánh giá chạy ba phép tính độc lập và nối chúng lại trong đường đi phán quyết. Mỗi phép tính là một hàm thuần khiết không có trạng thái dùng chung.

## Chuẩn hóa log

Perplexity là hàm mũ của loss. Loss giảm 0.1 nghĩa là perplexity giảm nhiều hơn nhiều. So sánh perplexity trực tiếp giữa hai cấu hình thì ổn, nhưng trộn nó với các metrics tuyến tính trong một báo cáo đòi hỏi chuẩn hóa.

Bài học chuẩn hóa bất kỳ metric nào có trường `scale` là `"log"` bằng cách lấy log tự nhiên trước khi tính mức cải thiện. Ngưỡng sau đó được áp dụng trong không gian log. Perplexity giảm từ 32 xuống 28 trở thành `log(32) = 3.466` so với `log(28) = 3.332`. Mức cải thiện tương đối trên metric càng thấp càng tốt là `(3.466 - 3.332) / 3.466 = 0.039`, vượt ngưỡng hai phần trăm.

```text
if scale == "log":
    a = log(candidate)
    b = log(baseline)
else:
    a = candidate
    b = baseline
```

Các metrics với `scale="linear"` (mặc định) bỏ qua phép biến đổi. Cùng một đường đi mã xử lý cả hai.

## Kiểm định theo cặp trên từng seed

Trình chạy từ bài năm mươi hai xuất ra một khối metrics cuối cùng cho mỗi lần chạy. Để kiểm định theo cặp, bộ đánh giá cần một khối cho mỗi seed của ứng viên và một khối cho mỗi seed của đường cơ sở. Bộ điều phối chạy cùng thí nghiệm dưới cả hai cấu hình trên một danh sách seed và đưa cho bộ đánh giá hai danh sách bản ghi `ExperimentResult`.

Bộ đánh giá ghép chúng theo seed (seed nằm trong `result.metrics["seed"]`) và duyệt metric được yêu cầu. Nếu các seed không khớp giữa hai danh sách, bộ đánh giá ném `PairingError`. Bộ điều phối nên chạy lại.

## Hình dạng Verdict

```text
Verdict
  hypothesis_id          : int
  metric                 : str
  direction              : "higher_is_better" | "lower_is_better"
  scale                  : "linear" | "log"
  candidate_mean         : float
  baseline_mean          : float
  improvement            : float       (signed, fraction; see direction rules)
  p_value                : float | None  (None if n < 2)
  significance_threshold : float
  improvement_threshold  : float
  verdict                : "improved" | "regressed" | "noise" | "failed"
  rationale              : str
```

Đường đi phán quyết là một bảng quyết định nhỏ:

```text
1. If any candidate result has terminal != "ok": verdict = "failed"
2. else if |improvement| < improvement_threshold:  verdict = "noise"
3. else if p_value is None or p_value > significance: verdict = "noise"
4. else if improvement > 0:                          verdict = "improved"
5. else:                                             verdict = "regressed"
```

`rationale` là một câu một dòng dễ đọc cho người mà bộ điều phối có thể ghi log gắn với id giả thuyết.

## Cách đọc mã nguồn

`code/main.py` định nghĩa `MetricSpec`, `Verdict`, `Evaluator`, các hàm trợ giúp thống kê t và beta không đầy đủ, và một bản demo xác định. Kiểm định t được hiện thực bằng toán thư viện chuẩn thuần; numpy chỉ được dùng để đọc danh sách metrics và tính trung bình, phương sai.

`code/tests/test_evaluator.py` bao phủ đường đi cải thiện, đường đi hồi quy, đường đi nhiễu (cải thiện nhỏ), đường đi nhiễu (n nhỏ), đường đi terminal thất bại, đường đi chuẩn hóa log, kiểm định t so với một giá trị tham chiếu đã biết, và lỗi ghép cặp.

## Vị trí trong chuỗi bài

Bài năm mươi tạo hàng đợi giả thuyết. Bài năm mươi mốt lọc ra bất cứ thứ gì tài liệu nghiên cứu đã giải quyết. Bài năm mươi hai chạy thí nghiệm dưới cấu hình ứng viên và đường cơ sở trên nhiều seed. Bài năm mươi ba đọc các lần chạy đó và ghi phán quyết. Bộ điều phối khâu bốn bài lại với nhau:

```text
for hypothesis in queue:
    literature = retrieval.search(hypothesis.text)
    if literature_settles(hypothesis, literature):
        attach(hypothesis, verdict="settled")
        continue
    candidates = runner.run_all(specs_for(hypothesis))
    baselines  = runner.run_all(baseline_specs_for(hypothesis))
    metric_spec = MetricSpec("perplexity", direction=LOWER, scale=LOG)
    verdict = evaluator.evaluate(hypothesis.id, metric_spec, candidates, baselines)
    attach(hypothesis, verdict)
```

Bộ điều phối đó không nằm trong bài này; bốn bài ghép thành nó mà không cần keo nào ngoài các dataclass mà mỗi bài định nghĩa.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/experiment-runner) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/paper-writer)
