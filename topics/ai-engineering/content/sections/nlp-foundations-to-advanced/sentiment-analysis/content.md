---
schema: 1
id: sentiment-analysis
legacyId: phase-05-nlp-foundations-to-advanced/05-sentiment-analysis
title: Phân tích cảm xúc
order: 5
numLabel: "05"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 05, bài 02 và Phase 02, bài 14
summary: Cảm xúc là bài thử điển hình để thấy thế mạnh và điểm yếu của phân loại
  văn bản cổ điển.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/05-sentiment-analysis/docs/en.md
---

## Vấn đề

`The food was not great.` mang cảm xúc tiêu cực dù có từ `great`. Phủ định làm đổi nghĩa, mỉa mai có thể đảo sắc thái, `not bad at all` có thể mang ý tích cực, emoji đôi lúc mạnh hơn phần chữ và `tight` mang sắc thái khác giữa bài nhạc và thời trang. Ta xây baseline Naive Bayes, hồi quy logistic và xem lỗi trong triển khai.

Phân tích cảm xúc trở thành bài tập kinh điển vì mỗi tình huống tưởng đơn giản lại dẫn đến một trường hợp khó. Khi biết baseline sai theo cách nào, ta hiểu vì sao cần thêm đặc trưng hay thay mô hình. Ứng dụng có yêu cầu kiểm soát triển khai còn cần chỉ rõ loại lỗi nào được chấp nhận và loại nào cần đọc lại.

## Khái niệm

1. **Biểu diễn.** Chuyển văn bản thành BoW, TF-IDF hoặc n-gram.
2. **Phân loại.** Học Naive Bayes, logistic hoặc SVM từ nhãn.

Naive Bayes giả định các đặc trưng độc lập có điều kiện theo lớp. Ước lượng $P(w\mid\text{dương})$ và $ P(w\mid\text{âm})$ từ số đếm rồi kết hợp xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* khi suy luận. Với dữ liệu vừa và vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* thưa, chiều tín hiệu của mỗi từ thường đã hữu ích. Logistic học trực tiếp trọng số có dấu; bigram `not good` có thể mang trọng số âm. Cả hai cần đặc trưng đủ để thấy cụm phủ định.

![Trọng số minh họa của bigram “not good” lấn át điểm dương từ “good”.](assets/sentiment-logits.png)

*Trọng số minh họa của bigram “not good” lấn át điểm dương từ “good”.*

## Thực hành

### Bước 1. Tập dữ liệu nhỏ

```python
POSITIVE = [
    "absolutely loved this movie",
    "beautiful cinematography and a great story",
    "one of the best films of the year",
    "brilliant acting from the lead",
    "heartwarming and funny",
]

NEGATIVE = [
    "boring and far too long",
    "not worth your time",
    "the plot made no sense",
    "terrible acting, awful script",
    "i want my two hours back",
]
```

Tập nhỏ có chủ đích; IMDb, SST-2, Yelp Polarity có hàng nghìn đến hàng chục nghìn ví dụ và dùng cùng nguyên tắc.

### Bước 2. Multinomial Naive Bayes

```python
import math
from collections import Counter


def train_nb(docs_by_class, vocab, alpha=1.0):
    class_priors = {}
    class_word_probs = {}
    total_docs = sum(len(d) for d in docs_by_class.values())

    for cls, docs in docs_by_class.items():
        class_priors[cls] = len(docs) / total_docs
        counts = Counter()
        for doc in docs:
            for token in doc:
                counts[token] += 1
        total = sum(counts.values()) + alpha * len(vocab)
        class_word_probs[cls] = {
            w: (counts[w] + alpha) / total for w in vocab
        }
    return class_priors, class_word_probs


def predict_nb(doc, class_priors, class_word_probs):
    scores = {}
    for cls in class_priors:
        s = math.log(class_priors[cls])
        for token in doc:
            if token in class_word_probs[cls]:
                s += math.log(class_word_probs[cls][token])
        scores[cls] = s
    return max(scores, key=scores.get)
```

Cộng $\alpha $ để tránh xác suất bằng 0 và log âm vô hạn. Laplace dùng $\alpha=1 $; có thể thử $\alpha=0,01$.

### Bước 3. Tự viết logistic regression

```python
import numpy as np


def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -20, 20)))


def train_lr(X, y, epochs=500, lr=0.05, l2=0.01):
    n_features = X.shape[1]
    w = np.zeros(n_features)
    b = 0.0
    for _ in range(epochs):
        logits = X @ w + b
        preds = sigmoid(logits)
        err = preds - y
        grad_w = X.T @ err / len(y) + l2 * w
        grad_b = err.mean()
        w -= lr * grad_w
        b -= lr * grad_b
    return w, b


def predict_lr(X, w, b):
    return (sigmoid(X @ w + b) >= 0.5).astype(int)
```

L2 giảm ghi nhớ các mẫu hiếm. Thử 0,01 rồi chỉnh theo tập xác thực.

### Bước 4. Phủ định

BoW chỉ thấy `not` và `good` tách rời. Bigram giúp phân biệt `not good` và `not bad`. Một cách khác là đặt `NOT_` cho các token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* sau từ phủ định đến dấu câu kế tiếp.

```python
NEGATION_WORDS = {"not", "no", "never", "nor", "none", "nothing", "neither"}
NEGATION_TERMINATORS = {".", "!", "?", ",", ";"}


def apply_negation(tokens):
    out = []
    negate = False
    for token in tokens:
        if token in NEGATION_TERMINATORS:
            negate = False
            out.append(token)
            continue
        if token in NEGATION_WORDS:
            negate = True
            out.append(token)
            continue
        out.append(f"NOT_{token}" if negate else token)
    return out
```

```python
>>> apply_negation(["not", "good", "at", "all", ".", "but", "funny"])
['not', 'NOT_good', 'NOT_at', 'NOT_all', '.', 'but', 'funny']
```

`good` và `NOT_good` trở thành hai đặc trưng có thể mang trọng số trái dấu.

Cặp đặc trưng `not_good` và `not_bad` cho bộ học hai tín hiệu riêng biệt. Trong bộ phân loại BoW, hướng tác động của riêng từ `not` lại phụ thuộc vào cách các trường hợp đó phân bố trong dữ liệu. Đánh dấu phạm vi phủ định là phương án tiền xử lý nhẹ khi chưa có bigram và có thể kiểm tra cải thiện trên cùng benchmark.

### Bước 5. Đánh giá

Accuracy riêng lẻ dễ đánh lừa khi một lớp chiếm ưu thế. Kho cảm xúc có thể có 70–80% ví dụ cùng cực tính. Một bộ phân loại luôn đoán lớp đó có thể đạt 80% accuracy dù bỏ qua toàn bộ lớp còn lại. Báo các kết quả sau.

- **Precision và recall theo từng lớp.** Tính một cặp cho mỗi lớp và có thể lấy macro-average để các lớp đóng góp như nhau.
- **Macro-F1.** Lấy trung bình F1 của từng lớp với trọng số bằng nhau. Dùng làm chỉ số chính khi dữ liệu lệch lớp.
- **Weighted-F1.** Tính trung bình với trọng số theo số mẫu của lớp. Báo kèm macro-F1 khi độ mất cân bằng có ý nghĩa đối với ứng dụng.
- **Ma trận *(chú thích: bảng số xếp theo hàng và cột)* nhầm lẫn.** Xem số đếm thô trước khi tin vào một chỉ số gộp để biết mô hình đang nhầm những cặp lớp nào.
- **Mẫu lỗi theo lớp.** Lấy năm dự đoán sai từ mỗi lớp và đọc nội dung để chẩn đoán.

Với độ lệch vượt 95:5, nên báo AUROC và AUPRC. AUPRC nhạy hơn với hiệu suất trên lớp thiểu số, vốn thường là lớp cần tìm trong dò spam, gian lận hoặc sắc thái hiếm. Micro-F1 trên bài lệch lớp dễ bị lớp đông chi phối. Macro-F1 cho thấy rõ hơn hiệu suất của lớp ít mẫu.

```python
def evaluate(y_true, y_pred):
    tp = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 1)
    fp = sum(1 for t, p in zip(y_true, y_pred) if t == 0 and p == 1)
    fn = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 0)
    tn = sum(1 for t, p in zip(y_true, y_pred) if t == 0 and p == 0)
    precision = tp / (tp + fp) if tp + fp else 0
    recall = tp / (tp + fn) if tp + fn else 0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0
    return {"tp": tp, "fp": fp, "tn": tn, "fn": fn, "precision": precision, "recall": recall, "f1": f1}
```

## Áp dụng

```python
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

pipe = Pipeline([
    ("tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True, stop_words=None)),
    ("clf", LogisticRegression(C=1.0, max_iter=1000)),
])
pipe.fit(X_train, y_train)
print(pipe.score(X_test, y_test))
```

`stop_words=None` giữ phủ định, `ngram_range=(1,2)` thêm bigram có dấu cách, `sublinear_tf=True` giảm ảnh hưởng của từ lặp. Bài gốc dùng mức 75% và 85% SST-2 để minh họa khác biệt có thể có giữa hai cấu hình.

### Khi thử transformer

Mỉa mai, bài dài đổi sắc thái giữa chừng, cảm xúc theo khía cạnh như “camera tốt nhưng pin tệ”, hoặc chuyển ngôn ngữ ít tài nguyên cần ngữ cảnh sâu hơn. Có thể dùng multilingual BERT để dựng mốc zero-shot khi checkpoint đã học tác vụ. Với tác vụ đơn giản, bắt đầu từ TF-IDF, bigram và xử lý phủ định.

### Tái lập kết quả

Tách tập, tokenizer *(chú thích: công cụ chia văn bản thành token)* và tiền xử lý quyết định ý nghĩa của accuracy. Hãy chạy baseline trên cùng pipeline trước khi so chênh lệch với mô hình mới.

## Đầu ra của bài

Lưu tại `outputs/prompt-sentiment-baseline.md`.

```markdown
---
name: sentiment-baseline
description: Thiết kế baseline phân tích cảm xúc cho một tập dữ liệu.
phase: 5
lesson: 05
---

Dựa trên miền, ngôn ngữ, kích thước, độ chi tiết nhãn và độ trễ:
1. Chọn tokenizer, n-gram, stopword và cách xử lý phủ định.
2. Dùng Naive Bayes làm mốc, logistic cho pipeline tuyến tính. Thử transformer khi cần mỉa mai, khía cạnh hay chuyển ngôn ngữ.
3. Báo precision, recall, F1, ma trận nhầm lẫn và lỗi từng lớp.
4. Chọn một dấu hiệu theo dõi khi chạy, chẳng hạn trôi miền hoặc mỉa mai.
Giữ stopword mang phủ định. Khi lệch lớp, bổ sung macro-F1. Cân nhắc fastText hay transformer cho hình thái phong phú.
```

## Bài tập

1. **Dễ.** Chèn `apply_negation` vào pipeline scikit-learn. Đo chênh F1 trên tập cảm xúc nhỏ.
2. **Vừa.** Dùng `class_weight="balanced"` hoặc tự suy gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* có trọng số, rồi đo ảnh hưởng với lệch lớp 90:10 tổng hợp.
3. **Khó.** Huấn luyện bộ dò mỉa mai thứ hai trên phần dư của mô hình cảm xúc. Ghi thiết lập và nêu rõ nếu accuracy dưới mức ngẫu nhiên, khoảng 50% với hai lớp cân bằng.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Polarity | Nhãn dương, âm và tùy chọn trung tính hay thang sao |
| Cảm xúc theo khía cạnh | Gán sắc thái riêng cho từng thuộc tính hoặc thực thể |
| Phạm vi phủ định | Đánh dấu token sau phủ định tới dấu câu |
| Laplace smoothing | Cộng 1 để xác suất không bằng 0 |
| L2 | Phạt bình phương trọng số |

## Đọc thêm

- [Pang and Lee (2008). Opinion Mining and Sentiment Analysis](https://www.cs.cornell.edu/home/llee/opinion-mining-sentiment-analysis-survey.html) · Khảo sát nền tảng về khai thác ý kiến.  
- [Wang and Manning (2012). Baselines and Bigrams: Simple, Good Sentiment and Topic Classification](https://aclanthology.org/P12-2018/) · Baseline bigram và Naive Bayes.  
- [scikit-learn text feature extraction docs](https://scikit-learn.org/stable/modules/feature_extraction.html#text-feature-extraction) · Các tham số vector hóa văn bản.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/glove-fasttext-subword) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/named-entity-recognition)
