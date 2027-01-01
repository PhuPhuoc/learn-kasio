---
schema: 1
id: gpt-model-assembly
legacyId: phase-19-capstone-projects/35-gpt-model-assembly
title: Lắp ghép mô hình GPT
order: 33
numLabel: "35"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 các bài 30 đến 34
summary: Mười hai khối xếp chồng, một embedding token, một embedding vị trí học
  được, một LayerNorm cuối cùng, và một đầu ngôn ngữ liên kết trọng số. Đó là
  toàn bộ mô hình GPT 124 triệu tham số. Bài này lắp ghép những mảnh đó thành
  một lớp hoạt động được, đếm tham số để xác nhận mô hình khớp với hình dạng
  tham chiếu 124M, và sinh văn bản với lấy mẫu đa thức (multinomial),
  temperature, và top-k.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/35-gpt-model-assembly/docs/en.md
---

## Mục tiêu học tập

- Lắp ghép khối transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* từ bài 34 thành một mô hình GPT đầy đủ: embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, embedding vị trí, N khối, LayerNorm cuối cùng, đầu mô hình ngôn ngữ.
- Tái tạo cấu hình 124 triệu tham số: từ vựng 50257, ngữ cảnh 1024, embedding 768, mười hai đầu, mười hai lớp.
- Buộc trọng số đầu mô hình ngôn ngữ vào embedding token và giải thích vì sao điều đó tiết kiệm ~38 triệu tham số ở quy mô này.
- Sinh văn bản từ một prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* với lấy mẫu đa thức, co giãn temperature, và cắt top-k, giữ độ dài ngữ cảnh bằng một cửa sổ trượt.
- Đo số lượng tham số và chi phí forward so với mục tiêu 124M.

## Vấn đề

Một khối transformer tự nó không làm gì cả. Bạn cần biến token id thành vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*, trộn thông tin vị trí vào, cho chúng đi qua chồng khối, và chiếu trở lại thành logit từ vựng. Quên bất kỳ một trong bốn bước đó và mô hình hoặc không forward nổi, hoặc lệch thông tin vị trí, hoặc không nói được.

Hình dạng của mô hình cũng quan trọng. GPT-2 small tham chiếu có 124 triệu tham số với đúng cấu hình trên. Các con số không phải phép màu. Từ vựng 50257 nhân embedding 768 là bảng token. Vị trí 1024 nhân 768 là bảng vị trí. Mười hai khối, mỗi khối khoảng 7 triệu tham số, là 84 triệu. Đầu cuối dùng lại bảng token nhờ liên kết trọng số. Cộng các mảnh lại và bạn chạm tới 124 triệu. Xây một mô hình có số tham số không khớp tham chiếu là dấu hiệu bạn đã nối dây sai chỗ nào đó.

## Khái niệm

```mermaid
flowchart TB
  T[Token ids<br/>shape B, T] --> E[Token embedding<br/>50257, 768]
  T --> P[Position lookup<br/>0 to T-1]
  P --> PE[Position embedding<br/>1024, 768]
  E --> A[Add]
  PE --> A
  A --> D[Embedding dropout]
  D --> B1[Block 1]
  B1 --> B2[Block 2]
  B2 --> Bk[...]
  Bk --> B12[Block 12]
  B12 --> L[Final LayerNorm]
  L --> H[LM head<br/>tied to token embedding]
  H --> O[Logits<br/>shape B, T, 50257]
```

Token id trở thành vector token. Position id trở thành vector vị trí. Hai thứ được cộng lại và gửi qua chồng khối. LayerNorm cuối cùng là mảnh duy nhất nằm ngoài các khối và sống sót qua mọi biến thể hiện đại. Đầu LM dùng lại ma trận *(chú thích: bảng số xếp theo hàng và cột)* embedding token, đó chính là ý nghĩa của liên kết trọng số.

### Liên kết trọng số

Embedding token có hình dạng `(vocab, d_model)`. Đầu mô hình ngôn ngữ cần chiếu từ `d_model` trở lại `vocab`. Hai thứ đó là chuyển vị của nhau. Liên kết hai cái nghĩa là đúng cùng một tensor tham số, được dùng hai lần. Với từ vựng 50257 và d_model 768, ma trận có 38 triệu tham số. Không liên kết, bạn trả tiền cho nó hai lần. Liên kết, bạn trả một lần và còn có tín hiệu gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* sạch hơn đôi chút vì embedding và đầu mô hình cập nhật cùng nhau.

### Embedding vị trí là học được, không phải hình sin

GPT-2 giao một embedding vị trí học được. Bảng vị trí là một tensor tham số có hình dạng `(1024, 768)`. Mô hình tra cứu vị trí 0 đến T-1 ở mỗi lượt forward và cộng kết quả tra cứu vào embedding token. Đây là lược đồ vị trí đơn giản nhất (RoPE, ALiBi, bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)* tương đối của T5 là các lựa chọn thay thế) và là thứ tham chiếu 124M sử dụng.

### Sinh văn bản: temperature, top-k, đa thức

Sinh văn bản là tự hồi quy. Ở mỗi bước, mô hình trả về logit trên toàn bộ từ vựng tại mọi vị trí. Bạn chỉ lấy vị trí cuối cùng, chia cho temperature, tùy chọn đặt mặt nạ cho mọi thứ ngoài top k logit thành âm vô cực, softmax để được xác suất, và lấy mẫu một token từ phân phối kết quả.

```mermaid
flowchart LR
  P[Prompt tokens] --> M[Model forward]
  M --> Last[Take last position logits]
  Last --> T[Divide by temperature]
  T --> K[Mask to top k]
  K --> S[Softmax]
  S --> MN[Multinomial sample]
  MN --> A[Append to context]
  A --> Slide[Slide context if > ctx_len]
  Slide --> M
```

Ba núm, ba hành vi khác nhau. Temperature gần không suy sụp về tham lam (greedy). Temperature bằng một khớp với phân phối tự nhiên của mô hình. Top-k bằng một là tham lam. Top-k bốn mươi lọc bỏ đuôi dài. Các tổ hợp quan trọng; bài tiếp theo về huấn luyện dùng sinh văn bản như một tín hiệu đánh giá định tính.

![Sơ đồ minh họa](assets/cc-gpt-assembly.png)

## Xây dựng

`code/main.py` cài đặt:

- `class GPTConfig` dataclass với các mặc định 124M: `vocab_size=50257`, `context_length=1024`, `d_model=768`, `num_heads=12`, `num_layers=12`, `mlp_expansion=4`, `dropout=0.1`, `use_bias=True`, `weight_tying=True`.
- `class GPTModel` với embedding token, embedding vị trí, embedding dropout, mười hai `TransformerBlock`, LayerNorm cuối cùng, và một `lm_head` được liên kết với embedding token khi cờ được bật.
- Một helper `count_parameters` trả về số tham số duy nhất (để việc liên kết trọng số được tính đúng trong phép đếm).
- Một hàm `generate` thực hiện temperature, top-k, lấy mẫu đa thức, và ngữ cảnh cửa sổ trượt.
- Một demo dựng mô hình, in số tham số cạnh tham chiếu 124M, và sinh một chuỗi ngắn từ một prompt cố định để cho thấy đường ống từ đầu đến cuối.

Chạy nó:

```bash
python3 code/main.py
```

Đầu ra: số tham số bên cạnh tham chiếu 124M, token id được sinh từ một prompt cố định, và xác nhận rằng đầu LM và embedding token dùng chung bộ nhớ khi liên kết được bật.

Để giữ demo nhanh, script cũng chạy một cấu hình nhỏ (`d_model=64`, `num_layers=2`) từ đầu đến cuối và in chuỗi token được sinh ngay trong dòng. Cấu hình 124M được dựng nhưng chỉ số tham số và một lượt forward của nó được thực thi.

## Stack

- `torch` cho phép toán tensor, autograd, và hệ thống module.
- `code/main.py` cài đặt lại cùng mẫu khối từ bài 34 ngay tại chỗ.

## Các mẫu thiết kế trong thực tế

Ba mẫu tạo nên khác biệt giữa một mô hình chạy được và một mô hình giao được.

**Khởi tạo các phép chiếu residual nhỏ.** Phép chiếu đầu ra của attention và lớp tuyến tính thứ hai của MLP đều đẩy trực tiếp vào một phép cộng residual. Khởi tạo chúng với cùng độ lệch chuẩn như mọi lớp tuyến tính khác cho một luồng residual lớn dần theo độ sâu và đẩy LayerNorm cuối vào vùng nóng. Nhân độ lệch chuẩn với `1 / sqrt(2 * num_layers)` cho hai phép chiếu đó; luồng residual giữ trong khoảng lành mạnh qua mười hai lớp.

**Lưu trữ tensor position id, đừng tính lại.** `torch.arange(T)` cấp phát bộ nhớ mới ở mọi lượt forward. Cấp phát một lần trong `__init__` cho ngữ cảnh tối đa, cắt lấy T phần tử đầu mỗi lần gọi, và bỏ qua việc đi vòng qua bộ cấp phát.

**Liên kết trọng số ở mức tham số, không chỉ bằng cách sao chép.** Gán `lm_head.weight = token_embedding.weight` là dùng chung tensor; sao chép thì không. Bộ tối ưu cần cập nhật một tham số và đồ thị autograd cần một lần tích lũy. Nếu bạn sao chép, đầu mô hình trôi dạt khỏi embedding và liên kết trọng số không mang lại gì.

## Sử dụng

- Lớp mô hình trong bài này có cùng hình dạng với cái mà bài tiếp theo huấn luyện.
- Thay embedding vị trí học được bằng RoPE cho bạn họ LLaMA mà không cần chạm vào khối hay đầu mô hình.
- Thay GELU bằng SiLU và LayerNorm bằng RMSNorm cho bạn phần còn lại của những thay đổi của họ LLaMA.
- Hàm sinh văn bản hoạt động với bất kỳ nguồn logit nào, không chỉ mô hình này. Bạn có thể lấy logit từ một tệp GPT-2 đã huấn luyện sẵn ở bài 37 và dùng lại cùng vòng lặp sinh văn bản.

## Bài tập

1. Bỏ liên kết đầu LM khỏi embedding token và đếm lại tham số. Xác minh độ chênh là 50257 nhân 768 = 38 triệu.
2. Thay embedding vị trí học được bằng một bảng hình sin tính lúc khởi tạo. Xác nhận mô hình vẫn forward được và số tham số giảm 786,432.
3. Thêm cờ `greedy=True` cho việc sinh văn bản để bỏ qua lấy mẫu và chọn argmax. Xác nhận chuỗi là tất định qua các lần chạy.
4. Thêm núm `repetition_penalty` chia logit của bất kỳ token nào trong prompt hoặc lịch sử đã sinh cho một hằng số trước softmax. Chứng minh trên một prompt cố định rằng giá trị lớn hơn một làm giảm số lần lặp trong đầu ra.
5. Thêm lấy mẫu `top_p` (nucleus) bên cạnh `top_k`. Kiểm tra hai dòng rằng tổng xác suất của các token được giữ vượt quá `top_p`.

## Thuật ngữ chính

| Thuật ngữ | Mọi người hay nói | Ý nghĩa thực sự |
|-----------|-------------------|-----------------|
| Liên kết trọng số | "Embedding liên kết" | Đầu LM và embedding token dùng chung cùng tensor tham số; tiết kiệm vocab nhân d_model tham số và khớp tham chiếu GPT-2 |
| Embedding vị trí | "Vị trí học được" | Một bảng riêng hình dạng (context length, d_model) được cộng vào vector token; học từ đầu đến cuối |
| Ngữ cảnh cửa sổ trượt | "Giới hạn ngữ cảnh" | Khi prompt cộng token đã sinh vượt quá độ dài ngữ cảnh, bỏ các token cũ nhất để cửa sổ hoạt động vừa khít |
| Lấy mẫu top-k | "Cắt K" | Giữ K logit có giá trị cao nhất, đặt mặt nạ phần còn lại thành âm vô cực, softmax trên phần còn lại |
| Temperature | "Nhiệt độ lấy mẫu" | Chia logit cho T trước softmax; T nhỏ hơn 1 làm sắc nét, T bằng 1 giữ phân phối tự nhiên, T lớn hơn 1 làm phẳng |

## Đọc thêm

- Phase 19 bài 34 cho khối mà mô hình này xếp chồng.
- Phase 19 bài 36 cho vòng lặp huấn luyện dẫn dắt mô hình này bằng hàm mất mát cross entropy.
- Phase 19 bài 37 cho việc nạp trọng số GPT-2 đã huấn luyện sẵn vào đúng kiến trúc này.
- Phase 7 bài 07 (GPT mô hình ngôn ngữ nhân quả) cho phần toán học của dự đoán token kế tiếp.
- Phase 10 bài 04 (tiền huấn luyện mini GPT) cho quy trình huấn luyện gốc trên cùng kiến trúc.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/transformer-block) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/training-loop-eval)
