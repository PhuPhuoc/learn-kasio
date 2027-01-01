---
schema: 1
id: llava-visual-instruction-tuning
legacyId: phase-12-multimodal-ai/05-llava-visual-instruction-tuning
title: LLaVA và tinh chỉnh chỉ dẫn thị giác
order: 5
numLabel: "05"
durationMin: 180
type: Thực hành xây dựng
language: Python thuần, projector và bộ dựng mẫu hội thoại
prereq: Bài 02, Phase 11
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/05-llava-visual-instruction-tuning/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/llava-visual-instruction-tuning/code/main.py)

> LLaVA (4/2023) thay cầu nối phức tạp bằng phép chiếu và ghép token hình vào chuỗi chữ, rồi học từ khoảng 158 nghìn lượt chỉ dẫn GPT-4 tạo bằng caption và hộp giới hạn. LLaVA-1.5 dùng MLP hai tầng và encoder 336 px. NeXT thêm AnyRes. OneVision hợp nhất một ảnh, nhiều ảnh và video.


## Mục tiêu học tập

- Viết MLP hai tầng từ 1.024 chiều thị giác sang embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* 4.096 chiều.
- Theo dõi căn chỉnh trên 558 nghìn cặp rồi tinh chỉnh chỉ dẫn thị giác.
- Dựng prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* LLaVA với system, `<image>` và vai trò hội thoại.
- Giải thích vì sao cộng đồng chọn MLP dù Q-Former tiết kiệm token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*.

## Bài toán

Q-Former nén ảnh thành 32 token, nhưng phải học biểu diễn trung gian qua ITC/ITM/ITG rồi LM. Nút thắt có thể làm mất chi tiết. Cầu nối 188M tham số còn cần thích nghi khi thay encoder hoặc LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*. LLaVA chiếu thẳng từng patch vào chiều ẩn LLM và học bằng loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* LM. Bản minh họa LLaVA-1.5 đưa cả 576 token qua MLP `1024 → 4096 → 4096`.

Nút thắt tiếp theo là dữ liệu. GPT-4 ở dạng chữ đọc caption COCO và hộp giới hạn rồi viết hội thoại, mô tả chi tiết và hỏi đáp suy luận. Kết quả khoảng 158 nghìn lượt tổng hợp, không cần gán nhãn chỉ dẫn riêng bằng tay. Phiên bản mở có chi phí thí nghiệm cỡ một ngày trên tám A100 theo mốc bài, nên xuất hiện nhiều nhánh cộng đồng. So sánh benchmark phải ghi đúng phiên bản và phép đo.

## Khái niệm

### Kiến trúc

LLaVA-1.5 7B dùng CLIP ViT-L/14 ở 336 px, thường đóng băng ở bước căn chỉnh, MLP hai tầng với GELU, và Vicuna-7B v1.5. Có biến thể 13B. Các bản sau dùng Llama, Mistral hoặc model khác.

```
img -> ViT -> 576 patches of dim 1024
patches -> MLP -> 576 tokens of dim 4096
prompt: system + "<image>" placeholder + user question
replace <image> token with the 576 projected tokens
feed the full sequence to the LLM
decode response
```

Một ảnh dùng 576 vị trí. Trong cửa sổ 2.048 còn 1.472 cho các token khác, còn với 32K tỷ lệ nhỏ hơn.

```mermaid
flowchart TD
    N0["Ảnh qua CLIP"]
    N1["Projector MLP"]
    N2["Token chữ"]
    N3["Chuỗi ghép vào LLM"]
    N4["Giai đoạn 1: caption"]
    N5["Giai đoạn 2: hội thoại và VQA"]
    N0 --> N1
    N1 --> N3
    N2 --> N3
    N3 --> N4
    N3 --> N5
```

### Giai đoạn 1: căn chỉnh projector

Đóng băng ViT và LLM, học MLP trên 558 nghìn cặp LAION-CC-SBU. Model sinh caption có điều kiện từ token ảnh đã chiếu. Mốc một epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)*, batch *(chú thích: nhóm mẫu xử lý cùng lúc)* 128 chạy vài giờ. Projector học liên hệ giữa không gian ảnh và chữ trước tác vụ chuyên biệt.

### Giai đoạn 2: tinh chỉnh chỉ dẫn thị giác

Tiếp tục cập nhật projector và thường mở LLM hoặc dùng LoRA. Dữ liệu 158 nghìn lượt được tổng hợp như sau:

1. Lấy ảnh COCO.
2. Lấy năm caption của người và danh sách hộp giới hạn.
3. Đưa mô tả dạng chữ vào GPT-4 với ba loại yêu cầu: tạo hội thoại qua lại, viết mô tả chi tiết, hoặc đặt câu hỏi suy luận rồi trả lời.
4. Chuyển kết quả thành cặp chỉ dẫn–phản hồi gắn với ảnh thật.

GPT-4 không trực tiếp nhìn ảnh trong quy trình gốc. Nó có thể thêm chi tiết nghe hợp lý nhưng sai. Dữ liệu vẫn đủ hữu ích để khởi động năng lực hội thoại.

### Vì sao cách này được sao chép rộng rãi?

Cả hai bước dùng LM loss. Projector học trong vài giờ. Có thể thử LLM nền khác bằng căn chỉnh lại cầu nối và tinh chỉnh phù hợp. Pipeline tổng hợp bằng GPT-4 có thể làm lại cho miền mới với chi phí vừa phải.

### LLaVA-1.5 và LLaVA-NeXT

**LLaVA-1.5 (10/2023).** Trộn dữ liệu VQA, OKVQA, RefCOCO vào chỉ dẫn, cải thiện system prompt, thay lớp chiếu tuyến tính gốc bằng MLP hai tầng và tăng ảnh từ 224 px/256 token lên 336 px/576 token. Cửa sổ huấn luyện vẫn 2.048 token. Bài báo thử lưới HD.

**LLaVA-NeXT (1/2024).** AnyRes cắt ảnh thành bố cục như 2 × 2 hoặc 1 × 3 tile kích thước 336 × 336, kèm thumbnail toàn cảnh. Với bốn tile và một thumbnail, số token thô khoảng 2.880. OCR và biểu đồ được lợi. Dùng thêm caption dày ShareGPT4V và nền Mistral-7B, Yi-34B trong các biến thể.

### LLaVA-OneVision

Bài 08 phân tích sâu. Vẫn projector kiểu LLaVA, thêm chương trình huấn luyện cho ảnh đơn, nhiều ảnh và video với cách phân bổ token chung.

### So với Q-Former

| Tiêu chí | BLIP-2 Q-Former | LLaVA MLP |
|---|---|---|
| Token/ảnh | 32 | 576 cơ sở hoặc khoảng 2.880 AnyRes |
| Tham số cầu nối | 188M | Khoảng 22M với cấu hình 7B |
| Loss đầu | ITC, ITM, ITG | LM |
| Thay LLM | Căn chỉnh lại cầu nối | Có thể căn chỉnh MLP với ít công đoạn hơn |
| Đa ảnh và video | Cần thiết kế thêm | Có thể ghép các nhóm patch hoặc khung |
| Ngân sách | Gọn | Tăng theo patch, tile và khung |

MLP đơn giản, giữ nhiều chi tiết. Q-Former có ưu thế số token. Khi cửa sổ tăng lên 32–128K, nhiều tác vụ có thể ưu tiên projector đơn giản.

### Định dạng prompt

```
A chat between a curious human and an artificial intelligence assistant. The assistant gives helpful, detailed, and polite answers to the human's questions. USER: <image> Describe this image in detail. ASSISTANT: The image shows ...
```

Phần mẫu mang nghĩa “Hội thoại giữa một người tò mò và trợ lý hữu ích, chi tiết, lịch sự. Người dùng đưa ảnh và yêu cầu mô tả. Trợ lý bắt đầu câu trả lời”. `<image>` đánh dấu nơi runtime chèn embedding ảnh. Tokenizer *(chú thích: công cụ chia văn bản thành token)* xử lý phần chữ, còn projection tạo chuỗi vector ảnh. Giai đoạn căn chỉnh dạy LLM dùng chuỗi đó.

### Chi phí tham số

Encoder CLIP ViT-L/14 khoảng 303M, MLP khoảng 22M và LLM khoảng 7B, tổng khoảng 7,3B. Trong ví dụ giai đoạn hai học LLM và projector, còn chính sách với encoder theo cấu hình. Mốc trong bài là khoảng 20 giờ trên tám A100.

![Cùng ảnh 576 token, tỷ trọng đổi theo context](assets/05-mm-llava-projector.png)

*Cùng ảnh 576 token, tỷ trọng đổi theo context*

## Đưa vào sử dụng

`code/main.py` viết MLP thu nhỏ 16 → 32 → 32, ghép system, vị trí ảnh, user và mốc assistant, rồi báo phần trăm 576 token ảnh trong cửa sổ 2K, 32K và 128K.

## Đóng gói sản phẩm

`outputs/skill-llava-vibes-eval.md` chạy kiểm tra nhanh 10 prompt, gồm ba caption, ba VQA, hai suy luận, hai từ chối. Bảng điểm kiểm xem projector và LLM kết nối đúng trước khi dùng benchmark đầy đủ.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/llava-visual-instruction-tuning/outputs/skill-llava-vibes-eval.md)

## Bài tập

1. Đếm tham số MLP `1024 → 4096 → 4096` với bias và GELU, tính tỷ lệ trên LLaVA-13B.
2. Viết prompt kiểm thử từ chối khi yêu cầu nhận diện một cá nhân trong ảnh. Viết phản hồi mong muốn, giải thích hành vi zero-shot và loại dữ liệu cần để củng cố.
3. Đọc AnyRes của LLaVA-NeXT. Tính token ảnh 1.344 × 672 theo quy tắc chọn tile của cấu hình và so 576 token ảnh 336 × 336.
4. Bỏ căn chỉnh caption ở giai đoạn 1 rồi học chỉ dẫn trực tiếp có thể ảnh hưởng gì? Dùng ablation Prismatic (arXiv:2402.07865).
5. Thiết kế bốn bước tạo chỉ dẫn cho ảnh X-quang hoặc vệ tinh từ chú thích miền. Chỉ ra lỗi có thể xảy ra ở từng bước.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Projector | Cầu nối MLP | Hai tầng có GELU đổi chiều ViT sang LLM |
| Image token | Mốc `<image>` | Vị trí ghép nhóm embedding ảnh |
| Visual instruction tuning | Giai đoạn 2 | Học từ ảnh, chỉ dẫn và phản hồi |
| Stage 1 alignment | Căn chỉnh projector | Giữ hai backbone, học LM loss caption |
| AnyRes | Chia ảnh thành tile | Ghép token vùng với toàn cảnh |
| LLaVA-Instruct | Dữ liệu GPT-4 | Khoảng 158K cặp từ mô tả COCO |
| Đóng băng encoder | Giữ trọng số CLIP | Không cập nhật ở ít nhất giai đoạn 1 |
| ShareGPT4V | Caption chi tiết | Kho caption từ GPT-4V để cải thiện căn chỉnh |
| VQA | Hỏi đáp bằng ảnh | Trả lời câu hỏi chưa định sẵn nhãn từ ảnh |
| Prismatic VLMs | Nghiên cứu không gian thiết kế | Ablation projector, encoder và dữ liệu |

## Đọc thêm

- [Liu et al. — Visual Instruction Tuning (arXiv:2304.08485)](https://arxiv.org/abs/2304.08485) — LLaVA gốc.
- [Liu et al. — Improved Baselines with Visual Instruction Tuning (arXiv:2310.03744)](https://arxiv.org/abs/2310.03744) — LLaVA-1.5.
- [Chen et al. — ShareGPT4V (arXiv:2311.12793)](https://arxiv.org/abs/2311.12793) — tập caption dày.
- [Karamcheti et al. — Prismatic VLMs (arXiv:2402.07865)](https://arxiv.org/abs/2402.07865) — nghiên cứu ablation.
- [Li et al. — LLaVA-OneVision (arXiv:2408.03326)](https://arxiv.org/abs/2408.03326) — hợp nhất ảnh và video.

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/flamingo-gated-cross-attention) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/any-resolution-patch-n-pack)
