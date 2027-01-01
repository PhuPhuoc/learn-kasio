---
schema: 1
id: self-supervised-vision
legacyId: phase-04-computer-vision/17-self-supervised-vision
title: Thị giác tự giám sát — SimCLR, DINO, MAE
order: 17
numLabel: "17"
durationMin: 75
type: Lý thuyết và thực hành
language: Python
prereq: Phase 04, bài 04 và 14
summary: Tự giám sát có thể học đặc trưng từ 100 triệu ảnh chưa gán nhãn rồi
  dùng 10.000 ảnh có nhãn để tinh chỉnh.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/17-self-supervised-vision/docs/en.md
---

## Mục tiêu học tập

- Phân biệt học đối chiếu SimCLR, giáo viên–học trò DINO và tái dựng vùng che MAE.
- Tự viết InfoNCE và giải thích tác động của batch *(chú thích: nhóm mẫu xử lý cùng lúc)* 512 so với 32.
- Giải thích tỉ lệ che 75% của MAE và sự khác biệt với 15% của BERT.
- Dùng DINOv2 hoặc MAE tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* để đánh giá linear probe và truy hồi zero-shot.

## Vấn đề

ImageNet có khoảng 1,3 triệu ảnh gán nhãn. Bài gốc dẫn mức chi phí chú thích ước lượng 10 triệu USD. Ảnh y khoa và công nghiệp có thể còn khó gán nhãn hơn. Tiền huấn luyện trên ảnh chưa gán nhãn từ video, web hay vệ tinh rồi tinh chỉnh với tập nhỏ giúp giảm phụ thuộc nhãn. DINOv2 (2023) và MAE (2022) là hai backbone tiêu biểu cho chuyển giao sang phát hiện, phân đoạn và độ sâu.

Tác vụ tiền huấn luyện cần tạo tín hiệu để học biểu diễn. Nó có thể dự đoán màu từ ảnh xám, nhận diện góc xoay hay tái tạo patch che mất. Ba họ phổ biến ở quy mô lớn là đối chiếu, chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* giáo viên–học trò và tái dựng có che.

## Khái niệm

### Ba họ tự giám sát

```mermaid
flowchart TD
    I["Ảnh không cần nhãn"]
    I --> A["Đối chiếu: kéo gần cặp dương, đẩy xa cặp âm"]
    I --> B["Giáo viên–học trò: khớp hai đầu ra"]
    I --> C["MAE: tái dựng patch bị che"]
```

### Học đối chiếu SimCLR

Tạo hai view từ một ảnh bằng augmentation. Chạy cùng encoder và projection head. Hai view một ảnh là cặp dương; view của ảnh khác trong batch là âm.

Với cặp dương $(i,j)$ trong $ 2N$ view, InfoNCE dùng
$$
L_{ij}=-\log\frac{\exp(\operatorname{sim}(z_i,z_j)/\tau)}
{\sum_{k\ne i}\exp(\operatorname{sim}(z_i,z_k)/\tau)}.
$$
$\operatorname{sim}$ là cosine, $\tau$ là nhiệt độ, ví dụ 0,1.

SimCLR thường dùng batch 512–8.192 để có nhiều mẫu âm. MoCo tách số mẫu âm khỏi cỡ batch bằng hàng đợi embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* các batch trước.

### Giáo viên–học trò DINO

Hai mạng cùng kiến trúc nhìn các view khác nhau. Student học khớp phân phối của teacher, teacher cập nhật theo trung bình trượt mũ của student. Không cần cặp âm tường minh.

```
loss = CE( student_output(view_1),  teacher_output(view_2) )
     + CE( student_output(view_2),  teacher_output(view_1) )

teacher_weights = m * teacher_weights + (1 - m) * student_weights   (m ≈ 0.996)
```

Trừ center khỏi logits *(chú thích: vector điểm số thô trước khi qua softmax)* teacher để một chiều không áp đảo, rồi dùng nhiệt độ nhỏ làm sắc phân phối để tránh đầu ra đều. DINOv2 mở rộng ý tưởng lên khoảng 142 triệu ảnh đã tuyển chọn, tạo đặc trưng tốt cho truy hồi và dự đoán dày đặc.

### Tái dựng có che MAE

Che 75% patch. Encoder ViT chỉ xử lý phần 25% còn thấy. Decoder nhỏ nhận đặc trưng và mask token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* ở vị trí che rồi dự đoán giá trị pixel. Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* MSE chỉ tính trên patch che.

```mermaid
flowchart TD
    V["25% patch còn thấy"] --> E["Encoder ViT"]
    E --> D["Decoder nhỏ nhận thêm mask token"]
    D --> Y["Tái dựng pixel ở 75% patch che"]
    Y --> L["MSE chỉ trên patch che"]
```

Che mạnh buộc học nội dung thay vì chỉ nội suy. Kiến trúc bất đối xứng giúp giảm tính toán; một cấu hình decoder là 8 tầng, 512 chiều. Bài gốc nêu có thể nhanh khoảng ba lần so với cách xử lý tất cả token. Đích pixel đơn giản hơn token rời rạc kiểu BEiT. Sau học, bỏ decoder và giữ encoder.

### Vì sao 75% khác 15%?

Một token văn bản có nhiều cách điền hợp lý nên che 15% đã khó. Patch ảnh kề nhau thường tương quan cao. Nếu che ít, suy từ láng giềng có thể đủ. Che 75% khiến mô hình phải khai thác bố cục và nội dung rộng.

### Đánh giá linear probe

Đóng băng encoder rồi học một đầu tuyến tính trên nhãn ImageNet. Bài gốc nêu top-1 tham khảo SimCLR ResNet-50 khoảng 71%, DINO ViT-S/16 77%, MAE ViT-L/16 76% và DINOv2 ViT-g/14 86%. Fine-tuning *(chú thích: huấn luyện thêm mô hình có sẵn trên dữ liệu mới)* thường tăng thêm khoảng 2–5 điểm nhưng còn đo khả năng thích nghi của toàn mạng.

![Cùng hình học đối tượng tạo hai view khác nhau để học embedding bất biến với tăng cường.](assets/data-augmentation.png)

*Cùng hình học đối tượng tạo hai view khác nhau để học embedding bất biến với tăng cường.*

## Thực hành

### Bước 1. Tăng cường hai view

```python
import torch
import torchvision.transforms as T

two_view_train = lambda: T.Compose([
    T.RandomResizedCrop(96, scale=(0.2, 1.0)),
    T.RandomHorizontalFlip(),
    T.ColorJitter(0.4, 0.4, 0.4, 0.1),
    T.RandomGrayscale(p=0.2),
    T.ToTensor(),
])


class TwoViewDataset(torch.utils.data.Dataset):
    def __init__(self, base):
        self.base = base
        self.aug = two_view_train()

    def __len__(self):
        return len(self.base)

    def __getitem__(self, i):
        img, _ = self.base[i]
        v1 = self.aug(img)
        v2 = self.aug(img)
        return v1, v2
```

Mỗi `__getitem__` trả hai biến thể của cùng ảnh, không cần nhãn người gán.

### Bước 2. Loss InfoNCE

```python
import torch.nn.functional as F

def info_nce(z1, z2, tau=0.1):
    """
    z1, z2: (N, D) L2-normalised embeddings of paired views
    """
    N, D = z1.shape
    z = torch.cat([z1, z2], dim=0)  # (2N, D)
    sim = z @ z.T / tau              # (2N, 2N)

    mask = torch.eye(2 * N, dtype=torch.bool, device=z.device)
    sim = sim.masked_fill(mask, float("-inf"))

    targets = torch.cat([torch.arange(N, 2 * N), torch.arange(0, N)]).to(z.device)
    return F.cross_entropy(sim, targets)
```

Chuẩn hóa L2 embedding. Nhiệt độ thấp cho phân phối softmax sắc hơn, nhạy với số lượng và độ khó của cặp âm.

### Bước 3. Kiểm tra InfoNCE

```python
z1 = F.normalize(torch.randn(16, 32), dim=-1)
z2 = z1.clone()
loss_same = info_nce(z1, z2, tau=0.1).item()
z2_random = F.normalize(torch.randn(16, 32), dim=-1)
loss_random = info_nce(z1, z2_random, tau=0.1).item()
print(f"InfoNCE with identical pairs:  {loss_same:.3f}")
print(f"InfoNCE with random pairs:     {loss_random:.3f}")
```

Cặp đồng nhất có loss thấp. Cặp ngẫu nhiên với 16 cặp có mốc đoán đều $\log(2N-1)=\log(31)\approx3,4$. Kết quả dao động theo similarity và nhiệt độ.

### Bước 4. Tạo mask kiểu MAE

```python
def random_mask_indices(num_patches, mask_ratio=0.75, seed=0):
    g = torch.Generator().manual_seed(seed)
    n_keep = int(num_patches * (1 - mask_ratio))
    perm = torch.randperm(num_patches, generator=g)
    visible = perm[:n_keep]
    masked = perm[n_keep:]
    return visible.sort().values, masked.sort().values


num_patches = 196
visible, masked = random_mask_indices(num_patches, mask_ratio=0.75)
print(f"visible: {len(visible)} / {num_patches}")
print(f"masked:  {len(masked)} / {num_patches}")
```

Dùng seed để tái lập. Triển khai lớn tạo mask riêng từng mẫu và thực hiện theo batch.

## Áp dụng

```python
import torch
from transformers import AutoImageProcessor, AutoModel

processor = AutoImageProcessor.from_pretrained("facebook/dinov2-base")
model = AutoModel.from_pretrained("facebook/dinov2-base")
model.eval()

# Per-image embeddings for zero-shot retrieval
with torch.no_grad():
    inputs = processor(images=[pil_image], return_tensors="pt")
    outputs = model(**inputs)
    embedding = outputs.last_hidden_state[:, 0]  # CLS token
```

Ví dụ DINOv2 trả 768 chiều, dùng cho truy hồi, đối sánh dày đặc hoặc chuyển sang tác vụ mới. Thử đầu tuyến tính trước khi tinh chỉnh encoder. SigLIP và OpenCLIP dùng cho embedding ảnh–chữ. timm có checkpoint MAE.

## Đầu ra của bài

- `outputs/prompt-ssl-pretraining-picker.md` · Chọn SimCLR, MAE hoặc DINOv2 theo dữ liệu, tài nguyên và tác vụ.
- `outputs/skill-linear-probe-runner.md` · Khung đánh giá encoder cố định với tập có nhãn.

## Bài tập

1. **Dễ.** Vẽ loss theo `tau in [0.05,0.1,0.2,0.5]` cho embedding khớp tốt và embedding ngẫu nhiên. Kiểm tra giảm nhiệt độ làm loss cặp tốt giảm, cặp ngẫu nhiên tăng không.
2. **Vừa.** Viết bộ đệm center kiểu DINO, bật và tắt centering trong cùng thiết lập. Quan sát student có sụp về vector hằng sau vài epoch không.
3. **Khó.** Dùng TinyUNet bài 10 làm backbone cho biến thể MAE trên CIFAR-100. Báo linear-probe accuracy ở 10, 50 và 200 epoch. So với linear probe từ cấu hình học có giám sát từ đầu trên cùng tập con 1.000 ảnh.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Tự giám sát | Tạo tín hiệu từ dữ liệu chưa gán nhãn |
| Pretext task | Mục tiêu tiền huấn luyện như ghép view hoặc tái dựng |
| Linear probe | Đầu tuyến tính học trên encoder đóng băng |
| InfoNCE | Softmax theo similarity, cặp dương là đích |
| EMA teacher | Teacher là trung bình trượt tham số student |
| Mask ratio | Phần patch bị che, ví dụ MAE 75% |
| Sụp đổ biểu diễn | Encoder trả cùng vector cho mọi ảnh |
| DINOv2 | ViT tự giám sát quy mô lớn của Meta |

## Đọc thêm

[SimCLR (Chen et al., 2020)](https://arxiv.org/abs/2002.05709) · Học đối chiếu SimCLR.  
[DINO (Caron et al., 2021)](https://arxiv.org/abs/2104.14294) · Teacher dùng momentum, center và sharpening.  
[MAE (He et al., 2022)](https://arxiv.org/abs/2111.06377) · Tiền huấn luyện MAE cho ViT.  
[DINOv2 (Oquab et al., 2023)](https://arxiv.org/abs/2304.07193) · Mở rộng DINOv2 và đánh giá chất lượng đặc trưng.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/vision-pipeline-capstone) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/open-vocab-clip)
