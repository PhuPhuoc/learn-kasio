---
schema: 1
id: classical-metrics
legacyId: phase-19-capstone-projects/71-classical-metrics
title: Các chỉ số kinh điển
order: 69
numLabel: "71"
durationMin: 90
type: Xây dựng
language: Python
prereq: Nền tảng Phase 19 Track B, bài 70
summary: BLEU, ROUGE-L, F1, exact-match, accuracy. Năm chỉ số vẫn chiếm phần lớn
  các con số đánh giá LLM được công bố. Hãy cài đặt từng chỉ số từ những nguyên
  lý cơ bản để bạn biết con số đó có ý nghĩa gì.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/71-classical-metrics/docs/en.md
---

## Mục tiêu học tập

- Cài đặt exact-match, F1 và accuracy ở mức token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* với quy tắc tách token rõ ràng.
- Cài đặt BLEU-4 từ đầu: độ chính xác n-gram đã hiệu chỉnh, trung bình nhân qua n từ 1 đến 4, hình phạt ngắn gọn.
- Cài đặt ROUGE-L bằng chuỗi con chung dài nhất, với tổ hợp F-beta của precision và recall.
- Phân nhánh theo trường metric_name từ bài 70 để runner vẫn không phụ thuộc chỉ số cụ thể.
- Cố định hành vi bằng các vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* tham chiếu lấy từ ví dụ đã giải, không phải từ thư viện bên thứ ba.

![Sơ đồ minh họa](assets/cd-bleu-overlap.png)

## Vì sao phải cài đặt lại

Bạn sẽ đọc một bài báo báo cáo BLEU 28.3 và một bài báo khác báo cáo BLEU 0.283. Bạn sẽ thấy điểm ROUGE-L lệch nhau mười điểm giữa hai thư viện vì thư viện này chuyển thành chữ thường còn thư viện kia thì không. Cách nhanh nhất để hết bối rối là tự viết các chỉ số, rồi chỉ vào dòng quyết định bộ tách token *(chú thích: công cụ chia văn bản thành token (tokenizer))* và dòng áp dụng làm trơn. Sau đó, so sánh con số giữa các bài báo trở thành việc đọc thiết lập chỉ số, chứ không phải tranh luận về thư viện.

Thư viện chuẩn thêm numpy là đủ. BLEU là đếm và kẹp giá trị. ROUGE-L là quy hoạch động. F1 là phép giao tập hợp trên token. Phần khó nhất là chọn một bộ tách token và cam kết dùng nó.

## Tách token

Bộ tách token là `re.findall(r"\w+", text.lower())`. Chuyển thành chữ thường, lấy các chuỗi ký tự từ (chữ cái, chữ số và dấu gạch dưới), bỏ mọi thứ khác. Mọi chỉ số trong bài học này đều dùng đúng bộ tách token này. Runner không được chọn. Nếu bạn đổi bộ tách token, bạn đang chạy một bộ đánh giá chuẩn (benchmark) khác.

```python
TOKEN_RE = re.compile(r"\w+", re.UNICODE)
def tokenize(text):
    return TOKEN_RE.findall(text.lower())
```

Đây là một sự đơn giản hóa có chủ đích. Các thiết lập thực tế sẽ quan tâm đến CJK, dạng rút gọn và định danh trong mã nguồn. Điểm của bài học là bộ tách token là một hợp đồng, không phải một nút vặn.

## Exact match

```python
def exact_match(pred, targets):
    return float(any(pred.strip() == t.strip() for t in targets))
```

Nó trả về 1.0 hoặc 0.0 cho mỗi tác vụ. Giá trị tổng hợp trên một tập dữ liệu là trung bình. Đây là công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* chính cho các tác vụ số học, trắc nghiệm (MCQ) và phân loại ngắn.

## F1 mức token

Lập đa tập token cho dự đoán và đáp án. Precision là phép giao đa tập chia cho đa tập của dự đoán. Recall là cùng phép giao đó chia cho đa tập của đáp án. F1 là trung bình điều hòa. Cài đặt xử lý các trường hợp biên dự đoán rỗng và đáp án rỗng.

```mermaid
flowchart LR
    A[pred text] -->|tokenize| P[pred tokens]
    B[target text] -->|tokenize| T[target tokens]
    P --> X[multiset intersection]
    T --> X
    X --> PR[precision = inter / pred]
    X --> RE[recall = inter / target]
    PR --> F[F1 = 2 P R / P + R]
    RE --> F
```

Với các tác vụ nhiều đáp án, ta lấy F1 tốt nhất trên danh sách đáp án. Điều này khớp với hành vi kiểu SQuAD được báo cáo rộng rãi trong tài liệu.

## BLEU-4

BLEU là chỉ số dịch máy kinh điển và vẫn xuất hiện trong công việc tóm tắt văn bản. Công thức ta dùng là BLEU-4 ở cấp câu, chấm điểm cho từng cặp dự đoán và tham chiếu, với hình phạt ngắn gọn chuẩn và làm trơn cộng một trên số n-gram đã hiệu chỉnh để một 4-gram bị thiếu không đẩy điểm về không.

Với mỗi cặp ứng viên–tham chiếu, ta đếm độ chính xác n-gram đã hiệu chỉnh cho n bằng 1, 2, 3, 4. Độ chính xác đã hiệu chỉnh kẹp số đếm n-gram của ứng viên theo số đếm tối đa của n-gram đó trong bất kỳ tham chiếu nào, để ứng viên không thể phóng đại bằng cách lặp lại một cụm từ. Trung bình nhân qua bốn độ chính xác được bọc bởi hình phạt ngắn gọn.

```mermaid
flowchart TD
    A[candidate tokens] --> B[count n-grams n=1..4]
    R[reference tokens] --> C[max count per n-gram]
    B --> D[clipped n-gram count]
    C --> D
    D --> E[modified precision p_n]
    A --> F[candidate length c]
    R --> G[reference length r]
    F --> BP[BP = 1 if c>=r else exp 1 - r/c]
    G --> BP
    E --> M[geometric mean of p_n]
    M --> S[BLEU = BP * geo mean]
    BP --> S
```

Quy tắc làm trơn là quy tắc mà Lin và Och gọi là phương pháp 1: cộng một vào cả tử số và mẫu số của mọi độ chính xác n-gram trước khi lấy log. Cách này tránh `log 0` khi tham chiếu không có 4-gram khớp, và vẫn gần với giá trị chưa làm trơn trên các ứng viên dài.

## ROUGE-L

ROUGE-L so sánh chuỗi con chung dài nhất của chuỗi token ứng viên và tham chiếu. LCS nắm bắt thứ tự từ mà không bắt buộc liên tiếp, đó là lý do nó là chỉ số tóm tắt mặc định. Ta tính độ dài LCS bằng bảng quy hoạch động chuẩn, rồi suy ra recall là `lcs / reference length`, precision là `lcs / candidate length`, và kết hợp bằng F-beta với beta bằng một cho dạng F1 đối xứng.

```python
def lcs_length(a, b):
    n, m = len(a), len(b)
    dp = numpy.zeros((n + 1, m + 1), dtype=int)
    for i in range(n):
        for j in range(m):
            if a[i] == b[j]:
                dp[i+1, j+1] = dp[i, j] + 1
            else:
                dp[i+1, j+1] = max(dp[i+1, j], dp[i, j+1])
    return int(dp[n, m])
```

Bảng numpy làm cài đặt dễ đọc; danh sách Python thuần cũng hoạt động được. Các tác vụ chọn dùng ROUGE-L phải trả chi phí $O(n m)$ cho mỗi tác vụ. Với độ dài tóm tắt điển hình, chi phí đó vẫn dưới một mili giây.

## Accuracy

Với các tác vụ phân loại, accuracy rút gọn thành exact-match: dự đoán được điểm 1 nếu nó khớp bất kỳ đáp án chuẩn hóa nào trong danh sách. Ta để lộ nó thành một hàm riêng để bộ điều phối có thể phân nhánh theo `metric_name` mà không phải so sánh chuỗi bên trong runner.

## Hợp đồng điều phối

Điểm vào duy nhất là `score(metric_name, prediction, targets)`. Nó trả về một số thực trong `[0, 1]`. Runner không rẽ nhánh theo tên chỉ số. Nó giao lời gọi và ghi kết quả. Đây là bề mặt mà bài 75 sẽ nối với đặc tả tác vụ từ bài 70.

```python
def score(metric_name, pred, targets):
    if metric_name == "exact_match":
        return exact_match(pred, targets)
    if metric_name == "f1":
        return max(f1_score(pred, t) for t in targets)
    if metric_name == "bleu_4":
        return max(bleu4(pred, t) for t in targets)
    if metric_name == "rouge_l":
        return max(rouge_l(pred, t) for t in targets)
    if metric_name == "accuracy":
        return accuracy(pred, targets)
    raise ValueError(f"unknown metric_name: {metric_name}")
```

`code_exec` được xử lý trong bài 72 và lắp vào bộ điều phối ở đó.

## Những gì bài học này không làm

Nó không gọi mô hình. Nó không chuẩn hóa văn bản sinh ra ngoài những gì quy tắc hậu xử lý từ bài 70 đã làm. Nó không tính khoảng tin cậy. Nó không làm BLEURT hay BERTScore (những chỉ số đó cần một mô hình và nằm ở bài khác). Điểm của bài học là mức sàn: năm chỉ số, một bộ tách token, một bảng điều phối.

## Cách đọc mã nguồn

`main.py` định nghĩa mỗi chỉ số là một hàm tự do cùng bộ điều phối. Các vector tham chiếu nằm trong khối `_reference_examples` ở cuối tệp. Bản demo chạy bộ điều phối trên tám ví dụ và in điểm cho từng chỉ số. Các bài test trong `code/tests/test_metrics.py` cố định các vector tham chiếu và kiểm tra mọi trường hợp biên (dự đoán rỗng, tham chiếu rỗng, không có token chung, khớp chính xác, kẹp cụm từ lặp lại).

Hãy đọc `main.py` từ trên xuống dưới. Các hàm được sắp theo độ phức tạp. exact_match và accuracy mỗi hàm một dòng. F1 có sáu dòng. BLEU và ROUGE-L là những phần nặng ký và chúng có chú thích chi tiết về quy tắc làm trơn và công thức truy hồi LCS.

## Đi xa hơn

Các chỉ số kinh điển là cần thiết, không phải đủ. Chúng thưởng cho sự trùng lặp bề mặt và bỏ qua ý nghĩa. Cách khắc phục là xếp lớp các chỉ số dựa trên mô hình lên trên (BLEURT, BERTScore, GEval) sau khi bạn đã tin vào mức sàn kinh điển. Đó là bài học sau. Còn bây giờ: hãy làm cho năm chỉ số này hoạt động, cố định chúng bằng test, và bạn có một bộ chỉ số có thể kiểm toán, nhanh và tái lập được.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/task-spec-format) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/code-exec-metric)
