---
schema: 1
id: feature-selection
legacyId: phase-02-ml-fundamentals/18-feature-selection
title: Chọn đặc trưng
order: 18
numLabel: "18"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 02, bài 01–09, đặc biệt bài 08 về kỹ thuật đặc trưng.
summary: Số lượng đặc trưng không quyết định chất lượng. Hãy giữ các cột thật sự
  chứa tín hiệu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/18-feature-selection/docs/en.md
---

## Mục tiêu học tập
- Tự viết bộ lọc phương sai, thông tin tương hỗ, phương pháp bao RFE, phương pháp nhúng L1 và độ quan trọng của cây. Phần bài tập bổ sung chọn tiến.
- Giải thích vì sao thông tin tương hỗ có thể thấy quan hệ phi tuyến mà tương quan bỏ lỡ.
- So L1 với RFE về cách chọn và chi phí.
- Ghép nhiều phương pháp thành pipeline và đo hiệu năng trên dữ liệu giữ riêng.

## Vấn đề

Bạn có 500 đặc trưng. Mô hình học chậm, dễ quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)* và khó giải thích. Thêm nhiều đặc trưng nữa có thể làm kết quả xấu hơn.
Khi số chiều tăng, không gian mở rộng rất nhanh, điểm trở nên thưa và các khoảng cách có thể khó phân biệt. Cần nhiều dữ liệu hơn để nhận ra tín hiệu, trong khi cột nhiễu tăng nguy cơ quá khớp.
Chọn đặc trưng loại nhiễu và dư thừa, giữ cột hữu ích cho đích. Có thể giúp học nhanh, khái quát hóa tốt và dễ giải thích hơn.

Mục tiêu là dùng đúng thông tin.

## Khái niệm

### Ba nhóm phương pháp

Có ba cách phân nhóm thường dùng.

```mermaid
flowchart TD
    A["Chọn đặc trưng"] --> B["Lọc"]
    A --> C["Bao"]
    A --> D["Nhúng"]
    B --> E["Phương sai, tương quan, thông tin tương hỗ, chi bình phương"]
    C --> F["RFE, chọn tiến, loại lùi"]
    D --> G["Lasso, độ quan trọng của cây, Elastic Net"]
```

**Lọc.** Đo thống kê từng cột mà chưa huấn luyện mô hình. Nhanh nhưng ít thấy tương tác.

**Bao.** Khớp mô hình với nhiều tập con cột và dùng điểm để chọn. Có thể tận dụng tương tác nhưng phải học lại nhiều lần.
**Nhúng.** Chọn ngay trong lúc khớp. L1 cho trọng số 0 và cây chọn cột để chia.

### Ngưỡng phương sai

Bộ lọc cơ bản loại cột gần như chỉ có một giá trị.

Nếu 999 trên 1.000 hàng có giá trị 0, phương sai rất nhỏ. Cần đánh giá trước khi bỏ vì mẫu hiếm đôi khi chính là tín hiệu.

$$
\text{variance}(x) = \text{mean}\bigl((x - \text{mean}(x))^2\bigr)
$$

Chọn ngưỡng, ví dụ 0.01. Bỏ cột có phương sai thấp hơn mà không cần đích.

Dùng trước phương pháp đắt hơn để loại cột hằng với chi phí thấp.

Phương sai cao vẫn có thể là nhiễu. Ngưỡng này chỉ là lớp lọc sơ bộ.

### Thông tin tương hỗ

Đo mức biết đặc trưng $X $ làm giảm bất định của đích $ Y$.

$$
I(X; Y) = \sum_x \sum_y p(x, y) \cdot \log \frac{p(x, y)}{p(x) \cdot p(y)}
$$

Nếu độc lập, $p(x,y)=p(x)p(y)$ nên log tỉ số bằng 0 và $ I(X;Y)=0$. Phụ thuộc mạnh hơn có thể cho thông tin tương hỗ cao.
Tương quan tuyến tính có thể bằng 0 dù quan hệ là bậc hai hoặc tuần hoàn. Thông tin tương hỗ có thể thấy những quan hệ đó.

Một cách ước lượng cho đặc trưng liên tục là chia khoảng. Quá ít khoảng mất thông tin, quá nhiều làm ước lượng nhiễu. Thử khoảng $\sqrt n $ hoặc quy tắc Sturges $ 1+\log_2 n$.

```mermaid
flowchart TD
    A["Đặc trưng X"] --> B["Chia thành khoảng"]
    B --> C["Ước lượng p(x,y)"]
    C --> D["Tính thông tin tương hỗ"]
    D --> E["Xếp hạng theo điểm"]
    E --> F["Chọn K đặc trưng đầu"]
```

### Loại đặc trưng đệ quy (RFE)

RFE dùng độ quan trọng do mô hình cung cấp và lặp việc loại cột.

1. Huấn luyện với toàn bộ đặc trưng còn lại.
2. Xếp hạng bằng hệ số của mô hình tuyến tính hoặc mức giảm hỗn tạp của cây.
3. Bỏ cột kém nhất hoặc một nhóm cột kém.
4. Lặp đến khi còn đúng số cột yêu cầu.

```mermaid
flowchart TD
    A["Bắt đầu với N cột"] --> B["Huấn luyện mô hình"]
    B --> C["Xếp theo độ quan trọng"]
    C --> D["Bỏ cột có điểm thấp nhất"]
    D --> E{"Đủ số cột mong muốn?"}
    E -->|"Chưa"| B
    E -->|"Rồi"| F["Trả tập đặc trưng"]
```

Vì mô hình xem các cột đang có cùng nhau, việc bỏ cột này thay đổi đánh giá cột khác. RFE có thể xét tương tác mà lớp lọc từng cột không thấy.
Bỏ từng cột từ 500 còn 10 mất 490 lần loại bỏ và xấp xỉ chừng ấy lần khớp. Có thể bỏ 10% thấp nhất ở mỗi vòng để giảm chi phí.

### Chính quy hóa L1 (Lasso)

Cộng tổng trị tuyệt đối trọng số vào loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*.

$$
\text{loss} = \text{prediction\_error} + \alpha \cdot \sum \lvert w_i \rvert
$$

Alpha cao hơn tăng mức phạt và thường tạo nhiều trọng số bằng 0.
Miền ràng buộc L1 là hình thoi trong hai chiều, có các góc nằm trên trục. Nghiệm dễ chạm góc với một số trọng số bằng 0. Miền L2 tròn nên thường chỉ co trọng số.

L1 là chọn nhúng vì mô hình học luôn cột nào được giữ. Trọng số 0 làm cột mất ảnh hưởng trong mô hình.
Chỉ cần một lần khớp. Với các cột tương quan, L1 có thể giữ một đại diện. Nhiều thư viện tuyến tính hỗ trợ trực tiếp.

Với mô hình tuyến tính, L1 chỉ thấy tác động theo dạng đặc trưng được cung cấp. Quan hệ phi tuyến cần được biểu diễn thêm.

### Độ quan trọng dựa trên cây

Cây, rừng hoặc boosting xếp hạng theo tổng giảm hỗn tạp của các phép chia. Phân loại dùng Gini hoặc entropy, hồi quy dùng phương sai.

Ví dụ cho rừng gồm $T$ cây.

$$
\text{importance}(\text{feature}_j) = \frac{1}{T} \sum_{\text{all trees}} \; \sum_{\text{all nodes splitting on } \text{feature}_j} (\text{n\_samples} \cdot \text{impurity\_decrease})
$$

Điểm chuẩn hóa cho biết đóng góp tương đối. Cây có thể học quan hệ phi tuyến và tương tác.
Mức giảm hỗn tạp ưu tiên cột có nhiều giá trị riêng biệt. Một ID nhiễu có nhiều ngưỡng nên có thể được điểm cao giả. Hãy so thêm với độ quan trọng hoán vị.

### Độ quan trọng hoán vị

Phương pháp này có thể áp dụng với các họ mô hình khác nhau.

1. Huấn luyện rồi đo điểm mốc trên tập xác thực.
2. Xáo trộn giá trị từng cột một và đo điểm giảm bao nhiêu.
3. Điểm giảm lớn thường biểu thị mô hình phụ thuộc mạnh vào cột.

Khi xáo cột mà điểm ít đổi, mô hình ít dựa vào cột đó trong thiết lập thử. Các cột tương quan có thể thay thế nhau.
Phương pháp không trực tiếp chịu thiên lệch số ngưỡng như điểm MDI nhưng cần đánh giá lại cho từng cột, thường lặp vài lần.

### So sánh phương pháp

| Phương pháp | Nhóm | Tốc độ | Phi tuyến | Tương tác |
|--------|------|-------|-----------|---------------------|
| Ngưỡng phương sai | Lọc | Rất nhanh | Không | Không |
| Thông tin tương hỗ | Lọc | Nhanh | Có | Nếu xét từng cột, không |
| Lọc tương quan | Lọc | Nhanh | Không | Không |
| RFE | Bao | Chậm | Tùy mô hình | Có thể |
| L1/Lasso | Nhúng | Nhanh | Tuyến tính | Cần biểu diễn trước |
| Độ quan trọng của cây | Nhúng | Vừa | Có | Có |
| Hoán vị | Độc lập kiểu mô hình | Chậm | Có thể | Tùy mô hình |

### Sơ đồ chọn phương pháp

```mermaid
flowchart TD
    A["Chọn đặc trưng"] --> B{"Có bao nhiêu cột?"}
    B -->|"Dưới 50"| C["Thử phương sai và thông tin tương hỗ"]
    B -->|"50–500"| D["Lọc phương sai, dùng L1 hoặc cây"]
    B -->|"Trên 500"| E["Lọc rồi dùng RFE trên phần còn lại"]

    C --> F{"Mô hình thuộc loại nào?"}
    D --> F
    E --> F
    F -->|"Tuyến tính"| G["Thử chính quy hóa L1"]
    F -->|"Cây"| H["So điểm cây và hoán vị"]
    F -->|"Khác"| I["Dùng RFE với mô hình"]

    G --> J["So điểm xác thực với toàn bộ cột"]
    H --> J
    I --> J

    J --> K{"Hiệu năng cải thiện?"}
    K -->|"Có"| L["Dùng tập đã chọn"]
    K -->|"Chưa"| M["Thử phương pháp khác hoặc giữ mọi cột"]
```

![Giữ cột có tín hiệu và bỏ cột hằng, nhiễu hoặc bản sao dư thừa. Xác nhận lựa chọn trên dữ liệu giữ riêng.](assets/f3-feature-prune.png)

*Giữ cột có tín hiệu và bỏ cột hằng, nhiễu hoặc bản sao dư thừa. Xác nhận lựa chọn trên dữ liệu giữ riêng.*

## Thực hành

### Bước 1. Tạo dữ liệu biết cấu trúc đặc trưng

```python
import numpy as np


def make_feature_selection_data(n_samples=500, seed=42):
    rng = np.random.RandomState(seed)

    x1 = rng.randn(n_samples)
    x2 = rng.randn(n_samples)
    x3 = rng.randn(n_samples)
    x4 = x1 + 0.1 * rng.randn(n_samples)
    x5 = x2 + 0.1 * rng.randn(n_samples)

    informative = np.column_stack([x1, x2, x3, x4, x5])

    correlated = np.column_stack([
        x1 * 0.9 + 0.1 * rng.randn(n_samples),
        x2 * 0.8 + 0.2 * rng.randn(n_samples),
        x3 * 0.7 + 0.3 * rng.randn(n_samples),
        x1 * 0.5 + x2 * 0.5 + 0.1 * rng.randn(n_samples),
        x2 * 0.6 + x3 * 0.4 + 0.1 * rng.randn(n_samples),
    ])

    noise = rng.randn(n_samples, 10) * 0.5

    X = np.hstack([informative, correlated, noise])
    y = (2 * x1 - 1.5 * x2 + x3 + 0.5 * rng.randn(n_samples) > 0).astype(int)

    feature_names = (
        [f"info_{i}" for i in range(5)]
        + [f"corr_{i}" for i in range(5)]
        + [f"noise_{i}" for i in range(10)]
    )

    return X, y, feature_names
```

Cột 0–4 có tín hiệu, trong đó 3 và 4 là bản tương quan của 0 và 1. Cột 5–9 tương quan với cột hữu ích. Cột 10–19 là nhiễu thuần. Kiểm tra nhóm đầu có điểm cao và nhóm cuối có điểm thấp.

### Bước 2. Lọc ngưỡng phương sai

```python
def variance_threshold(X, threshold=0.01):
    variances = np.var(X, axis=0)
    mask = variances > threshold
    return mask, variances
```

### Bước 3. Thông tin tương hỗ cho biến rời rạc

```python
def discretize(x, n_bins=10):
    min_val, max_val = x.min(), x.max()
    if max_val == min_val:
        return np.zeros_like(x, dtype=int)
    bin_edges = np.linspace(min_val, max_val, n_bins + 1)
    binned = np.digitize(x, bin_edges[1:-1])
    return binned


def mutual_information(X, y, n_bins=10):
    n_samples, n_features = X.shape
    mi_scores = np.zeros(n_features)

    y_vals, y_counts = np.unique(y, return_counts=True)
    p_y = y_counts / n_samples

    for f in range(n_features):
        x_binned = discretize(X[:, f], n_bins)
        x_vals, x_counts = np.unique(x_binned, return_counts=True)
        p_x = dict(zip(x_vals, x_counts / n_samples))

        mi = 0.0
        for xv in x_vals:
            for yi, yv in enumerate(y_vals):
                joint_mask = (x_binned == xv) & (y == yv)
                p_xy = np.sum(joint_mask) / n_samples
                if p_xy > 0:
                    mi += p_xy * np.log(p_xy / (p_x[xv] * p_y[yi]))
        mi_scores[f] = mi

    return mi_scores
```

### Bước 4. Loại đặc trưng đệ quy

```python
def simple_logistic_importance(X, y, lr=0.1, epochs=100):
    n_samples, n_features = X.shape
    w = np.zeros(n_features)
    b = 0.0

    for _ in range(epochs):
        z = X @ w + b
        pred = 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))
        error = pred - y
        w -= lr * (X.T @ error) / n_samples
        b -= lr * np.mean(error)

    return w, b


def rfe(X, y, n_features_to_select=5, lr=0.1, epochs=100):
    n_total = X.shape[1]
    remaining = list(range(n_total))
    rankings = np.ones(n_total, dtype=int)
    rank = n_total

    while len(remaining) > n_features_to_select:
        X_subset = X[:, remaining]
        w, _ = simple_logistic_importance(X_subset, y, lr, epochs)
        importances = np.abs(w)

        least_idx = np.argmin(importances)
        original_idx = remaining[least_idx]
        rankings[original_idx] = rank
        rank -= 1
        remaining.pop(least_idx)

    for idx in remaining:
        rankings[idx] = 1

    selected_mask = rankings == 1
    return selected_mask, rankings
```

### Bước 5. Chọn bằng L1

```python
def soft_threshold(w, alpha):
    return np.sign(w) * np.maximum(np.abs(w) - alpha, 0)


def l1_feature_selection(X, y, alpha=0.1, lr=0.01, epochs=500):
    n_samples, n_features = X.shape
    w = np.zeros(n_features)
    b = 0.0

    for _ in range(epochs):
        z = X @ w + b
        pred = 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))
        error = pred - y

        gradient_w = (X.T @ error) / n_samples
        gradient_b = np.mean(error)

        w -= lr * gradient_w
        w = soft_threshold(w, lr * alpha)
        b -= lr * gradient_b

    selected_mask = np.abs(w) > 1e-6
    return selected_mask, w
```

### Bước 6. Độ quan trọng từ cây đơn giản

```python
def gini_impurity(y):
    if len(y) == 0:
        return 0.0
    classes, counts = np.unique(y, return_counts=True)
    probs = counts / len(y)
    return 1.0 - np.sum(probs ** 2)


def best_split(X, y, feature_idx):
    values = np.unique(X[:, feature_idx])
    if len(values) <= 1:
        return None, -1.0

    best_threshold = None
    best_gain = -1.0
    parent_gini = gini_impurity(y)
    n = len(y)

    for i in range(len(values) - 1):
        threshold = (values[i] + values[i + 1]) / 2.0
        left_mask = X[:, feature_idx] <= threshold
        right_mask = ~left_mask

        n_left = np.sum(left_mask)
        n_right = np.sum(right_mask)

        if n_left == 0 or n_right == 0:
            continue

        gain = parent_gini - (n_left / n) * gini_impurity(y[left_mask]) - (n_right / n) * gini_impurity(y[right_mask])

        if gain > best_gain:
            best_gain = gain
            best_threshold = threshold

    return best_threshold, best_gain


def tree_importance(X, y, n_trees=50, max_depth=5, seed=42):
    rng = np.random.RandomState(seed)
    n_samples, n_features = X.shape
    importances = np.zeros(n_features)

    for _ in range(n_trees):
        sample_idx = rng.choice(n_samples, size=n_samples, replace=True)
        feature_subset = rng.choice(n_features, size=max(1, int(np.sqrt(n_features))), replace=False)

        X_boot = X[sample_idx]
        y_boot = y[sample_idx]

        tree_imp = _build_tree_importance(X_boot, y_boot, feature_subset, max_depth)
        importances += tree_imp

    total = importances.sum()
    if total > 0:
        importances /= total

    return importances


def _build_tree_importance(X, y, feature_subset, max_depth, depth=0):
    n_features = X.shape[1]
    importances = np.zeros(n_features)

    if depth >= max_depth or len(np.unique(y)) <= 1 or len(y) < 4:
        return importances

    best_feature = None
    best_threshold = None
    best_gain = -1.0

    for f in feature_subset:
        threshold, gain = best_split(X, y, f)
        if gain > best_gain:
            best_gain = gain
            best_feature = f
            best_threshold = threshold

    if best_feature is None or best_gain <= 0:
        return importances

    importances[best_feature] += best_gain * len(y)

    left_mask = X[:, best_feature] <= best_threshold
    right_mask = ~left_mask

    importances += _build_tree_importance(X[left_mask], y[left_mask], feature_subset, max_depth, depth + 1)
    importances += _build_tree_importance(X[right_mask], y[right_mask], feature_subset, max_depth, depth + 1)

    return importances
```

### Bước 7. So tất cả phương pháp

Mã chạy năm phương pháp trên cùng dữ liệu giả lập rồi in bảng các cột được chọn.

## Áp dụng

Với scikit-learn, có thể đưa bước chọn trực tiếp vào pipeline.

```python
from sklearn.feature_selection import (
    VarianceThreshold,
    mutual_info_classif,
    RFE,
    SelectFromModel,
)
from sklearn.linear_model import Lasso, LogisticRegression
from sklearn.ensemble import RandomForestClassifier

vt = VarianceThreshold(threshold=0.01)
X_filtered = vt.fit_transform(X)

mi_scores = mutual_info_classif(X, y)
top_k = np.argsort(mi_scores)[-10:]

rfe_selector = RFE(LogisticRegression(), n_features_to_select=10)
rfe_selector.fit(X, y)
X_rfe = rfe_selector.transform(X)

lasso_selector = SelectFromModel(Lasso(alpha=0.01))
lasso_selector.fit(X, y)
X_lasso = lasso_selector.transform(X)

rf = RandomForestClassifier(n_estimators=100)
rf.fit(X, y)
importances = rf.feature_importances_
```

Bản tự viết cho thấy phép toán. Lọc phương sai dùng `var(X, axis=0)` và mặt nạ. Thông tin tương hỗ đếm bảng chéo. RFE lặp khớp, xếp và bỏ. L1 cập nhật với phép ngưỡng mềm. Cây cộng mức giảm hỗn tạp từ từng split.
sklearn thêm cách ước lượng ổn định hơn, mã tối ưu và hỗ trợ pipeline. Ví dụ `mutual_info_classif` dùng các láng giềng gần thay vì chia khoảng.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/skill-feature-selector.md` hướng dẫn nhanh cách chọn phương pháp.

## Bài tập

1. **Chọn tiến.** Bắt đầu chưa có cột. Mỗi bước thêm cột cải thiện điểm nhất. Dừng khi thêm không có ích. So cột được chọn, tốc độ và điểm với RFE.
2. **Chọn ổn định.** Chạy L1 50 lần trên mẫu con ngẫu nhiên 80% với alpha hơi khác nhau. Đếm tần suất được chọn. So nhóm xuất hiện trên 80% với một lần chạy L1.
3. **Phát hiện đa cộng tuyến.** Tính ma trận *(chú thích: bảng số xếp theo hàng và cột)* tương quan. Với cặp vượt ngưỡng, ví dụ 0.9, giữ cột có thông tin tương hỗ với đích cao hơn. Thử trên dữ liệu giả lập và kiểm tra cột dư thừa đã bị bỏ.
4. **Pipeline.** Lọc phương sai trước, giữ nửa số cột đứng đầu theo thông tin tương hỗ, rồi chạy RFE. So tốc độ và accuracy với RFE trên toàn bộ cột.
5. **Tự viết độ quan trọng hoán vị.** Xáo mỗi cột 10 lần và lấy giảm F1 trung bình. So thứ hạng với điểm cây và giải thích bất đồng do các cột tương quan.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Phương pháp lọc | Chấm cột độc lập | Dựa vào thống kê, chưa huấn luyện mô hình. |
| Phương pháp bao | Dùng hiệu năng mô hình | Huấn luyện trên nhiều tập con để đánh giá. |
| Phương pháp nhúng | Chọn khi khớp | Ví dụ L1 đưa trọng số về 0. |
| Thông tin tương hỗ | Mức hiểu thêm về đích | Đo giảm bất định của $Y $ khi biết $ X$, kể cả phụ thuộc phi tuyến. |
| RFE | Khớp, xếp, bỏ rồi lặp | Loại dần cột kém đến số mục tiêu. |
| L1/Lasso | Tạo nghiệm thưa | Phạt tổng trị tuyệt đối trọng số. |
| Ngưỡng phương sai | Bỏ cột gần hằng | Bỏ đặc trưng có phương sai dưới ngưỡng. |
| Độ quan trọng đặc trưng | Mức đóng góp | Có thể dựa trên giảm hỗn tạp hoặc độ lớn hệ số. |
| Độ quan trọng hoán vị | Xáo trộn rồi đo | Đo độ giảm điểm khi xáo giá trị của một cột. |
| Lời nguyền số chiều | Nhiều chiều, dữ liệu thưa | Thể tích tăng nhanh và khoảng cách khó phân biệt. |

## Đọc thêm
- [An Introduction to Variable and Feature Selection (Guyon & Elisseeff, 2003)](https://jmlr.org/papers/v3/guyon03a.html) · Khảo sát nền tảng về chọn biến và chọn đặc trưng.
- [scikit-learn Feature Selection Guide](https://scikit-learn.org/stable/modules/feature_selection.html) · Tài liệu thực hành cho phương pháp lọc, bao và nhúng.
- [Stability Selection (Meinshausen & Buhlmann, 2010)](https://arxiv.org/abs/0809.2932) · Kết hợp lấy mẫu con với chọn đặc trưng để tăng ổn định.
- [Beware Default Random Forest Importances (Strobl et al., 2007)](https://bmcbioinformatics.biomedcentral.com/articles/10.1186/1471-2105-8-25) · Phân tích thiên lệch độ quan trọng mặc định của rừng và đề xuất cách tính có điều kiện.

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/imbalanced-data) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/ml-system-design)
