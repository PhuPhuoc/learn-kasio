---
schema: 1
id: chameleon-early-fusion-tokens
legacyId: phase-12-multimodal-ai/11-chameleon-early-fusion-tokens
title: Chameleon và hợp nhất sớm bằng token rời rạc
order: 11
numLabel: "11"
durationMin: 180
type: Thực hành xây dựng
language: Python thuần, tokenizer kiểu VQ-VAE và decoder xen kẽ
prereq: Bài 05, Phase 08
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/chameleon-early-fusion-tokens/code/main.py)

> Các VLM dùng adapter biến ảnh thành vector qua encoder và projector rồi ghép vào LLM. Chameleon (Meta, 5/2024) đưa index ảnh do VQ tokenizer tạo vào cùng không gian ID với chữ. Một tài liệu trở thành một chuỗi xen kẽ. Một decoder và loss tự hồi quy có thể dự đoán cả đoạn chữ lẫn đoạn ảnh.


## Mục tiêu học tập

- Giải thích tác dụng của từ vựng chung và một loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*.
- Mô tả VQ-VAE biến ảnh thành chuỗi ID tương thích dự đoán token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*.
- Nêu QK-Norm, dropout và thứ tự LayerNorm để ổn định huấn luyện.
- So Chameleon với Q-Former cho hiểu và sinh nhiều dạng.

## Bài toán

LLaVA, BLIP-2 và Qwen-VL có đường `embed(text_token)` và đường `visual_encoder(image) → projector` rồi gặp nhau trong LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*. Ba hạn chế của cấu hình sinh chữ:

1. Ảnh đi vào được, đầu ra là văn bản.
2. Tài liệu nhiều đoạn xen ảnh cần xử lý thứ tự riêng hoặc chuỗi nhiều lượt sinh.
3. Vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* ảnh và vector chữ có phân bố khác nhau nên phải căn chỉnh.

Dùng bộ mã ảnh rời rạc cho phép học cả hai theo cùng định dạng chuỗi.

## Khái niệm

### VQ-VAE làm tokenizer ảnh

Encoder CNN/ViT chuyển ảnh sang lưới đặc trưng, ví dụ 32 × 32 vector 256 chiều. Codebook học $K$ vector cùng chiều (8.192 trong Chameleon). Với mỗi vị trí, tìm vector gần nhất theo L2 rồi thay đặc trưng bằng index. Decoder giải các mục codebook về pixel. Huấn luyện bằng loss tái tạo, commitment và codebook.

Ảnh Chameleon cho 1.024 ID. Từ vựng chung có 65.536 mục, đã tính 8.192 mã ảnh, token BPE và dấu phân cách. Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* nhận một chuỗi và dự đoán token tương ứng ở mỗi vị trí.

```mermaid
flowchart TD
    N0["Chữ qua BPE"]
    N1["Ảnh qua tokenizer VQ"]
    N2["Chuỗi ID xen kẽ"]
    N3["Decoder tự hồi quy"]
    N4["Đoạn chữ"]
    N5["Đoạn mã ảnh"]
    N6["Decoder VQ dựng pixel"]
    N0 --> N2
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N3 --> N5
    N5 --> N6
```

### Từ vựng dùng chung

Embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* đầu vào ánh xạ mọi ID sang vector $D$ chiều. Chiếu đầu ra trở lại logit chung và softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* chọn token sau. Dấu `<image>` và `</image>` bao đoạn ảnh. Nếu model sinh đầu ảnh, runtime lấy các ID ảnh tiếp theo để dựng hình từ decoder VQ. Ví dụ cấu hình gốc dùng đoạn 1.024 token.

### Sinh xen kẽ nhiều modality

Với “Vẽ một con mèo rồi mô tả”, model có thể sinh đoạn mã ảnh, rồi chữ nói mèo màu cam ngồi ở bậu cửa.

```
<image> 4821 1029 2891 ... (1024 image tokens) </image>
The cat is orange, sitting on a windowsill...
```

Thứ tự có thể đảo hoặc lặp theo chuỗi vì cả hai dùng chung decoder và loss. Các adapter ảnh–chữ thông thường dành ảnh cho điều kiện đầu vào.

### Ổn định huấn luyện

- **QK-Norm.** Chuẩn hóa query/key trước tích vô hướng để tránh logit phình ở lớp sâu.
- **Vị trí dropout.** Bản gốc nêu dropout ở đường residual cộng để điều tiết tải giữa các nhóm token.
- **Thứ tự LayerNorm.** Điều chỉnh chỗ đặt chuẩn hóa quanh residual để ổn định độ lớn và gradient, với chi tiết kiến trúc xem Chameleon mục 2.3.

Bài ghi nhận chạy model 34B có thể phân kỳ khi thiếu các thay đổi ổn định. Công thức huấn luyện quan trọng ngang cấu trúc.

### Giới hạn tái tạo của tokenizer

VQ là nén mất mát. Với codebook 8.192 và 1.024 token/ảnh 512 × 512, bản nguồn nêu PSNR tái tạo khoảng 26–28 dB, so với mốc latent liên tục khoảng 32 dB trong ví dụ. MAGVIT-v2, IBQ hoặc SBER-MoVQGAN tăng khả năng biểu diễn. Emu3 ở bài 12 minh họa kết hợp tokenizer mạnh hơn với thêm dữ liệu và compute.

### So với BLIP-2 và LLaVA

| Chameleon | BLIP-2/LLaVA kiểu adapter |
|---|---|
| Từ vựng thống nhất, một loss | Tận dụng LLM tiền huấn luyện và encoder ảnh riêng |
| Sinh xen kẽ chữ và ảnh | Thường ảnh vào, chữ ra |
| Chất lượng ảnh phụ thuộc tái tạo VQ | Đặc trưng nhận thức không phải tái tạo từ codebook |
| Sinh ảnh cần nhiều token và decoder VQ | Đường suy luận dễ dùng cho hiểu ảnh |

Chọn theo đầu ra và mức trung thực cần thiết. Hiểu ảnh có thể tận dụng adapter; sinh xen kẽ cần thêm đường phát token hoặc latent ảnh.

### Fuyu và AnyGPT

Fuyu (Adept, 2023) chiếu patch ảnh trực tiếp vào LLM, bỏ encoder độc lập, nhưng không có từ vựng đầu ra ảnh chung. AnyGPT (2024) mở rộng khái niệm sang chữ, ảnh, lời nói và âm nhạc bằng tokenizer theo miền và transformer chung. Bài 16 xét giao tiếp nhiều phương thức.

[Một từ vựng, hai đường giải mã (PNG)](/api/media/ai-engineering/sections/multimodal-ai/assets/11-vq-codebook.png)

## Đưa vào sử dụng

`code/main.py` tạo quantizer nhỏ K=16 cho patch 8 × 8, ghép ID chữ 0–31, ID ảnh 32–47 và dấu 48/49. Bảng xác suất bigram học ngữ liệu tổng hợp rồi sinh xen kẽ. Kích thước nhỏ giúp lần theo tín hiệu từ mã ảnh tới đầu ra.

## Đóng gói sản phẩm

`outputs/skill-tokenizer-vs-adapter-picker.md` nhận yêu cầu chỉ hiểu hay vừa hiểu vừa sinh, độ trung thực ảnh và chi phí. Nó chọn Chameleon hoặc kiểu LLaVA, ghi giả định về token, tái tạo và độ trễ.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/chameleon-early-fusion-tokens/outputs/skill-tokenizer-vs-adapter-picker.md)

## Bài tập

1. Với K=8.192 và 1.024 token/ảnh 512 × 512, ước lượng tỷ lệ nén so với RGB 24 bit. Mô tả phần mất mát và dùng phép đo tái tạo để định lượng.
2. Tính token ảnh 4K 3.840 × 2.160 ở mật độ tương tự. Xem context, tokenizer hay KV cache giới hạn trước.
3. Cài QK-Norm Python thuần, so dot product của query/key 64 chiều trước và sau LayerNorm. Vì sao kiểm soát norm quan trọng ở độ sâu lớn?
4. Đọc Chameleon mục 2.3. Nêu dấu hiệu phân kỳ khi bỏ QK-Norm ở 34B và biểu hiện “norm explosion”.
5. Mở rộng bigram để sinh từ text-only prompt. Với 60% ví dụ chữ trước và 40% ảnh trước, đo tỷ lệ thứ tự model chọn.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Early fusion | Hợp nhất sớm | Token ảnh/chữ vào cùng transformer từ đầu |
| VQ-VAE | Tokenizer ảnh | Encoder, codebook và decoder ánh xạ giữa pixel và ID |
| Từ vựng chung | Một không gian ID | Chữ, ảnh và dấu phân cách |
| QK-Norm | Ổn định attention | Chuẩn hóa Q/K trước dot product |
| Sinh xen kẽ | Chữ và ảnh đầu ra | Một chuỗi có cả nhiều loại token |
| Codebook size | Số mục K | Đánh đổi dung lượng mã và trung thực |
| Tokenizer ceiling | Trần tái tạo | Chất lượng tối đa khi giải mã từ ID ảnh |

## Đọc thêm

- [Chameleon Team — Chameleon: Mixed-Modal Early-Fusion Foundation Models (arXiv:2405.09818)](https://arxiv.org/abs/2405.09818)
- [Aghajanyan et al. — CM3 (arXiv:2201.07520)](https://arxiv.org/abs/2201.07520)
- [Yu et al. — CM3Leon (arXiv:2309.02591)](https://arxiv.org/abs/2309.02591)
- [Zhan et al. — AnyGPT (arXiv:2402.12226)](https://arxiv.org/abs/2402.12226)
- [Adept — Fuyu-8B blog (adept.ai)](https://www.adept.ai/blog/fuyu-8b)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/internvl3-native-multimodal) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/emu3-next-token-for-generation)
