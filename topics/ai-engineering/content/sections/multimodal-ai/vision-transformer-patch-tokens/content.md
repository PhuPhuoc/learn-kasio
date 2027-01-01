---
schema: 1
id: vision-transformer-patch-tokens
legacyId: phase-12-multimodal-ai/01-vision-transformer-patch-tokens
title: Vision Transformer và cách ảnh trở thành token patch
order: 1
numLabel: "01"
durationMin: 120
type: Tìm hiểu
language: Python, thư viện chuẩn, gồm tokenizer patch và bộ tính hình học
prereq: Phase 07 (Transformer ), Phase 04 (Thị giác máy tính)
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/01-vision-transformer-patch-tokens/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/vision-transformer-patch-tokens/code/main.py)

> Trước khi xử lý đa phương thức, transformer cần một chuỗi vector biểu diễn ảnh. ViT năm 2020 dùng các patch 16 × 16 pixel, phép chiếu tuyến tính và biểu diễn vị trí. Nhiều hệ thống đời sau vẫn theo nguyên lý này dù backbone đã chuyển qua DINOv2 hay SigLIP 2, thêm register và dùng cách mã hóa vị trí theo hai chiều.

Bài này dựng toàn bộ đường đi từ pixel đến token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* bằng thư viện chuẩn Python, làm nền cho các bài sau.


## Mục tiêu học tập

- Chuyển ảnh $H \times W \times 3$ thành chuỗi token patch có thông tin vị trí.
- Tính chiều dài chuỗi, số tham số và FLOP từ patch, độ phân giải, chiều ẩn và độ sâu.
- Giải thích ba nâng cấp: tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* tự giám sát DINO/MAE, register token và đóng gói theo độ phân giải gốc.
- Chọn CLS, lấy trung bình hoặc register theo tác vụ phía sau.

## Bài toán

Transformer nhận chuỗi vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*. Ảnh là lưới 2D, mỗi pixel có ba kênh màu. Ảnh RGB 224 × 224 chứa 150.528 giá trị kênh. Nếu mỗi giá trị là một token, attention bậc hai theo chiều dài chuỗi rất đắt.

Trước năm 2020, một cách làm là đặt CNN phía trước. Ví dụ ResNet tạo bản đồ đặc trưng 7 × 7, mỗi vector 2.048 chiều, nên chỉ gửi 49 token. Cách này thừa hưởng tính tương biến theo phép tịnh tiến và trường tiếp nhận cục bộ của CNN.

Dosovitskiy và cộng sự (2020) bỏ CNN: tách patch không chồng lấn, chiếu tuyến tính, thêm biểu diễn vị trí, đưa vào transformer chuẩn. Với dữ liệu quy mô như JFT-300M và sau này LAION, họ ViT có thể vượt ResNet và tiếp tục tăng chất lượng. Các encoder mở như DINOv2, CLIP, EVA, SigLIP 2 và InternViT phát triển từ nguyên lý patch. Khi thiết kế, cần chọn kích thước patch, độ phân giải, mục tiêu tiền huấn luyện và cách mã hóa vị trí.

## Khái niệm

### Patch đóng vai trò token

Với ảnh `x` dạng `(H, W, 3)` và kích thước patch $P $, nếu hai chiều chia hết, lưới gồm $(H/P)\times(W/P)$ ô. Làm phẳng mỗi khối $ P\times P\times3 $ thành vector $ 3P^2 $. Dùng chung ma trận *(chú thích: bảng số xếp theo hàng và cột)* $ W_E $ dạng $(3P^2,D)$ để chiếu sang chiều ẩn $ D$.

- ViT-B/16 ở 224 pixel có lưới 14 × 14, tức 196 token patch.
- Mỗi patch có `16 × 16 × 3 = 768` giá trị, chiếu sang `D = 768`.
- Thêm token học được `[CLS]` đưa tổng lên 197.

Phép chiếu tương đương convolution 2D có kernel và stride đều bằng $P $ và $ D$ kênh ra, như `nn.Conv2d(3, D, kernel_size=P, stride=P)` trong triển khai hiệu quả.

### Biểu diễn vị trí

Attention không tự biết vị trí gốc của patch. ViT đời đầu cộng bảng vector 1D học được, ví dụ 197 vector 768 chiều. Khi đổi lưới ở lúc suy luận, cần nội suy bảng.

Một số backbone hiện đại dùng vị trí 2D tách trục hoặc phép quay RoPE theo hàng và cột. Chúng biến query/key theo góc phụ thuộc tọa độ để suy ra vị trí tương đối, giúp xử lý lưới khác kích thước mà không cần nội suy bảng vị trí tuyệt đối. M-RoPE của Qwen2-VL còn dùng trục thời gian. Chi tiết vị trí và register thay đổi theo checkpoint cụ thể.

### CLS, pooling và register

1. **CLS.** Ghép một vector học được lên đầu. Sau transformer, trạng thái CLS là đại diện ảnh như trong ViT gốc và CLIP.
2. **Mean pool.** Lấy trung bình trạng thái các patch. Đây là một cách lấy đặc trưng tổng hợp từ backbone và cần kiểm tra API model đang dùng.
3. **Register.** Darcet và cộng sự (2023) quan sát patch có norm cao bất thường bị tận dụng như bộ nhớ tạm trong ViT. Thêm 4–16 register học được có thể hấp thụ vai trò đó, giúp phân đoạn và ước lượng độ sâu.

CLS hợp với phân loại. Với VLM, thường giữ nhiều token patch để LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* thấy chi tiết từng vùng và bỏ register trước khi chuyển giao.

### Các mục tiêu tiền huấn luyện

- **ViT gốc.** Phân loại có nhãn trên JFT-300M.
- **CLIP (2021).** Đối sánh ảnh–chữ trên khoảng 400 triệu cặp. Xem bài 02.
- **MAE (2021).** Che 75% patch và tái tạo pixel. Học tự giám sát từ ảnh.
- **DINO/DINOv2 (2021/2023).** Tự chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* student–teacher từ ảnh, không cần nhãn hay caption. ViT-g/14 là lựa chọn cho đặc trưng dày trong bài.
- **SigLIP và SigLIP 2 (2023/2025).** Dùng loss sigmoid cho cặp ảnh–chữ. NaFlex xử lý nhiều tỷ lệ khung hình trong một model.

CLIP/SigLIP hợp đối sánh với văn bản. DINOv2 hợp đặc trưng theo vùng. MAE là khởi điểm tốt cho tinh chỉnh downstream.

### Quy luật mở rộng

Zhai và cộng sự (2022) đo quan hệ giữa kích thước mô hình, dữ liệu và compute. Tăng model và dữ liệu phối hợp có thể tăng chất lượng. Patch 14 cho nhiều token hơn patch 16, giữ chi tiết OCR và tác vụ dày tốt hơn với chi phí cao hơn. Tăng độ phân giải 224 → 384 → 512 cũng thường tăng chất lượng. Với attention dày, FLOP theo attention tăng bậc hai theo số token, mà số token tăng theo diện tích ảnh.

ViT-g/14 khoảng 1B tham số cho 256 patch tại 224. SigLIP SO400m/14 khoảng 400M là lựa chọn khác trong bài.

### Đếm tham số ViT

Đoạn gốc ước lượng ViT-B/16 ở 224. Đếm riêng projection, CLS/vị trí, QKVO, MLP, LayerNorm và 12 block. Số tham số nền đặt mức sàn cho VRAM trọng số.

```
patch_embed = 3 * 16 * 16 * 768 + 768  =  591k
cls + pos    = 768 + 197 * 768          =  152k
block        = 4 * 768^2 (QKVO) + 2 * 4 * 768^2 (MLP) + 2 * 2*768 (LN)
             = 12 * 768^2 + 3k          =  7.1M
12 blocks    = 85M
final LN    = 1.5k
total       ≈ 86M
```

### Cấu hình triển khai minh họa

Bản nguồn dùng họ SigLIP 2 SO400m/14 NaFlex khoảng 400M tham số và độ phân giải ví dụ 384. Với lưới 27 × 27 khi cắt theo patch 14, có 729 token. Điều chỉnh theo padding hoặc tiền xử lý thật. Pooling hữu ích cho tác vụ cấp ảnh, còn VQA thường giữ token không gian. Bản gốc minh họa bốn register bị bỏ trước khi đưa vào LLM và mô tả biến thể dùng vị trí hai chiều. Các cơ chế đó cần đối chiếu với cấu hình encoder hoặc VLM cụ thể.

```mermaid
flowchart TD
    N0["Ảnh RGB 224 × 224"]
    N1["Lưới 14 × 14"]
    N2["Chiếu từng patch"]
    N3["Tọa độ lưới"]
    N4["Cộng vị trí vào patch"]
    N5["Chuỗi 196 patch"]
    N6["CLS học được"]
    N7["Chuỗi 197 token"]
    N0 --> N1
    N1 --> N2
    N1 --> N3
    N2 --> N4
    N3 --> N4
    N4 --> N5
    N5 --> N7
    N6 --> N7
```

![Đổi độ phân giải làm số token tăng theo diện tích](assets/01-image-patch-tokens.png)

*Đổi độ phân giải làm số token tăng theo diện tích*

## Đưa vào sử dụng

`code/main.py` nhận $H,W,P,D,L$, in lưới và chiều dài chuỗi, dựng token từ ảnh tổng hợp 8 × 8 để thấy bước làm phẳng và chiếu, đếm tham số theo patch embedding, vị trí, block và đầu phân loại, rồi ước lượng FLOP. Đối chiếu bốn cấu hình ViT-B/16 @ 224, ViT-L/14 @ 336, DINOv2 ViT-g/14 @ 224 và SigLIP SO400m/14 @ 384. Thử đổi patch hoặc kích thước ảnh, dự đoán và so kết quả.

## Đóng gói sản phẩm

`outputs/skill-patch-geometry-reader.md` nhận cấu hình ViT rồi trả số token, tham số, VRAM ước lượng và lý do. Ghi rõ cắt hay đệm ở rìa ảnh và số token thêm để không làm tràn ngữ cảnh LLM khi đổi backbone.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/vision-transformer-patch-tokens/outputs/skill-patch-geometry-reader.md)

## Bài tập

1. Tính token patch Qwen2.5-VL ở 1280 × 720 với P=14. Ghi quy ước cắt hoặc đệm, so với dùng một CLS. Nếu muốn đếm token đến LLM, tính thêm bước gộp patch theo model.
2. Với khung 1920 × 1080 và patch 14, tính số token một khung rồi tổng 30 FPS trong 5 phút. So mức giảm từ pooling, lấy mẫu khung và gộp token.
3. Viết mean pooling patch bằng Python thuần. Với 196 token lấy từ một đầu ra DINOv2 đã chọn, so với pooling của API, kiểm tra API dùng mean, CLS hay biểu diễn khác trước khi kỳ vọng bằng nhau.
4. Đọc mục 3 của “Vision Transformers Need Registers”. Viết hai câu nêu hiện tượng register hấp thụ và lý do có ích cho dự đoán dày.
5. Sửa `code/main.py` để ghép các ảnh khác độ phân giải thành một chuỗi và tạo mask attention đường chéo khối. Đối chiếu bài 06.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Patch | Ô pixel | Vùng cố định, thường không chồng, thành một token |
| Patch embedding | Chiếu tuyến tính | Ma trận dùng chung hoặc Conv2d stride P |
| CLS | Token phân loại | Vector học được đại diện toàn ảnh ở cuối encoder |
| Register | Token phụ trợ | Vùng làm việc hút vai trò từng do patch norm cao đảm nhiệm |
| Biểu diễn vị trí | Thông tin vị trí | Vector hoặc phép quay theo tọa độ |
| Grid | Lưới patch | Mảng hai chiều suy ra từ độ phân giải và P |
| NaFlex | Độ phân giải gốc linh hoạt | Một SigLIP 2 nhận các lưới và tỷ lệ khung khác nhau |
| Backbone | Tháp thị giác | Encoder tiền huấn luyện cấp token cho VLM |
| Pooling | Gộp cấp ảnh | Tóm lược patch bằng CLS, mean hay attention |
| Patch 14 và 16 | Lưới mịn và thô | Patch 14 giữ nhiều chi tiết và tạo nhiều token hơn |

## Đọc thêm

- [Dosovitskiy et al. — An Image is Worth 16x16 Words (arXiv:2010.11929)](https://arxiv.org/abs/2010.11929) — bài ViT gốc.
- [He et al. — Masked Autoencoders Are Scalable Vision Learners (arXiv:2111.06377)](https://arxiv.org/abs/2111.06377) — MAE tự giám sát.
- [Oquab et al. — DINOv2 (arXiv:2304.07193)](https://arxiv.org/abs/2304.07193) — tự chưng cất quy mô lớn.
- [Darcet et al. — Vision Transformers Need Registers (arXiv:2309.16588)](https://arxiv.org/abs/2309.16588) — phân tích register và patch bất thường.
- [Tschannen et al. — SigLIP 2 (arXiv:2502.14786)](https://arxiv.org/abs/2502.14786) — SigLIP 2 và backbone thị giác.
- [Zhai et al. — Scaling Vision Transformers (arXiv:2106.04560)](https://arxiv.org/abs/2106.04560) — quy luật mở rộng thực nghiệm.

---

[Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/clip-contrastive-pretraining)
