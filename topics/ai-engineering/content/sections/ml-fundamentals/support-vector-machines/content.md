---
schema: 1
id: support-vector-machines
legacyId: phase-02-ml-fundamentals/05-support-vector-machines
title: Máy vector hỗ trợ
order: 5
numLabel: "05"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 01, bài 08 về tối ưu, bài 14 về chuẩn và khoảng cách và bài 18 về
  tối ưu hóa lồi.
summary: Hãy chọn ranh giới có khoảng trống rộng nhất giữa hai lớp. Đó là trực
  giác của SVM.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/05-support-vector-machines/docs/en.md
---

## Mục tiêu học tập

- Viết SVM tuyến tính bằng hinge loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* và gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* descent cho bài toán gốc.
- Giải thích nguyên lý biên lớn nhất và nhận biết các vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* hỗ trợ từ mô hình đã học.
- So kernel tuyến tính, đa thức và RBF, rồi giải thích vì sao kernel trick tránh ánh xạ tường minh sang nhiều chiều.
- Đánh giá cách $C$ cân bằng bề rộng biên và số lỗi phân loại.

## Vấn đề

Với hai lớp, có thể có nhiều đường hoặc siêu phẳng phân tách. Ta cần tiêu chí để chọn một đường.

Chọn đường có biên rộng nhất. Biên đo khoảng trống tới các điểm gần ranh giới ở hai phía. Biên rộng có thể giúp dự đoán trên mẫu mới ổn định hơn.
SVM từng là phương pháp phân loại chủ đạo trước học sâu. Nó vẫn phù hợp với tập nhỏ, đặc trưng nhiều chiều hoặc bài toán muốn một mô hình có cơ sở lý thuyết rõ.
Bài nối ba phần Phase 01 gồm tối ưu lồi (bài 18), chuẩn vector (bài 14) và tích vô hướng để thực hiện kernel trick.

## Khái niệm

### Phân loại bằng biên lớn nhất

Cho dữ liệu tách được tuyến tính gồm nhãn $y_i\in\{-1,+1\}$ và đặc trưng $ x_i $. Tìm siêu phẳng $ w^Tx+b=0$ phân tách hai lớp.

Khoảng cách từ $x_i$ tới siêu phẳng được tính như sau.

$$
\text{distance} = \frac{\lvert w^T x_i + b \rvert}{\lVert w \rVert}
$$

Với điểm phân loại đúng, $y_i(w^Tx_i+b)>0$. Bề rộng biên giữa hai mép bằng hai lần khoảng cách từ ranh giới tới mép.

```mermaid
flowchart TD
    subgraph Margin["Các mép biên"]
        direction TB
        A["Mép dương: wᵀx + b = +1"] ~~~ B["wᵀx + b = 0"] ~~~ C["Mép âm: wᵀx + b = −1"]
    end
    D["Mẫu lớp dương"] --> A
    E["Mẫu lớp âm"] --> C
    B --- F["Ranh giới quyết định"]
```

Bài toán tối ưu được viết như sau.

$$
\begin{aligned}
\text{maximize} \quad & \frac{2}{\lVert w \rVert} \quad \text{(the margin width)} \\
\text{subject to} \quad & y_i (w^T x_i + b) \ge 1 \quad \text{for all } i
\end{aligned}
$$

Dạng tương đương dễ xử lý hơn là tối thiểu hóa $\lVert w\rVert^2$.

$$
\begin{aligned}
\text{minimize} \quad & \frac{1}{2} \lVert w \rVert^2 \\
\text{subject to} \quad & y_i (w^T x_i + b) \ge 1 \quad \text{for all } i
\end{aligned}
$$

Đây là bài toán toàn phương lồi. Các điểm nằm ở mép, với $y_i(w^Tx_i+b)=1$, là vector hỗ trợ. Trong trường hợp biên cứng chuẩn, các điểm ở xa mép không trực tiếp quyết định ranh giới đã tìm được.

### Vector hỗ trợ

```mermaid
flowchart TD
    subgraph Classification["Các vector hỗ trợ"]
        SV1["Vector hỗ trợ lớp dương · y(wᵀx+b) = 1"] --- DB["Ranh giới · wᵀx+b = 0"]
        DB --- SV2["Vector hỗ trợ lớp âm · y(wᵀx+b) = 1"]
    end
    O1["Các điểm dương xa biên"] -.-> SV1
    O2["Các điểm âm xa biên"] -.-> SV2
```

Khi dự đoán bằng dạng kernel, chỉ cần giữ các vector hỗ trợ cùng hệ số tương ứng. Với SVM tuyến tính, có thể lưu thẳng $w,b$.

Số vector hỗ trợ so với kích thước tập huấn luyện liên hệ với một số cận lý thuyết của lỗi khái quát hóa.

### Biên mềm và tham số C

Dữ liệu thật có thể có mẫu lấn vào mép biên hoặc nằm sai phía. Biên mềm thêm biến dư để cho phép vi phạm.

$$
\begin{aligned}
\text{minimize} \quad & \frac{1}{2} \lVert w \rVert^2 + C \sum_i \xi_i \\
\text{subject to} \quad & y_i (w^T x_i + b) \ge 1 - \xi_i \\
& \xi_i \ge 0 \quad \text{for all } i
\end{aligned}
$$

$\xi_i $ đo mức vi phạm của mẫu $ i $. $ C$ là trọng số phạt vi phạm.

| Giá trị $C$ | Hành vi |
|---------|----------|
| $C$ lớn | Phạt mạnh, biên thường hẹp hơn, ít lỗi huấn luyện hơn và có nguy cơ quá khớp. |
| $C$ nhỏ | Cho phép nhiều vi phạm hơn, biên thường rộng hơn và có nguy cơ thiếu khớp. |

Mức chính quy hóa *(chú thích: thêm hình phạt để giảm quá khớp)* biến thiên ngược với $C $. Tăng $ C$ là coi trọng các lỗi huấn luyện hơn.

### Hàm mất mát hinge

Viết lại biên mềm thành bài toán tối ưu không ràng buộc.

$$
\text{minimize} \quad \frac{1}{2} \lVert w \rVert^2 + C \sum_i \max(0, 1 - y_i (w^T x_i + b))
$$

Hinge loss $\max(0,1-y_i f(x_i))$ bằng 0 khi điểm ở đúng phía và ngoài biên. Nó tăng tuyến tính khi điểm đi vào biên hoặc sai phía.

```
Hinge loss for a single point:
loss
  |
  | \
  |  \
  |   \
  |    \
  |     \_______________
  |
  +-----|-----|-------->  y * f(x)
       0     1

Zero loss when y*f(x) >= 1 (correctly classified, outside margin).
Linear penalty when y*f(x) < 1.
```

Đặt cạnh loss của hồi quy logistic để so hình dạng.

$$
\begin{aligned}
\text{Hinge:} \quad & \max(0, 1 - y f(x)) && \text{Hard cutoff at margin} \\
\text{Logistic:} \quad & \log(1 + \exp(-y f(x))) && \text{Smooth, never exactly zero}
\end{aligned}
$$

Hinge loss có thể cho nhiều mẫu đóng góp bằng 0. Logistic loss thường nhận đóng góp từ mọi mẫu. Tính thưa này hữu ích cho dạng SVM dự đoán từ vector hỗ trợ.

### Huấn luyện SVM tuyến tính bằng gradient descent

Tối thiểu hóa hinge loss cộng chính quy hóa L2 trực tiếp. Không cần bộ giải toàn phương có ràng buộc.

$$
\begin{aligned}
& L(w, b) = \frac{\lambda}{2} \lVert w \rVert^2 + \frac{1}{n} \sum_i \max(0, 1 - y_i (w^T x_i + b)) \\[6pt]
& \text{Gradient with respect to } w\text{:} \\
& \quad \text{If } y_i (w^T x_i + b) \ge 1\text{:} \quad \frac{\partial L}{\partial w} = \lambda w \\
& \quad \text{If } y_i (w^T x_i + b) < 1\text{:} \quad \frac{\partial L}{\partial w} = \lambda w - y_i x_i \\[6pt]
& \text{Gradient with respect to } b\text{:} \\
& \quad \text{If } y_i (w^T x_i + b) \ge 1\text{:} \quad \frac{\partial L}{\partial b} = 0 \\
& \quad \text{If } y_i (w^T x_i + b) < 1\text{:} \quad \frac{\partial L}{\partial b} = -y_i
\end{aligned}
$$

Đây là dạng gốc (primal), tốn cỡ $O(n\cdot d)$ mỗi epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* với $ n $ mẫu và $ d$ đặc trưng. Dữ liệu văn bản thưa nhiều chiều phù hợp với cách này.

### Dạng đối ngẫu và kernel trick

Bài toán đối ngẫu Lagrange của SVM liên hệ với điều kiện KKT ở Phase 01 bài 18.

$$
\begin{aligned}
\text{maximize} \quad & \sum_i \alpha_i - \frac{1}{2} \sum_{i,j} \alpha_i \alpha_j y_i y_j (x_i \cdot x_j) \\
\text{subject to} \quad & 0 \le \alpha_i \le C \\
& \sum_i \alpha_i y_i = 0
\end{aligned}
$$

Dạng đối ngẫu chỉ dùng tích vô hướng $x_i\cdot x_j $. Thay mỗi tích bằng $ K(x_i,x_j)$ để tạo ranh giới phi tuyến mà không cần tính vector sau ánh xạ.

$$
\begin{aligned}
\text{Linear kernel:} \quad & K(x, z) = x \cdot z \\
\text{Polynomial kernel:} \quad & K(x, z) = (x \cdot z + c)^d \\
\text{RBF (Gaussian):} \quad & K(x, z) = \exp(-\gamma \lVert x - z \rVert^2)
\end{aligned}
$$

RBF tương ứng với không gian đặc trưng vô hạn chiều. Hai điểm gần nhau có giá trị kernel gần 1, hai điểm xa có giá trị gần 0. Nhờ đó mô hình khớp được nhiều dạng biên trơn.

```mermaid
flowchart TD
    subgraph "Không gian đầu vào"
        A["Dữ liệu 2D có biên cong"]
    end
    subgraph "Không gian đặc trưng"
        B["Biên có thể tuyến tính trong chiều cao hơn"]
    end
    A -->|"Kernel tính tích vô hướng gián tiếp"| B
```

Kernel trick tính tích vô hướng trong không gian đặc trưng một cách gián tiếp. Với kernel đa thức bậc $d $ trên đầu vào $ D $ chiều, số chiều tường minh có thể tăng cỡ $ O(D^d)$, trong khi đánh giá $ K(x,z)$ cần cỡ $ O(D)$.

### Hồi quy vector hỗ trợ (SVR)

SVR khớp một ống sai số quanh dự đoán. Mẫu trong phạm vi $\epsilon$ có loss bằng 0. Ra ngoài ống, mức phạt tăng tuyến tính.

$$
\begin{aligned}
\text{minimize} \quad & \frac{1}{2} \lVert w \rVert^2 + C \sum_i (\xi_i + \xi_i^*) \\
\text{subject to} \quad & y_i - (w^T x_i + b) \le \epsilon + \xi_i \\
& (w^T x_i + b) - y_i \le \epsilon + \xi_i^* \\
& \xi_i, \xi_i^* \ge 0
\end{aligned}
$$

$\epsilon$ điều khiển bán kính ống. Ống rộng thường có ít vector hỗ trợ và đường khớp mượt hơn. Ống hẹp buộc đường khớp sát hơn.

### Khi nào SVM vẫn hữu ích bên cạnh học sâu?

SVM thịnh hành từ cuối thập niên 1990 tới đầu thập niên 2010. Bảng sau tóm tắt khác biệt trong các thiết lập điển hình.

| Yếu tố | SVM | Học sâu |
|--------|------|---------------|
| Kỹ thuật đặc trưng | Thường cần làm trước | Có thể học đặc trưng |
| Mở rộng cỡ tập | Kernel SVM thường tốn $O(n^2)$ tới $ O(n^3)$ | SGD xử lý cỡ $ O(n)$ mẫu mỗi epoch |
| Ảnh, chữ và âm thanh | Thường cần đặc trưng thiết kế sẵn | Có thể học từ dữ liệu thô |
| Hơn 100.000 mẫu | Kernel SVM có thể chậm | Thường mở rộng tốt |
| Tăng tốc GPU | Tùy bộ giải | Thường tăng tốc đáng kể |

Một số tình huống phù hợp với SVM gồm
- Dữ liệu nhỏ, từ hàng trăm tới vài nghìn mẫu.
- Dữ liệu nhiều chiều và thưa như TF-IDF.
- Cần cận lý thuyết dựa trên biên.
- Cần huấn luyện nhanh với SVM tuyến tính.
- Phân loại nhị phân có ranh giới biên rõ.
- Phát hiện bất thường với SVM một lớp.

![Hai vector hỗ trợ nằm ở hai mép. Ranh giới nằm ở giữa và tối đa hóa khoảng cách đến hai phía.](assets/svm-margin.png)

*Hai vector hỗ trợ nằm ở hai mép. Ranh giới nằm ở giữa và tối đa hóa khoảng cách đến hai phía.*

## Thực hành

### Bước 1. Hinge loss và gradient

Tính hinge loss của một batch *(chú thích: nhóm mẫu xử lý cùng lúc)* và gradient tương ứng.

```python
def hinge_loss(X, y, w, b):
    n = len(X)
    total_loss = 0.0
    for i in range(n):
        margin = y[i] * (dot(w, X[i]) + b)
        total_loss += max(0.0, 1.0 - margin)
    return total_loss / n
```

### Bước 2. SVM tuyến tính bằng gradient descent

Tối thiểu hóa hinge loss có chính quy hóa mà không cần bộ giải QP.

```python
class LinearSVM:
    def __init__(self, lr=0.001, lambda_param=0.01, n_epochs=1000):
        self.lr = lr
        self.lambda_param = lambda_param
        self.n_epochs = n_epochs
        self.w = None
        self.b = 0.0

    def fit(self, X, y):
        n_features = len(X[0])
        self.w = [0.0] * n_features
        self.b = 0.0

        for epoch in range(self.n_epochs):
            for i in range(len(X)):
                margin = y[i] * (dot(self.w, X[i]) + self.b)
                if margin >= 1:
                    self.w = [wj - self.lr * self.lambda_param * wj
                              for wj in self.w]
                else:
                    self.w = [wj - self.lr * (self.lambda_param * wj - y[i] * X[i][j])
                              for j, wj in enumerate(self.w)]
                    self.b -= self.lr * (-y[i])

    def predict(self, X):
        return [1 if dot(self.w, x) + self.b >= 0 else -1 for x in X]
```

### Bước 3. Các hàm kernel

Tự viết kernel tuyến tính, đa thức và RBF.

```python
def linear_kernel(x, z):
    return dot(x, z)

def polynomial_kernel(x, z, degree=3, c=1.0):
    return (dot(x, z) + c) ** degree

def rbf_kernel(x, z, gamma=0.5):
    diff = [xi - zi for xi, zi in zip(x, z)]
    return math.exp(-gamma * dot(diff, diff))
```

### Bước 4. Xác định biên và vector hỗ trợ

Sau khi huấn luyện, xác định điểm nào là vector hỗ trợ rồi đo độ rộng biên.

```python
def find_support_vectors(X, y, w, b, tol=1e-3):
    support_vectors = []
    for i in range(len(X)):
        margin = y[i] * (dot(w, X[i]) + b)
        if abs(margin - 1.0) < tol:
            support_vectors.append(i)
    return support_vectors
```

Xem `code/svm.py` để lấy đầy đủ các bản minh họa.

## Áp dụng

Thử với scikit-learn.

```python
from sklearn.svm import SVC, LinearSVC, SVR
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline

clf = Pipeline([
    ("scaler", StandardScaler()),
    ("svm", SVC(kernel="rbf", C=1.0, gamma="scale")),
])
clf.fit(X_train, y_train)
print(f"Accuracy: {clf.score(X_test, y_test):.4f}")
print(f"Support vectors: {clf['svm'].n_support_}")
```

Chuẩn hóa đặc trưng trước khi huấn luyện. SVM nhạy với độ lớn vì biên phụ thuộc $\lVert w\rVert$. Đặc trưng lệch thang làm đổi hình học khoảng cách.

Với dữ liệu lớn và bài toán tuyến tính, thử `LinearSVC` để tránh chi phí kernel của `SVC`. Mã tự viết theo dạng gốc xử lý cỡ $O(n\cdot d)$ mỗi epoch.

```python
from sklearn.svm import LinearSVC

clf = Pipeline([
    ("scaler", StandardScaler()),
    ("svm", LinearSVC(C=1.0, max_iter=10000)),
])
```

## Bài tập

1. Sinh dữ liệu 2D tách được tuyến tính. Huấn luyện LinearSVM, tìm vector hỗ trợ và kiểm tra chúng là các điểm gần ranh giới nhất.

2. Đổi $C $ từ 0.001 đến 1000 trên dữ liệu nhiễu. Vẽ ranh giới theo $ C$ và theo dõi sự thay đổi từ biên rộng có thể thiếu khớp *(chú thích: mô hình quá đơn giản, chưa học được quy luật)* tới biên hẹp có thể quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)*.
3. Tạo ranh giới lớp hình tròn. Cho thấy SVM tuyến tính thất bại. Tính ma trận RBF và minh họa khả năng tách trong không gian đặc trưng.

4. Dùng chung dữ liệu cho SVM tuyến tính và hồi quy logistic. So hinge loss với logistic loss. Đếm số mẫu đóng góp vào ranh giới của mỗi mô hình.
5. Tự viết SVR với loss bỏ qua sai số trong phạm vi $\epsilon $. Khớp $ y=\sin(x)+\text{noise}$, vẽ ống sai số và đánh dấu các vector hỗ trợ.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|------|----------------------|
| Vector hỗ trợ | Các điểm có hệ số đóng góp vào siêu phẳng, gồm các điểm gần mép biên và có thể gồm cả điểm vi phạm biên mềm. |
| Biên | Khoảng cách từ ranh giới đến mép biên. SVM tối đa hóa khoảng cách này theo ràng buộc. |
| Hinge loss | $\max(0,1-y f(x))$, bằng 0 khi đúng và ngoài biên, phạt tuyến tính nếu vi phạm. |
| Tham số C | Trọng số phạt lỗi biên. Lớn thường cho biên hẹp, nhỏ thường cho biên rộng. |
| Biên mềm | Cho phép vi phạm biên bằng biến dư, dùng được khi dữ liệu không tách hoàn toàn. |
| Kernel trick | Tính tích vô hướng ở không gian đặc trưng mà không ánh xạ tường minh. |
| Kernel tuyến tính | $K(x,z)=x\cdot z$, phù hợp với ranh giới tuyến tính. |
| Kernel RBF | $K(x,z)=\exp(-\gamma\lVert x-z\rVert^2)$, tương ứng ánh xạ vô hạn chiều. |
| Kernel đa thức | $K(x,z)=(x\cdot z+c)^d$, biểu diễn tổ hợp đa thức của đặc trưng. |
| Đối ngẫu | Viết lại bài toán chỉ theo tích vô hướng, tạo điều kiện thay bằng kernel. |
| SVR | Hồi quy vector hỗ trợ, bỏ qua sai số trong phạm vi $\epsilon$. |
| Biến dư | $\xi_i$ đo mức mẫu vi phạm biên. |
| Biên lớn nhất | Chọn siêu phẳng cách các điểm gần nhất của hai lớp càng xa càng tốt. |

## Đọc thêm
- [Vapnik: The Nature of Statistical Learning Theory (1995)](https://link.springer.com/book/10.1007/978-1-4757-3264-1) · Tài liệu nền tảng về SVM và lý thuyết học thống kê.
- [Cortes & Vapnik: Support-vector networks (1995)](https://link.springer.com/article/10.1007/BF00994018) · Bài báo gốc về mạng vector hỗ trợ.
- [Platt: Sequential Minimal Optimization (1998)](https://www.microsoft.com/en-us/research/publication/sequential-minimal-optimization-a-fast-algorithm-for-training-support-vector-machines/) · Thuật toán SMO giúp huấn luyện SVM thực dụng hơn.
- [scikit-learn SVM documentation](https://scikit-learn.org/stable/modules/svm.html) · Hướng dẫn triển khai bằng scikit-learn.
- [LIBSVM: A Library for Support Vector Machines](https://www.csie.ntu.edu.tw/~cjlin/libsvm/) · Thư viện C++ có ảnh hưởng cho SVM.

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/decision-trees) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/knn-and-distances)
