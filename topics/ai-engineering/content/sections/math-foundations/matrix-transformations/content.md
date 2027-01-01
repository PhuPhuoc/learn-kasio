---
schema: 1
id: matrix-transformations
legacyId: phase-01-math-foundations/03-matrix-transformations
title: Biến đổi ma trận và trị riêng
order: 3
numLabel: "03"
durationMin: 75
type: Thực hành
language: Python, Julia
prereq: Phase 01, bài 01–02
summary: Ma trận là một cỗ máy định hình lại không gian. Hiểu nó làm gì với mọi
  điểm, bạn sẽ hiểu toàn bộ phép biến đổi.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/03-matrix-transformations/docs/en.md
---

## Mục tiêu học tập

- Tạo ma trận *(chú thích: bảng số xếp theo hàng và cột)* quay, co giãn, trượt và phản xạ rồi áp dụng lên các điểm trong 2D và 3D.
- Hợp thành nhiều phép biến đổi bằng phép nhân ma trận và kiểm tra ảnh hưởng của thứ tự.
- Tính trị riêng và vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* riêng của ma trận 2×2 bằng phương trình đặc trưng.
- Giải thích vai trò của trị riêng đối với các trục PCA, ổn định RNN và phân cụm phổ.

## Vấn đề

Bạn đọc về PCA và thấy "tìm các vector riêng của ma trận hiệp phương sai". Bạn đọc về độ ổn định của mô hình và thấy "kiểm tra xem mọi trị riêng có độ lớn nhỏ hơn 1 không". Bạn đọc về tăng cường dữ liệu và thấy "áp dụng một phép quay ngẫu nhiên". Không điều nào trong số này có ý nghĩa cho đến khi bạn hiểu ma trận tác động lên không gian như thế nào về mặt hình học.

Ma trận không chỉ là những bảng số. Chúng là những cỗ máy không gian. Ma trận quay xoay các điểm. Ma trận co giãn kéo dãn chúng. Ma trận trượt làm nghiêng chúng. Mọi phép biến đổi mà mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* áp lên dữ liệu đều là một trong các phép toán này hoặc hợp thành của chúng. Bài học này biến những phép toán đó thành cụ thể.

## Khái niệm

### Biểu diễn phép biến đổi bằng ma trận

Mỗi phép biến đổi tuyến tính trong 2D có thể được viết thành ma trận 2x2. Ma trận cho bạn biết chính xác các vector cơ sở [1, 0] và [0, 1] đi đến đâu. Mọi thứ khác suy ra từ đó.
```mermaid
graph TD
    subgraph Before["Cơ sở chuẩn"]
        e1["e1 = [1, 0] dọc trục x"]
        e2["e2 = [0, 1] dọc trục y"]
    end
    subgraph Transform["Ma trận M"]
        M["Các cột là các vector cơ sở mới"]
    end
    subgraph After["Sau khi nhân M"]
        e1p["e1′: vector cơ sở thứ nhất"]
        e2p["e2′: vector cơ sở thứ hai"]
    end
    e1 --> M --> e1p
    e2 --> M --> e2p
```

### Phép quay

Phép quay 2D một góc $\theta$ giữ nguyên khoảng cách và góc. Nó di chuyển mọi điểm dọc theo một cung tròn.

```mermaid
graph TD
    subgraph Before["Trước khi quay"]
        A["A(2, 1)"]
        B["B(0, 2)"]
    end
    subgraph Rot["Quay 45°"]
        R["R(θ) = [[cos θ, -sin θ], [sin θ, cos θ]]"]
    end
    subgraph After["Sau khi quay"]
        Ap["A′(0.71, 2.12)"]
        Bp["B′(-1.41, 1.41)"]
    end
    A --> R --> Ap
    B --> R --> Bp
```
Trong 3D, bạn quay quanh một trục. Mỗi trục có ma trận quay riêng:
$$
\begin{aligned}
R_z(\theta) &= \begin{bmatrix} \cos\theta & -\sin\theta & 0 \\ \sin\theta & \cos\theta & 0 \\ 0 & 0 & 1 \end{bmatrix} \quad \text{Quay quanh trục z (mặt phẳng x-y xoay, z giữ nguyên)} \\[6pt]
R_x(\theta) &= \begin{bmatrix} 1 & 0 & 0 \\ 0 & \cos\theta & -\sin\theta \\ 0 & \sin\theta & \cos\theta \end{bmatrix} \quad \text{Quay quanh trục x (mặt phẳng y-z xoay, x giữ nguyên)} \\[6pt]
R_y(\theta) &= \begin{bmatrix} \cos\theta & 0 & \sin\theta \\ 0 & 1 & 0 \\ -\sin\theta & 0 & \cos\theta \end{bmatrix} \quad \text{Quay quanh trục y (mặt phẳng x-z xoay, y giữ nguyên)}
\end{aligned}
$$

### Phép co giãn

Phép co giãn kéo dài hoặc nén dọc theo mỗi trục một cách độc lập.

```mermaid
graph TD
    subgraph Before["Trước khi co giãn"]
        A["A(2, 1)"]
        B["B(0, 2)"]
    end
    subgraph Scale["Co giãn với sx = 2, sy = 0.5"]
        S["S = [[2, 0], [0, 0.5]]"]
    end
    subgraph After["Sau khi co giãn"]
        Ap["A′(4, 0.5)"]
        Bp["B′(0, 1)"]
    end
    A --> S --> Ap
    B --> S --> Bp
```

### Phép trượt

Phép trượt làm nghiêng một trục trong khi giữ trục kia cố định. Nó biến hình chữ nhật thành hình bình hành.

```mermaid
graph TD
    subgraph Before["Trước khi trượt"]
        A["A(1, 0)"]
        B["B(0, 1)"]
    end
    subgraph Shear["Trượt theo x với k = 1"]
        Sh["Shx = [[1, k], [0, 1]]"]
    end
    subgraph After["Sau khi trượt"]
        Ap["A(1, 0) giữ nguyên"]
        Bp["B′(1, 1) đã trượt"]
    end
    A --> Sh --> Ap
    B --> Sh --> Bp
```
Ma trận trượt:
- `Shx = [[1, k], [0, 1]]` dịch $x $ đi $ k \cdot y$
- `Shy = [[1, 0], [k, 1]]` dịch $y $ đi $ k \cdot x$

### Phản xạ

Phép phản xạ lật các điểm qua một trục hoặc một đường.

```mermaid
graph TD
    subgraph Before["Trước khi phản xạ"]
        A["A(2, 1)"]
    end
    subgraph Reflect["Phản xạ qua trục y"]
        R["[[-1, 0], [0, 1]]"]
    end
    subgraph After["Sau khi phản xạ"]
        Ap["A′(-2, 1)"]
    end
    A --> R --> Ap
```

Ma trận phản xạ:
- Phản xạ qua trục y: `[[-1, 0], [0, 1]]`
- Phản xạ qua trục x: `[[1, 0], [0, -1]]`

### Hợp thành các phép biến đổi

Áp dụng phép biến đổi A rồi đến B tương đương với nhân các ma trận: `result = B @ A @ point`. Thứ tự rất quan trọng. Quay rồi co giãn cho kết quả khác với co giãn rồi quay.

```mermaid
graph TD
    subgraph Path1["Quay 90° rồi co giãn (2, 0.5)"]
        P1["(1, 0)"] -->|"Quay 90°"| P2["(0, 1)"] -->|"Co giãn"| P3["(0, 0.5)"]
    end
```

Ma trận hợp thành: `S @ R = [[0, -2], [0.5, 0]]`
```mermaid
graph TD
    subgraph Path2["Co giãn (2, 0.5) rồi quay 90°"]
        Q1["(1, 0)"] -->|"Co giãn"| Q2["(2, 0)"] -->|"Quay 90°"| Q3["(0, 2)"]
    end
```

Ma trận hợp thành: `R @ S = [[0, -0.5], [2, 0]]`

Hai kết quả khác nhau. Phép nhân ma trận không giao hoán.

### Trị riêng và vector riêng

Hầu hết vector đều đổi phương khi chịu tác động của ma trận. Vector riêng thì đặc biệt: ma trận chỉ co giãn chúng, không bao giờ quay chúng. Hệ số co giãn chính là trị riêng.

```
A @ v = lambda * v

v is the eigenvector (direction that survives)
lambda is the eigenvalue (how much it stretches)

Example: A = | 2  1 |
             | 1  2 |

Eigenvector [1, 1] with eigenvalue 3:
  A @ [1,1] = [3, 3] = 3 * [1, 1]     (same direction, scaled by 3)
Eigenvector [1, -1] with eigenvalue 1:
  A @ [1,-1] = [1, -1] = 1 * [1, -1]  (same direction, unchanged)
```

Ma trận kéo dãn không gian gấp 3 lần dọc theo [1, 1] và giữ [1, -1] không đổi. Mọi hướng khác đều là tổ hợp của hai hướng này.

### Phân rã trị riêng

Nếu ma trận $n\times n $ có $ n$ vector riêng độc lập tuyến tính, ta có thể phân rã nó như sau.

```
A = V @ D @ V^(-1)

V = matrix whose columns are eigenvectors
D = diagonal matrix of eigenvalues
V^(-1) = inverse of V

This says: rotate into eigenvector coordinates, scale along each axis, rotate back.
```

### Vai trò của trị riêng

**PCA.** Các vector riêng của ma trận hiệp phương sai chính là các thành phần chính. Trị riêng cho bạn biết mỗi thành phần nắm giữ bao nhiêu phương sai. Sắp xếp theo trị riêng, giữ lại $k$ thành phần đầu, và bạn có phép giảm chiều.

**Độ ổn định.** Trong mạng hồi quy và hệ động lực, trị riêng có độ lớn > 1 làm đầu ra bùng nổ. Độ lớn < 1 làm chúng biến mất. Đây là vấn đề gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* biến mất/bùng nổ phát biểu trong một câu.

**Phương pháp phổ.** Mạng nơ-ron đồ thị dùng trị riêng của ma trận kề. Phân cụm phổ dùng trị riêng của ma trận Laplace. Các vector riêng cho thấy cấu trúc của đồ thị.

### Định thức là hệ số co giãn thể tích

Định thức của ma trận biến đổi cho biết nó co giãn diện tích (2D) hoặc thể tích (3D) bao nhiêu lần. Dấu của định thức cho biết phép biến đổi giữ hay lật định hướng.

```
det = 1:   area preserved (rotation)
det = 2:   area doubled
det = 0:   space crushed to lower dimension (singular)
det = -1:  area preserved but orientation flipped (reflection)

| det(Rotation) | = 1        (always)
| det(Scale sx, sy) | = sx * sy
| det(Shear) | = 1           (area preserved)
| det(Reflection) | = -1     (orientation flipped)
```
![Cùng một lưới tọa độ qua phép biến đổi tuyến tính.](assets/matrix-transform.png)

*Cùng một lưới tọa độ qua phép biến đổi tuyến tính.*

## Thực hành

### Bước 1. Tự tạo ma trận biến đổi bằng Python

```python
import math

def rotation_2d(theta):
    c, s = math.cos(theta), math.sin(theta)
    return [[c, -s], [s, c]]

def scaling_2d(sx, sy):
    return [[sx, 0], [0, sy]]

def shearing_2d(kx, ky):
    return [[1, kx], [ky, 1]]

def reflection_x():
    return [[1, 0], [0, -1]]

def reflection_y():
    return [[-1, 0], [0, 1]]

def mat_vec_mul(matrix, vector):
    return [
        sum(matrix[i][j] * vector[j] for j in range(len(vector)))
        for i in range(len(matrix))
    ]

def mat_mul(a, b):
    rows_a, cols_b = len(a), len(b[0])
    cols_a = len(a[0])
    return [
        [sum(a[i][k] * b[k][j] for k in range(cols_a)) for j in range(cols_b)]
        for i in range(rows_a)
    ]

point = [1.0, 0.0]
angle = math.pi / 4

rotated = mat_vec_mul(rotation_2d(angle), point)
print(f"Rotate (1,0) by 45 deg: ({rotated[0]:.4f}, {rotated[1]:.4f})")

scaled = mat_vec_mul(scaling_2d(2, 3), [1.0, 1.0])
print(f"Scale (1,1) by (2,3): ({scaled[0]:.1f}, {scaled[1]:.1f})")

sheared = mat_vec_mul(shearing_2d(1, 0), [1.0, 1.0])
print(f"Shear (1,1) kx=1: ({sheared[0]:.1f}, {sheared[1]:.1f})")

reflected = mat_vec_mul(reflection_y(), [2.0, 1.0])
print(f"Reflect (2,1) across y: ({reflected[0]:.1f}, {reflected[1]:.1f})")
```

### Bước 2. Hợp thành phép biến đổi

```python
R = rotation_2d(math.pi / 2)
S = scaling_2d(2, 0.5)

rotate_then_scale = mat_mul(S, R)
scale_then_rotate = mat_mul(R, S)

point = [1.0, 0.0]
result1 = mat_vec_mul(rotate_then_scale, point)
result2 = mat_vec_mul(scale_then_rotate, point)

print(f"Rotate 90 then scale: ({result1[0]:.2f}, {result1[1]:.2f})")
print(f"Scale then rotate 90: ({result2[0]:.2f}, {result2[1]:.2f})")
print(f"Same? {result1 == result2}")
```

### Bước 3. Tìm trị riêng ma trận 2×2

Đối với ma trận 2x2 `[[a, b], [c, d]]`, trị riêng là nghiệm của phương trình đặc trưng: $\lambda^2 - (a+d)\lambda + (ad - bc) = 0$.
```python
def eigenvalues_2x2(matrix):
    a, b = matrix[0]
    c, d = matrix[1]
    trace = a + d
    det = a * d - b * c
    discriminant = trace ** 2 - 4 * det
    if discriminant < 0:
        real = trace / 2
        imag = (-discriminant) ** 0.5 / 2
        return (complex(real, imag), complex(real, -imag))
    sqrt_disc = discriminant ** 0.5
    return ((trace + sqrt_disc) / 2, (trace - sqrt_disc) / 2)

def eigenvector_2x2(matrix, eigenvalue):
    a, b = matrix[0]
    c, d = matrix[1]
    if abs(b) > 1e-10:
        v = [b, eigenvalue - a]
    elif abs(c) > 1e-10:
        v = [eigenvalue - d, c]
    else:
        if abs(a - eigenvalue) < 1e-10:
            v = [1, 0]
        else:
            v = [0, 1]
    mag = (v[0] ** 2 + v[1] ** 2) ** 0.5
    return [v[0] / mag, v[1] / mag]

A = [[2, 1], [1, 2]]
vals = eigenvalues_2x2(A)
print(f"Matrix: {A}")
print(f"Eigenvalues: {vals[0]:.4f}, {vals[1]:.4f}")

for val in vals:
    vec = eigenvector_2x2(A, val)
    result = mat_vec_mul(A, vec)
    scaled = [val * vec[0], val * vec[1]]
    print(f"  lambda={val:.1f}, v={[round(x,4) for x in vec]}")
    print(f"    A@v = {[round(x,4) for x in result]}")
    print(f"    l*v = {[round(x,4) for x in scaled]}")
```

### Bước 4. Định thức là hệ số co giãn thể tích

```python
def det_2x2(matrix):
    return matrix[0][0] * matrix[1][1] - matrix[0][1] * matrix[1][0]

print(f"det(rotation 45) = {det_2x2(rotation_2d(math.pi/4)):.4f}")
print(f"det(scale 2,3)   = {det_2x2(scaling_2d(2, 3)):.1f}")
print(f"det(shear kx=1)  = {det_2x2(shearing_2d(1, 0)):.1f}")
print(f"det(reflect y)   = {det_2x2(reflection_y()):.1f}")

singular = [[1, 2], [2, 4]]
print(f"det(singular)     = {det_2x2(singular):.1f}")
print("Singular: columns are proportional, space collapses to a line.")
```

## Áp dụng

NumPy xử lý tất cả những điều này bằng các thủ tục tối ưu.

```python
import numpy as np

theta = np.pi / 4
R = np.array([[np.cos(theta), -np.sin(theta)],
              [np.sin(theta),  np.cos(theta)]])

point = np.array([1.0, 0.0])
print(f"Rotate (1,0) by 45 deg: {R @ point}")

S = np.diag([2.0, 3.0])
composed = S @ R
print(f"Scale(2,3) after Rotate(45): {composed @ point}")

A = np.array([[2, 1], [1, 2]], dtype=float)
eigenvalues, eigenvectors = np.linalg.eig(A)
print(f"\nEigenvalues: {eigenvalues}")
print(f"Eigenvectors (columns):\n{eigenvectors}")

for i in range(len(eigenvalues)):
    v = eigenvectors[:, i]
    lam = eigenvalues[i]
    print(f"  A @ v{i} = {A @ v}, lambda * v{i} = {lam * v}")

print(f"\ndet(R) = {np.linalg.det(R):.4f}")
print(f"det(S) = {np.linalg.det(S):.1f}")

B = np.array([[3, 1], [0, 2]], dtype=float)
vals, vecs = np.linalg.eig(B)
D = np.diag(vals)
V = vecs
reconstructed = V @ D @ np.linalg.inv(V)
print(f"\nEigendecomposition A = V @ D @ V^-1:")
print(f"Original:\n{B}")
print(f"Reconstructed:\n{reconstructed}")
```

### Biến đổi 3D với NumPy

```python
def rotation_3d_z(theta):
    c, s = np.cos(theta), np.sin(theta)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])

def rotation_3d_x(theta):
    c, s = np.cos(theta), np.sin(theta)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])

point_3d = np.array([1.0, 0.0, 0.0])
rotated_z = rotation_3d_z(np.pi / 2) @ point_3d
rotated_x = rotation_3d_x(np.pi / 2) @ point_3d

print(f"\n3D point: {point_3d}")
print(f"Rotate 90 around z: {np.round(rotated_z, 4)}")
print(f"Rotate 90 around x: {np.round(rotated_x, 4)}")
```

## Đầu ra của bài

Bài học này xây dựng nền tảng hình học cho PCA (Phase 2) và phân tích trọng số mạng nơ-ron. Mã trị riêng/vector riêng được xây dựng ở đây cũng chính là thuật toán hỗ trợ giảm chiều, phân cụm phổ và phân tích ổn định trong các hệ thống ML sản xuất.

## Bài tập

1. Áp dụng phép quay, co giãn và trượt lên hình vuông đơn vị với bốn đỉnh [0,0], [1,0], [1,1], [0,1]. In tọa độ sau từng phép và kiểm tra phép quay giữ nguyên khoảng cách giữa các đỉnh.
2. Dùng phương trình đặc trưng để tìm trị riêng của [[4, 2], [1, 3]] bằng tay. Kiểm tra bằng hàm tự viết và NumPy.
3. Hợp thành ba phép biến đổi gồm quay 30°, co giãn theo [1.5, 0.8] và trượt theo `kx=0.3`. Áp dụng lên 8 điểm trên một đường tròn, in tọa độ trước và sau. Kiểm tra định thức của ma trận hợp thành bằng tích ba định thức riêng.

### Gợi ý

**Bài 1.** Dùng `rotation_2d`, `scaling_2d` và `shearing_2d` cùng `mat_vec_mul`. Với phép quay, so độ dài bốn cạnh và hai đường chéo trước và sau.

**Bài 2.** Giải $\lambda^2 - (\text{trace})\lambda + \det = 0$. Tổng hai trị riêng phải bằng vết ma trận (7), tích phải bằng định thức (10). Đối chiếu với `eigenvalues_2x2` và `np.linalg.eigvals`.

**Bài 3.** Tạo ba ma trận, dùng `shearing_2d(0.3, 0)` cho phép trượt. Hợp thành bằng `mat_mul` theo quy tắc với vector cột, phép áp dụng trước nằm bên phải. Biến đổi 8 điểm $(\cos\theta,\sin\theta)$. Định thức phép quay và phép trượt đều bằng 1, nên `det_2x2` phải cho $1.5 \times 0.8 = 1.2$.

## Thuật ngữ
| Thuật ngữ | Cách hiểu | Ý nghĩa |
|------|----------------|----------------------|
| Ma trận quay | Quay điểm | Bảo toàn độ dài, góc và có định thức 1. |
| Ma trận co giãn | Đổi kích thước | Ma trận chéo co giãn theo từng trục, định thức bằng tích các hệ số. |
| Ma trận trượt | Nghiêng hình | Một tọa độ dịch tỉ lệ theo tọa độ kia. Phép trượt cơ bản có định thức 1. |
| Phản xạ | Lật qua gương | Lật qua một trục hay mặt phẳng, định thức -1 trong ví dụ chuẩn. |
| Hợp thành | Nối phép biến đổi | $BA $ áp dụng $ A $ trước, rồi $ B$. |
| Vector riêng | Hướng riêng | Phép biến đổi giữ cùng đường thẳng theo hướng ấy khi trị riêng khác 0. |
| Trị riêng | Hệ số theo hướng riêng | Có thể âm; trị riêng phức biểu diễn tác động trên không gian phức. |
| Phân rã trị riêng | Đổi cơ sở rồi nhân theo trục | Nếu chéo hóa được, $A=VDV^{-1}$. |
| Định thức | Hệ số diện tích có dấu | Trị tuyệt đối đo co giãn diện tích hay thể tích. 0 biểu thị suy biến. |
| Phương trình đặc trưng | Điều kiện tìm trị riêng | $\det(A-\lambda I)=0$. |

## Đọc thêm

- [3Blue1Brown: Linear Transformations](https://www.3blue1brown.com/lessons/linear-transformations) — trực giác thị giác về cách ma trận định hình lại không gian
- [3Blue1Brown: Eigenvectors and Eigenvalues](https://www.3blue1brown.com/lessons/eigenvalues) — lời giải thích trực quan tuyệt nhất về ý nghĩa hình học của vector riêng
- [MIT 18.06 Lecture 21: Eigenvalues and Eigenvectors](https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/) — cách trình bày kinh điển của Gilbert Strang

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/vectors-matrices-operations) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/calculus-for-ml)
