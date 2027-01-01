---
schema: 1
id: object-detection-yolo
legacyId: phase-04-computer-vision/06-object-detection-yolo
title: Phát hiện vật thể — Tự viết YOLO
order: 6
numLabel: "06"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 04, bài 03–05
summary: Phát hiện gồm phân loại và hồi quy trên từng vị trí của bản đồ đặc
  trưng, sau đó loại các dự đoán trùng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/06-object-detection-yolo/docs/en.md
---

## Mục tiêu học tập

- Giải thích lưới và anchor biến detection thành dự đoán dày đặc, đọc mỗi số trong tensor đầu ra.
- Tự tính IoU và viết non-maximum suppression (NMS).
- Dựng head kiểu YOLO trên backbone tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* với loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* lớp, objectness và hồi quy hộp.
- Đọc precision@0.5, recall, mAP@0.5 và mAP@0.5:0.95 để chọn thí nghiệm tiếp.

## Vấn đề

Phân loại có thể trả “chó”, còn detector trả chó ở `(112,40,280,210)`, mèo ở `(400,180,560,310)` và số lượng hộp thay đổi theo ảnh. Phân tích bố cục tài liệu, kiểm tra dây chuyền và các hệ tự động đều cần kết quả có vị trí. Hồi quy cho tọa độ, phân loại cho nhãn, objectness cho biết có vật hay không và NMS gộp các hộp trùng. Thiếu một phần có thể bỏ sót, báo nhầm hoặc trả nhiều bản sao của cùng vật. YOLO của Redmon và cộng sự (2016) tổ chức các phép tính trong một lượt forward để chạy thời gian thực. Các detector hiện đại có thể thay từng cơ chế nhưng vẫn cần dự đoán và giải mã hộp.

## Khái niệm

### Phát hiện dưới dạng dự đoán dày đặc

```mermaid
flowchart TD
    X["Ảnh RGB 416 × 416"] --> B["Backbone ResNet hoặc DarkNet"]
    B --> F["Bản đồ đặc trưng (C_feat, 13, 13)"]
    F --> H["Đầu conv 1 × 1"]
    H --> O["Tensor (13, 13, B × (5 + C))"]
    O --> D["Giải mã bằng lưới, sigmoid, exp"]
    D --> N["NMS"]
    N --> Y["Các hộp cuối"]
```

Mỗi ô trong lưới $S \times S $ dự đoán $ B$ hộp, mỗi hộp có `tx,ty,tw,th`, một objectness và $C $ điểm lớp. VOC với $ S=13,B=2,C=20$ có 50 số mỗi ô.

### Vì sao dùng lưới và anchor?

Giao một vật thật cho ô chứa tâm, để vị trí dự đoán gắn với vùng trên ảnh. Kernel nhỏ khó hồi quy hộp rộng 500 pixel trực tiếp từ một ô thưa. Anchor là mẫu kích thước có sẵn, giúp mạng học độ lệch quanh kích thước thích hợp.

Ví dụ trên ảnh 416 × 416 dùng anchor nhỏ (30,60), vừa (75,170) và lớn (200,380). Mỗi anchor ở mỗi ô xuất `(tx, ty, tw, th, obj, c_1, ..., c_C)`. FPN có thể giao anchor nhỏ cho bản đồ phân giải cao và anchor lớn cho bản đồ sâu, phân giải thấp.

### Giải mã dự đoán

Các giá trị thô phải đổi về tọa độ ảnh.

$$
\begin{aligned}
\text{tâm } x &= (\sigma(t_x) + \text{cell}_x) \cdot \text{stride} \\
\text{tâm } y &= (\sigma(t_y) + \text{cell}_y) \cdot \text{stride} \\
\text{chiều rộng} &= \text{anchor}_w \cdot \exp(t_w) \\
\text{chiều cao} &= \text{anchor}_h \cdot \exp(t_h)
\end{aligned}
$$

Sigmoid giới hạn tâm trong ô, exp giữ kích thước dương và stride đưa tâm về pixel. Đây là quy tắc kiểu YOLOv2/v3. Các phiên bản khác có thể dùng tham số hóa khác.

### IoU

$$
\mathrm{IoU}(A, B) = \frac{\mathop{\mathrm{area}}(A \cap B)}{\mathop{\mathrm{area}}(A \cup B)}
$$

Hộp trùng hoàn toàn có IoU 1, hộp không giao có IoU 0. So với hộp thật, ngưỡng thường dùng để ghép true positive là 0,5. So giữa hai dự đoán, IoU hỗ trợ bỏ bản sao.

### Loại cực đại không cục bộ (NMS)

Chọn hộp điểm cao nhất, bỏ hộp còn lại có IoU vượt ngưỡng với hộp ấy rồi lặp lại.

```
NMS(boxes, scores, iou_threshold):
    sort boxes by score descending
    keep = []
    while boxes not empty:
        pick the top-scoring box, add to keep
        remove every box with IoU > iou_threshold to the picked box
    return keep
```

Ngưỡng mẫu là 0,45. Soft-NMS hạ điểm hộp trùng, DIoU-NMS xét thêm hình học, còn detector họ DETR dùng ghép tập khi huấn luyện để giảm nhu cầu NMS.

### Hàm mất mát

$$
\begin{aligned}
L = {} & \lambda_{\text{coord}} \cdot L_{\text{box}}(\text{pred}, \text{target}, \text{khi obj}=1) \\
+ {} & \lambda_{\text{obj}} \cdot L_{\text{obj}}(\text{pred}, 1, \text{khi obj}=1) \\
+ {} & \lambda_{\text{noobj}} \cdot L_{\text{obj}}(\text{pred}, 0, \text{khi obj}=0) \\
+ {} & \lambda_{\text{cls}} \cdot L_{\text{cls}}(\text{pred}, \text{target}, \text{khi obj}=1)
\end{aligned}
$$

Hồi quy hộp và phân loại chỉ tính trên vị trí có vật. Ô rỗng chỉ đóng góp vào objectness để học cách im lặng. `lambda_noobj` thường nhỏ, chẳng hạn 0,5, do số ô rỗng rất lớn.

### Thước đo phát hiện

- **Precision@IoU=0.5** · Tỉ lệ dự đoán dương là đúng.
- **Recall@IoU=0.5** · Tỉ lệ vật thật được tìm thấy.
- **AP@0.5** · Diện tích đường precision–recall theo lớp ở IoU 0,5.
- **mAP@0.5:0.95** · Trung bình qua lớp và các ngưỡng 0,50, 0,55, …, 0,95 của COCO.

mAP@0.5 cao mà mAP theo nhiều ngưỡng thấp gợi ý hộp chưa sát. Thử loss hồi quy tốt hơn. Precision cao, recall thấp gợi ý ngưỡng tin cậy quá cao hoặc objectness chưa mạnh.

![Hộp 0,96 giữ lại vì có điểm cao nhất trong nhóm. Hộp 0,76 phủ vật khác nên vẫn còn.](assets/object-detection-nms.png)

*Hộp 0,96 giữ lại vì có điểm cao nhất trong nhóm. Hộp 0,76 phủ vật khác nên vẫn còn.*

## Thực hành

### Bước 1. IoU

Tính IoU mọi cặp trong hai mảng hộp `(x1,y1,x2,y2)`.

```python
import numpy as np

def box_iou(boxes_a, boxes_b):
    ax1, ay1, ax2, ay2 = boxes_a[:, 0], boxes_a[:, 1], boxes_a[:, 2], boxes_a[:, 3]
    bx1, by1, bx2, by2 = boxes_b[:, 0], boxes_b[:, 1], boxes_b[:, 2], boxes_b[:, 3]

    inter_x1 = np.maximum(ax1[:, None], bx1[None, :])
    inter_y1 = np.maximum(ay1[:, None], by1[None, :])
    inter_x2 = np.minimum(ax2[:, None], bx2[None, :])
    inter_y2 = np.minimum(ay2[:, None], by2[None, :])

    inter_w = np.clip(inter_x2 - inter_x1, 0, None)
    inter_h = np.clip(inter_y2 - inter_y1, 0, None)
    inter = inter_w * inter_h

    area_a = (ax2 - ax1) * (ay2 - ay1)
    area_b = (bx2 - bx1) * (by2 - by1)
    union = area_a[:, None] + area_b[None, :] - inter
    return inter / np.clip(union, 1e-8, None)
```

Kết quả `(N_a,N_b)`. Đặt một mảng dạng `(1,4)` để so với một hộp thật.

### Bước 2. NMS

```python
def nms(boxes, scores, iou_threshold=0.45):
    order = np.argsort(-scores)
    keep = []
    while len(order) > 0:
        i = order[0]
        keep.append(i)
        if len(order) == 1:
            break
        rest = order[1:]
        ious = box_iou(boxes[[i]], boxes[rest])[0]
        order = rest[ious <= iou_threshold]
    return np.array(keep, dtype=np.int64)
```

Sắp xếp tốn $O(N\log N)$. So độ trùng sau khi sắp xếp có thể tốn bậc hai trong trường hợp xấu nhất. Đối chiếu đầu ra với `torchvision.ops.nms` khi điểm không hòa.

### Bước 3. Mã hóa và giải mã hộp

Đổi tọa độ pixel qua lại với `(tx, ty, tw, th)`.

```python
def encode(box_xyxy, cell_x, cell_y, stride, anchor_wh):
    x1, y1, x2, y2 = box_xyxy
    cx = 0.5 * (x1 + x2)
    cy = 0.5 * (y1 + y2)
    w = x2 - x1
    h = y2 - y1
    off_x = np.clip(cx / stride - cell_x, 1e-6, 1 - 1e-6)
    off_y = np.clip(cy / stride - cell_y, 1e-6, 1 - 1e-6)
    tx = np.log(off_x / (1 - off_x))
    ty = np.log(off_y / (1 - off_y))
    tw = np.log(w / anchor_wh[0] + 1e-8)
    th = np.log(h / anchor_wh[1] + 1e-8)
    return np.array([tx, ty, tw, th])


def decode(tx_ty_tw_th, cell_x, cell_y, stride, anchor_wh):
    tx, ty, tw, th = tx_ty_tw_th
    cx = (sigmoid(tx) + cell_x) * stride
    cy = (sigmoid(ty) + cell_y) * stride
    w = anchor_wh[0] * np.exp(tw)
    h = anchor_wh[1] * np.exp(th)
    return np.array([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2])


def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-x))
```

Kiểm tra khứ hồi với tâm nằm trong ô. Encode lấy logit nghịch đảo sigmoid. Clip giữ logit hữu hạn, dịch tâm nằm đúng biên tối đa `1e-6` ô. `assign_targets` dùng cùng không gian logit.

### Bước 4. Head YOLO tối giản

Một conv 1 × 1 rồi đổi hình dạng.

```python
import torch
import torch.nn as nn

class YOLOHead(nn.Module):
    def __init__(self, in_c, num_anchors, num_classes):
        super().__init__()
        self.num_anchors = num_anchors
        self.num_classes = num_classes
        self.conv = nn.Conv2d(in_c, num_anchors * (5 + num_classes), kernel_size=1)

    def forward(self, x):
        n, _, h, w = x.shape
        y = self.conv(x)
        y = y.view(n, self.num_anchors, 5 + self.num_classes, h, w)
        y = y.permute(0, 3, 4, 1, 2).contiguous()
        return y
```

Đầu ra `(N,H,W,num_anchors,5+C)`, trục cuối là hình học, objectness rồi điểm từng lớp.

### Bước 5. Giao hộp thật

```python
def assign_targets(boxes_xyxy, classes, anchors, stride, grid_size, num_classes):
    num_anchors = len(anchors)
    target = np.zeros((grid_size, grid_size, num_anchors, 5 + num_classes), dtype=np.float32)
    has_obj = np.zeros((grid_size, grid_size, num_anchors), dtype=bool)

    for box, cls in zip(boxes_xyxy, classes):
        x1, y1, x2, y2 = box
        cx, cy = 0.5 * (x1 + x2), 0.5 * (y1 + y2)
        gx, gy = int(cx / stride), int(cy / stride)
        bw, bh = x2 - x1, y2 - y1

        ious = np.array([
            (min(bw, aw) * min(bh, ah)) / (bw * bh + aw * ah - min(bw, aw) * min(bh, ah))
            for aw, ah in anchors
        ])
        best = int(np.argmax(ious))
        aw, ah = anchors[best]

        off_x = np.clip(cx / stride - gx, 1e-6, 1 - 1e-6)
        off_y = np.clip(cy / stride - gy, 1e-6, 1 - 1e-6)
        target[gy, gx, best, 0] = np.log(off_x / (1 - off_x))
        target[gy, gx, best, 1] = np.log(off_y / (1 - off_y))
        target[gy, gx, best, 2] = np.log(bw / aw + 1e-8)
        target[gy, gx, best, 3] = np.log(bh / ah + 1e-8)
        target[gy, gx, best, 4] = 1.0
        target[gy, gx, best, 5 + cls] = 1.0
        has_obj[gy, gx, best] = True
    return target, has_obj
```

Chọn ô chứa tâm và anchor có IoU hình dạng tốt nhất. YOLO phiên bản khác có thể dùng task-aligned matching hoặc dynamic k để tinh chỉnh phép gán.

### Bước 6. Ba thành phần loss

```python
def yolo_loss(pred, target, has_obj, lambda_coord=5.0, lambda_obj=1.0, lambda_noobj=0.5, lambda_cls=1.0):
    has_obj_t = torch.from_numpy(has_obj).bool()
    target_t = torch.from_numpy(target).float()

    # box-regression loss: only on cells with objects
    box_pred = pred[..., :4][has_obj_t]
    box_true = target_t[..., :4][has_obj_t]
    loss_box = torch.nn.functional.mse_loss(box_pred, box_true, reduction="sum")

    # objectness loss
    obj_pred = pred[..., 4]
    obj_true = target_t[..., 4]
    loss_obj_pos = torch.nn.functional.binary_cross_entropy_with_logits(
        obj_pred[has_obj_t], obj_true[has_obj_t], reduction="sum")
    loss_obj_neg = torch.nn.functional.binary_cross_entropy_with_logits(
        obj_pred[~has_obj_t], obj_true[~has_obj_t], reduction="sum")

    # classification loss on cells with objects
    cls_pred = pred[..., 5:][has_obj_t]
    cls_true = target_t[..., 5:][has_obj_t]
    loss_cls = torch.nn.functional.binary_cross_entropy_with_logits(
        cls_pred, cls_true, reduction="sum")

    total = (lambda_coord * loss_box
             + lambda_obj * loss_obj_pos
             + lambda_noobj * loss_obj_neg
             + lambda_cls * loss_cls)
    return total, {"box": loss_box.item(), "obj_pos": loss_obj_pos.item(),
                   "obj_neg": loss_obj_neg.item(), "cls": loss_cls.item()}
```

Các hệ số `lambda_coord=5, lambda_noobj=0.5` bắt nguồn từ quy ước YOLOv1. Tỉ lệ hệ số quan trọng với học hộp, vật và nền.

### Bước 7. Suy luận

```python
def postprocess(pred_tensor, anchors, stride, img_size, conf_threshold=0.25, iou_threshold=0.45):
    pred = pred_tensor.detach().cpu().numpy()
    grid_h, grid_w = pred.shape[1], pred.shape[2]
    num_anchors = len(anchors)

    boxes, scores, classes = [], [], []
    for gy in range(grid_h):
        for gx in range(grid_w):
            for a in range(num_anchors):
                tx, ty, tw, th, obj, *cls = pred[0, gy, gx, a]
                score = sigmoid(obj) * sigmoid(np.array(cls)).max()
                if score < conf_threshold:
                    continue
                cls_idx = int(np.argmax(cls))
                cx = (sigmoid(tx) + gx) * stride
                cy = (sigmoid(ty) + gy) * stride
                w = anchors[a][0] * np.exp(tw)
                h = anchors[a][1] * np.exp(th)
                boxes.append([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2])
                scores.append(float(score))
                classes.append(cls_idx)

    if not boxes:
        return np.zeros((0, 4)), np.zeros((0,)), np.zeros((0,), dtype=int)
    boxes = np.array(boxes)
    scores = np.array(scores)
    classes = np.array(classes)
    keep = nms(boxes, scores, iou_threshold)
    return boxes[keep], scores[keep], classes[keep]
```

Pipeline đánh giá là head → giải mã → lọc theo ngưỡng → NMS.

## Áp dụng

`torchvision.models.detection` nạp detector tiền huấn luyện. Ultralytics gói bước giải mã và NMS, trả hộp, điểm và nhãn.

```python
import torch
from torchvision.models.detection import fasterrcnn_resnet50_fpn_v2

model = fasterrcnn_resnet50_fpn_v2(weights="DEFAULT")
model.eval()
with torch.no_grad():
    predictions = model([torch.randn(3, 400, 600)])
print(predictions[0].keys())
print(f"boxes:  {predictions[0]['boxes'].shape}")
print(f"scores: {predictions[0]['scores'].shape}")
print(f"labels: {predictions[0]['labels'].shape}")
```

Ví dụ API là `from ultralytics import YOLO; model = YOLO('yolov8n.pt'); model(img)`.

## Đầu ra của bài

- `outputs/prompt-detection-metric-reader.md` · Từ precision, recall, AP và mAP đề xuất thí nghiệm ưu tiên.
- `outputs/skill-anchor-designer.md` · K-means trên kích thước hộp để chọn anchor theo mức FPN và thống kê độ phủ.

## Bài tập

1. **Dễ.** Viết `box_iou`, đối chiếu `torchvision.ops.box_iou` trên 1.000 cặp hộp ngẫu nhiên. Sai lệch tuyệt đối tối đa dưới `1e-6`.
2. **Vừa.** Đổi MSE trong `yolo_loss` thành CIoU. Trên 100 ảnh tổng hợp, so mAP@0.5:0.95 cuối cùng với cùng số epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)*. Kiểm tra CIoU có cho kết quả tốt hơn không.
3. **Khó.** Suy luận cùng ảnh ở ba độ phân giải, đưa hộp về cùng hệ tọa độ, hợp các dự đoán và chạy NMS một lần cuối. Đo chênh mAP với suy luận một độ phân giải trên tập giữ lại.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Anchor | Kích thước hộp mẫu để dự đoán độ lệch |
| IoU | Diện tích giao chia diện tích hợp |
| NMS | Chọn tham lam theo điểm rồi bỏ hộp trùng |
| Objectness | Điểm có vật cho mỗi ô và anchor |
| Grid stride | Số pixel trên một ô, 416/13 = 32 |
| mAP | AP trung bình theo lớp, COCO còn lấy qua các ngưỡng IoU |
| AP@0.5 | AP với ngưỡng IoU 0,5, dùng trong so sánh kiểu VOC |
| mAP@0.5:0.95 | Thước đo COCO nghiêm hơn dựa trên nhiều ngưỡng |

## Đọc thêm

[YOLOv1: You Only Look Once (Redmon et al., 2016)](https://arxiv.org/abs/1506.02640) · Thiết kế YOLO ban đầu.  
[YOLOv3 (Redmon & Farhadi, 2018)](https://arxiv.org/abs/1804.02767) · Head đa tỉ lệ trong YOLOv3.  
[Ultralytics YOLOv8 docs](https://docs.ultralytics.com) · Định dạng dữ liệu, tăng cường và huấn luyện Ultralytics.  
[The Illustrated Guide to Object Detection (Jonathan Hui)](https://jonathan-hui.medium.com/object-detection-series-24d03a12f904) · So sánh DETR, RetinaNet, FCOS và YOLO.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/transfer-learning) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/semantic-segmentation-unet)
