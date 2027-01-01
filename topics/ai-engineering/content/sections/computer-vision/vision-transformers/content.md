---
schema: 1
id: vision-transformers
legacyId: phase-04-computer-vision/14-vision-transformers
title: Vision Transformer (ViT)
order: 14
numLabel: "14"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 07, bài 02 và Phase 04, bài 04
summary: Cắt ảnh thành các patch, coi mỗi patch như một token và xử lý bằng transformer.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/14-vision-transformers/docs/en.md
---

## Mục tiêu học tập

- Tự viết patch embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*, embedding vị trí học được, token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* lớp và encoder transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* để dựng ViT tối giản.
- Hiểu nhu cầu dữ liệu tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* của ViT gốc và cách DeiT, MAE thay đổi điều đó.
- So giả định kiến trúc của ViT, Swin và ConvNeXt.
- Tinh chỉnh ViT tiền huấn luyện qua timm, đo linear probe và tinh chỉnh trên tập nhỏ.

## Vấn đề

CNN dựa vào tính cục bộ và tương biến dịch chuyển. Dosovitskiy và cộng sự (2020) cho thấy transformer trên các patch dàn phẳng có thể theo kịp hoặc vượt CNN khi đủ dữ liệu. ViT gốc trên ImageNet-1k thua ResNet, nhưng tiền huấn luyện ImageNet-21k hoặc JFT-300M rồi tinh chỉnh thì thắng. DeiT, MAE và DINO cho thấy tăng cường mạnh, tự giám sát hay chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* cải thiện khả năng học với ít nhãn hơn. CNN như ConvNeXt vẫn cạnh tranh trên thiết bị biên. Kiến trúc transformer xuất hiện trong Mask2Former, SegFormer, DETR, CLIP, SigLIP, VideoMAE và V-JEPA.

## Khái niệm

### Pipeline

```mermaid
flowchart TD
    I["Ảnh (3, 224, 224)"] --> P["Conv 16 × 16, stride 16"]
    P --> F["196 token, mỗi token 768 chiều"]
    F --> C["Thêm CLS ở đầu"]
    C --> E["Cộng embedding vị trí"]
    E --> T["N khối encoder transformer"]
    T --> R["Lấy đầu ra CLS"]
    R --> H["Head MLP phân loại"]
```

Các biến thể điều chỉnh token, attention hoặc mục tiêu học, ví dụ DeiT, Swin và MAE.

### Nhúng patch

Một conv không đệm với kernel và stride bằng 16 vừa chia patch 16 × 16 vừa chiếu tuyến tính.

Ảnh `(3,224,224)` → conv từ 3 đến 768 kênh → bản đồ `(768,14,14)` → chuỗi `(196,768)`. Chiều nhúng của ViT-B, ViT-L và ViT-H lần lượt là 768, 1.024 và 1.280.

### Token lớp

Chèn vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* học được `[CLS]` trước 196 patch để có `(197,768)`. Sau các khối encoder, head đọc vector đầu ra CLS làm biểu diễn toàn ảnh.

### Embedding vị trí

Cộng tham số vị trí có cùng dạng `(197,768)` vào chuỗi token. Gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* học vị trí trong lưới 2D. Sinusoid 2D là một cách thay thế.

### Khối encoder transformer

Self-attention đa đầu, MLP, phần dư và LayerNorm đi trước mỗi nhánh.

```
x = x + MSA(LN(x))
x = x + MLP(LN(x))

MLP is two-layer with GELU: Linear(d -> 4d) -> GELU -> Linear(4d -> d)
```

ViT-B/16 xếp 12 khối, 12 đầu mỗi khối, tổng khoảng 86 triệu tham số.

### Vì sao pre-LN?

Post-LN có dạng `LN(x + sublayer(x))` và có thể khó tối ưu mô hình sâu nếu không warmup. Pre-LN dùng `x + sublayer(LN(x))`, tạo đường gradient thuận lợi hơn qua nhánh đồng nhất và phổ biến trong ViT.

### Đánh đổi cỡ patch

Với ảnh 224 × 224, patch 32 cho 49 token, patch 16 cho 196 và patch 8 cho 784. Patch nhỏ giữ chi tiết nhưng attention toàn cục tăng theo $O(n^2)$. SwinV2 dùng patch 4 × 4 rồi attention theo cửa sổ phân cấp.

### Công thức DeiT trên ImageNet-1k

DeiT (Touvron và cộng sự, 2020) nêu mốc 81,8% top-1 với cấu hình DeiT-B có chưng cất. Công thức gồm RandAugment, Mixup, CutMix, Random Erasing, bỏ ngẫu nhiên nhánh khối bằng stochastic depth, lấy lặp mỗi ảnh nhiều biến thể (bài nêu ba) và tùy chọn chưng cất từ CNN.

### Swin và ConvNeXt

Swin dùng attention trong cửa sổ cục bộ, dịch vị trí cửa sổ ở các khối xen kẽ để truyền thông tin. ConvNeXt là CNN dùng depthwise conv, LayerNorm, GELU và bottleneck đảo. Hiệu quả đến từ kết hợp công thức huấn luyện và kiến trúc. Swin-V2 và ConvNeXt-V2 đều có thể triển khai; chọn theo trọng số sẵn có và hệ suy luận, trong đó conv thường thuận tiện cho một số thiết bị biên.

### Tiền huấn luyện MAE

Che ngẫu nhiên 75% patch. Encoder chỉ xử lý 25% patch còn thấy, decoder nhỏ tái dựng patch bị che. Bỏ decoder sau tiền huấn luyện rồi tinh chỉnh encoder. MAE cho phép khai thác ImageNet-1k theo cách tự giám sát.

![Hình gốc đặt cạnh bài ViT để đối chiếu với LayerNorm, vốn chuẩn hóa theo đặc trưng của từng token.](assets/batchnorm-inference.png)

*Hình gốc đặt cạnh bài ViT để đối chiếu với LayerNorm, vốn chuẩn hóa theo đặc trưng của từng token.*

## Thực hành

### Bước 1. Patch embedding

```python
import torch
import torch.nn as nn

class PatchEmbedding(nn.Module):
    def __init__(self, in_channels=3, patch_size=16, dim=192, image_size=64):
        super().__init__()
        assert image_size % patch_size == 0
        self.proj = nn.Conv2d(in_channels, dim, kernel_size=patch_size, stride=patch_size)
        num_patches = (image_size // patch_size) ** 2
        self.num_patches = num_patches

    def forward(self, x):
        x = self.proj(x)
        return x.flatten(2).transpose(1, 2)
```

Một conv, một phép dàn phẳng và một phép đổi trục biến ảnh thành token.

### Bước 2. Khối transformer

```python
class Block(nn.Module):
    def __init__(self, dim, num_heads, mlp_ratio=4, dropout=0.0):
        super().__init__()
        self.ln1 = nn.LayerNorm(dim)
        self.attn = nn.MultiheadAttention(dim, num_heads, dropout=dropout, batch_first=True)
        self.ln2 = nn.LayerNorm(dim)
        self.mlp = nn.Sequential(
            nn.Linear(dim, dim * mlp_ratio),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(dim * mlp_ratio, dim),
            nn.Dropout(dropout),
        )

    def forward(self, x):
        a, _ = self.attn(self.ln1(x), self.ln1(x), self.ln1(x), need_weights=False)
        x = x + a
        x = x + self.mlp(self.ln2(x))
        return x
```

`nn.MultiheadAttention` chia đầu, tính tích vô hướng có hệ số chuẩn hóa và chiếu đầu ra. `batch_first=True` dùng dạng `(N,seq,dim)`.

### Bước 3. ViT

```python
class ViT(nn.Module):
    def __init__(self, image_size=64, patch_size=16, in_channels=3,
                 num_classes=10, dim=192, depth=6, num_heads=3, mlp_ratio=4):
        super().__init__()
        self.patch = PatchEmbedding(in_channels, patch_size, dim, image_size)
        num_patches = self.patch.num_patches
        self.cls_token = nn.Parameter(torch.zeros(1, 1, dim))
        self.pos_embed = nn.Parameter(torch.zeros(1, num_patches + 1, dim))
        self.blocks = nn.ModuleList([
            Block(dim, num_heads, mlp_ratio) for _ in range(depth)
        ])
        self.ln = nn.LayerNorm(dim)
        self.head = nn.Linear(dim, num_classes)
        nn.init.trunc_normal_(self.pos_embed, std=0.02)
        nn.init.trunc_normal_(self.cls_token, std=0.02)

    def forward(self, x):
        x = self.patch(x)
        cls = self.cls_token.expand(x.size(0), -1, -1)
        x = torch.cat([cls, x], dim=1)
        x = x + self.pos_embed
        for blk in self.blocks:
            x = blk(x)
        x = self.ln(x[:, 0])
        return self.head(x)

vit = ViT(image_size=64, patch_size=16, num_classes=10, dim=192, depth=6, num_heads=3)
x = torch.randn(2, 3, 64, 64)
print(f"output: {vit(x).shape}")
print(f"params: {sum(p.numel() for p in vit.parameters()):,}")
```

Bản nhỏ đủ chạy CPU. Cấu hình ViT-B dùng `dim=768, depth=12, num_heads=12`, khoảng 86 triệu tham số. Dùng phép đếm trong ví dụ để lấy số chính xác cho cấu hình nhỏ.

### Bước 4. Kiểm tra suy luận một ảnh

```python
logits = vit(torch.randn(1, 3, 64, 64))
print(f"logits: {logits}")
print(f"probs:  {logits.softmax(-1)}")
```

Lượt chạy phải trả logits đúng dạng. Xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* sau softmax cộng thành 1.

## Áp dụng

```python
import timm

model = timm.create_model("vit_base_patch16_224", pretrained=True, num_classes=10)
```

timm dùng một API cho ViT, DeiT, Swin, ConvNeXt, MaxViT, MViT, EfficientFormer và các biến thể. Trong bài đa phương thức có thể dùng CLIP, SigLIP, BLIP-2, LLaVA qua transformers. Các mô hình này thường dùng một encoder kiểu ViT.

## Đầu ra của bài

- `outputs/prompt-vit-vs-cnn-picker.md` · Chọn ViT, ConvNeXt hoặc Swin theo dữ liệu, tính toán và hệ chạy.
- `outputs/skill-vit-patch-and-pos-embed-inspector.md` · Kiểm tra kích thước patch embedding và embedding vị trí khi đổi cấu hình.

## Bài tập

1. **Dễ.** In kích thước qua forward của ViT nhỏ. Xác nhận `(N,3,64,64)` → `(N,16,192)` → `(N,17,192)` với CLS → `(N,192)` → `(N,num_classes)`.
2. **Vừa.** Tinh chỉnh ViT-S/16 tiền huấn luyện từ timm trên synthetic CIFAR bài 04, so ResNet-18 trên cùng dữ liệu. Báo thời gian học và accuracy cuối.
3. **Khó.** Tiền huấn luyện MAE cho ViT nhỏ. Che 75% patch, học encoder và decoder nhỏ tái dựng các patch che. Đo linear probe trước và sau tiền huấn luyện.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Patch embedding | Conv có kernel và stride bằng cỡ patch |
| Token CLS | Vector học được đặt đầu chuỗi, biểu diễn toàn ảnh ở đầu ra |
| Embedding vị trí | Tham số cộng vào token để biểu diễn vị trí |
| Pre-LN | Chuẩn hóa trước nhánh attention hoặc MLP |
| Attention đa đầu | Chia attention theo các không gian con rồi ghép |
| ViT-B/16 | Patch 16, dim 768, 12 tầng và 12 đầu, ảnh 224 |
| DeiT | ViT học hiệu quả với tăng cường và chưng cất |
| MAE | Tự giám sát bằng tái dựng patch bị che |

## Đọc thêm

[An Image is Worth 16x16 Words (Dosovitskiy et al., 2020)](https://arxiv.org/abs/2010.11929) · Bài báo ViT ban đầu.  
[DeiT: Data-efficient Image Transformers (Touvron et al., 2020)](https://arxiv.org/abs/2012.12877) · Huấn luyện ViT với ImageNet-1k.  
[Masked Autoencoders are Scalable Vision Learners (He et al., 2022)](https://arxiv.org/abs/2111.06377) · Tiền huấn luyện bằng autoencoder che patch.  
[timm documentation](https://huggingface.co/docs/timm) · API các họ backbone trong timm.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/3d-vision-nerf) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/real-time-edge)
