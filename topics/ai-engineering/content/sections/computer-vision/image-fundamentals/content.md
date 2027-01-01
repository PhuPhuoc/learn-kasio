---
schema: 1
id: image-fundamentals
legacyId: phase-04-computer-vision/01-image-fundamentals
title: Nền tảng ảnh — Pixel, kênh và không gian màu
order: 1
numLabel: "01"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 01, bài 12 (phép toán tensor) và Phase 03, bài 11 (nhập môn PyTorch)
summary: Ảnh là một tensor chứa các mẫu đo ánh sáng. Mọi mô hình thị giác đều
  bắt đầu từ đó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/01-image-fundamentals/docs/en.md
---

## Mục tiêu học tập

- Giải thích cách lấy mẫu cảnh liên tục thành pixel và vì sao lấy mẫu, lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* đặt giới hạn cho mọi mô hình phía sau.
- Đọc, cắt lát và kiểm tra ảnh dạng mảng NumPy. Đổi thành thạo giữa HWC và CHW.
- Chuyển đổi giữa RGB, mức xám, HSV và YCbCr, đồng thời giải thích mục đích của từng không gian màu.
- Chuẩn hóa miền giá trị, chuẩn hóa theo thống kê, đổi kích thước và đưa kênh lên đầu đúng như mô hình PyTorch tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* yêu cầu.

## Vấn đề

Bài báo, trọng số tiền huấn luyện và API thị giác đều giả định đầu vào có một cách mã hóa nhất định. Đưa ảnh `uint8` vào pipeline cần `float32` có thể làm dự đoán sai mà chương trình vẫn chạy. Đổi nhầm RGB thành BGR có thể làm mất nhiều điểm accuracy. Nếu tầng tích chập nhận HWC khi đang chờ CHW, nó có thể hiểu chiều cao là trục kênh. Bạn có thể mất cả tuần dò một lỗi nằm ngay ở bước đọc tệp.

Tích chập dễ hiểu khi biết kernel đang trượt trên dữ liệu nào. Camera, bộ giải mã JPEG, PIL, OpenCV, torchvision và kernel CUDA có thể dùng quy ước khác nhau về thứ tự trục, miền giá trị và thứ tự kênh. Bài này làm rõ pixel là gì, tại sao một pixel màu có ba số, chuẩn hóa theo ImageNet làm gì và cách chuyển giữa những bố cục dùng trong các bài sau.

## Khái niệm

### Toàn cảnh pipeline tiền xử lý

Mục tiêu của chuỗi dưới đây là đưa ảnh về cùng dạng với dữ liệu mà mô hình đã học. Một bước sai có thể làm đầu vào lệch khỏi phân phối huấn luyện.

```mermaid
flowchart TD
    A["Tệp JPEG hoặc PNG"] --> B["Giải mã thành uint8 HWC"]
    B --> C["Đổi không gian màu"]
    C --> D["Đổi cỡ theo cạnh ngắn"]
    D --> E["Cắt giữa theo cỡ mô hình"]
    E --> F["Ép float32, chia 255"]
    F --> G["Trừ mean, chia std"]
    G --> H["Đổi HWC sang CHW"]
    H --> I["Gom ảnh thành batch NCHW"]
    I --> J["Mô hình"]
    classDef focus fill:#fff0d6,stroke:#b45309
    class G,H focus
```

Hai lỗi âm thầm thường gặp nhất là bỏ qua chuẩn hóa theo thống kê và dùng sai thứ tự trục.

### Pixel là một phép lấy mẫu ánh sáng

Cảm biến đếm photon rơi vào lưới đầu dò. Mỗi đầu dò tích lũy ánh sáng trong một khoảng thời gian ngắn, xuất điện áp tỉ lệ với lượng photon rồi lượng tử hóa điện áp thành số nguyên.

```mermaid
flowchart TD
    A["Cảnh liên tục"] --> B["Lưới H × W đầu dò"]
    B --> C["Lượng tử hóa điện áp"]
    C --> D["Ảnh số H × W giá trị"]
```

Ví dụ, hàng đầu trong ảnh số có thể là `210, 198, 180, 155, 120`. Hai lựa chọn tại đây đặt giới hạn cho các bước sau.

- **Lấy mẫu không gian** quyết định mật độ đầu dò trên mỗi độ góc nhìn. Quá thưa gây răng cưa do aliasing, quá dày làm tăng dung lượng và chi phí tính toán.
- **Lượng tử hóa cường độ** quyết định số mức điện áp. 8 bit có 256 mức và phổ biến khi hiển thị. 10, 12 và 16 bit giúp chuyển sắc mịn hơn trong ảnh y khoa, HDR và pipeline cảm biến thô.

Một pixel ghi một phép đo tại vị trí trên lưới. Khi đổi kích thước hoặc xoay ảnh, ta lấy mẫu lại lưới đó.

### Vì sao có ba kênh?

Đo ánh sáng trên toàn phổ nhìn thấy tạo ảnh mức xám. Để có màu, cảm biến phủ lưới bằng các bộ lọc đỏ, lục, lam. Sau nội suy Bayer hoặc demosaicing, mỗi vị trí có bộ ba RGB ước lượng từ các đầu dò tương ứng ở gần đó.

Ví dụ `(R,G,B) = (210,140,30)` là màu cam hơi đỏ. Ảnh RGB có dạng `(H,W,3)`, gồm H hàng, mỗi hàng W pixel và mỗi pixel ba giá trị trong [0,255] với `uint8`.

Số kênh thay đổi theo dữ liệu. Camera độ sâu có thể thêm kênh Z, vệ tinh có thể có dải hồng ngoại và tử ngoại, X-quang hay CT thường có một kênh, còn ảnh siêu phổ có nhiều kênh. Trong HWC, kênh là trục cuối. Tầng tích chập học cách kết hợp các kênh.

### Hai quy ước bố cục HWC và CHW

Cùng một tensor có thể sắp trục theo hai cách.

| Bố cục | Cách nhóm giá trị | Nơi thường gặp |
| --- | --- | --- |
| HWC · cao, rộng, kênh | Mỗi pixel giữ bộ ba R,G,B cạnh nhau | PIL, OpenCV, matplotlib và các bộ giải mã ảnh |
| CHW · kênh, cao, rộng | Mỗi kênh có một mặt phẳng H × W | PyTorch, cuDNN và nhiều framework học sâu |

Tích chập trượt trên H và W. Trong CHW liên tục, mỗi mặt phẳng 2D thuận tiện cho vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* hóa. Dạng HWC phù hợp với dữ liệu ảnh quét từng hàng. Chuyển trục bằng hai lệnh sau.

```
img_chw = img_hwc.transpose(2, 0, 1)      # NumPy
img_chw = img_hwc.permute(2, 0, 1)        # PyTorch tensor
```

```mermaid
flowchart TD
    H["HWC · từng hàng chứa RGB xen kẽ"]
    C["CHW · ba mặt phẳng R, G, B"]
    H -->|"transpose(2, 0, 1)"| C
    C -->|"transpose(1, 2, 0)"| H
```

### Miền giá trị và kiểu dữ liệu

| Quy ước | Kiểu | Miền | Nơi gặp |
| --- | --- | --- | --- |
| Thô | `uint8` | [0,255] | Dữ liệu đọc bằng PIL hoặc OpenCV |
| Chuẩn hóa miền | `float32` | [0,1] | Sau `img.astype('float32') / 255` |
| Chuẩn hóa theo thống kê | `float32` | Thường quanh [−2,2] | Sau khi trừ trung bình và chia độ lệch chuẩn |

Thống kê ImageNet `mean=[0.485, 0.456, 0.406]` và `std=[0.229, 0.224, 0.225]` lần lượt là trung bình và độ lệch chuẩn theo kênh trên ảnh huấn luyện đã đổi về [0,1]. Đưa dữ liệu byte thô vào mô hình cần số thực đã chuẩn hóa là lỗi phổ biến.

### Không gian màu và mục đích sử dụng

RGB phù hợp với ảnh màu đầu vào. Các biểu diễn khác thuận tiện hơn cho một số phép xử lý.

| Không gian | Thành phần | Mục đích |
| --- | --- | --- |
| RGB | R đỏ, G lục, B lam | Biểu diễn theo đáp ứng ba dải màu |
| HSV | H sắc độ 0–360°, S bão hòa 0–1, V độ sáng 0–1 | Tách sắc màu khỏi độ sáng để đặt ngưỡng màu, làm bộ lọc và thanh chỉnh màu |
| YCbCr / YUV | Y độ sáng, Cb và Cr thông tin sai khác màu | JPEG và nhiều codec nén phần màu mạnh hơn vì mắt ít nhạy với chi tiết màu hơn chi tiết sáng |

Hầu hết CNN dùng RGB. HSV hay gặp trong thị giác cổ điển, phân vùng theo màu và cân bằng trắng. YCbCr xuất hiện trong JPEG, video và siêu phân giải chỉ xử lý kênh Y. Mức xám hữu ích cho OCR, tài liệu và các bài mà màu là yếu tố gây nhiễu. Đổi sang mức xám bằng tổng có trọng số vì mắt nhạy với lục hơn đỏ và lam.

$$
Y = 0.299 R + 0.587 G + 0.114 B \qquad \text{(hệ số cổ điển của ITU-R BT.601)}
$$

### Tỉ lệ khung hình, đổi cỡ và nội suy

Nhiều mô hình chờ kích thước cụ thể, như 224 × 224 cho bộ phân loại ImageNet, 384 × 384 hoặc 512 × 512 cho bộ phát hiện. Ba cách đổi ảnh về kích thước đích gồm:

- **Đổi cỡ theo cạnh ngắn rồi cắt giữa.** Công thức quen thuộc của ImageNet, giữ tỉ lệ nhưng bỏ một phần rìa.
- **Đổi cỡ rồi đệm.** Giữ tỉ lệ và nội dung toàn ảnh, thêm viền. Thường dùng cho phát hiện vật thể và OCR.
- **Kéo thẳng đến cỡ đích.** Rẻ, thay đổi hình học và vẫn phù hợp với không ít bài phân loại.

Khi lưới mới lệch khỏi lưới cũ, phương pháp nội suy quyết định giá trị ở các điểm trung gian.

| Nội suy | Đặc điểm và cách dùng |
| --- | --- |
| Láng giềng gần nhất | Nhanh nhất, cạnh có thể dạng khối. Dùng cho mặt nạ mang ID lớp |
| Song tuyến tính | Nhanh, mượt, mặc định thường dùng khi huấn luyện |
| Bicubic | Chậm hơn, thường sắc nét hơn khi phóng ảnh |
| Lanczos | Chậm nhất trong các lựa chọn ở đây, thường dùng cho ảnh hiển thị |

![Các chấm là tâm của cửa sổ tích chập; viền cam đánh dấu cửa sổ đầu tiên.](assets/conv-output-size.png)

*Các chấm là tâm của cửa sổ tích chập; viền cam đánh dấu cửa sổ đầu tiên.*

## Thực hành

### Bước 1. Tạo tensor ảnh và kiểm tra hình dạng

Dùng ảnh tổng hợp có thể tái lập để chạy offline chỉ với NumPy. Giải mã tệp là một bước riêng. Khi trình giải mã JPEG hoặc PNG đã trả mảng byte RGB, các phép tensor bên dưới chạy giống nhau.

```python
import numpy as np

def synthetic_rgb(h=128, w=192, seed=0):
    rng = np.random.default_rng(seed)
    yy, xx = np.meshgrid(np.linspace(0, 1, h), np.linspace(0, 1, w), indexing="ij")
    r = (np.sin(xx * 6) * 0.5 + 0.5) * 255
    g = yy * 255
    b = (1 - yy) * xx * 255
    rgb = np.stack([r, g, b], axis=-1) + rng.normal(0, 6, (h, w, 3))
    return np.clip(rgb, 0, 255).astype(np.uint8)

arr = synthetic_rgb()

print(f"type:   {type(arr).__name__}")
print(f"dtype:  {arr.dtype}")
print(f"shape:  {arr.shape}     # (H, W, C)")
print(f"min:    {arr.min()}")
print(f"max:    {arr.max()}")
print(f"pixel at (0, 0): {arr[0, 0]}")
```

Kỳ vọng `shape: (H, W, 3)`, `dtype: uint8`, miền [0,255], dù byte đến từ camera, bộ giải mã hay hàm sinh tổng hợp.

### Bước 2. Tách kênh, đổi thứ tự trục

Tách R, G và B rồi đổi từ HWC sang CHW cho PyTorch.

```python
R = arr[:, :, 0]
G = arr[:, :, 1]
B = arr[:, :, 2]
print(f"R shape: {R.shape}, mean: {R.mean():.1f}")
print(f"G shape: {G.shape}, mean: {G.mean():.1f}")
print(f"B shape: {B.shape}, mean: {B.mean():.1f}")

arr_chw = arr.transpose(2, 0, 1)
print(f"\nHWC shape: {arr.shape}")
print(f"CHW shape: {arr_chw.shape}")
```

Mỗi kênh là một mặt phẳng mức xám. CHW chỉ đổi thứ tự trục. Có thể dùng view mà khỏi sao chép nếu bố cục bộ nhớ cho phép.

### Bước 3. Chuyển sang mức xám và HSV

Tính tổng có trọng số cho mức xám rồi tự viết RGB sang HSV.

```python
def rgb_to_grayscale(rgb):
    weights = np.array([0.299, 0.587, 0.114], dtype=np.float32)
    return (rgb.astype(np.float32) @ weights).astype(np.uint8)

def rgb_to_hsv(rgb):
    rgb_f = rgb.astype(np.float32) / 255.0
    r, g, b = rgb_f[..., 0], rgb_f[..., 1], rgb_f[..., 2]
    cmax = np.max(rgb_f, axis=-1)
    cmin = np.min(rgb_f, axis=-1)
    delta = cmax - cmin

    h = np.zeros_like(cmax)
    mask = delta > 0
    argmax = np.argmax(rgb_f, axis=-1)
    rmax = mask & (argmax == 0)
    gmax = mask & (argmax == 1)
    bmax = mask & (argmax == 2)
    h[rmax] = ((g[rmax] - b[rmax]) / delta[rmax]) % 6
    h[gmax] = ((b[gmax] - r[gmax]) / delta[gmax]) + 2
    h[bmax] = ((r[bmax] - g[bmax]) / delta[bmax]) + 4
    h = h * 60.0

    s = np.divide(delta, cmax, out=np.zeros_like(delta), where=cmax > 0)
    v = cmax
    return np.stack([h, s, v], axis=-1)

gray = rgb_to_grayscale(arr)
hsv = rgb_to_hsv(arr)
print(f"gray shape: {gray.shape}, range: [{gray.min()}, {gray.max()}]")
print(f"hsv   shape: {hsv.shape}")
print(f"hue range: [{hsv[..., 0].min():.1f}, {hsv[..., 0].max():.1f}] degrees")
print(f"sat range: [{hsv[..., 1].min():.2f}, {hsv[..., 1].max():.2f}]")
print(f"val range: [{hsv[..., 2].min():.2f}, {hsv[..., 2].max():.2f}]")
```

Hue tính bằng độ, saturation và value nằm trong [0,1]. Đây là cách biểu diễn HSV của đoạn code. OpenCV với `HSV_FULL` mã hóa hue trên miền khác nếu đầu vào là `uint8`, nên kiểm tra dtype trước khi so trực tiếp.

### Bước 4. Chuẩn hóa rồi đảo phép biến đổi

Đưa byte thô về tensor phù hợp với mô hình tiền huấn luyện ImageNet rồi khôi phục.

```python
mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
std = np.array([0.229, 0.224, 0.225], dtype=np.float32)

def preprocess_imagenet(rgb_uint8):
    x = rgb_uint8.astype(np.float32) / 255.0
    x = (x - mean) / std
    x = x.transpose(2, 0, 1)
    return x

def deprocess_imagenet(chw_float32):
    x = chw_float32.transpose(1, 2, 0)
    x = x * std + mean
    x = np.clip(x * 255.0, 0, 255).astype(np.uint8)
    return x

x = preprocess_imagenet(arr)
print(f"preprocessed shape: {x.shape}     # (C, H, W)")
print(f"preprocessed dtype: {x.dtype}")
print(f"preprocessed mean per channel:  {x.mean(axis=(1, 2)).round(3)}")
print(f"preprocessed std  per channel:  {x.std(axis=(1, 2)).round(3)}")

roundtrip = deprocess_imagenet(x)
max_diff = np.abs(roundtrip.astype(int) - arr.astype(int)).max()
print(f"roundtrip max pixel diff: {max_diff}    # should be 0 or 1")
```

Nếu phân phối ảnh khớp thống kê dùng để chuẩn hóa, trung bình gần 0 và độ lệch chuẩn gần 1. Chuẩn hóa thuận dùng phép tính tương tự `torchvision.transforms.Normalize`.

### Bước 5. Tự viết phép đổi kích thước

Láng giềng gần nhất làm tròn tọa độ về một pixel nguồn. Song tuyến tính trộn bốn điểm xung quanh theo khoảng cách. Hai cách dưới đây căn hai điểm cuối của lưới để giữ cố định pixel nguồn đầu và cuối.

```python
def resize_coordinates(source_length, target_length):
    if target_length == 1:
        return np.zeros(1, dtype=np.float32)
    return np.linspace(0, source_length - 1, target_length, dtype=np.float32)

def nearest_resize(image, target_height, target_width):
    y = np.rint(resize_coordinates(image.shape[0], target_height)).astype(int)
    x = np.rint(resize_coordinates(image.shape[1], target_width)).astype(int)
    return image[y[:, None], x[None, :]]

def bilinear_resize(image, target_height, target_width):
    y = resize_coordinates(image.shape[0], target_height)
    x = resize_coordinates(image.shape[1], target_width)
    y0 = np.floor(y).astype(int)
    x0 = np.floor(x).astype(int)
    y1 = np.minimum(y0 + 1, image.shape[0] - 1)
    x1 = np.minimum(x0 + 1, image.shape[1] - 1)
    wy = (y - y0)[:, None, None]
    wx = (x - x0)[None, :, None]

    source = image.astype(np.float32)
    top = source[y0[:, None], x0[None, :]] * (1 - wx)
    top += source[y0[:, None], x1[None, :]] * wx
    bottom = source[y1[:, None], x0[None, :]] * (1 - wx)
    bottom += source[y1[:, None], x1[None, :]] * wx
    result = top * (1 - wy) + bottom * wy
    return np.clip(np.rint(result), 0, 255).astype(image.dtype)

target_height = arr.shape[0] * 3
target_width = arr.shape[1] * 3
nearest = nearest_resize(arr, target_height, target_width)
bilinear = bilinear_resize(arr, target_height, target_width)

def local_roughness(x):
    gy = np.diff(x.astype(float), axis=0)
    gx = np.diff(x.astype(float), axis=1)
    return float(np.abs(gy).mean() + np.abs(gx).mean())

for name, out in [("nearest", nearest), ("bilinear", bilinear)]:
    print(f"{name:>8}  shape={out.shape}  roughness={local_roughness(out):6.2f}")
```

Láng giềng gần nhất cho độ nhám cao vì giữ mép sắc. Song tuyến tính trộn hai vị trí theo mỗi trục nên mượt hơn. Script đi kèm mở rộng phép nội suy tách trục sang bốn láng giềng mỗi trục bằng kernel Catmull–Rom, rồi in cả ba kết quả mà không cần thư viện ảnh.

## Áp dụng

PyTorch làm các phép tương tự trên tensor có batch *(chú thích: nhóm mẫu xử lý cùng lúc)* và thiết bị tính. Đoạn dưới đổi cỡ theo cạnh ngắn, cắt giữa, chuẩn hóa theo kênh và tạo tensor NCHW.

```python
import torch
import torch.nn.functional as F

image_hwc = torch.from_numpy(synthetic_rgb(256, 320))
batch = image_hwc.permute(2, 0, 1).unsqueeze(0).float() / 255.0

height, width = batch.shape[-2:]
scale = 256 / min(height, width)
resized_height = round(height * scale)
resized_width = round(width * scale)
batch = F.interpolate(
    batch,
    size=(resized_height, resized_width),
    mode="bilinear",
    align_corners=False,
    antialias=True,
)

top = (resized_height - 224) // 2
left = (resized_width - 224) // 2
batch = batch[:, :, top:top + 224, left:left + 224]

mean = torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1)
std = torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1)
batch = (batch - mean) / std

print(f"tensor dtype: {batch.dtype}")
print(f"batched shape: {tuple(batch.shape)}")
print(f"per-channel mean: {batch.mean(dim=(0, 2, 3)).tolist()}")
print(f"per-channel std:  {batch.std(dim=(0, 2, 3)).tolist()}")
```

Thứ tự trong ví dụ là đổi byte thành số thực và HWC thành NCHW, đổi cạnh ngắn thành 256, cắt giữa 224 × 224 rồi trừ mean và chia std ImageNet. Đổi thứ tự có thể làm đầu vào của mô hình khác đi.

## Đầu ra của bài

- `outputs/prompt-vision-preprocessing-audit.md` · Đọc thẻ mô hình hoặc dữ liệu để tạo danh sách quy ước tiền xử lý cần tuân thủ.
- `outputs/skill-image-tensor-inspector.md` · Kiểm tra dtype, bố cục, miền giá trị và trạng thái thô hay đã chuẩn hóa của tensor ảnh.

## Bài tập

1. **Dễ.** Tạo mảng RGB `uint8` 2 × 2 chứa bốn màu khác nhau. Đổi HWC sang CHW và ngược lại, in cả hai hình dạng rồi chứng minh phép khứ hồi giữ mọi giá trị.
2. **Vừa.** Viết `standardize(img, mean, std)` và hàm nghịch đảo sao cho `roundtrip_max_diff <= 1` trên mọi ảnh `uint8`. Cùng lời gọi phải hỗ trợ một ảnh HWC và batch NCHW.
3. **Khó.** Đưa tensor ba kênh đã chuẩn hóa ImageNet qua conv 1 × 1 để trộn RGB thành một kênh mức xám. Khởi tạo trọng số `[0.299, 0.587, 0.114]`, đóng băng và kiểm tra đầu ra khớp `rgb_to_grayscale` trong sai số dấu phẩy động. Khi đối chiếu, đưa hai cách về cùng miền và cùng cách chuẩn hóa. Phép đổi không gian màu cổ điển nào khác viết được bằng conv 1 × 1?

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Pixel | Một mẫu đo ánh sáng trên lưới, gồm ba số với RGB hoặc một số với mức xám |
| Kênh | Mặt phẳng giá trị trong tensor ảnh, nằm cuối HWC và đầu CHW |
| HWC / CHW | Hai thứ tự trục, thường gặp khi chuyển từ bộ đọc ảnh sang PyTorch |
| Normalize | Chia 255 để đưa byte về [0,1] |
| Standardize | Trừ trung bình, chia độ lệch chuẩn theo kênh cho khớp quy ước mô hình |
| Chuyển mức xám | Tổng có trọng số 0.299/0.587/0.114 tương ứng cảm nhận độ sáng |
| Nội suy | Quy tắc gán giá trị khi hai lưới lệch nhau |
| Tỉ lệ khung hình | Rộng chia cao, được giữ khi đệm và có thể đổi khi kéo giãn |

## Đọc thêm

[Charles Poynton — A Guided Tour of Color Space](https://web.archive.org/web/20251220000525/https://poynton.ca/PDFs/Guided_tour.pdf) · Giải thích kỹ các không gian màu và trường hợp dùng.  
[PyTorch Vision Transforms Docs](https://pytorch.org/vision/stable/transforms.html) · Các phép tiền xử lý dùng với torchvision.  
[How JPEG Works (Colt McAnlis)](https://www.youtube.com/watch?v=F1kYBnY6mwg) · Minh họa lấy mẫu màu thưa, DCT và vai trò của YCbCr trong JPEG.  
[ImageNet Preprocessing Conventions (torchvision models)](https://pytorch.org/vision/stable/models.html) · Quy ước đầu vào cụ thể của từng bộ trọng số torchvision.

---

[Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/convolutions-from-scratch)
