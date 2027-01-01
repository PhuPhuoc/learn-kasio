---
schema: 1
id: logistic-regression
legacyId: phase-02-ml-fundamentals/03-logistic-regression
title: Hồi quy logistic
order: 3
numLabel: "03"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 2, bài 1-2 (Học máy là gì, Hồi quy tuyến tính)
summary: Hồi quy logistic uốn một đường thẳng thành đường cong chữ S để trả lời
  các câu hỏi có/không bằng xác suất.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/03-logistic-regression/docs/en.md
---

## Mục tiêu học tập

- Triển khai hồi quy logistic từ đầu bằng hàm sigmoid và hàm mất mát *(chú thích: con số đo dự đoán sai bao nhiêu (loss))* binary cross-entropy
- Tính và diễn giải precision, recall, điểm F1 và ma trận *(chú thích: bảng số xếp theo hàng và cột)* nhầm lẫn cho phân loại nhị phân
- Giải thích vì sao MSE thất bại với phân loại và vì sao binary cross-entropy tạo ra bề mặt chi phí lồi
- Xây dựng mô hình hồi quy softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* cho phân loại đa lớp và đánh giá các đánh đổi khi tinh chỉnh ngưỡng

## Vấn đề

Bạn muốn dự đoán một khối u là ác tính hay lành tính dựa trên kích thước của nó. Bạn thử hồi quy tuyến tính. Nó xuất ra những con số như 0.3 hoặc 1.7 hoặc -0.5. Những con số đó có nghĩa gì? 1.7 có phải là “rất ác tính” không? -0.5 có phải là “rất lành tính” không? Hồi quy tuyến tính xuất ra các số không bị chặn. Phân loại cần xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* bị chặn giữa 0 và 1, và một quyết định rõ ràng: có hoặc không.

Hồi quy logistic giải quyết điều này. Nó lấy cùng tổ hợp tuyến tính ($wx + b$) và đưa qua hàm sigmoid, hàm này nén mọi số vào khoảng (0, 1). Đầu ra là một xác suất. Bạn đặt một ngưỡng (thường là 0.5) và đưa ra quyết định.

Đây là một trong những thuật toán được dùng rộng rãi nhất trong thực tế. Dù có tên là hồi quy, hồi quy logistic là thuật toán phân loại, không phải thuật toán hồi quy. Cái tên đến từ hàm logistic (sigmoid) mà nó sử dụng.

## Khái niệm

### Vì sao hồi quy tuyến tính thất bại với phân loại

Hãy tưởng tượng dự đoán đỗ/trượt (1/0) dựa trên số giờ học. Hồi quy tuyến tính khớp một đường thẳng qua dữ liệu:

```
hours:  1   2   3   4   5   6   7   8   9   10
actual: 0   0   0   0   1   1   1   1   1   1
```

Một đường khớp tuyến tính có thể tạo ra các dự đoán như -0.2 tại giờ thứ 1 và 1.3 tại giờ thứ 10. Những giá trị này không phải xác suất. Chúng nhỏ hơn 0 và lớn hơn 1. Tệ hơn, một điểm ngoại lệ duy nhất (một người học 50 giờ) sẽ kéo toàn bộ đường thẳng, làm thay đổi dự đoán cho mọi người.

Phân loại cần một hàm:
- Xuất ra các giá trị giữa 0 và 1 (xác suất)
- Tạo ra một chuyển tiếp sắc nét (một ranh giới quyết định)
- Không bị bóp méo bởi các điểm ngoại lệ ở xa ranh giới

### Hàm sigmoid

Hàm sigmoid làm đúng việc này:

```math
\sigma(z) = \frac{1}{1 + e^{-z}}
```

Các tính chất:
- Khi $z $ lớn và dương, $\sigma(z)$ tiến tới 1
- Khi $z $ lớn và âm, $\sigma(z)$ tiến tới 0
- Khi $z = 0 $, $\sigma(z) = 0.5$
- Đầu ra luôn nằm giữa 0 và 1
- Hàm trơn và khả vi ở mọi nơi

Đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)* có một dạng thuận tiện: $\sigma'(z) = \sigma(z) (1 - \sigma(z))$. Điều này giúp việc tính gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* trở nên hiệu quả.

### Hồi quy logistic = Mô hình tuyến tính + Sigmoid

Mô hình tính $z = wx + b$ (giống hồi quy tuyến tính), sau đó áp dụng sigmoid:

```mermaid
flowchart LR
    X[Input features x] --> L["Linear: z = wx + b"]
    L --> S["Sigmoid: p = 1/(1+e^-z)"]
    S --> D{"p >= 0.5?"}
    D -->|Yes| P[Predict 1]
    D -->|No| N[Predict 0]
```

Đầu ra $p $ được diễn giải là $ P(y=1 \mid x)$, xác suất mà đầu vào thuộc lớp 1. Ranh giới quyết định là nơi $ wx + b = 0$, làm cho sigmoid xuất ra đúng 0.5.

### Hàm mất mát binary cross-entropy

Bạn không thể dùng MSE cho hồi quy logistic. MSE kết hợp với sigmoid tạo ra một bề mặt chi phí không lồi với nhiều cực tiểu cục bộ. Thay vào đó, hãy dùng binary cross-entropy (log loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*):

```math
\text{Loss} = -\frac{1}{n} \sum \left( y \log(p) + (1-y) \log(1-p) \right)
```

Vì sao công thức này hiệu quả:
- Khi $y=1 $ và $ p $ gần bằng 1: $\log(1) = 0$, nên mất mát gần 0 (dự đoán đúng, chi phí thấp)
- Khi $y=1 $ và $ p $ gần bằng 0: $\log(0)$ tiến tới âm vô cực, nên mất mát rất lớn (dự đoán sai, chi phí cao)
- Khi $y=0 $ và $ p $ gần bằng 0: $\log(1) = 0$, nên mất mát gần 0 (dự đoán đúng, chi phí thấp)
- Khi $y=0 $ và $ p $ gần bằng 1: $\log(0)$ tiến tới âm vô cực, nên mất mát rất lớn (dự đoán sai, chi phí cao)

Hàm mất mát này lồi đối với hồi quy logistic, nên mọi cực tiểu cục bộ đều là cực tiểu toàn cục và hạ gradient không thể bị mắc kẹt ở một cực tiểu xấu. Trên dữ liệu có thể tách hoàn toàn, mất mát tiếp tục giảm khi trọng số lớn lên, nên không tồn tại cực tiểu hữu hạn; chính quy hóa *(chú thích: thêm hình phạt để giảm quá khớp)* L2 khắc phục điều này và làm cho cực tiểu trở nên duy nhất.

### Hạ gradient cho hồi quy logistic

Các gradient của binary cross-entropy với sigmoid có dạng rất gọn:

```math
\begin{aligned}
\frac{\partial L}{\partial w} &= \frac{1}{n} \sum (p - y) \, x \\
\frac{\partial L}{\partial b} &= \frac{1}{n} \sum (p - y)
\end{aligned}
```

Chúng trông giống hệt các gradient của hồi quy tuyến tính. Sự khác biệt là $p = \sigma(wx + b)$ thay vì $ p = wx + b$. Sigmoid đưa vào tính phi tuyến, nhưng quy tắc cập nhật gradient vẫn giữ nguyên.

```mermaid
flowchart TD
    A[Initialize w=0, b=0] --> B[Forward pass: z = wx+b, p = sigmoid z]
    B --> C[Compute loss: binary cross-entropy]
    C --> D["Compute gradients: dw = (1/n) * sum((p-y)*x)"]
    D --> E[Update: w = w - lr*dw, b = b - lr*db]
    E --> F{Converged?}
    F -->|No| B
    F -->|Yes| G[Model trained]
```

### Ranh giới quyết định

Với đầu vào 2D (hai đặc trưng), ranh giới quyết định là đường thẳng tại đó:

```math
w_1 x_1 + w_2 x_2 + b = 0
```

Các điểm ở một phía được phân loại là 1, các điểm ở phía kia được phân loại là 0. Hồi quy logistic luôn tạo ra một ranh giới quyết định tuyến tính. Nếu bạn cần một ranh giới cong, bạn hoặc thêm các đặc trưng đa thức, hoặc dùng một mô hình phi tuyến.

### Phân loại đa lớp với softmax

Hồi quy logistic nhị phân xử lý hai lớp. Với $k$ lớp, hãy dùng hàm softmax:

```math
\text{softmax}(z_i) = \frac{e^{z_i}}{\sum_j e^{z_j}}
```

Mỗi lớp có vector trọng số riêng của nó. Mô hình tính một điểm số $z_i$ cho mỗi lớp, sau đó softmax chuyển các điểm số thành xác suất có tổng bằng 1. Lớp được dự đoán là lớp có xác suất cao nhất.

Hàm mất mát trở thành categorical cross-entropy:

```math
\text{Loss} = -\frac{1}{n} \sum \sum_k y_k \log(p_k)
```

trong đó $y_k$ bằng 1 cho lớp đúng và bằng 0 cho tất cả các lớp khác (mã hóa one-hot).

### Các chỉ số đánh giá

Chỉ riêng độ chính xác là không đủ. Với một tập dữ liệu có 95% mẫu âm và 5% mẫu dương, một mô hình luôn dự đoán âm sẽ đạt độ chính xác 95% nhưng vô dụng.

**Ma trận nhầm lẫn**:

| | Dự đoán dương | Dự đoán âm |
|---|---|---|
| Thực tế dương | Dương tính đúng (TP) | Âm tính giả (FN) |
| Thực tế âm | Dương tính giả (FP) | Âm tính đúng (TN) |

**Precision**: Trong tất cả các mẫu được dự đoán là dương, có bao nhiêu mẫu thực sự dương?
```math
\text{Precision} = \frac{TP}{TP + FP}
```

**Recall** (Độ nhạy): Trong tất cả các mẫu thực sự dương, chúng ta đã bắt được bao nhiêu?
```math
\text{Recall} = \frac{TP}{TP + FN}
```

**Điểm F1**: Trung bình điều hòa của precision và recall. Cân bằng cả hai chỉ số.
```math
F_1 = 2 \cdot \frac{\text{Precision} \cdot \text{Recall}}{\text{Precision} + \text{Recall}}
```

Khi nào nên ưu tiên:
- **Precision**: khi dương tính giả tốn kém (bộ lọc thư rác, bạn không muốn chặn email hợp lệ)
- **Recall**: khi âm tính giả tốn kém (sàng lọc ung thư, bạn không muốn bỏ lỡ một khối u)
- **F1**: khi bạn cần một chỉ số cân bằng duy nhất

![Sơ đồ minh họa](assets/logistic-sigmoid.png)

## Tự xây dựng

### Bước 1: Hàm sigmoid và sinh dữ liệu

```python
import random
import math

def sigmoid(z):
    z = max(-500, min(500, z))
    return 1.0 / (1.0 + math.exp(-z))


random.seed(42)
N = 200
X = []
y = []

for _ in range(N // 2):
    X.append([random.gauss(2, 1), random.gauss(2, 1)])
    y.append(0)

for _ in range(N // 2):
    X.append([random.gauss(5, 1), random.gauss(5, 1)])
    y.append(1)

combined = list(zip(X, y))
random.shuffle(combined)
X, y = zip(*combined)
X = list(X)
y = list(y)

print(f"Generated {N} samples (2 classes, 2 features)")
print(f"Class 0 center: (2, 2), Class 1 center: (5, 5)")
print(f"First 5 samples:")
for i in range(5):
    print(f"  Features: [{X[i][0]:.2f}, {X[i][1]:.2f}], Label: {y[i]}")
```

### Bước 2: Hồi quy logistic từ đầu

```python
class LogisticRegression:
    def __init__(self, n_features, learning_rate=0.01):
        self.weights = [0.0] * n_features
        self.bias = 0.0
        self.lr = learning_rate
        self.loss_history = []

    def predict_proba(self, x):
        z = sum(w * xi for w, xi in zip(self.weights, x)) + self.bias
        return sigmoid(z)

    def predict(self, x, threshold=0.5):
        return 1 if self.predict_proba(x) >= threshold else 0

    def compute_loss(self, X, y):
        n = len(y)
        total = 0.0
        for i in range(n):
            p = self.predict_proba(X[i])
            p = max(1e-15, min(1 - 1e-15, p))
            total += y[i] * math.log(p) + (1 - y[i]) * math.log(1 - p)
        return -total / n

    def fit(self, X, y, epochs=1000, print_every=200):
        n = len(y)
        n_features = len(X[0])
        for epoch in range(epochs):
            dw = [0.0] * n_features
            db = 0.0
            for i in range(n):
                p = self.predict_proba(X[i])
                error = p - y[i]
                for j in range(n_features):
                    dw[j] += error * X[i][j]
                db += error
            for j in range(n_features):
                self.weights[j] -= self.lr * (dw[j] / n)
            self.bias -= self.lr * (db / n)
            loss = self.compute_loss(X, y)
            self.loss_history.append(loss)
            if epoch % print_every == 0:
                print(f"  Epoch {epoch:4d} | Loss: {loss:.4f} | w: [{self.weights[0]:.3f}, {self.weights[1]:.3f}] | b: {self.bias:.3f}")
        return self

    def accuracy(self, X, y):
        correct = sum(1 for i in range(len(y)) if self.predict(X[i]) == y[i])
        return correct / len(y)


split = int(0.8 * N)
X_train, X_test = X[:split], X[split:]
y_train, y_test = y[:split], y[split:]

print("\n=== Training Logistic Regression ===")
model = LogisticRegression(n_features=2, learning_rate=0.1)
model.fit(X_train, y_train, epochs=1000, print_every=200)

print(f"\nTrain accuracy: {model.accuracy(X_train, y_train):.4f}")
print(f"Test accuracy:  {model.accuracy(X_test, y_test):.4f}")
print(f"Weights: [{model.weights[0]:.4f}, {model.weights[1]:.4f}]")
print(f"Bias: {model.bias:.4f}")
```

### Bước 3: Ma trận nhầm lẫn và các chỉ số từ đầu

```python
class ClassificationMetrics:
    def __init__(self, y_true, y_pred):
        self.tp = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 1)
        self.tn = sum(1 for t, p in zip(y_true, y_pred) if t == 0 and p == 0)
        self.fp = sum(1 for t, p in zip(y_true, y_pred) if t == 0 and p == 1)
        self.fn = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 0)

    def accuracy(self):
        total = self.tp + self.tn + self.fp + self.fn
        return (self.tp + self.tn) / total if total > 0 else 0

    def precision(self):
        denom = self.tp + self.fp
        return self.tp / denom if denom > 0 else 0

    def recall(self):
        denom = self.tp + self.fn
        return self.tp / denom if denom > 0 else 0

    def f1(self):
        p = self.precision()
        r = self.recall()
        return 2 * p * r / (p + r) if (p + r) > 0 else 0

    def print_confusion_matrix(self):
        print(f"\n  Confusion Matrix:")
        print(f"                  Predicted")
        print(f"                  Pos   Neg")
        print(f"  Actual Pos     {self.tp:4d}  {self.fn:4d}")
        print(f"  Actual Neg     {self.fp:4d}  {self.tn:4d}")

    def print_report(self):
        self.print_confusion_matrix()
        print(f"\n  Accuracy:  {self.accuracy():.4f}")
        print(f"  Precision: {self.precision():.4f}")
        print(f"  Recall:    {self.recall():.4f}")
        print(f"  F1 Score:  {self.f1():.4f}")


y_pred_test = [model.predict(x) for x in X_test]
print("\n=== Classification Report (Test Set) ===")
metrics = ClassificationMetrics(y_test, y_pred_test)
metrics.print_report()
```

### Bước 4: Phân tích ranh giới quyết định

```python
print("\n=== Decision Boundary ===")
w1, w2 = model.weights
b = model.bias
print(f"Decision boundary: {w1:.4f}*x1 + {w2:.4f}*x2 + {b:.4f} = 0")
if abs(w2) > 1e-10:
    print(f"Solved for x2:     x2 = {-w1/w2:.4f}*x1 + {-b/w2:.4f}")

print("\nSample predictions near the boundary:")
test_points = [
    [3.0, 3.0],
    [3.5, 3.5],
    [4.0, 4.0],
    [2.5, 2.5],
    [5.0, 5.0],
]
for point in test_points:
    prob = model.predict_proba(point)
    pred = model.predict(point)
    print(f"  [{point[0]}, {point[1]}] -> prob={prob:.4f}, class={pred}")
```

### Bước 5: Phân loại đa lớp với softmax

```python
class SoftmaxRegression:
    def __init__(self, n_features, n_classes, learning_rate=0.01):
        self.n_features = n_features
        self.n_classes = n_classes
        self.lr = learning_rate
        self.weights = [[0.0] * n_features for _ in range(n_classes)]
        self.biases = [0.0] * n_classes

    def softmax(self, scores):
        max_score = max(scores)
        exp_scores = [math.exp(s - max_score) for s in scores]
        total = sum(exp_scores)
        return [e / total for e in exp_scores]

    def predict_proba(self, x):
        scores = [
            sum(self.weights[k][j] * x[j] for j in range(self.n_features)) + self.biases[k]
            for k in range(self.n_classes)
        ]
        return self.softmax(scores)

    def predict(self, x):
        probs = self.predict_proba(x)
        return probs.index(max(probs))

    def fit(self, X, y, epochs=1000, print_every=200):
        n = len(y)
        for epoch in range(epochs):
            grad_w = [[0.0] * self.n_features for _ in range(self.n_classes)]
            grad_b = [0.0] * self.n_classes
            total_loss = 0.0
            for i in range(n):
                probs = self.predict_proba(X[i])
                for k in range(self.n_classes):
                    target = 1.0 if y[i] == k else 0.0
                    error = probs[k] - target
                    for j in range(self.n_features):
                        grad_w[k][j] += error * X[i][j]
                    grad_b[k] += error
                true_prob = max(probs[y[i]], 1e-15)
                total_loss -= math.log(true_prob)
            for k in range(self.n_classes):
                for j in range(self.n_features):
                    self.weights[k][j] -= self.lr * (grad_w[k][j] / n)
                self.biases[k] -= self.lr * (grad_b[k] / n)
            if epoch % print_every == 0:
                print(f"  Epoch {epoch:4d} | Loss: {total_loss / n:.4f}")
        return self

    def accuracy(self, X, y):
        correct = sum(1 for i in range(len(y)) if self.predict(X[i]) == y[i])
        return correct / len(y)


random.seed(42)
X_3class = []
y_3class = []

centers = [(1, 1), (5, 1), (3, 5)]
for label, (cx, cy) in enumerate(centers):
    for _ in range(50):
        X_3class.append([random.gauss(cx, 0.8), random.gauss(cy, 0.8)])
        y_3class.append(label)

combined = list(zip(X_3class, y_3class))
random.shuffle(combined)
X_3class, y_3class = zip(*combined)
X_3class = list(X_3class)
y_3class = list(y_3class)

split_3 = int(0.8 * len(X_3class))
X_train_3 = X_3class[:split_3]
y_train_3 = y_3class[:split_3]
X_test_3 = X_3class[split_3:]
y_test_3 = y_3class[split_3:]

print("\n=== Multi-class Softmax Regression (3 classes) ===")
softmax_model = SoftmaxRegression(n_features=2, n_classes=3, learning_rate=0.1)
softmax_model.fit(X_train_3, y_train_3, epochs=1000, print_every=200)
print(f"\nTrain accuracy: {softmax_model.accuracy(X_train_3, y_train_3):.4f}")
print(f"Test accuracy:  {softmax_model.accuracy(X_test_3, y_test_3):.4f}")

print("\nSample predictions:")
for i in range(5):
    probs = softmax_model.predict_proba(X_test_3[i])
    pred = softmax_model.predict(X_test_3[i])
    print(f"  True: {y_test_3[i]}, Predicted: {pred}, Probs: [{', '.join(f'{p:.3f}' for p in probs)}]")
```

### Bước 6: Tinh chỉnh ngưỡng

```python
print("\n=== Threshold Tuning ===")
print("Default threshold: 0.5. Adjusting the threshold trades precision for recall.\n")

thresholds = [0.3, 0.4, 0.5, 0.6, 0.7]
print(f"{'Threshold':>10} {'Accuracy':>10} {'Precision':>10} {'Recall':>10} {'F1':>10}")
print("-" * 52)

for t in thresholds:
    y_pred_t = [1 if model.predict_proba(x) >= t else 0 for x in X_test]
    m = ClassificationMetrics(y_test, y_pred_t)
    print(f"{t:>10.1f} {m.accuracy():>10.4f} {m.precision():>10.4f} {m.recall():>10.4f} {m.f1():>10.4f}")
```

## Áp dụng

Bây giờ hãy làm điều tương tự với scikit-learn.

```python
from sklearn.linear_model import LogisticRegression as SklearnLR
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score
from sklearn.metrics import confusion_matrix, classification_report
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
import numpy as np

np.random.seed(42)
X_0 = np.random.randn(100, 2) + [2, 2]
X_1 = np.random.randn(100, 2) + [5, 5]
X_sk = np.vstack([X_0, X_1])
y_sk = np.array([0] * 100 + [1] * 100)

X_tr, X_te, y_tr, y_te = train_test_split(X_sk, y_sk, test_size=0.2, random_state=42)

scaler = StandardScaler()
X_tr_sc = scaler.fit_transform(X_tr)
X_te_sc = scaler.transform(X_te)

lr = SklearnLR()
lr.fit(X_tr_sc, y_tr)
y_pred = lr.predict(X_te_sc)

print("=== Scikit-learn Logistic Regression ===")
print(f"Accuracy:  {accuracy_score(y_te, y_pred):.4f}")
print(f"Precision: {precision_score(y_te, y_pred):.4f}")
print(f"Recall:    {recall_score(y_te, y_pred):.4f}")
print(f"F1:        {f1_score(y_te, y_pred):.4f}")
print(f"\nConfusion Matrix:\n{confusion_matrix(y_te, y_pred)}")
print(f"\nClassification Report:\n{classification_report(y_te, y_pred)}")
```

Bản triển khai từ đầu của bạn tạo ra cùng ranh giới quyết định và các chỉ số. Scikit-learn bổ sung các tùy chọn bộ giải (liblinear, lbfgs, saga), chính quy hóa tự động, các chiến lược đa lớp (one-vs-rest, multinomial), và các tối ưu hóa ổn định số.

## Đầu ra của bài

Bài học này tạo ra:
- `code/logistic_regression.py` - hồi quy logistic từ đầu kèm các chỉ số

## Bài tập

1. Tạo một tập dữ liệu KHÔNG thể tách tuyến tính (ví dụ, hai đường tròn đồng tâm). Huấn luyện hồi quy logistic và quan sát sự thất bại của nó. Sau đó thêm các đặc trưng đa thức ($x_1^2, x_2^2, x_1 x_2$) và huấn luyện lại. Chứng minh rằng độ chính xác được cải thiện.
2. Triển khai một ma trận nhầm lẫn đa lớp cho mô hình softmax 3 lớp. Tính precision và recall theo từng lớp. Lớp nào khó phân loại nhất?
3. Xây dựng một đường cong ROC từ đầu. Với 100 giá trị ngưỡng từ 0 đến 1, tính tỷ lệ dương tính đúng và tỷ lệ dương tính giả. Tính AUC (diện tích dưới đường cong) bằng quy tắc hình thang.

## Thuật ngữ chính

| Thuật ngữ | Mọi người thường nói | Ý nghĩa thực sự |
|------|----------------|----------------------|
| Hồi quy logistic | “Hồi quy dùng cho phân loại” | Một mô hình tuyến tính theo sau bởi hàm sigmoid, xuất ra xác suất của các lớp |
| Hàm sigmoid | “Đường cong chữ S” | Hàm $1/(1+e^{-z})$ ánh xạ mọi số thực vào khoảng (0, 1) |
| Binary cross-entropy | “Log loss” | Hàm mất mát $-[y \log(p) + (1-y) \log(1-p)]$, phạt rất nặng các dự đoán sai một cách tự tin |
| Ranh giới quyết định | “Đường chia” | Bề mặt nơi xác suất đầu ra của mô hình bằng 0.5, phân tách các lớp được dự đoán |
| Softmax | “Sigmoid đa lớp” | Một hàm chuyển một vector điểm số thành xác suất có tổng bằng 1 |
| Precision | “Bao nhiêu mục được chọn là liên quan” | $TP / (TP + FP)$, tỷ lệ các dự đoán dương thực sự là dương |
| Recall | “Bao nhiêu mục liên quan được chọn” | $TP / (TP + FN)$, tỷ lệ các mẫu thực sự dương mà mô hình xác định đúng |
| Điểm F1 | “Độ chính xác cân bằng” | Trung bình điều hòa của precision và recall: $2PR / (P+R)$ |
| Ma trận nhầm lẫn | “Bảng phân tích lỗi” | Một bảng hiển thị số đếm TP, TN, FP, FN cho từng cặp lớp |
| Ngưỡng | “Điểm cắt” | Giá trị xác suất mà trên đó mô hình dự đoán lớp 1 (mặc định 0.5, có thể tinh chỉnh) |
| Mã hóa one-hot | “Các cột nhị phân cho hạng mục” | Biểu diễn lớp $k $ dưới dạng một vector toàn số 0 với một số 1 tại vị trí $ k$ |
| Categorical cross-entropy | “Log loss đa lớp” | Phần mở rộng của binary cross-entropy cho $k$ lớp, dùng nhãn được mã hóa one-hot |

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/linear-regression) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/decision-trees)
