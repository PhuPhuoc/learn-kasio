---
schema: 1
id: ensemble-methods
legacyId: phase-02-ml-fundamentals/11-ensemble-methods
title: Phương pháp tổ hợp
order: 11
numLabel: "11"
durationMin: 120
type: Thực hành
language: Python
prereq: Phase 02, bài 10 về đánh đổi độ lệch và phương sai.
summary: Kết hợp nhiều mô hình yếu đúng cách có thể tạo bộ dự đoán mạnh hơn từng
  mô hình.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/11-ensemble-methods/docs/en.md
---

## Mục tiêu học tập

- Tự viết AdaBoost và gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* boosting. Giải thích boosting tuần tự giúp giảm độ lệch thế nào.
- Dựng bagging và kiểm tra cách trung bình mô hình ít tương quan giúp giảm phương sai.
- So bagging, boosting và stacking về thành phần lỗi mà chúng nhắm tới.
- Đo mức đa dạng và giải thích vì sao thêm mô hình yếu độc lập có thể cải thiện bỏ phiếu đa số.

## Vấn đề

Một cây đơn dễ hiểu nhưng có thể quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)*. Một mô hình tuyến tính có thể thiếu linh hoạt trước biên phức tạp. Thay vì chỉ tăng độ phức tạp một mô hình, ta có thể ghép nhiều mô hình bổ sung nhau.
Tổ hợp phổ biến trong các bài toán bảng và giúp thấy sự đánh đổi độ lệch–phương sai trong thực hành.

## Khái niệm

### Vì sao tổ hợp có hiệu quả?

Xét $N $ bộ phân loại độc lập, mỗi bộ dự đoán đúng với xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* $ p>0.5$. Xác suất đa số đúng là tổng xác suất nhị thức của các trường hợp có nhiều hơn nửa số phiếu đúng.

$$
P(\text{majority correct}) = \sum_{k > N/2} \binom{N}{k} p^k (1-p)^{N-k}
$$

Với xác suất đúng 60% và 21 mô hình độc lập, xác suất đa số đúng khoảng 83%. Với 101 mô hình, khoảng 98%. Các số này tính theo công thức nhị thức phía trên, với giả thiết độc lập.
Điều kiện chính là diversityNếu tất cả các mô hình đều mắc sai lầm tương tự, việc kết hợp chúng không giúp gì.

- Các bộ phận đào tạo khác nhau (trong đậu)
- Các bộ phận khác nhau (rừng ngẫu nhiên)
- Việc sửa lỗi theo trình tự (thúc đẩy)
- Các gia đình mô hình khác nhau (lắp xếp)

### Bagging và lấy mẫu bootstrap

Bagging tạo ra sự đa dạng bằng cách đào tạo từng mô hình trên một mẫu bootstrap khác nhau của dữ liệu huấn luyện.

```mermaid
flowchart TD
    D["Tập huấn luyện"] --> B1["Bootstrap 1"]
    D --> B2["Bootstrap 2"]
    D --> B3["Bootstrap 3"]
    D --> BN["Bootstrap N"]

    B1 --> M1["Mô hình 1"]
    B2 --> M2["Mô hình 2"]
    B3 --> M3["Mô hình 3"]
    BN --> MN["Mô hình N"]

    M1 --> V["Trung bình hoặc bỏ phiếu"]
    M2 --> V
    M3 --> V
    MN --> V
    V --> P["Dự đoán cuối"]
```

Một mẫu bootstrap được vẽ với thay thế từ dữ liệu ban đầu, cùng kích thước với ban đầu. Khoảng 63,2% các mẫu độc đáo xuất hiện trong mỗi bootstrap.

Bagging làm giảm sự khác biệt mà không làm tăng độ lệch nhiều. Mỗi cây cá nhân vượt quá mẫu bootstrap của nó, nhưng quá khớp khác nhau cho mỗi cây, vì vậy trung bình hủy bỏ tiếng ồn.
**Rừng ngẫu nhiên.** Mỗi cây còn chỉ xét một nhóm cột ngẫu nhiên khi chia. Các mốc thường gặp là `sqrt(n_features)` cho phân loại và `n_features / 3` cho hồi quy, tùy thư viện.

### Boosting sửa lỗi tuần tự

Tăng cường các mô hình tàu theo trình tự. Mỗi mô hình mới tập trung vào các ví dụ mà các mô hình trước đã sai.

```mermaid
flowchart TD
    D["Dữ liệu có trọng số"] --> M1["Mô hình 1"]
    M1 --> E1["Tìm mẫu bị đoán sai"]
    E1 --> W1["Tăng trọng số mẫu sai"]
    W1 --> M2["Mô hình 2"]
    M2 --> E2["Tìm mẫu bị đoán sai"]
    E2 --> W2["Tăng trọng số mẫu sai"]
    W2 --> M3["Mô hình 3"]
    M3 --> F["Tổ hợp có trọng số"]
```

Tăng cường làm giảm độ lệch. Mỗi mô hình mới sửa chữa các lỗi hệ thống của tập hợp cho đến nay. Dự đoán cuối cùng là một tổng cân của tất cả các mô hình, nơi mô hình tốt hơn có được trọng số cao hơn.

Sự thỏa hiệp: tăng cường có thể quá khớp nếu bạn chạy quá nhiều vòng, bởi vì nó tiếp tục phù hợp với các ví dụ khó khăn hơn, một số trong đó có thể là tiếng ồn.

### AdaBoost

AdaBoost (Adaptive Boosting) là thuật toán tăng cường thực tế đầu tiên. Nó hoạt động với bất kỳ học viên cơ bản nào, thường là các con quyết định (thiên sâu -1).

Khóa toán:

```
1. Initialize sample weights: w_i = 1/N for all i
2. For t = 1 to T:
   a. Train weak learner h_t on weighted data
   b. Compute weighted error:
      err_t = sum(w_i * I(h_t(x_i) != y_i)) / sum(w_i)
   c. Compute model weight:
      alpha_t = 0.5 * ln((1 - err_t) / err_t)
   d. Update sample weights:
      w_i = w_i * exp(-alpha_t * y_i * h_t(x_i))
   e. Normalize weights to sum to 1

3. Final prediction: H(x) = sign(sum(alpha_t * h_t(x)))
```

Các mô hình có lỗi thấp hơn sẽ có alpha cao hơn. Các mẫu được phân loại sai nhận được trọng số cao hơn vì vậy mô hình tiếp theo tập trung vào chúng.

### Gradient boosting

Tăng cường gradient tổng hợp tăng lên các hàm mất tùy ý. Thay vì cân nhắc lại các mẫu, nó phù hợp với mỗi mô hình mới với các dư thừa (tăng gradient tiêu cực của mất mát) của bộ sưu tập hiện tại.

```
1. Initialize: F_0(x) = argmin_c sum(L(y_i, c))
2. For t = 1 to T:
   a. Compute pseudo-residuals:
      r_i = -dL(y_i, F_{t-1}(x_i)) / dF_{t-1}(x_i)
   b. Fit a tree h_t to the residuals r_i
   c. Find optimal step size:
      gamma_t = argmin_gamma sum(L(y_i, F_{t-1}(x_i) + gamma * h_t(x_i)))
   d. Update:
      F_t(x) = F_{t-1}(x) + learning_rate * gamma_t * h_t(x)

3. Final prediction: F_T(x)
```

Đối với lỗ lỗi vuông, các dư giả chỉ là dư thực tế: $r_i = y_i - F_{t-1}(x_i)$ Mỗi cây đều phù hợp với những sai lầm của nhóm trước đó.

Tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* tập (các) kiểm soát mức độ đóng góp của mỗi cây. Tốc độ học tập nhỏ hơn đòi hỏi nhiều cây hơn nhưng tổng quát tốt hơn.

### Vai trò của XGBoost trên dữ liệu bảng

XGBoost (eXtreme Gradient Boosting) là tăng độ gradient với các tối ưu hóa kỹ thuật làm cho nó nhanh, chính xác và chống quá khớp:
- Regularized objective:Các hình phạt L1 và L2 đối với trọng số lá ngăn chặn các cây cá nhân quá tự tin
- Second-order approximation:Sử dụng cả đầu tiên và phái sinh thứ hai của lỗ, đưa ra quyết định chia sẻ tốt hơn
- Sparsity-aware splits:xử lý các giá trị bị mất bằng cách học hướng tốt nhất cho dữ liệu bị mất ở mỗi chia
- Column subsampling:Giống như rừng ngẫu nhiên, các mẫu đặc trưng tại mỗi chia để đa dạng
- Weighted quantile sketch:Tìm hiệu quả các điểm chia cho các đặc trưng liên tục trên dữ liệu phân tán
- Cache-aware block structure:Layout bộ nhớ tối ưu hóa cho các dòng cache CPU
Đối với dữ liệu bảng, XGBoost (và người kế nhiệm LightGBM) thường xuyên vượt qua các mạng thần kinh. Điều này sẽ không thay đổi bất cứ lúc nào sớm. Nếu dữ liệu của bạn phù hợp với một bảng có hàng và cột, hãy bắt đầu bằng tăng gradient.

### Stacking với mô hình tầng trên

Stacking sử dụng các dự đoán của nhiều mô hình cơ sở như là đặc trưng cho một người học meta.

```mermaid
flowchart TD
    D["Tập huấn luyện"] --> M1["Rừng ngẫu nhiên"]
    D --> M2["SVM"]
    D --> M3["Hồi quy logistic"]

    M1 --> P1["Dự đoán 1"]
    M2 --> P2["Dự đoán 2"]
    M3 --> P3["Dự đoán 3"]

    P1 --> META["Mô hình tầng trên"]
    P2 --> META
    P3 --> META

    META --> F["Dự đoán cuối"]
```

Meta-learner học được mô hình cơ bản nào để tin vào đầu vào nào. Nếu rừng ngẫu nhiên tốt hơn ở một số khu vực và SVM ở những khu vực khác, meta-learner sẽ học cách định tuyến phù hợp.

Để tránh rò rỉ, tạo dự đoán ngoài fold của từng mô hình gốc. Mô hình tầng trên học trên các dự đoán mà mô hình gốc chưa thấy nhãn của mẫu khi khớp.

### Bỏ phiếu cứng và mềm

Nhóm đơn giản nhất. Chỉ cần kết hợp các dự đoán trực tiếp.

- Hard voting:Phần lớn phiếu bầu trên nhãn lớp học.
- Soft voting:Tỷ lệ dự đoán trung bình, chọn lớp có tỷ lệ trung bình cao nhất thường tốt hơn vì nó sử dụng thông tin tin tin tin cậy.

![Khi mô hình thành phần sai khác nhau, trung bình có thể triệt tiêu phần dao động riêng.](assets/f3-ensemble-average.png)

*Khi mô hình thành phần sai khác nhau, trung bình có thể triệt tiêu phần dao động riêng.*

## Thực hành

### Bước 1. Tự dựng cây một tầng làm mô hình gốc

Mã trong `code/ensembles.py`bắt đầu với một cái cột quyết định: một cái cây với một phân chia.

```python
class DecisionStump:
    def __init__(self):
        self.feature_idx = None
        self.threshold = None
        self.polarity = 1
        self.alpha = None

    def fit(self, X, y, weights):
        n_samples, n_features = X.shape
        best_error = float("inf")

        for f in range(n_features):
            thresholds = np.unique(X[:, f])
            for thresh in thresholds:
                for polarity in [1, -1]:
                    pred = np.ones(n_samples)
                    pred[polarity * X[:, f] < polarity * thresh] = -1
                    error = np.sum(weights[pred != y])
                    if error < best_error:
                        best_error = error
                        self.feature_idx = f
                        self.threshold = thresh
                        self.polarity = polarity

    def predict(self, X):
        n = X.shape[0]
        pred = np.ones(n)
        idx = self.polarity * X[:, self.feature_idx] < self.polarity * self.threshold
        pred[idx] = -1
        return pred
```

### Bước 2. Tự viết AdaBoost

```python
class AdaBoostScratch:
    def __init__(self, n_estimators=50):
        self.n_estimators = n_estimators
        self.stumps = []
        self.alphas = []

    def fit(self, X, y):
        n = X.shape[0]
        weights = np.full(n, 1 / n)

        for _ in range(self.n_estimators):
            stump = DecisionStump()
            stump.fit(X, y, weights)
            pred = stump.predict(X)

            err = np.sum(weights[pred != y])
            err = np.clip(err, 1e-10, 1 - 1e-10)

            alpha = 0.5 * np.log((1 - err) / err)
            weights *= np.exp(-alpha * y * pred)
            weights /= weights.sum()

            stump.alpha = alpha
            self.stumps.append(stump)
            self.alphas.append(alpha)

    def predict(self, X):
        total = sum(a * s.predict(X) for a, s in zip(self.alphas, self.stumps))
        return np.sign(total)
```

### Bước 3. Tự viết gradient boosting

```python
class GradientBoostingScratch:
    def __init__(self, n_estimators=100, learning_rate=0.1, max_depth=3):
        self.n_estimators = n_estimators
        self.lr = learning_rate
        self.max_depth = max_depth
        self.trees = []
        self.initial_pred = None

    def fit(self, X, y):
        self.initial_pred = np.mean(y)
        current_pred = np.full(len(y), self.initial_pred)

        for _ in range(self.n_estimators):
            residuals = y - current_pred
            tree = SimpleRegressionTree(max_depth=self.max_depth)
            tree.fit(X, residuals)
            update = tree.predict(X)
            current_pred += self.lr * update
            self.trees.append(tree)

    def predict(self, X):
        pred = np.full(X.shape[0], self.initial_pred)
        for tree in self.trees:
            pred += self.lr * tree.predict(X)
        return pred
```

### Bước 4. Đối chiếu với sklearn

So các bản tự viết với `AdaBoostClassifier` và `GradientBoostingClassifier` của sklearn trên cùng dữ liệu.

## Áp dụng

### Khi nào nên sử dụng từng phương pháp

| Phương pháp | Thường giảm | Dùng khi | Lưu ý |
|--------|---------|----------|---------------|
| Bagging hoặc rừng | Phương sai | Dữ liệu nhiễu hoặc nhiều đặc trưng | Ít tác dụng nếu mô hình gốc thiếu khớp |
| AdaBoost | Độ lệch | Dữ liệu tương đối sạch, mô hình gốc đơn giản | Nhạy với ngoại lệ |
| Gradient boosting | Độ lệch | Dữ liệu bảng | Chạy chậm, dễ quá khớp nếu không chỉnh |
| XGBoost hoặc LightGBM | Cả hai qua boosting và chính quy hóa | ML bảng trong thực tế | Nhiều thiết lập |
| Stacking | Có thể giảm cả hai | Kết hợp các mô hình mạnh | Dễ rò rỉ hoặc quá khớp tầng trên |
| Bỏ phiếu | Phương sai | Ghép nhanh mô hình đa dạng | Mô hình giống nhau ít giúp ích |

### Quy trình chọn mô hình cho dữ liệu dạng bảng

Đối với hầu hết các vấn đề dự đoán bảng tính, đây là thứ tự để thử:

1. LightGBM or XGBoostvới các tham số mặc định
2. Định nghĩa n_estimators, learning_rate, max_depth, min_child_weight
3. Nếu bạn cần 0,5% cuối cùng, xây dựng một tập hợp xếp chồng với 3-5 mô hình đa dạng
4. Sử dụng xác thực chéo trong suốt
Các mạng thần kinh trên dữ liệu bảng hầu như luôn tệ hơn tăng gradient, mặc dù các nỗ lực nghiên cứu liên tục. TabNet, NODE và các kiến trúc tương tự đôi khi phù hợp nhưng hiếm khi đánh bại một XGBoost được điều chỉnh tốt.

## Đầu ra của bài

`outputs/prompt-ensemble-selector.md` gợi ý phương pháp theo cỡ mẫu, loại cột, nhiễu và cân bằng lớp. `outputs/skill-ensemble-builder.md` hướng dẫn lựa chọn và xây tổ hợp.

## Bài tập

1. Sửa AdaBoost để lưu accuracy huấn luyện sau từng vòng. Vẽ theo số estimator và quan sát khi nào chững lại.

2. Tự dựng rừng từ cây hồi quy với lấy mẫu con đặc trưng. Huấn luyện 100 cây với `max_features=sqrt(n_features)`, trung bình dự đoán và đo giảm phương sai so với một cây.
3. Thêm dừng sớm trong gradient boosting. Đo loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* xác thực mỗi lượt và dừng khi 10 lượt liền không cải thiện. So số cây và điểm với cách chạy đủ lượt.

4. Dùng hồi quy logistic, cây quyết định và KNN làm ba mô hình gốc. Sinh dự đoán ngoài fold bằng kiểm định 5-fold rồi huấn luyện hồi quy logistic tầng trên. So kết quả với từng mô hình riêng.
5. Chạy XGBoost mặc định trên cùng dữ liệu. Đo accuracy và thời gian, so với gradient boosting tự viết.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Bagging | Học trên nhiều mẫu | Dùng bootstrap và lấy trung bình để giảm phương sai. |
| Boosting | Sửa lỗi theo lượt | Thêm mô hình tuần tự, mỗi mô hình tập trung cải thiện lỗi hiện có. |
| AdaBoost | Cân lại trọng số mẫu | Tăng ảnh hưởng của điểm bị phân loại sai ở lượt sau. |
| Gradient boosting | Khớp gradient âm | Mỗi mô hình mới học theo chiều giảm loss. |
| XGBoost | Boosting tối ưu hóa | Kết hợp chính quy hóa, thông tin đạo hàm bậc hai và kỹ thuật tăng tốc. |
| Stacking | Mô hình tầng trên | Dùng dự đoán của các mô hình gốc làm đầu vào. |
| Rừng ngẫu nhiên | Nhiều cây đa dạng | Bagging cây quyết định và chọn ngẫu nhiên đặc trưng khi chia. |
| Độ đa dạng | Lỗi ít trùng nhau | Tổ hợp hưởng lợi khi các mô hình sai ở những mẫu khác nhau. |
| Lỗi ngoài túi | Kiểm tra mẫu không được rút | Khoảng 36.8% mẫu không có trong một bootstrap có thể dùng để kiểm tra cây đó. |

## Đọc thêm
- [Schapire & Freund: Boosting: Foundations and Algorithms](https://mitpress.mit.edu/9780262526036/)-- cuốn sách của những người sáng tạo của AdaBoost
- [Friedman: Greedy Function Approximation: A Gradient Boosting Machine (2001)](https://doi.org/10.1214/aos/1013203451)- giấy tăng độ gradient ban đầu
- [Chen & Guestrin: XGBoost (2016)](https://arxiv.org/abs/1603.02754)- giấy XGBoost
- [Wolpert: Stacked Generalization (1992)](https://www.sciencedirect.com/science/article/abs/pii/S0893608005800231)- giấy xếp chồng gốc
- [scikit-learn Ensemble Methods](https://scikit-learn.org/stable/modules/ensemble.html)-- tham khảo thực tế

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/bias-variance) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/hyperparameter-tuning)
