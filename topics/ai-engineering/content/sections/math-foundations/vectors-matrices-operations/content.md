---
schema: 1
id: vectors-matrices-operations
legacyId: phase-01-math-foundations/02-vectors-matrices-operations
title: Vector, ma trận và các phép toán
order: 2
numLabel: "02"
durationMin: 60
type: Thực hành
language: Python, Julia
prereq: Phase 01, bài 01
summary: Phép nhân ma trận nằm ở trung tâm của mạng nơ-ron. Các tầng kết hợp nó
  với phép cộng và hàm kích hoạt.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/02-vectors-matrices-operations/docs/en.md
---

## Mục tiêu học tập

* Xây lớp Matrix có phép toán theo phần tử, nhân, chuyển vị, định thức và nghịch đảo.
* Phân biệt phép nhân theo phần tử và phép nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)*, biết khi nào dùng từng loại.
* Dùng lớp tự viết để tạo một tầng kết nối đầy đủ tính `relu(W @ x + b)`.
* Giải thích quy tắc broadcasting và cách cộng bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)* trong framework mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)*.

## Vấn đề

Khi đọc mã mạng nơ-ron, bạn thường gặp dòng sau.

```
output = activation(weights @ input + bias)
```

`@` là phép nhân ma trận. `weights` là ma trận trọng số, `input` là vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* đầu vào. Lượt tính xuôi của tầng gồm ba thao tác: nhân trọng số với đầu vào, cộng bias và áp dụng hàm kích hoạt.
Ảnh có thể biểu diễn bằng lưới pixel, embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* của từ bằng một vector, và tầng tuyến tính bằng một phép biến đổi ma trận. Hiểu phép tính ở đây giúp bạn theo dõi dữ liệu và kích thước trong mô hình.

Bài này xây từng phép toán bằng Python để bạn thấy cơ chế bên trong.

## Khái niệm

### Vector là dãy số có thứ tự

Vector có thể diễn tả hướng và độ lớn, hoặc biểu diễn một điểm dữ liệu, bộ đặc trưng hay các tham số của mô hình.

```
v = [3, 4]        -- a 2D vector
w = [1, 0, -2]    -- a 3D vector
```

Vector hai chiều `[3, 4]` đi từ gốc đến $(3,4)$. Độ dài là $ 5 $, theo tam giác vuông $ 3 $–$ 4 $–$ 5$.

### Ma trận là một lưới số

Ma trận $m\times n $ có $ m $ hàng và $ n$ cột.

$$
A = \begin{bmatrix} 1 & 2 & 3 \\ 4 & 5 & 6 \end{bmatrix} \quad \text{2x3 matrix (2 rows, 3 columns)}
$$

Ma trận trọng số biến vector vào thành vector ra. Tầng có 784 đầu vào và 128 đầu ra dùng ma trận trọng số $128\times784$.

### Vì sao kích thước quan trọng?

Nhân $(m\times n)$ với $(n\times p)$ cho $(m\times p)$. Số cột bên trái phải bằng số hàng bên phải.

```
(128 x 784) @ (784 x 1) = (128 x 1)
  weights       input       output

Inner dimensions: 784 = 784  -- valid
```

Nếu PyTorch báo lỗi kích thước khi nhân ma trận, kiểm tra hai chiều phía trong trước.

### Các phép toán và vai trò của chúng
| Phép toán | Cơ chế | Dùng trong mạng nơ-ron |
|-----------|-------------|-------------------|
| Cộng | Cộng các ô tương ứng | Cộng bias vào đầu ra |
| Nhân một số | Nhân cùng hệ số vào mọi phần tử | Nhân gradient với tốc độ học |
| Nhân ma trận | Biến đổi vector | Tính xuôi qua một tầng |
| Chuyển vị | Đổi hàng thành cột | Lan truyền ngược |
| Định thức | Rút ma trận vuông về một đại lượng | Kiểm tra khả năng nghịch đảo |
| Nghịch đảo | Đảo tác động của phép biến đổi | Giải hệ tuyến tính |
| Ma trận đơn vị | Giữ nguyên vector | Khởi tạo, kết nối tắt |

### Nhân từng phần tử và nhân ma trận

Hãy đối chiếu hai kết quả trên cùng cặp ma trận.

Nhân theo phần tử ghép từng ô cùng vị trí. Ví dụ dùng hai ma trận cùng kích thước.

$$
\begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix} * \begin{bmatrix} 5 & 6 \\ 7 & 8 \end{bmatrix} = \begin{bmatrix} 5 & 12 \\ 21 & 32 \end{bmatrix}
$$

Nhân ma trận lấy tích vô hướng từng hàng với từng cột. Hai chiều phía trong phải bằng nhau.
$$
\begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix} @ \begin{bmatrix} 5 & 6 \\ 7 & 8 \end{bmatrix} = \begin{bmatrix} 1 \cdot 5 + 2 \cdot 7 & 1 \cdot 6 + 2 \cdot 8 \\ 3 \cdot 5 + 4 \cdot 7 & 3 \cdot 6 + 4 \cdot 8 \end{bmatrix} = \begin{bmatrix} 19 & 22 \\ 43 & 50 \end{bmatrix}
$$

Cùng giá trị đầu vào có thể cho hai kết quả khác nhau tùy phép toán được chọn.

### Broadcasting

Khi cộng một vector bias vào một ma trận đầu ra, broadcasting áp dụng lại vector đó dọc theo chiều hàng.

```
| 1  2  3 |   +   [10, 20, 30]
| 4  5  6 |

Broadcasting stretches the vector across rows:

| 1  2  3 |   | 10  20  30 |   | 11  22  33 |
| 4  5  6 | + | 10  20  30 | = | 14  25  36 |
```

Framework tự áp dụng quy tắc này. Hãy theo dõi kích thước để biết cùng một giá trị bias được dùng ở những vị trí nào.

![Hình chiếu là thành phần của vector theo một hướng đã chọn.](assets/vector-projection.png)

*Hình chiếu là thành phần của vector theo một hướng đã chọn.*

## Thực hành

### Bước 1. Lớp Vector

```python
class Vector:
    def __init__(self, data):
        self.data = list(data)
        self.size = len(self.data)

    def __repr__(self):
        return f"Vector({self.data})"

    def __add__(self, other):
        return Vector([a + b for a, b in zip(self.data, other.data)])

    def __sub__(self, other):
        return Vector([a - b for a, b in zip(self.data, other.data)])

    def __mul__(self, scalar):
        return Vector([x * scalar for x in self.data])

    def dot(self, other):
        return sum(a * b for a, b in zip(self.data, other.data))

    def magnitude(self):
        return sum(x ** 2 for x in self.data) ** 0.5
```

### Bước 2. Lớp Matrix với các phép toán cơ bản

```python
class Matrix:
    def __init__(self, data):
        self.data = [list(row) for row in data]
        self.rows = len(self.data)
        self.cols = len(self.data[0])
        self.shape = (self.rows, self.cols)

    def __repr__(self):
        rows_str = "\n  ".join(str(row) for row in self.data)
        return f"Matrix({self.shape}):\n  {rows_str}"

    def __add__(self, other):
        return Matrix([
            [self.data[i][j] + other.data[i][j] for j in range(self.cols)]
            for i in range(self.rows)
        ])

    def __sub__(self, other):
        return Matrix([
            [self.data[i][j] - other.data[i][j] for j in range(self.cols)]
            for i in range(self.rows)
        ])

    def scalar_multiply(self, scalar):
        return Matrix([
            [self.data[i][j] * scalar for j in range(self.cols)]
            for i in range(self.rows)
        ])

    def element_wise_multiply(self, other):
        return Matrix([
            [self.data[i][j] * other.data[i][j] for j in range(self.cols)]
            for i in range(self.rows)
        ])

    def matmul(self, other):
        return Matrix([
            [
                sum(self.data[i][k] * other.data[k][j] for k in range(self.cols))
                for j in range(other.cols)
            ]
            for i in range(self.rows)
        ])

    def transpose(self):
        return Matrix([
            [self.data[j][i] for j in range(self.rows)]
            for i in range(self.cols)
        ])

    def determinant(self):
        if self.shape == (1, 1):
            return self.data[0][0]
        if self.shape == (2, 2):
            return self.data[0][0] * self.data[1][1] - self.data[0][1] * self.data[1][0]
        det = 0
        for j in range(self.cols):
            minor = Matrix([
                [self.data[i][k] for k in range(self.cols) if k != j]
                for i in range(1, self.rows)
            ])
            det += ((-1) ** j) * self.data[0][j] * minor.determinant()
        return det

    def inverse_2x2(self):
        det = self.determinant()
        if det == 0:
            raise ValueError("Matrix is singular, no inverse exists")
        return Matrix([
            [self.data[1][1] / det, -self.data[0][1] / det],
            [-self.data[1][0] / det, self.data[0][0] / det]
        ])

    @staticmethod
    def identity(n):
        return Matrix([
            [1 if i == j else 0 for j in range(n)]
            for i in range(n)
        ])
```

### Bước 3. Chạy thử

```python
A = Matrix([[1, 2], [3, 4]])
B = Matrix([[5, 6], [7, 8]])

print("A + B =", (A + B).data)
print("A @ B =", A.matmul(B).data)
print("A^T =", A.transpose().data)
print("det(A) =", A.determinant())
print("A^-1 =", A.inverse_2x2().data)

I = Matrix.identity(2)
print("A @ A^-1 =", A.matmul(A.inverse_2x2()).data)
```

### Bước 4. Nối với mạng nơ-ron

```python
import random

inputs = Matrix([[0.5], [0.8], [0.2]])
weights = Matrix([
    [random.uniform(-1, 1) for _ in range(3)]
    for _ in range(2)
])
bias = Matrix([[0.1], [0.1]])

def relu_matrix(m):
    return Matrix([[max(0, val) for val in row] for row in m.data])

pre_activation = weights.matmul(inputs) + bias
output = relu_matrix(pre_activation)

print(f"Input shape: {inputs.shape}")
print(f"Weight shape: {weights.shape}")
print(f"Output shape: {output.shape}")
print(f"Output: {output.data}")
```

Một tầng kết nối đầy đủ tính `relu(W @ x + b)` trong ví dụ. Phần tuyến tính tạo từng đặc trưng đầu ra rồi hàm ReLU biến đổi kết quả.

## Áp dụng

Sau bản tự viết, NumPy thực hiện cùng phép toán bằng mã ngắn hơn và các vòng tính đã tối ưu.

```python
import numpy as np

A = np.array([[1, 2], [3, 4]])
B = np.array([[5, 6], [7, 8]])

print("A + B =\n", A + B)
print("A * B (element-wise) =\n", A * B)
print("A @ B (matrix multiply) =\n", A @ B)
print("A^T =\n", A.T)
print("det(A) =", np.linalg.det(A))
print("A^-1 =\n", np.linalg.inv(A))
print("I =\n", np.eye(2))

inputs = np.random.randn(3, 1)
weights = np.random.randn(2, 3)
bias = np.array([[0.1], [0.1]])
output = np.maximum(0, weights @ inputs + bias)

print(f"\nNeural network layer: {weights.shape} @ {inputs.shape} = {output.shape}")
print(f"Output:\n{output}")
```

Toán tử `@` gọi `__matmul__`. NumPy có thể dùng BLAS tối ưu viết bằng C và Fortran. Tốc độ chênh lệch tùy kiểu dữ liệu, kích thước và máy.

Ví dụ broadcasting trong NumPy.
```python
matrix = np.array([[1, 2, 3], [4, 5, 6]])
bias = np.array([10, 20, 30])
print(matrix + bias)
```

NumPy dùng cùng vector bias cho hai hàng. Framework mạng nơ-ron thường xử lý phép cộng bias theo nguyên tắc này.

## Đầu ra của bài

Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* trong `outputs/prompt-matrix-operations.md` dùng trực giác hình học để dạy phép toán ma trận.

Lớp Matrix này chuẩn bị cho bộ khung mạng nơ-ron nhỏ ở Phase 03, bài 10.

## Bài tập

1. Kiểm tra nghịch đảo. Nhân `A @ A.inverse_2x2()` cho ba ma trận $2\times2$. Điều gì xảy ra nếu định thức bằng 0?

2. Mở rộng Matrix để tìm nghịch đảo $3\times3$ bằng ma trận phụ hợp. So với `np.linalg.inv`.
3. Chỉ dùng lớp Matrix tự viết, dựng mạng 3 đầu vào → 4 nút ẩn → 2 đầu ra. Khởi tạo ngẫu nhiên, tính xuôi và kiểm tra kích thước.

### Gợi ý

**Bài 1.** So từng ô với ma trận đơn vị, sai số dưới `1e-9`. Ma trận `[[1, 2], [2, 4]]` có định thức 0 và phải báo `ValueError`.

**Bài 2.** Tính ma trận các phần bù đại số rồi chuyển vị thành ma trận phụ hợp. Chia từng ô cho định thức. Nhân lại ra đơn vị và đối chiếu NumPy đến `1e-9`.
**Bài 3.** Ghi hình dạng trước khi nhân. `W1` là $4\times3$, `W2` là $2\times4 $. Đầu vào $ 3\times1 $ tạo vector ẩn $ 4\times1 $ rồi đầu ra $ 2\times1$.

## Thuật ngữ
| Thuật ngữ | Cách hiểu | Ý nghĩa |
|------|----------------|----------------------|
| Vector | Một mũi tên hoặc một điểm | Dãy số có thứ tự biểu diễn tọa độ hoặc đại lượng. |
| Ma trận | Một bảng số | Biểu diễn ánh xạ tuyến tính từ không gian vector này sang không gian kia. |
| Nhân ma trận | Tích hàng với cột | Mỗi ô là tích vô hướng của một hàng bên trái với một cột bên phải. Thứ tự nhân có ý nghĩa. |
| Chuyển vị | Đổi hàng và cột | Kích thước từ $m\times n $ thành $ n\times m$, thường gặp khi truyền ngược. |
| Định thức | Hệ số co giãn | Trị tuyệt đối cho hệ số thay đổi diện tích hay thể tích. Bằng 0 khi một chiều bị ép mất. |
| Nghịch đảo | Phép biến đổi ngược | Với ma trận vuông, tồn tại khi định thức khác 0. |
| Ma trận đơn vị | Tương đương nhân 1 | Giữ nguyên vector, liên quan đến các đường nối tắt trong ResNet. |
| Broadcasting | Áp dụng lại theo chiều | Phối hợp kích thước bằng cách dùng lại chiều bằng 1 hoặc chiều còn thiếu. |
| Theo phần tử | Nhân từng ô | Áp dụng lên vị trí tương ứng khi hai mảng cùng kích thước hoặc tương thích broadcasting. |

## Đọc thêm

* [3Blue1Brown: Essence of Linear Algebra](https://www.3blue1brown.com/topics/linear-algebra) minh họa phép biến đổi và các phép toán.
* [Quy tắc broadcasting của NumPy](https://numpy.org/doc/stable/user/basics.broadcasting.html).
* [Ôn đại số tuyến tính Stanford CS229](https://cs229.stanford.edu/section/cs229-linalg.pdf).

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/linear-algebra-intuition) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/matrix-transformations)
