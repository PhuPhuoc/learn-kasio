---
schema: 1
id: vision-pipeline-capstone
legacyId: phase-04-computer-vision/16-vision-pipeline-capstone
title: Dự án tổng hợp — Xây dựng pipeline thị giác
order: 16
numLabel: "16"
durationMin: 120
type: Thực hành
language: Python
prereq: Phase 04, bài 01–15
summary: Một sản phẩm thị giác là chuỗi mô hình và quy tắc ghép với nhau bằng
  hợp đồng dữ liệu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/16-vision-pipeline-capstone/docs/en.md
---

## Mục tiêu học tập

- Thiết kế pipeline phát hiện, phân loại và trả JSON có cấu trúc, xử lý từng nhánh lỗi.
- Ghép detector YOLO hoặc Mask R-CNN, classifier ConvNeXt-Tiny và schema Pydantic.
- Benchmark đầu cuối để tìm nút thắt, thường bắt đầu ở tiền xử lý và detector.
- Dựng dịch vụ FastAPI tối giản nhận ảnh rồi trả kết quả phát hiện kèm phân loại.

## Vấn đề

Kiểm kê kệ hàng có thể cần detector, classifier sản phẩm và OCR giá. Xe tự hành ghép phát hiện 2D/3D, phân đoạn, theo dõi và lập kế hoạch. Sàng lọc ảnh y khoa ghép phân đoạn, phân loại vùng và giao diện chuyên gia. Mỗi phép đổi tọa độ, chuẩn hóa hay đổi cỡ mặt nạ có thể tạo lỗi âm thầm. Bài này dựng khung tối thiểu gồm phát hiện, phân loại, đầu ra có cấu trúc và tầng phục vụ. Có thể đổi detector hoặc thêm OCR, mask và tracker mà giữ hợp đồng giữa các khâu.

## Khái niệm

### Pipeline

```mermaid
flowchart TD
    R["HTTP nhận dữ liệu ảnh"] --> D["Giải mã và tiền xử lý"]
    D --> M["Detector YOLO hoặc Mask R-CNN"]
    M --> C["Cắt và đổi cỡ theo hộp"]
    C --> F["ConvNeXt-Tiny phân loại từng crop"]
    F --> A["Ghép thông tin phát hiện và lớp"]
    A --> S["Kiểm tra schema Pydantic"]
    S --> J["Trả JSON"]
    D -.->|"Ảnh hỏng"| E["Trả mã lỗi rõ ràng"]
```

Hai lượt mô hình tốn tính toán. Các bước còn lại thường chứa lỗi tích hợp.

### Hợp đồng dữ liệu Pydantic

Mỗi ranh giới có kiểu dữ liệu rõ ràng.

```
Detection(
    box: tuple[float, float, float, float],   # (x1, y1, x2, y2), absolute pixels
    score: float,                              # [0, 1]
    class_id: int,                             # from detector's label map
    mask_rle: Optional[str],                   # RLE string if present
)
PipelineResult(
    image_id: str,
    detections: list[Detection],
    classifications: list[Classification],
    inference_ms: float,
)
```

Ví dụ hợp đồng dùng hộp tọa độ tuyệt đối `(x1,y1,x2,y2)`, điểm [0,1], ID lớp và mask RLE tùy chọn. Nếu detector trả `(cx,cy,w,h)`, cần validator về thứ tự hoặc quy ước tọa độ để báo lỗi tại biên. Kiểu tuple bốn số riêng lẻ chưa phân biệt được hai quy ước.

### Độ trễ nằm ở đâu?

Tiền xử lý JPEG, màu và resize tốn CPU. Detector có thể chiếm 70–90% thời gian GPU. NMS và RLE có thể rẻ trên GPU nhưng tốn CPU. Đo trên cấu hình thật để xếp thứ tự ưu tiên.

### Các dạng lỗi

- Không phát hiện được vật · trả danh sách rỗng và ghi log.
- Hộp ra ngoài ảnh · cắt biên trước khi crop.
- Crop quá nhỏ · bỏ qua phân loại theo ngưỡng tối thiểu.
- Ảnh tải lên hỏng · trả 400 kèm mã cụ thể.
- Nạp mô hình lỗi · báo ngay lúc khởi động dịch vụ.

Dùng mã theo tình huống để bên gọi biết cách xử lý.

### Gom batch

Có thể gom yêu cầu đến trong khoảng 20 ms, cùng phát hiện/phân loại rồi tách kết quả. Thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* tăng nhưng thời gian đợi cũng tăng. TorchServe và Triton có hỗ trợ batching. Dịch vụ nhỏ với tải ổn định có thể tự viết bộ microbatch.

![Giữ cùng hệ tọa độ pixel và kiểm tra hợp đồng dữ liệu trước khi trả JSON.](assets/v4-vision-pipeline.png)

*Giữ cùng hệ tọa độ pixel và kiểm tra hợp đồng dữ liệu trước khi trả JSON.*

## Thực hành

### Bước 1. Định nghĩa hợp đồng

```python
from pydantic import BaseModel, Field
from typing import List, Optional, Tuple

class Detection(BaseModel):
    box: Tuple[float, float, float, float]
    score: float = Field(ge=0, le=1)
    class_id: int = Field(ge=0)
    mask_rle: Optional[str] = None


class Classification(BaseModel):
    detection_index: int
    class_id: int
    class_name: str
    score: float = Field(ge=0, le=1)


class PipelineResult(BaseModel):
    image_id: str
    detections: List[Detection]
    classifications: List[Classification]
    inference_ms: float
```

Dùng kiểu dữ liệu để thấy lỗi trước khi chuyển sang tầng tiếp theo.

### Bước 2. Lớp Pipeline tối giản

```python
import time
import numpy as np
import torch
from PIL import Image

class VisionPipeline:
    def __init__(self, detector, classifier, class_names,
                 device="cpu", min_crop=32):
        self.detector = detector.to(device).eval()
        self.classifier = classifier.to(device).eval()
        self.class_names = class_names
        self.device = device
        self.min_crop = min_crop

    def preprocess(self, image):
        """
        image: PIL.Image or np.ndarray (H, W, 3) uint8
        returns: CHW float tensor on device
        """
        if isinstance(image, Image.Image):
            image = np.asarray(image.convert("RGB"))
        tensor = torch.from_numpy(image).permute(2, 0, 1).float() / 255.0
        return tensor.to(self.device)

    @torch.no_grad()
    def detect(self, image_tensor):
        return self.detector([image_tensor])[0]

    @torch.no_grad()
    def classify(self, crops):
        if len(crops) == 0:
            return []
        batch = torch.stack(crops).to(self.device)
        logits = self.classifier(batch)
        probs = logits.softmax(-1)
        scores, cls = probs.max(-1)
        return list(zip(cls.tolist(), scores.tolist()))

    def run(self, image, image_id="anonymous"):
        t0 = time.perf_counter()
        tensor = self.preprocess(image)
        det = self.detect(tensor)

        crops = []
        detections = []
        valid_indices = []
        for i, (box, score, cls) in enumerate(zip(det["boxes"], det["scores"], det["labels"])):
            x1, y1, x2, y2 = [max(0, int(b)) for b in box.tolist()]
            x2 = min(x2, tensor.shape[-1])
            y2 = min(y2, tensor.shape[-2])
            detections.append(Detection(
                box=(x1, y1, x2, y2),
                score=float(score),
                class_id=int(cls),
            ))
            if (x2 - x1) < self.min_crop or (y2 - y1) < self.min_crop:
                continue
            crop = tensor[:, y1:y2, x1:x2]
            crop = torch.nn.functional.interpolate(
                crop.unsqueeze(0),
                size=(224, 224),
                mode="bilinear",
                align_corners=False,
            )[0]
            crops.append(crop)
            valid_indices.append(i)

        class_preds = self.classify(crops)

        classifications = []
        for valid_idx, (cls_id, cls_score) in zip(valid_indices, class_preds):
            classifications.append(Classification(
                detection_index=valid_idx,
                class_id=int(cls_id),
                class_name=self.class_names[cls_id],
                score=float(cls_score),
            ))

        return PipelineResult(
            image_id=image_id,
            detections=detections,
            classifications=classifications,
            inference_ms=(time.perf_counter() - t0) * 1000,
        )
```

Mỗi điểm nối có hợp đồng, mỗi lỗi có quyết định xử lý.

### Bước 3. Ghép detector và classifier

```python
from torchvision.models.detection import maskrcnn_resnet50_fpn_v2
from torchvision.models import convnext_tiny

# Use ImageNet-pretrained weights for a realistic pipeline without training
detector = maskrcnn_resnet50_fpn_v2(weights="DEFAULT")
classifier = convnext_tiny(weights="DEFAULT")
class_names = [f"imagenet_class_{i}" for i in range(1000)]

pipe = VisionPipeline(detector, classifier, class_names)

# Smoke test with a synthetic image
test_image = (np.random.rand(400, 600, 3) * 255).astype(np.uint8)
result = pipe.run(test_image, image_id="demo")
print(result.model_dump_json(indent=2)[:500])
```

### Bước 4. Dịch vụ FastAPI

```python
from fastapi import FastAPI, UploadFile, HTTPException
from io import BytesIO

app = FastAPI()
pipe = None  # initialised on startup

@app.on_event("startup")
def load():
    global pipe
    detector = maskrcnn_resnet50_fpn_v2(weights="DEFAULT").eval()
    classifier = convnext_tiny(weights="DEFAULT").eval()
    pipe = VisionPipeline(detector, classifier, class_names=[f"c{i}" for i in range(1000)])

@app.post("/detect")
async def detect_endpoint(file: UploadFile):
    if file.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=400, detail="unsupported image type")
    data = await file.read()
    try:
        img = Image.open(BytesIO(data)).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="cannot decode image")
    result = pipe.run(img, image_id=file.filename or "upload")
    return result.model_dump()
```

Chạy `uvicorn main:app --host 0.0.0.0 --port 8000`. Thử bằng `curl -F 'file=@dog.jpg' http://localhost:8000/detect`.

### Bước 5. Đo toàn pipeline

```python
import time

def benchmark(pipe, num_runs=20, image_size=(400, 600)):
    img = (np.random.rand(*image_size, 3) * 255).astype(np.uint8)
    pipe.run(img)  # warm up

    stages = {"preprocess": [], "detect": [], "classify": [], "total": []}
    for _ in range(num_runs):
        t0 = time.perf_counter()
        tensor = pipe.preprocess(img)
        t1 = time.perf_counter()
        det = pipe.detect(tensor)
        t2 = time.perf_counter()
        crops = []
        for box in det["boxes"]:
            x1, y1, x2, y2 = [max(0, int(b)) for b in box.tolist()]
            x2 = min(x2, tensor.shape[-1])
            y2 = min(y2, tensor.shape[-2])
            if (x2 - x1) >= pipe.min_crop and (y2 - y1) >= pipe.min_crop:
                crop = tensor[:, y1:y2, x1:x2]
                crop = torch.nn.functional.interpolate(
                    crop.unsqueeze(0), size=(224, 224), mode="bilinear", align_corners=False
                )[0]
                crops.append(crop)
        pipe.classify(crops)
        t3 = time.perf_counter()
        stages["preprocess"].append((t1 - t0) * 1000)
        stages["detect"].append((t2 - t1) * 1000)
        stages["classify"].append((t3 - t2) * 1000)
        stages["total"].append((t3 - t0) * 1000)

    for stage, times in stages.items():
        times.sort()
        print(f"{stage:12s}  p50={times[len(times)//2]:7.1f} ms  p95={times[int(len(times)*0.95)]:7.1f} ms")
```

Mốc minh họa trên CPU: tiền xử lý khoảng 3 ms, phát hiện 300–500 ms, phân loại 20–40 ms, tổng 350–550 ms. Trên GPU phát hiện có thể còn 20–40 ms và các khâu khác chiếm tỉ lệ lớn hơn.

## Áp dụng

- **Phiên bản mô hình** · Ghi tên và hash trọng số cùng kết quả.
- **Trace ID từng yêu cầu** · Ghi thời gian theo khâu để truy chậm trễ.
- **Đường dự phòng** · Nếu classifier hết hạn, có thể trả hộp trước.
- **Bộ lọc đầu ra** · Kiểm tra nội dung và thông tin cá nhân trước khi trả.
- **Endpoint batch *(chú thích: nhóm mẫu xử lý cùng lúc)*** · `/detect_batch` nhận danh sách URL ảnh để xử lý lô.

TorchServe, Triton Inference *(chú thích: chạy mô hình đã huấn luyện để dự đoán/sinh kết quả)* Server và BentoML cung cấp batching, phiên bản, chỉ số và health check. FastAPI trực tiếp phù hợp bản thử hay quy mô nhỏ.

## Đầu ra của bài

- `outputs/prompt-vision-service-shape-reviewer.md` · Rà vi phạm hợp đồng và hình dạng phản hồi.
- `outputs/skill-pipeline-budget-planner.md` · Chia ngân sách thời gian cho mỗi khâu và chỉ ra nút thắt dự kiến.

## Bài tập

1. **Dễ.** Chạy 10 ảnh từ tập mở. Báo thời gian trung bình mỗi khâu và phân bố số phát hiện trên mỗi ảnh.
2. **Vừa.** Thêm mask vào `Detection` và mã hóa RLE. Xác minh JSON dưới 1 MB kể cả ảnh có 10 vật.
3. **Khó.** Thêm microbatch trước classifier, đợi tối đa 10 ms để gom crop, phân loại với một lượt GPU và trả riêng kết quả. Đo mức tăng thông lượng và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* cộng thêm ở tải 5 yêu cầu đồng thời mỗi giây theo thiết lập bài.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Pipeline | Chuỗi tiền xử lý, suy luận, hậu xử lý có giao diện định kiểu |
| Hợp đồng dữ liệu | Schema Pydantic hoặc dataclass tại ranh giới |
| Tiền xử lý | Giải mã, đổi màu, kích thước và chuẩn hóa |
| Hậu xử lý | NMS, đổi cỡ mask, đặt ngưỡng, RLE |
| Microbatcher | Gom trong một cửa sổ rồi chạy chung một lượt |
| Trace ID | ID theo yêu cầu, ghi xuyên qua các bước |
| Mã lỗi | Mã xác định loại lỗi để bên gọi xử lý |
| Health check | Điểm kiểm tra dịch vụ có sẵn sàng nhận giao thông |

## Đọc thêm

[Full Stack Deep Learning — Deploying Models](https://fullstackdeeplearning.com/course/2022/lecture-5-deployment/) · Tổng quan triển khai ML.  
[BentoML docs](https://docs.bentoml.com) · Phục vụ có batching, phiên bản và chỉ số.  
[torchserve docs](https://pytorch.org/serve/) · Tài liệu TorchServe.  
[NVIDIA Triton Inference Server](https://developer.nvidia.com/triton-inference-server) · Triton cho thông lượng cao và nhiều mô hình.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/real-time-edge) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/self-supervised-vision)
