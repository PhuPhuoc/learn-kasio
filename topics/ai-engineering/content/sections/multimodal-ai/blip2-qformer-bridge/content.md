---
schema: 1
id: blip2-qformer-bridge
legacyId: phase-12-multimodal-ai/03-blip2-qformer-bridge
title: "Từ CLIP đến BLIP-2: Q-Former làm cầu nối ảnh và chữ"
order: 3
numLabel: "03"
durationMin: 180
type: Thực hành xây dựng
language: Python thuần, demo cross-attention và query học được
prereq: Bài 02, Phase 07
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/03-blip2-qformer-bridge/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/blip2-qformer-bridge/code/main.py)

> CLIP căn chỉnh ảnh và chữ, còn BLIP-2 (Salesforce, 2023) nối ảnh với một mô hình sinh. Ba mươi hai query học được đọc đặc trưng ViT đóng băng bằng cross-attention. Cầu nối 188M tham số có thể cấp đầu vào cho LLM đóng băng như Flan-T5-XXL 11B. InstructBLIP và MiniGPT-4 phát triển từ ý tưởng này.

Bài phân tích kiến trúc, hai giai đoạn học và bản mô phỏng nối vào decoder chữ.


## Mục tiêu học tập

- Giải thích lợi ích chi phí và ổn định khi học cầu nối giữa hai backbone đóng băng.
- Cài cross-attention với tập query học được đọc đặc trưng ảnh.
- Theo dõi ITC, ITM, ITG ở giai đoạn biểu diễn và loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* LM ở giai đoạn sinh.
- So Q-Former với projector MLP của LLaVA và nêu điều kiện lựa chọn.

## Bài toán

ViT có 256 patch token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* 1.408 chiều. LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* 7B nhận embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* 4.096 chiều. Chiếu tuyến tính 1.408 → 4.096 nối được hai phía nhưng vẫn tốn 256 token/ảnh, hay 8.192 token hình ảnh cho 32 ảnh. BLIP-2 hỏi liệu có thể nén còn 32 token đủ cho caption, hỏi đáp và suy luận, đồng thời chỉ học cầu nối.

Q-Former dùng 32 query để đọc tất cả patch, tạo bản tóm tắt 32 token. Cầu nối khoảng 188M tham số được học bằng đối sánh, ghép cặp và sinh có căn cứ trước khi nối với LLM.

## Khái niệm

### Query học được

Thay vì để token chữ trong LLM đọc trực tiếp mọi patch, đặt tập tham số `Q` gồm 32 vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*. Cùng tập query dùng cho mọi ảnh. Qua cross-attention, mỗi query có thể lấy thông tin vật thể, hậu cảnh hay số lượng. Vai trò này tự hình thành từ loss và không được gán nhãn thủ công.

### Kiến trúc

Q-Former có 12 lớp, với thành phần transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* cỡ BERT-base và tổng khoảng 188M theo cấu hình. Nhánh query chạy self-attention giữa query, cross-attention tới key/value của ViT đóng băng và FFN. Nhánh chữ kiểu BERT dùng chung self-attention và FFN, không đọc patch trực tiếp ở cross-attention. Trong huấn luyện, mask self-attention cho query và chữ trao đổi ở các mục tiêu cần tương tác như ITM/ITG. Khi cấp ảnh cho LLM ở lúc suy luận, lấy 32 đầu ra query.

```mermaid
flowchart TD
    N0["Ảnh"]
    N1["ViT đóng băng"]
    N2["Đặc trưng patch làm K/V"]
    N3["32 vector học được làm Q"]
    N4["Cross-attention"]
    N5["Chiếu sang chiều LLM"]
    N6["LLM đóng băng"]
    N0 --> N1
    N1 --> N2
    N2 --> N4
    N3 --> N4
    N4 --> N5
    N5 --> N6
```

### Hai giai đoạn huấn luyện

**Giai đoạn 1, học biểu diễn chưa có LLM.** ViT đóng băng và chỉ học Q-Former.

- **ITC, đối sánh ảnh–chữ.** So độ tương tự của biểu diễn query với CLS chữ theo kiểu CLIP.
- **ITM, ghép cặp ảnh–chữ.** Phân loại nhị phân với mẫu âm khó.
- **ITG, sinh chữ dựa vào ảnh.** Đầu LM nhân quả sinh chữ có điều kiện từ query, buộc query giữ nội dung giải mã được.

**Giai đoạn 2, học sinh.** Gắn OPT-2.7B, Flan-T5-XL hoặc LLM tương ứng đã đóng băng. Chiếu 32 query sang chiều embedding LLM và thêm vào đầu prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Chỉ cập nhật Q-Former và projector bằng loss sinh trên dữ liệu ảnh–chữ. Khi suy luận, ảnh → ViT → Q-Former → chiếu tuyến tính → ghép cạnh token chữ → LLM trả lời.

### Chi phí tham số

Một cấu hình ViT-g/14 1,1B, OPT-6.7B 6,7B và cầu nối 188M có khoảng 8B tham số tổng, trong đó khoảng 2,4% học được. Bản gốc dùng mốc vài ngày trên một nhóm A100 để minh họa lợi thế so với học toàn bộ. BLIP-2 có thể cạnh tranh Flamingo-80B trên một số VQA zero-shot. Tỷ lệ “50 lần” trong nguyên liệu so sánh phụ thuộc biến thể và cách đếm tham số tổng hay tham số học.

### InstructBLIP và query đọc chỉ dẫn

InstructBLIP (2023) đưa cả chỉ dẫn vào quá trình trích đặc trưng. Query có thể kết hợp patch với mục tiêu “đếm xe” hoặc “mô tả không khí”, thay vì luôn trích cùng một loại tóm lược. Cách này cải thiện các tác vụ giữ lại để kiểm tra.

### MiniGPT-4 và học riêng projector

MiniGPT-4 giữ Q-Former đã học của BLIP-2, chỉ học lớp chiếu đầu ra và đóng băng phần còn lại. Thử nghiệm nhanh và rẻ. Giới hạn là query không tự thích nghi với dữ liệu mới.

### Vì sao LLaVA đơn giản hóa?

LLaVA dùng MLP hai tầng, chiếu toàn bộ patch vào LLM. Lưới 24 × 24 tạo 576 token, đắt ngữ cảnh hơn nhưng giữ chi tiết patch. Dữ liệu chỉ dẫn như LLaVA-Instruct-150k cho thấy MLP đủ mạnh. Projector lên nhiều ảnh/video khá tự nhiên nhưng cửa sổ đầy nhanh hơn. Q-Former phù hợp khi thiếu ngân sách cho nhiều khung, còn MLP giữ tín hiệu theo vùng.

### Flamingo và cross-attention có cổng

Flamingo (bài 04) chèn cross-attention tại nhiều tầng LLM. BLIP-2 cho thấy nén ở đầu vào vẫn dùng được. Bản gốc liên hệ Gemini/Idefics với các cách đưa hình xen kẽ và cổng attention. Chi tiết từng hệ thống thay đổi theo phiên bản.

### Các hướng phát triển

| Cầu nối | Ví dụ trong bài | Yếu tố lựa chọn |
|---|---|---|
| Q-Former | BLIP-2, InstructBLIP, MiniGPT-4 | Số token cố định |
| Perceiver resampler | Flamingo, Idefics, Eagle, OmniMAE | Latent nén, gắn với cơ chế đọc đa ảnh |
| MLP | LLaVA, LLaVA-NeXT, OneVision, Cambrian-1 | Giữ chi tiết patch và dễ huấn luyện |
| Attention pool | VILA, PaliGemma trong đối chiếu nguồn | Tổng hợp đặc trưng theo thiết kế model |

![Nén 256 patch xuống 32 query](assets/03-modality-projection.png)

*Nén 256 patch xuống 32 query*

## Đưa vào sử dụng

`code/main.py` tạo 256 patch 128 chiều và 32 query 128 chiều, chạy scaled dot-product attention với Q từ query, K/V từ patch, chiếu kết quả lên 512 chiều rồi in 32 token. Vòng lặp Python thuần giữ đúng hình học tensor. Xem ma trận *(chú thích: bảng số xếp theo hàng và cột)* trọng số để kiểm tra mỗi query tập trung vào patch nào.

## Đóng gói sản phẩm

`outputs/skill-modality-bridge-picker.md` nhận số token encoder, ngân sách LLM, giới hạn triển khai và mục tiêu chất lượng. Trả đề xuất Q-Former, MLP hoặc Perceiver kèm lý do và ước lượng tham số cho từng cách.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/blip2-qformer-bridge/outputs/skill-modality-bridge-picker.md)

## Bài tập

1. Cài cross-attention bằng PyTorch. Với 32 query và 256 key/value, kiểm ma trận 32 × 256 và tổng mỗi hàng bằng 1 sau softmax.
2. Viết chữ ký forward giả mã cho ITC, ITM và ITG cùng mask. Chỉ ra mục tiêu cần đường chữ và khi nào query được nhìn chữ.
3. So Q-Former 12 lớp/768 chiều với MLP hai tầng 1.408 → 4.096. Nêu chiều tầng giữa và ở quy mô LLM nào việc nén token có thể bù chi phí cầu nối 188M.
4. Đọc BLIP-2 mục 3.2 (arXiv:2301.12597). Giải thích vì sao khởi tạo từ BERT-base giúp hội tụ sớm.
5. Video 10 phút trích 1 FPS rồi chọn 60 khung. So chi phí 32 và 576 token/khung. Tính số khung mỗi cầu nối chứa trong cửa sổ 128K trước khi dành chỗ cho chữ.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Q-Former | Transformer truy vấn | Query học được đọc ViT qua cross-attention |
| Learnable query | Prompt mềm cho ảnh | Tham số chung qua mọi ảnh |
| Cross-attention | Q một nguồn, K/V nguồn khác | Query lấy đặc trưng từ patch |
| ITC | Đối sánh ảnh–chữ | Đưa biểu diễn cặp đúng gần nhau |
| ITM | Ghép cặp ảnh–chữ | Phân biệt đúng/sai với mẫu âm khó |
| ITG | Sinh chữ căn cứ ảnh | Loss LM có điều kiện trên query |
| Tiền huấn luyện hai giai đoạn | Biểu diễn rồi sinh | Học Q-Former trước, sau đó nối LLM đóng băng |
| Backbone đóng băng | Trọng số cố định | ViT và LLM giữ nguyên khi học cầu nối |
| Projection head | Chiếu vào LLM | Đổi chiều query sang chiều embedding |
| Perceiver resampler | Bộ nén của Flamingo | Query thành latent cố định để tầng LLM đọc |

## Đọc thêm

- [Li et al. — BLIP-2 (arXiv:2301.12597)](https://arxiv.org/abs/2301.12597) — mô hình BLIP-2.
- [Li et al. — BLIP (arXiv:2201.12086)](https://arxiv.org/abs/2201.12086) — tiền thân dùng ITC, ITM, ITG.
- [Li et al. — ALBEF (arXiv:2107.07651)](https://arxiv.org/abs/2107.07651) — căn chỉnh trước khi hợp nhất.
- [Dai et al. — InstructBLIP (arXiv:2305.06500)](https://arxiv.org/abs/2305.06500) — Q-Former nhận chỉ dẫn.
- [Zhu et al. — MiniGPT-4 (arXiv:2304.10592)](https://arxiv.org/abs/2304.10592) — học riêng projector.
- [Jaegle et al. — Perceiver IO (arXiv:2107.14795)](https://arxiv.org/abs/2107.14795) — dạng tổng quát của cross-attention với query học được.

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/clip-contrastive-pretraining) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/flamingo-gated-cross-attention)
