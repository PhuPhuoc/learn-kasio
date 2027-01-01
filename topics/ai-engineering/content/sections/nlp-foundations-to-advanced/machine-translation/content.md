---
schema: 1
id: machine-translation
legacyId: phase-05-nlp-foundations-to-advanced/11-machine-translation
title: Dịch máy
order: 11
numLabel: "11"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 05, bài 10 và 04
summary: Dịch máy thúc đẩy sự phát triển của encoder–decoder, attention và transformer.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/11-machine-translation/docs/en.md
---

## Vấn đề

Độ dài, thứ tự từ và cách diễn đạt thay đổi giữa hai ngôn ngữ. “I miss you” thành “tu me manques” trong tiếng Pháp, gần nghĩa đen “bạn là người mà tôi thấy thiếu”. Căn chỉnh từng từ không đủ. Ta thử encoder–decoder tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* đa ngôn ngữ, tokenizer *(chú thích: công cụ chia văn bản thành token)* từ con, beam search và bộ thước đo BLEU/chrF, cùng các lỗi có thể lọt vào hệ thực tế.

Một từ nguồn có thể cần nhiều từ đích, hoặc nhiều từ nguồn cùng biểu thị một thành phần đích. Thành ngữ làm việc đối chiếu từng từ đặc biệt khó. Chính việc đo được chất lượng dịch và khoảng cách dai dẳng với chất lượng dịch tay đã thúc đẩy các bước từ encoder–decoder sang attention và transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*. Hai ví dụ encoder–decoder đa ngôn ngữ trong bài là NLLB-200 và mBART.

## Khái niệm

```mermaid
flowchart TD
    S["Câu và mã ngôn ngữ nguồn"] --> T["Token hóa nguồn"]
    T --> E["Trạng thái encoder"]
    L["Mã ngôn ngữ đích"] --> D["Decoder với cross-attention"]
    E --> D
    D --> B["Beam search"]
    B --> O["Bản dịch"]
```

Encoder–decoder transformer học trên văn bản song song. Encoder đọc từ con của câu nguồn, decoder sinh từng đơn vị đích qua cross-attention. Ghép token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, khôi phục hoa/thường nếu cần và so với bản dịch tham chiếu.

- **Tokenizer.** SentencePiece với vocab dùng chung nhiều ngôn ngữ tạo phần biểu diễn chia sẻ, hữu ích cho chuyển giao zero-shot.
- **Cỡ mô hình.** NLLB-200 distilled 600M là bản thử nhỏ, 3.3B lớn hơn, 54.5B là cấu hình nghiên cứu dùng trong bài.
- **Giải mã.** Beam 4–5, length penalty chống thiên vị câu quá ngắn, ràng buộc thuật ngữ với văn bản chuyên ngành.

![Hai đường giao nhau làm rõ rằng danh từ và tính từ đổi thứ tự trong bản dịch.](assets/seq2seq-alignment.png)

*Hai đường giao nhau làm rõ rằng danh từ và tính từ đổi thứ tự trong bản dịch.*

## Thực hành

### Bước 1. Gọi mô hình tiền huấn luyện

```python
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

model_id = "facebook/nllb-200-distilled-600M"
tok = AutoTokenizer.from_pretrained(model_id, src_lang="eng_Latn")
model = AutoModelForSeq2SeqLM.from_pretrained(model_id)

src = "The cats are running."
inputs = tok(src, return_tensors="pt")

out = model.generate(
    **inputs,
    forced_bos_token_id=tok.convert_tokens_to_ids("fra_Latn"),
    num_beams=5,
    length_penalty=1.0,
    max_new_tokens=64,
)
print(tok.batch_decode(out, skip_special_tokens=True)[0])
```

```text
Les chats courent.
```

`src_lang` chọn ngôn ngữ nguồn. `forced_bos_token_id` xác định token ngôn ngữ đích cho decoder. mBART và M2M-100 có cách dùng mã riêng, phải xem checkpoint.

### Bước 2. BLEU và chrF

BLEU lấy trung bình nhân precision n-gram 1–4 và phạt đầu ra quá ngắn, trong khoảng 0–100. Các mốc 30, 40, 50 trong bài chỉ minh họa; độ chênh dưới một điểm cần xem theo độ biến động và cặp ngôn ngữ. chrF tính F-score theo n-gram ký tự, nhạy với điểm tương đồng ở từ biến hình.

```python
import sacrebleu

hypotheses = ["Les chats courent."]
references = [["Les chats courent."]]

bleu = sacrebleu.corpus_bleu(hypotheses, references)
chrf = sacrebleu.corpus_chrf(hypotheses, references)
print(f"BLEU: {bleu.score:.1f}  chrF: {chrf.score:.1f}")
```

Dùng sacrebleu và ghi chữ ký tokenizer/cấu hình để tái lập.

### Ba tầng đánh giá

- **Heuristic:** BLEU và chrF nhanh, so có tham chiếu nhưng có thể bỏ lỡ diễn đạt tương đương.
- **Thước đo học được:** COMET, BLEURT và BERTScore dùng mô hình ngữ nghĩa. COMET có các biến thể đánh giá theo người.
- **LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* chấm:** dùng rubric cho độ trôi chảy, đủ ý, sắc thái, văn hóa. Bài gốc nêu mức tương đồng khoảng 80% trong một thiết lập rubric tốt.

Kết hợp ít nhất hai họ và hiệu chuẩn trên 50–100 ví dụ đã chấm tay. COMET-QE và LLM chấm có thể đánh giá khi thiếu tham chiếu, hữu ích cho cặp ngôn ngữ ít tài nguyên. Kiểm tra biến thể của BLEURT trước khi dùng chế độ không tham chiếu.

Bài dùng `sacrebleu` cho BLEU và chrF, `unbabel-comet` cho COMET. BLEU và chrF tiện để so với báo cáo cũ và phát hiện hồi quy nhanh. COMET so thông tin ngữ nghĩa với nguồn và tham chiếu theo biến thể đã chọn. LLM chấm theo rubric có thể phục vụ khâu kiểm tra nội dung mở khi thiếu bản dịch chuẩn. Hiệu chuẩn từng thước đo, không chỉ kết quả cuối của cả bộ.

### Bước 3. Lỗi thường gặp khi chạy thật

- **Bịa nội dung.** Đầu ra đọc trôi chảy nhưng thêm dữ kiện ngoài nguồn, thường gặp khi đụng từ vựng của miền lạ. Có thể ràng buộc từ chuyên ngành, theo dõi chênh lệch độ dài và duyệt tay nội dung cần kiểm soát.
- **Sai ngôn ngữ đích.** Bài lưu ý các cặp hiếm là ca cần chú ý với NLLB. Kiểm tra `forced_bos_token_id` và chạy nhận diện ngôn ngữ trên bản dịch trước khi trả.
- **Trôi thuật ngữ.** “Sign up” khi thì `s'inscrire`, khi thì `créer un compte`. Trong giao diện, tính nhất quán của một thuật ngữ qua tài liệu có thể quan trọng hơn việc một câu nghe hay. Dùng từ điển hậu chỉnh hoặc ràng buộc giải mã theo glossary.
- **Sai mức lịch sự.** Chẳng hạn tiếng Pháp có tu/vous, tiếng Nhật có các mức kính ngữ. Nếu mô hình mặc định theo dạng phổ biến khi học, dùng token điều kiện khi được hỗ trợ hoặc tinh chỉnh trên kho cùng văn phong muốn dùng.
- **Đầu ra quá dài khi nguồn ngắn.** Với nguồn dưới khoảng năm token, length penalty có thể chưa kiềm được độ dài. Đặt trần đầu ra theo độ dài nguồn và kiểm tra trên câu ngắn.

### Bước 4. Tinh chỉnh theo miền

```python
from transformers import Trainer, TrainingArguments
from datasets import Dataset

pairs = [
    {"src": "The defendant pleaded guilty.", "tgt": "L'accusé a plaidé coupable."},
]

ds = Dataset.from_list(pairs)


def preprocess(ex):
    return tok(
        ex["src"],
        text_target=ex["tgt"],
        truncation=True,
        max_length=128,
        padding="max_length",
    )


ds = ds.map(preprocess, remove_columns=["src", "tgt"])

args = TrainingArguments(output_dir="out", per_device_train_batch_size=4, num_train_epochs=3, learning_rate=3e-5)
Trainer(model=model, args=args, train_dataset=ds).train()
```

Hợp đồng, văn bản chuyên ngành và thoại game cần thuật ngữ đúng miền. Vài nghìn cặp chất lượng có thể hơn hàng trăm nghìn cặp nhiễu.

## Áp dụng

| Nhu cầu | Mốc thử |
| --- | --- |
| Khoảng 200 ngôn ngữ | NLLB-200 600M hoặc 3.3B |
| Khoảng 50 ngôn ngữ | mBART-large-50-many-to-many |
| Anh–Pháp/Đức/Tây Ban Nha, suy luận gọn | Marian/Helsinki-NLP |
| Chạy trong trình duyệt | Marian ONNX lượng tử hóa |
| Thành ngữ, văn phong hay ngữ cảnh dài | Thử prompt dịch bằng LLM và so chi phí |

LLM đôi khi tốt hơn trên nội dung thành ngữ hoặc tài liệu dài, đổi bằng độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* và chi phí token.

## Đầu ra của bài

Lưu tại `outputs/skill-mt-evaluator.md`.

```markdown
---
name: mt-evaluator
description: Đánh giá bản dịch máy trước khi giao.
version: 1.0.0
phase: 5
lesson: 11
tags: [nlp, translation, evaluation]
---

1. Ghi có tham chiếu hay không, và BLEU/chrF tính được hoặc dự kiến.
2. Kiểm tra đủ ý, đúng ngôn ngữ, đúng mức trang trọng, đúng thuật ngữ và đủ độ dài.
3. Chọn ca theo miền: tên và trích dẫn điều luật, tên thuốc/liều, hoặc placeholder UI như {name}.
4. Kết luận có thể giao, cần rà hoặc chưa đủ điều kiện theo mức độ lỗi.
Kiểm tra ngôn ngữ đầu ra. Khi thiếu tham chiếu, ghi rõ phương pháp QE dùng thay. Với đoạn trên khoảng 1.000 token, thử dịch theo khối và kiểm tra nhất quán.
```

## Bài tập

1. **Dễ.** Dùng NLLB distilled 600M dịch đoạn tiếng Anh năm câu sang Pháp rồi dịch ngược. Đo giữ nghĩa và thay đổi lựa chọn từ.
2. **Vừa.** Thêm `fasttext lid.176` hoặc `langdetect` vào đường gọi dịch để phát hiện đầu ra lệch ngôn ngữ.
3. **Khó.** Tinh chỉnh `nllb-200-distilled-600M` với 5.000 cặp chuyên ngành. Báo BLEU trước/sau trên tập giữ lại và kiểu câu tiến bộ hay giảm.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| BLEU | Precision n-gram kết hợp phạt độ ngắn |
| chrF | F-score trên n-gram ký tự |
| NMT | Dịch máy thần kinh học từ văn bản song song |
| NLLB | Họ dịch khoảng 200 ngôn ngữ |
| Giải mã ràng buộc | Bắt buộc hoặc loại token/chuỗi |
| Ảo giác | Nội dung đầu ra thiếu căn cứ trong nguồn |

## Đọc thêm

- [Costa-jussà et al. (2022). No Language Left Behind: Scaling Human-Centered Machine Translation](https://arxiv.org/abs/2207.04672) · Bài báo NLLB.  
- [Post (2018). A Call for Clarity in Reporting BLEU Scores](https://aclanthology.org/W18-6319/) · Cách công bố BLEU có thể so sánh.  
- [Popović (2015). chrF: character n-gram F-score for automatic MT evaluation](https://aclanthology.org/W15-3049/) · Thước đo chrF gốc.  
- [Hugging Face MT guide](https://huggingface.co/docs/transformers/tasks/translation) · Tinh chỉnh mô hình dịch.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/attention-mechanism) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/text-summarization)
