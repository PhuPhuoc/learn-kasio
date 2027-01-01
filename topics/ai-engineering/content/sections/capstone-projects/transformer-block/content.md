---
schema: 1
id: transformer-block
legacyId: phase-19-capstone-projects/34-transformer-block
title: Khối Transformer từ đầu
order: 32
numLabel: "34"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 các bài 30 đến 33 (tokenizer , embedding , toán học attention,
  bộ tải dữ liệu theo batch )
summary: Một khối là đơn vị của mọi LLM decoder hiện đại. Layer norm, cơ chế chú
  ý đa đầu (multi head attention), kết nối residual, MLP, residual. Biến thể
  pre-LN huấn luyện ổn định mà không cần warmup. Biến thể post-LN là thứ bài báo
  gốc đã ra mắt. Bài học này xây dựng cả hai cạnh nhau và chỉ ra bên nào trụ
  được khi xếp chồng 12 lớp ở các tốc độ học phổ biến.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/34-transformer-block/docs/en.md
---

## Mục tiêu học tập

- Xây dựng một khối transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* trong PyTorch từ bốn thành phần chuyển động: LayerNorm, cơ chế chú ý *(chú thích: cách mô hình cân nhắc phần đầu vào liên quan (attention))* nhân quả đa đầu, kết nối residual, MLP theo từng vị trí.
- Đặt LayerNorm vào hai cấu hình (pre-LN và post-LN) và giải thích vì sao một cái huấn luyện ổn định mà không cần warmup.
- Cài đặt mặt nạ nhân quả bên trong cơ chế chú ý đa đầu để token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* `i` không thể nhìn thấy token `j > i`.
- Theo dõi dòng gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* đi qua cả hai biến thể trên một chồng 12 lớp và đọc kết quả một cách rõ ràng, không nói mơ hồ.
- Tái sử dụng khối này như một đơn vị cắm thẳng vào khi bài tiếp theo lắp ghép một GPT 124 triệu tham số.

## Vấn đề

Transformer là một khối được lặp lại. Làm sai khối một lần, lặp lại mười hai lần, và bạn sẽ giao một mô hình phát tán ngay trong epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* đầu hoặc cần các thủ thuật warmup suốt phần còn lại. Hai kiểu lỗi bạn sẽ thấy trong bài này không phải hiếm lạ. Chúng xuất hiện ngay lần đầu một người học xếp chồng các khối một cách ngây thơ. Một là lớp attention nhìn vào tương lai. Còn lại là LayerNorm đặt ở chỗ không thể thuần hóa tín hiệu residual ở độ sâu lớn.

Cách sửa là máy móc một khi bạn đã thấy nó. Khối có đúng hai đường residual và đúng hai vị trí chuẩn hóa. Chọn đúng vị trí thì phần còn lại của chồng khối chỉ là chuyện ghi chép.

## Khái niệm

Mỗi khối transformer chỉ có decoder là một hàm nhận một tensor có hình dạng `(batch, sequence, embedding)` và trả về một tensor cùng hình dạng. Bên trong, hai lớp con đảm nhận công việc.

```mermaid
flowchart TB
  X[Input embedding<br/>shape B, T, D] --> N1[LayerNorm 1]
  N1 --> MHA[Multi head causal attention]
  MHA --> R1[Add residual]
  X --> R1
  R1 --> N2[LayerNorm 2]
  N2 --> MLP[Position wise MLP<br/>D to 4D to D]
  MLP --> R2[Add residual]
  R1 --> R2
  R2 --> Y[Output, same shape]
```

Đây là biến thể pre-LN. LayerNorm nằm bên trong nhánh residual, trước lớp con. Kết nối residual mang tín hiệu chưa chuẩn hóa đi tiếp.

Biến thể post-LN chuyển LayerNorm tới sau phép cộng residual.

```mermaid
flowchart TB
  X[Input] --> MHA[Multi head causal attention]
  MHA --> R1[Add residual]
  X --> R1
  R1 --> N1[LayerNorm 1]
  N1 --> MLP[Position wise MLP]
  MLP --> R2[Add residual]
  N1 --> R2
  R2 --> N2[LayerNorm 2]
  N2 --> Y[Output]
```

Hình dạng giống hệt nhau. Hành vi huấn luyện thì không. Với post-LN, gradient truyền ngược qua đường residual phải đi qua LayerNorm. Ở độ sâu mười hai và tốc độ học `3e-4`, gradient đó co lại đủ nhanh để cần một lịch warmup. Pre-LN để đường residual không bị chuẩn hóa, nên gradient lan truyền sạch tới lớp embedding. Vì lý do đó, pre-LN là cấu hình mà GPT-2 trở đi sử dụng.

### Cơ chế chú ý nhân quả đa đầu

Lớp con attention chiếu đầu vào theo ba cách thành các tensor query, key, value. Mỗi cái được định hình lại từ `(B, T, D)` thành `(B, H, T, D/H)` với `H` là số đầu. Cơ chế chú ý tích vô hướng có co giãn (scaled dot product attention) tính `softmax(Q K^T / sqrt(d_k))` cho từng đầu, đặt mặt nạ cho tam giác trên thành âm vô cực, áp dụng mặt nạ qua softmax, rồi nhân với `V`. Các đầu được nối lại thành một tensor `(B, T, D)` duy nhất và chiếu thêm một lần nữa. Mặt nạ là mảnh duy nhất khiến mô hình trở nên nhân quả. Quên mặt nạ, bạn huấn luyện một mô hình gian lận.

### MLP

MLP theo từng vị trí áp dụng cùng một mạng hai lớp cho mỗi token một cách độc lập. Chiều rộng ẩn bằng bốn lần chiều rộng embedding, hàm kích hoạt là GELU, và một dropout theo sau tầng tuyến tính thứ hai. Không có token nào nói chuyện với nhau bên trong MLP. Mọi sự trộn lẫn giữa các token xảy ra trong attention.

### Kết nối residual làm hai việc

Chúng làm đường gradient trở nên cộng tính qua độ sâu, giữ chuẩn gradient (gradient norm) ở mức ổn định qua mười hai lớp. Chúng cũng cho mỗi khối học một cập nhật cộng tính vào biểu diễn đang chạy thay vì thay thế toàn bộ. Cả hai hiệu ứng này là lý do khối này mở rộng được theo chiều sâu.

![Sơ đồ minh họa](assets/cc-transformer-block.png)

## Xây dựng

`code/main.py` cài đặt:

- `class LayerNorm` với scale và shift học được, eps có bias, áp dụng theo vector của từng token.
- `class MultiHeadAttention` với `num_heads`, `head_dim = d_model // num_heads`, phép chiếu QKV gộp, mặt nạ nhân quả được đăng ký, attention dropout và residual dropout.
- `class FeedForward` với hai lớp tuyến tính, kích hoạt GELU, dropout.
- `class TransformerBlock` với cờ `pre_ln` chuyển đổi giữa hai biến thể.
- Một demo dựng một chồng pre-LN 6 lớp và một chồng post-LN 6 lớp với đầu vào giống hệt nhau, in (a) hình dạng đầu ra, (b) chuẩn gradient tại embedding sau một lượt backward.

Chạy nó:

```bash
python3 code/main.py
```

Đầu ra: kiểm tra hình dạng trên cả hai chồng, chuẩn gradient đặt cạnh nhau. Gradient embedding của chồng pre-LN lớn hơn một bậc độ lớn so với chồng post-LN ở cùng tốc độ học, đó là tín hiệu thực nghiệm cho thấy pre-LN huấn luyện được mà không cần warmup.

## Stack

- `torch` cho phép toán tensor, autograd, và hệ thống `nn.Module`.
- Không có `transformers`, không có trọng số đã huấn luyện sẵn. Khối được cài đặt từ các nguyên thủy.

## Các mẫu thiết kế trong thực tế

Ba mẫu biến khối sách giáo khoa thành thứ bạn có thể giao đi.

**Phép chiếu QKV gộp.** Ba lớp tuyến tính riêng biệt tốn ba lần khởi chạy kernel và ba phép nhân ma trận. Một lớp tuyến tính rộng `3 * d_model` làm cùng công việc trong một lần khởi chạy, rồi tách đầu ra dọc theo trục cuối. Đường gộp nhanh hơn trên mọi bộ tăng tốc và khớp với thứ mà các cài đặt tham chiếu của GPT-2, LLaMA, và Mistral đều giao.

**Bộ đệm mặt nạ nhân quả được đăng ký.** Mặt nạ chỉ phụ thuộc vào độ dài ngữ cảnh tối đa. Cấp phát nó một lần lúc khởi tạo bằng `register_buffer`, cắt cửa sổ đang hoạt động mỗi lượt forward, và bỏ qua việc cấp phát theo từng lần gọi. Quên điều này biến mặt nạ thành điểm nóng của bộ cấp phát khi ngữ cảnh dài.

**Dropout ở hai chỗ, không phải ba.** Dropout thuộc về sau softmax của attention (attention dropout) và sau tầng tuyến tính thứ hai của MLP (residual dropout). Một dropout trên chính residual sẽ phá vỡ tính đồng nhất cộng tính giúp gradient chảy ở độ sâu lớn. Một số cài đặt ban đầu làm sai điều này và trả giá bằng việc huấn luyện dễ vỡ.

## Sử dụng

- Khối trong bài này cắm thẳng vào việc lắp ghép GPT ở bài 35 mà không cần sửa gì.
- Biến thể pre-LN là thứ mọi LLM trọng số mở hiện đại sử dụng. Biến thể post-LN là thứ bài báo attention năm 2017 gốc đã dùng. Biết cả hai là đủ để đọc bất kỳ kiến trúc decoder nào bạn sẽ gặp.
- Đổi GELU thành SiLU là bạn có hàm kích hoạt của họ LLaMA. Đổi LayerNorm thành RMSNorm là bạn có chuẩn hóa của họ LLaMA. Cùng một bộ khung.

## Bài tập

1. Thêm cờ `bias=False` cho mọi lớp tuyến tính trong khối. Các LLM trọng số mở hiện đại giao hàng không có bias trên các lớp tuyến tính. Đo xem bạn tiết kiệm bao nhiêu tham số trong một mô hình 12 lớp chiều 768.
2. Thay `nn.LayerNorm` bằng một RMSNorm tự viết và xác minh hình dạng đầu ra không đổi.
3. Thêm cờ trả về trọng số attention của đầu thứ nhất dưới dạng tensor `(B, T, T)`. Vẽ tam giác trên để xác nhận nó bằng không sau softmax.
4. Dựng một kiểm tra nhanh đưa tensor `(2, 16, 384)` với `H=6` qua cả hai biến thể và khẳng định đầu ra forward khác nhau (ví dụ, `not torch.allclose`) khi trọng số được khởi tạo giống hệt nhau và dropout được đặt về không.

## Thuật ngữ chính

| Thuật ngữ | Mọi người hay nói | Ý nghĩa thực sự |
|-----------|-------------------|-----------------|
| Pre-LN | "Pre norm" | LayerNorm bên trong nhánh residual, trước mỗi lớp con; residual mang tín hiệu chưa chuẩn hóa |
| Post-LN | "Post norm" | LayerNorm sau phép cộng residual; thứ bài báo 2017 đã giao và thứ cần warmup |
| Mặt nạ nhân quả | "Mặt nạ tam giác" | Tam giác trên của các logit attention được đặt thành âm vô cực để token i không thể đọc token j khi j lớn hơn i |
| QKV gộp | "Phép chiếu kết hợp" | Một lớp tuyến tính rộng 3D thay vì ba lớp tuyến tính rộng D; một kernel, một phép nhân ma trận |
| Luồng residual | "Kết nối tắt" | Tensor chưa chuẩn hóa chảy từ trên xuống dưới qua mọi khối; thứ mà mỗi khối cộng thêm vào |

## Đọc thêm

- Phase 7 bài 02 (self attention từ đầu) cho phần toán học attention nằm dưới khối này.
- Phase 7 bài 05 (transformer đầy đủ) cho phiên bản encoder decoder của cùng bộ khung.
- Phase 10 bài 04 (tiền huấn luyện mini GPT) cho quy trình huấn luyện mà khối này cắm vào.
- Phase 19 bài 35 (trong lộ trình này) xếp chồng mười hai khối này thành một mô hình GPT.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/multihead-self-attention) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/gpt-model-assembly)
