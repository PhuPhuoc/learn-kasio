---
schema: 1
id: multilingual-nlp
legacyId: phase-05-nlp-foundations-to-advanced/18-multilingual-nlp
title: NLP đa ngôn ngữ
order: 18
numLabel: "18"
durationMin: 45
type: Lý thuyết
language: Python
prereq: Phase 05, bài 04 và 11
summary: Chia sẻ từ vựng và tham số giúp một mô hình chuyển kỹ năng từ ngôn ngữ
  giàu dữ liệu sang ngôn ngữ ít dữ liệu hơn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/18-multilingual-nlp/docs/en.md
---

## Vấn đề

Tiếng Anh có nhiều dữ liệu theo tác vụ, Urdu ít hơn, còn Maithili có thể gần như không có ở miền cần dùng. Mô hình đa ngôn ngữ học trên nhiều ngôn ngữ chung rồi chuyển kỹ năng, ví dụ học cảm xúc bằng nhãn tiếng Anh và chạy zero-shot trên Urdu. Chọn ngôn ngữ nguồn cũng quan trọng như chọn mô hình.

Bài đưa ba quy mô rất chênh lệch để nêu bài toán đuôi dài: dữ liệu theo tác vụ có thể nhiều đến hàng tỉ ví dụ ở tiếng Anh, chỉ hàng nghìn ở Urdu và hầu như vắng mặt ở Maithili. Mô hình dùng chung cho phép dùng nhãn sẵn có để phục vụ ngôn ngữ đích ngay, rồi cải thiện bằng một tập nhãn địa phương nhỏ.

## Khái niệm

```mermaid
flowchart TD
    A["Văn bản nhiều ngôn ngữ"] --> T["Tokenizer và encoder dùng chung"]
    E["Nhãn ở ngôn ngữ nguồn"] --> F["Tinh chỉnh head"]
    T --> F
    F --> Z["Đánh giá ở ngôn ngữ đích"]
    Z -->|"Có 100–500 nhãn đích"| M["Tinh chỉnh few-shot"]
```

Vocabulary chung qua SentencePiece hay WordPiece có thể tái sử dụng mảnh như `anti-` ở Anh và Ý. Encoder chung học đặt `cat`, `chat`, `gato` và các câu tương đương gần nhau. Với **zero-shot**, học nhãn ở ngôn ngữ nguồn rồi suy luận ở đích; ngôn ngữ gần thường chuyển tốt hơn. Với **few-shot**, thêm 100–500 nhãn đích. Mốc trong bài là có thể tiến gần 95–98% mức baseline tiếng Anh trên một số phân loại, nên đo riêng.

Từ vựng chung thường do SentencePiece hoặc WordPiece học trên dữ liệu từ nhiều ngôn ngữ. Hai ngôn ngữ có thể chia sẻ mảnh biểu diễn một hình vị tương tự. mBERT và XLM-R học biểu diễn đa ngôn ngữ qua mục tiêu dự đoán token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* bị che, còn NLLB học giữa nhiều cặp ngôn ngữ qua dịch máy. Tương tự ở cấp câu là tín hiệu giúp chuyển không cần nhãn đích, với chất lượng phụ thuộc ngôn ngữ và tác vụ.

## Các họ mô hình

| Mô hình | Năm | Độ phủ và vai trò |
| --- | --- | --- |
| mBERT | 2018 | 104 ngôn ngữ, học từ Wikipedia |
| XLM-R | 2019 | 100 ngôn ngữ CommonCrawl, base khoảng 270M, large 550M theo bài |
| XLM-V | 2023 | Khoảng một triệu token trong vocab, tăng độ phủ |
| mT5 | 2020 | 101 ngôn ngữ, sinh theo kiến trúc T5 |
| NLLB | 2022 | Khoảng 200 ngôn ngữ cho dịch, gồm 55 ngôn ngữ ít dữ liệu |
| BLOOM | 2022 | 176B, 46 ngôn ngữ tự nhiên cùng 13 ngôn ngữ lập trình |
| Aya-23 | 2024 | 23 ngôn ngữ, mô hình làm theo chỉ dẫn |

Thử XLM-R cho phân loại. Dùng mT5 cho sinh, NLLB cho dịch và Aya hoặc Claude với prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* đa ngôn ngữ khi cần hội thoại.

## Chọn ngôn ngữ nguồn

Quy mô kho tiếng Anh không đảm bảo chuyển giao tốt nhất. Bài nêu đối chiếu German/Russian cho một số ngôn ngữ Slav và Hindi cho một số đích ở Ấn Độ. qWALS đo gần nhau trên đặc trưng WALS. LANGRANK (2019) xếp hạng với cả gần nhau về ngôn ngữ, số lượng dữ liệu và họ ngôn ngữ. Nếu có ngôn ngữ nguồn gần và đủ dữ liệu, so trực tiếp với baseline tiếng Anh.

![Các từ tiếng Anh, Pháp và Tây Ban Nha được nhóm theo nghĩa trong không gian minh họa.](assets/n5-crosslingual-bridge.png)

*Các từ tiếng Anh, Pháp và Tây Ban Nha được nhóm theo nghĩa trong không gian minh họa.*

## Thực hành

### Bước 1. Zero-shot xuyên ngôn ngữ

```python
from transformers import AutoTokenizer, AutoModelForSequenceClassification
import torch

tok = AutoTokenizer.from_pretrained("joeddav/xlm-roberta-large-xnli")
model = AutoModelForSequenceClassification.from_pretrained("joeddav/xlm-roberta-large-xnli")


def classify(text, candidate_labels, hypothesis_template="This text is about {}."):
    scores = {}
    for label in candidate_labels:
        hypothesis = hypothesis_template.format(label)
        inputs = tok(text, hypothesis, return_tensors="pt", truncation=True)
        with torch.no_grad():
            logits = model(**inputs).logits[0]
        entail_score = torch.softmax(logits, dim=-1)[2].item()
        scores[label] = entail_score
    return dict(sorted(scores.items(), key=lambda x: -x[1]))


print(classify("I love this product!", ["positive", "negative", "neutral"]))
print(classify("मुझे यह उत्पाद पसंद है!", ["positive", "negative", "neutral"]))
print(classify("J'adore ce produit !", ["positive", "negative", "neutral"]))
```

Cùng một API có thể chạy ba ngôn ngữ. XLM-R đã học NLI dùng điểm entailment làm điểm phù hợp nhãn.

### Bước 2. Không gian embedding đa ngôn ngữ

```python
from sentence_transformers import SentenceTransformer
import numpy as np

model = SentenceTransformer("sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")

pairs = [
    ("The cat is sleeping.", "Le chat dort."),
    ("The cat is sleeping.", "El gato está durmiendo."),
    ("The cat is sleeping.", "Die Katze schläft."),
    ("The cat is sleeping.", "The dog is barking."),
]

for eng, other in pairs:
    emb_eng = model.encode([eng], normalize_embeddings=True)[0]
    emb_other = model.encode([other], normalize_embeddings=True)[0]
    sim = float(np.dot(emb_eng, emb_other))
    print(f"  {eng!r} <-> {other!r}: cos={sim:.3f}")
```

Câu dịch tương đương thường nằm gần. Câu tiếng Anh khác ý có thể xa hơn, cho phép tìm kiếm, phân cụm và tính similarity xuyên ngôn ngữ.

### Bước 3. Tinh chỉnh few-shot

```python
from transformers import TrainingArguments, Trainer
from datasets import Dataset


def few_shot_finetune(base_model, base_tokenizer, examples):
    ds = Dataset.from_list(examples)

    def tokenize_fn(ex):
        out = base_tokenizer(ex["text"], truncation=True, max_length=128)
        out["labels"] = ex["label"]
        return out

    ds = ds.map(tokenize_fn)
    args = TrainingArguments(
        output_dir="out",
        per_device_train_batch_size=8,
        num_train_epochs=5,
        learning_rate=2e-5,
        save_strategy="no",
    )
    trainer = Trainer(model=base_model, args=args, train_dataset=ds)
    trainer.train()
    return base_model
```

Với 100–500 ví dụ đích, thử 5 epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* và `learning_rate=2e-5`. LR quá cao có thể làm hỏng căn chỉnh đã học, nên đo lại các ngôn ngữ sau tinh chỉnh.

## Đánh giá

Báo accuracy từng ngôn ngữ trên tập giữ lại, so với mô hình đơn ngôn ngữ khi đủ dữ liệu. Kiểm tra tên thực thể ở hệ chữ đích và liệu hai câu đồng nghĩa qua ngôn ngữ có cùng dự đoán.

## Áp dụng

| Tác vụ | Mốc thử |
| --- | --- |
| Phân loại | XLM-R base tinh chỉnh |
| Zero-shot | `joeddav/xlm-roberta-large-xnli` |
| Embedding câu | `paraphrase-multilingual-MiniLM-L12-v2` |
| Dịch | `facebook/nllb-200-distilled-600M` |
| Sinh | Aya-23, mT5-XXL hoặc LLM có độ phủ phù hợp |
| Ngôn ngữ ít dữ liệu | XLM-V hoặc tinh chỉnh từ ngôn ngữ nguồn gần |

### Chi phí token hóa không đều

**Fertility cao:** một câu Hindi có thể tốn gấp 3–5 lần token của câu Anh tương đương theo ví dụ, làm hụt ngữ cảnh, tốc độ và chi phí. **Biến thể chữ:** lỗi gõ, dấu, hoa/thường và Unicode có thể mã hóa rất khác. **Áp lực năng lực:** nhiều token và độ phủ thấp khiến mô hình phải xử lý nhiều mảnh để hiểu cùng ý, có thể suy yếu hình thái từ trong suy luận dù loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* huấn luyện ổn. Đo token mỗi từ trên tập đích, thử vocab rộng như XLM-V và fallback byte cho hệ chữ hiếm.

Khi vocab nghiêng về tiếng Anh, Pháp, Tây Ban Nha, Trung hoặc Đức, nhiều biến thể trong ngôn ngữ ít dữ liệu bị tách thành các dãy mảnh xa nhau. Tăng dữ liệu học không tự sửa được cách chia mảnh. Có thể kiểm trên văn bản đích chưa dùng khi huấn luyện và thử `byte_fallback=True` của SentencePiece hoặc BPE cấp byte kiểu GPT-2. XLM-V trong bài dùng từ vựng cỡ một triệu token để tăng độ bao phủ.

## Đầu ra của bài

Lưu tại `outputs/skill-multilingual-picker.md`.

```markdown
---
name: multilingual-picker
description: Lập kế hoạch NLP nhiều ngôn ngữ.
version: 1.0.0
phase: 5
lesson: 18
tags: [nlp, multilingual, cross-lingual]
---

1. So ngôn ngữ nguồn giàu dữ liệu với nguồn gần về kiểu hình theo LANGRANK/qWALS.
2. Chọn XLM-R, mT5, NLLB hoặc Aya-23 theo tác vụ.
3. Dự trù 100–500 nhãn đích cho few-shot nếu khả thi.
4. Báo accuracy từng ngôn ngữ, tính nhất quán xuyên ngôn ngữ và entity-F1 trên hệ chữ khác Latin.
Đo độ phủ token; với Amharic, Tigrinya và các hệ chữ hiếm, thử SentencePiece byte_fallback=True hoặc byte-level BPE.
```

## Bài tập

1. **Dễ.** Chạy zero-shot trên 10 câu mỗi ngôn ngữ Anh, Pháp, Hindi và Ả Rập. Báo accuracy riêng và so chênh.
2. **Vừa.** Dùng `paraphrase-multilingual-MiniLM-L12-v2` tạo retriever, truy bằng tiếng Anh trên kho hỗn hợp rồi đo recall@5.
3. **Khó.** So nguồn tiếng Anh với Hindi cho phân loại Hindi, dùng cùng 500 ví dụ đích cho few-shot trong cả hai. Báo nguồn nào thắng và bao nhiêu.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Mô hình đa ngôn ngữ | Chung từ vựng và tham số qua các tiếng |
| Chuyển giao | Học ở nguồn, chạy ở đích |
| Zero-shot | Chưa dùng nhãn đích để tinh chỉnh |
| Few-shot | Tinh chỉnh với ít nhãn đích |
| mBERT | BERT đa ngôn ngữ học trên Wikipedia |
| XLM-R | RoBERTa đa ngôn ngữ học trên CommonCrawl |
| NLLB | Họ mô hình dịch nhiều ngôn ngữ của Meta |

## Đọc thêm

- [Conneau et al. (2019). Unsupervised Cross-lingual Representation Learning at Scale](https://arxiv.org/abs/1911.02116) · Tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* XLM-R quy mô lớn.  
- [Pires, Schlinger, Garrette (2019). How Multilingual is Multilingual BERT?](https://arxiv.org/abs/1906.01502) · Phân tích chuyển giao mBERT.  
- [Costa-jussà et al. (2022). No Language Left Behind](https://arxiv.org/abs/2207.04672) · NLLB.  
- [Üstün et al. (2024). Aya Model: An Instruction Finetuned Open-Access Multilingual Language Model](https://arxiv.org/abs/2402.07827) · Aya đa ngôn ngữ.  
- [Language Similarity Predicts Cross-Lingual Transfer Learning Performance (2026)](https://www.mdpi.com/2504-4990/8/3/65) · Dự đoán hiệu quả theo tương đồng ngôn ngữ.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/chatbots-rule-to-neural) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/subword-tokenization)
