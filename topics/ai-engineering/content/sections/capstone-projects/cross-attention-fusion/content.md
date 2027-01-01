---
schema: 1
id: cross-attention-fusion
legacyId: phase-19-capstone-projects/61-cross-attention-fusion
title: Hợp nhất bằng cross-attention
order: 59
numLabel: "61"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 bài 30-37 (nền tảng Track B)
summary: Lớp chiếu căn chỉnh một vector hình ảnh với một vector caption. Một bộ
  giải mã thị giác-ngôn ngữ thực thụ cần mọi token văn bản chú ý đến mọi token
  patch, để mô hình có thể neo từng từ vào một vùng. Cross-attention là cách sự
  neo đó diễn ra. Văn bản đặt truy vấn; thị giác trả lời bằng khóa và giá trị.
  Bài này xây dựng khối cross-attention, self-attention văn bản có nhân quả, và
  các hình dạng mặt nạ giữ cho cả hai hợp lệ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/61-cross-attention-fusion/docs/en.md
---

## Mục tiêu học tập

- Cài đặt multi-head cross-attention trong đó luồng truy vấn là văn bản và luồng khóa/giá trị là thị giác.
- Ghép một khối giải mã: self-attention có nhân quả + cross-attention + feed-forward.
- Làm đúng hình dạng mặt nạ: mặt nạ nhân quả cho self-attention, không có mặt nạ cho cross-attention.
- Chạy một lượt forward với token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* văn bản theo lô và một nhóm token hình ảnh cố định.

## Vấn đề

Nối token hình ảnh và token văn bản thành một chuỗi là một lựa chọn hợp nhất (hợp nhất sớm, con đường Chameleon và Emu3 đi). Cross-attention là lựa chọn còn lại (hợp nhất muộn, con đường Flamingo giới thiệu và mọi bộ giải mã dạng Flamingo kể từ đó đều sao chép). Trong hợp nhất muộn, bộ giải mã văn bản chạy trên các token chỉ văn bản và vươn sang luồng hình ảnh qua cross-attention ở từng lớp.

Hợp nhất muộn có hai ưu điểm. Thứ nhất, luồng văn bản vẫn sạch và mô hình giữ được năng lực chỉ văn bản. Thứ hai, luồng hình ảnh được tính một lần cho mỗi ảnh và tái dùng cho mọi bước giải mã, nên sinh chữ rẻ dù caption dài. Cái giá là một lớp attention phụ thêm cho mỗi khối.

## Khái niệm

```mermaid
flowchart TB
  Image[image tokens B x Nv x D] --> Vis[frozen vision encoder]
  Vis --> Mem[memory tokens B x Nv x D]
  Text[text token ids] --> Emb[text embedding]
  Emb --> Self[masked self-attention]
  Self --> Cross[cross-attention queries=text keys/values=memory]
  Cross --> FFN[feed-forward]
  FFN --> Out[next-token logits]
  Mem --> Cross
```

```mermaid
flowchart LR
  Q[text Q B x H x Nt x d] --> Scores[Q K^T / sqrt d]
  K[image K B x H x Nv x d] --> Scores
  Scores --> Soft[softmax over Nv]
  V[image V B x H x Nv x d] --> Out
  Soft --> Out[output B x H x Nt x d]
```

### Hình dạng mặt nạ

Hai attention bên trong một khối giải mã cần mặt nạ khác nhau:

| Attention | Độ dài truy vấn | Độ dài khóa | Mặt nạ | Lý do |
|-----------|--------------|------------|------|-----|
| Self-attention | `Nt` (văn bản) | `Nt` (văn bản) | Nhân quả: tam giác dưới `(Nt, Nt)` | Token văn bản không được nhìn tới trước trong tự hồi quy |
| Cross-attention | `Nt` (văn bản) | `Nv` (thị giác) | Không mặt nạ | Toàn bộ hình ảnh hiển hiện với mọi vị trí văn bản |

Bài này gồm một hàm kiểm tra hình dạng để lỗi trộn lẫn hai loại mặt nạ hiện ra thành `ValueError` thay vì một đường cong mất mát hỏng một cách âm thầm.

### Vì sao không có mặt nạ trên cross-attention

Hình ảnh được quan sát đầy đủ trước khi có bất kỳ văn bản nào được sinh ra. Token `t` của caption có thể chú ý đến bất kỳ patch nào của hình ảnh; các patch hình ảnh không có thứ tự thời gian. Một số biến thể Flamingo thêm mẫu mặt nạ theo mẫu khi xen kẽ nhiều hình ảnh và phân đoạn văn bản, nhưng với một hình ảnh cộng một caption, cross-attention thấy mọi thứ.

### Bộ nhớ đệm khóa/giá trị

Khóa và giá trị hình ảnh được tính một lần ở đầu quá trình giải mã và giữ trong bộ nhớ đệm. Mỗi token văn bản mới dùng bộ nhớ đệm mà không tính lại. Điều này làm cho việc mô tả ảnh nhanh lúc suy luận: ViT nặng chạy một lần; cross-attention tái dùng khóa và giá trị của nó cho mọi bước. Bài này phơi ra bộ nhớ đệm và kiểm tra đường đi trúng bộ nhớ đệm.

### Thành phần khối

Một khối giải mã chạy: pre-LN -> self-attention -> residual -> pre-LN -> cross-attention -> residual -> pre-LN -> feed-forward -> residual. Ba lớp con, mỗi lớp có LayerNorm riêng. Bài báo Flamingo thêm một cổng tanh đã học trên cross-attention, khởi tạo bằng 0, để mô hình ngôn ngữ đóng băng bắt đầu không thay đổi và huấn luyện ổn định; đường cơ sở chuẩn mực (dùng ở đây) không có cổng.

```python
class DecoderBlock:
  def forward(self, text_tokens, image_tokens, text_mask, cross_mask):
      text_tokens = text_tokens + self.self_attn(self.ln1(text_tokens),
                                                 mask=text_mask)
      text_tokens = text_tokens + self.cross_attn(self.ln2(text_tokens),
                                                  image_tokens,
                                                  mask=cross_mask)
      text_tokens = text_tokens + self.ffn(self.ln3(text_tokens))
      return text_tokens
```

![Sơ đồ minh họa](assets/ch-crossattn-fan.png)

## Xây dựng

`code/main.py` cài đặt:

- `CrossAttention(hidden, heads)`, multi-head cross-attention với các phép chiếu `q` và `kv` riêng.
- `CausalSelfAttention(hidden, heads)`, self-attention có mặt nạ từ một bộ giải mã chuẩn.
- `DecoderBlock`, ghép ba lớp con với residual pre-LN.
- `VisionLanguageDecoder`, bộ giải mã bốn lớp được cấp bởi đầu ra bộ mã hóa thị giác giả lập và một bảng embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* văn bản nhỏ.
- `causal_mask(length)` trả về một tensor boolean tam giác dưới `(length, length)`.
- Một bản demo nạp một lô hai chuỗi văn bản độ dài 10 với bộ nhớ hình ảnh độ dài 197 và in hình dạng đầu ra, hình dạng mặt nạ self-attention, và chuẩn đầu ra cross-attention theo từng vị trí.

Chạy nó:

```bash
python3 code/main.py
```

Kết quả: bộ giải mã tạo ra một tensor logits *(chú thích: vector điểm số thô trước khi qua softmax)* `(2, 10, text_vocab)`. Hình dạng mặt nạ là `(10, 10)`. Kiểm tra tái dùng KV-cache xác nhận logits giống hệt nhau giữa đường có bộ nhớ đệm và không có bộ nhớ đệm.

## Áp dụng

Cross-attention xuất hiện trong hai họ mô hình thực tế:

- **Flamingo và IDEFICS.** Chèn một lớp con cross-attention mỗi K khối mô hình ngôn ngữ, với LM đóng băng. Adapter thị giác-ngôn ngữ là khối cross-attention cộng với cổng của nó.
- **BLIP-2.** Q-Former dùng cross-attention từ một tập cố định 32 token truy vấn vào đặc trưng hình ảnh, rồi chiếu các truy vấn vào không gian embedding của LM.

Hình dạng của khối trong bài này ánh xạ trực tiếp lên cả hai. Kỷ luật mặt nạ (nhân quả cho self, không mặt nạ cho cross) là như nhau.

## Kiểm thử

`code/test_main.py` bao gồm:

- mặt nạ nhân quả là tam giác dưới và khớp hình dạng boolean mong đợi
- hình dạng đầu ra cross-attention là `(B, Nt, hidden)` bất kể độ dài khóa
- đường KV-cache khớp đường không cache đến sai số dấu phẩy động
- lệch hình dạng giữa luồng văn bản và luồng hình ảnh gây ra `ValueError` rõ ràng
- một lượt forward của toàn bộ bộ giải mã tạo ra hình dạng lô và chuỗi đúng

Chạy chúng:

```bash
python3 -m unittest code/test_main.py
```

## Bài tập

1. Thêm một cổng tanh đã học vào residual của cross-attention (mẹo Flamingo) và kiểm chứng huấn luyện hội tụ từ cổng ban đầu gần bằng 0. Cổng bắt đầu bằng 0; mô hình phục hồi hành vi chỉ văn bản trước khi trộn luồng hình ảnh vào.

2. Cài đặt attention xen kẽ nơi cùng bộ giải mã tiêu thụ nhiều hình ảnh cộng nhiều phân đoạn văn bản. Dựng mặt nạ cross-attention theo mẫu để phân đoạn văn bản 2 không thể chú ý đến hình ảnh 1.

3. Đo hồ sơ cross-attention so với self-attention tại `Nt=64, Nv=576` (một lưới 24x24 ở độ phân giải cao hơn). Chi phí cross-attention là `Nt * Nv` và chiếm ưu thế ở độ phân giải ảnh cao.

4. Thêm dropout phía truy vấn trên bản đồ cross-attention và đo độ đa dạng của caption trên bản demo (phương sai mẫu caption tăng theo dropout trên bản đồ cross).

5. Thay lớp cross-attention bằng một khối attention kiểu Q-Former nơi một nhóm truy vấn cố định 32 token chú ý vào đặc trưng hình ảnh một lần mỗi lớp.

## Thuật ngữ chính

| Thuật ngữ | Ý nghĩa |
|------|---------------|
| Hợp nhất muộn | Văn bản và thị giác nằm trong các luồng riêng; cross-attention bắc cầu ở từng khối |
| Cross-attention | Q đến từ một luồng, K và V từ luồng khác |
| Mặt nạ nhân quả | Mặt nạ boolean tam giác dưới ngăn nhìn tới trước trong tự hồi quy |
| KV cache | Khóa và giá trị hình ảnh được lưu một lần và tái dùng cho mọi bước giải mã |
| Token bộ nhớ | Các token hình ảnh đóng băng mà bộ giải mã vươn tới |

## Đọc thêm

- Flamingo (2022) cho thiết kế hợp nhất muộn chuẩn mực với cross-attention có cổng.
- BLIP-2 (2023) cho Q-Former, một khối cross-attention được khoác thành nhóm truy vấn đã học.
- IDEFICS (2023) cho một bản tái tạo trọng số mở của công thức Flamingo.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/projection-layer-modality-align) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/vision-language-pretraining)
