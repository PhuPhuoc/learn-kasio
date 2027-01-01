---
schema: 1
id: vision-transformers
legacyId: phase-07-transformers-deep-dive/09-vision-transformers
title: Vision Transformer (ViT)
order: 9
numLabel: "09"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 07, bài 05 (Transformer đầy đủ), Phase 04, bài 03 (CNN) và bài 14 (ViT)
summary: Chia ảnh thành lưới các patch rồi đọc theo thứ tự sẽ cho một chuỗi
  token. Một transformer encoder có thể học trên biểu diễn này như trên chuỗi
  văn bản.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/09-vision-transformers/docs/en.md
---

## Vấn đề

Trước năm 2020, CNN là backbone chính của nhiều hệ nhận dạng ImageNet, COCO và phát hiện vật thể. Dosovitskiy và cộng sự chỉ ra có thể chia ảnh thành patch cố định, chiếu tuyến tính từng patch thành embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* và đưa cả chuỗi vào transformer encoder. Khi có tập tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* đủ lớn, như ImageNet-21k hoặc hơn, Vision Transformer có thể ngang hoặc vượt các mốc dựa trên ResNet.

Cách xây này là ví dụ về dùng chung kiến trúc cho nhiều modality. ViT biểu diễn ảnh theo patch, Whisper xử lý chuỗi đặc trưng âm thanh, còn các mô hình robot hoặc video tạo chuỗi từ hành động và hình ảnh. Các biến thể DeiT, Swin, DINOv2, ViT-22B và SAM mở rộng cách dùng transformer trong thị giác. CNN vẫn là lựa chọn đáng đo khi độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* hoặc công suất trên thiết bị biên là ràng buộc chính.

## Khái niệm

```mermaid
flowchart TD
    X["Ảnh H × W × C"] --> P["Chia patch P × P"]
    P --> F["Trải phẳng và chiếu tuyến tính"]
    F --> T["Thêm CLS và tín hiệu vị trí"]
    T --> E["Transformer encoder"]
    E --> C["Đọc CLS để phân loại"]
    E --> D["Đọc token patch cho dự đoán dày"]
```

### Bước 1 — Chia patch

Một ảnh `H × W × C` thành dãy `N × (P·P·C)` nếu lưới chia hết. Cấu hình minh họa:

| Ảnh | Patch | Lưới | Chuỗi đầu vào |
| --- | --- | --- | --- |
| $224\times224\times3 $ | $ 16\times16\times3 $ | $ 14\times14$ | 196 vector, mỗi vector 768 giá trị |

Patch nhỏ giữ chi tiết không gian tốt hơn, tạo nhiều token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* hơn và làm attention đặc đắt hơn theo bình phương số token. Patch lớn giảm chi phí và làm biểu diễn đầu vào thô hơn.

### Bước 2 — Chiếu tuyến tính

Dùng chung một phép chiếu từ vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* patch sang $d_{\rm model}$. Tương đương tích chập với kernel và stride đều bằng $ P$: `nn.Conv2d(C, d_model, kernel_size=P, stride=P)`.

### Bước 3 — Thêm CLS và vị trí

- Thêm token `[CLS]` học được ở đầu. Trạng thái cuối của nó là một cách gộp biểu diễn ảnh.
- ViT gốc cộng embedding vị trí có học. Một số bản sau dùng sinusoidal 2D.
- RoPE cũng có biến thể 2D để đưa quan hệ hàng và cột vào phép chú ý.

### Bước 4 — Transformer encoder

Xếp $L$ khối pre-norm với LayerNorm, self-attention, residual, LayerNorm, MLP và residual. Kiểu khối tương tự encoder văn bản. Patch embedding và thông tin vị trí cung cấp đầu vào theo ảnh.

### Bước 5 — Đầu ra

Với phân loại, lấy trạng thái CLS → lớp tuyến tính → softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* khi cần xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)*. Với trích đặc trưng dày như một số cách dùng DINOv2 hoặc SAM, lấy embedding theo patch để giữ thông tin không gian.

### Các biến thể

| Mô hình | Mốc thời gian | Điểm thay đổi |
| --- | --- | --- |
| ViT | 2020 | Patch cố định và global attention. |
| DeiT | 2021 | Chưng cất và công thức học hiệu quả với ImageNet-1k. |
| Swin | 2021 | Phân cấp với cửa sổ trượt, hạn chế số cặp attention. |
| DINOv2 | 2023 | Tiền huấn luyện tự giám sát nhằm lấy đặc trưng thị giác tổng quát. |
| ViT-22B | 2023 | Mở quy mô lên khoảng 22 tỉ tham số. |
| SigLIP | 2023 | Huấn luyện ảnh–văn bản bằng loss sigmoid. |
| SAM 3 | 2025 | Backbone thị giác với decoder tạo mặt nạ theo prompt. |

### Vì sao ViT cần thời gian để phổ biến?

ViT có ít thiên kiến cục bộ và chia sẻ theo không gian sẵn có hơn CNN. Trong cấu hình gốc, cần nhiều dữ liệu hoặc tiền huấn luyện mạnh để khắc phục khoảng cách ở cùng ngân sách. Bài gốc dùng quy mô hàng trăm triệu ảnh như ví dụ tiền huấn luyện lớn, rồi nêu DeiT và DINOv2 là hai cách cải thiện hiệu quả dữ liệu.

![Flatten theo hàng giữ thứ tự 0→15. Thêm CLS đưa chuỗi từ 16 lên 17 token.](assets/n5-patch-stream.png)

*Flatten theo hàng giữ thứ tự 0→15. Thêm CLS đưa chuỗi từ 16 lên 17 token.*

## Thực hành

`code/main.py` dùng thư viện chuẩn để chia và chiếu patch rồi kiểm kích thước. Huấn luyện ViT thực tế có thể làm trong PyTorch và tăng theo quy mô dữ liệu.

### Bước 1. Tạo ảnh giả

Tạo ảnh RGB 24×24 dưới dạng danh sách hàng, mỗi pixel là tuple `(R,G,B)`. Patch 6×6 cho 16 patch có $6\cdot6\cdot3=108$ phần tử mỗi patch trước phép chiếu.

### Bước 2. Chia patch

```python
def patchify(image, P):
    H = len(image)
    W = len(image[0])
    patches = []
    for i in range(0, H, P):
        for j in range(0, W, P):
            patch = []
            for di in range(P):
                for dj in range(P):
                    patch.extend(image[i + di][j + dj])
            patches.append(patch)
    return patches
```

Hàm duyệt theo thứ tự hàng trước, cột sau. Dùng cùng thứ tự khi cấp chỉ số vị trí và khi ghép trở lại lưới ảnh.

### Bước 3. Tạo embedding

Nhân mỗi patch với ma trận ngẫu nhiên `(patch_flat_size,d_model)`. Sau khi thêm CLS, kiểm kích thước `(N_patches+1,d_model)`.

### Bước 4. Đếm tham số ViT thực tế

ViT-Base có 12 tầng, 12 đầu, $d=768$ và patch 16. Mốc tham số khoảng 86 triệu, so với ResNet-50 khoảng 25 triệu. ViT-Large khoảng 307 triệu và ViT-Huge khoảng 632 triệu.

## Áp dụng

```python
from transformers import ViTImageProcessor, ViTModel
import torch
from PIL import Image

processor = ViTImageProcessor.from_pretrained("google/vit-base-patch16-224-in21k")
model = ViTModel.from_pretrained("google/vit-base-patch16-224-in21k")

img = Image.open("cat.jpg")
inputs = processor(img, return_tensors="pt")
out = model(**inputs).last_hidden_state   # (1, 197, 768): [CLS] + 196 patches
cls_emb = out[:, 0]                       # image representation
```

DINOv2 là một baseline mạnh cho đặc trưng ảnh. Có thể giữ backbone cố định rồi học head nhỏ cho phân loại, truy hồi hoặc dự đoán dày. So với CLIP tùy tác vụ, vì CLIP được học trực tiếp theo cặp ảnh–chữ. Patch 16×16 là mốc kiểu ViT-B/16. Dự đoán dày có thể dùng patch nhỏ hơn, ví dụ 8×8 hoặc 14×14 trong một số cấu hình.

## Đầu ra của bài

Lưu ở `outputs/skill-vit-configurator.md` để chọn biến thể và kích cỡ patch dựa trên dữ liệu, ảnh và tài nguyên.

```markdown
---
name: vit-configurator
description: Chọn biến thể ViT, kích cỡ patch và checkpoint tiền huấn luyện cho tác vụ thị giác.
version: 1.0.0
phase: 7
lesson: 9
tags: [transformers, vit, vision]
---

Với phân loại, phân đoạn, phát hiện hay truy hồi, độ phân giải, ảnh có và không nhãn, và thiết bị triển khai, hãy trả về:
1. Backbone. DINOv2 ViT-L/14 cho đặc trưng ảnh, SAM 3 cho phân đoạn, SigLIP cho ảnh–chữ hoặc ConvNeXt khi hạn chế độ trễ. Nêu lý do.
2. Patch. Ví dụ 16 ở ảnh 224, 14 cho DINOv2 hoặc 8 khi cần dự đoán dày. Tính `(H/P)*(W/P)+1` nếu ảnh chia hết và có CLS, cùng chi phí attention bậc hai.
3. Checkpoint. Ghi tên chính xác. Dưới 10.000 nhãn thử đông cứng DINOv2 và linear probe; trên 100.000 có thể tinh chỉnh các khối cuối. Nêu trải nghiệm hoặc lý do chọn.
4. Huấn luyện. AdamW, LR, RandAug, MixUp, Random Erasing, label smoothing khoảng 0,1 và EMA nếu phù hợp.
5. Rủi ro. Thiếu dữ liệu khi tinh chỉnh rộng, đổi độ phân giải 224 tới 1.024 mà chưa nội suy vị trí, kiểm tác động của register token.
Với tập dưới một triệu ảnh, đo baseline CNN và checkpoint ViT trước khi học từ đầu. Khi trên 4.096 token, tính phần bộ nhớ giảm nhờ FlashAttention và xét kiến trúc phân cấp kiểu Swin. Nếu thay độ phân giải, kiểm phép nội suy hoặc cấu hình vị trí.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/09-vision-transformers/outputs/skill-vit-configurator.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py`, kiểm số patch $(H/P)(W/P)$ và chiều patch phẳng $ P^2C$ trong trường hợp chia hết.
2. **Vừa.** Tạo sinusoidal 2D bằng cách nối mã theo hàng và theo cột. Đưa vào ViT nhỏ bằng PyTorch và so accuracy CIFAR-10 với embedding vị trí có học.
3. **Khó.** Huấn luyện ViT ba tầng trên 1.000 ảnh MNIST với patch 4×4. Đo accuracy kiểm thử. Thử tiền huấn luyện tự giám sát đơn giản theo ý tưởng dự đoán embedding của patch bị che, rồi so. Đây là bài thực hành lấy cảm hứng từ các mục tiêu patch-level, không triển khai đầy đủ DINOv2.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Patch | Mảnh ảnh | Vùng $P\times P\times C$ trải phẳng trước khi chiếu. |
| Patchify | Cắt rồi trải phẳng | Chia ảnh thành mảnh không gối nhau trong cấu hình chuẩn. |
| CLS | Token đại diện ảnh | Token có thể học để gộp biểu diễn cho phân loại. |
| Inductive bias | Thiên kiến quy nạp | Giả định kiến trúc, chẳng hạn ưu tiên vùng lân cận trong ảnh. |
| DINOv2 | ViT tự giám sát | Học từ ảnh không nhãn, dùng biến đổi ảnh và mạng teacher cập nhật động lượng. |
| SigLIP | Mô hình ảnh–văn bản | Mã hóa ảnh và chữ bằng loss sigmoid theo cặp. |
| Swin | ViT cửa sổ | Attention cục bộ với cửa sổ dịch xen kẽ. |
| Register token | Token phụ | Token có thể học để chứa thông tin toàn cục và giảm dị thường trên bản đồ patch. |

## Đọc thêm

- [Dosovitskiy et al. (2020). An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale](https://arxiv.org/abs/2010.11929) · Bài báo ViT gốc.  
- [Touvron et al. (2021). Training data-efficient image transformers & distillation through attention](https://arxiv.org/abs/2012.12877) · DeiT và chưng cất để học hiệu quả dữ liệu.  
- [Liu et al. (2021). Swin Transformer: Hierarchical Vision Transformer using Shifted Windows](https://arxiv.org/abs/2103.14030) · Swin và cửa sổ dịch.  
- [Oquab et al. (2023). DINOv2: Learning Robust Visual Features without Supervision](https://arxiv.org/abs/2304.07193) · DINOv2 và đặc trưng tự giám sát.  
- [Darcet et al. (2023). Vision Transformers Need Registers](https://arxiv.org/abs/2309.16588) · Register token trong Vision Transformer.

---

[← Bài trước](/topics/ai-engineering/sections/transformers-deep-dive/lessons/t5-bart-encoder-decoder) · [Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive) · [Bài sau →](/topics/ai-engineering/sections/transformers-deep-dive/lessons/audio-transformers-whisper)
