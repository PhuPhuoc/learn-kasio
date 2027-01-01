---
schema: 1
id: emu3-next-token-for-generation
legacyId: phase-12-multimodal-ai/12-emu3-next-token-for-generation
title: "Emu3: dự đoán token kế tiếp để sinh ảnh và video"
order: 12
numLabel: "12"
durationMin: 120
type: Tìm hiểu
language: Python thuần, đếm token VQ 3D và bộ lấy mẫu tự hồi quy
prereq: Bài 11
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/12-emu3-next-token-for-generation/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/emu3-next-token-for-generation/code/main.py)

> Emu3 (BAAI, Wang và cộng sự, 9/2024) dùng một kiến trúc decoder kiểu Llama và dự đoán token kế tiếp trên từ vựng gồm chữ, ảnh VQ và video VQ theo không gian–thời gian. Mô hình có thể cạnh tranh diffusion ở sinh ảnh và xử lý hiểu ảnh mà không cần loss CLIP hoặc lịch diffusion. Khi suy luận, CFG nâng chất lượng mẫu.


## Mục tiêu học tập

- Giải thích vì sao mục tiêu một loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* có thể học sinh ảnh.
- Mô tả codebook video VQ và lý do patch trải qua thời gian.
- So Emu3 với SDXL về compute học, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* và trần chất lượng.
- Phân biệt Emu3-Gen, Emu3-Chat và Emu3-Stage2.

## Bài toán

Diffusion từng là lựa chọn áp đảo vì tokenizer *(chú thích: công cụ chia văn bản thành token)* rời rạc làm mất chi tiết và phát hàng nghìn token tự hồi quy có thể tích lũy sai số. Stable Diffusion, DALL-E 3, Imagen và Midjourney đại diện cho hướng diffusion trong bài. Chameleon chứng minh model có thể sinh ảnh nhưng chưa ngang SDXL. Emu3 thử tokenizer có dung lượng cao hơn, quy mô lớn và cùng loss cho cả hiểu lẫn sinh. Show-o, Janus-Pro và Transfusion tiếp tục kiểm tra các điểm khác nhau của giả thuyết hợp nhất.

## Khái niệm

### Tokenizer Emu3

Bài nguồn minh họa tokenizer kiểu VQ dung lượng cao, nén không gian 8× mỗi chiều. Ảnh 512 × 512 thành lưới 64 × 64 = 4.096 token, codebook 32.768. Chameleon ở mốc 1.024 token, K=8.192, nên Emu3 dùng gấp bốn cả số token và kích thước codebook trong phép so. PSNR tái tạo mốc 30,5 dB, gần 32 dB ở latent liên tục được dẫn. Kiểm số token thực theo checkpoint và tokenizer.

Đối với video, một mã VQ bao khối 4 khung × 8 × 8 pixel. Clip 4 giây, 8 FPS có 32 khung. Ở 256 × 256, lưới sau giảm là $32\times32\times8=8.192$ token. Nén thời gian giữ quan hệ giữa các khung. Tokenizer đặt giới hạn trước khi decoder học sinh.

```mermaid
flowchart TD
    N0["Caption hoặc câu hỏi"]
    N1["Ảnh qua VQ 2D"]
    N2["Video qua VQ 3D"]
    N3["Từ vựng chung"]
    N4["Decoder tự hồi quy"]
    N5["Chữ, ảnh hoặc video"]
    N0 --> N3
    N1 --> N3
    N2 --> N3
    N3 --> N4
    N4 --> N5
```

### Một loss khi học

Dùng teacher forcing dự đoán ID kế tiếp trong từ vựng chung. Có thể đổi trọng số loss theo modality để giữ cân bằng.

- Sinh ảnh: caption → mốc ảnh → ID ảnh.
- Hiểu ảnh: ID ảnh → câu hỏi → token trả lời.
- Sinh video: caption → mốc video → ID không gian–thời gian.
- Hiểu video: dùng video làm điều kiện cho câu trả lời.
- Chữ thuần: dự đoán token như một LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*.

Khi bắt gặp mốc hình ảnh, model học phát ID phù hợp qua phân bố huấn luyện.

### Classifier-free guidance và temperature

Ở mỗi bước dự đoán, lấy logits *(chú thích: vector điểm số thô trước khi qua softmax)* có caption và không caption, rồi trộn theo guidance weight, ví dụ 3–7. Việc dùng hai nhánh làm tăng compute nhưng thường cải thiện độ bám prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Temperature cao dễ tăng nhiễu, thấp dễ giảm đa dạng. Bài gợi ý 1,0 cho hiểu và 0,8 cho sinh ảnh.

### Ba vai trò của cùng họ model

| Biến thể | Đầu vào | Đầu ra |
|---|---|---|
| Emu3-Gen | Caption | Token ảnh |
| Emu3-Chat | Ảnh và câu hỏi | Chữ |
| Emu3-Stage2 | Chữ hoặc video | Token video hoặc chữ |

Các biến thể chia sẻ nguyên lý decoder và cách dùng prompt, không cần đầu phân loại riêng cho mỗi tác vụ. Dùng đúng trọng số mà dự án công bố cho vai trò cần chạy.

### Benchmark

- **Sinh ảnh.** Bản gốc nêu MJHQ-30K FID 5,4 so SDXL 5,6, GenEval 0,54 so 0,55, và Deep-Eval tương đương trong phép so.
- **Hiểu ảnh.** VQAv2 75,1 so LLaVA-1.6 81,8, MMMU 31,6 so 35,1. Emu3 tốt hơn ở SEED-Bench, OCRBench và ChartQA trong bảng bài.
- **Sinh video.** FVD clip bốn giây cạnh tranh trong các mốc công khai của thời kỳ đó.

Kết quả theo từng tiêu chí cho thấy cùng kiến trúc có thể xử lý cả nhiều loại, trong khi chuyên gia từng tác vụ vẫn có lợi thế riêng.

### Chi phí compute

Emu3 8B không có tổng giờ GPU trong bài báo được dẫn. Llama-2-7B khoảng 184 nghìn giờ A100 được nêu làm mốc hình dung, không suy ra chi phí Emu3. Diffusion cần pipeline khác với encoder chữ và scheduler. Khi sinh 4.096 token ở 30 token/giây, phép chia cho khoảng 137 giây mỗi ảnh, so với 2–5 giây SDXL trong ví dụ. Speculative decoding và tối ưu KV có thể giảm chênh lệch nhưng chuỗi sinh vẫn dài.

### Ý nghĩa

Một mục tiêu dự đoán ID có thể dùng cho cả nhận thức và sinh khi các modality được token hóa tốt. Mỗi modality vẫn cần tokenizer/decoder thích hợp. Emu3 là mốc kiểm chứng cho thiết kế unified, bên cạnh các hướng Show-o, Janus-Pro và InternVL-U.

![Token ảnh Emu3 tăng mạnh theo độ phân giải](assets/12-l5-emu3-next-token.png)

*Token ảnh Emu3 tăng mạnh theo độ phân giải*

## Đưa vào sử dụng

`code/main.py` có bộ đếm token VQ 2D/3D theo ảnh, patch, thời lượng và FPS. Bộ lấy mẫu ảnh toy trộn logit có điều kiện và vô điều kiện theo CFG rồi lấy mẫu với temperature.

## Đóng gói sản phẩm

`outputs/skill-token-gen-cost-analyzer.md` nhận độ phân giải, ảnh hay video, mức chất lượng và độ trễ. Trả số token, chi phí suy luận và lựa chọn Emu3 hay diffusion.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/emu3-next-token-for-generation/outputs/skill-token-gen-cost-analyzer.md)

## Bài tập

1. Từ 4.096 token ở 512 × 512 và giảm 8× mỗi chiều, tính cho 1.024 × 1.024 và 2.048 × 2.048. Ước lượng tác động tới thời gian.
2. Đọc Emu3 mục 3.3. Mô tả patch VQ 3D và lý do bao bốn khung × 8 × 8 trong ví dụ.
3. So guidance 5,0 và 3,0 về hiệu ứng. Lần theo cách trộn trong `code/main.py`.
4. Ước lượng FLOP huấn luyện với 8B tham số và giả định 300B token. So Stable Diffusion 3 nếu có thông số cùng phạm vi.
5. Giải thích vì sao Emu3 cạnh tranh FID nhưng thua chuyên gia ở VQAv2, xét dữ liệu và mục tiêu thống nhất.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Next-token prediction | NTP | Dự đoán ID kế tiếp từ prefix |
| IBQ tokenizer | Lượng tử kiểu nút thắt ngược | Họ lượng tử vector có codebook lớn |
| 3D VQ | Lượng tử không gian–thời gian | Một mã ứng với khối theo thời gian, hàng, cột |
| Classifier-free guidance | CFG | Trộn logit có điều kiện và không điều kiện |
| Unified vocabulary | ID chung | Chữ, ảnh và video dùng cùng không gian dự đoán |
| MJHQ-30K | Benchmark sinh ảnh | Tập 30K dùng tính FID theo bài |

## Đọc thêm

- [Wang et al. — Emu3: Next-Token Prediction is All You Need (arXiv:2409.18869)](https://arxiv.org/abs/2409.18869)
- [Sun et al. — Emu: Generative Pretraining in Multimodality (arXiv:2307.05222)](https://arxiv.org/abs/2307.05222)
- [Liu et al. — LWM (arXiv:2402.08268)](https://arxiv.org/abs/2402.08268)
- [Yu et al. — MAGVIT-v2 (arXiv:2310.05737)](https://arxiv.org/abs/2310.05737)
- [Tian et al. — VAR (arXiv:2404.02905)](https://arxiv.org/abs/2404.02905)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/chameleon-early-fusion-tokens) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/transfusion-autoregressive-diffusion)
