---
schema: 1
id: sam3-open-vocab-segmentation
legacyId: phase-04-computer-vision/24-sam3-open-vocab-segmentation
title: SAM 3 và phân đoạn từ vựng mở
order: 24
numLabel: "24"
durationMin: 60
type: Sử dụng và thực hành
language: Python
prereq: Phase 04, bài 07, 08 và 18
summary: Đưa ảnh và một mô tả khái niệm, mô hình trả mặt nạ của mọi đối tượng phù hợp.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/24-sam3-open-vocab-segmentation/docs/en.md
---

## Mục tiêu học tập

- Phân biệt SAM nhận điểm/hộp, Grounded SAM nối detector và SAM 3 nhận khái niệm trực tiếp.
- Giải thích backbone chung, detector, tracker có bộ nhớ, presence head và việc tách hai head.
- Dùng tích hợp transformers để phát hiện, phân đoạn và theo dõi theo prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*.
- Chọn SAM 3, Grounded SAM 2, YOLO-World hay SAM-MI theo độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, khái niệm và đích triển khai.

## Vấn đề

SAM 2023 nhận điểm hoặc hộp cho từng đối tượng. Muốn tìm mọi quả cam theo chữ, Grounded SAM dùng detector như Grounding DINO lấy hộp rồi SAM tạo mask, nên sai sót detector có thể truyền sang khâu sau. SAM 3 (Meta, 11/2025) nhận cụm danh từ hoặc ảnh mẫu, trả các mặt nạ và ID phù hợp. Tác vụ này gọi là Promptable Concept Segmentation (PCS). Bản cập nhật Object Multiplex của SAM 3.1 dùng chung bộ nhớ khi theo dõi nhiều vật.

## Khái niệm

### Ba thế hệ

```mermaid
flowchart TD
    A["SAM: điểm hoặc hộp"] --> B["Mặt nạ vật được chỉ"]
    C["Grounded SAM: văn bản"] --> D["Detector mở tìm hộp"]
    D --> B
    E["SAM 3: khái niệm hoặc ảnh mẫu"] --> F["Các mặt nạ phù hợp và ID"]
```

### Phân đoạn theo khái niệm

Prompt có thể là “xe buýt trường học màu vàng”, “ô đỏ sọc” hay “tay cầm cốc”, hoặc một ảnh mẫu. Mô hình trả nhiều thực thể cùng lúc từ một prompt, với ID riêng. Từ vựng mở cho phép mô tả lớp mới bằng ngôn ngữ tự nhiên.

### Các khối kiến trúc

ViT chung cung cấp đặc trưng cho detector ảnh và tracker video. Presence head kiểm tra sự có mặt của khái niệm riêng khỏi việc định vị, giúp giảm báo nhầm khi vật vắng. Detector và tracker có head riêng. Bộ nhớ lưu đặc trưng thực thể qua các khung theo hướng SAM 2.

### Huấn luyện quy mô lớn

Bài gốc nêu khoảng bốn triệu khái niệm, chú thích và sửa lặp bằng AI kèm rà soát con người. Benchmark SA-CO có khoảng 270.000 khái niệm, gấp khoảng 50 lần các mốc trước theo bài. Kết quả được dẫn khoảng 75–80% mức con người và gấp đôi các hệ PCS ảnh/video trước đó theo phép đo của tác giả.

### SAM 3.1 Object Multiplex

Bản tháng 3/2026 dùng bộ nhớ chung với truy vấn riêng từng vật, thay vì một bộ nhớ cho mỗi đối tượng. Mục tiêu là theo dõi nhiều thực thể của cùng khái niệm hiệu quả hơn.

### Khi vẫn dùng Grounded SAM

Pipeline mô-đun hữu ích khi cần thay detector như DINO-X hoặc Florence-2, điều khiển ngưỡng riêng, làm thí nghiệm bóc tách hoặc khi điều khoản checkpoint SAM 3 không phù hợp. Tích hợp SAM 3 thuận tiện nếu một model đáp ứng cả phát hiện, mask và tracker.

### YOLO-World và SAM 3

YOLO-World ưu tiên hộp từ vựng mở ở fps cao. SAM 3 cung cấp mask và tracking với đầu ra giàu hơn. Chọn theo nhu cầu hộp hay mặt nạ và dữ liệu thời gian.

### SAM-MI

Mask Injection chọn ít điểm prompt để giảm số lượt decoder, tổng hợp các mặt nạ thô và tái dùng đặc trưng mask đã tính. Bài báo được tóm tắt với mức giảm 96% lượt decoder và tăng tốc khoảng 1,6 lần trên benchmark so với Grounded-SAM.

### Định dạng đầu ra

Có thể chuẩn hóa hộp, nhãn, điểm, mask và ID sang một hợp đồng chung. Với backend chỉ trả hộp, mask hoặc ID là trường tùy chọn.

![Một prompt trả hai mặt nạ có ID riêng, bỏ các vật có màu hoặc hình dạng không khớp.](assets/cv3-open-vocab.png)

*Một prompt trả hai mặt nạ có ID riêng, bỏ các vật có màu hoặc hình dạng không khớp.*

## Thực hành

### Bước 1. Tạo prompt

```python
def split_concepts(sentence):
    """
    Heuristic splitter for multi-concept prompts.
    Returns list of short noun phrases.
    """
    for sep in [",", ";", "and", "or", "&"]:
        if sep in sentence:
            parts = [p.strip() for p in sentence.replace("and ", ",").split(",")]
            return [p for p in parts if p]
    return [sentence.strip()]

print(split_concepts("cats, dogs and balloons"))
```

Tách một yêu cầu thành các khái niệm riêng rồi lặp hoặc gom batch *(chú thích: nhóm mẫu xử lý cùng lúc)* theo API.

### Bước 2. Hậu xử lý

```python
from dataclasses import dataclass
from typing import List

@dataclass
class ConceptDetection:
    concept: str
    instance_id: int
    box: tuple          # (x1, y1, x2, y2)
    score: float
    mask_rle: str       # run-length encoded


def rle_encode(binary_mask):
    flat = binary_mask.flatten().astype("uint8")
    runs = []
    prev, count = flat[0], 0
    for v in flat:
        if v == prev:
            count += 1
        else:
            runs.append((int(prev), count))
            prev, count = v, 1
    runs.append((int(prev), count))
    return ";".join(f"{v}x{c}" for v, c in runs)
```

Chuẩn hóa theo hợp đồng bài 16. RLE giúp payload gọn khi mặt nạ nhiều và lớn.

### Bước 3. Giao diện phân đoạn chung

```python
from abc import ABC, abstractmethod
import numpy as np

class OpenVocabSeg(ABC):
    @abstractmethod
    def detect(self, image: np.ndarray, concept: str) -> List[ConceptDetection]:
        ...


class StubOpenVocabSeg(OpenVocabSeg):
    """
    Deterministic stub used for pipeline testing when real models are not loaded.
    """
    def detect(self, image, concept):
        h, w = image.shape[:2]
        return [
            ConceptDetection(
                concept=concept,
                instance_id=0,
                box=(w * 0.2, h * 0.3, w * 0.5, h * 0.8),
                score=0.89,
                mask_rle="0x100;1x50;0x200",
            ),
            ConceptDetection(
                concept=concept,
                instance_id=1,
                box=(w * 0.55, h * 0.25, w * 0.85, h * 0.75),
                score=0.74,
                mask_rle="0x80;1x40;0x220",
            ),
        ]
```

Các backend SAM 3, Grounded SAM 2 hoặc YOLO-World + SAM 2 dùng một phương thức chung. Backend thật có thể bọc `Sam3Model` và `Sam3Processor`.

### Bước 4. Ví dụ Hugging Face

```python
from transformers import Sam3Processor, Sam3Model
import torch

processor = Sam3Processor.from_pretrained("facebook/sam3")
model = Sam3Model.from_pretrained("facebook/sam3").eval()

inputs = processor(images=pil_image, return_tensors="pt")
inputs = processor.set_text_prompt(inputs, "yellow school bus")

with torch.no_grad():
    outputs = model(**inputs)

masks = processor.post_process_masks(
    outputs.masks, inputs.original_sizes, inputs.reshaped_input_sizes
)
boxes = outputs.boxes
scores = outputs.scores
```

Một prompt trả mọi kết quả phù hợp trong một lần gọi theo ví dụ.

### Bước 5. Đo khi đổi Grounded SAM 2 sang SAM 3

SAM 3 bỏ lượt detector riêng nhưng bản thân mạng nặng hơn, nên đo độ trễ thực tế. Theo mô tả bài, SAM 3 tốt hơn với khái niệm hiếm hoặc kết hợp nhiều thuộc tính, còn nhãn phổ biến có thể tương đương. Grounded SAM 2 linh hoạt khi thay detector và ngưỡng.

## Áp dụng

Dùng SAM 3 + CVAT để gợi ý nhãn và để người rà lại. Dùng Object Multiplex cho video nhiều vật. Robot có thể định vị đối tượng bằng câu ngắn. Với ảnh y khoa, cần checkpoint phù hợp dữ liệu và quyền truy cập. Ví dụ Ultralytics:

```python
from ultralytics import SAM

model = SAM("sam3.pt")
results = model(image_path, prompts="yellow school bus")
```

## Đầu ra của bài

- `outputs/prompt-open-vocab-stack-picker.md` · Chọn pipeline theo độ trễ, độ khó khái niệm và điều khoản.
- `outputs/skill-concept-prompt-designer.md` · Tách, phân giải và chuẩn hóa prompt khái niệm.

## Bài tập

1. **Dễ.** Chạy SAM 3 trên 10 ảnh với prompt tự chọn. So với SAM 2 + Grounding DINO 1.5 trên cùng ảnh và báo khái niệm mỗi bên bỏ sót.
2. **Vừa.** Dựng UI chọn/bỏ bằng click. Văn bản lấy ứng viên, click lọc đối tượng dương, xuất tập kết quả JSON.
3. **Khó.** Tinh chỉnh trên năm loại linh kiện hoặc khái niệm tùy chọn, mỗi loại 20 ảnh có nhãn. So với zero-shot trên cùng tập kiểm thử bằng mask IoU.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Phân đoạn từ vựng mở | Tạo mặt nạ theo mô tả ngôn ngữ |
| PCS | Phân đoạn mọi thực thể khớp khái niệm |
| Concept prompt | Cụm danh từ ngắn hoặc ảnh mẫu |
| Presence head | Dự đoán khái niệm có tồn tại trong ảnh |
| SA-CO | Benchmark khái niệm của SAM 3 |
| Object Multiplex | Bộ nhớ dùng chung để theo dõi nhiều vật |
| Grounded SAM 2 | Detector từ vựng mở nối SAM 2 |
| SAM-MI | Mask Injection giảm công đoạn decoder |

## Đọc thêm

[SAM 3: Segment Anything with Concepts (arXiv 2511.16719)](https://arxiv.org/abs/2511.16719)  
[SAM 3.1 Object Multiplex (Meta AI, March 2026)](https://ai.meta.com/blog/segment-anything-model-3/)  
[SAM 3 model page on Hugging Face](https://huggingface.co/facebook/sam3)  
[Grounded SAM 2 tutorial (PyImageSearch)](https://pyimagesearch.com/2026/01/19/grounded-sam-2-from-open-set-detection-to-segmentation-and-tracking/)  
[Ultralytics SAM 3 docs](https://docs.ultralytics.com/models/sam-3/)  
[SAM3-I: Instruction-aware SAM (arXiv 2512.04585)](https://arxiv.org/abs/2512.04585)

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/diffusion-transformers-rectified-flow) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/vision-language-models)
