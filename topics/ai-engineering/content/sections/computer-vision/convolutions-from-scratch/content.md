---
schema: 1
id: convolutions-from-scratch
legacyId: phase-04-computer-vision/02-convolutions-from-scratch
title: Tự viết tích chập
order: 2
numLabel: "02"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 03 và Phase 04, bài 01
summary: Tích chập trượt một lớp kết nối nhỏ qua ảnh và dùng chung trọng số ở
  mọi vị trí.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/02-convolutions-from-scratch/docs/en.md
---

## Mục tiêu học tập

- Tự viết tích chập 2D chỉ bằng NumPy, gồm bản vòng lặp lồng và bản `im2col` có phép nhân vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* hóa.
- Tính kích thước đầu ra theo đầu vào, kernel, padding và stride, giải thích công thức `(H - K + 2P) / S + 1` có lấy phần nguyên dưới.
- Tự thiết kế kernel phát hiện cạnh, làm mờ, làm nét và Sobel. Giải thích đáp ứng của từng kernel.
- Chồng các lớp tích chập thành bộ trích xuất đặc trưng và liên hệ độ sâu với trường tiếp nhận.

## Vấn đề

Với ảnh RGB 224 × 224, một nơ-ron kết nối đầy đủ cần 150.528 trọng số. Một tầng có 1.000 nơ-ron đã cần khoảng 150 triệu tham số. Tầng này còn phải tự học rằng con chó ở góc trên trái và ở góc dưới phải là cùng một mẫu. Dịch con mèo ba pixel không nên buộc mạng học lại khái niệm con mèo.

Mô hình ảnh cần **tính tương biến theo dịch chuyển**: đầu vào dịch, đáp ứng dịch tương ứng. Nó cũng cần **chia sẻ tham số** để dùng cùng bộ phát hiện tại mọi vị trí. Tích chập cho hai tính chất này, với giới hạn ở biên và khi stride lớn hơn 1. Phép này có từ trước học sâu, với ứng dụng như làm mờ Gaussian, phát hiện cạnh, xử lý ảnh và lọc âm thanh. CNN thống trị ImageNet từ 2012 đến 2020 vì giả định một mẫu có thể xuất hiện ở nhiều vị trí và các pixel lân cận có liên hệ với nhau.

## Khái niệm

### Một kernel trượt qua ảnh

Kernel hay filter là ma trận *(chú thích: bảng số xếp theo hàng và cột)* trọng số nhỏ. Ở mỗi cửa sổ, nhân các phần tử tương ứng và cộng lại để lấy một giá trị đầu ra.

```mermaid
flowchart TD
    I["Ảnh đầu vào 5 × 5"] --> P["Lấy từng cửa sổ 3 × 3"]
    K["Kernel 3 × 3 dùng chung"] --> M["Tính tích vô hướng"]
    P --> M
    M --> O["Bản đồ đầu ra 3 × 3"]
```

Ví dụ kernel 3 × 3 trên ảnh 5 × 5, stride 1, không đệm.

$$
X=\begin{bmatrix}1&2&0&1&2\\0&1&3&1&0\\2&1&0&2&1\\1&0&2&1&3\\2&1&1&0&1\end{bmatrix},
\quad
W=\begin{bmatrix}1&0&-1\\2&0&-2\\1&0&-1\end{bmatrix}.
$$

Bốn vị trí đầu minh họa công thức. Các phần còn lại làm tương tự.

| Ô đầu ra | Cửa sổ dùng trong `sum(W * cửa_sổ)` |
| --- | --- |
| `Y[0,0]` | `X[0:3, 0:3]` |
| `Y[0,1]` | `X[0:3, 1:4]` |
| `Y[0,2]` | `X[0:3, 2:5]` |
| `Y[1,0]` | `X[1:4, 0:3]` |

Ba ý chính là cửa sổ trượt, vùng tính cục bộ và trọng số dùng chung.

### Công thức kích thước đầu ra

Với chiều cao `H`, cỡ kernel `K`, padding `P` mỗi phía và stride `S`:

$$
H_{\text{out}} = \left\lfloor \frac{H - K + 2P}{S} \right\rfloor + 1
$$

| Trường hợp | H | K | P | S | H đầu ra |
| --- | --- | --- | --- | --- | --- |
| Valid, không đệm | 32 | 3 | 0 | 1 | 30 |
| Same, giữ kích thước | 32 | 3 | 1 | 1 | 32 |
| Giảm cỡ hệ số 2 | 32 | 3 | 1 | 2 | 16 |
| Pool 2 × 2 | 32 | 2 | 0 | 2 | 16 |
| Trường tiếp nhận lớn | 32 | 7 | 3 | 2 | 16 |

Với $S=1 $ và $ K$ lẻ, đệm `same` dùng $P=(K-1)/2$. Cỡ 3 × 3 phổ biến vì là kernel lẻ nhỏ nhất có tâm và nhìn được láng giềng.

### Đệm biên

Không đệm, mỗi conv 3 × 3 làm bản đồ co hai ô mỗi chiều. Sau 20 lớp, ảnh 224 × 224 còn 184 × 184, biên ít được khai thác và khó nối residual đòi hỏi cùng kích thước.

Với $P=1$, thêm một vòng số 0 quanh ma trận 5 × 5 ở trên. Ma trận mới là 7 × 7, đủ cửa sổ 3 × 3 khi đặt tâm kernel ở pixel gốc (0,0).

Các chế độ thường gặp gồm `zero`, `reflect` phản chiếu để tránh biên cứng trong sinh ảnh, `replicate` lặp mép và `circular` nối vòng dùng cho bài toán tuần hoàn.

### Bước trượt

`stride=1` là mặc định. Stride 2 giảm xấp xỉ một nửa mỗi chiều không gian, nên ResNet, ConvNeXt và MobileNet có thể giảm mẫu bằng conv thay cho pooling ở một số vị trí.

| Stride trên ảnh 5 × 5 với kernel 3 × 3 | Góc trên trái của cửa sổ | Đầu ra |
| --- | --- | --- |
| 1 | Các cặp hàng và cột lấy từ 0, 1, 2 | 3 × 3 |
| 2 | (0,0), (0,2), (2,0), (2,2) | 2 × 2 |

### Nhiều kênh đầu vào

Conv 3 × 3 trên ảnh RGB có một ma trận 3 × 3 cho mỗi kênh. Tại từng vị trí, tính tổng qua cả ba lát và cộng bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)*.

| Tensor | Kích thước tổng quát | Ví dụ |
| --- | --- | --- |
| Đầu vào | `(C_in,H,W)` | 3 × 5 × 5 |
| Một kernel | `(C_in,K,K)` | 3 × 3 × 3 |
| Đầu ra của một kernel | `(1,H',W')` | 1 × 3 × 3 |
| Toàn bộ trọng số | `(C_out,C_in,K,K)` | 64 × 3 × 3 × 3 |
| Đầu ra cả lớp | `(C_out,H',W')` | 64 × 3 × 3 |

Số tham số gồm $C_{\mathrm{out}}C_{\mathrm{in}}K^2+C_{\mathrm{out}}$ với bias. Ví dụ 64 kênh ra từ 3 kênh vào và kernel 3 × 3 chỉ cần 1.792 tham số.

### Mẹo im2col

Vòng lặp dễ đọc nhưng chậm. Dàn phẳng mỗi cửa sổ đầu vào thành một cột, mỗi kernel thành một hàng, rồi dùng một phép nhân ma trận lớn.

```mermaid
flowchart TD
    X["Đầu vào (C_in, H, W)"] --> C["im2col (C_in × K², H_out × W_out)"]
    W["Trọng số (C_out, C_in, K, K)"] --> F["Dàn phẳng (C_out, C_in × K²)"]
    C --> M["Nhân ma trận"]
    F --> M
    M --> Y["Định hình lại thành (C_out, H_out, W_out)"]
```

Kernel thực tế còn tối ưu cache hoặc dùng chiến lược conv trực tiếp, Winograd và FFT với kernel lớn. im2col cho thấy phần tính toán chung.

### Trường tiếp nhận

Một conv 3 × 3 thấy chín pixel. Chồng hai lớp stride 1 được 5 × 5, chồng ba được 7 × 7.

Với $L $ conv cỡ $ K \times K $ và stride 1, độ rộng trường tiếp nhận là $ 1+L(K-1)$. Với stride khác 1, khoảng cách giữa vị trí đầu ra quy về ảnh gốc nhân dồn theo stride của các tầng trước.

VGG, ResNet và ConvNeXt khai thác cửa sổ nhỏ. Hai conv 3 × 3 nhìn vùng 5 × 5 như một conv 5 × 5, với ít tham số hơn nếu số kênh bằng nhau và có thêm một phép phi tuyến ở giữa.

![Các số đầu ra được tính trực tiếp từ ma trận và kernel của bài.](assets/convolution-kernel.png)

*Các số đầu ra được tính trực tiếp từ ma trận và kernel của bài.*

## Thực hành

### Bước 1. Đệm mảng

Viết hàm đệm 0 quanh hai trục H và W.

```python
import numpy as np

def pad2d(x, p):
    if p == 0:
        return x
    h, w = x.shape[-2:]
    out = np.zeros(x.shape[:-2] + (h + 2 * p, w + 2 * p), dtype=x.dtype)
    out[..., p:p + h, p:p + w] = x
    return out

x = np.arange(9).reshape(3, 3)
print(x)
print()
print(pad2d(x, 1))
```

`x.shape[:-2]` giữ nguyên các trục đứng trước, nên hàm hỗ trợ `(H,W)`, `(C,H,W)` và `(N,C,H,W)`.

### Bước 2. Tích chập 2D bằng vòng lặp

Bản tham chiếu chậm nhưng rõ, tương ứng về nguyên lý với `torch.nn.functional.conv2d`.

```python
def conv2d_naive(x, w, b=None, stride=1, padding=0):
    c_in, h, w_in = x.shape
    c_out, c_in_w, kh, kw = w.shape
    assert c_in == c_in_w

    x_pad = pad2d(x, padding)
    h_out = (h + 2 * padding - kh) // stride + 1
    w_out = (w_in + 2 * padding - kw) // stride + 1

    out = np.zeros((c_out, h_out, w_out), dtype=np.float32)
    for oc in range(c_out):
        for i in range(h_out):
            for j in range(w_out):
                hs = i * stride
                ws = j * stride
                patch = x_pad[:, hs:hs + kh, ws:ws + kw]
                out[oc, i, j] = np.sum(patch * w[oc])
        if b is not None:
            out[oc] += b[oc]
    return out
```

Lặp trên kênh ra, hàng, cột và lấy tổng ngầm qua các trục `C_in, kh, kw`. Dùng đầu ra làm chuẩn cho các bản nhanh.

### Bước 3. Kiểm tra bằng kernel tự thiết kế

Áp dụng Sobel phát hiện cạnh dọc lên ảnh bước sáng tổng hợp.

```python
def synthetic_step_image():
    img = np.zeros((1, 16, 16), dtype=np.float32)
    img[:, :, 8:] = 1.0
    return img

sobel_x = np.array([
    [[-1, 0, 1],
     [-2, 0, 2],
     [-1, 0, 1]]
], dtype=np.float32)[None]

x = synthetic_step_image()
y = conv2d_naive(x, sobel_x, padding=1)
print(y[0].round(1))
```

Kỳ vọng đáp ứng dương lớn sát chỗ sáng tăng từ trái sang phải. Kernel có thể đáp ứng trên hai cột sát mép bước và ở viền do đệm 0. Dùng số in ra để kiểm tra phép tính.

### Bước 4. Viết im2col

Đổi mỗi cửa sổ thành một cột. Với `C_in=3, K=3`, mỗi cột có 27 số.

```python
def im2col(x, kh, kw, stride=1, padding=0):
    c_in, h, w = x.shape
    x_pad = pad2d(x, padding)
    h_out = (h + 2 * padding - kh) // stride + 1
    w_out = (w + 2 * padding - kw) // stride + 1

    cols = np.zeros((c_in * kh * kw, h_out * w_out), dtype=x.dtype)
    col = 0
    for i in range(h_out):
        for j in range(w_out):
            hs = i * stride
            ws = j * stride
            patch = x_pad[:, hs:hs + kh, ws:ws + kw]
            cols[:, col] = patch.reshape(-1)
            col += 1
    return cols, h_out, w_out
```

Bước gom cửa sổ còn vòng lặp Python, còn phần tính nặng sẽ chạy bằng phép nhân ma trận vector hóa.

### Bước 5. Tích chập nhanh bằng im2col và nhân ma trận

Dùng một phép nhân thay cho các vòng tính từng output.

```python
def conv2d_im2col(x, w, b=None, stride=1, padding=0):
    c_out, c_in, kh, kw = w.shape
    cols, h_out, w_out = im2col(x, kh, kw, stride, padding)
    w_flat = w.reshape(c_out, -1)
    out = w_flat @ cols
    if b is not None:
        out += b[:, None]
    return out.reshape(c_out, h_out, w_out)
```

Chạy cả hai cách trên cùng dữ liệu để kiểm tra.

```python
rng = np.random.default_rng(0)
x = rng.normal(0, 1, (3, 16, 16)).astype(np.float32)
w = rng.normal(0, 1, (8, 3, 3, 3)).astype(np.float32)
b = rng.normal(0, 1, (8,)).astype(np.float32)

y_naive = conv2d_naive(x, w, b, padding=1)
y_im2col = conv2d_im2col(x, w, b, padding=1)

print(f"max abs diff: {np.max(np.abs(y_naive - y_im2col)):.2e}")
```

`max abs diff` khoảng `1e-5` do thứ tự cộng số dấu phẩy động khác nhau.

### Bước 6. Bộ kernel tự thiết kế

Năm bộ lọc cho thấy một tầng conv có thể biểu diễn gì trước khi huấn luyện.

```python
KERNELS = {
    "identity": np.array([[0, 0, 0], [0, 1, 0], [0, 0, 0]], dtype=np.float32),
    "blur_3x3": np.ones((3, 3), dtype=np.float32) / 9.0,
    "sharpen": np.array([[0, -1, 0], [-1, 5, -1], [0, -1, 0]], dtype=np.float32),
    "sobel_x": np.array([[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]], dtype=np.float32),
    "sobel_y": np.array([[-1, -2, -1], [0, 0, 0], [1, 2, 1]], dtype=np.float32),
}

def apply_kernel(img2d, kernel):
    x = img2d[None].astype(np.float32)
    w = kernel[None, None]
    return conv2d_im2col(x, w, padding=1)[0]
```

Blur làm mềm, sharpen làm sắc cạnh, Sobel-x làm nổi cạnh dọc và Sobel-y làm nổi cạnh ngang. Tầng đầu của AlexNet và VGG học các mẫu tương tự vì phát hiện cạnh và đốm có ích cho nhiều tác vụ.

## Áp dụng

`nn.Conv2d` cung cấp phép tính tương tự với autograd, kernel CUDA và tối ưu cuDNN, theo cùng quy ước chiều tensor.

```python
import torch
import torch.nn as nn

conv = nn.Conv2d(in_channels=3, out_channels=64, kernel_size=3, stride=1, padding=1)
print(conv)
print(f"weight shape: {tuple(conv.weight.shape)}   # (C_out, C_in, K, K)")
print(f"bias shape:   {tuple(conv.bias.shape)}")
print(f"param count:  {sum(p.numel() for p in conv.parameters())}")

x = torch.randn(8, 3, 224, 224)
y = conv(x)
print(f"\ninput  shape: {tuple(x.shape)}")
print(f"output shape: {tuple(y.shape)}")
```

Đổi `padding=1` sang `0` cho đầu ra 222 × 222. Nếu giữ padding 1 và đổi `stride=1` thành `2` thì được 112 × 112.

## Đầu ra của bài

- `outputs/prompt-cnn-architect.md` · Thiết kế chồng Conv2d với K/S/P dựa trên kích thước, ngân sách tham số và trường tiếp nhận.
- `outputs/skill-conv-shape-calculator.md` · Tính kích thước đầu ra, trường tiếp nhận và số tham số qua từng khối.

## Bài tập

1. **Dễ.** Với ảnh mức xám 128 × 128 và chuỗi `[Conv3x3(s=1,p=1), Conv3x3(s=2,p=1), Conv3x3(s=1,p=1), Conv3x3(s=2,p=1)]`, tính tay kích thước và trường tiếp nhận mỗi lớp. Xác minh bằng `nn.Sequential` của PyTorch.
2. **Vừa.** Thêm `groups` vào `conv2d_naive` và `conv2d_im2col`. Chỉ ra `groups=C_in=C_out` tạo depthwise conv và số trọng số là `C * K * K` thay cho `C * C * K * K`, chưa tính bias.
3. **Khó.** Tự viết backward của `conv2d_im2col`. Từ gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* đầu ra, tính gradient của `x` và `w`, rồi so với `torch.autograd.grad` trên cùng dữ liệu. Gradient của im2col dùng col2im, cộng dồn tại các cửa sổ chồng lấn.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Tích chập | Tích vô hướng dùng chung trọng số tại mọi vị trí, trong code thường là tương quan chéo |
| Kernel / filter | Tensor trọng số `(C_in,K,K)` tạo một giá trị trên mỗi cửa sổ |
| Stride | Bước giữa hai lần đặt kernel, stride 2 giảm gần nửa mỗi chiều |
| Padding | Giá trị thêm quanh ảnh để xử lý biên, `same` giữ cỡ với stride 1 |
| Trường tiếp nhận | Vùng đầu vào gốc ảnh hưởng một kích hoạt, tăng theo độ sâu và stride |
| im2col | Xếp cửa sổ thành cột để dùng một phép nhân ma trận |
| Depthwise conv | Conv `groups == C_in`, mỗi kênh ra lấy một kênh vào tương ứng |
| Tương biến dịch chuyển | Dịch đầu vào làm đáp ứng dịch tương ứng trong các điều kiện phù hợp |

## Đọc thêm

[A guide to convolution arithmetic for deep learning (Dumoulin & Visin, 2016)](https://arxiv.org/abs/1603.07285) · Hình minh họa padding, stride và dilation.  
[CS231n: Convolutional Neural Networks for Visual Recognition](https://cs231n.github.io/convolutional-networks/) · Bài giảng CNN, gồm giải thích im2col.  
[The Annotated ConvNet (fast.ai)](https://nbviewer.org/github/fastai/fastbook/blob/master/13_convolutions.ipynb) · Notebook từ tích chập thủ công đến bộ nhận dạng chữ số.  
[Receptive Field Arithmetic for CNNs (Dang Ha The Hien)](https://distill.pub/2019/computing-receptive-fields/) · Giải thích tương tác về tính trường tiếp nhận.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/image-fundamentals) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/cnns-lenet-to-resnet)
