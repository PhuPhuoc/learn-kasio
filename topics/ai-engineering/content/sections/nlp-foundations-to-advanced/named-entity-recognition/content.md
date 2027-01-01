---
schema: 1
id: named-entity-recognition
legacyId: phase-05-nlp-foundations-to-advanced/06-named-entity-recognition
title: Nhận dạng thực thể có tên (NER)
order: 6
numLabel: "06"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 05, bài 02–03
summary: Trích thực thể đòi hỏi vừa xác định đúng ranh giới vừa phân loại đúng
  tên, kể cả tên mơ hồ, lồng nhau và biệt ngữ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/06-named-entity-recognition/docs/en.md
---

## Vấn đề

Trong `Apple sued Google over its iPhone search deal in the US.`, Apple và Google là ORG, iPhone là PRODUCT, US là GPE. Tùy hệ nhãn, “search deal” có thể là cụm cần trích hoặc bỏ qua. Hệ yếu có thể hiểu Apple là quả táo hoặc US là người. NER hỗ trợ đọc CV, rà log, ẩn danh hồ sơ, hiểu truy vấn, cung cấp căn cứ chatbot và trích hợp đồng. Bài đi từ luật, HMM, CRF sang BiLSTM-CRF rồi transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*.

Câu ví dụ nhắc Apple, Google, iPhone, một thỏa thuận tìm kiếm có thể được gán nhãn tùy bộ quy tắc và US. NER biến những đoạn văn bản này thành dữ kiện để lập chỉ mục, tìm theo thực thể hoặc đưa vào pipeline trích quan hệ. Bài lần lượt dùng luật, HMM, CRF, BiLSTM-CRF và transformer để thấy mỗi phương pháp xử lý giới hạn nào của cách trước.

## Khái niệm

BIO gán mỗi token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* `B-TYPE` nếu mở thực thể, `I-TYPE` nếu bên trong và `O` nếu bên ngoài. BILOU thêm nhãn kết thúc và thực thể một token.

```
Apple    B-ORG
sued     O
Google   B-ORG
over     O
its      O
iPhone   B-PRODUCT
search   O
deal     O
in       O
the      O
US       B-GPE
.        O
```

Thực thể nhiều token nối `New B-GPE`, `York I-GPE`, `City I-GPE`.

- **Luật và danh mục tên:** regex + gazetteer, precision tốt với tên sẵn có nhưng dễ bỏ sót tên mới.
- **HMM:** xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* phát từ theo tag và xác suất chuyển tag, giải mã Viterbi từ dữ liệu gán nhãn.
- **CRF:** mô hình có điều kiện, dùng đặc trưng tự chọn như hình dạng, viết hoa, từ cạnh bên và chuyển nhãn.
- **BiLSTM-CRF:** học đặc trưng hai chiều, dùng CRF để tính nhất quán chuỗi.
- **Transformer:** tinh chỉnh BERT với đầu phân loại token, thường mạnh hơn nhưng tốn tài nguyên.

![Hai thực thể nhiều token được mở bằng B-GPE hoặc B-PER và kéo dài bằng I cùng loại.](assets/ner-bio-tagging.png)

*Hai thực thể nhiều token được mở bằng B-GPE hoặc B-PER và kéo dài bằng I cùng loại.*

## Thực hành

### Bước 1. Tiện ích BIO

```python
def spans_to_bio(tokens, spans):
    labels = ["O"] * len(tokens)
    for start, end, label in spans:
        labels[start] = f"B-{label}"
        for i in range(start + 1, end):
            labels[i] = f"I-{label}"
    return labels


def bio_to_spans(tokens, labels):
    spans = []
    current = None
    for i, label in enumerate(labels):
        if label.startswith("B-"):
            if current:
                spans.append(current)
            current = (i, i + 1, label[2:])
        elif label.startswith("I-") and current and current[2] == label[2:]:
            current = (current[0], i + 1, current[2])
        else:
            if current:
                spans.append(current)
                current = None
    if current:
        spans.append(current)
    return spans
```

```python
>>> tokens = ["Apple", "sued", "Google", "over", "iPhone", "sales", "."]
>>> labels = ["B-ORG", "O", "B-ORG", "O", "B-PRODUCT", "O", "O"]
>>> bio_to_spans(tokens, labels)
[(0, 1, 'ORG'), (2, 3, 'ORG'), (4, 5, 'PRODUCT')]
```

### Bước 2. Đặc trưng thủ công

```python
def token_features(token, prev_token, next_token):
    return {
        "lower": token.lower(),
        "is_upper": token.isupper(),
        "is_title": token.istitle(),
        "has_digit": any(c.isdigit() for c in token),
        "suffix_3": token[-3:].lower(),
        "shape": word_shape(token),
        "prev_lower": prev_token.lower() if prev_token else "<BOS>",
        "next_lower": next_token.lower() if next_token else "<EOS>",
    }


def word_shape(word):
    out = []
    for c in word:
        if c.isupper():
            out.append("X")
        elif c.islower():
            out.append("x")
        elif c.isdigit():
            out.append("d")
        else:
            out.append(c)
    return "".join(out)
```

`word_shape("iPhone")` là `xXxxxx`, `word_shape("USA-2024")` là `XXX-dddd`. Mẫu chữ hoa thường là tín hiệu danh từ riêng.

### Bước 3. Baseline luật và từ điển

```python
ORG_GAZETTEER = {"Apple", "Google", "Microsoft", "OpenAI", "Meta", "Amazon", "Netflix"}
GPE_GAZETTEER = {"US", "USA", "UK", "India", "Germany", "France"}
PRODUCT_GAZETTEER = {"iPhone", "Android", "Windows", "ChatGPT", "Claude"}


def rule_based_ner(tokens):
    labels = []
    for token in tokens:
        if token in ORG_GAZETTEER:
            labels.append("B-ORG")
        elif token in GPE_GAZETTEER:
            labels.append("B-GPE")
        elif token in PRODUCT_GAZETTEER:
            labels.append("B-PRODUCT")
        else:
            labels.append("O")
    return labels
```

Danh mục lớn có thể lấy từ Wikipedia và DBpedia, giúp tăng độ phủ nhưng cần ngữ cảnh để phân biệt công ty Apple với quả táo.

### Bước 4. Phác thảo CRF

```python
import sklearn_crfsuite

def to_features(tokens):
    out = []
    for i, tok in enumerate(tokens):
        prev = tokens[i - 1] if i > 0 else ""
        nxt = tokens[i + 1] if i + 1 < len(tokens) else ""
        out.append({
            "word.lower()": tok.lower(),
            "word.isupper()": tok.isupper(),
            "word.istitle()": tok.istitle(),
            "word.isdigit()": tok.isdigit(),
            "word.suffix3": tok[-3:].lower(),
            "word.shape": word_shape(tok),
            "prev.word.lower()": prev.lower(),
            "next.word.lower()": nxt.lower(),
            "BOS": i == 0,
            "EOS": i == len(tokens) - 1,
        })
    return out


crf = sklearn_crfsuite.CRF(algorithm="lbfgs", c1=0.1, c2=0.1, max_iterations=100, all_possible_transitions=True)
X_train = [to_features(s) for s in sentences_tokenized]
crf.fit(X_train, bio_labels_train)
```

`c1`, `c2` điều khiển L1 và L2. `all_possible_transitions=True` đưa cả các chuyển tiếp chưa thấy vào mô hình để học điểm thấp cho chuyển tiếp như `O → I-ORG`. Nếu muốn cấm hoàn toàn, cần ràng buộc giải mã.

### Bước 5. BiLSTM-CRF

```python
import torch
import torch.nn as nn


class BiLSTM_CRF_Head(nn.Module):
    def __init__(self, vocab_size, embed_dim, hidden_dim, n_labels):
        super().__init__()
        self.embed = nn.Embedding(vocab_size, embed_dim)
        self.lstm = nn.LSTM(embed_dim, hidden_dim, bidirectional=True, batch_first=True)
        self.fc = nn.Linear(hidden_dim * 2, n_labels)

    def forward(self, token_ids):
        e = self.embed(token_ids)
        h, _ = self.lstm(e)
        emissions = self.fc(h)
        return emissions
```

Đưa GloVe hoặc fastText vào hai LSTM rồi nối hidden state và dùng CRF. Có thể dùng `torchcrf.CRF` từ `pytorch-crf`. Mức lợi so với CRF thủ công thường rõ hơn khi có nhiều câu gán nhãn.

## Áp dụng

```python
import spacy

nlp = spacy.load("en_core_web_sm")
doc = nlp("Apple sued Google over its iPhone search deal in the US.")
for ent in doc.ents:
    print(f"{ent.text:20s} {ent.label_}")
```

```
Apple                ORG
Google               ORG
iPhone               ORG
US                   GPE
```

Trong kết quả minh họa, iPhone bị ghi ORG vì mô hình nhỏ yếu với loại sản phẩm. So mô hình lớn hoặc transformer trên cùng hệ nhãn.

```python
from transformers import pipeline

ner = pipeline("ner", model="dslim/bert-base-NER", aggregation_strategy="simple")
print(ner("Apple sued Google over its iPhone in the US."))
```

```
[{'entity_group': 'ORG', 'word': 'Apple', ...},
 {'entity_group': 'ORG', 'word': 'Google', ...},
 {'entity_group': 'MISC', 'word': 'iPhone', ...},
 {'entity_group': 'LOC', 'word': 'US', ...}]
```

`aggregation_strategy="simple"` gộp token liền nhau thành span theo nhãn. Nếu lấy đầu ra token, bạn phải gộp và đối chiếu ranh giới.

### NER bằng LLM

- Zero-shot dùng danh sách loại và schema JSON.
- Cách kiểu ZeroTuneBio đi qua trích ứng viên, giải thích, phán định và rà lại.
- Few-shot động lấy ví dụ gán nhãn tương tự bằng RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)*; bài gốc dẫn mức tăng 11–12 điểm phần trăm trong một cấu hình NER y sinh.
- Với văn bản dài, trích từng loại riêng có thể tăng recall đổi lại thêm lượt gọi.

### Khi phương pháp cổ điển có lợi

Độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* dưới 50 ms, dữ liệu gán nhãn đủ, hệ loại ổn định hoặc yêu cầu chạy tại chỗ với mô hình phi sinh. Đo entity-F1 thay vì suy từ quy mô mô hình.

### Các ca khó

Dịch chuyển miền làm mô hình CoNLL kém trên hợp đồng. Entity lồng như Bank of America trong Bank of America Tower cần span hoặc nhiều lượt vì BIO phẳng chỉ chứa một tag ở mỗi token. Tên rất dài dễ bị cắt, cần gộp span hay hậu xử lý. Nhãn hiếm như DRUG_BRAND, ADVERSE_EVENT và DOSE cần mô hình miền như scispaCy hay BioBERT.

## Đầu ra của bài

Lưu tại `outputs/skill-ner-picker.md`.

```markdown
---
name: ner-picker
description: Chọn phương pháp NER cho tác vụ trích xuất.
version: 1.0.0
phase: 5
lesson: 06
tags: [nlp, ner, extraction]
---

Từ miền, bộ nhãn, ngôn ngữ, độ trễ và dữ liệu, nêu:
1. Luật + gazetteer, CRF, BiLSTM-CRF hoặc tinh chỉnh transformer.
2. ID mô hình spaCy/Hugging Face hoặc huấn luyện từ đầu.
3. BIO, BILOU hay span-based, kèm lý do.
4. Entity-level F1 qua seqeval.
Dưới 500 mẫu, ưu tiên baseline nhẹ nếu chưa có checkpoint đúng miền. Với nhãn lồng dùng mô hình theo span hoặc nhiều lượt. Kiểm toán gazetteer khi dùng CoNLL-2003 làm bộ nhãn triển khai.
```

## Bài tập

1. **Dễ.** Viết `bio_to_spans` nghịch đảo của `spans_to_bio`; thử khứ hồi trên 10 câu.
2. **Vừa.** Học CRF trên CoNLL-2003 tiếng Anh, báo F1 theo thực thể bằng `seqeval`. So mốc khoảng 84 F1.
3. **Khó.** Tinh chỉnh `distilbert-base-cased` trên NER y khoa, pháp lý hoặc tài chính. So spaCy nhỏ, ghi kiểm tra rò dữ liệu và một phát hiện bất ngờ.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| NER | Gán loại cho span, chẳng hạn PERSON, ORG, GPE, DATE |
| BIO | Mở, bên trong hoặc ngoài thực thể |
| BILOU | Thêm cuối span và thực thể đơn token |
| CRF | Phân loại chuỗi có điểm chuyển tag |
| Nested NER | Trích các thực thể có span lồng hoặc chồng |
| Entity-level F1 | Phải khớp cả ranh giới lẫn loại của span |

## Đọc thêm

- [Lample et al. (2016). Neural Architectures for Named Entity Recognition](https://arxiv.org/abs/1603.01360) · BiLSTM-CRF cho NER.  
- [Devlin et al. (2018). BERT: Pre-training of Deep Bidirectional Transformers](https://arxiv.org/abs/1810.04805) · BERT và phân loại token.  
- [spaCy linguistic features — named entities](https://spacy.io/usage/linguistic-features#named-entities) · API `Doc.ents` và `Span`.  
- [seqeval](https://github.com/chakki-works/seqeval) · Đánh giá span theo thực thể.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/sentiment-analysis) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/pos-tagging-parsing)
