---
schema: 1
id: build-a-transformer-capstone
legacyId: phase-07-transformers-deep-dive/14-build-a-transformer-capstone
title: Tự xây Transformer — Bài tổng hợp Phase 07
order: 14
numLabel: "14"
durationMin: 120
type: Thực hành
language: Python
prereq: Phase 07, bài 01 đến bài 13
summary: Ghép những gì đã học ở 13 bài đầu để có một decoder-only Transformer
  hoàn chỉnh từ dữ liệu, forward và loss tới lấy mẫu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/14-build-a-transformer-capstone/docs/en.md
---

## Vấn đề

Ta đã có self-attention, tách đầu, tín hiệu vị trí, khối encoder và decoder, loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* BERT và GPT, MoE và KV cache. Bài tổng hợp dùng các phần cần thiết để huấn luyện một decoder-only Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* nhỏ cho mô hình hóa ngôn ngữ ở cấp ký tự.

Corpus minh họa là Tiny Shakespeare. Mô hình đọc tiền tố ký tự và sinh thêm văn bản theo mẫu đã học. Bài nhắm quy mô chạy được trên laptop và tham khảo thiết kế nanoGPT của Karpathy, rồi nối lại theo các khối đã học.

## Khái niệm

```mermaid
flowchart TD
    X["ID đầu vào B × N"] --> E["Embedding token và vị trí"]
    E --> R["Khối lặp L lần"]
    R --> T["RMSNorm và LM head dùng chung weight"]
    T --> Y["Logits B × N × V"]
    Y --> L["Cross-entropy với nhãn dịch bước"]
    Y --> S["Lấy mẫu token tiếp theo"]
```

Trong mỗi khối pre-norm: RMSNorm → MHA nhân quả → cộng residual, rồi RMSNorm → SwiGLU FFN → cộng residual. Bài 03 trình bày nhiều đầu, bài 07 trình bày mặt nạ và loss. Vị trí dùng embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* có học, có thể đổi sang RoPE ở bài tập.

### Thành phần được triển khai

- `GPTConfig`: cỡ từ vựng, số tầng, số đầu, chiều mô hình và siêu tham số.
- `MultiHeadAttention`: attention theo lô có mặt nạ, dùng `scaled_dot_product_attention` trong triển khai PyTorch.
- `SwiGLUFFN`: feed-forward có cổng.
- `Block`: pre-norm cùng residual cho attention và FFN.
- `GPT`: embedding, xếp khối, LM head và `generate()`.
- Vòng huấn luyện với AdamW, lịch giảm cosine và clipping gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*.
- Tokenizer *(chú thích: công cụ chia văn bản thành token)* cấp ký tự dùng dữ liệu Shakespeare.

### Phạm vi của bản học

Dùng vị trí có học để giảm phức tạp của triển khai đầu tiên. Bài tập yêu cầu đổi sang RoPE. Vòng sinh tính lại tiền tố, bài tập sẽ thêm KV cache. `F.scaled_dot_product_attention` có thể chọn kernel FlashAttention khi phần cứng, dtype và kích thước tương thích. Mỗi khối hiện có một FFN; MoE là mở rộng từ bài 11.

### Mục tiêu minh họa

Bản gốc lấy Mac M2 và mô hình bốn tầng, bốn đầu, $d_{\rm model}=128$ học 2.000 bước làm ví dụ. Loss học có thể giảm từ khoảng 4,2 xuống 1,5 sau khoảng sáu phút ở cấu hình đó. Phần văn bản sinh có thể học xuống dòng, cấu trúc kịch và tên như `ROMEO:`. Đo validation loss trên 10% cuối văn bản và so với loss học để phát hiện quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)*. Thời gian và loss thực phụ thuộc phần cứng, dữ liệu và siêu tham số.

![Mỗi khối giữ kích thước B × N × d. LM head đổi chiều cuối từ d sang kích thước vocab V.](assets/n5-block-stack.png)

*Mỗi khối giữ kích thước B × N × d. LM head đổi chiều cuối từ d sang kích thước vocab V.*

## Thực hành

Bài dùng PyTorch; bản CPU có thể dùng để kiểm chứng. Phần bài học mô tả nạp Tiny Shakespeare, tokenizer ký tự, chia 90/10, huấn luyện với bf16 autocast nếu hỗ trợ và lấy mẫu. Tại commit này, `code/main.py` tìm `tinyshakespeare.txt` cạnh script rồi dùng đoạn văn bản nhúng sẵn nếu chưa có tệp. Cấu hình chạy mặc định là ba tầng, chiều 64, cửa sổ 64 và 500 bước AdamW với LR cố định. Muốn lặp các mốc 4/4/128 và 2.000 bước của phần minh họa, cần đổi tương ứng cấu hình và dùng corpus đủ dài.

### Bước 1. Dữ liệu

```python
text = open("tinyshakespeare.txt").read()
chars = sorted(set(text))
stoi = {c: i for i, c in enumerate(chars)}
itos = {i: c for c, i in stoi.items()}
encode = lambda s: [stoi[c] for c in s]
decode = lambda xs: "".join(itos[x] for x in xs)
```

Ví dụ có khoảng 65 ký tự khác nhau. Tokenizer ánh xạ ký tự thành số nguyên và giải mã ngược, không cần BPE. Phân biệt ký tự Unicode với byte nếu đổi corpus.

### Bước 2. Mô hình

Khối giống bài 05 với pre-norm, RMSNorm, SwiGLU và causal MHA. Cấu hình 4 tầng, 4 đầu và 128 chiều được bài ước lượng khoảng 800K tham số.

### Bước 3. Vòng huấn luyện

Lấy ngẫu nhiên batch *(chú thích: nhóm mẫu xử lý cùng lúc)* cửa sổ dài 256 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*. Chạy forward, tính cross-entropy nhãn dịch bước, backward, bước AdamW rồi ghi kết quả.

```python
for step in range(max_steps):
    x, y = get_batch("train")
    logits = model(x)
    loss = F.cross_entropy(logits.view(-1, vocab_size), y.view(-1))
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
    opt.step()
    opt.zero_grad()
```

### Bước 4. Lấy mẫu

Từ prompt ban đầu, chạy forward, lấy mẫu từ logits cuối sau khi lọc top-p, nối token vừa sinh và lặp. Dừng sau 500 token trong ví dụ.

### Bước 5. Đọc đầu ra

Ví dụ kết quả giả kiểu kịch sau 2.000 bước:

```
ROMEO:
Away and mild will not thy friend, that thou shalt wit:
The chief that well shame and hath been his friends,
...
```

Đây là văn bản sinh từ mô hình minh họa, mang kiểu xuống dòng và từ vựng giống corpus. Dùng thêm validation loss để đo khả năng mô hình hóa.

## Áp dụng

1. **Đổi tokenizer.** Thử BPE như `tiktoken.get_encoding("cl100k_base")`. Kích thước từ vựng tăng từ hàng chục lên khoảng 100.000 mục với riêng bộ mã này. Cần tính lại embedding, LM head và dung lượng mô hình.
2. **Dữ liệu lớn hơn.** Ví dụ OpenWebText hoặc fineweb-edu theo điều khoản dữ liệu. Bài ước lượng khoảng 24 giờ trên A100 cho GPT 125M và 10 tỉ token ở một giả định thông lượng; đo tokens/s thực trước khi lập lịch.
3. **Thêm RoPE, KV cache và kernel attention.** Các bài tập dùng lại kỹ thuật của bài 04 và 12.

Đường huấn luyện và sinh vẫn giống mô hình nghiên cứu decoder-only lớn hơn: tăng quy mô khối, dữ liệu và lượt học rồi bổ sung tối ưu phân tán.

## Đầu ra của bài

Lưu ở `outputs/skill-transformer-review.md` để rà việc tích hợp các phần trong 13 bài trước.

```markdown
---
name: transformer-review
description: Rà soát mô hình Transformer tự xây theo các thành phần của 13 bài đầu.
version: 1.0.0
phase: 7
lesson: 14
tags: [transformers, review, capstone]
---

Với repo PyTorch hoặc JAX viết từ đầu, trả về:
1. Attention. Mặt nạ nhân quả, Chia sqrt(d_head), tách và nối đầu, FlashAttention khi có hỗ trợ. Xem GQA nếu `d_model ≥ 1024`.
2. Vị trí. RoPE hoặc embedding tuyệt đối có học cho mô hình nhỏ. Kiểm giới hạn ngữ cảnh của bảng nếu dùng mã tuyệt đối.
3. Khối. Pre-norm, RMSNorm, SwiGLU, residual ở mọi mô-đun. Ghi lựa chọn bias ở lớp tuyến tính.
4. Huấn luyện. AdamW hoặc Muon, cosine LR và warmup tuyến tính, clipping chuẩn 1,0, bf16 autocast nơi hỗ trợ, chia sẻ trọng số embedding và LM head.
5. Loss. Nhãn dịch bước, bỏ padding, ghi train/val loss đều.
Nêu rõ nếu chọn post-norm, LayerNorm hoặc LM head riêng. Mặt nạ nhân quả của decoder phải được kiểm. Đánh dấu khi thiếu tập validation, thiếu clipping, LR trên 1e-3 không warmup hoặc block_size vượt bảng vị trí. Thử `python code/main.py` toàn luồng và dùng validation loss dưới 2,5 trên Tiny Shakespeare làm mốc rà thử nano config.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/14-build-a-transformer-capstone/outputs/skill-transformer-review.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` và thử đạt validation loss cuối dưới 2,0. Tăng `max_steps` từ 2.000 lên 5.000, kiểm tra loss kiểm định còn giảm không.
2. **Vừa.** Thay embedding vị trí có học bằng RoPE trên Q/K ở `MultiHeadAttention`. Huấn luyện lại và đối chiếu validation loss.
3. **Vừa.** Thêm KV cache trong vòng sinh. Sinh 500 token có và không cache, đo thời gian trên cùng laptop. Bài nêu khoảng tăng tốc 5–20× làm mốc giả thuyết theo cấu hình.
4. **Khó.** Thêm head dự đoán token thứ hai sau vị trí hiện tại, theo ý tưởng MTP của DeepSeek-V3. Huấn luyện chung rồi đo tác động.
5. **Khó.** Thay FFN mỗi khối bằng MoE bốn expert với router top-2. So validation loss tại cùng ngân sách tham số hoạt động.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| nanoGPT | GPT tối giản | Mã hướng dẫn decoder-only với vòng huấn luyện nhỏ. |
| tinyshakespeare | Corpus minh họa | Khoảng 1,1 MB văn bản, dùng cho bài học LM ký tự. |
| Tied embeddings | Dùng chung trọng số | Dùng ma trận token embedding cho phép chiếu sang logits. |
| bf16 autocast | Tính hỗn hợp precision | Một số phép chạy bf16 trong khi tham số hay trạng thái optimizer có thể vẫn ở fp32. |
| Gradient clipping | Chặn chuẩn gradient | Giới hạn chuẩn toàn cục, ví dụ 1,0. |
| Cosine LR | Lịch giảm cosine | Thường có warmup rồi giảm theo đường cosine tới tỉ lệ đã chọn của đỉnh. |
| MFU | Hiệu suất FLOP mô hình | Tỉ lệ giữa FLOP thực hiện hữu ích của mô hình và năng lực đỉnh lý thuyết. |
| Validation loss | Loss trên tập giữ lại | Cross-entropy trên dữ liệu không dùng cập nhật tham số. |

## Đọc thêm

- [The Annotated Transformer (Harvard NLP)](https://nlp.seas.harvard.edu/annotated-transformer/) · Triển khai Transformer có chú thích.

---

[← Bài trước](/topics/ai-engineering/sections/transformers-deep-dive/lessons/scaling-laws) · [Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive) · [Bài sau →](/topics/ai-engineering/sections/transformers-deep-dive/lessons/attention-variants)
