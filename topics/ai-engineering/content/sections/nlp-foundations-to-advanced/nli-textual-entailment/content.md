---
schema: 1
id: nli-textual-entailment
legacyId: phase-05-nlp-foundations-to-advanced/21-nli-textual-entailment
title: Suy luận ngôn ngữ tự nhiên — Quan hệ kéo theo
order: 21
numLabel: "21"
durationMin: 60
type: Lý thuyết
language: Python
prereq: Phase 05, bài 05 và 13
summary: Với tiền đề $t $ và giả thuyết $ h $, NLI dự đoán người đọc sẽ kết luận
  $ h$ được hỗ trợ, bị bác bỏ hay chưa thể xác định.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/21-nli-textual-entailment/docs/en.md
---

## Vấn đề

Cần biết claim trong tóm tắt có căn cứ, câu “có” của chatbot có được đoạn truy hồi hỗ trợ hoặc bài báo chưa gán nhãn có nói về thể thao không. Dùng tài liệu làm tiền đề và claim, câu trả lời hay câu diễn đạt nhãn làm giả thuyết. Điểm entailment hỗ trợ quyết định. Neutral báo thiếu căn cứ để kết luận chứ tự nó chưa chứng minh phát biểu sai.

Ba tình huống minh họa dùng chung một phép hỏi: báo cáo tóm tắt có phát biểu thừa không, lời “có” của chatbot có đoạn làm căn cứ không, và có thể gán chủ đề cho 10.000 bài báo chưa nhãn bằng một checkpoint đã học không. Ở hai tình huống đầu, đặt nguồn làm tiền đề và phát biểu hoặc câu trả lời làm giả thuyết. Nhãn trung lập có thể báo thiếu bằng chứng. Với phân loại, diễn đạt mỗi nhãn thành một câu để chấm mức được suy ra.

## Khái niệm

```mermaid
flowchart TD
    A["Tiền đề"] --> M["Encoder đọc hai văn bản"]
    B["Giả thuyết"] --> M
    M --> E["Kéo theo"]
    M --> C["Mâu thuẫn"]
    M --> N["Trung lập"]
```

Với “Con mèo ở trên thảm”, “Có một con mèo” được kéo theo, “Không có con mèo” mâu thuẫn, “Con mèo đói” trung lập. NLI theo suy luận tự nhiên của người đọc; câu “John walked his dog” gợi John có chó vì ngữ nghĩa sở hữu, dù logic hình thức cần tiên đề.

**Dữ liệu.** SNLI (2015) có 570.000 cặp từ chú thích ảnh; MultiNLI (2017) có 433.000 cặp ở 10 thể loại, ANLI có mẫu gây khó do người tạo, DocNLI và ConTRoL thử tiền đề dài và suy luận nhiều bước. Encoder BERT, RoBERTa hoặc DeBERTa đọc `[CLS] premise [SEP] hypothesis [SEP]`, head cho ba xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)*. Mốc trong miền của bài trên 90%. Với zero-shot, chuyển nhãn thành câu như “This text is about sports” rồi chọn entailment cao nhất.

![Tiền đề: “Một người đạp xe qua cầu.” Xét từng giả thuyết riêng.](assets/nli-router.png)

*Tiền đề: “Một người đạp xe qua cầu.” Xét từng giả thuyết riêng.*

NLI vận hành theo suy luận thông thường của người đọc. “John dắt chó của mình đi dạo” thường hỗ trợ “John có một con chó”. Một hệ logic hình thức còn cần tiên đề về sở hữu. ANLI được viết đối kháng để làm lộ lỗi của mô hình cũ. DocNLI và ConTRoL mở rộng tiền đề tới độ dài tài liệu nhằm thử suy luận nhiều bước và bằng chứng ở xa. Trong đường gọi zero-shot của Hugging Face, có thể chuyển mỗi nhãn thành một giả thuyết rồi chọn điểm entailment cao nhất.

## Thực hành

### Bước 1. NLI tiền huấn luyện

```python
from transformers import pipeline

nli = pipeline("text-classification",
               model="facebook/bart-large-mnli",
               top_k=None)  # return all labels; replaces deprecated return_all_scores=True

premise = "The cat is sleeping on the couch."
hypothesis = "There is a cat in the room."

result = nli({"text": premise, "text_pair": hypothesis})[0]
print(result)
# [{'label': 'entailment', 'score': 0.97},
#  {'label': 'neutral', 'score': 0.02},
#  {'label': 'contradiction', 'score': 0.01}]
```

Thử BART-large-MNLI hoặc DeBERTa-v3 học trên nhiều tập; đối chiếu miền và độ dài.

### Bước 2. Phân loại zero-shot

```python
zs = pipeline("zero-shot-classification", model="facebook/bart-large-mnli")

text = "The stock market rallied after the central bank cut interest rates."
labels = ["finance", "sports", "politics", "technology"]

result = zs(text, candidate_labels=labels)
print(result)
# {'labels': ['finance', 'politics', 'technology', 'sports'],
#  'scores': [0.92, 0.05, 0.02, 0.01]}
```

Mặc định mẫu câu thường là `This example is about {label}.`. Có thể đặt `hypothesis_template`.

### Bước 3. Đo faithfulness cho RAG

```python
def is_faithful(answer, context, threshold=0.5):
    result = nli({"text": context, "text_pair": answer})[0]
    entail = next(s for s in result if s["label"] == "entailment")
    return entail["score"] > threshold
```

Tách đáp án thành phát biểu nguyên tử, so từng phát biểu với đoạn truy hồi rồi báo tỉ lệ được hỗ trợ. Tách claim và calibration đều ảnh hưởng kết quả.

### Bước 4. Baseline tự viết

`code/main.py` dùng độ trùng từ và phủ định để minh họa hai văn bản vào, ba nhãn ra. Mô hình học dùng cross-entropy trên ba loại.

## Các lỗi thường gặp

**Chỉ nhìn giả thuyết** có thể đạt khoảng 60% SNLI vì `not`, `nobody`, `never` tương quan với nhãn; dùng baseline này để dò rò nhãn. **Trùng từ** không đủ, vì câu con có thể mất phủ định; thử HANS hay ANLI. **Tiền đề dài** dễ mất trên 20 điểm F1 ở thiết lập bài, dùng benchmark theo tài liệu. Mẫu diễn đạt nhãn có thể đổi accuracy trên 10 điểm. Với văn bản pháp lý, y sinh hoặc nghiên cứu, thử dữ liệu đúng miền như SciNLI hay MedNLI.

## Áp dụng

Dùng DeBERTa-v3 lớn tổng quát, bản base cho chi phí thấp, BART-MNLI khi thử zero-shot, multilingual-MiniLMv2-MNLI-XNLI cho đa ngôn ngữ. NLI hữu ích làm một lớp kiểm tra căn cứ trong framework đánh giá RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)*. Đo lại theo chiều dài và miền.

## Đầu ra của bài

Lưu tại `outputs/skill-nli-picker.md`.

```markdown
---
name: nli-picker
description: Chọn checkpoint NLI, mẫu nhãn và kế hoạch đánh giá.
version: 1.0.0
phase: 5
lesson: 21
tags: [nlp, nli, zero-shot]
---

1. Ghi checkpoint và lý do theo miền, chiều dài, ngôn ngữ.
2. Nếu zero-shot, đưa mẫu diễn đạt nhãn và ví dụ.
3. Hiệu chuẩn ngưỡng entailment.
4. Đo tập giữ lại, baseline chỉ giả thuyết và tập đối kháng.
Rà ít nhất 100 mẫu gán nhãn khi thử zero-shot. Dùng checkpoint đã kiểm tra tiền đề dài cho tài liệu. NLI là chỉ báo hỗ trợ, cần đo cả bỏ sót và báo nhầm.
```

## Bài tập

1. **Dễ.** Thử BART-large-MNLI trên 20 bộ ba tự viết đủ ba nhãn. Thêm bẫy `I did not eat the cake` và `I ate the cake`, báo accuracy.
2. **Vừa.** So `This text is about {label}`, `The topic is {label}` và `{label}` trên 100 tiêu đề AG News. Báo mức chênh accuracy.
3. **Khó.** Tách claim và chạy NLI trên 50 câu RAG có gold context. So với nhãn tay, tính false-positive và false-negative.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| NLI | Quan hệ ba lớp giữa tiền đề và giả thuyết |
| RTE | Tên cũ của bài nhận diện quan hệ kéo theo |
| Entailment | Tiền đề khiến giả thuyết có căn cứ |
| Contradiction | Tiền đề bác bỏ giả thuyết |
| Neutral | Tiền đề chưa đủ khẳng định hoặc bác bỏ |
| Zero-shot | Diễn đạt nhãn thành giả thuyết và chọn entailment |
| Faithfulness | Mức phát biểu được đoạn truy hồi hỗ trợ |

## Đọc thêm

- [Bowman et al. (2015). A large annotated corpus for learning natural language inference](https://arxiv.org/abs/1508.05326) · SNLI.  
- [Williams, Nangia, Bowman (2017). A Broad-Coverage Challenge Corpus for Sentence Understanding through Inference](https://arxiv.org/abs/1704.05426) · MultiNLI.  
- [Nie et al. (2019). Adversarial NLI](https://arxiv.org/abs/1910.14599) · Adversarial NLI.  
- [Yin, Hay, Roth (2019). Benchmarking Zero-shot Text Classification](https://arxiv.org/abs/1909.00161) · Phân loại zero-shot bằng NLI.  
- [He et al. (2021). DeBERTa: Decoding-enhanced BERT with Disentangled Attention](https://arxiv.org/abs/2006.03654) · DeBERTa.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/structured-outputs-constrained-decoding) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/embedding-models-deep-dive)
