---
schema: 1
id: bert-masked-language-modeling
legacyId: phase-07-transformers-deep-dive/06-bert-masked-language-modeling
title: BERT — Mô hình hóa ngôn ngữ có che token
order: 6
numLabel: "06"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 07, bài 05 (Transformer đầy đủ), Phase 05, bài 02 (Biểu diễn văn bản)
summary: GPT học dự đoán token kế tiếp. BERT học đoán token bị che từ hai phía,
  tạo biểu diễn hữu ích cho những tác vụ cần đọc toàn bộ đầu vào.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/06-bert-masked-language-modeling/docs/en.md
---

## Vấn đề

Trước khi encoder tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* phổ biến, xây bộ phân tích cảm xúc, NER, hỏi đáp hay suy luận văn bản thường đòi mô hình và dữ liệu gán nhãn riêng. ELMo (2018) cho thấy BiLSTM có thể tạo embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* theo ngữ cảnh tiền huấn luyện. BERT (Devlin và cộng sự, 2018) mở rộng ý tưởng bằng transformer encoder học dự đoán từ thiếu từ ngữ cảnh hai phía, rồi thích ứng sang một tác vụ khác bằng đầu ra tương ứng.

Sau đó BERT, RoBERTa, ALBERT và ELECTRA cho kết quả mạnh ở nhiều benchmark NLP, đi vào tìm kiếm, kiểm duyệt và đối sánh ngữ nghĩa. Encoder-only vẫn phù hợp với phân loại, truy hồi và trích xuất vì thường cần một forward thay vì nhiều lượt sinh token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*. ModernBERT, công bố cuối 2024, mở lên ngữ cảnh 8.192 với RoPE, GeGLU và hỗ trợ FlashAttention.

## Khái niệm

```mermaid
flowchart TD
    S["Chuỗi token sạch"] --> C["Chọn khoảng 15% vị trí"]
    C --> N["Che, thay ngẫu nhiên hoặc giữ nguyên"]
    N --> E["Encoder hai chiều"]
    E --> H["MLM head chấm token"]
    C --> L["Giữ nhãn ở vị trí được chọn"]
    H & L --> P["Cross-entropy ở vị trí có nhãn"]
```

### Tín hiệu huấn luyện

Chọn ngẫu nhiên khoảng 15% token. Câu dưới cố tình chọn hai vị trí để dễ quan sát.

```
input:  the [MASK] brown fox jumps [MASK] the lazy dog
target: the  quick brown fox jumps  over  the lazy dog
```

Đầu vào thay “quick” và “over” bằng `[MASK]`; nhãn tại hai vị trí vẫn là từ gốc. Khi đoán vị trí 1 (đánh số từ 0), encoder có thể dùng “brown fox jumps” ở bên phải. Decoder nhân quả kiểu GPT chỉ đọc phần đầu vào đã tới khi dự đoán token sau.

### Quy tắc che của BERT

Trong khoảng 15% vị trí đã chọn để học:

- 80% thay bằng `[MASK]`.
- 10% thay bằng token ngẫu nhiên.
- 10% giữ nguyên token.

Nhãn cần đoán luôn là token gốc. Token `[MASK]` ít có mặt trong tác vụ suy luận thông thường, nên hai nhánh 10% giúp giảm chênh lệch giữa tiền huấn luyện và dữ liệu đầu vào khi tinh chỉnh.

### Next Sentence Prediction (NSP)

BERT gốc còn dự đoán câu B có nối tiếp câu A không. RoBERTa quan sát có thể bỏ NSP trong cấu hình học của họ và vẫn cải thiện kết quả. Nhiều encoder về sau không dùng mục tiêu NSP riêng.

### ModernBERT

| Thành phần | BERT (2018) | ModernBERT (2024) |
| --- | --- | --- |
| Vị trí | Embedding tuyệt đối có học | RoPE |
| Kích hoạt | GELU | GeGLU |
| Chuẩn hóa | LayerNorm | LayerNorm đặt trước mô-đun con, mặc định không bias ở cấu hình nêu |
| Attention | Đặc | Xen kẽ cục bộ và toàn cục |
| Ngữ cảnh | 512 | 8.192 |
| Tokenizer | WordPiece | BPE |

Bản gốc gọi norm của ModernBERT là RMSNorm. Triển khai tham chiếu dùng `nn.LayerNorm`. Bài nêu lợi thế thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* ở chuỗi 8K nhờ attention cục bộ và kernel phù hợp; kết quả thực phụ thuộc cấu hình đánh giá. [Mã ModernBERT](https://github.com/huggingface/transformers/blob/main/src/transformers/models/modernbert/modeling_modernbert.py)

### Trường hợp chọn encoder

| Tác vụ | Lý do |
| --- | --- |
| Embedding truy hồi và tìm kiếm ngữ nghĩa | Ngữ cảnh hai phía cho biểu diễn cả đoạn. |
| Phân loại cảm xúc, intent, nội dung độc hại | Một forward và tầng phân loại. |
| NER và gán nhãn token | Có trạng thái cho từng vị trí và đọc hai phía. |
| NLI zero-shot | Đầu phân loại được huấn luyện theo quan hệ premise–hypothesis. |
| Rerank cho RAG | Cross-encoder đọc chung query và tài liệu, tránh khâu sinh văn bản. |

![Ở ví dụ này hai vị trí che cần dự đoán “quick” và “over”. Trạng thái của chúng đọc được các token hai phía.](assets/transformer-residual.png)

*Ở ví dụ này hai vị trí che cần dự đoán “quick” và “over”. Trạng thái của chúng đọc được các token hai phía.*

## Thực hành

### Bước 1. Tạo dữ liệu che token

`create_mlm_batch` nhận ID token, cỡ từ vựng và xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* che. Hàm trả ID đã biến đổi và nhãn gốc ở các vị trí được chọn; vị trí còn lại có nhãn `-100` để loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* PyTorch bỏ qua. Đoạn minh họa nhận một đối tượng `random.Random` qua `rng` và cần giá trị `MASK_ID` từ tokenizer *(chú thích: công cụ chia văn bản thành token)*; chữ ký mặc định `rng=None` chưa thiết lập bộ sinh trong khối này.

```python
def create_mlm_batch(tokens, vocab_size, mask_prob=0.15, rng=None):
    input_ids = list(tokens)
    labels = [-100] * len(tokens)
    for i, t in enumerate(tokens):
        if rng.random() < mask_prob:
            labels[i] = t
            r = rng.random()
            if r < 0.8:
                input_ids[i] = MASK_ID
            elif r < 0.9:
                input_ids[i] = rng.randrange(vocab_size)
            # else: keep original
    return input_ids, labels
```

### Bước 2. Chạy encoder nhỏ trên corpus giả

Lắp encoder hai tầng với MLM head trên từ vựng 20 từ và 200 câu. Ví dụ chỉ kiểm forward và kích thước; để cập nhật tham số, chạy vòng huấn luyện bằng PyTorch.

### Bước 3. So các kiểu che

So phân phối ở một câu đã che và một câu không có `[MASK]`. Nhánh thay ngẫu nhiên và giữ nguyên giúp model thấy các vị trí cần đoán mà không có dấu che rõ ràng.

### Bước 4. Gắn đầu phân loại downstream

Thay MLM head bằng đầu phân loại cảm xúc trên dữ liệu nhỏ. Đông cứng encoder để đo chất lượng biểu diễn, rồi có thể so với tinh chỉnh toàn bộ khi đủ dữ liệu.

## Áp dụng

```python
from transformers import AutoModel, AutoTokenizer

tok = AutoTokenizer.from_pretrained("answerdotai/ModernBERT-base")
model = AutoModel.from_pretrained("answerdotai/ModernBERT-base")

text = "Attention is all you need."
inputs = tok(text, return_tensors="pt")
out = model(**inputs).last_hidden_state   # (1, N, 768)
```

Các mô hình embedding kiểu `all-MiniLM-L6-v2` tận dụng backbone encoder đã thích ứng với mục tiêu đối chiếu ngữ nghĩa. Reranker cross-encoder có thể dùng đầu phân loại trên `[CLS] query [SEP] doc [SEP]`. Hai chuỗi tương tác qua attention ở mọi tầng, đổi thêm chi phí tính để lấy điểm phù hợp chi tiết hơn so với bi-encoder.

Với tác vụ sinh token tự hồi quy, dùng decoder hoặc encoder–decoder có mục tiêu sinh phù hợp. Khi cân nhắc một decoder nhỏ linh hoạt hơn cho tác vụ hiểu, so độ trễ và chất lượng trên dữ liệu đích trước.

## Đầu ra của bài

Lưu mẫu ở `outputs/skill-bert-finetuner.md` để chọn backbone, head, dữ liệu, đánh giá và dừng sớm.

```markdown
---
name: bert-finetuner
description: Lập kế hoạch tinh chỉnh encoder BERT cho phân loại, trích xuất hoặc truy hồi.
version: 1.0.0
phase: 7
lesson: 6
tags: [bert, fine-tuning, nlp]
---

Với tác vụ downstream, lượng dữ liệu gán nhãn, độ trễ và thiết bị, hãy trả về:
1. Backbone. ModernBERT-base/large, DeBERTa-v3, multilingual-e5 hoặc mốc khác; nêu một lý do. Thử ModernBERT cho tiếng Anh với ngữ cảnh tới 8K.
2. Head. Phân loại: `[CLS]` → dropout → linear số lớp. NER: linear từng token, có thể thêm CRF. Truy hồi: mean pooling và loss tương phản.
3. Huấn luyện. Optimizer AdamW, LR khoảng `2e-5`, warmup 6–10%, 3–5 epoch, batch và fp16/bf16 theo thiết lập.
4. Đánh giá. Accuracy và F1 cho phân loại, F1 mức thực thể cho NER, MRR/NDCG cho truy hồi. Ghi cỡ tập giữ lại.
5. Dò lỗi. Chọn một rủi ro như rò nhãn, lệch lớp, cắt ngữ cảnh hoặc lệch tokenizer.
Dùng mô hình có decoder cho đầu ra sinh. Khi lớp thiểu số dưới 10%, phân tầng tập đánh giá. Nếu mở toàn bộ backbone với dưới 1.000 ví dụ, so với đông cứng hoặc PEFT để phát hiện quá khớp.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/06-bert-masked-language-modeling/outputs/skill-bert-finetuner.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` và in phân phối che trên 10.000 token. Kiểm tra khoảng 15% vị trí được chọn và khoảng 80% trong nhóm đó thành `[MASK]`.
2. **Vừa.** Triển khai whole-word masking để tất cả từ con của cùng một từ được chọn chung hoặc giữ chung. So accuracy MLM trên 500 câu.
3. **Khó.** Huấn luyện BERT hai tầng, $d=64$, trên 10.000 câu công khai. Gắn đầu phân loại cảm xúc SST-2 vào `[CLS]`. So với decoder-only cùng mức tham số.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| MLM | Đoán token bị chọn | Che hoặc biến đổi các vị trí chọn ngẫu nhiên rồi đoán token gốc. |
| Bidirectional | Đọc hai phía | Khung attention encoder không chặn token sau bằng causal mask. |
| `[CLS]` | Token gộp câu | Token đặc biệt để lấy biểu diễn cấp chuỗi trong BERT. |
| `[SEP]` | Ngăn cách đoạn | Tách hai đoạn như query và tài liệu. |
| NSP | Dự đoán câu tiếp | Mục tiêu phụ trong BERT gốc. |
| Fine-tuning | Thích ứng tác vụ | Học head và có thể cập nhật backbone tùy dữ liệu. |
| Cross-encoder | Bộ xếp lại liên quan | Đọc hai đầu vào chung rồi chấm điểm cặp. |
| ModernBERT | Encoder cập nhật | RoPE, pre-norm LayerNorm, GeGLU, attention cục bộ xen toàn cục và ngữ cảnh 8K. |

## Đọc thêm

- [Devlin et al. (2018). BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding](https://arxiv.org/abs/1810.04805) · Bài báo BERT gốc.  
- [Liu et al. (2019). RoBERTa: A Robustly Optimized BERT Pretraining Approach](https://arxiv.org/abs/1907.11692) · Thiết lập huấn luyện RoBERTa.  
- [Clark et al. (2020). ELECTRA: Pre-training Text Encoders as Discriminators Rather Than Generators](https://arxiv.org/abs/2003.10555) · Học encoder bằng nhận diện token bị thay.  
- [Warner et al. (2024). Smarter, Better, Faster, Longer: A Modern Bidirectional Encoder](https://arxiv.org/abs/2412.13663) · Kiến trúc và thử nghiệm ModernBERT.  
- [HuggingFace `modeling_bert.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/models/bert/modeling_bert.py) · Triển khai BERT trong Hugging Face Transformers.

---

[← Bài trước](/topics/ai-engineering/sections/transformers-deep-dive/lessons/full-transformer) · [Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive) · [Bài sau →](/topics/ai-engineering/sections/transformers-deep-dive/lessons/gpt-causal-language-modeling)
