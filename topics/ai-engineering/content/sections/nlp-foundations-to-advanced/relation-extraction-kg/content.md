---
schema: 1
id: relation-extraction-kg
legacyId: phase-05-nlp-foundations-to-advanced/26-relation-extraction-kg
title: Trích xuất quan hệ và xây dựng đồ thị tri thức
order: 26
numLabel: "26"
durationMin: 60
type: Thực hành
language: Python
prereq: Phase 05, bài 06 và 25
summary: NER tìm nút, entity linking gắn ID, còn trích xuất quan hệ tìm cạnh và
  căn cứ của cạnh.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/26-relation-extraction-kg/docs/en.md
---

## Vấn đề

Câu “Tim Cook became CEO of Apple in 2011” chứa dữ kiện về vai trò CEO, tổ chức Apple và mốc 2011. Dạng minh họa của bài gồm `(Tim Cook,role,CEO)`, `(Tim Cook,employer,Apple)`, `(Tim Cook,start_date,2011)` và `(Apple,type,Organization)`. Trong schema chặt, năm là qualifier của chức vụ và loại Apple có thể từ KB. Gom triple từ nhiều nguồn tạo đồ thị cho RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)*, phân tích hoặc kiểm toán. Nếu LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* tạo thêm quan hệ chưa có căn cứ, cần xác minh và lưu nguồn.

## Khái niệm

```mermaid
flowchart TD
    T["Văn bản"] --> A["Trích bộ ba"]
    A --> V{"Câu nguồn hỗ trợ?"}
    V -->|"Có"| C["Chuẩn hóa ID và qualifier"]
    V -->|"Chưa đủ"| R["Bỏ qua hoặc kiểm tra thêm"]
    C --> G["Thêm cạnh và lưu nguồn"]
```

Triple gồm chủ thể, quan hệ và đối tượng. Quan hệ đến từ ontology đóng như Wikidata, FIBO, UMLS hoặc từ cụm tự do kiểu OpenIE.

1. **Luật:** Hearst `X such as Y` cho `(Y,isA,X)`; dễ giải thích nhưng phạm vi hẹp.
2. **Học có giám sát *(chú thích: học từ dữ liệu có nhãn đáp án)*:** cho hai mention và phân loại quan hệ theo TACRED, ACE hoặc KBP.
3. **Sinh bằng LLM:** trả nhiều triple từ đoạn, cần kiểm tra bằng chứng.

**AEVS** gồm Anchor (xác định span và offset), Extract (trích triple theo anchor), Verify (loại phát biểu ngoài nguồn) và Supplement (rà để bổ sung dữ kiện sót). Bù thêm compute để có khả năng kiểm toán.

**Đóng và mở.** Ontology đóng giúp truy vấn nhất quán. OpenIE có recall tốt hơn cho phát hiện quan hệ mới nhưng các cụm động từ đa dạng. Có thể trích mở rồi ánh xạ tới ID quan hệ chuẩn trước khi nhập.

![Mỗi mũi tên minh họa một quan hệ có hướng giữa hai thực thể. Có thể lưu lại câu nguồn cùng bộ ba.](assets/relation-triples.png)

*Mỗi mũi tên minh họa một quan hệ có hướng giữa hai thực thể. Có thể lưu lại câu nguồn cùng bộ ba.*

Bộ thuộc tính đóng có thể dựa trên Wikidata, FIBO hoặc UMLS. Luật kiểu Hearst xử lý mẫu “X such as Y” thành `(Y, isA, X)` với cách suy ra dễ theo dõi. Mô hình giám sát chấm một trong các quan hệ học từ ví dụ TACRED, ACE hay KBP. OpenIE bao phủ nhiều kiểu cụm động từ hơn nhưng cần chuẩn hóa sau khi trích để truy vấn nhất quán. Với AEVS, lưu vị trí chính xác của đoạn neo giúp bước xác minh kiểm lại từng thành phần. Lượt bổ sung kiểm xem có đoạn neo nào bị bỏ quên.

## Thực hành

### Bước 1. Trích theo mẫu

```python
PATTERNS = [
    (r"(?P<s>[A-Z]\w+) (?:is|was) (?:a|an|the) (?P<o>[A-Z]?\w+)", "isA"),
    (r"(?P<s>[A-Z]\w+) (?:is|was) born in (?P<o>\w+)", "bornIn"),
    (r"(?P<s>[A-Z]\w+) works? (?:at|for) (?P<o>[A-Z]\w+)", "worksAt"),
    (r"(?P<s>[A-Z]\w+) founded (?P<o>[A-Z]\w+)", "founded"),
]
```

`code/main.py` có bản đầy đủ đồ chơi. Luật Hearst dễ gỡ lỗi trong miền hẹp.

### Bước 2. RE seq2seq có giám sát

```python
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

tok = AutoTokenizer.from_pretrained("Babelscape/rebel-large")
model = AutoModelForSeq2SeqLM.from_pretrained("Babelscape/rebel-large")

text = "Tim Cook was born in Alabama. He later became CEO of Apple."
encoded = tok(text, return_tensors="pt", truncation=True)
output = model.generate(**encoded, max_length=200)
decoded = tok.batch_decode(output, skip_special_tokens=False)
```

REBEL dựa trên BART, sinh triple qua ký hiệu `<triplet>`, `<subj>`, `<obj>`. Tách chuỗi theo cú pháp trong model card. Nhãn xa được tạo từ dữ liệu liên kết với thuộc tính Wikidata.

### Bước 3. Prompt có điểm neo nguồn

```python
prompt = f"""Extract (subject, relation, object) triples from the text.
For each triple, include the exact character span in the source text.

Text: {text}

Output JSON:
[{{"subject": {{"text": "...", "span": [start, end]}},
   "relation": "...",
   "object": {{"text": "...", "span": [start, end]}}}}, ...]

Only include triples fully supported by the text. No inference beyond what is stated.
"""
```

Xác minh `text[start:end] == triple_entity` cho từng span. So thêm quan hệ hoặc đọc câu nguồn vì trùng span tên chưa chứng minh cạnh đúng.

### Bước 4. Chuẩn hóa ontology

```python
RELATION_MAP = {
    "is the CEO of": "P169",       # "chief executive officer"
    "was born in":   "P19",         # "place of birth"
    "founded":        "P112",       # "founded by" (inverted subject/object)
    "works at":       "P108",       # "employer"
}


def canonicalize(relation):
    rel_low = relation.lower().strip()
    if rel_low in RELATION_MAP:
        return RELATION_MAP[rel_low]
    return None   # drop unmapped open relations or route to manual review
```

Gộp vị từ cùng nghĩa về mã chuẩn. Bài nêu khâu này có thể chiếm phần lớn công tích hợp.

### Bước 5. Dựng đồ thị nhỏ và truy vấn

```python
triples = extract(text)
graph = {}
for s, r, o in triples:
    graph.setdefault(s, []).append((r, o))


def neighbors(node, relation=None):
    return [(r, o) for r, o in graph.get(node, []) if relation is None or r == relation]


print(neighbors("Tim Cook", relation="P108"))    # -> [(P108, Apple)]
```

Có thể mở rộng qua RDF store như Blazegraph/Virtuoso, property graph như Neo4j hoặc hệ kết hợp đồ thị với vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*.

## Các lỗi thường gặp

Giải đại từ “he” trước khi trích. Hợp nhất Apple và Apple Inc qua linking. Xác minh triple sinh với nguồn. Duy trì ánh xạ các biến thể vị từ. Ghi thời điểm vì trạng thái như CEO đổi theo năm, dùng qualifier `P580` và `P582` cho bắt đầu và kết thúc. REBEL học từ Wikipedia, cần đo hoặc tinh chỉnh với tài liệu pháp lý, khoa học, y sinh.

Những cách diễn đạt kiểu “was born in”, “came from” và “is a native of” minh họa rủi ro mở rộng danh mục vị từ ngoài kiểm soát. Chuẩn hóa các cách diễn đạt khi nghĩa và bằng chứng phù hợp. Quan hệ có thời gian cần ghi mốc bắt đầu, kết thúc hoặc thời điểm quan sát, ví dụ một phát biểu về CEO có thể đúng ở một năm và sai ở năm khác.

## Áp dụng

REBEL hoặc LlamaPred với chuẩn hóa Wikidata cho miền rộng. Với dữ liệu chuyên môn thử tinh chỉnh kiểu SciREX và ontology miền. Dùng AEVS cho đầu ra cần kiểm toán, luật + giám sát cho tin số lượng lớn và qualifier cho đồ thị thời gian. Nối NER → coref → EL → RE → ánh xạ schema → nạp đồ thị.

Khi dựng đồ thị từ đầu, có thể dùng OpenIE để phát hiện quan hệ rồi duyệt thủ công phép ánh xạ sang bản thể chuẩn. Đặt cổng chất lượng ở từng công đoạn, từ ranh giới span đến ánh xạ thuộc tính và nguồn bằng chứng của cạnh.

## Đầu ra của bài

Lưu tại `outputs/skill-re-designer.md`.

```markdown
---
name: re-designer
description: Thiết kế RE có nguồn và chuẩn hóa schema.
version: 1.0.0
phase: 5
lesson: 26
tags: [nlp, relation-extraction, knowledge-graph]
---

1. Chọn luật, supervised, LLM hoặc AEVS theo precision/recall.
2. Chọn ontology đóng hay OpenIE kèm chuẩn hóa.
3. Lưu ID tài liệu và char-span của bằng chứng.
4. Hợp nhất theo ID chủ thể, quan hệ, đối tượng, qualifier và quy tắc bỏ trùng.
5. Đo precision/recall trên 200 triple gán tay và tỉ lệ bịa.
Xác minh span trước khi ghi. Chuẩn hóa OpenIE và thêm qualifier cho các quan hệ có thời hạn.
```

## Bài tập

1. **Dễ.** Chạy bộ trích theo mẫu trên năm câu tin tức, kiểm tay precision.
2. **Vừa.** Chạy REBEL hoặc LLM nhỏ trên cùng câu rồi so cả precision lẫn recall.
3. **Khó.** Dựng AEVS, đo tỉ lệ triple bịa trước/sau bước xác minh trên 50 câu kiểu Wikipedia.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Triple | Bộ ba $(s,r,o)$ trong KG |
| OpenIE | Quan hệ theo cụm mở, cần chuẩn hóa |
| Ontology đóng | Tập hữu hạn các loại cạnh |
| Canonicalization | Ánh xạ tên và quan hệ sang ID chuẩn |
| AEVS | Định vị span, trích, xác minh, bổ sung |
| Provenance | ID tài liệu và đoạn đỡ cho triple |
| Distant supervision | Tạo nhãn qua căn văn bản với đồ thị có sẵn |

## Đọc thêm

- [Mintz et al. (2009). Distant supervision for relation extraction without labeled data](https://www.aclweb.org/anthology/P09-1113.pdf) · Distant supervision.  
- [Huguet Cabot, Navigli (2021). REBEL: Relation Extraction By End-to-end Language generation](https://aclanthology.org/2021.findings-emnlp.204.pdf) · REBEL.  
- [Wadden et al. (2019). Entity, Relation, and Event Extraction with Contextualized Span Representations (DyGIE++)](https://arxiv.org/abs/1909.03546) · Trích xuất đồng thời thực thể, quan hệ và sự kiện.  
- [AEVS — Anchor-Extraction-Verification-Supplement framework](https://www.mdpi.com/2073-431X/15/3/178) · Khung AEVS.  
- [Wikidata SPARQL tutorial](https://www.wikidata.org/wiki/Wikidata:SPARQL_tutorial) · Truy vấn đồ thị qua SPARQL.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/entity-linking) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/llm-evaluation-frameworks)
