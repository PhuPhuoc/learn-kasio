---
schema: 1
id: instance-segmentation-mask-rcnn
legacyId: phase-04-computer-vision/08-instance-segmentation-mask-rcnn
title: Phân đoạn thực thể — Mask R-CNN
order: 8
numLabel: "08"
durationMin: 75
type: Lý thuyết và thực hành
language: Python
prereq: Phase 04, bài 06–07
summary: Mask R-CNN thêm một nhánh mặt nạ nhỏ vào Faster R-CNN. RoIAlign là phần
  cần chú ý nhất.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/08-instance-segmentation-mask-rcnn/docs/en.md
---

## Mục tiêu học tập

- Lần theo backbone, FPN, RPN, RoIAlign, box head và mask head.
- Tự viết RoIAlign và giải thích hạn chế của RoIPool.
- Dùng `maskrcnn_resnet50_fpn_v2` tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* và đọc đúng cấu trúc đầu ra.
- Tinh chỉnh trên tập nhỏ bằng cách thay hai head và giữ backbone cố định.

## Vấn đề

Phân đoạn ngữ nghĩa cho một mặt nạ mỗi lớp. Phân đoạn thực thể tách cả những vật có cùng lớp, cần cho đếm, theo dõi qua khung và đo từng viên gạch hay từng tế bào. He và cộng sự (2017) biến bài toán thành phát hiện kèm mặt nạ. Thiết kế ảnh hưởng nhiều năm và bản torchvision là mốc tốt trên tập nhỏ hay vừa. Trở ngại là lấy một lưới đặc trưng cố định từ hộp có góc tọa độ thực. Làm tròn có thể làm lệch biên và giảm AP. RoIAlign dùng nội suy để tránh lỗi đó.

## Khái niệm

### Kiến trúc

```mermaid
flowchart TD
    I["Ảnh"] --> B["Backbone ResNet"]
    B --> F["Tháp đặc trưng FPN"]
    F --> P["RPN đề xuất hộp"]
    F --> R["RoIAlign"]
    P -->|"Các đề xuất tốt nhất"| R
    R --> H["Head chỉnh hộp và phân lớp"]
    R --> M["Head dự đoán mặt nạ"]
    H --> O["Hộp, lớp và mặt nạ sau lọc"]
    M --> O
```

1. **Backbone** ResNet-50/101 tiền huấn luyện ImageNet tạo các bản đồ stride 4, 8, 16, 32.
2. **FPN** truyền thông tin từ trên xuống và nối ngang, tạo cùng $C$ kênh giàu ngữ nghĩa ở mỗi mức. Chọn mức theo cỡ vật.
3. **RPN** dự đoán có vật và độ lệch trên từng anchor, đề xuất khoảng 1.000 hộp.
4. **RoIAlign** lấy mẫu song tuyến tính thành ô đặc trưng cỡ cố định, chẳng hạn 7 × 7.
5. **Hai head** dùng đặc trưng để phân lớp, chỉnh hộp và tạo mask nhị phân 28 × 28.

### Từ RoIPool đến RoIAlign

RoIPool trong Fast R-CNN lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* hộp và ranh từng bin rồi lấy giá trị lớn nhất. Sai số cỡ một pixel bản đồ đặc trưng thành sai lệch đáng kể ở stride 32.

| Phép lấy mẫu | Với hộp `(34.7,51.3,98.2,142.9)` |
| --- | --- |
| RoIPool | Lượng tử hóa tọa độ, ví dụ về `(34,51,98,142)`, rồi lượng tử hóa tiếp ranh từng ô |
| RoIAlign | Giữ tọa độ thực và nội suy song tuyến tính tại các điểm cần lấy |

Bài báo nêu RoIAlign cải thiện mask AP trên COCO khoảng 3–4 điểm. Các họ detector khác có thể dùng cơ chế định vị riêng.

### RPN

Đặt $K$ anchor nhiều kích thước mỗi vị trí đặc trưng. RPN xuất objectness và độ lệch hồi quy, giữ hộp có điểm cao, chạy NMS ngưỡng IoU 0,7 rồi đưa ứng viên sang head. Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* tương tự phần dự đoán vật và hộp của YOLO với hai trạng thái vật hoặc nền.

### Mask head

Mỗi vùng sau RoIAlign đi qua bốn conv 3 × 3, một deconv tăng kích thước gấp đôi và conv 1 × 1 cho `num_classes` kênh ở cỡ 28 × 28. Giữ kênh ứng với lớp, giúp tách dự đoán mặt nạ khỏi phân loại. Tăng mẫu mask về cỡ hộp rồi đặt vào ảnh gốc.

### Hàm mất mát

$$
L = L_{\text{rpn\_cls}} + L_{\text{rpn\_box}} + L_{\text{box\_cls}} + L_{\text{box\_reg}} + L_{\text{mask}}
$$

Hai loss RPN học objectness và hồi quy hộp. `L_box_cls` là cross-entropy trên $C+1$ lớp kể cả nền, `L_box_reg` dùng Smooth L1, `L_mask` dùng BCE trên từng pixel của mask 28 × 28. Có thể cân lại các thành phần khi cộng loss trong vòng huấn luyện.

### Định dạng đầu ra

Torchvision trả danh sách từ điển, mỗi ảnh một phần tử.

| Khóa | Hình dạng và nội dung |
| --- | --- |
| `boxes` | `(N,4)` theo tọa độ pixel `(x1,y1,x2,y2)` |
| `labels` | `(N,)`, 0 dành cho nền, lớp vật từ 1 |
| `scores` | `(N,)` độ tin cậy |
| `masks` | `(N,1,H,W)` xác suất [0,1], đặt ngưỡng 0,5 để nhị phân |

Mask đã được tăng mẫu về cỡ ảnh, khác tensor 28 × 28 bên trong head.

![Lưới đầu ra ví dụ lấy mẫu trường tuyến tính f(x,y)=x+2y tại tâm từng bin.](assets/cv3-roialign-sampling.png)

*Lưới đầu ra ví dụ lấy mẫu trường tuyến tính f(x,y)=x+2y tại tâm từng bin.*

## Thực hành

### Bước 1. Tự viết RoIAlign

```python
import torch
import torch.nn.functional as F

def roi_align_single(feature, box, output_size=7, spatial_scale=1 / 16.0):
    """
    feature: (C, H, W) single-image feature map
    box: (x1, y1, x2, y2) in original image pixel coordinates
    output_size: side of the output grid (7 for box head, 14 for mask head)
    spatial_scale: reciprocal of the feature map stride
    """
    C, H, W = feature.shape
    x1, y1, x2, y2 = [c * spatial_scale - 0.5 for c in box]
    bin_w = (x2 - x1) / output_size
    bin_h = (y2 - y1) / output_size

    grid_y = torch.linspace(y1 + bin_h / 2, y2 - bin_h / 2, output_size)
    grid_x = torch.linspace(x1 + bin_w / 2, x2 - bin_w / 2, output_size)
    yy, xx = torch.meshgrid(grid_y, grid_x, indexing="ij")

    gx = 2 * (xx + 0.5) / W - 1
    gy = 2 * (yy + 0.5) / H - 1
    grid = torch.stack([gx, gy], dim=-1).unsqueeze(0)
    sampled = F.grid_sample(feature.unsqueeze(0), grid, mode="bilinear",
                            align_corners=False)
    return sampled.squeeze(0)
```

Các giá trị được nội suy song tuyến tính theo tọa độ thực, giữ đường gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* qua các mẫu.

### Bước 2. So với torchvision

```python
from torchvision.ops import roi_align

feature = torch.randn(1, 16, 50, 50)
boxes = torch.tensor([[0, 10, 20, 100, 90]], dtype=torch.float32)  # (batch_idx, x1, y1, x2, y2)

ours = roi_align_single(feature[0], boxes[0, 1:].tolist(), output_size=7, spatial_scale=1/4)
theirs = roi_align(feature, boxes, output_size=(7, 7), spatial_scale=1/4, sampling_ratio=1, aligned=True)[0]

print(f"shape ours:   {tuple(ours.shape)}")
print(f"shape theirs: {tuple(theirs.shape)}")
print(f"max|diff|:    {(ours - theirs).abs().max().item():.3e}")
```

Dùng `sampling_ratio=1` và `aligned=True`, kỳ vọng hai đầu ra sai khác cỡ `1e-5` trên phép thử.

### Bước 3. Nạp Mask R-CNN tiền huấn luyện

```python
import torch
from torchvision.models.detection import maskrcnn_resnet50_fpn_v2, MaskRCNN_ResNet50_FPN_V2_Weights

model = maskrcnn_resnet50_fpn_v2(weights=MaskRCNN_ResNet50_FPN_V2_Weights.DEFAULT)
model.eval()
print(f"params: {sum(p.numel() for p in model.parameters()):,}")
print(f"classes (including background): {len(model.roi_heads.box_predictor.cls_score.out_features * [0])}")
```

Khoảng 46 triệu tham số, 91 chỉ số lớp theo bộ trọng số COCO. ID 0 là nền.

### Bước 4. Chạy suy luận

```python
with torch.no_grad():
    x = torch.randn(3, 400, 600)
    predictions = model([x])
p = predictions[0]
print(f"boxes:  {tuple(p['boxes'].shape)}")
print(f"labels: {tuple(p['labels'].shape)}")
print(f"scores: {tuple(p['scores'].shape)}")
print(f"masks:  {tuple(p['masks'].shape)}")
```

Mặt nạ dạng `(N,1,H,W)`. Dùng ngưỡng 0,5 cho từng vật.

```python
binary_masks = (p['masks'] > 0.5).squeeze(1)  # (N, H, W) boolean
```

### Bước 5. Đổi head theo số lớp

Tái sử dụng backbone, FPN và RPN, thay bộ dự đoán lớp/hộp và bộ dự đoán mask.

```python
from torchvision.models.detection.faster_rcnn import FastRCNNPredictor
from torchvision.models.detection.mask_rcnn import MaskRCNNPredictor

def build_custom_maskrcnn(num_classes):
    model = maskrcnn_resnet50_fpn_v2(weights=MaskRCNN_ResNet50_FPN_V2_Weights.DEFAULT)
    in_features = model.roi_heads.box_predictor.cls_score.in_features
    model.roi_heads.box_predictor = FastRCNNPredictor(in_features, num_classes)
    in_features_mask = model.roi_heads.mask_predictor.conv5_mask.in_channels
    hidden_layer = 256
    model.roi_heads.mask_predictor = MaskRCNNPredictor(in_features_mask, hidden_layer, num_classes)
    return model

custom = build_custom_maskrcnn(num_classes=5)
print(f"custom cls_score.out_features: {custom.roi_heads.box_predictor.cls_score.out_features}")
```

Tính cả lớp nền, nên bốn lớp vật dùng `num_classes=5`.

### Bước 6. Đóng băng các phần không cần học

Tập nhỏ, chẳng hạn 500 ảnh, có thể đóng băng backbone và FPN. RPN và hai head vẫn học.

```python
def freeze_backbone_and_fpn(model):
    # torchvision Mask R-CNN packs the FPN inside `model.backbone` (as
    # `model.backbone.fpn`), so iterating `model.backbone.parameters()` covers
    # both the ResNet feature layers and the FPN lateral/output convs.
    for p in model.backbone.parameters():
        p.requires_grad = False
    return model

custom = freeze_backbone_and_fpn(custom)
trainable = sum(p.numel() for p in custom.parameters() if p.requires_grad)
print(f"trainable after freeze: {trainable:,}")
```

## Áp dụng

Vòng huấn luyện torchvision dùng chung cho nhiều bộ dữ liệu.

```python
def train_step(model, images, targets, optimizer):
    model.train()
    loss_dict = model(images, targets)
    losses = sum(loss for loss in loss_dict.values())
    optimizer.zero_grad()
    losses.backward()
    optimizer.step()
    return {k: v.item() for k, v in loss_dict.items()}
```

Mỗi `targets` theo ảnh có `boxes`, `labels`, `masks` nhị phân `(num_instances,H,W)`. Chế độ train trả từ điển loss; eval trả danh sách dự đoán. Dùng `pycocotools` đo mAP@0.5:0.95 riêng cho hộp và mask để biết head nào đang giới hạn chất lượng.

## Đầu ra của bài

- `outputs/prompt-instance-vs-semantic-router.md` · Chọn phân đoạn thực thể, ngữ nghĩa hay toàn cảnh và mô hình khởi đầu.
- `outputs/skill-mask-rcnn-head-swapper.md` · Sinh mã đổi head torchvision theo `num_classes`.

## Bài tập

1. **Dễ.** So RoIAlign tự viết với `torchvision.ops.roi_align` trên 100 hộp ngẫu nhiên và báo sai khác tuyệt đối lớn nhất. Chạy RoIPool rồi đo sai khác tương ứng khoảng 1–2 pixel đặc trưng ở hộp sát biên.
2. **Vừa.** Tinh chỉnh `maskrcnn_resnet50_fpn_v2` trên 50 ảnh tự chọn với hai lớp như bóng bay, cá, ổ gà hoặc logo. Đóng băng backbone, học 20 epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* và báo mask AP@0.5.
3. **Khó.** Đổi mask head sang 56 × 56 thay vì 28 × 28. Đo mAP@IoU=0.75 trước và sau, giải thích theo đánh đổi giữa độ chính xác đường viền và bộ nhớ.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Mask R-CNN | Faster R-CNN cộng head mask theo đề xuất |
| FPN | Tháp đặc trưng giàu ngữ nghĩa từ các mức stride |
| RPN | Head đề xuất vùng theo anchor |
| RoIAlign | Nội suy vùng tọa độ thực trên lưới cố định |
| RoIPool | Pool theo vùng sau khi lượng tử hóa tọa độ |
| Mask AP | AP tính độ trùng của mặt nạ |
| Binary mask head | Một mặt nạ nhị phân cho mỗi lớp và mỗi đề xuất |
| Lớp nền | ID 0, vật bắt đầu từ 1 |

## Đọc thêm

[Mask R-CNN (He et al., 2017)](https://arxiv.org/abs/1703.06870) · Đọc mục 3 về RoIAlign.  
[FPN: Feature Pyramid Networks (Lin et al., 2017)](https://arxiv.org/abs/1612.03144) · Kết nối trên xuống và ngang của FPN.  
[torchvision Mask R-CNN tutorial](https://pytorch.org/tutorials/intermediate/torchvision_tutorial.html) · Vòng tinh chỉnh Mask R-CNN trong torchvision.  
[Detectron2 model zoo](https://github.com/facebookresearch/detectron2/blob/main/MODEL_ZOO.md) · Bộ trọng số phát hiện và phân đoạn đã huấn luyện.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/semantic-segmentation-unet) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/image-generation-gans)
