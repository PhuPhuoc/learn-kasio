---
schema: 1
id: feature-engineering
legacyId: phase-02-ml-fundamentals/08-feature-engineering
title: Kỹ thuật đặc trưng và chọn đặc trưng
order: 8
numLabel: "08"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 01 (thống kê cho ML, đại số tuyến tính) và bài 01–07 của Phase 02.
summary: Một đặc trưng tốt có thể đáng giá hơn hàng nghìn điểm dữ liệu bổ sung.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/08-feature-engineering/docs/en.md
---

## Mục tiêu học tập

- Tự viết chuẩn hóa, đổi thang min–max, log và chia khoảng, rồi biết khi nào dùng từng phép.
- Viết one-hot, mã hóa nhãn và mã hóa theo đích. Nhận biết rò rỉ dữ liệu ở phương pháp cuối.
- Tự viết bộ vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* hóa TF-IDF và giải thích vì sao thường tốt hơn số đếm thô khi phân loại văn bản.
- Giảm số chiều bằng bộ lọc theo phương sai, tương quan và thông tin tương hỗ.

## Vấn đề

Bạn có dữ liệu, chọn và huấn luyện một thuật toán nhưng kết quả chỉ ở mức vừa phải. Đổi sang mô hình khó hơn rồi mất cả tuần chỉnh siêu tham số cũng chỉ cải thiện ít.

Sau đó, một người tạo đặc trưng tốt hơn từ dữ liệu thô và dùng hồi quy logistic đơn giản để vượt mô hình boosting đã chỉnh.
Chất lượng biểu diễn rất quan trọng trong ML cổ điển. Khi dự đoán giá nhà, diện tích và số phòng ngủ đưa ra tín hiệu trực tiếp hơn một địa chỉ để nguyên dạng chuỗi. Mô hình chỉ khai thác được thông tin đầu vào.
Kỹ thuật đặc trưng biến dữ liệu thô thành biểu diễn làm mẫu dễ nhận ra. Chọn đặc trưng loại cột bổ sung nhiễu hoặc dư thừa. Hai việc này thường tác động mạnh tới kết quả.

## Khái niệm

### Quy trình tạo đặc trưng

```mermaid
flowchart TD
    A["Dữ liệu thô"] --> B["Xử lý giá trị thiếu"]
    B --> C["Biến đổi cột số"]
    B --> D["Mã hóa nhóm"]
    B --> E["Tạo đặc trưng văn bản"]
    C --> F["Tạo tương tác"]
    D --> F
    E --> F
    F --> G["Chọn đặc trưng"]
    G --> H["Đầu vào cho mô hình"]
```

### Đặc trưng số

Dữ liệu số thô thường cần qua một số phép biến đổi.

**Đổi thang.** Đưa các cột về thang gần nhau để K-Means, KNN và SVM không bị một cột chi phối. Min–max đưa về $[0,1]$. Chuẩn hóa z-score đưa về trung bình 0, độ lệch chuẩn 1.

**Log.** Nén phân phối lệch phải như thu nhập, dân số, số lần xuất hiện từ. Quan hệ nhân trở thành quan hệ cộng trong miền log.
**Chia khoảng.** Đưa biến liên tục về nhóm, ví dụ nhóm tuổi. Hữu ích khi quan hệ với đích có dạng thay đổi theo từng bậc.

**Đặc trưng đa thức.** Tạo $x^2 $, $ x^3 $ hoặc $ x_1x_2$. Tăng số cột nhưng cho mô hình tuyến tính học quan hệ phi tuyến theo đầu vào.

### Đặc trưng phân loại

Mô hình cần số, nên mỗi giá trị phân loại cần được mã hóa phù hợp.

**One-hot.** Tạo một cột 0/1 cho mỗi màu đỏ, xanh dương và xanh lá, như `is_red`. Cách này phù hợp khi ít giá trị phân biệt và tạo rất nhiều cột nếu số nhóm lớn.

**Mã hóa nhãn.** Ánh xạ đỏ=0, xanh dương=1, xanh lá=2. Nếu thuật toán hiểu các mã là số có thứ tự, phép gán này có thể tạo trật tự giả. Cần thận trọng cả với cây chia ngưỡng.
**Mã hóa theo đích.** Thay mỗi nhóm bằng trung bình giá trị đích của nhóm đó. Chỉ học thống kê từ tập huấn luyện; trong huấn luyện có thể dùng mã hóa ngoài fold để tránh rò rỉ từ chính mẫu.

### Đặc trưng văn bản

**Vector đếm.** Đếm lần xuất hiện của mỗi từ. Trong “the cat sat on the mat”, `the` có số đếm 2, các từ còn lại có số đếm 1.

**TF-IDF.** Nhân tần suất từ với tần suất tài liệu nghịch đảo. Từ có ở nhiều tài liệu như `the` được giảm trọng số, còn từ có tính phân biệt được tăng trọng số tương đối.

$$
\begin{aligned}
\text{TF}(\text{word}, \text{doc}) &= \frac{\text{count(word in doc)}}{\text{total words in doc}} \\
\text{IDF}(\text{word}) &= \log \frac{\text{total docs}}{\text{docs containing word}} \\
\text{TF-IDF} &= \text{TF} \cdot \text{IDF}
\end{aligned}
$$

### Giá trị thiếu

Các cách xử lý lỗ hổng trong dữ liệu thật gồm
- **Bỏ hàng.** Phù hợp khi thiếu ít và xảy ra ngẫu nhiên.
- **Điền trung bình hoặc trung vị.** Giữ một đại lượng trung tâm. Trung vị ít nhạy với ngoại lệ. Điền cùng một số tạo đỉnh nhân tạo và có thể giảm phương sai.
- **Điền mode.** Dùng giá trị phổ biến nhất cho cột phân loại.
- **Thêm cờ thiếu.** Tạo cột 0/1 như `was_this_missing` trước khi điền. Tình trạng thiếu tự nó có thể mang tín hiệu.
- **Điền theo thời gian.** Dùng giá trị trước hoặc sau khi mục đích và dữ liệu cho phép. Khi dự báo, tránh lấy thông tin tương lai.

### Tương tác đặc trưng

Có tín hiệu xuất hiện khi kết hợp nhiều cột. Chẳng hạn $\text{BMI}=\text{cân nặng}/\text{chiều cao}^2$ kết hợp chiều cao và cân nặng. Số tương tác tăng nhanh nên dùng kiến thức miền để chọn.

### Chọn đặc trưng

Cột không liên quan tăng nhiễu, thời gian huấn luyện và nguy cơ quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)*.

**Phương pháp lọc trước mô hình**
- Tương quan. Bỏ bớt những cột tương quan cao với nhau vì có thể dư thừa.
- Thông tin tương hỗ. Đo mức giảm bất định về giá trị đích khi biết đặc trưng.
- Ngưỡng phương sai. Bỏ cột gần như không thay đổi.
**Phương pháp dựa trên mô hình**
- Lasso với phạt L1 có thể đưa trọng số cột không cần thiết về đúng 0. Đây là phương pháp nhúng.
- Loại đặc trưng đệ quy. Huấn luyện, bỏ cột kém quan trọng nhất rồi lặp. Đây là phương pháp bao.

Mô hình với 10 đặc trưng tốt thường đáng tin hơn khi cộng thêm 90 cột nhiễu. Cột nhiễu tạo thêm cơ hội để học các mẫu không lặp lại trên dữ liệu mới.

![Trước chuẩn hóa, cột A trải rộng hơn rất nhiều. Sau chuẩn hóa, mỗi cột có trung bình 0 và độ lệch chuẩn 1.](assets/feature-scaling.png)

*Trước chuẩn hóa, cột A trải rộng hơn rất nhiều. Sau chuẩn hóa, mỗi cột có trung bình 0 và độ lệch chuẩn 1.*

## Thực hành

### Bước 1. Tự viết phép biến đổi số

```python
import math


def min_max_scale(values):
    min_val = min(values)
    max_val = max(values)
    if max_val == min_val:
        return [0.0] * len(values)
    return [(v - min_val) / (max_val - min_val) for v in values]


def standardize(values):
    n = len(values)
    mean = sum(values) / n
    variance = sum((v - mean) ** 2 for v in values) / n
    std = math.sqrt(variance) if variance > 0 else 1.0
    return [(v - mean) / std for v in values]


def log_transform(values):
    return [math.log(v + 1) for v in values]


def bin_values(values, n_bins=5):
    min_val = min(values)
    max_val = max(values)
    bin_width = (max_val - min_val) / n_bins
    if bin_width == 0:
        return [0] * len(values)
    result = []
    for v in values:
        bin_idx = int((v - min_val) / bin_width)
        bin_idx = min(bin_idx, n_bins - 1)
        result.append(bin_idx)
    return result


def polynomial_features(row, degree=2):
    n = len(row)
    result = list(row)
    if degree >= 2:
        for i in range(n):
            result.append(row[i] ** 2)
        for i in range(n):
            for j in range(i + 1, n):
                result.append(row[i] * row[j])
    return result
```

### Bước 2. Mã hóa dữ liệu phân loại

```python
def one_hot_encode(values):
    categories = sorted(set(values))
    cat_to_idx = {cat: i for i, cat in enumerate(categories)}
    n_cats = len(categories)

    encoded = []
    for v in values:
        row = [0] * n_cats
        row[cat_to_idx[v]] = 1
        encoded.append(row)

    return encoded, categories


def label_encode(values):
    categories = sorted(set(values))
    cat_to_int = {cat: i for i, cat in enumerate(categories)}
    return [cat_to_int[v] for v in values], cat_to_int


def target_encode(feature_values, target_values, smoothing=10):
    global_mean = sum(target_values) / len(target_values)

    category_stats = {}
    for feat, target in zip(feature_values, target_values):
        if feat not in category_stats:
            category_stats[feat] = {"sum": 0.0, "count": 0}
        category_stats[feat]["sum"] += target
        category_stats[feat]["count"] += 1

    encoding = {}
    for cat, stats in category_stats.items():
        cat_mean = stats["sum"] / stats["count"]
        weight = stats["count"] / (stats["count"] + smoothing)
        encoding[cat] = weight * cat_mean + (1 - weight) * global_mean

    return [encoding[v] for v in feature_values], encoding
```

### Bước 3. Tạo đặc trưng văn bản

```python
def count_vectorize(documents):
    vocab = {}
    idx = 0
    for doc in documents:
        for word in doc.lower().split():
            if word not in vocab:
                vocab[word] = idx
                idx += 1

    vectors = []
    for doc in documents:
        vec = [0] * len(vocab)
        for word in doc.lower().split():
            vec[vocab[word]] += 1
        vectors.append(vec)

    return vectors, vocab


def tfidf(documents):
    n_docs = len(documents)

    vocab = {}
    idx = 0
    for doc in documents:
        for word in doc.lower().split():
            if word not in vocab:
                vocab[word] = idx
                idx += 1

    doc_freq = {}
    for doc in documents:
        seen = set()
        for word in doc.lower().split():
            if word not in seen:
                doc_freq[word] = doc_freq.get(word, 0) + 1
                seen.add(word)

    vectors = []
    for doc in documents:
        words = doc.lower().split()
        word_count = len(words)
        tf_map = {}
        for word in words:
            tf_map[word] = tf_map.get(word, 0) + 1

        vec = [0.0] * len(vocab)
        for word, count in tf_map.items():
            tf = count / word_count
            idf = math.log(n_docs / doc_freq[word])
            vec[vocab[word]] = tf * idf
        vectors.append(vec)

    return vectors, vocab
```

### Bước 4. Điền giá trị thiếu

```python
def impute_mean(values):
    present = [v for v in values if v is not None]
    if not present:
        return [0.0] * len(values), 0.0
    mean = sum(present) / len(present)
    return [v if v is not None else mean for v in values], mean


def impute_median(values):
    present = sorted(v for v in values if v is not None)
    if not present:
        return [0.0] * len(values), 0.0
    n = len(present)
    if n % 2 == 0:
        median = (present[n // 2 - 1] + present[n // 2]) / 2
    else:
        median = present[n // 2]
    return [v if v is not None else median for v in values], median


def impute_mode(values):
    present = [v for v in values if v is not None]
    if not present:
        return values, None
    counts = {}
    for v in present:
        counts[v] = counts.get(v, 0) + 1
    mode = max(counts, key=counts.get)
    return [v if v is not None else mode for v in values], mode


def add_missing_indicator(values):
    return [0 if v is not None else 1 for v in values]
```

### Bước 5. Tự viết chọn đặc trưng

```python
def correlation(x, y):
    n = len(x)
    mean_x = sum(x) / n
    mean_y = sum(y) / n
    cov = sum((xi - mean_x) * (yi - mean_y) for xi, yi in zip(x, y)) / n
    std_x = math.sqrt(sum((xi - mean_x) ** 2 for xi in x) / n)
    std_y = math.sqrt(sum((yi - mean_y) ** 2 for yi in y) / n)
    if std_x == 0 or std_y == 0:
        return 0.0
    return cov / (std_x * std_y)


def mutual_information(feature, target, n_bins=10):
    feat_min = min(feature)
    feat_max = max(feature)
    bin_width = (feat_max - feat_min) / n_bins if feat_max != feat_min else 1.0
    feat_binned = [
        min(int((f - feat_min) / bin_width), n_bins - 1) for f in feature
    ]

    n = len(feature)
    target_classes = sorted(set(target))

    feat_bins = sorted(set(feat_binned))
    p_feat = {}
    for b in feat_bins:
        p_feat[b] = feat_binned.count(b) / n

    p_target = {}
    for t in target_classes:
        p_target[t] = target.count(t) / n

    mi = 0.0
    for b in feat_bins:
        for t in target_classes:
            joint_count = sum(
                1 for fb, tv in zip(feat_binned, target) if fb == b and tv == t
            )
            p_joint = joint_count / n
            if p_joint > 0:
                mi += p_joint * math.log(p_joint / (p_feat[b] * p_target[t]))

    return mi


def variance_threshold(features, threshold=0.01):
    n_features = len(features[0])
    n_samples = len(features)
    selected = []

    for j in range(n_features):
        col = [features[i][j] for i in range(n_samples)]
        mean = sum(col) / n_samples
        var = sum((v - mean) ** 2 for v in col) / n_samples
        if var >= threshold:
            selected.append(j)

    return selected


def remove_correlated(features, threshold=0.9):
    n_features = len(features[0])
    n_samples = len(features)

    to_remove = set()
    for i in range(n_features):
        if i in to_remove:
            continue
        col_i = [features[r][i] for r in range(n_samples)]
        for j in range(i + 1, n_features):
            if j in to_remove:
                continue
            col_j = [features[r][j] for r in range(n_samples)]
            corr = abs(correlation(col_i, col_j))
            if corr >= threshold:
                to_remove.add(j)

    return [i for i in range(n_features) if i not in to_remove]
```

### Bước 6. Ghép pipeline và chạy minh họa

```python
import random


def make_housing_data(n=200, seed=42):
    random.seed(seed)
    data = []
    for _ in range(n):
        sqft = random.uniform(500, 5000)
        bedrooms = random.choice([1, 2, 3, 4, 5])
        age = random.uniform(0, 50)
        neighborhood = random.choice(["downtown", "suburbs", "rural"])
        has_pool = random.choice([True, False])

        sqft_with_missing = sqft if random.random() > 0.05 else None
        age_with_missing = age if random.random() > 0.08 else None

        price = (
            50 * sqft
            + 20000 * bedrooms
            - 1000 * age
            + (50000 if neighborhood == "downtown" else 10000 if neighborhood == "suburbs" else 0)
            + (15000 if has_pool else 0)
            + random.gauss(0, 20000)
        )

        data.append({
            "sqft": sqft_with_missing,
            "bedrooms": bedrooms,
            "age": age_with_missing,
            "neighborhood": neighborhood,
            "has_pool": has_pool,
            "price": price,
        })
    return data


if __name__ == "__main__":
    data = make_housing_data(200)

    print("=== Raw Data Sample ===")
    for row in data[:3]:
        print(f"  {row}")

    sqft_raw = [d["sqft"] for d in data]
    age_raw = [d["age"] for d in data]
    prices = [d["price"] for d in data]

    print("\n=== Missing Value Handling ===")
    sqft_missing = sum(1 for v in sqft_raw if v is None)
    age_missing = sum(1 for v in age_raw if v is None)
    print(f"  sqft missing: {sqft_missing}/{len(sqft_raw)}")
    print(f"  age missing: {age_missing}/{len(age_raw)}")

    sqft_indicator = add_missing_indicator(sqft_raw)
    age_indicator = add_missing_indicator(age_raw)
    sqft_imputed, sqft_fill = impute_median(sqft_raw)
    age_imputed, age_fill = impute_mean(age_raw)
    print(f"  sqft filled with median: {sqft_fill:.0f}")
    print(f"  age filled with mean: {age_fill:.1f}")

    print("\n=== Numerical Transforms ===")
    sqft_scaled = standardize(sqft_imputed)
    age_scaled = min_max_scale(age_imputed)
    sqft_log = log_transform(sqft_imputed)
    age_binned = bin_values(age_imputed, n_bins=5)
    print(f"  sqft standardized: mean={sum(sqft_scaled)/len(sqft_scaled):.4f}, std={math.sqrt(sum(v**2 for v in sqft_scaled)/len(sqft_scaled)):.4f}")
    print(f"  age min-max: [{min(age_scaled):.2f}, {max(age_scaled):.2f}]")
    print(f"  age bins: {sorted(set(age_binned))}")

    print("\n=== Categorical Encoding ===")
    neighborhoods = [d["neighborhood"] for d in data]

    ohe, ohe_cats = one_hot_encode(neighborhoods)
    print(f"  One-hot categories: {ohe_cats}")
    print(f"  Sample encoding: {neighborhoods[0]} -> {ohe[0]}")

    le, le_map = label_encode(neighborhoods)
    print(f"  Label encoding map: {le_map}")

    te, te_map = target_encode(neighborhoods, prices, smoothing=10)
    print(f"  Target encoding: {({k: round(v) for k, v in te_map.items()})}")

    print("\n=== Text Features ===")
    descriptions = [
        "large modern house with pool",
        "small cozy cottage near downtown",
        "spacious family home with large yard",
        "modern apartment downtown with view",
        "rustic cabin in rural area",
    ]
    cv, cv_vocab = count_vectorize(descriptions)
    print(f"  Vocabulary size: {len(cv_vocab)}")
    print(f"  Doc 0 non-zero features: {sum(1 for v in cv[0] if v > 0)}")

    tf, tf_vocab = tfidf(descriptions)
    print(f"  TF-IDF vocabulary size: {len(tf_vocab)}")
    top_words = sorted(tf_vocab.keys(), key=lambda w: tf[0][tf_vocab[w]], reverse=True)[:3]
    print(f"  Doc 0 top TF-IDF words: {top_words}")

    print("\n=== Polynomial Features ===")
    sample_row = [sqft_scaled[0], age_scaled[0]]
    poly = polynomial_features(sample_row, degree=2)
    print(f"  Input: {[round(v, 4) for v in sample_row]}")
    print(f"  Polynomial: {[round(v, 4) for v in poly]}")
    print(f"  Features: [x1, x2, x1^2, x2^2, x1*x2]")

    print("\n=== Feature Selection ===")
    feature_matrix = [
        [sqft_scaled[i], age_scaled[i], float(sqft_indicator[i]), float(age_indicator[i])]
        + ohe[i]
        for i in range(len(data))
    ]

    print(f"  Total features: {len(feature_matrix[0])}")

    surviving_var = variance_threshold(feature_matrix, threshold=0.01)
    print(f"  After variance threshold (0.01): {len(surviving_var)} features kept")

    surviving_corr = remove_correlated(feature_matrix, threshold=0.9)
    print(f"  After correlation filter (0.9): {len(surviving_corr)} features kept")

    binary_prices = [1 if p > sum(prices) / len(prices) else 0 for p in prices]
    print("\n  Mutual information with target:")
    feature_names = ["sqft", "age", "sqft_missing", "age_missing"] + [f"neigh_{c}" for c in ohe_cats]
    for j in range(len(feature_matrix[0])):
        col = [feature_matrix[i][j] for i in range(len(feature_matrix))]
        mi = mutual_information(col, binary_prices, n_bins=10)
        print(f"    {feature_names[j]}: MI={mi:.4f}")

    print("\n  Correlation with price:")
    for j in range(len(feature_matrix[0])):
        col = [feature_matrix[i][j] for i in range(len(feature_matrix))]
        corr = correlation(col, prices)
        print(f"    {feature_names[j]}: r={corr:.4f}")
```

## Áp dụng

Với scikit-learn có thể ghép các phép biến đổi thành pipeline.

```python
from sklearn.preprocessing import StandardScaler, OneHotEncoder, PolynomialFeatures
from sklearn.impute import SimpleImputer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.feature_selection import mutual_info_classif, VarianceThreshold
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline

numeric_pipe = Pipeline([
    ("imputer", SimpleImputer(strategy="median")),
    ("scaler", StandardScaler()),
])

categorical_pipe = Pipeline([
    ("encoder", OneHotEncoder(sparse_output=False)),
])

preprocessor = ColumnTransformer([
    ("num", numeric_pipe, ["sqft", "age"]),
    ("cat", categorical_pipe, ["neighborhood"]),
])
```

Bản tự viết phơi bày cơ chế bên trong. Bản thư viện có xử lý trường hợp biên, ma trận *(chú thích: bảng số xếp theo hàng và cột)* thưa và ghép pipeline, dựa trên cùng phép toán.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/prompt-feature-engineer.md` là prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* giúp tạo đặc trưng có hệ thống từ dữ liệu thô.

## Bài tập
1. Thêm robust scaling dựa trên trung vị và khoảng tứ phân vị. So với chuẩn hóa thường trên dữ liệu có ngoại lệ cực lớn.
2. Viết mã hóa theo đích kiểu leave-one-out. Khi mã hóa mỗi hàng, bỏ giá trị đích của hàng đó khỏi phép lấy trung bình. Cho thấy mức quá khớp giảm so với cách trực tiếp.
3. Xây pipeline chọn cột theo ngưỡng phương sai, lọc tương quan và xếp hạng thông tin tương hỗ. So hồi quy tuyến tính trên dữ liệu nhà ở khi giữ mọi cột và khi chỉ giữ cột được chọn.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Kỹ thuật đặc trưng | Tạo cột mới | Biến dữ liệu thô thành biểu diễn giúp mô hình tìm mẫu. |
| Chuẩn hóa | Chuẩn hóa thang đo | Trừ trung bình và chia độ lệch chuẩn để đưa trung bình về 0 và độ lệch chuẩn về 1. |
| One-hot | Cột chỉ thị | Mỗi nhóm có một cột 0/1. Với nhóm đã biết sẽ có đúng một cột bằng 1. |
| Mã hóa theo đích | Dùng thống kê đích | Thay nhóm bằng trung bình đích, có thể làm trơn để hạn chế quá khớp. |
| TF-IDF | Đếm từ có trọng số | Tần suất từ nhân trọng số phân biệt giữa các tài liệu. |
| Điền giá trị thiếu | Điền chỗ trống | Dùng trung bình, trung vị, mode hoặc giá trị mô hình dự đoán. |
| Chọn đặc trưng | Bỏ cột kém | Loại nhiễu hoặc dư thừa và giữ tín hiệu về đích. |
| Thông tin tương hỗ | Mức hiểu thêm | Mức giảm bất định về $Y $ khi quan sát $ X$. |
| Rò rỉ dữ liệu | Đánh giá lạc quan giả | Mô hình dùng thông tin sẽ không có ở thời điểm dự đoán thật. |

## Đọc thêm

- [Feature Engineering and Selection (Max Kuhn & Kjell Johnson)](http://www.feat.engineering/) · Sách trực tuyến miễn phí bao quát kỹ thuật và chọn đặc trưng.
- [scikit-learn Preprocessing Guide](https://scikit-learn.org/stable/modules/preprocessing.html) · Tham khảo thực hành về các phép tiền xử lý chuẩn.
- [Target Encoding Done Right (Micci-Barreca, 2001)](https://dl.acm.org/doi/10.1145/507533.507538) · Bài báo gốc về mã hóa theo đích có làm trơn.

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/unsupervised-learning) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/model-evaluation)
