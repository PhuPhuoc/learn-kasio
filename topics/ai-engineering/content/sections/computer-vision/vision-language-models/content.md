---
schema: 1
id: vision-language-models
legacyId: phase-04-computer-vision/25-vision-language-models
title: Mô hình thị giác–ngôn ngữ — ViT, MLP và LLM
order: 25
numLabel: "25"
durationMin: 75
type: Lý thuyết và sử dụng
language: Python
prereq: Phase 04, bài 14 và 18, Phase 07, bài 02
summary: Encoder ảnh tạo token. MLP chiếu token vào không gian nhúng của LLM. Mô
  hình ngôn ngữ đọc chúng cùng câu hỏi rồi sinh câu trả lời.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/25-vision-language-models/docs/en.md
---

## Mục tiêu học tập

- Giải thích ViT, projector và LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* trong VLM.
- So Qwen3-VL, InternVL3.5, LLaVA-Next và GLM-4.6V theo cỡ, ngữ cảnh và thước đo.
- Giải thích DeepStack đưa đặc trưng từ nhiều độ sâu vào căn chỉnh ảnh–chữ.
- Đo tín hiệu lỗi xuyên phương thức CMER và dùng kết quả để chọn đầu ra cần rà.

## Vấn đề

CLIP xếp hạng độ tương tự nên hữu ích cho phân loại và truy hồi. Để trả lời “có bao nhiêu xe đỏ?”, VLM ghép encoder ảnh với mô hình sinh ngôn ngữ. Các họ Qwen3-VL, InternVL3.5, LLaVA-Next và GLM-4.6V khác nhau ở encoder, projector, LLM, bộ dữ liệu và công thức căn chỉnh. Bài gốc dẫn MMMU, MMBench, DocVQA, ChartQA, MathVista và OSWorld để so theo tác vụ. Một mốc thắng trên benchmark chưa thay thế phép thử trên dữ liệu đích.

## Khái niệm

### Kiến trúc ViT–MLP–LLM

```mermaid
flowchart TD
    I["Ảnh"] --> V["ViT tạo token patch"]
    V --> P["Projector đổi chiều nhúng"]
    Q["Câu hỏi"] --> T["Tokenizer"]
    P --> L["LLM đọc token ảnh và chữ"]
    T --> L
    L --> A["Sinh câu trả lời"]
```

Encoder thường dùng ViT họ CLIP, SigLIP, DINOv3 hoặc encoder riêng. Projector dùng MLP 2–4 tầng hay Q-former để đổi chiều. Decoder-only LLM như Qwen3, Llama, Mistral, GLM hoặc InternLM nhận chuỗi đã ghép. Có thể huấn luyện cả ba phần. Bước căn chỉnh ban đầu thường đóng băng ViT và LLM rồi chỉ học cầu nối.

### DeepStack

Thay vì chỉ dùng tầng cuối ViT, Qwen3-VL lấy đặc trưng từ nhiều mức. Tầng sâu giàu ngữ nghĩa. Tầng nông giữ vị trí và kết cấu. Kết hợp hai loại giúp liên kết “vật gì” với “ở đâu”.

### Ba giai đoạn huấn luyện

1. **Căn chỉnh.** Đóng ViT và LLM, học projector trên cặp ảnh–caption.
2. **Tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)*.** Có thể mở toàn mạng trên dữ liệu ảnh–chữ xen kẽ, bài nêu quy mô 500 triệu cặp trở lên.
3. **Tinh chỉnh chỉ dẫn.** Dùng bộ ba ảnh, câu hỏi, câu trả lời để học hội thoại và định dạng. LoRA theo miền thường áp dụng ở đây.

### So sánh họ mô hình

| Mô hình | Số tham số theo bài | Encoder và LLM | Ngữ cảnh theo mốc bài | Điểm mạnh được nêu |
| --- | --- | --- | --- | --- |
| Qwen3-VL-235B-A22B | 235B, 22B kích hoạt | ViT riêng + DeepStack, Qwen3 | 256K | Đa tác vụ và GUI |
| Qwen3-VL-30B-A3B | 30B, 3B kích hoạt | ViT riêng + DeepStack, Qwen3 | 256K | MoE nhỏ hơn |
| Qwen3-VL-8B | 8B dense | ViT riêng, Qwen3 | Xem cấu hình checkpoint | Bản dense gọn |
| InternVL3.5-38B | 38B | InternViT, backbone ngôn ngữ theo bản | 128K | MMBench, MMVet |
| InternVL3.5-241B-A28B | 241B, 28B kích hoạt | InternViT, Qwen3 | 128K | Năng lực đa phương thức quy mô lớn |
| LLaVA-Next 72B | 72B | SigLIP hoặc họ encoder tùy bản, backbone LLM tùy checkpoint | 32K | Hệ sinh thái mở, dễ thử tinh chỉnh |
| GLM-4.6V | Cỡ lớn theo bài | Encoder riêng, GLM | Xem cấu hình checkpoint | OCR và tài liệu |
| MiniCPM-V-2.6 | Khoảng 8B | SigLIP, MiniCPM | 32K | Thiết lập gọn hơn |

### Tác tử thị giác

OSWorld đánh giá tác tử trong giao diện desktop/web. VLM đọc screenshot, dự đoán hành động click, gõ hoặc cuộn, công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* thực thi và trả trạng thái mới. Qwen3-VL là họ được bài nêu cho dạng tác vụ đó.

### Thời gian và RoPE

Video cần dấu thời gian. Bài mô tả tiến triển từ rotary embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* thời gian đến chèn token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* thời gian tường minh, như `<timestamp 00:32>` xen giữa các frame, để mô hình đọc quan hệ trước sau.

### Lỗi căn chỉnh

Cặp ảnh–chữ thu thập trên web có thể mô tả điều không thấy trong ảnh. Bài nêu mốc 12% trong một tập, và rủi ro là VLM bịa thêm vật, đọc sai số hoặc quan hệ. CMER là chỉ số đại diện được đề xuất để theo dõi.

CMER là tỉ lệ đầu ra có độ tin cậy văn bản cao trong khi một bộ so ảnh–chữ kiểu CLIP cho điểm tương tự thấp. Báo cáo nêu mức giảm lỗi khoảng 35% trong một triển khai khi chuyển các trường hợp đáng ngờ cho người rà. Chỉ số là tín hiệu lọc, nên hiệu chuẩn trên dữ liệu thật trước khi đặt ngưỡng.

### LoRA và QLoRA

Có thể dùng hạng 16–64 trên attention và projector, hoặc QLoRA với trọng số gốc 4 bit. Bài nêu mốc 5.000–50.000 ví dụ, 2–10 giờ và chi phí 100–5.000 USD tùy cấu hình. Bộ nhớ thực tế phụ thuộc cỡ mạng, chiều ngữ cảnh, batch *(chú thích: nhóm mẫu xử lý cùng lúc)* và GPU.

### Suy luận không gian còn khó

Bài gốc nêu khoảng 50–60% ở một số bài trái–phải, trên–dưới, đếm và khoảng cách. Kiểm chứng riêng cho yêu cầu không gian chính xác. Có thể dùng detector cùng hậu xử lý hình học, mô hình depth hoặc pose chuyên biệt.

![Projector đổi chiều token ảnh để ghép với token câu hỏi trong cùng luồng đầu vào.](assets/v4-vlm-projector.png)

*Projector đổi chiều token ảnh để ghép với token câu hỏi trong cùng luồng đầu vào.*

## Thực hành

### Bước 1. Projector

```python
import torch
import torch.nn as nn


class Projector(nn.Module):
    def __init__(self, vit_dim=768, llm_dim=4096, hidden=4096):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(vit_dim, hidden),
            nn.GELU(),
            nn.Linear(hidden, llm_dim),
        )

    def forward(self, x):
        return self.net(x)
```

MLP GELU nhận `(N_patches,d_vit)` và trả `(N_patches,d_llm)` để mỗi hàng vào chuỗi như một token.

### Bước 2. Ghép ViT–MLP–LLM

```python
class MinimalVLM(nn.Module):
    def __init__(self, vit, projector, llm, image_token_id):
        super().__init__()
        self.vit = vit
        self.projector = projector
        self.llm = llm
        self.image_token_id = image_token_id  # placeholder token in text prompt

    def forward(self, image, input_ids, attention_mask):
        # 1. vision features
        vision_tokens = self.vit(image)                     # (B, N_patches, d_vit)
        vision_embeds = self.projector(vision_tokens)       # (B, N_patches, d_llm)

        # 2. text embeddings
        text_embeds = self.llm.get_input_embeddings()(input_ids)  # (B, M, d_llm)

        # 3. replace image placeholder tokens with vision embeds
        merged = self._merge(text_embeds, vision_embeds, input_ids)

        # 4. run LLM
        return self.llm(inputs_embeds=merged, attention_mask=attention_mask)

    def _merge(self, text_embeds, vision_embeds, input_ids):
        out = text_embeds.clone()
        expected = vision_embeds.size(1)
        for b in range(input_ids.size(0)):
            positions = (input_ids[b] == self.image_token_id).nonzero(as_tuple=True)[0]
            if len(positions) != expected:
                raise ValueError(
                    f"batch item {b} has {len(positions)} image tokens but vision_embeds has {expected} patches."
                    " Every sample in the batch must be pre-padded to the same number of image placeholder tokens.")
            out[b, positions] = vision_embeds[b]
        return out
```

Đây là khung forward. Pipeline thật thay chỗ giữ `<image>` bằng embedding ảnh được chiếu.

### Bước 3. Tính CMER

```python
import torch.nn.functional as F


def cross_modal_error_rate(image_emb, text_emb, text_confidence, sim_threshold=0.25, conf_threshold=0.8):
    """
    image_emb, text_emb: embeddings of image and generated text (normalised internally)
    text_confidence:     mean per-token probability in [0, 1]
    Returns:             fraction of high-confidence outputs with low image-text alignment
    """
    image_emb = F.normalize(image_emb, dim=-1)
    text_emb = F.normalize(text_emb, dim=-1)
    sim = (image_emb * text_emb).sum(dim=-1)        # cosine similarity
    high_conf_low_sim = (text_confidence > conf_threshold) & (sim < sim_threshold)
    return high_conf_low_sim.float().mean().item()
```

Theo dõi theo endpoint, loại prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* và nhóm dữ liệu. CMER tăng là dấu hiệu cần kiểm tra đầu ra ít bám ảnh.

### Bước 4. Mô hình đồ chơi chạy được

```python
class ToyVLM(nn.Module):
    def __init__(self, vit_dim=32, llm_dim=64, num_classes=5):
        super().__init__()
        self.projector = Projector(vit_dim, llm_dim, hidden=64)
        self.head = nn.Linear(llm_dim, num_classes)

    def forward(self, vision_tokens):
        projected = self.projector(vision_tokens)
        pooled = projected.mean(dim=1)
        return self.head(pooled)
```

Đặc trưng giả và nhãn lớp cho phép thử projector trong dưới khoảng 200 bước mà chưa cần ViT và LLM lớn.

## Áp dụng

API lưu trú giảm vận hành. Tự phục vụ qua transformers và vLLM cho phép kiểm soát cấu hình. Tinh chỉnh theo miền có thể khởi đầu từ Qwen2.5-VL-7B hoặc LLaVA-1.6-7B với 5.000–50.000 mẫu rồi phục vụ bằng vLLM hoặc TGI theo mức hỗ trợ.

```python
from transformers import AutoProcessor, AutoModelForVision2Seq
import torch
from PIL import Image

model_id = "Qwen/Qwen3-VL-8B-Instruct"
processor = AutoProcessor.from_pretrained(model_id)
model = AutoModelForVision2Seq.from_pretrained(model_id, torch_dtype=torch.bfloat16, device_map="auto")

messages = [{
    "role": "user",
    "content": [
        {"type": "image", "image": Image.open("plot.png")},
        {"type": "text", "text": "What does this chart show?"},
    ],
}]
inputs = processor.apply_chat_template(messages, add_generation_prompt=True, tokenize=True, return_dict=True, return_tensors="pt").to("cuda")
generated = model.generate(**inputs, max_new_tokens=256)
answer = processor.decode(generated[0][inputs["input_ids"].shape[1]:], skip_special_tokens=True)
```

`apply_chat_template` chuẩn bị placeholder và model tự ghép token ảnh.

## Đầu ra của bài

- `outputs/prompt-vlm-selector.md` · Chọn VLM theo accuracy, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, ngữ cảnh và ngân sách.
- `outputs/skill-cmer-monitor.md` · Gắn đo CMER, ngưỡng và bảng theo dõi theo đầu vào.

## Bài tập

1. **Dễ.** Với năm ảnh, hỏi một VLM mở ba câu “đây là gì?”, “đếm đồ vật”, “mô tả cảnh”. Chấm tay đúng, đúng một phần hoặc bịa rồi ước lượng tỉ lệ kiểu CMER.
2. **Vừa.** Tinh chỉnh Qwen2.5-VL-3B hoặc LLaVA-1.6-7B bằng LoRA hạng 16 trên 500 ảnh có caption của miền đích. So zero-shot với mẫu đã tinh chỉnh bằng phép đo kiểu MMBench.
3. **Khó.** Thay SigLIP/CLIP bằng DINOv3. Đóng LLM và DINOv3, chỉ học lại projector. Đo đếm và suy luận không gian có cải thiện không.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| ViT–MLP–LLM | Encoder ảnh, phép chiếu và mô hình ngôn ngữ |
| Projector | Đổi chiều và căn không gian đặc trưng |
| DeepStack | Đưa đặc trưng nhiều tầng ViT vào LLM |
| Token ảnh | Biểu diễn tại vị trí placeholder ảnh trong chuỗi |
| CMER | Tín hiệu nghi ngờ khi chữ tự tin và điểm khớp ảnh thấp |
| Visual agent | VLM điều khiển GUI thông qua công cụ |
| Q-former | Cầu nối dùng một số truy vấn thị giác cố định |
| Căn chỉnh, tiền học, instruction tuning | Ba giai đoạn học liên kết, tri thức và làm theo yêu cầu |

## Đọc thêm

[Qwen3-VL Technical Report (arXiv 2511.21631)](https://arxiv.org/abs/2511.21631)  
[InternVL3.5 Advancing Open-Source Multimodal Models (arXiv 2508.18265)](https://arxiv.org/html/2508.18265v1)  
[LLaVA-Next series](https://llava-vl.github.io/blog/2024-05-10-llava-next-stronger-llms/)  
[BentoML: Best Open-Source VLMs 2026](https://www.bentoml.com/blog/multimodal-ai-a-guide-to-open-source-vision-language-models)  
[MMMU: Multi-discipline Multimodal Understanding benchmark](https://mmmu-benchmark.github.io/)  
[VLMs in manufacturing (Robotics Tomorrow, March 2026)](https://www.roboticstomorrow.com/story/2026/03/when-machines-learn-to-see-like-experts-the-rise-of-vision-language-models-in-manufacturing/26335/)

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/sam3-open-vocab-segmentation) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/monocular-depth)
