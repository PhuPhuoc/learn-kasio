---
schema: 1
id: model-evaluation
legacyId: phase-02-ml-fundamentals/09-model-evaluation
title: Đánh giá mô hình
order: 9
numLabel: "09"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 01 (xác suất , phân phối và thống kê cho ML) và bài 01–08 của Phase 02.
summary: Chất lượng mô hình phải được đánh giá bằng cách đo phù hợp với bài toán.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/09-model-evaluation/docs/en.md
---

## Mục tiêu học tập

- Tự viết kiểm định chéo K-fold và K-fold phân tầng. Giải thích phân tầng quan trọng thế nào khi các lớp mất cân bằng.
- Tính precision, recall, F1, AUC-ROC và các chỉ số hồi quy MSE, RMSE, MAE, R².
- Đọc đường cong học để nhận ra độ lệch cao hoặc phương sai cao.
- Nhận diện rò rỉ, chọn sai chỉ số và sử dụng sai tập kiểm thử.

## Vấn đề

Bạn có một mô hình accuracy 95%. Con số đó đã đủ để gọi mô hình tốt chưa?

Nếu 95% mẫu thuộc một lớp, đoán lớp đó cho mọi mẫu cũng đạt 95%. Nếu đo trên dữ liệu đã học, mô hình có thể ghi nhớ đáp án. Nếu trộn chuỗi thời gian rồi chia, mô hình có thể thấy tương lai khi dự đoán quá khứ.
Chỉ số sai, cách chia sai hoặc mốc so sánh sai đều dẫn tới lựa chọn mô hình kém. Thiết kế đo lường tốt mới cho phép đánh giá khả năng làm việc trên dữ liệu thật.

## Khái niệm

### Tập huấn luyện, xác thực và kiểm thử

```mermaid
flowchart TD
    A["Toàn bộ dữ liệu"] --> B["Huấn luyện (60–70%)"]
    A --> C["Xác thực (15–20%)"]
    A --> D["Kiểm thử (15–20%)"]
    B --> E["Khớp mô hình"]
    E --> C
    C --> F["Chỉnh siêu tham số"]
    F --> E
    F --> G["Mô hình cuối"]
    G --> D
    D --> H["Báo cáo hiệu năng"]
```

Mỗi tập có một vai trò.
- **Huấn luyện.** Mô hình học tham số trực tiếp từ các mẫu này.
- **Xác thực.** Dùng để chỉnh siêu tham số và chọn mô hình. Mô hình chưa học từ các hàng này, nhưng kết quả ảnh hưởng tới lựa chọn của bạn.
- **Kiểm thử.** Để tới cuối rồi báo cáo. Nếu xem điểm kiểm thử để sửa mô hình, tập này đã trở thành tập xác thực thứ hai.
Tập giữ riêng giúp ước lượng hiệu năng trên dữ liệu đại diện chưa từng dùng để chọn mô hình.

### Kiểm định chéo K-fold

Với tập nhỏ, một lần chia huấn luyện–xác thực có thể cho điểm rất nhiễu. K-fold luân phiên dùng các phần dữ liệu.

```mermaid
flowchart TD
    F1["Lượt 1: xác thực ở phần 1, huấn luyện trên bốn phần còn lại"] --> R["Lấy trung bình năm điểm"]
    F2["Lượt 2: xác thực ở phần 2, huấn luyện trên bốn phần còn lại"] --> R["Lấy trung bình năm điểm"]
    F3["Lượt 3: xác thực ở phần 3, huấn luyện trên bốn phần còn lại"] --> R["Lấy trung bình năm điểm"]
    F4["Lượt 4: xác thực ở phần 4, huấn luyện trên bốn phần còn lại"] --> R["Lấy trung bình năm điểm"]
    F5["Lượt 5: xác thực ở phần 5, huấn luyện trên bốn phần còn lại"] --> R["Lấy trung bình năm điểm"]
```

1. Chia thành $K$ phần gần bằng nhau.
2. Với mỗi lượt, huấn luyện trên $K-1$ phần và xác thực trên phần còn lại.
3. Lấy trung bình của $K$ điểm xác thực.

$K=5 $ và $ K=10$ là lựa chọn phổ biến. Mỗi điểm được dùng xác thực đúng một lần. Trung bình các điểm thường ổn định hơn một lần chia.
**K-fold phân tầng** giữ tỉ lệ lớp gần như ban đầu trong mỗi phần. Nếu tổng thể có 70% A và 30% B, mỗi fold tương tự. Điều này giảm nguy cơ mẫu lớp hiếm dồn vào một fold.

### Chỉ số phân loại

**Ma trận *(chú thích: bảng số xếp theo hàng và cột)* nhầm lẫn** đối chiếu nhãn thật và nhãn dự đoán.

|  | Dự đoán dương | Dự đoán âm |
|--|---|---|
| Thực tế dương | Dương tính đúng (TP) | Âm tính giả (FN) |
| Thực tế âm | Dương tính giả (FP) | Âm tính đúng (TN) |

Từ bốn số đếm này có thể tính nhiều chỉ số.
- **Accuracy** là $(TP+TN)/(TP+TN+FP+FN)$. Nó đo tỉ lệ dự đoán đúng và dễ gây hiểu nhầm khi lớp mất cân bằng.
- **Precision** là $TP/(TP+FP)$. Trong các mẫu báo dương, bao nhiêu mẫu đúng? Quan trọng khi dương giả tốn kém, ví dụ chuyển nhầm thư thật vào spam.
- **Recall** là $TP/(TP+FN)$. Trong các mẫu dương thật, tìm được bao nhiêu? Quan trọng khi bỏ sót gây tác hại.
- **F1** là $2\,\text{precision}\,\text{recall}/(\text{precision}+\text{recall})$. Đây là trung bình điều hòa giúp phản ánh cả precision lẫn recall.
- **AUC-ROC** là diện tích dưới đường biểu diễn TPR theo FPR khi đổi ngưỡng. 0.5 tương ứng xếp hạng ngẫu nhiên, 1.0 tách hoàn hảo. Chỉ số đo khả năng xếp mẫu dương cao hơn mẫu âm qua các ngưỡng.

### Chỉ số hồi quy
- **MSE** là trung bình của $(y_{\text{true}}-y_{\text{pred}})^2$. Bình phương phạt lỗi lớn mạnh hơn và nhạy với ngoại lệ.
- **RMSE** bằng $\sqrt{\text{MSE}}$, cùng đơn vị với đích nên dễ diễn giải hơn.
- **MAE** là trung bình của $\lvert y_{\text{true}}-y_{\text{pred}}\rvert$. Phạt lỗi tuyến tính và ít nhạy với ngoại lệ hơn MSE.
- **R²** là $1-SS_{\text{res}}/SS_{\text{tot}}$, với $ SS_{\text{res}}=\sum(y_{\text{true}}-y_{\text{pred}})^2 $ và $ SS_{\text{tot}}=\sum(y_{\text{true}}-y_{\text{mean}})^2$. 1 là hoàn hảo, 0 ngang mốc dự đoán trung bình, âm là kém hơn mốc.

### Đường cong học

Vẽ điểm huấn luyện và xác thực theo kích thước tập huấn luyện.

- **Độ lệch cao.** Hai đường tiến về điểm thấp. Chỉ thêm dữ liệu thường không đủ cải thiện, cần xem lại độ linh hoạt của mô hình.
- **Phương sai cao.** Điểm huấn luyện cao và xác thực thấp, khoảng cách lớn. Thêm dữ liệu đại diện có thể giúp.

### Đường cong xác thực

Vẽ hai điểm số theo giá trị của một siêu tham số.

- Độ phức tạp thấp. Cả hai điểm thấp vì thiếu khớp *(chú thích: mô hình quá đơn giản, chưa học được quy luật)*.
- Độ phức tạp phù hợp. Hai điểm cao và gần nhau.
- Độ phức tạp cao. Điểm huấn luyện vẫn cao nhưng điểm xác thực giảm vì quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)*.

Chọn giá trị ở nơi điểm xác thực đạt cao nhất trong các giá trị đã thử.

### Lỗi đánh giá thường gặp

**Rò rỉ.** Tính thống kê chuẩn hóa trên toàn bộ tập, dùng tương lai để dự báo quá khứ hoặc tạo đặc trưng từ đích đều làm điểm bị thổi phồng. Chia trước, học phép tiền xử lý sau.

**Mất cân bằng.** Nếu 99% giao dịch hợp lệ, đoán hợp lệ hết vẫn đạt 99% accuracy. Xem precision, recall, F1 hoặc AUC phù hợp với mục tiêu.
**Sai chỉ số.** Khi bỏ sót đắt giá, xem recall. Nếu dữ liệu hồi quy có nhiều ngoại lệ, cân nhắc MAE thay cho RMSE.

**Thiếu phân tầng.** Chia ngẫu nhiên có thể cho rất ít mẫu lớp hiếm trong phần xác thực, khiến điểm dao động mạnh.

**Kiểm thử lặp lại.** Mỗi lần xem rồi chỉnh mô hình có thể làm mô hình quá khớp với tập kiểm thử. Dành tập giữ riêng để báo cáo cuối.

![Hạ ngưỡng nhận thêm mẫu dương nhưng cũng có thể nhận thêm báo giả. Nên chọn ngưỡng theo giá trị của hai loại lỗi.](assets/precision-recall-threshold.png)

*Hạ ngưỡng nhận thêm mẫu dương nhưng cũng có thể nhận thêm báo giả. Nên chọn ngưỡng theo giá trị của hai loại lỗi.*

## Thực hành

### Bước 1. Chia huấn luyện, xác thực và kiểm thử

```python
import random
import math


def train_val_test_split(X, y, train_ratio=0.6, val_ratio=0.2, seed=42):
    random.seed(seed)
    n = len(X)
    indices = list(range(n))
    random.shuffle(indices)

    train_end = int(n * train_ratio)
    val_end = int(n * (train_ratio + val_ratio))

    train_idx = indices[:train_end]
    val_idx = indices[train_end:val_end]
    test_idx = indices[val_end:]

    X_train = [X[i] for i in train_idx]
    y_train = [y[i] for i in train_idx]
    X_val = [X[i] for i in val_idx]
    y_val = [y[i] for i in val_idx]
    X_test = [X[i] for i in test_idx]
    y_test = [y[i] for i in test_idx]

    return X_train, y_train, X_val, y_val, X_test, y_test
```

### Bước 2. K-fold thường và K-fold phân tầng

```python
def kfold_split(n, k=5, seed=42):
    random.seed(seed)
    indices = list(range(n))
    random.shuffle(indices)

    fold_size = n // k
    folds = []

    for i in range(k):
        start = i * fold_size
        end = start + fold_size if i < k - 1 else n
        val_idx = indices[start:end]
        train_idx = indices[:start] + indices[end:]
        folds.append((train_idx, val_idx))

    return folds


def stratified_kfold_split(y, k=5, seed=42):
    random.seed(seed)

    class_indices = {}
    for i, label in enumerate(y):
        class_indices.setdefault(label, []).append(i)

    for label in class_indices:
        random.shuffle(class_indices[label])

    folds = [{"train": [], "val": []} for _ in range(k)]

    for label, indices in class_indices.items():
        fold_size = len(indices) // k
        for i in range(k):
            start = i * fold_size
            end = start + fold_size if i < k - 1 else len(indices)
            val_part = indices[start:end]
            train_part = indices[:start] + indices[end:]
            folds[i]["val"].extend(val_part)
            folds[i]["train"].extend(train_part)

    return [(f["train"], f["val"]) for f in folds]


def cross_validate(X, y, model_fn, k=5, metric_fn=None, stratified=False):
    n = len(X)

    if stratified:
        folds = stratified_kfold_split(y, k)
    else:
        folds = kfold_split(n, k)

    scores = []
    for train_idx, val_idx in folds:
        X_train = [X[i] for i in train_idx]
        y_train = [y[i] for i in train_idx]
        X_val = [X[i] for i in val_idx]
        y_val = [y[i] for i in val_idx]

        model = model_fn()
        model.fit(X_train, y_train)
        predictions = [model.predict(x) for x in X_val]

        if metric_fn:
            score = metric_fn(y_val, predictions)
        else:
            score = sum(1 for yt, yp in zip(y_val, predictions) if yt == yp) / len(y_val)
        scores.append(score)

    return scores
```

### Bước 3. Ma trận nhầm lẫn và chỉ số phân loại

```python
def confusion_matrix(y_true, y_pred):
    tp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 1)
    tn = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 0)
    fp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 1)
    fn = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 0)
    return tp, tn, fp, fn


def accuracy(y_true, y_pred):
    tp, tn, fp, fn = confusion_matrix(y_true, y_pred)
    total = tp + tn + fp + fn
    return (tp + tn) / total if total > 0 else 0.0


def precision(y_true, y_pred):
    tp, tn, fp, fn = confusion_matrix(y_true, y_pred)
    return tp / (tp + fp) if (tp + fp) > 0 else 0.0


def recall(y_true, y_pred):
    tp, tn, fp, fn = confusion_matrix(y_true, y_pred)
    return tp / (tp + fn) if (tp + fn) > 0 else 0.0


def f1_score(y_true, y_pred):
    p = precision(y_true, y_pred)
    r = recall(y_true, y_pred)
    return 2 * p * r / (p + r) if (p + r) > 0 else 0.0


def roc_curve(y_true, y_scores):
    thresholds = sorted(set(y_scores), reverse=True)
    tpr_list = []
    fpr_list = []

    total_positives = sum(y_true)
    total_negatives = len(y_true) - total_positives

    for threshold in thresholds:
        y_pred = [1 if s >= threshold else 0 for s in y_scores]
        tp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 1)
        fp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 1)

        tpr = tp / total_positives if total_positives > 0 else 0.0
        fpr = fp / total_negatives if total_negatives > 0 else 0.0

        tpr_list.append(tpr)
        fpr_list.append(fpr)

    return fpr_list, tpr_list, thresholds


def auc_roc(y_true, y_scores):
    fpr_list, tpr_list, _ = roc_curve(y_true, y_scores)

    pairs = sorted(zip(fpr_list, tpr_list))
    fpr_sorted = [p[0] for p in pairs]
    tpr_sorted = [p[1] for p in pairs]

    area = 0.0
    for i in range(1, len(fpr_sorted)):
        width = fpr_sorted[i] - fpr_sorted[i - 1]
        height = (tpr_sorted[i] + tpr_sorted[i - 1]) / 2
        area += width * height

    return area
```

### Bước 4. Chỉ số hồi quy

```python
def mse(y_true, y_pred):
    n = len(y_true)
    return sum((yt - yp) ** 2 for yt, yp in zip(y_true, y_pred)) / n


def rmse(y_true, y_pred):
    return math.sqrt(mse(y_true, y_pred))


def mae(y_true, y_pred):
    n = len(y_true)
    return sum(abs(yt - yp) for yt, yp in zip(y_true, y_pred)) / n


def r_squared(y_true, y_pred):
    mean_y = sum(y_true) / len(y_true)
    ss_res = sum((yt - yp) ** 2 for yt, yp in zip(y_true, y_pred))
    ss_tot = sum((yt - mean_y) ** 2 for yt in y_true)
    if ss_tot == 0:
        return 0.0
    return 1.0 - ss_res / ss_tot
```

### Bước 5. Đường cong học

```python
def learning_curve(X, y, model_fn, metric_fn, train_sizes=None, val_ratio=0.2, seed=42):
    random.seed(seed)
    n = len(X)
    indices = list(range(n))
    random.shuffle(indices)

    val_size = int(n * val_ratio)
    val_idx = indices[:val_size]
    pool_idx = indices[val_size:]

    X_val = [X[i] for i in val_idx]
    y_val = [y[i] for i in val_idx]

    if train_sizes is None:
        train_sizes = [int(len(pool_idx) * r) for r in [0.1, 0.2, 0.4, 0.6, 0.8, 1.0]]

    train_scores = []
    val_scores = []

    for size in train_sizes:
        subset = pool_idx[:size]
        X_train = [X[i] for i in subset]
        y_train = [y[i] for i in subset]

        model = model_fn()
        model.fit(X_train, y_train)

        train_pred = [model.predict(x) for x in X_train]
        val_pred = [model.predict(x) for x in X_val]

        train_scores.append(metric_fn(y_train, train_pred))
        val_scores.append(metric_fn(y_val, val_pred))

    return train_sizes, train_scores, val_scores
```

### Bước 6. Dùng bộ phân loại đơn giản để chạy ví dụ đầy đủ

```python
class SimpleLogistic:
    def __init__(self, lr=0.1, epochs=100):
        self.lr = lr
        self.epochs = epochs
        self.weights = None
        self.bias = 0.0

    def sigmoid(self, z):
        z = max(-500, min(500, z))
        return 1.0 / (1.0 + math.exp(-z))

    def fit(self, X, y):
        n_features = len(X[0])
        self.weights = [0.0] * n_features
        self.bias = 0.0

        for _ in range(self.epochs):
            for xi, yi in zip(X, y):
                z = sum(w * x for w, x in zip(self.weights, xi)) + self.bias
                pred = self.sigmoid(z)
                error = yi - pred
                for j in range(n_features):
                    self.weights[j] += self.lr * error * xi[j]
                self.bias += self.lr * error

    def predict_proba(self, x):
        z = sum(w * xi for w, xi in zip(self.weights, x)) + self.bias
        return self.sigmoid(z)

    def predict(self, x):
        return 1 if self.predict_proba(x) >= 0.5 else 0


class SimpleLinearRegression:
    def __init__(self, lr=0.001, epochs=200):
        self.lr = lr
        self.epochs = epochs
        self.weights = None
        self.bias = 0.0

    def fit(self, X, y):
        n_features = len(X[0])
        self.weights = [0.0] * n_features
        self.bias = 0.0
        n = len(X)

        for _ in range(self.epochs):
            for xi, yi in zip(X, y):
                pred = sum(w * x for w, x in zip(self.weights, xi)) + self.bias
                error = yi - pred
                for j in range(n_features):
                    self.weights[j] += self.lr * error * xi[j] / n
                self.bias += self.lr * error / n

    def predict(self, x):
        return sum(w * xi for w, xi in zip(self.weights, x)) + self.bias


def standardize(values):
    n = len(values)
    mean = sum(values) / n
    var = sum((v - mean) ** 2 for v in values) / n
    std = math.sqrt(var) if var > 0 else 1.0
    return [(v - mean) / std for v in values], mean, std


def make_classification_data(n=300, seed=42):
    random.seed(seed)
    X = []
    y = []
    for _ in range(n):
        x1 = random.gauss(0, 1)
        x2 = random.gauss(0, 1)
        label = 1 if (x1 + x2 + random.gauss(0, 0.5)) > 0 else 0
        X.append([x1, x2])
        y.append(label)
    return X, y


def make_regression_data(n=200, seed=42):
    random.seed(seed)
    X = []
    y = []
    for _ in range(n):
        x1 = random.uniform(0, 10)
        x2 = random.uniform(0, 5)
        target = 3 * x1 + 2 * x2 + random.gauss(0, 2)
        X.append([x1, x2])
        y.append(target)
    return X, y


def make_imbalanced_data(n=300, minority_ratio=0.05, seed=42):
    random.seed(seed)
    X = []
    y = []
    for _ in range(n):
        if random.random() < minority_ratio:
            x1 = random.gauss(3, 0.5)
            x2 = random.gauss(3, 0.5)
            label = 1
        else:
            x1 = random.gauss(0, 1)
            x2 = random.gauss(0, 1)
            label = 0
        X.append([x1, x2])
        y.append(label)
    return X, y


if __name__ == "__main__":
    X_clf, y_clf = make_classification_data(300)

    print("=== Train/Validation/Test Split ===")
    X_train, y_train, X_val, y_val, X_test, y_test = train_val_test_split(X_clf, y_clf)
    print(f"  Train: {len(X_train)}, Val: {len(X_val)}, Test: {len(X_test)}")
    print(f"  Train class distribution: {sum(y_train)}/{len(y_train)} positive")
    print(f"  Val class distribution: {sum(y_val)}/{len(y_val)} positive")

    model = SimpleLogistic(lr=0.1, epochs=200)
    model.fit(X_train, y_train)

    print("\n=== Classification Metrics ===")
    y_pred = [model.predict(x) for x in X_test]
    tp, tn, fp, fn = confusion_matrix(y_test, y_pred)
    print(f"  Confusion matrix: TP={tp}, TN={tn}, FP={fp}, FN={fn}")
    print(f"  Accuracy:  {accuracy(y_test, y_pred):.4f}")
    print(f"  Precision: {precision(y_test, y_pred):.4f}")
    print(f"  Recall:    {recall(y_test, y_pred):.4f}")
    print(f"  F1 Score:  {f1_score(y_test, y_pred):.4f}")

    y_scores = [model.predict_proba(x) for x in X_test]
    auc = auc_roc(y_test, y_scores)
    print(f"  AUC-ROC:   {auc:.4f}")

    print("\n=== K-Fold Cross-Validation (K=5) ===")
    cv_scores = cross_validate(
        X_clf, y_clf,
        model_fn=lambda: SimpleLogistic(lr=0.1, epochs=200),
        k=5,
        metric_fn=accuracy,
    )
    mean_cv = sum(cv_scores) / len(cv_scores)
    std_cv = math.sqrt(sum((s - mean_cv) ** 2 for s in cv_scores) / len(cv_scores))
    print(f"  Fold scores: {[round(s, 4) for s in cv_scores]}")
    print(f"  Mean: {mean_cv:.4f} (+/- {std_cv:.4f})")

    print("\n=== Stratified K-Fold Cross-Validation (K=5) ===")
    strat_scores = cross_validate(
        X_clf, y_clf,
        model_fn=lambda: SimpleLogistic(lr=0.1, epochs=200),
        k=5,
        metric_fn=accuracy,
        stratified=True,
    )
    strat_mean = sum(strat_scores) / len(strat_scores)
    strat_std = math.sqrt(sum((s - strat_mean) ** 2 for s in strat_scores) / len(strat_scores))
    print(f"  Fold scores: {[round(s, 4) for s in strat_scores]}")
    print(f"  Mean: {strat_mean:.4f} (+/- {strat_std:.4f})")

    print("\n=== Imbalanced Data: Why Accuracy Lies ===")
    X_imb, y_imb = make_imbalanced_data(300, minority_ratio=0.05)
    positives = sum(y_imb)
    print(f"  Class distribution: {positives} positive, {len(y_imb) - positives} negative ({positives/len(y_imb)*100:.1f}% positive)")

    always_negative = [0] * len(y_imb)
    print(f"  Always-negative baseline:")
    print(f"    Accuracy:  {accuracy(y_imb, always_negative):.4f}")
    print(f"    Precision: {precision(y_imb, always_negative):.4f}")
    print(f"    Recall:    {recall(y_imb, always_negative):.4f}")
    print(f"    F1 Score:  {f1_score(y_imb, always_negative):.4f}")

    X_tr_i, y_tr_i, X_v_i, y_v_i, X_te_i, y_te_i = train_val_test_split(X_imb, y_imb)
    model_imb = SimpleLogistic(lr=0.5, epochs=500)
    model_imb.fit(X_tr_i, y_tr_i)
    y_pred_imb = [model_imb.predict(x) for x in X_te_i]
    print(f"\n  Trained model on imbalanced data:")
    print(f"    Accuracy:  {accuracy(y_te_i, y_pred_imb):.4f}")
    print(f"    Precision: {precision(y_te_i, y_pred_imb):.4f}")
    print(f"    Recall:    {recall(y_te_i, y_pred_imb):.4f}")
    print(f"    F1 Score:  {f1_score(y_te_i, y_pred_imb):.4f}")

    print("\n=== Regression Metrics ===")
    X_reg, y_reg = make_regression_data(200)

    col0 = [x[0] for x in X_reg]
    col1 = [x[1] for x in X_reg]
    col0_s, m0, s0 = standardize(col0)
    col1_s, m1, s1 = standardize(col1)
    X_reg_scaled = [[col0_s[i], col1_s[i]] for i in range(len(X_reg))]

    X_tr_r, y_tr_r, X_v_r, y_v_r, X_te_r, y_te_r = train_val_test_split(X_reg_scaled, y_reg)
    reg_model = SimpleLinearRegression(lr=0.01, epochs=500)
    reg_model.fit(X_tr_r, y_tr_r)
    y_pred_r = [reg_model.predict(x) for x in X_te_r]

    print(f"  MSE:       {mse(y_te_r, y_pred_r):.4f}")
    print(f"  RMSE:      {rmse(y_te_r, y_pred_r):.4f}")
    print(f"  MAE:       {mae(y_te_r, y_pred_r):.4f}")
    print(f"  R-squared: {r_squared(y_te_r, y_pred_r):.4f}")

    mean_baseline = [sum(y_tr_r) / len(y_tr_r)] * len(y_te_r)
    print(f"\n  Mean baseline:")
    print(f"    MSE:       {mse(y_te_r, mean_baseline):.4f}")
    print(f"    R-squared: {r_squared(y_te_r, mean_baseline):.4f}")

    print("\n=== Learning Curve ===")
    sizes, train_sc, val_sc = learning_curve(
        X_clf, y_clf,
        model_fn=lambda: SimpleLogistic(lr=0.1, epochs=200),
        metric_fn=accuracy,
    )
    print(f"  {'Size':>6} {'Train':>8} {'Val':>8}")
    for s, tr, va in zip(sizes, train_sc, val_sc):
        print(f"  {s:>6} {tr:>8.4f} {va:>8.4f}")

    print("\n=== Statistical Model Comparison ===")
    model_a_scores = cross_validate(
        X_clf, y_clf,
        model_fn=lambda: SimpleLogistic(lr=0.1, epochs=100),
        k=5, metric_fn=accuracy,
    )
    model_b_scores = cross_validate(
        X_clf, y_clf,
        model_fn=lambda: SimpleLogistic(lr=0.1, epochs=500),
        k=5, metric_fn=accuracy,
    )
    diffs = [a - b for a, b in zip(model_a_scores, model_b_scores)]
    mean_diff = sum(diffs) / len(diffs)
    std_diff = math.sqrt(sum((d - mean_diff) ** 2 for d in diffs) / len(diffs))
    t_stat = mean_diff / (std_diff / math.sqrt(len(diffs))) if std_diff > 0 else 0.0
    print(f"  Model A (100 epochs) mean: {sum(model_a_scores)/len(model_a_scores):.4f}")
    print(f"  Model B (500 epochs) mean: {sum(model_b_scores)/len(model_b_scores):.4f}")
    print(f"  Mean difference: {mean_diff:.4f}")
    print(f"  Paired t-statistic: {t_stat:.4f}")
    print(f"  (|t| > 2.78 for significance at p<0.05 with df=4)")
```

## Áp dụng

scikit-learn tích hợp đánh giá vào quy trình làm việc.

```python
from sklearn.model_selection import cross_val_score, StratifiedKFold, learning_curve
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    roc_auc_score, confusion_matrix, mean_squared_error, r2_score,
)
from sklearn.linear_model import LogisticRegression

model = LogisticRegression()
scores = cross_val_score(model, X, y, cv=StratifiedKFold(5), scoring="f1")
```

Bản tự viết cho thấy cách theo dõi chỉ số hàng của fold, đếm TP/FP/TN/FN và giữ tỉ lệ lớp. Thư viện thêm chạy song song, nhiều thước đo và tích hợp pipeline.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/skill-evaluation.md` hướng dẫn chiến lược đánh giá phân loại và hồi quy.

## Bài tập
1. Vẽ precision theo recall khi đổi ngưỡng và tính average precision. Đối chiếu đường PR với ROC trên bộ dữ liệu mất cân bằng rồi giải thích khi nào mỗi đường có ích hơn.
2. Xây kiểm định chéo lồng nhau. Vòng trong chỉnh siêu tham số, vòng ngoài đánh giá. Dùng để so sánh hai mô hình mà không lẫn xác thực vào đánh giá cuối.
3. Viết kiểm định hoán vị. Xáo trộn nhãn, huấn luyện lại và đo. Lặp 100 lần để tạo phân phối không, rồi tính p-value của điểm quan sát.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Quá khớp | Học cả nhiễu | Điểm cao trên huấn luyện và thấp trên dữ liệu chưa thấy. |
| Kiểm định chéo | Đổi tập giữ lại | Luân phiên phần xác thực rồi lấy trung bình kết quả. |
| Precision | Bao nhiêu dự đoán dương đúng | $TP/(TP+FP)$. |
| Recall | Tìm được bao nhiêu mẫu dương thật | $TP/(TP+FN)$. |
| AUC-ROC | Khả năng tách lớp | Diện tích dưới đường TPR–FPR khi đổi ngưỡng. Mốc ngẫu nhiên là 0.5, hoàn hảo là 1. |
| R² | Mức cải thiện so trung bình | Một trừ tỉ số tổng bình phương phần dư trên tổng bình phương toàn phần. |
| Rò rỉ dữ liệu | Dùng thông tin không có sẵn | Cho kết quả lạc quan vì mô hình nhận tín hiệu sẽ thiếu ở lúc dự đoán thật. |
| Đường cong học | Thêm dữ liệu có giúp không? | Điểm huấn luyện và xác thực theo số mẫu huấn luyện. |
| Chia phân tầng | Giữ tỉ lệ lớp | Mỗi phần giữ phân bố lớp gần với toàn tập. |

## Đọc thêm
- [scikit-learn Model Selection Guide](https://scikit-learn.org/stable/model_selection.html) · Tham khảo kiểm định chéo, chỉ số và chỉnh siêu tham số.
- [Beyond Accuracy: Precision and Recall (Google ML Crash Course)](https://developers.google.com/machine-learning/crash-course/classification/precision-and-recall) · Giải thích precision và recall bằng ví dụ tương tác.
- [A Survey of Cross-Validation Procedures (Arlot & Celisse, 2010)](https://projecteuclid.org/journals/statistics-surveys/volume-4/issue-none/A-survey-of-cross-validation-procedures-for-model-selection/10.1214/09-SS054.full) · Phân tích khi nào và vì sao từng chiến lược kiểm định chéo hoạt động.

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/feature-engineering) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/bias-variance)
