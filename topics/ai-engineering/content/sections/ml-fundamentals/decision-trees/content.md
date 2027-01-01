---
schema: 1
id: decision-trees
legacyId: phase-02-ml-fundamentals/04-decision-trees
title: Cây quyết định và rừng ngẫu nhiên
order: 4
numLabel: "04"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 01, bài 09 về lý thuyết thông tin và bài 06 về xác suất .
summary: Cây quyết định có dạng lưu đồ. Kết hợp nhiều cây thành rừng cho một mô
  hình học máy mạnh.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/04-decision-trees/docs/en.md
---

## Mục tiêu học tập

- Tính Gini, entropy và độ lợi thông tin để chọn phép chia.
- Tự viết cây phân loại với các điều kiện dừng sớm như độ sâu tối đa và số mẫu tối thiểu.
- Dựng rừng ngẫu nhiên bằng bootstrap và chọn đặc trưng ngẫu nhiên, rồi giải thích cách giảm phương sai.
- So độ quan trọng MDI với độ quan trọng hoán vị và nhận biết khi MDI bị thiên lệch.

## Vấn đề

Với dữ liệu bảng, hàng là mẫu, cột là đặc trưng và một cột là đích cần dự đoán. Các mô hình cây như rừng và boosting thường rất mạnh trên dữ liệu này. Nhiều bài thi Kaggle về dữ liệu có cấu trúc dùng XGBoost và LightGBM.
Cây xử lý quan hệ phi tuyến và có thể áp dụng cho đặc trưng kiểu khác nhau, tùy cách triển khai. Theo dõi đường đi trên cây giúp giải thích dự đoán. Lấy trung bình nhiều cây trong rừng giúp giảm quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)* trên dữ liệu cỡ vừa.
Bài này tự dựng cây qua phép chia đệ quy, rồi xây rừng. Ta tính Gini, entropy và độ lợi thông tin để thấy cách các mô hình yếu kết hợp thành mô hình mạnh.

## Khái niệm

### Cây quyết định hoạt động thế nào?

Một chuỗi câu hỏi có–không chia không gian đặc trưng thành các vùng hình chữ nhật.

```mermaid
flowchart TD
    A["Tuổi dưới 30?"] -->|"Có"| B["Thu nhập trên 50.000?"]
    A -->|"Không"| C["Điểm tín dụng trên 700?"]
    B -->|"Có"| D["Duyệt"]
    B -->|"Không"| E["Từ chối"]
    C -->|"Có"| F["Duyệt"]
    C -->|"Không"| G["Từ chối"]
```

Mỗi nút trong so một đặc trưng với ngưỡng. Lá cho dự đoán. Với mẫu mới, bắt đầu ở gốc và đi theo nhánh tới lá.

Dựng từ trên xuống. Mỗi nút chọn cặp đặc trưng và ngưỡng tách dữ liệu tốt nhất theo tiêu chí chia.

### Đo độ hỗn tạp để chọn phép chia

Chia các mẫu ở nút hiện tại sao cho mỗi nút con chứa chủ yếu một lớp.

**Độ hỗn tạp Gini** là xác suất gán sai lớp cho một mẫu khi nhãn được rút theo phân phối lớp tại nút.

$$
\text{Gini}(S) = 1 - \sum_k p_k^2 \quad \text{where } p_k \text{ is the proportion of class } k \text{ in set } S.
$$

Nút thuần có Gini 0. Hai lớp chia đều cho Gini 0.5. Giá trị thấp hơn biểu thị nút thuần hơn.

```
Example: 6 cats, 4 dogs

Gini = 1 - (0.6^2 + 0.4^2) = 1 - (0.36 + 0.16) = 0.48
```

**Entropy** đo độ bất định ở nút, xem Phase 01 bài 09.

$$
\text{Entropy}(S) = -\sum_k p_k \log_2(p_k)
$$

Nút thuần có entropy 0. Hai lớp chia đều có entropy 1 bit.

```
Example: 6 cats, 4 dogs
Entropy = -(0.6 * log2(0.6) + 0.4 * log2(0.4))
        = -(0.6 * -0.737 + 0.4 * -1.322)
        = 0.442 + 0.529
        = 0.971 bits
```

**Độ lợi thông tin** đo mức giảm entropy hoặc độ hỗn tạp Gini sau khi chia.

$$
\begin{aligned}
& IG(S, \text{feature}, \text{threshold}) = \text{Impurity}(S) - \text{weighted\_avg}(\text{Impurity}(S_{\text{left}}), \text{Impurity}(S_{\text{right}})) \\[4pt]
& \text{where the weights are the proportions of samples in each child.}
\end{aligned}
$$

Với thuật toán tham lam, thử từng đặc trưng và mọi ngưỡng rồi chọn cặp có mức giảm lớn nhất.

### Thực hiện phép chia

Tại nút có $n $ đặc trưng và $ m$ mẫu, làm các bước sau.

1. Lặp theo đặc trưng $j $ từ 1 đến $ n$.
   - Sắp xếp mẫu theo đặc trưng $j$.
   - Thử trung điểm giữa hai giá trị khác nhau đứng liền nhau.
   - Tính độ lợi thông tin của từng ngưỡng.
2. Chọn cặp đặc trưng và ngưỡng có độ lợi lớn nhất.
3. Đưa giá trị nhỏ hơn hoặc bằng ngưỡng sang trái và giá trị lớn hơn sang phải.
4. Lặp đệ quy trên hai nút con.
Tìm cây tối ưu toàn cục là bài toán NP-hard. Chia tham lam không có bảo đảm tối ưu toàn cục nhưng thường hữu ích trong thực tế.

### Điều kiện dừng

Nếu để cây tách đến khi mọi lá thuần hoặc không còn phép chia, có thể mỗi lá chỉ chứa một mẫu. Cây dễ ghi nhớ dữ liệu huấn luyện và khái quát hóa kém.
**Cắt tỉa trước** dừng quá trình lớn lên bằng các điều kiện sau.
- Độ sâu tối đa. Dừng khi đạt giới hạn.
- Số mẫu tối thiểu. Chặn phép chia nếu nút không đủ $k$ mẫu.
- Độ lợi tối thiểu. Dừng nếu mức cải thiện tốt nhất dưới ngưỡng.
- Giới hạn tổng số lá.
**Cắt tỉa sau** cho cây lớn rồi bỏ các nhánh dư.
- Cắt tỉa chi phí–độ phức tạp trong scikit-learn phạt theo số lá. Tăng phạt để thu cây nhỏ hơn.
- Cắt tỉa theo lỗi bỏ cây con khi lỗi trên tập xác thực không tăng.

Cắt trước nhanh và đơn giản. Cắt sau có thể giữ một phép chia ban đầu yếu nhưng mở đường cho các phép chia con có ích.

### Cây quyết định dùng cho hồi quy

Ở lá, dự đoán bằng trung bình các giá trị đích của mẫu trong lá. Tiêu chí chia thay đổi tương ứng.

**Mức giảm phương sai** thay cho độ lợi thông tin dựa trên nhãn lớp.

$$
VR(S, \text{feature}, \text{threshold}) = \text{Var}(S) - \text{weighted\_avg}(\text{Var}(S_{\text{left}}), \text{Var}(S_{\text{right}}))
$$

Chọn phép chia giảm phương sai nhiều nhất. Mỗi vùng nhận một dự đoán hằng bằng trung bình.

### Rừng ngẫu nhiên

Cây đơn có phương sai cao. Thay đổi nhỏ của dữ liệu có thể tạo cây rất khác. Rừng lấy trung bình hoặc biểu quyết từ nhiều cây.

```mermaid
flowchart TD
    D["Tập huấn luyện"] --> B1["Bootstrap 1"]
    D --> B2["Bootstrap 2"]
    D --> B3["Bootstrap 3"]
    D --> BN["Bootstrap N"]
    B1 --> T1["Cây 1 · Chọn ngẫu nhiên tập con cột"]
    B2 --> T2["Cây 2 · Chọn ngẫu nhiên tập con cột"]
    B3 --> T3["Cây 3 · Chọn ngẫu nhiên tập con cột"]
    BN --> TN["Cây N · Chọn ngẫu nhiên tập con cột"]
    T1 --> V["Bỏ phiếu hoặc lấy trung bình"]
    T2 --> V
    T3 --> V
    TN --> V
```

Hai nguồn ngẫu nhiên tạo sự đa dạng giữa các cây.

**Bagging.** Huấn luyện mỗi cây trên một mẫu bootstrap rút có hoàn lại. Khoảng 63% mẫu gốc xuất hiện ít nhất một lần trong mỗi mẫu bootstrap cùng kích thước. Phần ngoài túi dùng được để kiểm tra.
**Chọn đặc trưng ngẫu nhiên.** Tại mỗi lần chia chỉ xét một tập con ngẫu nhiên. Quy tắc thường gặp là $\sqrt{n_{\text{features}}}$ trong phân loại và $ n_{\text{features}}/3$ trong hồi quy. Con số cụ thể tùy cách triển khai.

Trung bình nhiều cây có sai số ít tương quan giúp giảm phương sai. Từng cây có thể dự đoán vừa phải, còn tổ hợp ổn định hơn.

### Độ quan trọng của đặc trưng

Rừng có thể cung cấp điểm quan trọng cho từng đặc trưng.

**MDI.** Cộng mức giảm hỗn tạp ở tất cả nút dùng đặc trưng, trên toàn bộ cây. Những phép chia quan trọng ở gần gốc thường đóng góp nhiều.

$$
\text{importance}(\text{feature}_j) = \sum_{\text{nodes where feature}_j \text{ is used}} \frac{n_{\text{samples at node}}}{n_{\text{total samples}}} \cdot \text{impurity\_decrease}
$$

MDI tính nhanh trong lúc học nhưng ưu tiên đặc trưng có nhiều giá trị khác nhau hoặc nhiều ngưỡng có thể thử.

**Độ quan trọng hoán vị** đo accuracy giảm bao nhiêu khi xáo trộn giá trị của một đặc trưng. Cách này thường đáng tin với đặc trưng nhiễu và tốn tính toán hơn.

### Khi nào cây phù hợp hơn mạng nơ-ron?

Bảng sau so các đặc điểm thường gặp khi làm việc với dữ liệu dạng bảng.

| Yếu tố | Cây | Mạng nơ-ron |
|--------|-------|----------------|
| Cột số và cột phân loại | Có cách triển khai hỗ trợ trực tiếp | Cần mã hóa |
| Dữ liệu nhỏ dưới 10.000 hàng | Thường hoạt động tốt | Dễ quá khớp |
| Tương tác đặc trưng | Học qua chuỗi phép chia | Tùy cấu trúc mạng |
| Khả năng diễn giải | Theo dõi được nhánh của cây | Khó truy vết |
| Thời gian huấn luyện minh họa | Phút | Giờ |
| Độ nhạy với siêu tham số | Thấp hơn | Cao hơn |

Mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* thường phù hợp khi dữ liệu có cấu trúc không gian hoặc tuần tự, như ảnh, văn bản và âm thanh. Với bảng đặc trưng, cây là lựa chọn khởi đầu tốt.

![Cùng tập dữ liệu, cây sâu chia thành nhiều hình chữ nhật nhỏ và dễ khớp cả nhiễu.](assets/decision-tree-depth.png)

*Cùng tập dữ liệu, cây sâu chia thành nhiều hình chữ nhật nhỏ và dễ khớp cả nhiễu.*

## Thực hành

### Bước 1. Độ hỗn tạp Gini và entropy

Tự viết cả hai tiêu chí và kiểm tra chúng có đồng ý về phép chia tốt hay không.

```python
import math

def gini_impurity(labels):
    n = len(labels)
    if n == 0:
        return 0.0
    counts = {}
    for label in labels:
        counts[label] = counts.get(label, 0) + 1
    return 1.0 - sum((c / n) ** 2 for c in counts.values())

def entropy(labels):
    n = len(labels)
    if n == 0:
        return 0.0
    counts = {}
    for label in labels:
        counts[label] = counts.get(label, 0) + 1
    return -sum(
        (c / n) * math.log2(c / n) for c in counts.values() if c > 0
    )
```

### Bước 2. Tìm phép chia tốt nhất

Thử mọi đặc trưng và ngưỡng, trả về cặp có độ lợi cao nhất.

```python
def information_gain(parent_labels, left_labels, right_labels, criterion="gini"):
    measure = gini_impurity if criterion == "gini" else entropy
    n = len(parent_labels)
    n_left = len(left_labels)
    n_right = len(right_labels)
    if n_left == 0 or n_right == 0:
        return 0.0
    parent_impurity = measure(parent_labels)
    child_impurity = (
        (n_left / n) * measure(left_labels) +
        (n_right / n) * measure(right_labels)
    )
    return parent_impurity - child_impurity
```

### Bước 3. Xây dựng lớp DecisionTree

Tách đệ quy, dự đoán và theo dõi độ quan trọng. `_build` dừng ở nút thuần hoặc khi chạm giới hạn cắt trước. Nếu còn chia được, nó chọn phép chia tốt nhất và gọi tiếp cả hai con.

```python
import random

class DecisionTree:
    def __init__(self, max_depth=None, min_samples_split=2,
                 min_samples_leaf=1, criterion="gini",
                 max_features=None):
        self.max_depth = max_depth
        self.min_samples_split = min_samples_split
        self.min_samples_leaf = min_samples_leaf
        self.criterion = criterion
        self.max_features = max_features
        self.tree = None
        self.feature_importances_ = None

    def fit(self, X, y):
        self.n_features = len(X[0])
        self.feature_importances_ = [0.0] * self.n_features
        self.n_samples = len(X)
        self.tree = self._build(X, y, depth=0)
        total = sum(self.feature_importances_)
        if total > 0:
            self.feature_importances_ = [
                fi / total for fi in self.feature_importances_
            ]

    def predict(self, X):
        return [self._predict_one(x, self.tree) for x in X]

    def _build(self, X, y, depth):
        if len(set(y)) == 1:
            return {"leaf": True, "value": y[0]}

        if self.max_depth is not None and depth >= self.max_depth:
            return self._make_leaf(y)

        if len(y) < self.min_samples_split:
            return self._make_leaf(y)

        best_feature, best_threshold, best_gain = self._best_split(X, y)

        if best_feature is None or best_gain <= 0:
            return self._make_leaf(y)

        left_X, left_y, right_X, right_y = self._split_data(
            X, y, best_feature, best_threshold
        )

        if len(left_y) < self.min_samples_leaf or len(right_y) < self.min_samples_leaf:
            return self._make_leaf(y)

        weight = len(y) / self.n_samples
        self.feature_importances_[best_feature] += weight * best_gain

        return {
            "leaf": False,
            "feature": best_feature,
            "threshold": best_threshold,
            "left": self._build(left_X, left_y, depth + 1),
            "right": self._build(right_X, right_y, depth + 1),
        }

    def _make_leaf(self, y):
        counts = {}
        for label in y:
            counts[label] = counts.get(label, 0) + 1
        return {"leaf": True, "value": max(counts, key=counts.get)}

    def _best_split(self, X, y):
        best_feature = None
        best_threshold = None
        best_gain = -1.0

        if self.max_features == "sqrt":
            k = max(1, int(math.sqrt(self.n_features)))
            feature_indices = random.sample(range(self.n_features), k)
        elif isinstance(self.max_features, int):
            if self.max_features < 1:
                raise ValueError("max_features must be at least 1 when given as an integer")
            k = min(self.max_features, self.n_features)
            feature_indices = random.sample(range(self.n_features), k)
        else:
            feature_indices = list(range(self.n_features))

        for feature_idx in feature_indices:
            values = sorted(set(X[i][feature_idx] for i in range(len(X))))
            if len(values) <= 1:
                continue

            for i in range(len(values) - 1):
                threshold = (values[i] + values[i + 1]) / 2.0
                left_y = [y[j] for j in range(len(X)) if X[j][feature_idx] <= threshold]
                right_y = [y[j] for j in range(len(X)) if X[j][feature_idx] > threshold]

                if len(left_y) < self.min_samples_leaf or len(right_y) < self.min_samples_leaf:
                    continue

                gain = information_gain(y, left_y, right_y, self.criterion)
                if gain > best_gain:
                    best_gain = gain
                    best_feature = feature_idx
                    best_threshold = threshold

        return best_feature, best_threshold, best_gain

    def _split_data(self, X, y, feature, threshold):
        left_X, left_y, right_X, right_y = [], [], [], []
        for i in range(len(X)):
            if X[i][feature] <= threshold:
                left_X.append(X[i])
                left_y.append(y[i])
            else:
                right_X.append(X[i])
                right_y.append(y[i])
        return left_X, left_y, right_X, right_y

    def _predict_one(self, x, node):
        if node["leaf"]:
            return node["value"]
        if x[node["feature"]] <= node["threshold"]:
            return self._predict_one(x, node["left"])
        return self._predict_one(x, node["right"])
```

### Bước 4. Xây dựng lớp RandomForest

Rút mẫu bootstrap, chọn tập đặc trưng ngẫu nhiên và bỏ phiếu đa số.

```python
class RandomForest:
    def __init__(self, n_trees=100, max_depth=None,
                 min_samples_split=2, max_features="sqrt",
                 criterion="gini"):
        self.n_trees = n_trees
        self.max_depth = max_depth
        self.min_samples_split = min_samples_split
        self.max_features = max_features
        self.criterion = criterion
        self.trees = []

    def fit(self, X, y):
        n = len(X)
        for _ in range(self.n_trees):
            indices = [random.randint(0, n - 1) for _ in range(n)]
            X_boot = [X[i] for i in indices]
            y_boot = [y[i] for i in indices]
            tree = DecisionTree(
                max_depth=self.max_depth,
                min_samples_split=self.min_samples_split,
                max_features=self.max_features,
                criterion=self.criterion,
            )
            tree.fit(X_boot, y_boot)
            self.trees.append(tree)

    def predict(self, X):
        all_preds = [tree.predict(X) for tree in self.trees]
        predictions = []
        for i in range(len(X)):
            votes = {}
            for preds in all_preds:
                v = preds[i]
                votes[v] = votes.get(v, 0) + 1
            predictions.append(max(votes, key=votes.get))
        return predictions
```

Xem `code/trees.py` để lấy bản triển khai có đủ hàm phụ.

## Áp dụng

Với scikit-learn, chỉ cần vài dòng để huấn luyện rừng.

```python
from sklearn.ensemble import RandomForestClassifier
from sklearn.datasets import load_iris
from sklearn.model_selection import train_test_split

X, y = load_iris(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(X, y, random_state=42)

rf = RandomForestClassifier(n_estimators=100, random_state=42)
rf.fit(X_train, y_train)
print(f"Accuracy: {rf.score(X_test, y_test):.4f}")
print(f"Feature importances: {rf.feature_importances_}")
```

Boosting như XGBoost, LightGBM và CatBoost xây cây tuần tự để sửa lỗi còn lại và thường mạnh hơn rừng. Rừng thường dễ thiết lập và ít cần tinh chỉnh.

## Đầu ra của bài

Bài tạo `outputs/prompt-tree-interpreter.md`. Đưa cấu trúc cây, độ sâu, ngưỡng và điểm số vào prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* để diễn giải quy tắc, xếp hạng đặc trưng, chỉ ra nguy cơ quá khớp hoặc rò rỉ và gợi ý bước tiếp theo cho người không đọc mã.

## Bài tập

1. Huấn luyện một cây trên dữ liệu 2D có 3 lớp. Lần theo phép chia và vẽ ranh giới hình chữ nhật. So `max_depth=2` với `max_depth=10`.

2. Tự viết mức giảm phương sai cho cây hồi quy. Sinh 200 điểm từ $y=\sin(x)+\text{noise}$. Vẽ dự đoán hằng theo từng đoạn cạnh đường thật.
3. Dựng các rừng có 1, 5, 10, 50, 200 cây. Vẽ accuracy huấn luyện và kiểm thử theo số cây. Quan sát xu hướng điểm kiểm thử tiến đến mức ổn định.

4. So Gini và entropy trên 5 bộ dữ liệu. Đo accuracy và độ sâu cây rồi giải thích vì sao kết quả thường gần nhau.
5. Tự viết độ quan trọng hoán vị. Thử bộ dữ liệu có một đặc trưng nhiễu với nhiều giá trị phân biệt. So thứ hạng của đặc trưng đó theo MDI và hoán vị.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Cây quyết định | Lưu đồ dự đoán | Chia không gian thành các vùng bằng chuỗi câu hỏi if/else. |
| Gini | Độ pha trộn nhãn | Xác suất gán sai nhãn khi rút theo phân phối ở nút. Nút thuần cho 0, hai lớp đều cho 0.5. |
| Entropy | Độ bất định ở nút | Bằng 0 nếu thuần, bằng 1 bit nếu hai lớp cân bằng. |
| Độ lợi thông tin | Chất lượng phép chia | Mức giảm hỗn tạp để chọn phép chia tham lam. |
| Cắt tỉa trước | Dừng sớm | Dùng ngưỡng độ sâu, số mẫu, độ lợi để chặn tăng trưởng. |
| Cắt tỉa sau | Bỏ nhánh dư | Dựng cây rồi bỏ cây con không giúp dự đoán trên tập xác thực. |
| Bagging | Học trên các mẫu khác nhau | Huấn luyện mỗi mô hình trên một mẫu rút có hoàn lại. |
| Rừng ngẫu nhiên | Tổ hợp cây | Dùng bootstrap cho từng cây và tập con đặc trưng ở mỗi phép chia. |
| MDI | Độ quan trọng | Cộng mức giảm hỗn tạp mà đặc trưng tạo ra ở mọi nút. |
| Độ quan trọng hoán vị | Xáo trộn và đo | Đo điểm số giảm bao nhiêu khi xáo trộn từng đặc trưng. |
| Mức giảm phương sai | Tiêu chí hồi quy | Chọn phép chia giảm phương sai của giá trị đích nhiều nhất. |
| Mẫu bootstrap | Rút có hoàn lại | Mẫu mới có cùng kích thước nhưng có thể chứa bản sao. |

## Đọc thêm
- [Breiman: Random Forests (2001)](https://link.springer.com/article/10.1023/A:1010933404324) · Bài báo gốc về rừng ngẫu nhiên.
- [Grinsztajn et al.: Why do tree-based models still outperform deep learning on tabular data? (2022)](https://arxiv.org/abs/2207.08815) · So sánh thực nghiệm nghiêm ngặt giữa cây và mạng trên bảng.
- [scikit-learn Decision Trees documentation](https://scikit-learn.org/stable/modules/tree.html) · Hướng dẫn thực hành và công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* trực quan hóa.
- [XGBoost: A Scalable Tree Boosting System (Chen & Guestrin, 2016)](https://arxiv.org/abs/1603.02754) · Bài báo XGBoost về boosting bằng cây.

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/logistic-regression) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/support-vector-machines)
