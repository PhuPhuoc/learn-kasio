---
schema: 1
id: text-summarization
legacyId: phase-05-nlp-foundations-to-advanced/12-text-summarization
title: Tóm tắt văn bản
order: 12
numLabel: "12"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 05, bài 02 và 11
summary: Tóm tắt trích xuất chọn câu có sẵn. Tóm tắt diễn giải sinh lời mới để
  cô đọng nội dung.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/12-text-summarization/docs/en.md
---

## Vấn đề

Để rút một bài 2.000 từ còn khoảng 120 từ, có thể chọn ba câu quan trọng hoặc viết lại. Trích xuất là bài xếp hạng, đầu ra giữ nguyên câu nhưng có thể sót ý rải ở nhiều đoạn. Diễn giải là bài sinh có điều kiện, thường đọc trôi chảy nhưng có thể thêm dữ kiện không có trong nguồn.

Bản tóm tắt trích xuất chấm từng câu để trả top-$k$. Do chép nguyên văn, một câu thường vẫn giữ cú pháp gốc, nhưng sự kết hợp có thể làm mất các ý chỉ xuất hiện khi đọc nhiều đoạn. Bản sinh diễn giải có thể nén các ý ấy vào một câu mới, với rủi ro nói sai rất tự tin. Phần thực hành trình bày cả hai và đánh giá lỗi riêng của từng hướng.

## Khái niệm

```mermaid
flowchart TD
    D["Tài liệu"]
    D --> G["Đồ thị độ giống giữa câu"]
    G --> R["TextRank chọn câu điểm cao"]
    D --> E["Encoder transformer"]
    E --> S["Decoder viết bản tóm tắt"]
    R --> V["Đánh giá nội dung và ngữ cảnh"]
    S --> V
```

**TextRank** (Mihalcea và Tarau, 2004) xem câu là nút, cạnh là độ giống, rồi PageRank để lấy các nút quan trọng. **Diễn giải** tinh chỉnh BART, T5 hoặc Pegasus từ cặp tài liệu–tóm tắt. Decoder sinh từng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* qua cross-attention. Pegasus tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* bằng dự đoán các câu trọng yếu bị bỏ.

**ROUGE** đo độ trùng với tham chiếu. ROUGE-1/2 dùng unigram/bigram, ROUGE-L dùng dãy con chung dài nhất. Bài gợi ý mốc minh họa 40–50 ROUGE-L, phụ thuộc tập và quy ước đo.

![Câu sinh có thể lưu loát dù làm thay đổi thông tin cần giữ. Ví dụ tổng hợp.](assets/summarize-collapse.png)

*Câu sinh có thể lưu loát dù làm thay đổi thông tin cần giữ. Ví dụ tổng hợp.*

Ở TextRank, PageRank cho ưu tiên câu có liên hệ với nhiều câu quan trọng khác, rồi chọn những câu có điểm cao nhất. Kiểu tiền huấn luyện gap-sentence của Pegasus nhắm vào việc phục hồi câu bị ẩn và có thể hỗ trợ tóm tắt với ít bước tinh chỉnh. Tên đầy đủ của ROUGE là Recall-Oriented Understudy for Gisting Evaluation. Bài dùng `rouge-score` và báo cả ba biến thể ROUGE-1, ROUGE-2 và ROUGE-L.

## Thực hành

### Bước 1. TextRank

```python
import math
import re
from collections import Counter


def sentence_split(text):
    return re.split(r"(?<=[.!?])\s+", text.strip())


def similarity(s1, s2):
    w1 = Counter(s1.lower().split())
    w2 = Counter(s2.lower().split())
    intersection = sum((w1 & w2).values())
    denom = math.log(len(w1) + 1) + math.log(len(w2) + 1)
    if denom == 0:
        return 0.0
    return intersection / denom


def textrank(text, top_k=3, damping=0.85, iterations=50, epsilon=1e-4):
    sentences = sentence_split(text)
    n = len(sentences)
    if n <= top_k:
        return sentences

    sim = [[0.0] * n for _ in range(n)]
    for i in range(n):
        for j in range(n):
            if i != j:
                sim[i][j] = similarity(sentences[i], sentences[j])

    scores = [1.0] * n
    for _ in range(iterations):
        new_scores = [1 - damping] * n
        for i in range(n):
            total_out = sum(sim[i]) or 1e-9
            for j in range(n):
                if sim[i][j] > 0:
                    new_scores[j] += damping * sim[i][j] / total_out * scores[i]
        if max(abs(s - ns) for s, ns in zip(scores, new_scores)) < epsilon:
            scores = new_scores
            break
        scores = new_scores

    ranked = sorted(range(n), key=lambda k: scores[k], reverse=True)[:top_k]
    ranked.sort()
    return [sentences[i] for i in ranked]
```

Ví dụ dùng từ trùng chuẩn hóa log. Có thể thay bằng cosine TF-IDF. Hệ số suy giảm 0,85 và số lần lặp theo PageRank.

### Bước 2. BART diễn giải

```python
from transformers import pipeline

summarizer = pipeline("summarization", model="facebook/bart-large-cnn")

article = """(long news article text)"""

summary = summarizer(article, max_length=120, min_length=60, do_sample=False)
print(summary[0]["summary_text"])
```

BART-large-CNN học trên CNN/DailyMail nên hợp phong cách tin tức. Với bài báo khoa học, hội thoại hay pháp lý, cân nhắc checkpoint đúng miền hoặc tinh chỉnh.

### Bước 3. Đo ROUGE

```python
from rouge_score import rouge_scorer

scorer = rouge_scorer.RougeScorer(["rouge1", "rouge2", "rougeL"], use_stemmer=True)
scores = scorer.score(reference_summary, generated_summary)
print({k: round(v.fmeasure, 3) for k, v in scores.items()})
```

Stemming làm `run` và `running` được gộp. Ghi tùy chọn stemming và dùng cùng cấu hình giữa các hệ thống.

### Đánh giá ngoài ROUGE

- **BERTScore** so embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* ngữ cảnh.
- **BARTScore** đo độ có khả năng sinh tóm tắt theo nguồn.
- **MoverScore** đo chi phí dịch chuyển giữa các biểu diễn ngữ cảnh.
- **FactCC và QA-based** kiểm tra bám dữ kiện. **G-Eval** dùng rubric LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* cho mạch lạc, nhất quán, trôi chảy, liên quan.

Có thể kết hợp ROUGE-L, BERTScore và giám khảo có rubric. Mốc bài nêu khoảng 80% đồng thuận trong một số thiết lập LLM chấm. Hiệu chuẩn với 50–100 bản tóm tắt chấm tay.

BARTScore kiểm tra mức độ có khả năng sinh bản tóm tắt từ nguồn theo BART tiền huấn luyện. MoverScore dùng Earth Mover’s Distance trên embedding ngữ cảnh để so mức chồng lấp ngữ nghĩa. Các bài nghiên cứu trước thường dùng FactCC hoặc hỏi đáp để bắt lỗi đúng sai. G-Eval dùng rubric về mạch lạc, nhất quán, trôi chảy và liên quan. Theo mốc bài gốc, có thể hiệu chuẩn ROUGE-L, BERTScore và chấm theo rubric trên 50–100 bản tóm tắt do người chấm.

### Bước 4. Tính đúng dữ kiện

Diễn giải có thể đổi John Smith thành John Brown, đổi 25.000 thành 25 triệu, đảo “từ chối” thành “chấp nhận”, hoặc bịa việc CEO đã duyệt. Trích xuất giảm nguy cơ thêm câu mới nhưng vẫn có thể dẫn sai khi bỏ điều kiện, đảo thứ tự hoặc đưa dữ liệu cũ ra khỏi ngữ cảnh.

FactCC chấm câu có được nguồn hỗ trợ không. QA-based đặt câu hỏi có đáp án từ nguồn rồi so đáp án qua bản tóm tắt. Entity-F1 đối chiếu danh sách thực thể, với thực thể chỉ có trong đầu ra là dấu hiệu cần xem lại. Với dữ liệu yêu cầu độ chính xác cao, thử trích xuất trước và kiểm tra sự thật nếu sinh diễn giải.

## Áp dụng

| Nhu cầu | Mốc thử |
| --- | --- |
| Tin tiếng Anh 3–5 câu | `facebook/bart-large-cnn` |
| Bài khoa học | `google/pegasus-pubmed` hoặc T5 tinh chỉnh |
| Nhiều tài liệu dài | LLM ngữ cảnh dài, ví dụ 32k trở lên nếu hợp đầu vào |
| Hội thoại | `philschmid/bart-large-cnn-samsum` |
| Trích xuất | TextRank hoặc LSA/LexRank trong sumy |

So chi phí, độ tái lập và độ chính xác theo tài liệu thật trước khi chọn LLM hay mô hình chuyên biệt.

## Đầu ra của bài

Lưu tại `outputs/skill-summary-picker.md`.

```markdown
---
name: summary-picker
description: Chọn tóm tắt trích xuất/diễn giải và cách đo bám nguồn.
version: 1.0.0
phase: 5
lesson: 12
tags: [nlp, summarization]
---

1. Chọn trích xuất hay diễn giải theo loại tài liệu, yêu cầu kiểm soát, độ dài, chi phí.
2. Nêu TextRank, facebook/bart-large-cnn, google/pegasus-pubmed hoặc LLM.
3. Báo ROUGE-1/2/L bằng rouge-score chung cấu hình stemming, thêm kiểm tra dữ kiện nếu diễn giải.
4. Kiểm tra đổi tên, số, phủ định và thực thể mới.
Kiểm tra tính trung thực với nguồn trước khi dùng bản diễn giải cho nội dung quan trọng. Nếu vượt ngữ cảnh, chia khối và tổng hợp theo tầng.
```

## Bài tập

1. **Dễ.** Chạy TextRank trên năm bài báo. So ba câu đứng đầu với tóm tắt tham chiếu. Đo ROUGE-L và đối chiếu mốc minh họa 30–45 cho nội dung kiểu CNN/DailyMail.
2. **Vừa.** Dùng spaCy lấy thực thể hai phía. Tính recall của thực thể nguồn trong tóm tắt và precision của thực thể tóm tắt so với nguồn. Giải thích precision cao/recall thấp và precision thấp.
3. **Khó.** So BART-large-CNN với Claude hoặc GPT-4 trên 50 bài CNN/DailyMail. Báo ROUGE-L, entity-F1 làm tín hiệu bám nguồn và chi phí mỗi bản. Ghi ca mỗi bên thắng.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Extractive | Chọn câu có sẵn |
| Abstractive | Viết câu mới có điều kiện theo nguồn |
| ROUGE | Độ trùng n-gram hoặc dãy con |
| TextRank | PageRank trên đồ thị câu |
| Factuality | Mức dữ kiện được nguồn hỗ trợ |
| Ảo giác | Nội dung đầu ra thiếu căn cứ trong nguồn |

## Đọc thêm

- [Mihalcea and Tarau (2004). TextRank: Bringing Order into Texts](https://aclanthology.org/W04-3252/) · TextRank.  
- [Lewis et al. (2019). BART: Denoising Sequence-to-Sequence Pre-training](https://arxiv.org/abs/1910.13461) · Tiền huấn luyện BART.  
- [Zhang et al. (2019). PEGASUS: Pre-training with Extracted Gap-sentences](https://arxiv.org/abs/1912.08777) · Dự đoán câu bỏ trống trong Pegasus.  
- [Lin (2004). ROUGE: A Package for Automatic Evaluation of Summaries](https://aclanthology.org/W04-1013/) · Các biến thể ROUGE.  
- [Maynez et al. (2020). On Faithfulness and Factuality in Abstractive Summarization](https://arxiv.org/abs/2005.00661) · Tính trung thực và dữ kiện của bản tóm tắt.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/machine-translation) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/question-answering)
