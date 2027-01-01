---
schema: 1
id: linear-regression
legacyId: phase-02-ml-fundamentals/02-linear-regression
title: Hồi quy tuyến tính
order: 2
numLabel: "02"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 01 (đại số tuyến tính, giải tích, tối ưu hóa) và bài 01 của Phase 02.
summary: Hồi quy tuyến tính tìm đường thẳng khớp nhất với dữ liệu. Đây là bài
  nhập môn kinh điển của học máy.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/02-linear-regression/docs/en.md
---

## Mục tiêu học tập

- Suy ra quy tắc cập nhật gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* descent cho sai số bình phương trung bình và tự viết hồi quy tuyến tính.
- So sánh độ phức tạp của gradient descent với phương trình chuẩn và xác định khi nào dùng mỗi cách.
- Xây dựng mô hình hồi quy nhiều biến có chuẩn hóa đặc trưng, rồi diễn giải các trọng số đã học.
- Giải thích cách hồi quy Ridge (chính quy hóa *(chú thích: thêm hình phạt để giảm quá khớp)* L2) phạt trọng số lớn để hạn chế quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)*.

## Vấn đề

Bạn có diện tích và giá bán của nhiều căn nhà. Khi biết diện tích một căn mới, bạn muốn ước lượng giá. Nhìn biểu đồ phân tán có thể cho một phỏng đoán, nhưng bạn cần đường thẳng khớp nhất để thay diện tích bất kỳ vào công thức.
Quan trọng hơn đường thẳng, bài này giới thiệu vòng huấn luyện ML gồm xác định mô hình, đặt hàm chi phí rồi tối ưu tham số. Học cơ chế đó qua trường hợp đơn giản nhất giúp bạn nhận ra nó trong các bài tiếp theo.

Hồi quy tuyến tính còn được dùng dự báo nhu cầu, phân tích thử nghiệm A/B, lập mô hình tài chính và làm mốc so sánh cho bài toán hồi quy.

## Khái niệm

### Mô hình

Hồi quy tuyến tính giả định quan hệ tuyến tính giữa đầu vào $x $ và đầu ra $ y$.

$$
y = wx + b
$$

- `w` (trọng số hoặc hệ số góc) cho biết $y $ thay đổi bao nhiêu khi $ x$ tăng một đơn vị.
- `b` (hệ số chặn) là giá trị của $y $ khi $ x=0$.

Với nhiều đầu vào, mỗi đặc trưng có một trọng số riêng.

$$
y = w_1 x_1 + w_2 x_2 + \cdots + w_n x_n + b
$$

Dạng vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* là $y=w^Tx+b$.
Mục tiêu là tìm $w $ và $ b$ sao cho giá trị dự đoán gần giá trị thực nhất trên toàn bộ mẫu huấn luyện.

### Hàm chi phí MSE

Cần một con số đo tổng thể mức dự đoán sai. Một lựa chọn phổ biến là sai số bình phương trung bình (MSE).

$$
\text{MSE} = \frac{1}{n} \sum (y_{\text{predicted}} - y_{\text{actual}})^2
$$

Bình phương khiến lỗi lớn bị phạt mạnh. Lỗi 10 bị phạt gấp 100 lần lỗi 1. Hàm bình phương cũng trơn và khả vi khắp nơi, thuận lợi cho tối ưu hóa.

Nếu vẽ MSE theo một trọng số $w $ và hệ số chặn $ b$, ta được một mặt cong lồi hình lòng chảo. Huấn luyện là tìm vị trí ở đáy nơi MSE nhỏ nhất.

### Gradient descent

Gradient descent đi xuống bề mặt chi phí theo từng bước để tiến gần đáy.

```mermaid
flowchart TD
    A["Khởi tạo w và b"] --> B["Dự đoán ŷ = wx + b"]
    B --> C["Tính MSE"]
    C --> D["Tính đạo hàm theo w và b"]
    D --> E["Cập nhật tham số"]
    E --> F{"Chi phí đủ thấp?"}
    F -->|"Chưa"| B
    F -->|"Có"| G["Dừng với w và b đã học"]
```

Gradient cho biết chiều tăng nhanh của hàm và độ dốc theo từng tham số. Ta đi ngược gradient.
Dùng $\hat{y}=wx+b$ trong hàm MSE để tính các đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)* riêng.

$$
\begin{aligned}
\frac{\partial \text{MSE}}{\partial w} &= \frac{2}{n} \sum (\hat{y} - y) \, x \\
\frac{\partial \text{MSE}}{\partial b} &= \frac{2}{n} \sum (\hat{y} - y)
\end{aligned}
$$

Quy tắc cập nhật tham số được viết như sau.

$$
\begin{aligned}
w &= w - \text{learning\_rate} \cdot \frac{\partial \text{MSE}}{\partial w} \\
b &= b - \text{learning\_rate} \cdot \frac{\partial \text{MSE}}{\partial b}
\end{aligned}
$$

Tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* điều khiển độ dài bước. Bước quá lớn có thể vượt cực tiểu và phân kỳ. Bước quá nhỏ khiến việc học chậm. Giá trị thử ban đầu thường là 0.01, 0.001 hoặc 0.0001.

### Phương trình chuẩn và nghiệm dạng đóng

Hồi quy tuyến tính có công thức trực tiếp cho bộ trọng số tối ưu khi $X^TX$ khả nghịch.

$$
w = (X^T X)^{-1} X^T y
$$

Công thức giải $w$ trong một bước đại số. Nó phù hợp với dữ liệu nhỏ. Với hàng triệu hàng hoặc hàng nghìn đặc trưng, có thể ưu tiên gradient descent vì chi phí nghịch đảo ma trận *(chú thích: bảng số xếp theo hàng và cột)* tăng theo lập phương số đặc trưng.

### Hồi quy tuyến tính nhiều biến

Với nhiều đặc trưng, mô hình có dạng sau.

$$
y = w_1 x_1 + w_2 x_2 + \cdots + w_n x_n + b
$$

Ta vẫn dùng MSE và cập nhật đồng thời mọi trọng số. Đối tượng được khớp là một siêu phẳng.
Nếu một đặc trưng nằm trong khoảng 0–1 còn đặc trưng khác trong khoảng 0–1.000.000, mặt chi phí bị kéo dài và gradient descent khó hội tụ. Chuẩn hóa từng đặc trưng bằng cách trừ trung bình rồi chia độ lệch chuẩn.

### Hồi quy đa thức

Có thể mô hình hóa quan hệ cong bằng cách tạo các đặc trưng đa thức từ $x$.

$$
y = w_1 x + w_2 x^2 + w_3 x^3 + b
$$

Mô hình vẫn tuyến tính theo trọng số $w_1,w_2,w_3 $. Phần phi tuyến nằm trong cách tạo đặc trưng từ $ x$.

Bậc cao khớp được đường cong phức tạp hơn nhưng dễ quá khớp. Với 10 điểm có hoành độ khác nhau, một đa thức đủ bậc có thể đi qua mọi điểm mà vẫn dự đoán kém trên dữ liệu mới.

### Hệ số xác định R²

Độ lớn MSE phụ thuộc thang đo của $y $. Hệ số xác định $ R^2$ giúp đánh giá mức khớp mà không phụ thuộc thang đo.

$$
\begin{aligned}
R^2 &= 1 - \frac{\text{sum of squared residuals}}{\text{sum of squared deviations from mean}} \\
&= 1 - \frac{SS_{\text{res}}}{SS_{\text{tot}}}
\end{aligned}
$$

- $R^2=1$ nghĩa là dự đoán hoàn hảo.
- $R^2=0$ nghĩa là ngang với việc luôn dự đoán giá trị trung bình.
- $R^2<0$ nghĩa là kém hơn mốc dự đoán trung bình.

### Giới thiệu chính quy hóa bằng Ridge

Nhiều đặc trưng tạo cơ hội để mô hình khớp nhiễu bằng các trọng số lớn. Ridge thêm số hạng phạt L2 vào hàm chi phí.

$$
\text{Cost} = \text{MSE} + \lambda \sum w_i^2
$$

Hệ số $\lambda$ càng cao thì mức phạt càng mạnh và trọng số có xu hướng càng nhỏ. Bài sau sẽ đi sâu vào sự đánh đổi này.

![Các đoạn cam là phần dư theo trục y. MSE lấy trung bình bình phương các phần dư.](assets/linear-regression-fit.png)

*Các đoạn cam là phần dư theo trục y. MSE lấy trung bình bình phương các phần dư.*

## Thực hành

### Bước 1. Tạo dữ liệu mẫu

```python
import random
import math

random.seed(42)

TRUE_W = 3.0
TRUE_B = 7.0
N_SAMPLES = 100

X = [random.uniform(0, 10) for _ in range(N_SAMPLES)]
y = [TRUE_W * x + TRUE_B + random.gauss(0, 2.0) for x in X]

print(f"Generated {N_SAMPLES} samples")
print(f"True relationship: y = {TRUE_W}x + {TRUE_B} (+ noise)")
print(f"First 5 points: {[(round(X[i], 2), round(y[i], 2)) for i in range(5)]}")
```

### Bước 2. Tự viết hồi quy tuyến tính bằng gradient descent

```python
class LinearRegression:
    def __init__(self, learning_rate=0.01):
        self.w = 0.0
        self.b = 0.0
        self.lr = learning_rate
        self.cost_history = []

    def predict(self, X):
        return [self.w * x + self.b for x in X]

    def compute_cost(self, X, y):
        predictions = self.predict(X)
        n = len(y)
        cost = sum((pred - actual) ** 2 for pred, actual in zip(predictions, y)) / n
        return cost

    def compute_gradients(self, X, y):
        predictions = self.predict(X)
        n = len(y)
        dw = (2 / n) * sum((pred - actual) * x for pred, actual, x in zip(predictions, y, X))
        db = (2 / n) * sum(pred - actual for pred, actual in zip(predictions, y))
        return dw, db

    def fit(self, X, y, epochs=1000, print_every=200):
        for epoch in range(epochs):
            dw, db = self.compute_gradients(X, y)
            self.w -= self.lr * dw
            self.b -= self.lr * db
            cost = self.compute_cost(X, y)
            self.cost_history.append(cost)
            if epoch % print_every == 0:
                print(f"  Epoch {epoch:4d} | Cost: {cost:.4f} | w: {self.w:.4f} | b: {self.b:.4f}")
        return self

    def r_squared(self, X, y):
        predictions = self.predict(X)
        y_mean = sum(y) / len(y)
        ss_res = sum((actual - pred) ** 2 for actual, pred in zip(y, predictions))
        ss_tot = sum((actual - y_mean) ** 2 for actual in y)
        return 1 - (ss_res / ss_tot)


print("=== Training Linear Regression (Gradient Descent) ===")
model = LinearRegression(learning_rate=0.005)
model.fit(X, y, epochs=1000, print_every=200)
print(f"\nLearned: y = {model.w:.4f}x + {model.b:.4f}")
print(f"True:    y = {TRUE_W}x + {TRUE_B}")
print(f"R-squared: {model.r_squared(X, y):.4f}")
```

### Bước 3. Giải bằng phương trình chuẩn

```python
class LinearRegressionNormal:
    def __init__(self):
        self.w = 0.0
        self.b = 0.0

    def fit(self, X, y):
        n = len(X)
        x_mean = sum(X) / n
        y_mean = sum(y) / n
        numerator = sum((X[i] - x_mean) * (y[i] - y_mean) for i in range(n))
        denominator = sum((X[i] - x_mean) ** 2 for i in range(n))
        self.w = numerator / denominator
        self.b = y_mean - self.w * x_mean
        return self

    def predict(self, X):
        return [self.w * x + self.b for x in X]

    def r_squared(self, X, y):
        predictions = self.predict(X)
        y_mean = sum(y) / len(y)
        ss_res = sum((actual - pred) ** 2 for actual, pred in zip(y, predictions))
        ss_tot = sum((actual - y_mean) ** 2 for actual in y)
        return 1 - (ss_res / ss_tot)


print("\n=== Normal Equation (Closed-Form) ===")
model_normal = LinearRegressionNormal()
model_normal.fit(X, y)
print(f"Learned: y = {model_normal.w:.4f}x + {model_normal.b:.4f}")
print(f"R-squared: {model_normal.r_squared(X, y):.4f}")
```

### Bước 4. Hồi quy tuyến tính nhiều biến

```python
class MultipleLinearRegression:
    def __init__(self, n_features, learning_rate=0.01):
        self.weights = [0.0] * n_features
        self.bias = 0.0
        self.lr = learning_rate
        self.cost_history = []

    def predict_single(self, x):
        return sum(w * xi for w, xi in zip(self.weights, x)) + self.bias

    def predict(self, X):
        return [self.predict_single(x) for x in X]

    def compute_cost(self, X, y):
        predictions = self.predict(X)
        n = len(y)
        return sum((pred - actual) ** 2 for pred, actual in zip(predictions, y)) / n

    def fit(self, X, y, epochs=1000, print_every=200):
        n = len(y)
        n_features = len(X[0])
        for epoch in range(epochs):
            predictions = self.predict(X)
            errors = [pred - actual for pred, actual in zip(predictions, y)]
            for j in range(n_features):
                grad = (2 / n) * sum(errors[i] * X[i][j] for i in range(n))
                self.weights[j] -= self.lr * grad
            grad_b = (2 / n) * sum(errors)
            self.bias -= self.lr * grad_b
            cost = self.compute_cost(X, y)
            self.cost_history.append(cost)
            if epoch % print_every == 0:
                print(f"  Epoch {epoch:4d} | Cost: {cost:.4f}")
        return self

    def r_squared(self, X, y):
        predictions = self.predict(X)
        y_mean = sum(y) / len(y)
        ss_res = sum((actual - pred) ** 2 for actual, pred in zip(y, predictions))
        ss_tot = sum((actual - y_mean) ** 2 for actual in y)
        return 1 - (ss_res / ss_tot)


random.seed(42)
N = 100
X_multi = []
y_multi = []
for _ in range(N):
    size = random.uniform(500, 3000)
    bedrooms = random.randint(1, 5)
    age = random.uniform(0, 50)
    price = 50 * size + 10000 * bedrooms - 1000 * age + 50000 + random.gauss(0, 20000)
    X_multi.append([size, bedrooms, age])
    y_multi.append(price)


def standardize(X):
    n_features = len(X[0])
    means = [sum(X[i][j] for i in range(len(X))) / len(X) for j in range(n_features)]
    stds = []
    for j in range(n_features):
        variance = sum((X[i][j] - means[j]) ** 2 for i in range(len(X))) / len(X)
        stds.append(variance ** 0.5)
    X_scaled = []
    for i in range(len(X)):
        row = [(X[i][j] - means[j]) / stds[j] if stds[j] > 0 else 0 for j in range(n_features)]
        X_scaled.append(row)
    return X_scaled, means, stds


y_mean_val = sum(y_multi) / len(y_multi)
y_std_val = (sum((yi - y_mean_val) ** 2 for yi in y_multi) / len(y_multi)) ** 0.5
y_scaled = [(yi - y_mean_val) / y_std_val for yi in y_multi]

X_scaled, x_means, x_stds = standardize(X_multi)

print("\n=== Multiple Linear Regression (3 features) ===")
print("Features: house size, bedrooms, age")
multi_model = MultipleLinearRegression(n_features=3, learning_rate=0.01)
multi_model.fit(X_scaled, y_scaled, epochs=1000, print_every=200)

print(f"\nWeights (standardized): {[round(w, 4) for w in multi_model.weights]}")
print(f"Bias (standardized): {multi_model.bias:.4f}")
print(f"R-squared: {multi_model.r_squared(X_scaled, y_scaled):.4f}")
```

### Bước 5. Hồi quy đa thức

```python
class PolynomialRegression:
    def __init__(self, degree, learning_rate=0.01):
        self.degree = degree
        self.weights = [0.0] * degree
        self.bias = 0.0
        self.lr = learning_rate

    def make_features(self, X):
        return [[x ** (d + 1) for d in range(self.degree)] for x in X]

    def predict(self, X):
        features = self.make_features(X)
        return [sum(w * f for w, f in zip(self.weights, row)) + self.bias for row in features]

    def fit(self, X, y, epochs=1000, print_every=200):
        features = self.make_features(X)
        n = len(y)
        for epoch in range(epochs):
            predictions = [sum(w * f for w, f in zip(self.weights, row)) + self.bias for row in features]
            errors = [pred - actual for pred, actual in zip(predictions, y)]
            for j in range(self.degree):
                grad = (2 / n) * sum(errors[i] * features[i][j] for i in range(n))
                self.weights[j] -= self.lr * grad
            grad_b = (2 / n) * sum(errors)
            self.bias -= self.lr * grad_b
            if epoch % print_every == 0:
                cost = sum(e ** 2 for e in errors) / n
                print(f"  Epoch {epoch:4d} | Cost: {cost:.6f}")
        return self

    def r_squared(self, X, y):
        predictions = self.predict(X)
        y_mean = sum(y) / len(y)
        ss_res = sum((actual - pred) ** 2 for actual, pred in zip(y, predictions))
        ss_tot = sum((actual - y_mean) ** 2 for actual in y)
        return 1 - (ss_res / ss_tot)


random.seed(42)
X_poly = [x / 10.0 for x in range(0, 50)]
y_poly = [0.5 * x ** 2 - 2 * x + 3 + random.gauss(0, 1.0) for x in X_poly]

x_max = max(abs(x) for x in X_poly)
X_poly_norm = [x / x_max for x in X_poly]
y_poly_mean = sum(y_poly) / len(y_poly)
y_poly_std = (sum((yi - y_poly_mean) ** 2 for yi in y_poly) / len(y_poly)) ** 0.5
y_poly_norm = [(yi - y_poly_mean) / y_poly_std for yi in y_poly]

print("\n=== Polynomial Regression (degree 2 vs degree 5) ===")
print("True relationship: y = 0.5x^2 - 2x + 3")

print("\nDegree 2:")
poly2 = PolynomialRegression(degree=2, learning_rate=0.1)
poly2.fit(X_poly_norm, y_poly_norm, epochs=2000, print_every=500)
print(f"  R-squared: {poly2.r_squared(X_poly_norm, y_poly_norm):.4f}")

print("\nDegree 5:")
poly5 = PolynomialRegression(degree=5, learning_rate=0.1)
poly5.fit(X_poly_norm, y_poly_norm, epochs=2000, print_every=500)
print(f"  R-squared: {poly5.r_squared(X_poly_norm, y_poly_norm):.4f}")

print("\nDegree 2 fits the true curve well. Degree 5 fits training data slightly better")
print("but risks overfitting on new data.")
```

### Bước 6. Hồi quy Ridge với chính quy hóa L2

```python
class RidgeRegression:
    def __init__(self, n_features, learning_rate=0.01, alpha=1.0):
        self.weights = [0.0] * n_features
        self.bias = 0.0
        self.lr = learning_rate
        self.alpha = alpha

    def predict_single(self, x):
        return sum(w * xi for w, xi in zip(self.weights, x)) + self.bias

    def predict(self, X):
        return [self.predict_single(x) for x in X]

    def fit(self, X, y, epochs=1000, print_every=200):
        n = len(y)
        n_features = len(X[0])
        for epoch in range(epochs):
            predictions = self.predict(X)
            errors = [pred - actual for pred, actual in zip(predictions, y)]
            mse = sum(e ** 2 for e in errors) / n
            reg_term = self.alpha * sum(w ** 2 for w in self.weights)
            cost = mse + reg_term
            for j in range(n_features):
                grad = (2 / n) * sum(errors[i] * X[i][j] for i in range(n))
                grad += 2 * self.alpha * self.weights[j]
                self.weights[j] -= self.lr * grad
            grad_b = (2 / n) * sum(errors)
            self.bias -= self.lr * grad_b
            if epoch % print_every == 0:
                print(f"  Epoch {epoch:4d} | Cost: {cost:.4f} | L2 penalty: {reg_term:.4f}")
        return self


print("\n=== Ridge Regression (L2 Regularization) ===")
print("Same data as multiple regression, with alpha=0.1")
ridge = RidgeRegression(n_features=3, learning_rate=0.01, alpha=0.1)
ridge.fit(X_scaled, y_scaled, epochs=1000, print_every=200)
print(f"\nRidge weights: {[round(w, 4) for w in ridge.weights]}")
print(f"Plain weights: {[round(w, 4) for w in multi_model.weights]}")
print("Ridge weights are smaller (shrunk toward zero) due to the L2 penalty.")
```

## Áp dụng

Làm lại với scikit-learn, thư viện thường dùng khi triển khai.

```python
from sklearn.linear_model import LinearRegression as SklearnLR
from sklearn.linear_model import Ridge
from sklearn.preprocessing import PolynomialFeatures, StandardScaler
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_squared_error, r2_score
import numpy as np

np.random.seed(42)
X_sk = np.random.uniform(0, 10, (100, 1))
y_sk = 3.0 * X_sk.squeeze() + 7.0 + np.random.normal(0, 2.0, 100)

X_train, X_test, y_train, y_test = train_test_split(X_sk, y_sk, test_size=0.2, random_state=42)

lr = SklearnLR()
lr.fit(X_train, y_train)
y_pred = lr.predict(X_test)

print("=== Scikit-learn Linear Regression ===")
print(f"Coefficient (w): {lr.coef_[0]:.4f}")
print(f"Intercept (b): {lr.intercept_:.4f}")
print(f"R-squared (test): {r2_score(y_test, y_pred):.4f}")
print(f"MSE (test): {mean_squared_error(y_test, y_pred):.4f}")

poly = PolynomialFeatures(degree=2, include_bias=False)
X_poly_sk = poly.fit_transform(X_train)
X_poly_test = poly.transform(X_test)

lr_poly = SklearnLR()
lr_poly.fit(X_poly_sk, y_train)
print(f"\nPolynomial degree 2 R-squared: {r2_score(y_test, lr_poly.predict(X_poly_test)):.4f}")

scaler = StandardScaler()
X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled = scaler.transform(X_test)

ridge = Ridge(alpha=1.0)
ridge.fit(X_train_scaled, y_train)
print(f"Ridge R-squared: {r2_score(y_test, ridge.predict(X_test_scaled)):.4f}")
print(f"Ridge coefficient: {ridge.coef_[0]:.4f}")
```

Bản tự viết và scikit-learn cho kết quả tương ứng. Thư viện xử lý trường hợp biên, độ ổn định số và tối ưu hiệu năng. Dùng bản tự viết để hiểu cơ chế và dùng thư viện trong ứng dụng.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/skill-regression.md` hướng dẫn chọn cách hồi quy phù hợp với bài toán.

## Bài tập
1. Viết batch *(chú thích: nhóm mẫu xử lý cùng lúc)* gradient descent, SGD và mini-batch gradient descent. Dùng chung dữ liệu để so tốc độ hội tụ. Cách nào hội tụ nhanh nhất? Đường chi phí của cách nào mượt nhất?
2. Sinh dữ liệu từ hàm bậc ba $y=ax^3+bx^2+cx+d+\text{noise}$. Khớp đa thức bậc 1, 3 và 10. So $ R^2$ trên tập huấn luyện và tập kiểm thử. Bậc nào bắt đầu quá khớp rõ rệt?
3. Viết Lasso với mức phạt L1 $\alpha\sum_i\lvert w_i\rvert$. Huấn luyện trên dữ liệu nhà ở nhiều đặc trưng. So trọng số nào về 0 với Ridge và giải thích vì sao L1 tạo nghiệm thưa.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Hồi quy tuyến tính | Khớp đường thẳng | Tìm $w,b $ để tổng bình phương chênh lệch giữa $ wx+b$ và giá trị thật nhỏ nhất. |
| Hàm chi phí | Đo mức sai | Ánh xạ tham số thành con số mà quá trình tối ưu tìm cách giảm. |
| MSE | Trung bình bình phương lỗi | $\frac1n\sum(\text{dự đoán}-\text{thực tế})^2$, phạt mạnh lỗi lớn. |
| Gradient descent | Đi xuống dốc | Dùng đạo hàm riêng để cập nhật tham số theo chiều giảm chi phí. |
| Tốc độ học | Độ dài bước | Hệ số kiểm soát mức đổi tham số ở mỗi bước. |
| Phương trình chuẩn | Giải trực tiếp | $w=(X^TX)^{-1}X^Ty$ cho nghiệm khi ma trận khả nghịch. |
| R² | Mức khớp | So sai số với mốc dự đoán trung bình, có giá trị từ âm vô hạn đến 1. |
| Đổi thang đặc trưng | Đưa về thang tương đương | Ví dụ đưa về trung bình 0 và phương sai 1 để gradient descent dễ hội tụ. |
| Chính quy hóa | Phạt độ phức tạp | Thêm số hạng khuyến khích trọng số nhỏ để hạn chế quá khớp. |
| Ridge | Chính quy hóa L2 | Thêm $\lambda\sum w_i^2$ vào MSE. |
| Hồi quy đa thức | Khớp đường cong | Hồi quy tuyến tính trên các đặc trưng $x,x^2,x^3,\ldots$. |
| Quá khớp | Ghi nhớ dữ liệu | Mô hình học cả nhiễu và dự đoán kém trên mẫu mới. |

## Đọc thêm
- [An Introduction to Statistical Learning (ISLR)](https://www.statlearning.com/) · PDF miễn phí. Chương 3 và 6 giới thiệu hồi quy và chính quy hóa với ví dụ R.
- [The Elements of Statistical Learning (ESL)](https://hastie.su.domains/ElemStatLearn/) · Giáo trình nâng cao về mặt toán học, đi sâu vào Ridge và Lasso.
- [Stanford CS229 Lecture Notes on Linear Regression](https://cs229.stanford.edu/main_notes.pdf) · Ghi chú của Andrew Ng suy ra phương trình chuẩn và gradient descent từ định nghĩa.
- [scikit-learn LinearRegression documentation](https://scikit-learn.org/stable/modules/linear_model.html) · Tài liệu thực hành cho LinearRegression, Ridge, Lasso và ElasticNet.

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/what-is-machine-learning) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/logistic-regression)
