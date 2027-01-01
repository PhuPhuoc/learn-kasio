---
schema: 1
id: tensor-operations
legacyId: phase-01-math-foundations/12-tensor-operations
title: Phép toán tensor
order: 12
numLabel: "12"
durationMin: 90
type: Thực hành
language: Python, TypeScript
prereq: Phase 01, bài 01–02
summary: Tensor là dạng biểu diễn chung cho dữ liệu và phép toán trong học sâu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/12-tensor-operations/docs/en.md
---

## Mục tiêu học tập

* Tự viết lớp tensor với shape, stride, reshape, chuyển vị và phép toán từng phần tử.
* Áp dụng broadcasting trên kích thước khác nhau mà có thể dùng chung dữ liệu đầu vào.
* Viết einsum cho tích vô hướng, nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)*, tích ngoài và phép tính theo batch *(chú thích: nhóm mẫu xử lý cùng lúc)*.
* Theo dõi kích thước qua từng bước attention nhiều đầu.

## Vấn đề

Lúc chạy transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*, bạn có thể gặp `RuntimeError: mat1 and mat2 shapes cannot be multiplied (32x768 and 512x768)`. Đổi chiều theo cảm tính rồi thêm chiều vẫn có thể dẫn đến lỗi mới.
Mỗi phép toán có quy tắc về shape. Transformer nối nhiều phép reshape, hoán vị và broadcasting. Chọn sai trục còn có thể cho kết quả chạy được nhưng tính sai.
Batch 32 ảnh RGB $224\times224$ có shape `(32, 3, 224, 224)`. Attention cũng thường dùng bốn chiều `(batch, heads, seq_len, head_dim)`. Tensor tổng quát hóa mảng cho các trường hợp ấy.

## Khái niệm

### Tensor là gì?

Tensor ở đây là mảng nhiều chiều có cùng kiểu dữ liệu. Rank là số trục. Shape liệt kê số phần tử trên từng trục.
```mermaid
graph TD
    S["Vô hướng · 0 chiều · ()"] --> V["Vector · 1 chiều · (3,)"]
    V --> M["Ma trận · 2 chiều · (2,3)"]
    M --> T3["Tensor 3 chiều · (2,2,2)"]
    T3 --> T4["Tensor 4 chiều · (B,C,H,W)"]
```

Tổng phần tử là tích kích thước các trục. `(2, 3, 4)` có $24$ phần tử.

### Kích thước thường gặp trong học sâu

Mỗi loại dữ liệu có quy ước đặt trục.

```mermaid
graph TD
    subgraph Vision["Thị giác máy tính"]
        V1["(B,C,H,W) · (32,3,224,224)"]
    end
    subgraph NLP["Xử lý ngôn ngữ"]
        N1["(B,T,D) · (16,128,768)"]
    end
    subgraph Attention["Attention"]
        A1["(B,H,T,D) · (16,12,128,64)"]
    end
    subgraph Weights["Trọng số"]
        W1["Linear: (out,in) · Conv2D: (out_c,in_c,kH,kW) · Embedding: (vocab,dim)"]
    end
```
PyTorch thường dùng NCHW, đưa kênh lên trước chiều cao và chiều rộng. TensorFlow thường dùng NHWC. Cần xác nhận quy ước khi chuyển dữ liệu.

### Cách bộ nhớ lưu tensor

Bộ nhớ là một dãy tuyến tính. Stride cho biết số phần tử cần bước qua để tiến một vị trí dọc theo trục.

```mermaid
graph TD
    subgraph "Theo hàng (thứ tự C)"
        R["a b c d e f · stride (3,1)"]
    end
    subgraph "Theo cột (thứ tự Fortran)"
        C["a d b e c f · stride (1,2)"]
    end
```
Chuyển vị thường đổi stride mà không di chuyển dữ liệu. Hàng theo cách nhìn mới có thể không còn liền nhau trong bộ nhớ.

### Quy tắc broadcasting

So shape từ phải sang trái. Hai chiều tương thích khi bằng nhau hoặc một chiều bằng 1. Chiều còn thiếu ở bên trái được coi là 1.

```
Tensor A:     (8, 1, 6, 1)
Tensor B:        (7, 1, 5)
Padded B:     (1, 7, 1, 5)
Result:       (8, 7, 6, 5)
```

### Ký hiệu einsum

Mỗi chữ cái đặt tên cho một trục. Chỉ số có ở đầu vào mà không ghi ở đầu ra sẽ được lấy tổng. Các chỉ số ghi ở đầu ra được giữ theo thứ tự đó.

```mermaid
graph TD
    subgraph "Nhân ma trận: ik,kj → ij"
        A["A(I,K)"] --> |"Cộng qua trục k"| C["C(I,J)"]
        B["B(K,J)"] --> |"Cộng qua trục k"| C
    end
```

Ví dụ `i,i->` là tích vô hướng, `i,j->ij` là tích ngoài, `ii->` là tổng đường chéo, `ij->ji` là chuyển vị. `bij,bjk->bik` nhân theo batch và `bhtd,bhsd->bhts` tính điểm attention.
![Broadcasting áp dụng lại giá trị dọc theo chiều có kích thước 1.](assets/tensor-broadcast.png)

*Broadcasting áp dụng lại giá trị dọc theo chiều có kích thước 1.*

## Thực hành

Các bước trỏ tới mã Python trong `code/tensors.py`. Bản TypeScript là `code/tensors.ts`.

### Bước 1. Vùng lưu trữ và stride

Lưu một dãy phẳng kèm metadata về shape. Stride biến chỉ số nhiều chiều thành vị trí trong dãy.
```python
class Tensor:
    def __init__(self, data, shape=None):
        if isinstance(data, (list, tuple)):
            self._data, self._shape = self._flatten_nested(data)
        elif isinstance(data, np.ndarray):
            self._data = data.flatten().tolist()
            self._shape = tuple(data.shape)
        else:
            self._data = [data]
            self._shape = ()

        if shape is not None:
            total = reduce(lambda a, b: a * b, shape, 1)
            if total != len(self._data):
                raise ValueError(
                    f"Cannot reshape {len(self._data)} elements into shape {shape}"
                )
            self._shape = tuple(shape)

        self._strides = self._compute_strides(self._shape)

    @staticmethod
    def _compute_strides(shape):
        if len(shape) == 0:
            return ()
        strides = [1] * len(shape)
        for i in range(len(shape) - 2, -1, -1):
            strides[i] = strides[i + 1] * shape[i + 1]
        return tuple(strides)
```

Shape `(3, 4)` theo thứ tự hàng có stride `(4, 1)`: xuống một hàng tăng 4 ô, sang một cột tăng 1 ô.

### Bước 2. Reshape, squeeze và unsqueeze

Reshape đổi shape trong khi giữ tổng số phần tử và thứ tự logic. Có thể ghi một chiều `-1` để thư viện suy ra.

```python
t = Tensor(list(range(12)), shape=(2, 6))
r = t.reshape((3, 4))
r = t.reshape((-1, 3))
```

Squeeze bỏ trục dài 1, unsqueeze chèn trục dài 1. Ví dụ bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)* `(D,)` được xem như `(1,1,D)` khi cộng vào `(B,T,D)`; có thể chèn các chiều ấy tường minh khi cần.
```python
t = Tensor(list(range(6)), shape=(1, 3, 1, 2))
s = t.squeeze()
v = Tensor([1, 2, 3])
u = v.unsqueeze(0)
```

### Bước 3. Chuyển vị và hoán đổi trục

Transpose đổi chỗ hai trục, permute sắp lại toàn bộ trục. Đây là cách chuyển quy ước NCHW ↔ NHWC.

```python
mat = Tensor(list(range(6)), shape=(2, 3))
tr = mat.transpose(0, 1)

t4d = Tensor(list(range(24)), shape=(1, 2, 3, 4))
perm = t4d.permute((0, 2, 3, 1))
```

Tensor sau permute có thể không liền kề. Trong PyTorch, nếu stride không phù hợp với `view`, dùng `reshape` hoặc gọi `.contiguous()`.

### Bước 4. Phép toán theo phần tử và phép thu gọn

Cộng, trừ và nhân từng phần tử áp dụng riêng tại mỗi vị trí. Sum, mean và max gộp một hoặc nhiều trục.

```python
a = Tensor([[1, 2], [3, 4]])
b = Tensor([[10, 20], [30, 40]])
c = a + b
d = a * 2
s = a.sum(axis=0)
```

Với CNN, trung bình trục cao/rộng của `(B,C,H,W)` trả `(B,C)`. Trong NLP, trung bình trục chuỗi của `(B,T,D)` trả `(B,D)`.

### Bước 5. Broadcasting với NumPy

`demo_broadcasting_numpy()` trong `tensors.py` có các mẫu thường dùng.

```python
activations = np.random.randn(4, 3)
bias = np.array([0.1, 0.2, 0.3])
result = activations + bias

images = np.random.randn(2, 3, 4, 4)
scale = np.array([0.5, 1.0, 1.5]).reshape(1, 3, 1, 1)
result = images * scale

a = np.array([1, 2, 3]).reshape(-1, 1)
b = np.array([10, 20, 30, 40]).reshape(1, -1)
outer = a * b
```
Tính khoảng cách từng cặp bằng cách đổi `(M,2)` thành `(M,1,2)` và `(N,2)` thành `(1,N,2)`, trừ, bình phương, cộng trục cuối rồi lấy căn. Kết quả shape `(M,N)`.

### Bước 6. Phép toán einsum

`demo_einsum()` và `demo_einsum_gallery()` trình bày các mẫu.

```python
a = np.array([1.0, 2.0, 3.0])
b = np.array([4.0, 5.0, 6.0])
dot = np.einsum("i,i->", a, b)

A = np.array([[1, 2], [3, 4], [5, 6]], dtype=float)
B = np.array([[7, 8, 9], [10, 11, 12]], dtype=float)
matmul = np.einsum("ik,kj->ij", A, B)

batch_A = np.random.randn(4, 3, 5)
batch_B = np.random.randn(4, 5, 2)
batch_mm = np.einsum("bij,bjk->bik", batch_A, batch_B)
```
Chi phí của phép co đơn giản theo tích kích thước chỉ số. Với biểu thức `bij,bjk->bik`, ví dụ $B=32,I=128,J=64,K=128$ cho 33.554.432 lượt nhân-cộng.

### Bước 7. Attention bằng einsum

`demo_attention_einsum()` triển khai attention nhiều đầu từ đầu đến cuối.

```python
B, H, T, D = 2, 4, 8, 16
E = H * D

X = np.random.randn(B, T, E)
W_q = np.random.randn(E, E) * 0.02

Q = np.einsum("bte,ek->btk", X, W_q)
Q = Q.reshape(B, T, H, D).transpose(0, 2, 1, 3)

scores = np.einsum("bhtd,bhsd->bhts", Q, K) / np.sqrt(D)
weights = softmax(scores, axis=-1)
attn_output = np.einsum("bhts,bhsd->bhtd", weights, V)

concat = attn_output.transpose(0, 2, 1, 3).reshape(B, T, E)
output = np.einsum("bte,ek->btk", concat, W_o)
```

Luồng shape đi qua chiếu Q/K/V, chia đầu bằng reshape và transpose, tính điểm, lấy tổng có trọng số, ghép các đầu và chiếu đầu ra.

## Áp dụng

### Đối chiếu bản tự viết với NumPy

| Phép toán | Lớp Tensor tự viết | NumPy |
|---|---|---|
| Tạo | `Tensor([[1,2],[3,4]])` | `np.array([[1,2],[3,4]])` |
| Đổi shape | `t.reshape((3,4))` | `a.reshape(3,4)` |
| Chuyển vị | `t.transpose(0,1)` | `a.T` hoặc `a.transpose(0,1)` |
| Bỏ chiều đơn | `t.squeeze(0)` | `np.squeeze(a, 0)` |
| Tính tổng | `t.sum(axis=0)` | `a.sum(axis=0)` |
| Einsum | Chưa có | `np.einsum("ij,jk->ik", a, b)` |

### Đối chiếu bản tự viết với PyTorch

```python
import torch

t = torch.tensor([[1, 2, 3], [4, 5, 6]], dtype=torch.float32)
t.shape
t.stride()
t.is_contiguous()

t.reshape(3, 2)
t.unsqueeze(0)
t.transpose(0, 1)
t.transpose(0, 1).contiguous()

torch.einsum("ik,kj->ij", A, B)
```

PyTorch thêm autograd, GPU và các phép toán tối ưu. Theo dõi shape theo cùng cách như trong bản tự viết.

### Mỗi tầng mạng là các phép toán tensor

| Phép toán | Dạng tensor | Einsum hoặc cách ghép |
|---|---|---|
| Tầng tuyến tính | `Y = X @ W.T + b` | `bd,od->bo` rồi cộng bias |
| Chiếu Q/K/V | `Q = X @ W_q` | `btd,dh->bth` |
| Điểm attention | `Q @ K.T / sqrt(d)` | `bhtd,bhsd->bhts` rồi chia hệ số |
| Đầu ra attention | `softmax(scores) @ V` | `bhts,bhsd->bhtd` |
| Batch norm | `(X - mu) / sigma * gamma` | Từng phần tử và broadcasting |
| Softmax | `exp(x) / sum(exp(x))` | Tính hàm mũ rồi thu gọn mẫu số theo trục |

## Đầu ra của bài

Bài cung cấp hai prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* có thể dùng lại.

1. `outputs/prompt-tensor-shapes.md` có bảng quy tắc shape cho matmul, broadcasting, concatenate, Linear, Conv2d, BatchNorm và softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)*.
2. `outputs/prompt-tensor-debugger.md` hướng dẫn phân tích thông báo lỗi kèm shape từng tensor.

## Bài tập

1. Đổi shape `(2,3,4)` → `(6,4)` → `(24,)` → `(2,3,4)`. In dãy phẳng để kiểm tra thứ tự phần tử.
2. Viết `broadcast_to(shape)` và dùng trong `_elementwise_op`. Thử `(3,1)` kết hợp `(1,4)` cho `(3,4)`.
3. Tự viết `einsum(subscripts, *tensors)` cho tích vô hướng, tích ngoài, nhân ma trận và chuyển vị. Đối chiếu `np.einsum`.
4. Tạo hàm in shape từng bước attention nhiều đầu từ batch size, độ dài chuỗi, embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* và số đầu. So với `demo_attention_einsum()`.

### Gợi ý

**Bài 1.** Dùng `list(range(24))`; sau mỗi lần đổi shape, `flatten().to_list()` phải giữ nguyên thứ tự 0 đến 23.

**Bài 2.** Kiểm tra quy tắc chiều bằng nhau hoặc bằng 1. Với phép cộng, ô `[i][j]` phải là `a[i][0]+b[0][j]`. So kết quả đầy đủ với NumPy.
**Bài 3.** Tách biểu thức tại `->`. Lấy tổng theo chữ cái có ở đầu vào nhưng không có ở đầu ra. Thử bốn dạng trên mảng ngẫu nhiên nhỏ và dùng `np.allclose`.
**Bài 4.** Kiểm tra embedding chia hết cho số đầu. Shape điểm phải là `(batch_size, num_heads, seq_len, seq_len)`. So các bước còn lại với demo.

## Thuật ngữ
| Thuật ngữ | Cách hiểu | Ý nghĩa |
|---|---|---|
| Tensor | Mảng nhiều chiều | Có kiểu, shape, stride và phép toán xác định. |
| Rank tensor | Số trục | Ma trận là tensor hai trục dù hạng ma trận có giá trị khác. |
| Shape | Kích thước từng trục | `(2,3)` nghĩa là hai hàng và ba cột trong ví dụ ma trận. |
| Stride | Bước trong bộ nhớ | Số ô tăng khi đi thêm một vị trí dọc một trục. |
| Broadcasting | Ghép kích thước | So chiều từ phải sang trái, trùng nhau hoặc một chiều bằng 1. |
| Contiguous | Liền kề | Dữ liệu nằm liên tiếp theo bố cục truy cập đang xét. |
| Einsum | Ký hiệu bằng chỉ số | Diễn tả phép co, tích ngoài, trace hay chuyển vị. |
| View | Cách nhìn cùng vùng nhớ | Đổi metadata shape/stride nếu cấu trúc bộ nhớ cho phép. |
| Contraction | Phép co chỉ số | Nhân theo chỉ số chung rồi lấy tổng theo các trục cần loại. |
| NCHW và NHWC | Thứ tự các trục ảnh | NCHW đặt kênh trước không gian, NHWC đặt kênh sau. |

## Đọc thêm
* [NumPy Broadcasting](https://numpy.org/doc/stable/user/basics.broadcasting.html).
* [PyTorch Tensor Views](https://pytorch.org/docs/stable/tensor_view.html).
* [einops](https://github.com/arogozhnikov/einops) giúp viết lại shape dễ đọc.
* [The Illustrated Transformer](https://jalammar.github.io/illustrated-transformer/) minh họa tensor trong attention.
* [NumPy einsum](https://numpy.org/doc/stable/reference/generated/numpy.einsum.html).

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/singular-value-decomposition) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/numerical-stability)
