---
schema: 1
id: linear-systems
legacyId: phase-01-math-foundations/17-linear-systems
title: Hệ phương trình tuyến tính
order: 17
numLabel: "17"
durationMin: 120
type: Thực hành
language: Python, TypeScript, Julia
prereq: Phase 01, bài 01–03
summary: Hệ tuyến tính $Ax=b$ xuất hiện trong hồi quy, tính toán ma trận và
  nhiều thành phần của mạng nơ-ron.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/17-linear-systems/docs/en.md
---

## Mục tiêu học tập

* Giải $Ax=b$ bằng khử Gauss có chọn pivot từng phần rồi thế ngược.
* Phân rã ma trận *(chú thích: bảng số xếp theo hàng và cột)* theo LU, QR và Cholesky rồi chọn cách phù hợp.
* Suy ra phương trình chuẩn cho bình phương tối thiểu và hồi quy ridge.
* Đo độ nhạy bằng số điều kiện và dùng chính quy hóa *(chú thích: thêm hình phạt để giảm quá khớp)* khi phù hợp.

## Vấn đề

Hồi quy và khớp bình phương tối thiểu giải hệ tuyến tính. Một tầng tính `y = Wx + b` dùng phép ánh xạ tuyến tính có bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)*. Gaussian process phân rã ma trận, còn Mahalanobis có thể được tính bằng cách giải hệ theo ma trận hiệp phương sai.
$A $ là ma trận hệ số, $ b $ là kết quả đã biết, $ x $ là vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* ẩn. Với hồi quy, $ A $ là dữ liệu và $ x $ là các trọng số cho $ Ax $ gần $ b$ nhất.
Bài xây các phương pháp chính rồi so khả năng xử lý ma trận vuông, hệ thừa phương trình và độ ổn định.

## Khái niệm

### Ý nghĩa hình học của Ax = b

Mỗi phương trình xác định một siêu phẳng. Nghiệm là điểm hoặc tập điểm nằm trong giao của chúng.

```
2x + y = 5          Two lines in 2D.
x - y  = 1          They intersect at x=2, y=1.
```

```mermaid
graph TD
    A["2x + y = 5"] --- S["Nghiệm (2, 1)"]
    B["x - y = 1"] --- S
```

Tùy mối quan hệ giữa các phương trình, có một nghiệm, vô nghiệm hoặc vô số nghiệm.
```mermaid
graph TD
    subgraph "Một nghiệm"
        A1["Hai đường cắt nhau tại một điểm"]
    end
    subgraph "Vô nghiệm"
        A2["Hai đường song song và tách biệt"]
    end
    subgraph "Vô số nghiệm"
        A3["Hai đường trùng nhau"]
    end
```
Với $A $ vuông khả nghịch, luôn có một nghiệm. Vô nghiệm khi $ b$ nằm ngoài không gian cột. Nếu hệ tương thích và có vector khác 0 trong không gian không, cộng bội của vector ấy sinh thêm nghiệm. Hồi quy thường phải tìm nghiệm xấp xỉ.

### Nhìn theo hàng và theo cột

Có hai cách đọc cùng biểu thức $Ax=b$.

Theo hàng, mỗi hàng là một phương trình và nghiệm nằm ở giao các siêu phẳng.

Theo cột, tìm hệ số $x $ để tổ hợp tuyến tính các cột bằng $ b$.

```
A = | 2  1 |    b = | 5 |
    | 1 -1 |        | 1 |

Row picture: solve 2x + y = 5 and x - y = 1 simultaneously.
Column picture: find x1, x2 such that:
  x1 * [2, 1] + x2 * [1, -1] = [5, 1]
  2 * [2, 1] + 1 * [1, -1] = [4+1, 2-1] = [5, 1]   check.
```

Nếu $b $ nằm ngoài không gian cột, chiếu nó lên không gian cột để tìm giá trị $ Ax$ gần nhất. Đây là bài toán bình phương tối thiểu.

### Khử Gauss

Biến đổi hệ thành $Ux=c $ với $ U$ tam giác trên, rồi giải bằng thế ngược.

Các bước khử.
```
1. For each column k (the pivot column):
   a. Find the largest entry in column k at or below row k (partial pivoting).
   b. Swap that row with row k.
   c. For each row i below k:
      - Compute multiplier m = A[i][k] / A[k][k]
      - Subtract m times row k from row i.
2. Back substitute: solve from the last equation upward.
```

Ví dụ theo từng hàng.
```
Original:
| 2  1  1 | 8 |       R2 = R2 - (2)R1     | 2  1   1 |  8 |
| 4  3  3 |20 |  -->  R3 = R3 - (1)R1 --> | 0  1   1 |  4 |
| 2  3  1 |12 |                            | 0  2   0 |  4 |

                       R3 = R3 - (2)R2     | 2  1   1 |  8 |
                                       --> | 0  1   1 |  4 |
                                           | 0  0  -2 | -4 |

Back substitute:
  -2 * x3 = -4    -->  x3 = 2
  x2 + 2  = 4     -->  x2 = 2
  2*x1 + 2 + 2 = 8 --> x1 = 2
```
Khử Gauss tốn cỡ $O(n^3)$ phép tính. Nếu phải giải nhiều hệ cùng $ A$, tái sử dụng một lần phân rã sẽ tiết kiệm.

### Chọn pivot từng phần

Pivot bằng 0 gây chia 0. Pivot rất nhỏ khuếch đại sai số làm tròn.
```
Bad pivot:                       With partial pivoting:
| 0.001  1 | 1.001 |            Swap rows first:
| 1      1 | 2     |            | 1      1 | 2     |
                                 | 0.001  1 | 1.001 |
m = 1/0.001 = 1000              m = 0.001/1 = 0.001
R2 = R2 - 1000*R1               R2 = R2 - 0.001*R1
| 0.001  1     | 1.001   |      | 1      1     | 2     |
| 0     -999   | -999.0  |      | 0      0.999 | 0.999 |
x2 = 1.000 (correct)            x2 = 1.000 (correct)
x1 = (1.001 - 1)/0.001          x1 = (2 - 1)/1 = 1.000 (correct)
   = 0.001/0.001 = 1.000        Stable because the multiplier is small.
```

Ở mỗi cột, chọn phần tử còn lại có trị tuyệt đối lớn nhất và đổi hàng để nó vào chỗ pivot. Cách này thường giảm sự khuếch đại sai số.

### Phân rã LU

Viết $A=LU $ với $ L $ tam giác dưới giữ hệ số khử, $ U$ tam giác trên là kết quả đã khử, nếu phân rã không cần đổi hàng.

```
A = L @ U

| 2  1  1 |   | 1  0  0 |   | 2  1   1 |
| 4  3  3 | = | 2  1  0 | @ | 0  1   1 |
| 2  3  1 |   | 1  2  1 |   | 0  0  -2 |
```
Sau khi có $L $ và $ U $, mỗi $ b $ mới chỉ cần hai lượt thế tam giác với chi phí $ O(n^2)$.

$$
\begin{aligned}
Ax &= b \\
LUx &= b \\
&\text{Let } y = Ux\text{:} \\
Ly &= b \quad \text{(forward substitution, } O(n^2)\text{)} \\
Ux &= y \quad \text{(back substitution, } O(n^2)\text{)}
\end{aligned}
$$
Trả chi phí $O(n^3)$ khi phân rã một lần. Nhiều vế phải khác nhau dùng lại kết quả, thay vì khử ma trận lại cho mỗi bài.

Có đổi hàng thì $PA=LU $, với $ P$ ghi các hoán vị.

### Phân rã QR

Viết $A=QR $ với các cột của $ Q $ trực chuẩn và $ R$ tam giác trên.

$Q^TQ=I$. Phép toán dùng các cột trực chuẩn bảo toàn độ dài và góc trong không gian tương ứng.

```
A = Q @ R

Q has orthonormal columns: Q^T Q = I
R is upper triangular

To solve Ax = b:
  QRx = b
  Rx = Q^T b    (just multiply by Q^T, no inversion needed)
  Back substitute to get x.
```
QR ổn định hơn cách lập phương trình chuẩn cho bình phương tối thiểu. Gram–Schmidt là một cách dựng từng cột của $Q$.

```
Given columns a1, a2, ... of A:

q1 = a1 / ||a1||

q2 = a2 - (a2 . q1) * q1        (subtract projection onto q1)
q2 = q2 / ||q2||                (normalize)

q3 = a3 - (a3 . q1) * q1 - (a3 . q2) * q2
q3 = q3 / ||q3||

R[i][j] = qi . aj    for i <= j
```

Trừ mọi thành phần theo các cột $q$ trước rồi chuẩn hóa phần còn lại.

### Phân rã Cholesky

Nếu $A $ đối xứng xác định dương, viết $ A=LL^T $ với $ L$ tam giác dưới.

```
A = L @ L^T

| 4  2 |   | 2  0 |   | 2  1 |
| 2  5 | = | 1  2 | @ | 0  2 |

L[i][i] = sqrt(A[i][i] - sum(L[i][k]^2 for k < i))
L[i][j] = (A[i][j] - sum(L[i][k]*L[j][k] for k < j)) / L[j][j]    for i > j
```
Cholesky dùng khoảng nửa số phép tính phân rã LU và có thể chỉ lưu một nửa ma trận. Các trường hợp có cấu trúc phù hợp gồm những ví dụ sau.

* Hiệp phương sai là nửa xác định dương. Thêm hệ số dương vào đường chéo có thể làm nó xác định dương.
* Kernel của Gaussian process cho ma trận nửa xác định dương, thường thêm nhiễu hay jitter khi cần Cholesky.
* Hessian tại một cực tiểu lồi có thể xác định dương, chẳng hạn với độ cong dương trên mọi hướng.
* $A^TA $ luôn nửa xác định dương, xác định dương khi các cột của $ A$ độc lập.
Gaussian process dùng Cholesky cho $K $ rồi giải $ K\alpha=y $. Từ đường chéo $ L $ có thể tính $\log\det K=2\sum_i\log L_{ii}$.

### Bình phương tối thiểu khi không khớp chính xác

Khi $m>n $, hệ có nhiều phương trình hơn ẩn. Nếu $ b $ nằm ngoài không gian cột, tìm $ x$ làm nhỏ nhất tổng bình phương dư.

```
minimize ||Ax - b||^2

This is the sum of squared residuals:
  sum((A[i,:] @ x - b[i])^2 for i in range(m))
```

Nghiệm cực tiểu thỏa phương trình chuẩn.

$$
A^T A x = A^T b
$$
Khai triển $\lVert Ax-b\rVert^2=x^TA^TAx-2x^TA^Tb+b^Tb $. Đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)* theo $ x $ bằng 0 dẫn đến $ 2A^TAx-2A^Tb=0$.

```
Original system (overdetermined, 4 equations, 2 unknowns):
| 1  1 |         | 3 |
| 1  2 | x     = | 5 |       No exact x satisfies all 4 equations.
| 1  3 |         | 6 |
| 1  4 |         | 8 |

Normal equations:
A^T A = | 4  10 |    A^T b = | 22 |
        | 10 30 |            | 63 |

Solve: x = [1.5, 1.7]
This is linear regression. x[0] is the intercept, x[1] is the slope.
```

### Phương trình chuẩn trong hồi quy tuyến tính

Ma trận $X $ có một hàng mỗi mẫu, một cột mỗi đặc trưng. Vector $ y $ có một nhãn số trên mỗi hàng. Tìm $ w $ sao cho $ Xw $ gần $ y$.

$$
\begin{aligned}
X^T X w &= X^T y \\
w &= (X^T X)^{-1} X^T y
\end{aligned}
$$

`sklearn.linear_model.LinearRegression.fit()` tìm nghiệm bình phương tối thiểu bằng một bộ giải tương đương. Dùng QR hoặc SVD có thể ổn định hơn lập $X^TX$.
Ridge thêm $\lambda I$ vào ma trận của hệ.

$$
\begin{aligned}
(X^T X + \lambda I) w &= X^T y \\
w &= (X^T X + \lambda I)^{-1} X^T y
\end{aligned}
$$

Với $\lambda>0 $, $ X^TX+\lambda I$ đối xứng xác định dương nên giải được bằng Cholesky. Chính quy hóa còn làm giảm độ lớn của trọng số.

### Giả nghịch đảo Moore–Penrose

Giả nghịch đảo $A^+$ mở rộng phép nghịch đảo sang ma trận không vuông hoặc suy biến.

$$
\begin{aligned}
x &= A^+ b \\[4pt]
\text{với } A^+ &= V \Sigma^+ U^T \quad \text{(computed via SVD)}
\end{aligned}
$$

Lấy nghịch đảo từng giá trị kỳ dị khác 0 rồi chuyển vị $\Sigma $ để có $\Sigma^+$. Nếu $ A=U\Sigma V^T $ thì $ A^+=V\Sigma^+U^T$.

```
A = U Sigma V^T        (SVD)
Sigma = | 5  0 |       Sigma+ = | 1/5  0  0 |
        | 0  2 |                | 0  1/2  0 |
        | 0  0 |

A+ = V Sigma+ U^T
```

$A^+b$ cho nghiệm bình phương tối thiểu có chuẩn nhỏ nhất.
* Nếu có đúng một nghiệm, nó cho nghiệm đó.
* Nếu không khớp chính xác, nó cho nghiệm bình phương tối thiểu.
* Nếu vô số nghiệm, nó chọn nghiệm có $\lVert x\rVert_2$ nhỏ nhất.

NumPy cung cấp `np.linalg.lstsq` và `np.linalg.pinv` dựa trên phân rã trị kỳ dị hoặc bộ giải tương ứng.

### Số điều kiện

Số điều kiện đo nghiệm nhạy đến đâu với nhiễu nhỏ. Với chuẩn phổ, dùng tỉ số hai giá trị kỳ dị biên.

$$
\kappa(A) = \lVert A \rVert \cdot \lVert A^{-1} \rVert = \frac{\sigma_{\max}}{\sigma_{\min}}
$$

$\sigma_{\max}$ và $\sigma_{\min}$ lần lượt là giá trị kỳ dị lớn nhất và nhỏ nhất.
```
Well-conditioned (kappa ~ 1):        Ill-conditioned (kappa ~ 10^15):
Small change in b -->                Small change in b -->
small change in x                    huge change in x

| 2  0 |   kappa = 2/1 = 2          | 1   1          |   kappa ~ 10^15
| 0  1 |   safe to solve            | 1   1+10^(-15) |   solution is garbage
```
Cách đọc số điều kiện.
* Dưới 100 thường biểu thị mức khuếch đại sai số vừa phải.
* Cỡ $10^k $ có thể làm mất đến khoảng $ k$ chữ số chính xác trong tình huống bất lợi.
* Cỡ $10^{16}$ với float64 có thể làm hệ gần suy biến về mặt số.

Các đặc trưng gần đồng tuyến tính làm hệ có điều kiện xấu. Với ma trận đối xứng nửa xác định dương, thêm $\lambda I $ đẩy cả trị riêng lớn nhất và nhỏ nhất lên $\lambda$, giúp giảm tỉ số.

### Phương pháp lặp gradient liên hợp

Hệ thưa có hàng triệu ẩn có thể quá tốn để phân rã trực tiếp. Giải lặp cải thiện dần một nghiệm đoán ban đầu.

CG giải hệ đối xứng xác định dương. Trong số học chính xác, nó đạt nghiệm trong tối đa $n$ bước. Trị riêng tập trung giúp hội tụ sớm hơn.
```
Algorithm sketch:
  x0 = initial guess (often zero)
  r0 = b - A x0           (residual)
  p0 = r0                 (search direction)

  For k = 0, 1, 2, ...:
    alpha = (rk . rk) / (pk . A pk)
    x_{k+1} = xk + alpha * pk
    r_{k+1} = rk - alpha * A pk
    beta = (r_{k+1} . r_{k+1}) / (rk . rk)
    p_{k+1} = r_{k+1} + beta * pk
    if ||r_{k+1}|| < tolerance: stop
```
Các ứng dụng của gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* liên hợp.
* Newton-CG cho bài toán tối ưu lớn.
* Hệ thu được khi rời rạc hóa phương trình vi phân riêng.
* Kernel quá lớn để phân rã trực tiếp.
* Kết hợp tiền điều kiện cho hệ khó.

Điều kiện tốt thường giúp giảm số vòng lặp. Tiền điều kiện và chính quy hóa là hai cách thay đổi bài toán số cần giải.

### Chọn phương pháp giải
| Phương pháp | Điều kiện | Chi phí điển hình | Khi dùng |
|--------|-------------|------|----------|
| Khử Gauss | $A $ vuông khả nghịch | $ O(n^3)$ | Giải một lần |
| LU | $A $ vuông khả nghịch | Phân rã $ O(n^3)$, thế $ O(n^2)$ | Nhiều vế phải |
| QR | $m\ge n $ | $ O(mn^2)$ | Bình phương tối thiểu ổn định |
| Cholesky | Đối xứng xác định dương | Khoảng $n^3/3$ phép tính | Hiệp phương sai, kernel, ridge |
| Phương trình chuẩn | Hệ thừa phương trình | $O(mn^2+n^3)$ | Hồi quy nhỏ và điều kiện tốt |
| SVD | Ma trận bất kỳ | Cỡ $O(mn^2)$ khi $ m\ge n$ | Thiếu hạng, cần nghiệm chuẩn nhỏ nhất |
| CG | Đối xứng xác định dương, ưu tiên dạng thưa | Một phép nhân ma trận–vector mỗi vòng | Hệ lớn |

### Liên hệ với ML

Nhìn các trường hợp dùng phương pháp theo đúng cấu trúc ma trận.

Hồi quy tuyến tính giải bình phương tối thiểu. Cholesky phù hợp hệ điều kiện tốt, QR ổn định hơn phương trình chuẩn, SVD xử lý trường hợp thiếu hạng.
Ridge giải $(X^TX+\lambda I)w=X^Ty $ bằng ma trận xác định dương với $\lambda>0$.

Gaussian process cần $K\alpha=y$ và log định thức. Cholesky giúp tính được cả hai.
Khởi tạo trực giao dùng QR để tạo ma trận trọng số có các cột trực chuẩn và giảm biến dạng tín hiệu ban đầu.

Tiền điều kiện dùng LU hoặc Cholesky không đầy đủ để làm hệ dễ giải hơn với CG.

Số điều kiện lớn có thể chỉ ra các đặc trưng gần trùng thông tin. Có thể bỏ bớt hoặc dùng chính quy hóa.
![Hai phương trình gần song song khiến nghiệm nhạy với nhiễu nhỏ.](assets/linear-system-conditioning.png)

*Hai phương trình gần song song khiến nghiệm nhạy với nhiễu nhỏ.*

## Thực hành

### Bước 1. Khử Gauss có chọn pivot từng phần

```python
import numpy as np

def gaussian_elimination(A, b):
    n = len(b)
    Ab = np.hstack([A.astype(float), b.reshape(-1, 1).astype(float)])

    for k in range(n):
        max_row = k + np.argmax(np.abs(Ab[k:, k]))
        Ab[[k, max_row]] = Ab[[max_row, k]]

        if abs(Ab[k, k]) < 1e-12:
            raise ValueError(f"Matrix is singular or nearly singular at pivot {k}")

        for i in range(k + 1, n):
            m = Ab[i, k] / Ab[k, k]
            Ab[i, k:] -= m * Ab[k, k:]

    x = np.zeros(n)
    for i in range(n - 1, -1, -1):
        x[i] = (Ab[i, -1] - Ab[i, i+1:n] @ x[i+1:n]) / Ab[i, i]

    return x
```

### Bước 2. Phân rã LU

```python
def lu_decompose(A):
    n = A.shape[0]
    L = np.eye(n)
    U = A.astype(float).copy()
    P = np.eye(n)

    for k in range(n):
        max_row = k + np.argmax(np.abs(U[k:, k]))
        if max_row != k:
            U[[k, max_row]] = U[[max_row, k]]
            P[[k, max_row]] = P[[max_row, k]]
            if k > 0:
                L[[k, max_row], :k] = L[[max_row, k], :k]

        for i in range(k + 1, n):
            L[i, k] = U[i, k] / U[k, k]
            U[i, k:] -= L[i, k] * U[k, k:]

    return P, L, U

def lu_solve(P, L, U, b):
    n = len(b)
    Pb = P @ b.astype(float)

    y = np.zeros(n)
    for i in range(n):
        y[i] = Pb[i] - L[i, :i] @ y[:i]

    x = np.zeros(n)
    for i in range(n - 1, -1, -1):
        x[i] = (y[i] - U[i, i+1:] @ x[i+1:]) / U[i, i]

    return x
```

### Bước 3. Phân rã Cholesky

```python
def cholesky(A):
    n = A.shape[0]
    L = np.zeros_like(A, dtype=float)

    for i in range(n):
        for j in range(i + 1):
            s = A[i, j] - L[i, :j] @ L[j, :j]
            if i == j:
                if s <= 0:
                    raise ValueError("Matrix is not positive definite")
                L[i, j] = np.sqrt(s)
            else:
                L[i, j] = s / L[j, j]

    return L
```

### Bước 4. Bình phương tối thiểu qua phương trình chuẩn

```python
def least_squares_normal(A, b):
    AtA = A.T @ A
    Atb = A.T @ b
    return gaussian_elimination(AtA, Atb)

def ridge_regression(A, b, lam):
    n = A.shape[1]
    AtA = A.T @ A + lam * np.eye(n)
    Atb = A.T @ b
    L = cholesky(AtA)
    y = np.zeros(n)
    for i in range(n):
        y[i] = (Atb[i] - L[i, :i] @ y[:i]) / L[i, i]
    x = np.zeros(n)
    for i in range(n - 1, -1, -1):
        x[i] = (y[i] - L.T[i, i+1:] @ x[i+1:]) / L.T[i, i]
    return x
```

### Bước 5. Số điều kiện

```python
def condition_number(A):
    U, S, Vt = np.linalg.svd(A)
    return S[0] / S[-1]
```

## Áp dụng

Kết hợp các mảnh để chạy hồi quy tuyến tính và ridge trên dữ liệu.

```python
np.random.seed(42)
X_raw = np.random.randn(100, 3)
w_true = np.array([2.0, -1.0, 0.5])
y = X_raw @ w_true + np.random.randn(100) * 0.1

X = np.column_stack([np.ones(100), X_raw])

w_ols = least_squares_normal(X, y)
print(f"OLS weights (ours):    {w_ols}")

w_np = np.linalg.lstsq(X, y, rcond=None)[0]
print(f"OLS weights (numpy):   {w_np}")
print(f"Max difference: {np.max(np.abs(w_ols - w_np)):.2e}")

w_ridge = ridge_regression(X, y, lam=1.0)
print(f"Ridge weights (ours):  {w_ridge}")

from sklearn.linear_model import Ridge
ridge_sk = Ridge(alpha=1.0, fit_intercept=False)
ridge_sk.fit(X, y)
print(f"Ridge weights (sklearn): {ridge_sk.coef_}")
```

## Đầu ra của bài

Đầu ra của bài gồm các phần sau.
* `code/linear_systems.py` tự triển khai khử Gauss, LU, Cholesky, bình phương tối thiểu và ridge.
* Demo đối chiếu trọng số với LinearRegression của scikit-learn.

## Bài tập

1. Giải `[[1,2,3],[4,5,6],[7,8,10]] x = [6,15,27]` bằng khử Gauss, LU và `np.linalg.solve`. So các nghiệm trong sai số làm tròn.
2. Sinh ma trận $50\times5 $ và $ y=Xw_{true}+\text{nhiễu}$. So hệ số từ phương trình chuẩn, QR, SVD và `np.linalg.lstsq`. Đo số điều kiện $X^TX$.
3. Làm hai cột gần giống hệt nhau bằng nhiễu khoảng `1e-10`. Đo số điều kiện, giải có và không có chính quy hóa 0.01 rồi so nghiệm và phần dư.

4. Viết CG cho ma trận đối xứng xác định dương $100\times100$. Đếm số bước để đạt ngưỡng `1e-8` và so với giới hạn 100 trong số học chính xác.
5. Đo Cholesky, LU và `np.linalg.solve` trên cỡ 10, 50, 200, 500. Vẽ thời gian và so lượng phép tính lý thuyết với hiệu năng máy.

### Gợi ý

**Bài 1.** Dùng `gaussian_elimination`, cặp `lu_decompose` và `lu_solve`, rồi NumPy. Với mỗi nghiệm, thử `np.allclose(A @ x, b)`.
**Bài 2.** Dùng `least_squares_normal` và các bộ giải NumPy. So $\kappa(X^TX)$ với $\kappa(X)^2$ để hiểu vì sao phương trình chuẩn nhạy hơn.
**Bài 3.** Số điều kiện có thể vượt $10^9$. So chuẩn nghiệm và chuẩn dư giữa `np.linalg.solve` với `ridge_regression(A,b,0.01)`. Dư nhỏ vẫn có thể đi kèm trọng số rất lớn.
**Bài 4.** Tạo ma trận bằng `B @ B.T + n * np.eye(n)`. Đếm số vòng và kiểm tra chuẩn dư cuối.
**Bài 5.** Dùng chung ma trận phát sinh theo dạng trên. Đo bằng `time.perf_counter`, lấy lần nhanh nhất trong vài lượt. Cholesky cần gần nửa lượng số học của LU ở phần phân rã.

## Thuật ngữ
| Thuật ngữ | Cách hiểu | Ý nghĩa |
|------|----------------|----------------------|
| Hệ tuyến tính | Tìm $x $ | Bài toán $ Ax=b$ với ma trận và vế phải cho trước. |
| Khử Gauss | Khử theo hàng | Đưa về tam giác trên để thế ngược. |
| Chọn pivot từng phần | Đổi hàng | Chọn trị tuyệt đối lớn nhất còn lại trong cột. |
| LU | Hai ma trận tam giác | Dùng lại phân rã cho nhiều vế phải. |
| QR | Trực chuẩn và tam giác | $Q $ có cột trực chuẩn, $ R$ tam giác trên. |
| Cholesky | Tích $LL^T$ | Phân rã cho đối xứng xác định dương. |
| Bình phương tối thiểu | Khớp tốt nhất | Cực tiểu hóa tổng bình phương của phần dư. |
| Phương trình chuẩn | Điều kiện đạo hàm bằng 0 | $A^TAx=A^Tb$. |
| Giả nghịch đảo | Nghịch đảo tổng quát | SVD cho nghiệm bình phương tối thiểu chuẩn nhỏ nhất. |
| Số điều kiện | Độ nhạy | Tỉ số hai giá trị kỳ dị biên trong chuẩn phổ. |
| Ridge | Bình phương tối thiểu có phạt | Thêm $\lambda I$ vào hệ phương trình chuẩn. |
| CG | Bộ giải lặp | Dùng cho hệ đối xứng xác định dương, nhất là dạng thưa. |
| Hệ thừa phương trình | Nhiều hàng hơn ẩn | Có thể vô nghiệm chính xác, dùng bình phương tối thiểu để xấp xỉ. |
| Thế ngược | Giải từ dưới lên | Dùng cho ma trận tam giác trên. |
| Thế xuôi | Giải từ trên xuống | Dùng cho ma trận tam giác dưới. |

## Đọc thêm
* [MIT 18.06 Linear Algebra](https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/).
* *[Numerical Linear Algebra](https://people.maths.ox.ac.uk/trefethen/text.html)* của Trefethen và Bau.
* *[Matrix Computations](https://www.press.jhu.edu/books/title/10678/matrix-computations)* của Golub và Van Loan.
* [3Blue1Brown: ma trận nghịch đảo](https://www.3blue1brown.com/lessons/inverse-matrices).

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/sampling-methods) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/convex-optimization)
