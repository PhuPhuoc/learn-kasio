---
schema: 1
id: open-vocab-clip
legacyId: phase-04-computer-vision/18-open-vocab-clip
title: Thị giác từ vựng mở — CLIP
order: 18
numLabel: "18"
durationMin: 45
type: Thực hành và sử dụng
language: Python
prereq: Phase 04, bài 14 và 17
summary: Huấn luyện encoder ảnh và encoder chữ để cặp ảnh–chú thích phù hợp nằm
  gần nhau trong một không gian chung.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/18-open-vocab-clip/docs/en.md
---

## Mục tiêu học tập

- Giải thích hai nhánh encoder và mục tiêu đối chiếu của CLIP.
- Phân loại zero-shot bằng CLIP hoặc SigLIP tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)*.
- Tự ghép prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* lớp, tính cosine và chọn argmax.
- Phân biệt CLIP, SigLIP, OpenCLIP và họ mô hình thị giác–ngôn ngữ như LLaVA.

## Vấn đề

Bộ phân loại 1.000 lớp ImageNet thường chỉ xuất các nhãn đã học. CLIP (Radford và cộng sự, 2021) học từ khoảng 400 triệu cặp ảnh–chú thích trên web. Khi suy luận, ta có thể mô tả lớp mới bằng lời rồi so với ảnh mà không đổi head bằng huấn luyện riêng. Không gian chung ảnh–chữ được dùng trong truy hồi, phát hiện theo văn bản, phân đoạn, mô hình thị giác–ngôn ngữ và sinh ảnh.

## Khái niệm

### Hai nhánh

```mermaid
flowchart TD
    I["Ảnh"] --> V["Encoder ảnh và phép chiếu"]
    T["Chú thích"] --> E["Encoder chữ và phép chiếu"]
    V --> S["Chuẩn hóa L2 rồi tính cosine"]
    E --> S
```

Hai phép chiếu cho cùng số chiều. CLIP ViT-B/32 thường là 512. Chiều phụ thuộc checkpoint. Ví dụ OpenAI CLIP ViT-L/14 có encoder ảnh rộng 1.024 và chiều chiếu chung 768.

### Mục tiêu đối chiếu

Với $N $ ảnh và $ N $ chú thích ghép cặp, ma trận *(chú thích: bảng số xếp theo hàng và cột)* $ N \times N$ có cặp dương trên đường chéo. Tăng độ tương tự đường chéo và hạ độ tương tự cặp lệch. Học theo hai chiều giúp truy từ ảnh sang chữ và chữ sang ảnh.

```
sim_matrix = image_embeddings @ text_embeddings.T / tau

loss_i2t = cross_entropy(sim_matrix,       targets=arange(N))
loss_t2i = cross_entropy(sim_matrix.T,     targets=arange(N))
loss = (loss_i2t + loss_t2i) / 2
```

Nhiệt độ $\tau$ thường là tham số vô hướng, khởi tạo quanh 0,07.

### Loss sigmoid của SigLIP

SigLIP (Zhai và cộng sự, 2023) dùng logistic riêng cho từng cặp.

$$
\begin{aligned}
\text{loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*} &= \mathop{\mathrm{mean}}\limits_{\text{cặp}} \log\left(1 + \exp(-y_{ij} \cdot \text{sim}_{ij})\right) \\
y_{ij} &= \begin{cases} +1 & \text{nếu khớp} \\ -1 & \text{nếu khác} \end{cases}
\end{aligned}
$$

Không cần chuẩn hóa softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* theo tất cả cặp trong batch *(chú thích: nhóm mẫu xử lý cùng lúc)*. Cách này hữu ích với batch nhỏ hơn và có thể so chất lượng với CLIP khi cùng quy mô dữ liệu.

### Phân loại zero-shot

1. Viết prompt cho mỗi lớp, chẳng hạn `a photo of a {class}`.
2. Mã hóa các prompt thành `T` dạng `(C,d)`.
3. Mã hóa ảnh kiểm thử thành `I` dạng `(1,d)`.
4. Tính điểm `I @ T.T` dạng `(1,C)`.
5. Dùng argmax làm lớp dự đoán.

Tập 80 mẫu câu của OpenAI cho ImageNet có các dạng ảnh mờ, hình phác thảo và ảnh thông thường. Trung bình embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* đã chuẩn hóa của nhiều mẫu câu có thể tăng khoảng 1–3 điểm top-1 trong thí nghiệm phù hợp.

### Ứng dụng

Phân loại dùng thẳng embedding chữ làm đại diện lớp. Truy hồi mã hóa ảnh một lần rồi mã hóa truy vấn khi cần. Grounding DINO và OWL-ViT ghép điều kiện văn bản với detector. CLIPSeg dùng chỉ dẫn văn bản cho mask. LLaVA, Qwen-VL và InternVL kết nối encoder ảnh với LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* theo các thiết kế khác nhau. Một số pipeline diffusion dùng embedding chữ họ CLIP. Nhiều thao tác ảnh–chữ khi đó quy về so độ gần trong không gian chung.

![Cosine của các vector ví dụ đã chuẩn hóa cho điểm cao ở bốn cặp ghép đúng.](assets/clip-contrastive.png)

*Cosine của các vector ví dụ đã chuẩn hóa cho điểm cao ở bốn cặp ghép đúng.*

## Thực hành

### Bước 1. Mô hình hai nhánh nhỏ

CLIP dùng encoder ảnh và transformer chữ. Bản CPU dùng hai MLP trên đặc trưng đã trích xuất.

```python
import torch
import torch.nn as nn
import torch.nn.functional as F


class TwoTower(nn.Module):
    def __init__(self, img_in=128, txt_in=64, emb=64):
        super().__init__()
        self.image_proj = nn.Sequential(nn.Linear(img_in, 128), nn.ReLU(), nn.Linear(128, emb))
        self.text_proj = nn.Sequential(nn.Linear(txt_in, 128), nn.ReLU(), nn.Linear(128, emb))
        self.logit_scale = nn.Parameter(torch.ones([]) * 2.6592)  # ln(1/0.07)

    def forward(self, img_feats, txt_feats):
        i = F.normalize(self.image_proj(img_feats), dim=-1)
        t = F.normalize(self.text_proj(txt_feats), dim=-1)
        return i, t, self.logit_scale.exp()
```

Hai phép chiếu có đầu ra cùng chiều, với tham số nhiệt độ học được.

### Bước 2. Loss đối chiếu

```python
def clip_loss(image_emb, text_emb, logit_scale):
    N = image_emb.size(0)
    sim = logit_scale * image_emb @ text_emb.T
    targets = torch.arange(N, device=sim.device)
    l_i = F.cross_entropy(sim, targets)
    l_t = F.cross_entropy(sim.T, targets)
    return (l_i + l_t) / 2
```

Loss đối xứng. `logit_scale` cao làm softmax sắc hơn và có thể gây bất ổn.

### Bước 3. Bộ phân loại zero-shot

```python
@torch.no_grad()
def zero_shot_classify(model, image_feats, class_text_feats, class_names):
    """
    image_feats:      (N, img_in)
    class_text_feats: (C, txt_in)   one averaged embedding per class
    """
    i = F.normalize(model.image_proj(image_feats), dim=-1)
    t = F.normalize(model.text_proj(class_text_feats), dim=-1)
    sim = i @ t.T
    pred = sim.argmax(dim=-1)
    return [class_names[p] for p in pred.tolist()]
```

Các bước tương ứng với cách dùng checkpoint CLIP thật.

### Bước 4. Kiểm tra nhanh

```python
torch.manual_seed(0)
model = TwoTower()

img = torch.randn(8, 128)
txt = torch.randn(8, 64)
i, t, scale = model(img, txt)
loss = clip_loss(i, t, scale)
print(f"batch size: {i.size(0)}   loss: {loss.item():.3f}")
```

Khi khởi tạo ngẫu nhiên và chưa có cấu trúc, mốc đoán đều là `log(8) ≈ 2.08`. Thang logits và seed có thể làm kết quả lệch khỏi mốc.

## Áp dụng

```python
import open_clip
import torch
from PIL import Image

model, _, preprocess = open_clip.create_model_and_transforms("ViT-B-32", pretrained="laion2b_s34b_b79k")
tokenizer = open_clip.get_tokenizer("ViT-B-32")

image = preprocess(Image.open("dog.jpg")).unsqueeze(0)
text = tokenizer(["a photo of a dog", "a photo of a cat", "a photo of a car"])

with torch.no_grad():
    image_features = model.encode_image(image)
    text_features = model.encode_text(text)
    image_features = image_features / image_features.norm(dim=-1, keepdim=True)
    text_features = text_features / text_features.norm(dim=-1, keepdim=True)
    probs = (100.0 * image_features @ text_features.T).softmax(dim=-1)

print(probs)
```

OpenCLIP cung cấp tái triển khai cộng đồng và nhiều checkpoint. Hugging Face có cả CLIP và SigLIP, ví dụ `google/siglip-base-patch16-224`.

## Đầu ra của bài

- `outputs/prompt-zero-shot-class-picker.md` · Tạo mẫu câu theo danh sách lớp và miền.
- `outputs/skill-image-text-retriever.md` · Dựng chỉ mục theo ảnh, hỗ trợ truy vấn chữ hoặc ảnh.

## Bài tập

1. **Dễ.** Dùng OpenCLIP ViT-B/32 tiền huấn luyện và bộ 80 mẫu câu để phân loại CIFAR-10 zero-shot. Báo top-1, so với mốc 85–90% của bài và ghi rõ checkpoint.
2. **Vừa.** So một mẫu câu `a photo of a {}` với trung bình 80 mẫu trên cùng CIFAR-10. Định lượng chênh lệch và giải thích tác dụng.
3. **Khó.** Mã hóa 1.000 ảnh với CLIP, lập chỉ mục FAISS rồi truy bằng mô tả tự nhiên. Báo recall@5 với 20 truy vấn giữ lại do bạn tự viết.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Dual encoder | Encoder ảnh và chữ riêng, dùng chung chiều nhúng |
| Zero-shot | Thêm lớp bằng mô tả khi suy luận |
| Nhiệt độ | Hệ số điều chỉnh thang của ma trận similarity |
| Prompt template | Mẫu câu chứa tên lớp |
| CLIP | Học biểu diễn ảnh–chữ bằng đối chiếu hai chiều |
| SigLIP | Dùng logistic riêng cho từng cặp |
| OpenCLIP | Tái triển khai cộng đồng, có checkpoint từ LAION |
| VLM | Mô hình kết hợp thông tin thị giác và ngôn ngữ |

## Đọc thêm

[CLIP: Learning Transferable Visual Models from Natural Language Supervision (Radford et al., 2021)](https://arxiv.org/abs/2103.00020)  
[SigLIP: Sigmoid Loss for Language-Image Pre-Training (Zhai et al., 2023)](https://arxiv.org/abs/2303.15343)  
[OpenCLIP](https://github.com/mlfoundations/open_clip) · Mã nguồn triển khai cộng đồng.  
[Oquab et al. (2023). DINOv2: Learning Robust Visual Features without Supervision](https://arxiv.org/abs/2304.07193) · Đánh giá đặc trưng DINOv2 bên cạnh CLIP và MAE.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/self-supervised-vision) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/ocr-document-understanding)
