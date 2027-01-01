---
schema: 1
id: entity-linking
legacyId: phase-05-nlp-foundations-to-advanced/25-entity-linking
title: Liên kết thực thể và khử nhập nhằng
order: 25
numLabel: "25"
durationMin: 60
type: Thực hành
language: Python
prereq: Phase 05, bài 06 và 24
summary: "NER tìm chữ “Paris”. Entity linking chọn mục đúng: thành phố ở Pháp, ở
  Texas, Paris Hilton hay nhân vật thần thoại."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md
---

## Vấn đề

Trong “Jordan beat the press”, nhận ra Jordan là PERSON chưa cho biết Michael Jordan chơi bóng rổ, Michael B. Jordan đóng phim hay Michael I. Jordan nghiên cứu ML. Trong ngữ cảnh khác, Jordan còn có thể là tên nước hay tên riêng. Entity linking ánh xạ một mention tới ID duy nhất trong Wikipedia, Wikidata, DBpedia hoặc KB nội bộ. Hai việc là sinh ứng viên rồi phân giải bằng ngữ cảnh.

“Jordan” trong “Jordan beat the press” có thể là Michael Jordan, nam diễn viên Michael B. Jordan, nhà nghiên cứu Michael I. Jordan, quốc gia Jordan hoặc một tên riêng. Nhãn PERSON giúp lọc nhưng không đủ để chọn danh tính trong số người. Cả tạo ứng viên và phân giải đều có thể huấn luyện, đo độc lập và nối thành pipeline.

## Khái niệm

```mermaid
flowchart TD
    X["Mention và ngữ cảnh"] --> A["Tra alias lấy danh sách ứng viên"]
    A --> R["Chấm điểm ưu tiên theo ngữ cảnh"]
    R --> D{"Đủ tin cậy và có trong KB?"}
    D -->|"Có"| I["ID chuẩn"]
    D -->|"Chưa đủ"| N["NIL"]
```

**Sinh ứng viên:** tra tên trong chỉ mục bí danh. JFK có thể là John F. Kennedy, Jacqueline Kennedy, sân bay hoặc bộ phim. Thường lấy 10–30 ứng viên.

**Khử nhập nhằng:** (1) Milne–Witten lấy $P(\mathrm{entity}\mid\mathrm{mention})$ nhân với điểm tương tự ngữ cảnh; (2) ESS/REL/BLINK mã hóa mention + câu cảnh và mô tả ứng viên, chọn cosine tốt nhất; (3) GENRE sinh tên chuẩn tự hồi quy với trie chứa các tên KB hợp lệ. Hệ như ELQ ghép nhiều bước, còn pipeline tách rời dễ đổi từng bộ phận.

Chẳng hạn alias “JFK” có thể dẫn tới John F. Kennedy, Jacqueline Kennedy, sân bay JFK hoặc phim JFK. Một chỉ mục có thể trả 10–30 ứng viên cho mỗi đoạn nhắc. Họ prior + context của Milne và Witten nhân xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* tên thường chỉ thực thể nào với điểm tương tự ngữ cảnh. Họ embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* như REL hoặc BLINK so mention trong câu với mô tả thực thể. Họ sinh như GENRE ràng buộc giải mã theo trie tên chuẩn rồi ánh xạ về ID trong KB. Thiết kế pipeline thuận tiện khi cần thay độc lập NER, chỉ mục hoặc bộ xếp hạng.

### Hai phép đo

**Candidate recall** là tỉ lệ mention có mục thật trong danh sách. **Top-1/accuracy hoặc F1** đo bước chọn đúng. Nếu candidate recall 80% và disambiguation đúng 99% khi có mục đúng, đầu-cuối khoảng 79,2%.

![Câu: “Paris signed with PSG.” Ứng viên và kết quả dưới đây chỉ dùng để minh họa.](assets/gx-entity-linking.png)

*Câu: “Paris signed with PSG.” Ứng viên và kết quả dưới đây chỉ dùng để minh họa.*

## Thực hành

### Bước 1. Chỉ mục alias

```python
alias_to_entities = {
    "jordan": ["Q41421 (Michael Jordan)", "Q810 (Jordan, country)", "Q254110 (Michael B. Jordan)"],
    "paris":  ["Q90 (Paris, France)", "Q663094 (Paris, Texas)", "Q55411 (Paris Hilton)"],
    "apple":  ["Q312 (Apple Inc.)", "Q89 (apple, fruit)"],
}
```

Dữ liệu trang chuyển hướng và alias Wikipedia/Wikidata có thể có hàng triệu cặp. Lưu theo chỉ mục đảo từ tên tới ID.

### Bước 2. Chấm theo ngữ cảnh

```python
def disambiguate(mention, context, alias_index, entity_desc):
    candidates = alias_index.get(mention.lower(), [])
    if not candidates:
        return None, 0.0
    context_words = set(tokenize(context))
    best, best_score = None, -1
    for entity_id in candidates:
        desc_words = set(tokenize(entity_desc[entity_id]))
        union = len(context_words | desc_words)
        score = len(context_words & desc_words) / union if union else 0.0
        if score > best_score:
            best, best_score = entity_id, score
    return best, best_score
```

Jaccard là baseline nhỏ. Có thể dùng cosine embedding cho mô tả ngữ cảnh và thực thể.

### Bước 3. Kiểu BLINK

```python
from sentence_transformers import SentenceTransformer
encoder = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")

def embed_mention(text, mention_span):
    start, end = mention_span
    marked = f"{text[:start]} [MENTION] {text[start:end]} [/MENTION] {text[end:]}"
    return encoder.encode([marked], normalize_embeddings=True)[0]

def embed_entity(entity_id, description):
    return encoder.encode([f"{entity_id}: {description}"], normalize_embeddings=True)[0]
```

Mã hóa mô tả thực thể khi lập chỉ mục. Lúc chạy, mã hóa mention và câu cảnh một lần, so với các ứng viên rồi chọn điểm cao.

### Bước 4. Sinh ID hay tiêu đề có ràng buộc

GENRE sinh token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* của tiêu đề Wikipedia trong trie tên hợp lệ. Có thể nhắc LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* chọn từ danh sách và hạn chế đầu ra bằng `choice` hoặc JSON enum.

```python
prompt = f"""Text: {text}
Mention: {mention}
List the best Wikipedia title for this mention.
Respond with JSON: {{"title": "..."}}"""
```

### Bước 5. AIDA-CoNLL

Benchmark gồm 1.393 bài Reuters và khoảng 34.000 mention theo bài. Báo P@1 cho in-KB và tỉ lệ phát hiện NIL cho out-of-KB.

## Các lỗi thường gặp

Đừng ép dự đoán cho người hay vật mới chưa có trong KB. Ranh giới NER sai, chẳng hạn chỉ “Bank” thay “Bank of America”, làm giảm recall ứng viên. Độ phổ biến có thể kéo Michael I. Jordan nhầm sang vận động viên. Kho xuyên ngôn ngữ cần encoder đa ngôn ngữ hay dịch. KB cần lịch cập nhật để thấy tên và sự kiện mới.

## Áp dụng

| Trường hợp | Phương án trong bài |
| --- | --- |
| Tiếng Anh với Wikipedia đa miền | BLINK hoặc REL |
| Liên ngôn ngữ, KB là Wikipedia | mGENRE |
| Vài đoạn nhắc mỗi ngày | Claude/GPT-4 với danh sách ứng viên và JSON ràng buộc |
| KB y sinh hoặc pháp lý | BERT tùy miền, truy hồi theo KB và tinh chỉnh trên tập kiểu AIDA trong miền |
| Độ trễ cực thấp | Prior khớp alias chính xác kiểu baseline Milne–Witten |
| Thử mô hình nghiên cứu | GENRE, ExtEnD hoặc liên kết theo LLM sinh |

Dùng NER để tìm đoạn nhắc, coref để gom các đoạn chỉ cùng thực thể, rồi liên kết và hợp nhất mỗi cụm về một ID chuẩn. Dự đoán NIL riêng cho thực thể ngoài KB để không ép mọi cụm phải khớp với một mục.

## Đầu ra của bài

Lưu tại `outputs/skill-entity-linker.md`.

```markdown
---
name: entity-linker
description: Thiết kế hệ sinh ứng viên và khử nhập nhằng thực thể.
version: 1.0.0
phase: 5
lesson: 25
tags: [nlp, entity-linking, knowledge-graph]
---

1. Chọn KB, ngày phiên bản và nhịp cập nhật.
2. Chọn alias, embedding hoặc lai, đặt recall mục tiêu tại K.
3. Dùng prior + context, embedding, sinh ràng buộc hoặc LLM.
4. Quy định NIL bằng ngưỡng, bộ phân loại hay ứng viên NIL.
5. Báo recall@30, top-1 và NIL F1 trên tập giữ lại.
Đo recall ứng viên trước khi chấm bộ chọn. Với LLM, giới hạn ID hợp lệ và kiểm tra thiên lệch về mục phổ biến.
```

## Bài tập

1. **Dễ.** Dùng prior + context của `code/main.py` cho 10 mention mơ hồ như Paris, Jordan, Apple. Gán tay ID và đo đúng.
2. **Vừa.** Mã hóa 50 mention có ngữ cảnh và mô tả ứng viên. So embedding với Jaccard.
3. **Khó.** Tạo KB miền 1.000 thực thể, ví dụ hồ sơ và sản phẩm được phép dùng. Ghép NER + EL, đo precision/recall trên 100 câu giữ lại.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Entity linking | Ánh xạ mention tới một mục KB |
| Sinh ứng viên | Danh sách ID có khả năng khớp |
| Khử nhập nhằng | Chọn đúng theo ngữ cảnh |
| Alias index | Chỉ mục từ dạng bề mặt tới ID |
| NIL | Không có mục phù hợp trong KB |
| KB | Cơ sở tri thức |
| AIDA-CoNLL | Benchmark Reuters có liên kết thực thể chuẩn |

## Đọc thêm

- [Milne, Witten (2008). Learning to Link with Wikipedia](https://researchcommons.waikato.ac.nz/entities/publication/b9a0b520-abc5-47c5-a86a-da6c579893ab) · Prior và ngữ cảnh.  
- [Wu et al. (2020). Zero-shot Entity Linking with Dense Entity Retrieval (BLINK)](https://arxiv.org/abs/1911.03814) · BLINK và truy hồi dense.  
- [De Cao et al. (2021). Autoregressive Entity Retrieval (GENRE)](https://arxiv.org/abs/2010.00904) · GENRE và giải mã ràng buộc.  
- [Hoffart et al. (2011). Robust Disambiguation of Named Entities in Text (AIDA)](https://www.aclweb.org/anthology/D11-1072.pdf) · Benchmark AIDA.  
- [REL: An Entity Linker Standing on the Shoulders of Giants (2020)](https://arxiv.org/abs/2006.01969) · Bộ công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* REL.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/coreference-resolution) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/relation-extraction-kg)
