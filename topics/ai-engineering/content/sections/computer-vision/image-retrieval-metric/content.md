---
schema: 1
id: image-retrieval-metric
legacyId: phase-04-computer-vision/20-image-retrieval-metric
title: Truy hồi ảnh và học độ đo
order: 20
numLabel: "20"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 04, bài 14 và 18
summary: Truy hồi xếp kết quả theo khoảng cách giữa embedding. Học độ đo định
  hình khoảng cách đó theo ý nghĩa của tác vụ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/20-image-retrieval-metric/docs/en.md
---

## Mục tiêu học tập

- Chọn triplet, contrastive hoặc proxy loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* theo dữ liệu.
- Chuẩn hóa L2, tính cosine và phân biệt tìm cùng vật với tìm cùng lớp.
- Xây chỉ mục FAISS để truy bằng ảnh hoặc chữ, báo recall@K trên truy vấn giữ lại.
- Chọn backbone DINOv2, CLIP hoặc SigLIP theo kiểu truy hồi.

## Vấn đề

Phát hiện ảnh trùng, tìm ngược ảnh, tìm sản phẩm tương tự và đối sánh đúng mẫu hàng đều xếp hạng một thư viện theo truy vấn. Hai quyết định là encoder tạo vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* và chỉ mục tìm láng giềng gần. DINOv2 và FAISS là điểm xuất phát. Phần cần định nghĩa riêng là “giống” nghĩa là cùng lớp hay chính xác cùng một vật. Học độ đo đưa ý nghĩa đó vào không gian vector.

## Khái niệm

### Toàn cảnh truy hồi

```mermaid
flowchart TD
    G["Ảnh trong thư viện"] --> E["Encoder ảnh"]
    E --> F["Embedding chuẩn hóa"]
    F --> A["Chỉ mục FAISS"]
    Q["Truy vấn ảnh hoặc văn bản"] --> V["Encoder tương thích"]
    V --> A
    A --> R["Top K láng giềng và điểm"]
```

### Bốn họ loss

| Loss | Cần dữ liệu | Ưu và nhược điểm |
| --- | --- | --- |
| Contrastive | Cặp dương và mẫu âm | Dễ dùng với nhãn cặp, ít mẫu âm có thể chậm |
| Triplet | Neo, dương, âm | Điều khiển margin, tốn chi phí chọn bộ ba khó |
| NT-Xent / InfoNCE | Cặp và âm trong batch | Mở rộng tốt, cần batch lớn hoặc hàng đợi momentum |
| ProxyNCA | Nhãn lớp | Ổn định, khỏi tìm cặp, có thể quá khớp proxy trên tập nhỏ |

Thử backbone sẵn có trước. Tinh chỉnh độ đo nếu kết quả trên tập đánh giá chưa đạt.

### Triplet loss

$$
L = \max\left(0, \lVert f(a) - f(p) \rVert^2 - \lVert f(a) - f(n) \rVert^2 + \text{margin}\right)
$$

Kéo neo gần dương và đẩy xa âm ít nhất một margin. Bộ ba dễ đã cách đủ xa có loss bằng 0. Semi-hard chọn âm xa neo hơn dương nhưng còn nằm trong margin, công thức phổ biến từ FaceNet.

### Cosine và L2

Cosine đo góc, tính được bằng tích vô hướng khi đã chuẩn hóa L2. L2 là khoảng cách Euclid trên vector thô hoặc chuẩn hóa. Trên vector đơn vị, $\|a-b\|^2=2-2\cos(a,b)$ nên hai cách xếp thứ hạng như nhau. Trên vector chưa chuẩn hóa, hai thứ hạng có thể khác.

### Recall@K

Trong bài này, recall@K tính tỉ lệ truy vấn có ít nhất một kết quả đúng trong K vị trí đầu. Báo @1, @5 và @10. Nếu @10 trên 0,95 mà @1 dưới 0,5, xem tinh chỉnh hoặc xếp hạng lại. Với dò ảnh trùng, precision@K quan trọng do báo trùng sai dễ ảnh hưởng người dùng.

### FAISS

- `IndexFlatIP` và `IndexFlatL2` tìm chính xác bằng quét hết, không cần huấn luyện.
- `IndexIVFFlat` chia thành các ô, chỉ tìm một số ô gần, cần huấn luyện.
- HNSW dùng đồ thị tìm gần đúng nhanh, đổi lại tăng bộ nhớ.

Các mốc bài đưa ra: khoảng 100.000 vector có thể dùng FlatIP với cosine, 10 triệu thử IVFFlat, 100 triệu trở lên thử lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* tích như `IndexIVFPQ`. Đo lại trên thiết bị và chiều vector thật.

### Cùng lớp và cùng vật

Tìm bất kỳ con mèo nào là truy hồi theo lớp, đặc trưng CLIP/DINOv2 thường đủ. Tìm đúng mẫu sản phẩm trong ảnh cần phân biệt các vật rất giống nhau, nên tinh chỉnh với nhãn định danh vật thường có ích.

![Truy hồi dễ hơn khi embedding của các lớp tách được, nhưng ứng dụng phải định nghĩa đúng quan hệ tương tự.](assets/metric-embedding.png)

*Truy hồi dễ hơn khi embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* của các lớp tách được, nhưng ứng dụng phải định nghĩa đúng quan hệ tương tự.*

## Thực hành

### Bước 1. Triplet loss

```python
import torch
import torch.nn.functional as F

def triplet_loss(anchor, positive, negative, margin=0.2):
    d_ap = F.pairwise_distance(anchor, positive, p=2)
    d_an = F.pairwise_distance(anchor, negative, p=2)
    return F.relu(d_ap - d_an + margin).mean()
```

Dùng được với embedding thô hay chuẩn hóa, miễn margin cùng thang khoảng cách.

### Bước 2. Semi-hard mining

```python
def semi_hard_negatives(emb, labels, margin=0.2):
    dist = torch.cdist(emb, emb)
    same_class = labels[:, None] == labels[None, :]
    diff_class = ~same_class
    N = emb.size(0)

    positives = dist.clone()
    positives[~same_class] = float("-inf")
    positives.fill_diagonal_(float("-inf"))
    pos_idx = positives.argmax(dim=1)

    semi_hard = dist.clone()
    semi_hard[same_class] = float("inf")
    d_ap = dist[torch.arange(N), pos_idx].unsqueeze(1)
    semi_hard[dist <= d_ap] = float("inf")
    neg_idx = semi_hard.argmin(dim=1)

    fallback_mask = semi_hard[torch.arange(N), neg_idx] == float("inf")
    if fallback_mask.any():
        hardest = dist.clone()
        hardest[same_class] = float("inf")
        neg_idx = torch.where(fallback_mask, hardest.argmin(dim=1), neg_idx)
    return pos_idx, neg_idx
```

Chọn dương khó nhất cùng lớp, rồi chọn âm xa hơn dương nhưng trong margin cho mỗi neo.

### Bước 3. Recall@K

```python
def recall_at_k(query_emb, gallery_emb, query_labels, gallery_labels, k=1):
    sim = query_emb @ gallery_emb.T
    _, top_k = sim.topk(k, dim=-1)
    matches = (gallery_labels[top_k] == query_labels[:, None]).any(dim=-1)
    return matches.float().mean().item()
```

Tích vô hướng của các vector đơn vị xếp hạng như cosine. Tính trung bình truy vấn có ít nhất một láng giềng đúng.

### Bước 4. Thử nghiệm đầy đủ

```python
import torch
import torch.nn as nn
from torch.optim import Adam

class Encoder(nn.Module):
    def __init__(self, in_dim=128, emb_dim=64):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(in_dim, 128), nn.ReLU(),
            nn.Linear(128, emb_dim),
        )

    def forward(self, x):
        return F.normalize(self.net(x), dim=-1)

torch.manual_seed(0)
num_classes = 6
protos = F.normalize(torch.randn(num_classes, 128), dim=-1)

def sample_batch(bs=32):
    labels = torch.randint(0, num_classes, (bs,))
    x = protos[labels] + 0.15 * torch.randn(bs, 128)
    return x, labels

enc = Encoder()
opt = Adam(enc.parameters(), lr=3e-3)

for step in range(200):
    x, y = sample_batch(32)
    emb = enc(x)
    pos_idx, neg_idx = semi_hard_negatives(emb, y)
    loss = triplet_loss(emb, emb[pos_idx], emb[neg_idx])
    opt.zero_grad(); loss.backward(); opt.step()
```

Sau vài trăm bước, các embedding có thể gom cụm theo lớp.

## Áp dụng

DINOv2 + FAISS là baseline truy hồi ảnh. CLIP hoặc SigLIP phù hợp truy vấn chữ nếu ảnh và chữ dùng cùng checkpoint. Tinh chỉnh DINOv2 với head và InfoNCE hoặc triplet trên nhãn từng vật cho đối sánh tinh. Milvus, Weaviate và Qdrant là hệ lưu trữ/truy vấn vector với các kiểu chỉ mục như HNSW.

## Đầu ra của bài

- `outputs/prompt-retrieval-loss-picker.md` · Chọn triplet, InfoNCE hoặc ProxyNCA.
- `outputs/skill-recall-at-k-runner.md` · Dựng phép đo recall với tách train/val/gallery và hợp đồng dữ liệu.

## Bài tập

1. **Dễ.** Chạy thí nghiệm toy. Vẽ PCA của embedding trước và sau học để xem sáu cụm hình thành.
2. **Vừa.** Viết ProxyNCA, mỗi lớp một proxy học được và cross-entropy theo cosine. So tốc độ hội tụ với triplet trên cùng dữ liệu.
3. **Khó.** Dùng Hugging Face DINOv2 mã hóa 1.000 ảnh ImageNet validation rồi lập chỉ mục FAISS flat. Báo recall@1, @5, @10 khi truy lại cùng ảnh (kỳ vọng 1,0) và khi truy tập giữ lại dùng nhãn ImageNet làm chuẩn.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Học độ đo | Huấn luyện để khoảng cách phù hợp tương tự mong muốn |
| Triplet loss | Tách khoảng cách dương và âm bằng margin |
| Semi-hard mining | Chọn âm xa hơn dương nhưng chưa đủ margin |
| Proxy loss | Học một mẫu đại diện lớp, bỏ nhu cầu đào bộ ba |
| Recall@K | Tỉ lệ truy vấn có ít nhất một kết quả đúng trong top K |
| Truy hồi thực thể | Tìm cùng vật thay vì chỉ cùng lớp |
| FAISS | Thư viện tìm láng giềng chính xác và gần đúng |
| HNSW | Chỉ mục đồ thị phân tầng phục vụ tìm gần đúng |

## Đọc thêm

[FaceNet: A Unified Embedding for Face Recognition (Schroff et al., 2015)](https://arxiv.org/abs/1503.03832) · FaceNet và semi-hard mining.  
[In Defense of the Triplet Loss for Person Re-Identification (Hermans et al., 2017)](https://arxiv.org/abs/1703.07737) · Ứng dụng triplet cho tinh chỉnh đặc trưng.  
[FAISS documentation](https://github.com/facebookresearch/faiss/wiki) · Các chỉ mục FAISS và đánh đổi.  
[SMoT: Metric Learning Taxonomy (Kim et al., 2021)](https://arxiv.org/abs/2010.06927) · Phân loại các họ loss học độ đo.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/ocr-document-understanding) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/keypoint-pose)
