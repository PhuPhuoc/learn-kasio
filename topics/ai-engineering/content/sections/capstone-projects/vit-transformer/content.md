---
schema: 1
id: vit-transformer
legacyId: phase-19-capstone-projects/59-vit-transformer
title: Bộ mã hóa Vision Transformer
order: 57
numLabel: "59"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 các bài 30-37 (nền tảng Track B)
summary: Chỉ các mảnh thì không thấy được. Một transformer pre-LN 12 lớp với 12
  head chú ý biến chuỗi token mảnh thành chuỗi token có ngữ cảnh, với token CLS
  gộp đặc trưng toàn ảnh trong trạng thái ẩn cuối cùng của nó. Bài này là phòng
  máy của mọi mô hình ngôn ngữ-thị giác hiện đại.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/59-vit-transformer/docs/en.md
---

## Mục tiêu học tập

- Triển khai một khối transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* pre-LN với tự chú ý đa head và một lớp con feed-forward.
- Xếp 12 khối với 12 head để tạo thành bộ mã hóa ViT-Base.
- Nối phần tiền xử lý mảnh từ bài 58 vào bộ mã hóa và chạy một lượt lan truyền xuôi.
- Kiểm chứng rằng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* CLS gom thông tin từ mọi mảnh.

## Vấn đề

Embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* mảnh tạo ra một chuỗi 197 token, mỗi token là một vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* không biết gì về bất kỳ mảnh nào khác. Một bức ảnh con mèo cần mọi mảnh biết mảnh nào chứa ria mép, mảnh nào chứa nền, và mảnh nào chứa mắt. Transformer là cơ chế xây dựng sự hiểu biết đó, mỗi lần một lớp chú ý. Không có nó, phần tiền xử lý mảnh chỉ là một bộ tách token *(chú thích: công cụ chia văn bản thành token (tokenizer))* khéo léo mà không hiểu gì.

Công thức chuẩn là mười hai khối chiều sâu, mười hai head chiều rộng, với vị trí pre-LayerNorm, hàm kích hoạt GELU, và độ mở rộng feed-forward 4x. Công thức đó là xương sống của CLIP ViT-L, SigLIP, DINOv2, họ Qwen-VL, InternVL, và mọi bộ mã hóa thị giác trọng mở khác giai đoạn 2025-2026. Công thức ổn định đến mức bạn có thể đọc bất kỳ bài báo nào trong số đó và mặc định đúng hình dạng khối này trừ khi họ nói khác rõ ràng.

## Khái niệm

```mermaid
flowchart TB
  Input[token sequence B x 197 x 768] --> B1[Block 1]
  B1 --> B2[Block 2]
  B2 --> Dots[...]
  Dots --> B12[Block 12]
  B12 --> LN[Final LayerNorm]
  LN --> Out[contextual tokens B x 197 x 768]
```

```mermaid
flowchart LR
  Token[token x] --> N1[LayerNorm]
  N1 --> Attn[multi-head self-attention]
  Attn --> R1[+ residual]
  R1 --> N2[LayerNorm]
  N2 --> MLP[FFN: linear -> GELU -> linear]
  MLP --> R2[+ residual]
  R2 --> Out[token x']
```

### Pre-LN so với post-LN

Transformer gốc đặt LayerNorm sau phần residual. Pre-LN (LayerNorm trước mỗi lớp con) là phiên bản mà mọi mô hình ngôn ngữ-thị giác hiện đại dùng, vì nó huấn luyện ổn định mà không cần các mẹo khởi động learning-rate (warm-up). Khác biệt chỉ là một dòng trong lượt lan truyền xuôi, còn dòng gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* ở độ sâu 12+ thì khác một trời một vực.

### Tự chú ý đa head

Mỗi head chiếu vector token thành bộ ba `(query, key, value)` riêng với chiều `head_dim = hidden / num_heads`. Với `hidden = 768` và `heads = 12`, mỗi head có `dim = 64`. 12 head chú ý song song, rồi các đầu ra của chúng nối lại thành chiều 768 và đi qua một phép chiếu đầu ra. Ý nghĩa của đa head là một head có thể học "chú ý vào mắt mèo" trong khi head khác học "chú ý vào gradient nền" mà không nhiễu nhau.

### Vì sao feed-forward mở rộng 4x

FFN đi `hidden -> 4 * hidden -> hidden` với GELU ở giữa. Hệ số 4 là thực nghiệm và đã trụ vững qua cả transformer ngôn ngữ lẫn thị giác từ 2017. Nhỏ hơn (2x) thì thiếu khớp *(chú thích: mô hình quá đơn giản, chưa học được quy luật)*; lớn hơn (8x) thì quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)* ở ngân sách dữ liệu cố định. MLP là nơi mô hình lưu phần lớn các tri thức đã học, và phần giữa rộng hơn là nơi chúng cư ngụ.

| Thành phần | Tham số ở quy mô ViT-Base |
|-----------|------------------------------|
| Phép chiếu qkv mỗi khối | `3 * 768 * 768 = 1.77M` |
| Phép chiếu đầu ra mỗi khối | `768 * 768 = 590K` |
| FFN mỗi khối (mở rộng 4x) | `2 * 768 * 4 * 768 = 4.72M` |
| LayerNorm mỗi khối | `4 * 768 = 3K` |
| Tổng mỗi khối | khoảng 7.1M |
| 12 khối | khoảng 85M |
| Cộng phần tiền xử lý | khoảng 86M tổng cộng |

ViT-Base là một bộ mã hóa 86 triệu tham số. Nó nhỏ theo tiêu chuẩn 2026 (SigLIP-So400M là 400M, ViT của Qwen-VL là 675M), nhưng kiến trúc giống hệt nhau ngoại trừ chiều rộng và chiều sâu.

### Có mặt nạ nhân quả không?

Vision Transformer chỉ gồm encoder và hai chiều (bidirectional): token `i` có thể chú ý tới token `j` với mọi cặp. Không có mặt nạ. Phần tự chú ý văn bản trong decoder bài 61 sẽ dùng mặt nạ nhân quả (còn chú ý chéo của nó lên các mảnh ảnh thì không), nhưng bên trong bộ mã hóa thị giác, cơ chế chú ý được kết nối đầy đủ.

### Token CLS học được gì

Token CLS khởi đầu là một tham số học được, không có nội dung mảnh của riêng nó, và tích lũy thông tin qua cơ chế chú ý xuyên suốt mỗi khối. Đến lớp cuối, hàng CLS là một vector tóm tắt toàn ảnh; các head phía sau chiếu vector đơn này thành logit lớp, embedding đối chiếu (contrastive), hoặc key cho chú ý chéo của một decoder văn bản.

![Sơ đồ minh họa](assets/ch-cls-funnel.png)

## Xây dựng

`code/main.py` triển khai:

- `MultiHeadSelfAttention`, với các phép chiếu `qkv` và đầu ra, toán học chú ý tích vô hướng có tỉ lệ, và các khẳng định hình dạng.
- `FeedForward`, MLP GELU mở rộng 4x.
- `Block`, một khối pre-LN ghép các lớp con chú ý và feed-forward với residual.
- `ViT`, một ngăn xếp 12 khối với LayerNorm cuối cùng.
- `VisionEncoder`, thành phần nối `VisionFrontEnd` từ bài 58 vào ngăn xếp `ViT` và phơi ra `forward()` trả về chuỗi có ngữ cảnh và vector CLS đã gộp.
- Một demo chạy một ảnh fixture 224x224 tổng hợp qua toàn bộ bộ mã hóa và in hình dạng đầu vào, hình dạng đầu ra, số tham số, và chuẩn CLS ở mỗi lớp cách một lớp.

Chạy nó:

```bash
python3 code/main.py
```

Đầu ra: fixture được mã hóa thành một tensor `(1, 197, 768)`. Chuẩn CLS lệch lên trên khi các lớp ghép lại, rồi ổn định ở LayerNorm cuối cùng. Tổng số tham số báo khoảng 86M.

## Sử dụng

Bộ mã hóa định nghĩa ở đây, ngoại trừ chiều rộng và chiều sâu, chính là ngăn xếp khối nằm trong mọi VLM trọng mở giai đoạn 2025-2026. Khác biệt nằm ở:

- **Chiều rộng và chiều sâu.** ViT-Large là `hidden=1024, depth=24, heads=16`; SigLIP So400M là `hidden=1152, depth=27, heads=16`. Cùng một khối.
- **Đầu gộp (pooling).** Gộp CLS (bài này) so với gộp trung bình (SigLIP) so với gộp chú ý (các VLM sau này).
- **Xử lý vị trí.** Hình sin cố định (bài 58) so với 1D học được so với ALiBi so với RoPE 2D. Toán học của khối không đổi.
- **Token đăng ký.** DINOv2 chèn thêm 4 token học được. Một dòng mã.

Ngăn xếp khối này là nền tảng. Các bài tiếp theo (60-63) đứng trên nó.

## Test

`code/test_main.py` kiểm tra:

- một khối đơn giữ nguyên hình dạng và bất biến với kích thước batch đầu vào
- các điểm chú ý có tổng bằng một dọc trục key (kiểm tra hợp lý softmax)
- các đường residual được nối (đầu vào bằng không vẫn sinh đầu ra khác không nhờ token CLS)
- một lượt lan truyền xuôi xếp 4 lớp cho ra hình dạng đúng
- gradient chảy tới phép chiếu mảnh từ đầu ra CLS

Chạy chúng:

```bash
python3 -m unittest code/test_main.py
```

## Bài tập

1. Thêm token đăng ký (4 vector học được chèn sau CLS) rồi chạy lại. So sánh độ mượt của bản đồ chú ý qua entropy của phân phối softmax ở lớp cuối.

2. Đổi pre-LN thành post-LN và huấn luyện một epoch trên một bộ phân loại hình dạng tổng hợp. Quan sát cái nào huấn luyện ổn định mà không cần warm-up LR.

3. Triển khai mặt nạ nhân quả như một đối số `attn_mask` để cùng khối đó có thể tái dùng như một khối decoder. Hình dạng mặt nạ là `(seq, seq)`, tam giác dưới.

4. Đo hiệu năng một lượt lan truyền xuôi ở kích thước batch 1, 8, 64 với `torch.profiler`. Lớp MLP chiếm ưu thế về thời gian thực, không phải cơ chế chú ý.

5. Thay các phép chiếu q-k-v của một head chú ý bằng một adapter LoRA hạng thấp, đóng băng phần còn lại, và kiểm chứng gradient chỉ chảy tới nơi bạn kỳ vọng.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|------|---------------|
| Pre-LN | LayerNorm được áp dụng trước mỗi lớp con thay vì sau |
| Tự chú ý | Mỗi token chú ý tới mọi token khác trong cùng chuỗi |
| Đa head | Chiều ẩn được chia cho `H` head chú ý độc lập |
| Độ mở rộng FFN | Lớp feed-forward mở rộng tới `4 * hidden` rồi thu lại |
| Gộp CLS | Dùng trạng thái ẩn cuối cùng của token đầu tiên làm tóm tắt ảnh |

## Đọc thêm

- An Image is Worth 16x16 Words (ViT, 2021) cho công thức bộ mã hóa.
- DINOv2 (2023) cho token đăng ký và mục tiêu tiền huấn luyện tự giám sát.
- SigLIP (2023) cho biến thể gộp trung bình và hàm mất mát đối chiếu sigmoid dùng ở bài 62.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/vision-encoder-patches) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/projection-layer-modality-align)
