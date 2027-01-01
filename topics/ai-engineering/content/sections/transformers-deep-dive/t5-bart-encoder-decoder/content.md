---
schema: 1
id: t5-bart-encoder-decoder
legacyId: phase-07-transformers-deep-dive/08-t5-bart-encoder-decoder
title: T5 và BART — Mô hình encoder–decoder
order: 8
numLabel: "08"
durationMin: 45
type: Lý thuyết
language: Python
prereq: Phase 07, bài 05 (Transformer đầy đủ), bài 06 (BERT) và bài 07 (GPT)
summary: Ghép encoder đọc nguồn với decoder sinh đích tạo kiến trúc cho những
  bài toán ánh xạ một đầu vào thành một đầu ra, như dịch, tóm tắt, viết lại và
  chép lời.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/docs/en.md
---

## Vấn đề

GPT dùng decoder-only và BERT dùng encoder-only. Nhiều tác vụ lại có đầu vào và đầu ra riêng biệt:

- Dịch từ tiếng Anh sang tiếng Pháp.
- Nén bài 5.000 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* thành khoảng 200 token.
- Chép lời từ token audio sang token chữ.
- Trích thông tin từ văn xuôi thành JSON.

Encoder tạo biểu diễn nguồn, decoder đọc biểu diễn ấy bằng cross-attention rồi sinh đầu ra. Huấn luyện trên phía đích với nhãn dịch một token. Mục tiêu cross-entropy giống LM nhân quả, thêm điều kiện là chuỗi nguồn đã mã hóa.

**T5** (Raffel và cộng sự, 2019) là Text-to-Text Transfer Transformer. Chuyển tác vụ NLP thành văn bản vào, văn bản ra, dùng chung kiến trúc, từ vựng và loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*. Tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* bằng cách thay các đoạn từ rồi dự đoán phần bị che. **BART** (Lewis và cộng sự, 2019) là Bidirectional and Auto-Regressive Transformer. Làm nhiễu đầu vào bằng nhiều cách rồi yêu cầu tái tạo văn bản gốc.

Kiến trúc này vẫn được dùng cho Whisper, nhiều hệ dịch, mô hình sinh chỉnh sửa code có đầu vào riêng, cùng Flan-T5 cho các tác vụ có hướng dẫn.

## Khái niệm

```mermaid
flowchart TD
    S["Token nguồn"] --> E["Encoder hai chiều"]
    Y["Token đích đã có"] --> D["Self-attention có mặt nạ"]
    D --> C["Cross-attention của decoder"]
    E -->|"K và V từ nguồn"| C
    C --> F["FFN"]
    F --> L["Logits token đích kế tiếp"]
```

### Vòng forward

Encoder nhận nguồn dài $N_{\rm src}$ và trả ma trận *(chú thích: bảng số xếp theo hàng và cột)* $(N_{\rm src},d_{\rm model})$. Khối decoder lần lượt chạy self-attention có mặt nạ, cross-attention với biểu diễn nguồn và FFN. Lớp dự đoán trả logits *(chú thích: vector điểm số thô trước khi qua softmax)*. Với một đầu vào, chạy encoder một lần và tái sử dụng biểu diễn nguồn ở mọi bước giải mã. Có thể cache cả các phép chiếu K/V của cross-attention nữa.

### T5 tiền huấn luyện bằng che đoạn

Chọn các đoạn ngẫu nhiên với độ dài trung bình khoảng ba token, tổng khoảng 15%. Thay mỗi đoạn bằng sentinel riêng như `<extra_id_0>`, `<extra_id_1>`. Phía đích chỉ sinh những đoạn bị bỏ cùng sentinel báo vị trí.

```
source: The quick <extra_id_0> fox jumps <extra_id_1> dog
target: <extra_id_0> brown <extra_id_1> over the lazy
```

Ví dụ bỏ “brown” và “over the lazy”. Tín hiệu này làm đích ngắn hơn tái tạo cả câu. Bài báo T5 so với MLM kiểu BERT và prefix-LM kiểu UniLM trong các thử nghiệm loại bỏ thành phần.

### BART tiền huấn luyện bằng khử nhiễu

BART thử năm cách tạo nhiễu:

1. Che token.
2. Xóa token.
3. Text infilling: đổi một đoạn bất kỳ thành một dấu che, mô hình tự xác định số token phải điền.
4. Hoán vị câu.
5. Xoay thứ tự token trong tài liệu quanh một điểm cắt.

Kết hợp infilling với hoán vị câu cho kết quả downstream tốt trong bài báo. Decoder tái tạo toàn bộ bản sạch, nên ở cùng chiều dài nguồn, số token đích thường nhiều hơn mục tiêu T5 chỉ sinh đoạn che.

### Suy luận

Sinh từng token tương tự GPT. Có thể dùng greedy, beam hoặc top-p. Beam rộng 4–5 là một mốc thường thử trong dịch và tóm tắt, vốn có ràng buộc theo nguồn.

### Chọn kiến trúc theo tác vụ

| Tác vụ | Phương án | Lý do |
| --- | --- | --- |
| Dịch | Encoder–decoder thường phù hợp | Chuỗi nguồn rõ, beam search có ích. |
| Tiếng nói sang chữ | Encoder–decoder như Whisper | Encoder biến audio thành đặc trưng riêng. |
| Hội thoại và suy luận | Decoder-only phổ biến | Lịch sử hội thoại có thể nối thành một chuỗi. |
| Hoàn thành code | Decoder-only thường dùng | Hỗ trợ tiền tố dài, ví dụ Qwen2.5-Coder. |
| Tóm tắt | Cả hai | BART và PEGASUS là mốc mạnh, decoder mới cũng có thể đạt chất lượng. |
| Trích xuất cấu trúc | Cả hai | T5 biểu diễn cả đầu vào và định dạng đích dưới dạng văn bản. |

Từ khoảng 2022, decoder-only tinh chỉnh theo chỉ dẫn dùng prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* để xử lý nhiều mục tiêu trên cùng một kiến trúc. Encoder–decoder vẫn mạnh khi nguồn có cấu trúc riêng, khác modality hoặc cần giải mã chặt với beam.

![Ba bước decoder tái sử dụng cùng K/V nguồn. Các mũi tên ngang mang token đích đã sinh.](assets/encoder-decoder.png)

*Ba bước decoder tái sử dụng cùng K/V nguồn. Các mũi tên ngang mang token đích đã sinh.*

## Thực hành

Dùng `code/main.py` để thử span corruption kiểu T5 trên corpus nhỏ. Đây là phần có thể kiểm độc lập với mạng.

### Bước 1. Che đoạn

```python
def corrupt_spans(tokens, mask_rate=0.15, mean_span=3.0, rng=None):
    """Pick spans summing to ~mask_rate of tokens. Return (corrupted_input, target)."""
    n = len(tokens)
    n_mask = max(1, int(n * mask_rate))
    n_spans = max(1, int(round(n_mask / mean_span)))
    ...
```

Khối code trên là phác thảo với `...`; xem script của bài để chạy đầy đủ. Phía đích đi theo quy ước minh họa `<sent0> span0 <sent1> span1 ...`. Phía nguồn giữ token sạch và một sentinel tại mỗi vị trí đoạn đã bỏ.

### Bước 2. Kiểm tra vòng khôi phục

Dùng từng sentinel trong đầu vào để lấy đúng đoạn ở đích và chèn lại vào vị trí gốc. Bản khôi phục phải giống câu sạch. Phép kiểm này bắt sai chỉ số và nhầm thứ tự mà vòng học có thể không báo ngay.

### Bước 3. Các hàm làm nhiễu BART

Viết `token_mask`, `token_delete`, `text_infill`, `sentence_permute`, `document_rotate`. Nối hai hàm rồi quan sát đầu ra bị nhiễu so với bản gốc.

## Áp dụng

Ví dụ T5 trên Hugging Face:

```python
from transformers import T5ForConditionalGeneration, T5Tokenizer
tok = T5Tokenizer.from_pretrained("google/flan-t5-base")
model = T5ForConditionalGeneration.from_pretrained("google/flan-t5-base")

inputs = tok("translate English to French: Attention is all you need.", return_tensors="pt")
out = model.generate(**inputs, max_new_tokens=32)
print(tok.decode(out[0], skip_special_tokens=True))
```

Tên tác vụ xuất hiện trong văn bản đầu vào. Nhờ dạng văn bản vào và văn bản ra, một mô hình phục vụ nhiều tác vụ. Đây là một tiền thân của kiểu điều khiển bằng chỉ dẫn trong nhiều decoder mới.

## Đầu ra của bài

Lưu tại `outputs/skill-seq2seq-picker.md` để chọn encoder–decoder hoặc decoder-only theo cấu trúc, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* và chất lượng cần đạt.

```markdown
---
name: seq2seq-picker
description: Chọn encoder–decoder hoặc decoder-only cho một tác vụ chuyển chuỗi.
version: 1.0.0
phase: 7
lesson: 8
tags: [transformers, t5, bart, seq2seq]
---

Với dịch, tóm tắt, ASR, trích xuất hay viết lại, phân bố độ dài vào/ra và đánh đổi độ trễ, hãy trả về:
1. Kiến trúc. T5/BART/Whisper kiểu encoder–decoder, decoder-only theo chỉ dẫn, hoặc encoder-only với template cho đầu ra hữu hạn. Nêu lý do.
2. Mục tiêu học. Che đoạn, khử nhiễu, next-token hoặc chọn checkpoint sẵn rồi tinh chỉnh. Ghi checkpoint.
3. Định dạng. Tiền tố kiểu T5, system prompt kiểu decoder-only hoặc token nguồn thô của BART. Ghi BOS/EOS.
4. Giải mã. Beam width và phạt độ dài cho dịch, tóm tắt; nucleus hoặc min-p cho tác vụ đối thoại nếu phù hợp.
5. Đánh giá. BLEU, ROUGE, WER, F1 hoặc exact match, kèm số mẫu tập thử.
Với đầu ra sinh tự do, chọn phương án có decoder. Khi nguồn là hội thoại, so decoder-only để duy trì lịch sử. Với ASR bằng decoder-only, báo đối chiếu Whisper hoặc baseline thích hợp.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/08-t5-bart-encoder-decoder/outputs/skill-seq2seq-picker.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` với câu 30 token. Sau khi che đoạn, chèn từng span đích trở lại vị trí sentinel và xác nhận tái tạo chính xác.
2. **Vừa.** Viết `text_infill` kiểu BART, dùng một `<mask>` cho mỗi đoạn ngẫu nhiên. Đưa một ví dụ mà decoder cần suy ra cả độ dài và nội dung đoạn.
3. **Khó.** Tinh chỉnh `flan-t5-small` trên 200 cặp tiếng Anh → Pig Latin. Đo BLEU với 50 cặp giữ lại và so với `Llama-3.2-1B` trên cùng dữ liệu và ngân sách tính toán.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Encoder–decoder | Transformer seq2seq | Encoder đọc nguồn, decoder nhân quả đọc nguồn qua cross-attention. |
| Cross-attention | Kết nối nguồn và đích | Query từ decoder, K/V từ encoder. |
| Span corruption | Che đoạn kiểu T5 | Thay từng đoạn bằng sentinel, huấn luyện dự đoán lại đoạn. |
| Denoising objective | Học khử nhiễu | Tạo bản nguồn nhiễu và phục hồi chuỗi sạch. |
| Sentinel token | Token đánh dấu đoạn | Nhãn `<extra_id_N>` liên kết đoạn che trong nguồn với nội dung trong đích. |
| Flan | T5 theo chỉ dẫn | T5 được điều chỉnh trên hơn 1.800 tác vụ ở công trình Flan. |
| Beam search | Tìm kiếm giữ k nhánh | Giữ các chuỗi bộ phận điểm cao qua mỗi bước. |
| Teacher forcing | Tiền tố đích chuẩn | Cấp token đích thật ở bước trước khi huấn luyện. |

## Đọc thêm

- [Raffel et al. (2019). Exploring the Limits of Transfer Learning with a Unified Text-to-Text Transformer](https://arxiv.org/abs/1910.10683) · T5 và các so sánh mục tiêu tiền huấn luyện.  
- [Lewis et al. (2019). BART: Denoising Sequence-to-Sequence Pre-training for Natural Language Generation, Translation, and Comprehension](https://arxiv.org/abs/1910.13461) · BART và khử nhiễu seq2seq.  
- [Chung et al. (2022). Scaling Instruction-Finetuned Language Models](https://arxiv.org/abs/2210.11416) · Instruction tuning theo quy mô của Flan.  
- [Radford et al. (2022). Robust Speech Recognition via Large-Scale Weak Supervision](https://arxiv.org/abs/2212.04356) · Encoder–decoder cho nhận dạng và dịch tiếng nói.  
- [HuggingFace `modeling_t5.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/models/t5/modeling_t5.py) · Triển khai T5 tham chiếu.

---

[← Bài trước](/topics/ai-engineering/sections/transformers-deep-dive/lessons/gpt-causal-language-modeling) · [Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive) · [Bài sau →](/topics/ai-engineering/sections/transformers-deep-dive/lessons/vision-transformers)
