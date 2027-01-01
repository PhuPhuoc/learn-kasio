---
schema: 1
id: multi-object-tracking
legacyId: phase-04-computer-vision/27-multi-object-tracking
title: Theo dõi nhiều vật thể và bộ nhớ video
order: 27
numLabel: "27"
durationMin: 60
type: Thực hành
language: Python
prereq: Phase 04, bài 06, 08 và 24
summary: Phát hiện cho vị trí từng khung. Theo dõi ghép các phát hiện qua thời
  gian để giữ ID.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/27-multi-object-tracking/docs/en.md
---

## Mục tiêu học tập

- Phân biệt tracking-by-detection và tracker dựa trên query/bộ nhớ, gồm SORT, DeepSORT, ByteTrack, BoT-SORT, SAM 2 và SAM 3.1.
- Tự dựng phép gán IoU + Hungarian.
- Giải thích vì sao bộ nhớ SAM 2 giúp duy trì vật qua che khuất.
- Đọc MOTA, IDF1, HOTA và chọn thước đo phù hợp.

## Vấn đề

Detector tìm vật trong khung $t $. Tracker xác định phát hiện nào là cùng vật ở $ t-1$. Nhờ đó có thể đếm vật qua vạch, theo bóng khi bị che hay kiểm tra xe số 4 ở làn tám giây. Hệ video trong thể thao, giao thông, ảnh y khoa và động vật cần dữ liệu theo chuỗi. Tracker cổ điển có detector, mô hình chuyển động, ghép cặp và vòng đời sinh–cập nhật–mất track. Họ SAM thêm biểu diễn bộ nhớ theo thực thể hoặc dùng chung cho nhiều thực thể.

## Khái niệm

### Tracking-by-detection

```mermaid
flowchart TD
    F["Khung hình mới"] --> D["Detector tạo hộp và điểm"]
    T["Track từ khung trước"] --> P["Dự đoán vị trí"]
    P --> C["Ma trận chi phí IoU hoặc đặc trưng"]
    D --> C
    C --> A["Ghép cặp một-một"]
    A --> U["Cập nhật, tạo hoặc hết hạn track"]
    U --> T
```

SORT dùng Kalman và Hungarian trên IoU. DeepSORT thêm embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* ngoại hình để xử lý giao cắt. ByteTrack ghép cả hộp điểm thấp ở lượt hai. BoT-SORT bổ sung bù chuyển động camera và ngoại hình. StrongSORT và OC-SORT cải tiến cách dự đoán hoặc dùng nhận dạng lại.

### Bộ lọc Kalman

Giữ trạng thái hộp và vận tốc `(x,y,w,h,dx,dy,dw,dh)` cùng hiệp phương sai. Dự đoán theo vận tốc hằng rồi cập nhật với phát hiện ghép. Độ bất định dự đoán cao làm phép cập nhật tin quan sát hơn. Nhờ đó quỹ đạo mượt và track có thể sống qua che khuất ngắn 1–5 khung.

### Thuật toán Hungarian

Trên ma trận *(chú thích: bảng số xếp theo hàng và cột)* $M\times N$ giữa track và detection, tìm phép gán một-một có tổng chi phí nhỏ nhất. Dùng `1-IoU` hoặc âm cosine của embedding, rồi lọc cặp dưới chất lượng tối thiểu. Thuật toán cổ điển có chi phí bậc ba theo cạnh ma trận vuông hóa, có thể dùng `scipy.optimize.linear_sum_assignment`.

### Ý tưởng ByteTrack

Ghép track với detection điểm cao trước. Track chưa ghép được thử lại với detection điểm thấp, thường dùng ngưỡng khác. Điều này cứu vật bị che một phần mà vẫn hạn chế tạo track mới từ hộp yếu.

### Bộ nhớ SAM 2

Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* điểm, hộp hoặc mask ban đầu đưa đặc trưng thực thể vào bộ nhớ. Đặc trưng khung mới attention tới bộ nhớ, decoder trả mặt nạ cùng ID. Ghép cặp được thực hiện ngầm trong attention. Cơ chế này hữu ích khi vật biến mất nhiều khung. Đổi lại, bộ nhớ và thời gian tăng, cần giới hạn ngữ cảnh. Có thể kết hợp prompt văn bản của SAM 3 cho khái niệm mở.

### SAM 3.1 Object Multiplex

Thay vì chạy riêng nhiều bộ nhớ, dùng bộ nhớ chung và query riêng mỗi vật. Với đám đông cùng khái niệm, chia sẻ tính toán giúp theo dõi nhiều vật hiệu quả hơn. Bài gốc nêu ứng dụng đám đông, kho bãi và giao lộ.

### Ba thước đo

- **MOTA** · $1-(FN+FP+\mathrm{IDSW})/GT$, gộp lỗi phát hiện và lỗi ID.
- **IDF1** · Trung bình điều hòa precision và recall theo nhận dạng, hữu ích khi cần giữ đúng ID lâu.
- **HOTA** · Kết hợp độ chính xác phát hiện (DetA) và độ chính xác kết nối (AssA). Dùng để so cân bằng hai loại lỗi.

Phân tích quỹ đạo cần tách lỗi ID khỏi bỏ sót và báo nhầm. HOTA hữu ích cho so sánh tổng thể và IDF1 cho tác vụ nhạy với đổi ID.

![Các hộp ví dụ có kích thước 2 × 2. Chi phí nhỏ tương ứng với độ chồng lấn lớn.](assets/cv3-track-assoc.png)

*Các hộp ví dụ có kích thước 2 × 2. Chi phí nhỏ tương ứng với độ chồng lấn lớn.*

## Thực hành

### Bước 1. Ma trận chi phí IoU

```python
import numpy as np


def bbox_iou(a, b):
    """
    a, b: (N, 4) arrays of [x1, y1, x2, y2].
    Returns (N_a, N_b) IoU matrix.
    """
    ax1, ay1, ax2, ay2 = a[:, 0], a[:, 1], a[:, 2], a[:, 3]
    bx1, by1, bx2, by2 = b[:, 0], b[:, 1], b[:, 2], b[:, 3]
    inter_x1 = np.maximum(ax1[:, None], bx1[None, :])
    inter_y1 = np.maximum(ay1[:, None], by1[None, :])
    inter_x2 = np.minimum(ax2[:, None], bx2[None, :])
    inter_y2 = np.minimum(ay2[:, None], by2[None, :])
    inter = np.clip(inter_x2 - inter_x1, 0, None) * np.clip(inter_y2 - inter_y1, 0, None)
    area_a = (ax2 - ax1) * (ay2 - ay1)
    area_b = (bx2 - bx1) * (by2 - by1)
    union = area_a[:, None] + area_b[None, :] - inter
    return inter / np.clip(union, 1e-8, None)
```

### Bước 2. Tracker kiểu SORT nhỏ

Ví dụ ghép IoU đơn giản. SORT đầy đủ thêm dự đoán Kalman.

```python
from scipy.optimize import linear_sum_assignment


class Track:
    def __init__(self, tid, bbox, frame):
        self.id = tid
        self.bbox = bbox
        self.last_frame = frame
        self.hits = 1

    def update(self, bbox, frame):
        self.bbox = bbox
        self.last_frame = frame
        self.hits += 1


class SimpleTracker:
    def __init__(self, iou_threshold=0.3, max_age=5):
        self.tracks = []
        self.next_id = 1
        self.iou_threshold = iou_threshold
        self.max_age = max_age

    def step(self, detections, frame):
        if not self.tracks:
            for d in detections:
                self.tracks.append(Track(self.next_id, d, frame))
                self.next_id += 1
            return [(t.id, t.bbox) for t in self.tracks]

        track_boxes = np.array([t.bbox for t in self.tracks])
        det_boxes = np.array(detections) if len(detections) else np.empty((0, 4))

        iou = bbox_iou(track_boxes, det_boxes) if len(det_boxes) else np.zeros((len(track_boxes), 0))
        cost = 1 - iou
        cost[iou < self.iou_threshold] = 1e6

        matched_track = set()
        matched_det = set()
        if cost.size > 0:
            row, col = linear_sum_assignment(cost)
            for r, c in zip(row, col):
                if cost[r, c] < 1.0:
                    self.tracks[r].update(det_boxes[c], frame)
                    matched_track.add(r); matched_det.add(c)

        for i, d in enumerate(det_boxes):
            if i not in matched_det:
                self.tracks.append(Track(self.next_id, d, frame))
                self.next_id += 1

        self.tracks = [t for t in self.tracks if frame - t.last_frame <= self.max_age]
        return [(t.id, t.bbox) for t in self.tracks]
```

Hàm nhận detection từng khung và trả ID của track. Có thể mở rộng bằng vận tốc, lượt ghép ByteTrack và đặc trưng ngoại hình.

### Bước 3. Kiểm tra quỹ đạo tổng hợp

```python
def synthetic_frames(num_frames=20, num_objects=3, H=240, W=320, seed=0):
    rng = np.random.default_rng(seed)
    starts = rng.uniform(20, 200, size=(num_objects, 2))
    velocities = rng.uniform(-5, 5, size=(num_objects, 2))
    frames = []
    for f in range(num_frames):
        dets = []
        for i in range(num_objects):
            cx, cy = starts[i] + f * velocities[i]
            dets.append([cx - 10, cy - 10, cx + 10, cy + 10])
        frames.append(dets)
    return frames


tracker = SimpleTracker()
for f, dets in enumerate(synthetic_frames()):
    tracks = tracker.step(dets, f)
```

Ba vật đi thẳng kỳ vọng giữ ID qua cả 20 khung.

### Bước 4. Đếm đổi ID

```python
def count_id_switches(tracks_per_frame, gt_per_frame):
    """
    tracks_per_frame:  list of list of (track_id, bbox)
    gt_per_frame:      list of list of (gt_id, bbox)
    Returns number of ID switches.
    """
    prev_assignment = {}
    switches = 0
    for tracks, gts in zip(tracks_per_frame, gt_per_frame):
        if not tracks or not gts:
            continue
        t_boxes = np.array([b for _, b in tracks])
        g_boxes = np.array([b for _, b in gts])
        iou = bbox_iou(g_boxes, t_boxes)
        for g_idx, (gt_id, _) in enumerate(gts):
            j = iou[g_idx].argmax()
            if iou[g_idx, j] > 0.5:
                t_id = tracks[j][0]
                if gt_id in prev_assignment and prev_assignment[gt_id] != t_id:
                    switches += 1
                prev_assignment[gt_id] = t_id
    return switches
```

Đếm số lần một vật thật đổi track dự đoán. Dùng py-motmetrics hoặc TrackEval cho MOTA, IDF1 và HOTA đầy đủ.

## Áp dụng

Ultralytics có `model.track(source, tracker="bytetrack.yaml")` và BoT-SORT. Supervision có wrapper và chú thích. SAM 2/SAM 3.1 theo dõi qua bộ nhớ. Có thể ghép YOLO hoặc RT-DETR với SORT, OC-SORT hay StrongSORT. Bài gợi ý ByteTrack cho hộp ở 30+ fps, Multiplex cho nhiều vật cùng khái niệm, DeepSORT/StrongSORT khi cần ngoại hình qua che khuất, BoT-SORT hoặc tracker học được cho tương tác thể thao phức tạp.

## Đầu ra của bài

- `outputs/prompt-tracker-picker.md` · Chọn tracker theo cảnh, che khuất và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*.
- `outputs/skill-mot-evaluator.md` · Đánh giá MOTA, IDF1, HOTA theo quỹ đạo thật.

## Bài tập

1. **Dễ.** Chạy tracker tổng hợp với 3, 10 và 30 vật. Báo số đổi ID và tìm khi chỉ ghép IoU bắt đầu lỗi.
2. **Vừa.** Thêm dự đoán Kalman vận tốc hằng trước phép ghép. Đo số đổi ID khi che 2–3 khung và so với bản chỉ dùng IoU.
3. **Khó.** Bọc SAM 2 qua transformers thành backend khác. So với SimpleTracker trên clip đám đông 30 giây. Gán tay ID thật cho năm người nổi bật và đếm số lần đổi ID.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Tracking-by-detection | Phát hiện từng khung rồi ghép theo IoU hoặc ngoại hình |
| Kalman | Dự đoán tuyến tính kèm độ bất định |
| Hungarian | Tìm ghép hai phía có tổng chi phí nhỏ nhất |
| ByteTrack | Ghép lượt hai với hộp độ tin cậy thấp |
| DeepSORT | SORT cộng đặc trưng ReID |
| Memory bank | Đặc trưng thực thể qua nhiều khung để attention |
| Object Multiplex | Bộ nhớ chung với query riêng cho từng thực thể |
| HOTA | Chỉ số kết hợp chất lượng phát hiện và liên kết |

## Đọc thêm

[SORT (Bewley et al., 2016)](https://arxiv.org/abs/1602.00763) · Tracking-by-detection tối giản.  
[DeepSORT (Wojke et al., 2017)](https://arxiv.org/abs/1703.07402) · Thêm đặc trưng ngoại hình.  
[ByteTrack (Zhang et al., 2022)](https://arxiv.org/abs/2110.06864) · Ghép lượt hai dùng hộp điểm thấp.  
[BoT-SORT (Aharon et al., 2022)](https://arxiv.org/abs/2206.14651) · Bù chuyển động camera.  
[HOTA (Luiten et al., 2020)](https://arxiv.org/abs/2009.07736) · Tách đánh giá phát hiện và liên kết.  
[SAM 2 video segmentation (Meta, 2024)](https://ai.meta.com/sam2/) · Theo dõi video bằng bộ nhớ.  
[SAM 3.1 Object Multiplex (Meta, March 2026)](https://ai.meta.com/blog/segment-anything-model-3/)

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/monocular-depth) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/world-models-video-diffusion)
