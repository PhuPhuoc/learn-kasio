---
schema: 1
id: bayes-theorem
legacyId: phase-01-math-foundations/07-bayes-theorem
title: Định lý Bayes
order: 7
numLabel: "07"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 01, bài 06 (Nền tảng xác suất )
summary: Xác suất nói về điều bạn kỳ vọng. Định lý Bayes nói về điều bạn học được.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/07-bayes-theorem/docs/en.md
---

## Mục tiêu học tập

- Áp dụng định lý Bayes để tính xác suất hậu nghiệm từ tiên nghiệm, likelihood và bằng chứng.
- Xây dựng bộ phân loại văn bản Naive Bayes từ đầu với làm trơn Laplace và tính toán trong miền log.
- So sánh ước lượng MLE và MAP, giải thích vì sao MAP tương ứng với chính quy hóa *(chú thích: thêm hình phạt để giảm quá khớp)* L2.
- Cài đặt cập nhật Bayes tuần tự dùng tiên nghiệm liên hợp Beta–Binomial cho thử nghiệm A/B.

## Vấn đề

Một xét nghiệm y tế chính xác 99%. Bạn xét nghiệm dương tính. Khả năng bạn thực sự mắc bệnh là bao nhiêu?

Hầu hết mọi người trả lời 99%. Câu trả lời thật phụ thuộc vào mức độ hiếm của bệnh. Nếu chỉ 1 trong 10.000 người mắc bệnh, kết quả dương tính chỉ cho bạn khoảng 1% cơ hội bị bệnh. 99% kết quả dương tính còn lại là báo động sai từ người khỏe mạnh.

Đây không phải là câu hỏi đánh đố. Đó là định lý Bayes. Mọi bộ lọc thư rác, mọi chẩn đoán y tế, mọi mô hình học máy định lượng độ bất định đều dùng chính lý luận này. Bạn bắt đầu với một niềm tin. Bạn thấy bằng chứng. Bạn cập nhật niềm tin đó.

Nếu xây dựng hệ thống ML mà không hiểu điều này, bạn sẽ đọc sai đầu ra mô hình, đặt ngưỡng sai, và tung ra dự đoán quá tự tin.

## Khái niệm

### Từ xác suất đồng thời đến định lý Bayes

Bạn đã biết từ bài 06 rằng xác suất có điều kiện là:

```math
P(A \mid B) = \frac{P(A \text{ and } B)}{P(B)}
```

Và một cách đối xứng:

```math
P(B \mid A) = \frac{P(A \text{ and } B)}{P(A)}
```

Cả hai biểu thức có cùng tử số: $P(A \text{ and } B)$. Đặt chúng bằng nhau và sắp xếp lại:

```math
\begin{aligned}
P(A \text{ and } B) &= P(A \mid B) \cdot P(B) = P(B \mid A) \cdot P(A) \\[4pt]
&\text{Therefore:} \\[4pt]
P(A \mid B) &= \frac{P(B \mid A) \cdot P(A)}{P(B)}
\end{aligned}
```

Đó là định lý Bayes. Bốn đại lượng, một phương trình.

### Bốn thành phần

| Thành phần | Tên | Ý nghĩa |
|------|------|---------------|
| $P(A \mid B)$ | Hậu nghiệm | Niềm tin đã cập nhật của bạn về $ A $ sau khi thấy bằng chứng $ B$ |
| $P(B \mid A)$ | Likelihood | Xác suất thấy bằng chứng $ B $ nếu $ A$ đúng |
| $P(A)$ | Tiên nghiệm | Niềm tin của bạn về $ A$ trước khi thấy bằng chứng nào |
| $P(B)$ | Bằng chứng | Xác suất tổng thể thấy $ B$ trên mọi khả năng |

Số hạng bằng chứng $P(B)$ đóng vai trò hằng số chuẩn hóa. Bạn có thể khai triển nó bằng luật xác suất tổng thể:

```math
P(B) = P(B \mid A) \cdot P(A) + P(B \mid \text{not } A) \cdot P(\text{not } A)
```

### Ví dụ xét nghiệm y tế

Một bệnh ảnh hưởng 1 trong 10.000 người. Xét nghiệm chính xác 99% (phát hiện 99% người bệnh, cho dương tính giả 1% số lần).

```math
\begin{aligned}
P(\text{sick}) &= 0.0001 \quad \text{(prior: disease is rare)} \\
P(\text{positive} \mid \text{sick}) &= 0.99 \quad \text{(likelihood: test catches it)} \\
P(\text{positive} \mid \text{healthy}) &= 0.01 \quad \text{(false positive rate)} \\[6pt]
P(\text{positive}) &= P(\text{positive} \mid \text{sick}) \cdot P(\text{sick}) + P(\text{positive} \mid \text{healthy}) \cdot P(\text{healthy}) \\
&= 0.99 \cdot 0.0001 + 0.01 \cdot 0.9999 \\
&= 0.000099 + 0.009999 \\
&= 0.010098 \\[6pt]
P(\text{sick} \mid \text{positive}) &= P(\text{positive} \mid \text{sick}) \cdot P(\text{sick}) / P(\text{positive}) \\
&= 0.99 \cdot 0.0001 / 0.010098 \\
&= 0.0098 \\
&= 0.98\%
\end{aligned}
```

Chưa tới 1%. Tiên nghiệm chi phối. Khi một tình trạng hiếm gặp, ngay cả xét nghiệm chính xác cũng chủ yếu cho dương tính giả. Đó là lý do bác sĩ cho làm thêm xét nghiệm xác nhận.

### Ví dụ bộ lọc thư rác

Bạn nhận được email có chứa từ "lottery". Nó có phải thư rác không?

```math
\begin{aligned}
P(\text{spam}) &= 0.3 \quad \text{(30\% of email is spam)} \\
P(\text{"lottery"} \mid \text{spam}) &= 0.05 \quad \text{(5\% of spam emails contain "lottery")} \\
P(\text{"lottery"} \mid \text{not spam}) &= 0.001 \quad \text{(0.1\% of legitimate emails contain "lottery")} \\[6pt]
P(\text{"lottery"}) &= 0.05 \cdot 0.3 + 0.001 \cdot 0.7 \\
&= 0.015 + 0.0007 \\
&= 0.0157 \\[6pt]
P(\text{spam} \mid \text{"lottery"}) &= 0.05 \cdot 0.3 / 0.0157 \\
&= 0.955 \\
&= 95.5\%
\end{aligned}
```

Một từ duy nhất đẩy xác suất từ 30% lên 95,5%. Một bộ lọc thư rác thật sự áp dụng Bayes trên hàng trăm từ cùng lúc.

### Naive Bayes: giả định độc lập

Naive Bayes mở rộng điều này cho nhiều đặc trưng bằng cách giả định mọi đặc trưng độc lập có điều kiện theo lớp:

```math
P(\text{class} \mid \text{feature}_1, \text{feature}_2, \ldots, \text{feature}_n) = \frac{P(\text{class}) \cdot P(\text{feature}_1 \mid \text{class}) \cdot P(\text{feature}_2 \mid \text{class}) \cdots P(\text{feature}_n \mid \text{class})}{P(\text{feature}_1, \text{feature}_2, \ldots, \text{feature}_n)}
```

Phần "ngây thơ" (naive) chính là giả định độc lập. Trong văn bản, các lần xuất hiện của từ không độc lập ("New" và "York" có tương quan). Nhưng giả định này hoạt động tốt bất ngờ trong thực tế vì bộ phân loại chỉ cần xếp hạng các lớp, chứ không cần cho ra xác suất đã hiệu chỉnh.

Vì mẫu số giống nhau cho mọi lớp, bạn có thể bỏ qua nó và chỉ so các tử số:

```math
\text{score}(\text{class}) = P(\text{class}) \cdot \prod_i P(\text{feature}_i \mid \text{class})
```

Chọn lớp có điểm cao nhất.

### Ước lượng hợp lý cực đại (MLE)

Làm sao lấy được $P(\text{feature} \mid \text{class})$ từ dữ liệu huấn luyện? Đếm.

```math
P(\text{"free"} \mid \text{spam}) = \frac{\text{number of spam emails containing "free"}}{\text{total spam emails}}
```

Đây là MLE: chọn giá trị tham số làm dữ liệu quan sát có khả năng cao nhất. Bạn đang cực đại hóa hàm likelihood, mà với số lần đếm rời rạc thì quy về tần số tương đối.

Vấn đề: nếu một từ không bao giờ xuất hiện trong thư rác khi huấn luyện, MLE cho nó xác suất bằng 0. Chỉ một từ lạ là giết chết toàn bộ tích số. Hãy sửa bằng làm trơn Laplace:

```math
P(\text{word} \mid \text{class}) = \frac{\text{count}(\text{word}, \text{class}) + 1}{\text{total\_words\_in\_class} + \text{vocabulary\_size}}
```

Cộng 1 vào mọi số lần đếm bảo đảm không xác suất nào bằng 0.

### Ước lượng hậu nghiệm cực đại (MAP)

MLE hỏi: tham số nào cực đại hóa $P(\text{data} \mid \text{parameters})$?

MAP hỏi: tham số nào cực đại hóa $P(\text{parameters} \mid \text{data})$?

Theo định lý Bayes:

```math
P(\text{parameters} \mid \text{data}) \propto P(\text{data} \mid \text{parameters}) \cdot P(\text{parameters})
```

MAP thêm một tiên nghiệm trên chính các tham số. Nếu bạn tin tham số nên nhỏ, bạn mã hóa điều đó thành tiên nghiệm phạt giá trị lớn. Điều này hoàn toàn tương đương với chính quy hóa L2 trong ML. Hình phạt "ridge" trong hồi quy ridge chính là một tiên nghiệm Gauss trên trọng số.

| Cách ước lượng | Tối ưu hóa | Tương đương trong ML |
|------------|-----------|---------------|
| MLE | $P(\text{data} \mid \text{params})$ | Huấn luyện không chính quy hóa |
| MAP | $P(\text{data} \mid \text{params}) \cdot P(\text{params})$ | Chính quy hóa L2 / L1 |

### Bayes và tần suất: khác biệt thực tế

Trường phái tần suất coi tham số là các ẩn số cố định. Họ hỏi: "Nếu tôi lặp lại thí nghiệm này nhiều lần, sẽ xảy ra gì?"

Trường phái Bayes coi tham số là các phân phối. Họ hỏi: "Dựa trên những gì đã quan sát, tôi tin gì về các tham số?"

Với việc xây dựng hệ thống ML, khác biệt thực tế là:

| Khía cạnh | Tần suất | Bayes |
|--------|-------------|----------|
| Đầu ra | Ước lượng điểm | Phân phối trên các giá trị |
| Độ bất định | Khoảng tin cậy (về quy trình) | Khoảng khả tín (về tham số) |
| Ít dữ liệu | Có thể quá khớp | Tiên nghiệm đóng vai trò chính quy hóa |
| Tính toán | Thường nhanh hơn | Thường cần lấy mẫu (MCMC) |

Hầu hết ML trong production theo trường phái tần suất (SGD, ước lượng điểm). Phương pháp Bayes tỏa sáng khi bạn cần độ bất định được hiệu chỉnh (quyết định y tế, hệ thống an toàn nghiêm ngặt) hoặc khi dữ liệu khan hiếm (học ít mẫu, cold start).

### Vì sao tư duy Bayes quan trọng với ML

Mối liên hệ sâu hơn cả sự tương tự:

**Tiên nghiệm là chính quy hóa.** Tiên nghiệm Gauss trên trọng số là chính quy hóa L2. Tiên nghiệm Laplace là L1. Mỗi lần bạn thêm một số hạng chính quy hóa, bạn đang đưa ra một phát biểu Bayes về giá trị tham số bạn kỳ vọng.

**Hậu nghiệm là độ bất định.** Một xác suất dự đoán đơn lẻ không cho bạn biết mô hình tự tin đến đâu vào ước lượng đó. Phương pháp Bayes cho bạn cả phân phối: "Tôi nghĩ $P(\text{spam})$ nằm trong khoảng 0.8 đến 0.95."

**Cập nhật Bayes là học trực tuyến.** Hậu nghiệm hôm nay trở thành tiên nghiệm ngày mai. Khi mô hình thấy dữ liệu mới, nó cập nhật niềm tin từng bước thay vì huấn luyện lại từ đầu.

**So sánh mô hình theo Bayes.** Tiêu chuẩn thông tin Bayes (BIC), likelihood biên, và hệ số Bayes đều dùng lý luận Bayes để chọn giữa các mô hình mà không bị quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)*.

![Cùng bằng chứng, hậu nghiệm có thể khác do tiên nghiệm khác.](assets/bayes-update.png)

*Cùng bằng chứng, hậu nghiệm có thể khác do tiên nghiệm khác.*

## Thực hành

### Bước 1. Hàm định lý Bayes

```python
def bayes(prior, likelihood, false_positive_rate):
    evidence = likelihood * prior + false_positive_rate * (1 - prior)
    posterior = likelihood * prior / evidence
    return posterior

result = bayes(prior=0.0001, likelihood=0.99, false_positive_rate=0.01)
print(f"P(sick|positive) = {result:.4f}")
```

### Bước 2. Bộ phân loại Naive Bayes

```python
import math
from collections import defaultdict

class NaiveBayes:
    def __init__(self, smoothing=1.0):
        self.smoothing = smoothing
        self.class_counts = defaultdict(int)
        self.word_counts = defaultdict(lambda: defaultdict(int))
        self.class_word_totals = defaultdict(int)
        self.vocab = set()

    def train(self, documents, labels):
        for doc, label in zip(documents, labels):
            self.class_counts[label] += 1
            words = doc.lower().split()
            for word in words:
                self.word_counts[label][word] += 1
                self.class_word_totals[label] += 1
                self.vocab.add(word)

    def predict(self, document):
        words = document.lower().split()
        total_docs = sum(self.class_counts.values())
        vocab_size = len(self.vocab)
        best_class = None
        best_score = float("-inf")
        for cls in self.class_counts:
            score = math.log(self.class_counts[cls] / total_docs)
            for word in words:
                count = self.word_counts[cls].get(word, 0)
                total = self.class_word_totals[cls]
                score += math.log((count + self.smoothing) / (total + self.smoothing * vocab_size))
            if score > best_score:
                best_score = score
                best_class = cls
        return best_class
```

Xác suất log ngăn hiện tượng tràn dưới. Nhân nhiều xác suất nhỏ tạo ra số quá bé đối với số dấu phẩy động. Cộng xác suất log thì ổn định về mặt số học và tương đương về mặt toán học.

### Bước 3. Huấn luyện trên dữ liệu thư rác

```python
train_docs = [
    "win free money now",
    "free lottery ticket winner",
    "claim your prize today free",
    "urgent offer free cash",
    "congratulations you won free",
    "meeting tomorrow at noon",
    "project update attached",
    "can we schedule a call",
    "quarterly report review",
    "lunch on thursday sounds good",
    "team standup notes attached",
    "please review the pull request",
]

train_labels = [
    "spam", "spam", "spam", "spam", "spam",
    "ham", "ham", "ham", "ham", "ham", "ham", "ham",
]

classifier = NaiveBayes()
classifier.train(train_docs, train_labels)

test_messages = [
    "free money waiting for you",
    "meeting rescheduled to friday",
    "you won a free prize",
    "please review the attached report",
]

for msg in test_messages:
    print(f"  '{msg}' -> {classifier.predict(msg)}")
```

### Bước 4. Xem xét xác suất đã học

```python
def show_top_words(classifier, cls, n=5):
    vocab_size = len(classifier.vocab)
    total = classifier.class_word_totals[cls]
    probs = {}
    for word in classifier.vocab:
        count = classifier.word_counts[cls].get(word, 0)
        probs[word] = (count + classifier.smoothing) / (total + classifier.smoothing * vocab_size)
    sorted_words = sorted(probs.items(), key=lambda x: x[1], reverse=True)
    for word, prob in sorted_words[:n]:
        print(f"    {word}: {prob:.4f}")

print("\nTop spam words:")
show_top_words(classifier, "spam")
print("\nTop ham words:")
show_top_words(classifier, "ham")
```

## Áp dụng

Scikit-learn cung cấp sẵn các bản cài đặt Naive Bayes dùng được ngay cho production:

```python
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.metrics import classification_report

vectorizer = CountVectorizer()
X_train = vectorizer.fit_transform(train_docs)
clf = MultinomialNB()
clf.fit(X_train, train_labels)

X_test = vectorizer.transform(test_messages)
predictions = clf.predict(X_test)
for msg, pred in zip(test_messages, predictions):
    print(f"  '{msg}' -> {pred}")
```

Cùng thuật toán. `CountVectorizer` lo tách token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và dựng từ vựng. `MultinomialNB` lo làm trơn và xác suất log bên trong. Bản tự viết của bạn làm điều tương tự trong 40 dòng.

## Đầu ra của bài

Lớp `NaiveBayes` xây dựng ở đây minh họa toàn bộ pipeline: tách token, ước lượng xác suất với làm trơn Laplace, dự đoán trong miền log. Mã trong `code/bayes.py` chạy trọn vẹn mà không cần thư viện ngoài ngoài thư viện chuẩn của Python.

### Tiên nghiệm liên hợp

Khi tiên nghiệm và hậu nghiệm thuộc cùng một họ phân phối, tiên nghiệm được gọi là "liên hợp". Điều này làm phép cập nhật Bayes gọn gàng về đại số — bạn có hậu nghiệm dạng đóng mà không cần tích phân số.

| Likelihood | Tiên nghiệm liên hợp | Hậu nghiệm | Ví dụ |
|-----------|----------------|-----------|---------|
| Bernoulli | $\text{Beta}(a, b)$ | $\text{Beta}(a + \text{successes}, b + \text{failures})$ | Ước lượng độ lệch của đồng xu |
| Chuẩn (đã biết phương sai) | $\text{Normal}(\mu_0, \sigma_0)$ | Normal(trung bình có trọng số, phương sai nhỏ hơn) | Hiệu chuẩn cảm biến |
| Poisson | $\text{Gamma}(a, b)$ | $\text{Gamma}(a + \text{sum of counts}, b + n)$ | Mô hình hóa tốc độ đến |
| Đa thức | $\text{Dirichlet}(\alpha)$ | $\text{Dirichlet}(\alpha + \text{counts})$ | Mô hình chủ đề, mô hình ngôn ngữ |

Vì sao điều này quan trọng: không có tiên nghiệm liên hợp, bạn cần lấy mẫu Monte Carlo hoặc suy luận biến phân để xấp xỉ hậu nghiệm. Có tiên nghiệm liên hợp, bạn chỉ cần cập nhật hai con số.

Phân phối Beta là tiên nghiệm liên hợp phổ biến nhất trong thực tế. $\text{Beta}(a, b)$ biểu diễn niềm tin của bạn về một tham số xác suất. Trung bình là $ a/(a+b)$. $ a+b$ càng lớn, phân phối càng tập trung (càng tự tin).

Các trường hợp đặc biệt của tiên nghiệm Beta:
- $\text{Beta}(1, 1)$ = phân phối đều. Bạn chưa có ý kiến về tham số.
- $\text{Beta}(10, 10)$ = đỉnh tại 0.5. Bạn tin chắc tham số gần 0.5.
- $\text{Beta}(1, 10)$ = lệch về 0. Bạn tin tham số nhỏ.

Quy tắc cập nhật đơn giản đến mức không thể đơn giản hơn:

```math
\begin{aligned}
\text{Prior:} \quad & \text{Beta}(a, b) \\
\text{Data:} \quad & s \text{ successes}, f \text{ failures} \\
\text{Posterior:} \quad & \text{Beta}(a + s, b + f)
\end{aligned}
```

Không tích phân. Không lấy mẫu. Chỉ cộng.

### Cập nhật Bayes tuần tự

Suy luận Bayes tự nhiên là tuần tự. Hậu nghiệm hôm nay trở thành tiên nghiệm ngày mai. Đó là cách các hệ thống thật học tăng dần mà không phải xử lý lại toàn bộ dữ liệu lịch sử.

Ví dụ cụ thể: ước lượng một đồng xu có công bằng hay không.

**Ngày 1: Chưa có dữ liệu.**
Bắt đầu với $\text{Beta}(1, 1)$ — tiên nghiệm đều. Bạn chưa có ý kiến.
- Trung bình tiên nghiệm: 0.5
- Tiên nghiệm phẳng trên [0, 1]

**Ngày 2: Quan sát 7 ngửa, 3 sấp.**
$\text{Posterior} = \text{Beta}(1 + 7, 1 + 3) = \text{Beta}(8, 4)$
- Trung bình hậu nghiệm: $8/12 = 0.667$
- Bằng chứng cho thấy đồng xu lệch về phía ngửa

**Ngày 3: Quan sát thêm 5 ngửa, 5 sấp.**
Dùng hậu nghiệm hôm qua làm tiên nghiệm hôm nay.
$\text{Posterior} = \text{Beta}(8 + 5, 4 + 5) = \text{Beta}(13, 9)$
- Trung bình hậu nghiệm: $13/22 = 0.591$
- Dữ liệu mới cân bằng kéo ước lượng trở lại gần 0.5

```mermaid
graph TD
    A["Tiên nghiệm Beta(1,1), trung bình 0.50"] -->|"7 ngửa, 3 sấp"| B["Hậu nghiệm Beta(8,4), trung bình 0.67"]
    B -->|"Dùng làm tiên nghiệm mới"| C["Tiên nghiệm Beta(8,4)"]
    C -->|"5 ngửa, 5 sấp"| D["Hậu nghiệm Beta(13,9), trung bình 0.59"]
```

Thứ tự quan sát không quan trọng. Cập nhật $\text{Beta}(1,1)$ với cả 12 ngửa và 8 sấp cùng lúc cho $\text{Beta}(13, 9)$ — cùng kết quả. Cập nhật tuần tự và cập nhật theo lô tương đương về mặt toán học. Nhưng cập nhật tuần tự cho phép ra quyết định ở từng bước mà không phải lưu dữ liệu thô.

Đây là nền tảng của học trực tuyến trong các hệ thống ML production. Lấy mẫu Thompson cho bài toán bandit, hệ thống gợi ý tăng dần, và bộ phát hiện bất thường theo dòng dữ liệu đều dùng mẫu hình này.

### Liên hệ với thử nghiệm A/B

Thử nghiệm A/B thực chất là suy luận Bayes trá hình.

Thiết lập: bạn thử hai màu nút. Biến thể A (xanh dương) và biến thể B (xanh lá). Bạn muốn biết biến thể nào được nhấp nhiều hơn.

Thử nghiệm A/B kiểu Bayes:

1. **Tiên nghiệm.** Bắt đầu với $\text{Beta}(1, 1)$ cho cả hai biến thể. Không thiên vị trước.
2. **Dữ liệu.** Biến thể A: 50 lần nhấp trên 1000 lượt xem. Biến thể B: 65 lần nhấp trên 1000 lượt xem.
3. **Hậu nghiệm.**
   - A: $\text{Beta}(1 + 50, 1 + 950) = \text{Beta}(51, 951)$. Trung bình = 0.051
   - B: $\text{Beta}(1 + 65, 1 + 935) = \text{Beta}(66, 936)$. Trung bình = 0.066
4. **Quyết định.** Tính $P(B > A)$ — xác suất tỷ lệ chuyển đổi thật của B cao hơn của A.

Tính $P(B > A)$ bằng giải tích thì khó. Nhưng Monte Carlo làm nó dễ như trở bàn tay:

```
1. Draw 100,000 samples from Beta(51, 951)  -> samples_A
2. Draw 100,000 samples from Beta(66, 936)  -> samples_B
3. P(B > A) = fraction of samples where B > A
```

Nếu $P(B > A) > 0.95 $, bạn phát hành biến thể B. Nếu nó nằm giữa 0.05 và 0.95, bạn tiếp tục thu thập dữ liệu. Nếu $ P(B > A) < 0.05$, bạn phát hành biến thể A.

Ưu điểm so với thử nghiệm A/B tần suất:
- Bạn nhận được phát biểu xác suất trực tiếp: "có 97% khả năng B tốt hơn"
- Không nhầm lẫn về p-value. Không có lối nói giảm trừ kiểu "không bác bỏ được giả thuyết không".
- Bạn có thể kiểm tra kết quả bất cứ lúc nào mà không làm phồng tỷ lệ dương tính giả (không có "vấn đề nhìn trộm")
- Bạn có thể đưa vào tri thức trước (ví dụ các thử nghiệm trước cho thấy tỷ lệ chuyển đổi thường rơi vào 3-8%)

| Khía cạnh | A/B tần suất | A/B Bayes |
|--------|----------------|--------------|
| Đầu ra | p-value | $P(B > A)$ |
| Cách diễn giải | "Dữ liệu này đáng ngạc nhiên đến đâu nếu A=B?" | "B tốt hơn A có khả năng đến đâu?" |
| Dừng sớm | Làm phồng dương tính giả | An toàn ở bất kỳ thời điểm nào (với tiên nghiệm hợp lý và mô hình được chỉ định đúng) |
| Tri thức trước | Không dùng | Mã hóa thành tiên nghiệm Beta |
| Quy tắc quyết định | $p < 0.05 $ | $ P(B > A) > \text{ngưỡng}$ |

## Bài tập

1. **Nhiều lần xét nghiệm.** Một bệnh nhân xét nghiệm dương tính hai lần với hai xét nghiệm độc lập (cả hai chính xác 99%, tỷ lệ mắc bệnh 1 trên 10.000). $P(\text{sick})$ sau cả hai lần là bao nhiêu? Dùng hậu nghiệm của lần xét nghiệm đầu làm tiên nghiệm cho lần thứ hai.

2. **Tác động của làm trơn.** Chạy bộ phân loại thư rác với các giá trị làm trơn 0.01, 0.1, 1.0 và 10.0. Xác suất của các từ đứng đầu thay đổi thế nào? Điều gì xảy ra với `smoothing=0` và một từ chỉ xuất hiện trong thư thường?

3. **Thêm đặc trưng.** Mở rộng lớp `NaiveBayes` để dùng cả độ dài email (ngắn/dài) như một đặc trưng bên cạnh số lần xuất hiện từ. Ước lượng $P(\text{short} \mid \text{spam})$ và $ P(\text{short} \mid \text{ham})$ từ dữ liệu huấn luyện rồi đưa vào điểm dự đoán.

4. **Tính MAP bằng tay.** Với dữ liệu quan sát (7 ngửa trong 10 lần tung đồng xu), tính ước lượng MAP của độ lệch dùng tiên nghiệm $\text{Beta}(2,2)$. So sánh với ước lượng MLE ($ 7/10$).

### Gợi ý

**Bài 1.** Gọi `bayes` một lần để lấy hậu nghiệm sau xét nghiệm 1, rồi gọi lại với hậu nghiệm đó làm tiên nghiệm. `sequential_bayes(prior, likelihood, false_positive_rate, 2)` phải cho cùng giá trị, gần 0.5.

**Bài 2.** Tạo một `NaiveBayes(smoothing=s)` cho mỗi giá trị, huấn luyện trên cùng dữ liệu, và in `top_words` cho từng mô hình. Với làm trơn bằng 0, một từ không bao giờ xuất hiện trong thư rác nhận xác suất 0, nên log của nó không xác định.

**Bài 3.** Đếm số thư rác và thư thường có độ dài ngắn, chia cho số thư trong mỗi lớp, rồi cộng log của tỷ lệ đó vào điểm trong `predict`. Kiểm tra rằng hai xác suất ngắn và dài của mỗi lớp cộng lại bằng 1.

**Bài 4.** Với tiên nghiệm $\text{Beta}(\alpha, \beta)$, ước lượng MAP là $\frac{h + \alpha - 1}{n + \alpha + \beta - 2}$. Thay $ h = 7 $, $ n = 10$; kết quả phải nằm giữa MLE (0.7) và mode của tiên nghiệm (0.5).

## Thuật ngữ

| Thuật ngữ | Cách hiểu | Ý nghĩa thực sự |
|------|----------------|----------------------|
| Tiên nghiệm | "Phỏng đoán ban đầu của tôi" | $P(\text{hypothesis})$ trước khi quan sát bằng chứng. Trong ML: số hạng chính quy hóa. |
| Likelihood | "Dữ liệu khớp đến đâu" | $P(\text{evidence} \mid \text{hypothesis})$. Xác suất thấy dữ liệu quan sát dưới một giả thuyết cụ thể. |
| Hậu nghiệm | "Niềm tin đã cập nhật của tôi" | $P(\text{hypothesis} \mid \text{evidence})$. Tiên nghiệm nhân likelihood, rồi chuẩn hóa. |
| Bằng chứng | "Hằng số chuẩn hóa" | $P(\text{data})$ trên mọi giả thuyết. Bảo đảm hậu nghiệm cộng lại bằng 1. |
| Naive Bayes | "Bộ phân loại văn bản đơn giản đó" | Bộ phân loại giả định các đặc trưng độc lập theo lớp. Hoạt động tốt dù giả định sai. |
| Làm trơn Laplace | "Làm trơn cộng-một" | Cộng một số đếm nhỏ vào mọi đặc trưng để tránh xác suất 0 do dữ liệu chưa gặp. |
| MLE | "Cứ dùng tần số" | Chọn tham số cực đại hóa $P(\text{data} \mid \text{parameters})$. Không có tiên nghiệm. Có thể quá khớp khi ít dữ liệu. |
| MAP | "MLE kèm tiên nghiệm" | Chọn tham số cực đại hóa $P(\text{data} \mid \text{parameters}) \cdot P(\text{parameters})$. Tương đương MLE có chính quy hóa. |
| Xác suất log | "Làm việc trong miền log" | Dùng $\log(P)$ thay cho $ P$ để tránh tràn dưới số dấu phẩy động khi nhân nhiều số nhỏ. |
| Dương tính giả | "Báo động nhầm" | Xét nghiệm nói dương tính nhưng trạng thái thật là âm tính. Là thủ phạm của ngộ nhận tỷ lệ nền. |

## Đọc thêm

- [3Blue1Brown: Bayes' theorem](https://www.youtube.com/watch?v=HZGCoVF3YvM) — giải thích trực quan với ví dụ xét nghiệm y tế
- [Stanford CS229: Generative Learning Algorithms](https://cs229.stanford.edu/main_notes.pdf) — Naive Bayes và mối liên hệ với các mô hình phân biệt
- [Think Bayes](https://greenteapress.com/wp/think-bayes/) — sách miễn phí, thống kê Bayes với mã Python
- [scikit-learn Naive Bayes](https://scikit-learn.org/stable/modules/naive_bayes.html) — các bản cài đặt production và khi nào nên dùng từng biến thể

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/probability-and-distributions) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/optimization)
