---
schema: 1
id: linear-algebra-intuition
legacyId: phase-01-math-foundations/01-linear-algebra-intuition
title: Trực giác đại số tuyến tính
order: 1
numLabel: "01"
durationMin: 60
type: Kiến thức
language: Python, Julia
prereq: Phase 00
summary: Mọi mô hình AI đều chỉ là các phép toán ma trận khoác một chiếc mũ hào nhoáng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/01-linear-algebra-intuition/docs/en.md
---

## Mục tiêu học tập

- Tự viết phép cộng vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*, tích vô hướng và phép nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)* bằng Python.
- Giải thích ý nghĩa hình học của tích vô hướng, phép chiếu và quá trình Gram–Schmidt.
- Xác định tính độc lập tuyến tính, cơ sở và hạng bằng khử hàng.
- Liên hệ các khái niệm với embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*, điểm attention và LoRA.

## Vấn đề

Mở bất kỳ bài báo ML nào. Ngay trang đầu tiên, bạn sẽ thấy vector, ma trận, tích vô hướng và các phép biến đổi. Không có trực giác đại số tuyến tính, chúng chỉ là những ký hiệu. Có trực giác đó, bạn thấy được mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* thực chất đang làm gì — dịch chuyển các điểm trong không gian.

Bạn không cần là nhà toán học. Bạn chỉ cần thấy ý nghĩa hình học của các phép toán này, rồi tự lập trình chúng.

## Khái niệm

### Vector là điểm và hướng

Một vector gồm các số có thứ tự. Mỗi số cho tọa độ theo một chiều.

Ví dụ vector hai chiều $[3,2]$.

| x | y | Tọa độ |
|---|---|-------|
| 3 | 2 | Vector đi từ gốc $(0,0)$ đến điểm $(3,2)$. |

Vector có độ dài $\sqrt{3^2+2^2}=\sqrt{13}$ và hướng lên phải.
Trong AI, các vector đại diện cho mọi thứ:
- Một từ → một vector gồm 768 số (ý nghĩa của nó trong không gian embedding)
- Một hình ảnh → một vector có giá trị hàng triệu pixel
- Một người dùng → một vector của sở thích

### Ma trận thực hiện phép biến đổi

Ma trận biến đổi vector này thành vector khác. Nó có thể quay, co giãn, kéo dãn hoặc chiếu.

```mermaid
graph TD
    subgraph Before["Trước biến đổi"]
        A["Điểm A"]
        B["Điểm B"]
    end
    subgraph Matrix["Nhân ma trận"]
        M["Ma trận M"]
    end
    subgraph After["Sau biến đổi"]
        A2["Điểm A′"]
        B2["Điểm B′"]
    end
    A --> M
    B --> M
    M --> A2
    M --> B2
```
Trong AI, các ma trận là mô hình:
- Trọng số mạng nơ-ron → các ma trận chuyển đổi đầu vào thành đầu ra
- Điểm chú ý → các ma trận quyết định những gì để tập trung vào
- Embedding → các ma trận ánh xạ từ ngữ thành vector

### Tích vô hướng đo độ tương tự

Tích vô hướng của hai vector cho biết chúng giống nhau đến mức nào.

$$
\begin{aligned}
a \cdot b &= a_1 \times b_1 + a_2 \times b_2 + \cdots + a_n \times b_n \\[4pt]
\text{Cùng hướng:} \quad a \cdot b &> 0 \quad \text{(tương tự)} \\
\text{Vuông góc:} \quad a \cdot b &= 0 \quad \text{(không liên quan)} \\
\text{Ngược hướng:} \quad a \cdot b &< 0 \quad \text{(không tương tự)}
\end{aligned}
$$

Đây chính là cách các công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* tìm kiếm, hệ gợi ý và RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* hoạt động — tìm những vector có tích vô hướng lớn.

### Độc lập tuyến tính

Các vector độc lập tuyến tính nếu không vector nào trong tập có thể viết thành tổ hợp của các vector còn lại. Nếu $v_1, v_2, v_3$ độc lập, chúng sinh ra không gian 3D. Nếu một vector là tổ hợp của các vector kia, chúng chỉ sinh ra một mặt phẳng.

Vì sao điều này quan trọng với AI: ma trận đặc trưng của bạn nên có các cột độc lập tuyến tính. Nếu hai đặc trưng tương quan hoàn toàn (phụ thuộc tuyến tính), mô hình không phân biệt được ảnh hưởng của chúng. Điều này gây ra đa cộng tuyến trong hồi quy — ma trận trọng số trở nên bất ổn, và thay đổi nhỏ ở đầu vào gây ra dao động lớn ở đầu ra.

**Ví dụ cụ thể:**

```
v1 = [1, 0, 0]
v2 = [0, 1, 0]
v3 = [2, 1, 0]   # v3 = 2*v1 + v2
```
$v_1 $ và $ v_2 $ độc lập — không vector nào là bội vô hướng hay tổ hợp của vector kia. Nhưng $ v_3 = 2v_1 + v_2 $, nên $\{v_1, v_2, v_3\}$ là một tập phụ thuộc. Cả ba vector đều nằm trong mặt phẳng $ xy $. Dù kết hợp thế nào, bạn cũng không chạm tới $[0,0,1]$. Bạn có ba vector nhưng chỉ có hai chiều tự do.

Trong một tập dữ liệu: nếu feature_3 = 2*feature_1 + feature_2, thêm feature_3 không mang lại thông tin mới nào cho mô hình. Tệ hơn, nó làm phương trình chuẩn suy biến — không có nghiệm duy nhất cho các trọng số.

### Cơ sở và hạng

Một cơ sở là một tập tối thiểu gồm các vector độc lập tuyến tính sinh ra toàn bộ không gian. Số vector cơ sở chính là số chiều của không gian.

Cơ sở tiêu chuẩn của không gian 3D là {[1,0,0], [0,1,0], [0,0,1]}. Nhưng bất kỳ ba vector độc lập nào trong 3D cũng tạo thành một cơ sở hợp lệ. Chọn cơ sở là chọn hệ tọa độ.

Hạng của một ma trận = số cột độc lập tuyến tính = số hàng độc lập tuyến tính. Nếu $\text{rank} < \min(\text{rows}, \text{cols})$, ma trận bị thiếu hạng. Điều này có nghĩa:
- Hệ có vô số nghiệm (hoặc không có nghiệm nào)
- Thông tin bị mất trong phép biến đổi
- Ma trận không thể nghịch đảo

| Trường hợp | Hạng | Ý nghĩa trong ML |
|-----------|------|---------------------|
| Đủ hạng | $\min(m,n)$ | Đủ hạng cột khi $ m\ge n $ cho nghiệm bình phương tối thiểu duy nhất. Nếu $ m<n$ và đủ hạng hàng, hệ có vô số nghiệm đúng. |
| Thiếu hạng | Thấp hơn mức tối đa | Có hướng hoặc đặc trưng phụ thuộc nhau. Có thể dùng chính quy hóa để ổn định nghiệm. |
| Hạng 1 | 1 | Mọi cột là bội của một vector, nên nằm trên cùng một đường. |
| Gần thiếu hạng (trị kỳ dị nhỏ) | Thấp về mặt số học | Ma trận điều kiện xấu. Nhiễu nhỏ ở đầu vào gây thay đổi lớn ở đầu ra. Dùng cắt SVD hoặc hồi quy ridge. |

### Phép chiếu

Chiếu vector **a** lên vector **b** cho thành phần của **a** theo hướng của **b**:

$$
\mathop{\mathrm{proj}}_b(a) = \frac{a \cdot b}{b \cdot b} \, b
$$

Phần dư $(a - \mathop{\mathrm{proj}}_b(a))$ vuông góc với $ b$. Phân tích trực giao này là nền tảng của phép khớp bình phương tối thiểu.

Phép chiếu có mặt ở khắp nơi trong ML:
- Hồi quy tuyến tính giảm thiểu khoảng cách từ các quan sát đến không gian cột — nghiệm chính là một phép chiếu
- PCA chiếu dữ liệu lên các hướng có phương sai lớn nhất
- Cơ chế chú ý *(chú thích: cách mô hình cân nhắc phần đầu vào liên quan (attention))* trong transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* tính phép chiếu của truy vấn lên khóa
```mermaid
graph TD
    subgraph Projection["Chiếu a lên b"]
        direction TB
        O["Gốc tọa độ"] --> |"Hướng b"| B["b"]
        O --> |"Vector ban đầu a"| A["a"]
        O --> |"Hình chiếu của a lên b"| P["Hình chiếu"]
        A -.-> |"Phần dư vuông góc"| P
    end
```

**Ví dụ:** $a = [3, 4]$, $ b = [1, 0]$

$\mathop{\mathrm{proj}}_b(a) = (3 \cdot 1 + 4 \cdot 0) / (1 \cdot 1 + 0 \cdot 0) \cdot [1, 0] = 3 \cdot [1, 0] = [3, 0]$
Phép chiếu loại bỏ thành phần y. Đây là hình thức giảm chiều đơn giản nhất — vứt bỏ những hướng bạn không quan tâm.

### Quá trình Gram–Schmidt

Chuyển đổi một tập vector độc lập bất kỳ thành cơ sở trực chuẩn. Trực chuẩn nghĩa là mỗi vector có độ dài 1 và mọi cặp đều vuông góc.

Thuật toán:
1. Lấy vector đầu tiên, chuẩn hóa nó
2. Lấy vector thứ hai, trừ đi hình chiếu của nó lên vector thứ nhất, rồi chuẩn hóa
3. Lấy vector thứ ba, trừ đi hình chiếu của nó lên tất cả các vector trước đó, rồi chuẩn hóa
4. Lặp lại với các vector còn lại

```
Input:  v1, v2, v3, ... (linearly independent)

u1 = v1 / |v1|
w2 = v2 - (v2 dot u1) * u1
u2 = w2 / |w2|

w3 = v3 - (v3 dot u1) * u1 - (v3 dot u2) * u2
u3 = w3 / |w3|

Output: u1, u2, u3, ... (orthonormal basis)
```

Đây là cách phân rã QR hoạt động bên trong. Q là cơ sở trực chuẩn, R giữ các hệ số chiếu. Phân rã QR được dùng trong:
- Giải hệ phương trình tuyến tính (ổn định hơn khử Gauss)
- Tính trị riêng (thuật toán QR)
- Hồi quy bình phương tối thiểu (phương pháp số tiêu chuẩn)

![Vector riêng giữ phương, trong khi một vector bất kỳ có thể đổi hướng.](assets/eigen-directions.png)

*Vector riêng giữ phương, trong khi một vector bất kỳ có thể đổi hướng.*

## Thực hành

### Bước 1. Tự viết vector bằng Python

```python
class Vector:
    def __init__(self, components):
        self.components = list(components)
        self.dim = len(self.components)

    def __add__(self, other):
        return Vector([a + b for a, b in zip(self.components, other.components)])

    def __sub__(self, other):
        return Vector([a - b for a, b in zip(self.components, other.components)])

    def dot(self, other):
        return sum(a * b for a, b in zip(self.components, other.components))

    def magnitude(self):
        return sum(x**2 for x in self.components) ** 0.5

    def normalize(self):
        mag = self.magnitude()
        return Vector([x / mag for x in self.components])

    def cosine_similarity(self, other):
        return self.dot(other) / (self.magnitude() * other.magnitude())

    def __repr__(self):
        return f"Vector({self.components})"


a = Vector([1, 2, 3])
b = Vector([4, 5, 6])

print(f"a + b = {a + b}")
print(f"a · b = {a.dot(b)}")
print(f"|a| = {a.magnitude():.4f}")
print(f"cosine similarity = {a.cosine_similarity(b):.4f}")
```

### Bước 2. Tự viết ma trận bằng Python

```python
class Matrix:
    def __init__(self, rows):
        self.rows = [list(row) for row in rows]
        self.shape = (len(self.rows), len(self.rows[0]))

    def __matmul__(self, other):
        if isinstance(other, Vector):
            return Vector([
                sum(self.rows[i][j] * other.components[j] for j in range(self.shape[1]))
                for i in range(self.shape[0])
            ])
        rows = []
        for i in range(self.shape[0]):
            row = []
            for j in range(other.shape[1]):
                row.append(sum(
                    self.rows[i][k] * other.rows[k][j]
                    for k in range(self.shape[1])
                ))
            rows.append(row)
        return Matrix(rows)

    def transpose(self):
        return Matrix([
            [self.rows[j][i] for j in range(self.shape[0])]
            for i in range(self.shape[1])
        ])

    def __repr__(self):
        return f"Matrix({self.rows})"


rotation_90 = Matrix([[0, -1], [1, 0]])
point = Vector([3, 1])

rotated = rotation_90 @ point
print(f"Original: {point}")
print(f"Rotated 90°: {rotated}")
```

### Bước 3. Liên hệ với AI

```python
import random

random.seed(42)
weights = Matrix([[random.gauss(0, 0.1) for _ in range(3)] for _ in range(2)])
input_vector = Vector([1.0, 0.5, -0.3])

output = weights @ input_vector
print(f"Input (3D): {input_vector}")
print(f"Output (2D): {output}")
print("This is what a neural network layer does -- matrix multiplication.")
```

### Bước 4. Bản Julia

```julia
a = [1.0, 2.0, 3.0]
b = [4.0, 5.0, 6.0]

println("a + b = ", a + b)
println("a · b = ", a ⋅ b)       # Julia supports unicode operators
println("|a| = ", √(a ⋅ a))
println("cosine = ", (a ⋅ b) / (√(a ⋅ a) * √(b ⋅ b)))

# Matrix-vector multiplication
W = [0.1 -0.2 0.3; 0.4 0.5 -0.1]
x = [1.0, 0.5, -0.3]
println("Wx = ", W * x)
println("This is a neural network layer.")
```

### Bước 5. Tính độc lập và phép chiếu bằng Python
```python
def is_linearly_independent(vectors):
    n = len(vectors)
    dim = len(vectors[0].components)
    mat = Matrix([v.components[:] for v in vectors])
    rows = [row[:] for row in mat.rows]
    rank = 0
    for col in range(dim):
        pivot = None
        for row in range(rank, len(rows)):
            if abs(rows[row][col]) > 1e-10:
                pivot = row
                break
        if pivot is None:
            continue
        rows[rank], rows[pivot] = rows[pivot], rows[rank]
        scale = rows[rank][col]
        rows[rank] = [x / scale for x in rows[rank]]
        for row in range(len(rows)):
            if row != rank and abs(rows[row][col]) > 1e-10:
                factor = rows[row][col]
                rows[row] = [rows[row][j] - factor * rows[rank][j] for j in range(dim)]
        rank += 1
    return rank == n


def project(a, b):
    scalar = a.dot(b) / b.dot(b)
    return Vector([scalar * x for x in b.components])


def gram_schmidt(vectors):
    orthonormal = []
    for v in vectors:
        w = v
        for u in orthonormal:
            proj = project(w, u)
            w = w - proj
        if w.magnitude() < 1e-10:
            continue
        orthonormal.append(w.normalize())
    return orthonormal


v1 = Vector([1, 0, 0])
v2 = Vector([1, 1, 0])
v3 = Vector([1, 1, 1])
basis = gram_schmidt([v1, v2, v3])
for i, u in enumerate(basis):
    print(f"u{i+1} = {u}")
    print(f"  |u{i+1}| = {u.magnitude():.6f}")

print(f"u1 · u2 = {basis[0].dot(basis[1]):.6f}")
print(f"u1 · u3 = {basis[0].dot(basis[2]):.6f}")
print(f"u2 · u3 = {basis[1].dot(basis[2]):.6f}")
```

## Áp dụng

Bây giờ làm điều tương tự với NumPy — công cụ bạn thực sự dùng trong thực hành:

```python
import numpy as np

a = np.array([1, 2, 3], dtype=float)
b = np.array([4, 5, 6], dtype=float)

print(f"a + b = {a + b}")
print(f"a · b = {np.dot(a, b)}")
print(f"|a| = {np.linalg.norm(a):.4f}")
print(f"cosine = {np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)):.4f}")

W = np.random.randn(2, 3) * 0.1
x = np.array([1.0, 0.5, -0.3])
print(f"Wx = {W @ x}")
```

### Hạng, phép chiếu và QR với NumPy

```python
import numpy as np

A = np.array([[1, 2], [2, 4]])
print(f"Rank: {np.linalg.matrix_rank(A)}")

a = np.array([3, 4])
b = np.array([1, 0])
proj = (np.dot(a, b) / np.dot(b, b)) * b
print(f"Projection of {a} onto {b}: {proj}")

Q, R = np.linalg.qr(np.random.randn(3, 3))
print(f"Q is orthogonal: {np.allclose(Q @ Q.T, np.eye(3))}")
print(f"R is upper triangular: {np.allclose(R, np.triu(R))}")
```

### PyTorch — tensor là vector có tự động vi phân

```python
import torch

x = torch.randn(3, requires_grad=True)
y = torch.tensor([1.0, 0.0, 0.0])

similarity = torch.dot(x, y)
similarity.backward()

print(f"x = {x.data}")
print(f"y = {y.data}")
print(f"dot product = {similarity.item():.4f}")
print(f"d(dot)/dx = {x.grad}")
```
Gradient của tích vô hướng theo $x $ chỉ là $ y$. PyTorch đã tự tính điều này. Mọi phép toán trong mạng nơ-ron đều được xây từ những phép toán như thế này — nhân ma trận, tích vô hướng, phép chiếu — và tự động vi phân theo dõi gradient xuyên suốt tất cả.

Bạn vừa tự xây dựng từ đầu những gì NumPy làm trong một dòng. Giờ bạn đã biết bên dưới hẳn đang diễn ra điều gì.

## Đầu ra của bài

Bài học này mang lại:
- `outputs/prompt-linear-algebra-tutor.md` — một prompt để trợ lý AI dạy đại số tuyến tính thông qua trực giác hình học

## Liên hệ

Mọi thứ trong bài học này liên kết với các phần cụ thể của AI hiện đại:

| Khái niệm | Ứng dụng |
|---------|------------------|
| Tích vô hướng | Điểm attention, cosine cho tìm kiếm RAG |
| Phép nhân ma trận | Tầng tuyến tính và các phép biến đổi |
| Độc lập tuyến tính | Chọn đặc trưng, tránh đa cộng tuyến |
| Hạng | Tính giải được của hệ và thích nghi hạng thấp LoRA |
| Phép chiếu | Hồi quy tuyến tính, PCA |
| Gram–Schmidt và QR | Giải hệ và tính trị riêng |
| Cơ sở trực chuẩn | Tính toán ổn định, làm trắng |
LoRA xứng đáng được nhắc đến đặc biệt. Nó tinh chỉnh các mô hình ngôn ngữ lớn bằng cách phân rã các bản cập nhật trọng số thành các ma trận hạng thấp. Thay vì cập nhật một ma trận trọng số 4096x4096 (16M tham số), LoRA cập nhật hai ma trận kích thước 4096x16 và 16x4096 (131K tham số). Ràng buộc hạng 16 có nghĩa là LoRA giả định bản cập nhật trọng số nằm trong một không gian con 16 chiều của không gian 4096 chiều đầy đủ. Đó là đại số tuyến tính đang làm việc thực sự.

## Bài tập

1. Viết `Vector.angle_between(other)` để trả về góc giữa hai vector theo độ.
2. Tạo ma trận co giãn hai chiều, nhân đôi tọa độ x và gấp ba tọa độ y. Áp dụng ma trận cho vector [1, 1].
3. Tạo 5 vector ngẫu nhiên có 50 chiều giả lập embedding của từ. Tìm cặp giống nhau nhất theo độ tương tự cosine.
4. Kiểm tra đầu ra Gram–Schmidt có trực chuẩn không. Tích vô hướng của từng cặp phải bằng 0 và độ dài mỗi vector phải bằng 1.
5. Tạo một ma trận 3×3 hạng 2. Kiểm tra bằng `rank()`. Các cột sinh ra hình gì trong không gian?
6. Chiếu [1, 2, 3] lên [1, 1, 1]. Kết quả có ý nghĩa hình học gì?

### Gợi ý

**Bài 1.** Gọi `cosine_similarity` và chặn kết quả trong đoạn từ −1 đến 1. Tính arccos rồi đổi radian sang độ. `Vector([1, 0])` và `Vector([0, 1])` tạo góc 90°. Một vector với chính nó tạo góc 0°.

**Bài 2.** Đặt hai hệ số trên đường chéo ma trận 2×2. Điền 0 ở hai ô còn lại. Đầu vào [1, 1] phải cho [2, 3].

**Bài 3.** Tính độ tương tự cho cả 10 cặp và lấy giá trị lớn nhất. Kiểm tra vòng lặp bằng một vector so với chính nó, kết quả phải bằng 1.

**Bài 4.** Gọi `gram_schmidt` trên ba vector độc lập. Gọi `dot` cho từng cặp và `magnitude` cho từng vector. Dùng dung sai như `1e-9` để so vì phép tính dấu phẩy động có sai số.

**Bài 5.** Chọn hai hàng hoặc hai cột độc lập rồi lấy tổng của chúng làm hàng hoặc cột thứ ba. `rank()` phải trả về 2. Các cột sinh ra một mặt phẳng đi qua gốc tọa độ.

**Bài 6.** Tính $\frac{a \cdot b}{b \cdot b}$ rồi nhân với $ b$, hoặc gọi `project_onto`. Kiểm tra phần còn lại của $a$ sau khi trừ hình chiếu có tích vô hướng bằng 0 với [1, 1, 1].

## Thuật ngữ
| Thuật ngữ | Cách hiểu | Ý nghĩa |
|------|----------------|----------------------|
| Vector | Mũi tên hoặc điểm | Dãy số biểu diễn tọa độ hay hướng trong nhiều chiều. |
| Ma trận | Bảng số | Biểu diễn một phép biến đổi tuyến tính của vector. |
| Tích vô hướng | Nhân rồi cộng | Đo mức cùng hướng có xét độ lớn, dùng khi chấm điểm tương tự. |
| Embedding | Biểu diễn vector | Vector mã hóa thuộc tính của từ, ảnh, người dùng hoặc đối tượng khác. |
| Độc lập tuyến tính | Mỗi vector thêm một hướng | Không vector nào là tổ hợp tuyến tính của các vector còn lại. |
| Hạng | Số hướng độc lập | Số hàng hoặc cột độc lập tuyến tính. |
| Phép chiếu | Hình chiếu | Thành phần của vector theo một hướng. |
| Cơ sở | Hệ trục | Tập vector độc lập sinh được không gian. |
| Trực chuẩn | Vuông góc và chuẩn 1 | Mỗi vector dài 1 và vuông góc với các vector khác. |

## Tổng kết
| Công thức | Ý nghĩa |
|---------|---------|
| $a\cdot b=\sum_i a_i b_i$ | Tích vô hướng dùng trong attention và cosine. |
| $\cos\theta=(a\cdot b)/(\lVert a\rVert\lVert b\rVert)$ | Cùng hướng cho 1, vuông góc cho 0. |
| $\lVert a\rVert=\sqrt{a\cdot a}$ | Độ dài vector. |
| $y=Ax,\ y_i=\sum_j A_{ij}x_j$ | Nhân ma trận với vector đầu vào. |
| $\mathrm{proj}_b a=\frac{a\cdot b}{b\cdot b}b $ | Hình chiếu của $ a $ lên $ b$. |
| $a_\perp=a-\mathrm{proj}_b a $ | Thành phần của $ a $ vuông góc với $ b$. |
| $\mathrm{rank}(A)\le\min(m,n)$ | Hạng số hướng độc lập. Nghiệm tồn tại khi $ b $ thuộc không gian cột của $ A$. |
| $\Delta W=BA $, $ B $ là $ 4096\times16 $, $ A $ là $ 16\times4096$ | Cập nhật LoRA hạng thấp thay 16 triệu giá trị bằng khoảng 131 nghìn tham số. |
| $\lVert v_i\rVert=1,\ v_i\cdot v_j=0 $ với $ i\ne j$ | Cơ sở trực chuẩn dùng trong QR và phép đổi trục bảo toàn độ dài. |

---

[Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/vectors-matrices-operations)
