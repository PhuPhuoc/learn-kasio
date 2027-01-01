---
schema: 1
id: imbalanced-data
legacyId: phase-02-ml-fundamentals/17-imbalanced-data
title: Xử lý dữ liệu mất cân bằng
order: 17
numLabel: "17"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 02, bài 01–09 (đặc biệt phần chỉ số đánh giá)
summary: Khi 99% dữ liệu của bạn là "bình thường", accuracy là một lời nói dối.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/17-imbalanced-data/docs/en.md
---

## Mục tiêu học tập

- Cài đặt SMOTE từ đầu và giải thích vì sao lấy mẫu quá mức tổng hợp khác với sao chép ngẫu nhiên.
- Đánh giá bộ phân loại mất cân bằng bằng F1, AUPRC và hệ số tương quan Matthews thay vì accuracy.
- So sánh trọng số lớp, điều chỉnh ngưỡng và các chiến lược lấy mẫu lại, rồi chọn cách phù hợp với một tỷ lệ mất cân bằng cho trước.
- Xây dựng một pipeline dữ liệu mất cân bằng hoàn chỉnh kết hợp SMOTE, trọng số lớp và tối ưu ngưỡng.

## Vấn đề

Bạn xây dựng một mô hình phát hiện gian lận. Nó đạt 99.9% accuracy. Bạn ăn mừng. Rồi bạn nhận ra nó dự đoán "không gian lận" cho mọi giao dịch.

Đây không phải lỗi. Đó là việc hợp lý khi chỉ 0.1% giao dịch là gian lận. Mô hình học được rằng luôn đoán lớp đa số sẽ giảm thiểu tổng sai số. Nó đúng về mặt kỹ thuật và hoàn toàn vô dụng.

Điều này xảy ra ở khắp mọi nơi mà phân loại thực sự quan trọng. Chẩn đoán bệnh: tỷ lệ dương 1%. Xâm nhập mạng: 0.01% tấn công. Lỗi sản xuất: 0.5% sản phẩm lỗi. Lọc thư rác: 20% thư rác. Dự đoán người rời dịch vụ: 5% người rời. Lớp thiểu số càng hệ trọng thì nó càng có xu hướng hiếm.

Accuracy thất bại vì nó đối xử với mọi dự đoán đúng như nhau. Gắn nhãn đúng một giao dịch hợp lệ và bắt đúng một vụ gian lận đều được tính một điểm accuracy. Nhưng bắt được gian lận là toàn bộ lý do mô hình tồn tại. Chúng ta cần các thước đo, kỹ thuật và chiến lược huấn luyện buộc mô hình phải chú ý đến lớp hiếm nhưng quan trọng.

## Khái niệm

### Vì sao accuracy thất bại

Hãy xem xét một tập dữ liệu có 1000 mẫu: 990 âm, 10 dương. Một mô hình luôn dự đoán âm:

|  | Dự đoán dương | Dự đoán âm |
|--|---|---|
| Thật sự dương | 0 (TP) | 10 (FN) |
| Thật sự âm | 0 (FP) | 990 (TN) |

$$
\text{Accuracy} = (0 + 990) / 1000 = 99.0\%
$$

Mô hình bắt được 0 vụ gian lận. 0 bệnh. 0 lỗi sản phẩm. Nhưng accuracy nói 99%. Đây là lý do accuracy nguy hiểm với các bài toán mất cân bằng.

### Các thước đo tốt hơn

**Precision** = $\text{TP} / (\text{TP} + \text{FP})$. Trong tất cả những gì được gắn cờ dương, bao nhiêu thực sự dương? Precision cao nghĩa là ít báo động giả.

**Recall** = $\text{TP} / (\text{TP} + \text{FN})$. Trong tất cả những gì thực sự dương, chúng ta bắt được bao nhiêu? Recall cao nghĩa là ít bỏ sót dương tính.

**F1 Score** = $2 \cdot \text{precision} \cdot \text{recall} / (\text{precision} + \text{recall})$. Trung bình điều hòa. Phạt sự mất cân bằng cực đoan giữa precision và recall mạnh hơn trung bình cộng.

**F-beta Score** = $(1 + \beta^2) \cdot \text{precision} \cdot \text{recall} / (\beta^2 \cdot \text{precision} + \text{recall})$. Khi $\beta > 1 $, recall quan trọng hơn. Khi $\beta < 1$, precision quan trọng hơn. F2 phổ biến trong phát hiện gian lận (bỏ sót gian lận tệ hơn báo động giả).

**AUPRC** (Area Under Precision-Recall Curve -- diện tích dưới đường precision–recall). Giống AUC-ROC nhưng hữu ích hơn cho dữ liệu mất cân bằng. Một bộ phân loại ngẫu nhiên có AUPRC bằng tỷ lệ lớp dương (không phải 0.5 như ROC). Điều này làm cải thiện dễ thấy hơn.

**Matthews Correlation Coefficient** = $(\text{TP} \cdot \text{TN} - \text{FP} \cdot \text{FN}) / \sqrt{(\text{TP}+\text{FP})(\text{TP}+\text{FN})(\text{TN}+\text{FP})(\text{TN}+\text{FN})}$. Dao động từ -1 đến +1. Chỉ cho điểm cao khi mô hình làm tốt trên cả hai lớp. Cân bằng ngay cả khi kích thước các lớp rất khác nhau.

Với mô hình "luôn dự đoán âm" ở trên: $\text{precision} = 0/0 $ (không xác định, thường được đặt bằng 0), $\text{recall} = 0/10 = 0 $, $\text{F1} = 0 $, $\text{MCC} = 0$. Các thước đo này xác định đúng rằng mô hình vô dụng.

### Pipeline dữ liệu mất cân bằng

```mermaid
flowchart TD
    A["Tập dữ liệu mất cân bằng"] --> B{"Tỷ lệ mất cân bằng?"}
    B -->|"Nhẹ: 80/20"| C["Trọng số lớp"]
    B -->|"Vừa: 95/5"| D["SMOTE + điều chỉnh ngưỡng"]
    B -->|"Nặng: 99/1"| E["SMOTE + trọng số lớp + ngưỡng"]
    C --> F["Huấn luyện mô hình"]
    D --> F
    E --> F
    F --> G["Đánh giá bằng F1 / AUPRC / MCC"]
    G --> H{"Đã đủ tốt?"}
    H -->|"Chưa"| I["Thử chiến lược khác"]
    H -->|"Có"| J["Triển khai kèm giám sát"]
    I --> B
```

### SMOTE: Kỹ thuật lấy mẫu quá mức tổng hợp lớp thiểu số

Lấy mẫu quá mức ngẫu nhiên sao chép các mẫu thiểu số hiện có. Cách này hoạt động nhưng có nguy cơ quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)* vì mô hình nhìn thấy các điểm giống hệt nhau nhiều lần.

SMOTE tạo ra các mẫu thiểu số tổng hợp mới trông hợp lý nhưng không phải bản sao. Thuật toán:

1. Với mỗi mẫu thiểu số $x $, tìm $ k$ láng giềng gần nhất của nó trong số các mẫu thiểu số khác
2. Chọn ngẫu nhiên một láng giềng
3. Tạo một mẫu mới trên đoạn thẳng nối giữa $x$ và láng giềng đó

Công thức: `new_sample = x + random(0, 1) * (neighbor - x)`

Cách này nội suy giữa các điểm thiểu số thực, tạo ra các mẫu trong cùng một vùng của không gian đặc trưng mà không chỉ sao chép dữ liệu hiện có.

```mermaid
flowchart LR
    subgraph Original["Các điểm thiểu số gốc"]
        P1["x1 (1.0, 2.0)"]
        P2["x2 (1.5, 2.5)"]
        P3["x3 (2.0, 1.5)"]
    end
    subgraph SMOTE["Sinh mẫu SMOTE"]
        direction TB
        S1["Chọn x1, láng giềng x2"]
        S2["ngẫu nhiên t = 0.4"]
        S3["mẫu mới = x1 + 0.4*(x2-x1)"]
        S4["mẫu mới = (1.2, 2.2)"]
        S1 --> S2 --> S3 --> S4
    end
    Original --> SMOTE
    subgraph Result["Tập dữ liệu tăng cường"]
        R1["x1 (1.0, 2.0)"]
        R2["x2 (1.5, 2.5)"]
        R3["x3 (2.0, 1.5)"]
        R4["mẫu tổng hợp (1.2, 2.2)"]
    end
    SMOTE --> Result
```

### So sánh các chiến lược lấy mẫu

**Lấy mẫu quá mức ngẫu nhiên (Random Oversampling):** sao chép các mẫu thiểu số để khớp số lượng mẫu đa số.
- Ưu điểm: đơn giản, không mất thông tin
- Nhược điểm: các bản sao trùng khớp gây quá khớp, tăng thời gian huấn luyện

**Lấy mẫu dưới ngẫu nhiên (Random Undersampling):** loại bỏ các mẫu đa số để khớp số lượng mẫu thiểu số.
- Ưu điểm: huấn luyện nhanh, đơn giản
- Nhược điểm: vứt bỏ dữ liệu đa số có thể hữu ích, phương sai cao hơn

**SMOTE:** tạo mẫu thiểu số tổng hợp bằng nội suy.
- Ưu điểm: sinh điểm dữ liệu mới, giảm quá khớp so với lấy mẫu quá mức ngẫu nhiên
- Nhược điểm: có thể tạo mẫu nhiễu gần ranh giới quyết định, không tính đến phân phối lớp đa số

| Chiến lược | Dữ liệu thay đổi | Rủi ro | Khi nào dùng |
|----------|-------------|------|-------------|
| Lấy mẫu quá mức | Mẫu thiểu số bị sao chép | Quá khớp | Tập dữ liệu nhỏ, mất cân bằng vừa phải |
| Lấy mẫu dưới | Mẫu đa số bị loại bỏ | Mất thông tin | Tập dữ liệu lớn, muốn huấn luyện nhanh |
| SMOTE | Thêm mẫu thiểu số tổng hợp | Nhiễu ở biên | Mất cân bằng vừa phải, đủ mẫu thiểu số cho k-NN |

### Trọng số lớp

Thay vì thay đổi dữ liệu, hãy thay đổi cách mô hình xử lý lỗi. Gán trọng số cao hơn cho việc phân loại sai lớp thiểu số.

Với một bài toán nhị phân có 950 mẫu âm và 50 mẫu dương:
- Trọng số cho lớp âm = $n_{\text{samples}} / (2 \cdot n_{\text{negative}}) = 1000 / (2 \cdot 950) = 0.526$
- Trọng số cho lớp dương = $n_{\text{samples}} / (2 \cdot n_{\text{positive}}) = 1000 / (2 \cdot 50) = 10.0$

Lớp dương nhận trọng số gấp 19 lần. Phân loại sai một mẫu dương tốn kém ngang với phân loại sai 19 mẫu âm. Mô hình bị buộc phải chú ý đến lớp thiểu số.

Trong hồi quy logistic, điều này sửa đổi hàm mất mát *(chú thích: con số đo dự đoán sai bao nhiêu (loss))*:

$$
\text{weighted\_loss} = -\sum \bigl( w_i \cdot [y_i \log(p_i) + (1-y_i) \log(1-p_i)] \bigr)
$$

trong đó $w_i $ phụ thuộc vào lớp của mẫu $ i$.

Trọng số lớp tương đương về mặt toán học với lấy mẫu quá mức trong kỳ vọng, nhưng không tạo ra điểm dữ liệu mới. Điều này làm chúng nhanh hơn và tránh nguy cơ quá khớp do mẫu trùng lặp.

### Điều chỉnh ngưỡng

Hầu hết bộ phân loại xuất ra một xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)*. Ngưỡng mặc định là 0.5: nếu $P(\text{dương}) \ge 0.5$, dự đoán dương. Nhưng 0.5 là tùy ý. Khi các lớp mất cân bằng, ngưỡng tối ưu thường thấp hơn nhiều.

Quá trình:
1. Huấn luyện một mô hình
2. Lấy xác suất dự đoán trên tập xác thực
3. Quét ngưỡng từ 0.0 đến 1.0
4. Tính F1 (hoặc số liệu bạn chọn) tại mỗi ngưỡng
5. Chọn ngưỡng tối đa hóa số liệu của bạn

```mermaid
flowchart LR
    A["Mô hình"] --> B["Dự đoán xác suất"]
    B --> C["Quét ngưỡng 0.0 đến 1.0"]
    C --> D["Tính F1 tại mỗi ngưỡng"]
    D --> E["Chọn ngưỡng tốt nhất"]
    E --> F["Dùng khi triển khai"]
```

Một mô hình có thể xuất ra $P(\text{gian lận}) = 0.15$ cho một giao dịch gian lận. Ở ngưỡng 0.5, nó bị phân loại là không gian lận. Ở ngưỡng 0.10, nó được bắt đúng. Hiệu chuẩn xác suất ít quan trọng hơn thứ hạng -- miễn là gian lận nhận xác suất cao hơn không gian lận, tồn tại một ngưỡng tách chúng.

### Học nhạy cảm với chi phí

Khái quát hóa của trọng số lớp. Thay vì chi phí đồng nhất, hãy gán chi phí phân loại sai cụ thể:

| | Dự đoán dương | Dự đoán âm |
|--|---|---|
| Thật sự dương | 0 (đúng) | $C_{\text{FN}} = 100$ |
| Thật sự âm | $C_{\text{FP}} = 1$ | 0 (đúng) |

Bỏ sót một giao dịch gian lận (FN) tốn kém gấp 100 lần một báo động giả (FP). Mô hình tối ưu hóa tổng chi phí, không phải tổng số lỗi.

Đây là cách tiếp cận có nguyên tắc nhất khi bạn có thể ước tính chi phí trong thế giới thực. Một chẩn đoán ung thư bị bỏ sót có chi phí rất khác với một báo động giả dẫn đến một lần sinh thiết bổ sung. Làm cho các chi phí này rõ ràng buộc các sự đánh đổi đúng đắn.

### Lưu đồ quyết định

```mermaid
flowchart TD
    A["Bắt đầu: tập dữ liệu mất cân bằng"] --> B{"Mất cân bằng đến mức nào?"}
    B -->|"< 70/30"| C["Nhẹ: thử trọng số lớp trước"]
    B -->|"70/30 đến 95/5"| D["Vừa: SMOTE + trọng số lớp"]
    B -->|"> 95/5"| E["Nặng: kết hợp nhiều chiến lược"]
    C --> F{"Đủ dữ liệu?"}
    D --> F
    E --> F
    F -->|"< 1000 mẫu"| G["Lấy mẫu quá mức hoặc SMOTE, tránh lấy mẫu dưới"]
    F -->|"1000-10000"| H["SMOTE + điều chỉnh ngưỡng"]
    F -->|"> 10000"| I["Lấy mẫu dưới thì OK, hoặc trọng số lớp"]
    G --> J["Huấn luyện + đánh giá bằng F1/AUPRC"]
    H --> J
    I --> J
    J --> K{"Recall đã đủ cao?"}
    K -->|"Chưa"| L["Hạ ngưỡng"]
    K -->|"Có"| M{"Precision chấp nhận được?"}
    M -->|"Chưa"| N["Tăng ngưỡng hoặc thêm đặc trưng"]
    M -->|"Có"| O["Triển khai"]
```

![Mẫu tổng hợp nằm trên đoạn nối một mẫu thiểu số với một láng giềng thiểu số. Chỉ áp dụng cho phần huấn luyện.](assets/class-imbalance.png)

*Mẫu tổng hợp nằm trên đoạn nối một mẫu thiểu số với một láng giềng thiểu số. Chỉ áp dụng cho phần huấn luyện.*

## Thực hành

### Bước 1: Sinh tập dữ liệu mất cân bằng

```python
import numpy as np


def make_imbalanced_data(n_majority=950, n_minority=50, seed=42):
    rng = np.random.RandomState(seed)

    X_maj = rng.randn(n_majority, 2) * 1.0 + np.array([0.0, 0.0])
    X_min = rng.randn(n_minority, 2) * 0.8 + np.array([2.5, 2.5])

    X = np.vstack([X_maj, X_min])
    y = np.concatenate([np.zeros(n_majority), np.ones(n_minority)])

    shuffle_idx = rng.permutation(len(y))
    return X[shuffle_idx], y[shuffle_idx]
```

### Bước 2: SMOTE từ đầu

```python
def euclidean_distance(a, b):
    return np.sqrt(np.sum((a - b) ** 2))


def find_k_neighbors(X, idx, k):
    distances = []
    for i in range(len(X)):
        if i == idx:
            continue
        d = euclidean_distance(X[idx], X[i])
        distances.append((i, d))
    distances.sort(key=lambda x: x[1])
    return [d[0] for d in distances[:k]]


def smote(X_minority, k=5, n_synthetic=100, seed=42):
    rng = np.random.RandomState(seed)
    n_samples = len(X_minority)
    k = min(k, n_samples - 1)
    synthetic = []

    for _ in range(n_synthetic):
        idx = rng.randint(0, n_samples)
        neighbors = find_k_neighbors(X_minority, idx, k)
        neighbor_idx = neighbors[rng.randint(0, len(neighbors))]
        t = rng.random()
        new_point = X_minority[idx] + t * (X_minority[neighbor_idx] - X_minority[idx])
        synthetic.append(new_point)

    return np.array(synthetic)
```

### Bước 3: Lấy mẫu quá mức và dưới ngẫu nhiên

```python
def random_oversample(X, y, seed=42):
    rng = np.random.RandomState(seed)
    classes, counts = np.unique(y, return_counts=True)
    max_count = counts.max()

    X_resampled = list(X)
    y_resampled = list(y)

    for cls, count in zip(classes, counts):
        if count < max_count:
            cls_indices = np.where(y == cls)[0]
            n_needed = max_count - count
            chosen = rng.choice(cls_indices, size=n_needed, replace=True)
            X_resampled.extend(X[chosen])
            y_resampled.extend(y[chosen])

    X_out = np.array(X_resampled)
    y_out = np.array(y_resampled)
    shuffle = rng.permutation(len(y_out))
    return X_out[shuffle], y_out[shuffle]


def random_undersample(X, y, seed=42):
    rng = np.random.RandomState(seed)
    classes, counts = np.unique(y, return_counts=True)
    min_count = counts.min()

    X_resampled = []
    y_resampled = []

    for cls in classes:
        cls_indices = np.where(y == cls)[0]
        chosen = rng.choice(cls_indices, size=min_count, replace=False)
        X_resampled.extend(X[chosen])
        y_resampled.extend(y[chosen])

    X_out = np.array(X_resampled)
    y_out = np.array(y_resampled)
    shuffle = rng.permutation(len(y_out))
    return X_out[shuffle], y_out[shuffle]
```

### Bước 4: Hồi quy logistic với trọng số lớp

```python
def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))


def logistic_regression_weighted(X, y, weights, lr=0.01, epochs=200):
    n_samples, n_features = X.shape
    w = np.zeros(n_features)
    b = 0.0

    for _ in range(epochs):
        z = X @ w + b
        pred = sigmoid(z)
        error = pred - y
        weighted_error = error * weights

        gradient_w = (X.T @ weighted_error) / n_samples
        gradient_b = np.mean(weighted_error)

        w -= lr * gradient_w
        b -= lr * gradient_b

    return w, b


def compute_class_weights(y):
    classes, counts = np.unique(y, return_counts=True)
    n_samples = len(y)
    n_classes = len(classes)
    weight_map = {}
    for cls, count in zip(classes, counts):
        weight_map[cls] = n_samples / (n_classes * count)
    return np.array([weight_map[yi] for yi in y])
```

### Bước 5: Điều chỉnh ngưỡng

```python
def find_optimal_threshold(y_true, y_probs, metric="f1"):
    best_threshold = 0.5
    best_score = -1.0

    for threshold in np.arange(0.05, 0.96, 0.01):
        y_pred = (y_probs >= threshold).astype(int)
        tp = np.sum((y_pred == 1) & (y_true == 1))
        fp = np.sum((y_pred == 1) & (y_true == 0))
        fn = np.sum((y_pred == 0) & (y_true == 1))

        if metric == "f1":
            precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
            recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
            score = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0
        elif metric == "recall":
            score = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        elif metric == "precision":
            score = tp / (tp + fp) if (tp + fp) > 0 else 0.0

        if score > best_score:
            best_score = score
            best_threshold = threshold

    return best_threshold, best_score
```

### Bước 6: Các hàm đánh giá

```python
def confusion_matrix_values(y_true, y_pred):
    tp = np.sum((y_pred == 1) & (y_true == 1))
    tn = np.sum((y_pred == 0) & (y_true == 0))
    fp = np.sum((y_pred == 1) & (y_true == 0))
    fn = np.sum((y_pred == 0) & (y_true == 1))
    return tp, tn, fp, fn


def compute_metrics(y_true, y_pred):
    tp, tn, fp, fn = confusion_matrix_values(y_true, y_pred)
    accuracy = (tp + tn) / (tp + tn + fp + fn)
    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0

    denom = np.sqrt(float((tp + fp) * (tp + fn) * (tn + fp) * (tn + fn)))
    mcc = (tp * tn - fp * fn) / denom if denom > 0 else 0.0

    return {
        "accuracy": accuracy,
        "precision": precision,
        "recall": recall,
        "f1": f1,
        "mcc": mcc,
    }
```

### Bước 7: So sánh mọi cách tiếp cận

```python
X, y = make_imbalanced_data(950, 50, seed=42)
split = int(0.8 * len(y))
X_train, X_test = X[:split], X[split:]
y_train, y_test = y[:split], y[split:]

# Baseline: no treatment
w_base, b_base = logistic_regression_weighted(
    X_train, y_train, np.ones(len(y_train)), lr=0.1, epochs=300
)
probs_base = sigmoid(X_test @ w_base + b_base)
preds_base = (probs_base >= 0.5).astype(int)

# Oversampled
X_over, y_over = random_oversample(X_train, y_train)
w_over, b_over = logistic_regression_weighted(
    X_over, y_over, np.ones(len(y_over)), lr=0.1, epochs=300
)
preds_over = (sigmoid(X_test @ w_over + b_over) >= 0.5).astype(int)

# SMOTE
minority_mask = y_train == 1
X_minority = X_train[minority_mask]
synthetic = smote(X_minority, k=5, n_synthetic=len(y_train) - 2 * int(minority_mask.sum()))
X_smote = np.vstack([X_train, synthetic])
y_smote = np.concatenate([y_train, np.ones(len(synthetic))])
w_sm, b_sm = logistic_regression_weighted(
    X_smote, y_smote, np.ones(len(y_smote)), lr=0.1, epochs=300
)
preds_smote = (sigmoid(X_test @ w_sm + b_sm) >= 0.5).astype(int)

# Class weights
sample_weights = compute_class_weights(y_train)
w_cw, b_cw = logistic_regression_weighted(
    X_train, y_train, sample_weights, lr=0.1, epochs=300
)
probs_cw = sigmoid(X_test @ w_cw + b_cw)
preds_cw = (probs_cw >= 0.5).astype(int)

# Threshold tuning (tune on a validation slice of the training set, not the test set)
val_split = int(0.75 * len(y_train))
X_tr, X_val = X_train[:val_split], X_train[val_split:]
y_tr, y_val = y_train[:val_split], y_train[val_split:]
w_val, b_val = logistic_regression_weighted(
    X_tr, y_tr, compute_class_weights(y_tr), lr=0.1, epochs=300
)
probs_val = sigmoid(X_val @ w_val + b_val)
best_thresh, best_f1 = find_optimal_threshold(y_val, probs_val, metric="f1")
preds_thresh = (probs_cw >= best_thresh).astype(int)
```

Tệp mã chạy tất cả nội dung này trong một script duy nhất và in kết quả.

## Áp dụng

Với scikit-learn và imbalanced-learn, các kỹ thuật này chỉ là một dòng lệnh:

```python
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, f1_score
from sklearn.model_selection import train_test_split
from imblearn.over_sampling import SMOTE
from imblearn.under_sampling import RandomUnderSampler
from imblearn.pipeline import Pipeline

X_train, X_test, y_train, y_test = train_test_split(X, y, stratify=y)

model_weighted = LogisticRegression(class_weight="balanced")
model_weighted.fit(X_train, y_train)
print(classification_report(y_test, model_weighted.predict(X_test)))

smote = SMOTE(random_state=42)
X_resampled, y_resampled = smote.fit_resample(X_train, y_train)
model_smote = LogisticRegression()
model_smote.fit(X_resampled, y_resampled)
print(classification_report(y_test, model_smote.predict(X_test)))

pipeline = Pipeline([
    ("smote", SMOTE()),
    ("model", LogisticRegression(class_weight="balanced")),
])
pipeline.fit(X_train, y_train)
print(classification_report(y_test, pipeline.predict(X_test)))
```

Các cài đặt từ đầu cho thấy chính xác mỗi kỹ thuật làm gì. SMOTE chỉ là nội suy k-NN trên lớp thiểu số. Trọng số lớp nhân vào hàm mất mát. Điều chỉnh ngưỡng là một vòng lặp for qua các điểm cắt. Không có phép màu.

## Đầu ra của bài

Bài học này tạo ra:
- `outputs/skill-imbalanced-data.md` -- một danh sách kiểm tra quyết định để xử lý các bài toán phân loại mất cân bằng

## Bài tập

1. **Borderline-SMOTE:** sửa cài đặt SMOTE để chỉ sinh mẫu tổng hợp cho các điểm thiểu số nằm gần ranh giới quyết định (những điểm có k láng giềng gần nhất bao gồm mẫu lớp đa số). So sánh kết quả với SMOTE chuẩn trên một tập dữ liệu có các lớp chồng lấn.

2. **Tối ưu ma trận *(chú thích: bảng số xếp theo hàng và cột)* chi phí:** cài đặt học nhạy cảm với chi phí trong đó ma trận chi phí là một tham số. Tạo một hàm nhận ma trận chi phí và trả về các dự đoán tối ưu giảm thiểu chi phí kỳ vọng. Thử nghiệm với các tỷ lệ chi phí khác nhau (1:10, 1:100, 1:1000) và vẽ đồ thị cách đánh đổi precision–recall thay đổi ra sao.

3. **Hiệu chuẩn ngưỡng:** cài đặt Platt scaling (khớp một hồi quy logistic trên đầu ra thô của mô hình để tạo xác suất đã hiệu chuẩn). So sánh đường precision–recall trước và sau khi hiệu chuẩn. Chứng minh rằng hiệu chuẩn không thay đổi thứ hạng (AUC giữ nguyên) nhưng làm xác suất có ý nghĩa hơn.

4. **Ensemble với balanced bagging:** huấn luyện nhiều mô hình, mỗi mô hình trên một mẫu bootstrap cân bằng (toàn bộ lớp thiểu số + một tập con ngẫu nhiên của lớp đa số). Trung bình các dự đoán của chúng. So sánh cách này với một mô hình đơn dùng SMOTE. Đo cả hiệu năng lẫn phương sai qua nhiều lần chạy.

5. **Thí nghiệm tỷ lệ mất cân bằng:** lấy một tập dữ liệu cân bằng và tăng dần tỷ lệ mất cân bằng (50/50, 70/30, 90/10, 95/5, 99/1). Với mỗi tỷ lệ, huấn luyện có và không có SMOTE. Vẽ đồ thị F1 theo tỷ lệ mất cân bằng cho cả hai cách tiếp cận. SMOTE bắt đầu tạo khác biệt đáng kể ở tỷ lệ nào?

## Thuật ngữ

| Thuật ngữ | Người ta hay nói | Nó thực sự nghĩa là |
|------|----------------|----------------------|
| Mất cân bằng lớp | "Một lớp có nhiều mẫu hơn hẳn" | Phân phối các lớp trong tập dữ liệu bị lệch đáng kể, khiến mô hình thiên về lớp đa số |
| SMOTE | "Lấy mẫu quá mức tổng hợp" | Tạo mẫu thiểu số mới bằng nội suy giữa các mẫu thiểu số hiện có và k láng giềng thiểu số gần nhất của chúng |
| Trọng số lớp | "Làm cho lỗi trên lớp hiếm đắt hơn" | Nhân hàm mất mát với trọng số theo lớp để mô hình phạt nặng hơn việc phân loại sai lớp thiểu số |
| Điều chỉnh ngưỡng | "Di chuyển ranh giới quyết định" | Thay đổi điểm cắt xác suất phân loại từ mặc định 0.5 sang một giá trị tối ưu hóa số liệu mong muốn |
| Đánh đổi precision–recall | "Không thể có cả hai" | Hạ ngưỡng bắt được nhiều dương tính hơn (recall cao hơn) nhưng cũng gắn cờ nhiều dương tính giả hơn (precision thấp hơn), và ngược lại |
| AUPRC | "Diện tích dưới đường PR" | Tóm tắt đường precision–recall thành một số duy nhất; hữu ích hơn AUC-ROC khi các lớp mất cân bằng nặng |
| Matthews Correlation Coefficient | "Thước đo cân bằng" | Tương quan giữa nhãn dự đoán và nhãn thực tế, chỉ cho điểm cao khi mô hình làm tốt trên cả hai lớp |
| Học nhạy cảm với chi phí | "Các sai lầm khác nhau tốn kém khác nhau" | Đưa chi phí phân loại sai trong thế giới thực vào mục tiêu huấn luyện để mô hình tối ưu tổng chi phí, không phải số lỗi |
| Lấy mẫu quá mức ngẫu nhiên | "Sao chép lớp thiểu số" | Lặp lại các mẫu lớp thiểu số để cân bằng số đếm lớp; đơn giản nhưng có nguy cơ quá khớp các điểm bị sao chép |

## Đọc thêm
- [SMOTE: Synthetic Minority Over-sampling Technique (Chawla et al., 2002)](https://arxiv.org/abs/1106.1813) -- bài báo SMOTE gốc, vẫn là công trình được trích dẫn nhiều nhất về học mất cân bằng
- [Learning from Imbalanced Data (He & Garcia, 2009)](https://ieeexplore.ieee.org/document/5128907) -- khảo sát toàn diện bao gồm các phương pháp lấy mẫu, nhạy cảm chi phí và thuật toán
- [imbalanced-learn documentation](https://imbalanced-learn.org/stable/) -- thư viện Python với các biến thể SMOTE, chiến lược lấy mẫu dưới và tích hợp pipeline
- [The Precision-Recall Plot Is More Informative than the ROC Plot (Saito & Rehmsmeier, 2015)](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0118432) -- khi nào và vì sao nên thích đường cong PR hơn đường cong ROC cho các bài toán mất cân bằng

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/anomaly-detection) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/feature-selection)
