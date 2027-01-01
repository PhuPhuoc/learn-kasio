---
schema: 1
id: pos-tagging-parsing
legacyId: phase-05-nlp-foundations-to-advanced/07-pos-tagging-parsing
title: Gán từ loại và phân tích cú pháp
order: 7
numLabel: "07"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 05, bài 01 và Phase 02, bài 14
summary: Từ loại và cấu trúc phụ thuộc giúp đưa ngữ pháp vào các pipeline trích
  xuất có cấu trúc.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/07-pos-tagging-parsing/docs/en.md
---

## Vấn đề

Lemmatizer cần biết `running` là động từ để tìm `run` và `better` là tính từ để tìm `good`. POS gán loại ngữ pháp, còn parsing tìm từ nào bổ nghĩa từ nào và động từ chi phối các đối số ra sao. Các phương pháp học sâu dùng biểu diễn từ transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* để gán tag và quan hệ. Pipeline thực tế vẫn dùng cấu trúc để kiểm tra trích xuất, tách truy vấn, hỏi đáp và phân tích bản dịch.

Trong NLP cổ điển, gán từ loại và phân tích cú pháp là hai bài toán riêng được phát triển qua nhiều năm. Khi dùng transformer tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)*, có thể học đầu gán nhãn theo token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và đầu chấm quan hệ phụ thuộc trên cùng nền biểu diễn. Bài này đi từ bộ nhãn và các baseline đến điểm có thể dùng parser của spaCy.

## Khái niệm

Penn Treebank (PTB) dùng khoảng 36 nhãn từ loại tiếng Anh như NN số ít, NNS số nhiều, NNP tên riêng số ít, VBD quá khứ và VBZ hiện tại ngôi thứ ba số ít. Universal Dependencies (UD) dùng 17 nhãn thô hơn để so nhiều ngôn ngữ.

```
The/DET cats/NOUN were/AUX running/VERB at/ADP 3pm/NOUN ./PUNCT
```

**Cây thành phần** lồng cụm NP, VP, PP với từ ở lá. **Cây phụ thuộc** nối mỗi từ đến một head, cạnh mang nhãn ngữ pháp, biểu diễn bằng bộ ba head–dependent–relation. Kiểu này thuận tiện khi so ngôn ngữ có trật tự từ linh hoạt.

```mermaid
flowchart TD
    R["running · ROOT"] -->|"nsubj"| C["cats"]
    R -->|"aux"| W["were"]
    R -->|"prep"| A["at"]
    A -->|"pobj"| T["3pm"]
```

![Mỗi token nhận một nhãn từ loại. “were” là trợ động từ AUX, còn “running” mang nhãn VERB.](assets/pos-tagger.png)

*Mỗi token nhận một nhãn từ loại. “were” là trợ động từ AUX, còn “running” mang nhãn VERB.*

![Động từ “running” là gốc. “at” nối với “3pm” theo nhãn pobj trong minh họa của bài.](assets/dependency-arcs.png)

*Động từ “running” là gốc. “at” nối với “3pm” theo nhãn pobj trong minh họa của bài.*

## Thực hành

### Bước 1. Baseline tag thường gặp

```python
from collections import Counter, defaultdict


def train_mft(train_examples):
    word_tag_counts = defaultdict(Counter)
    all_tags = Counter()
    for tokens, tags in train_examples:
        for token, tag in zip(tokens, tags):
            word_tag_counts[token.lower()][tag] += 1
            all_tags[tag] += 1
    word_best = {w: c.most_common(1)[0][0] for w, c in word_tag_counts.items()}
    default_tag = all_tags.most_common(1)[0][0]
    return word_best, default_tag


def predict_mft(tokens, word_best, default_tag):
    return [word_best.get(t.lower(), default_tag) for t in tokens]
```

Dự đoán tag gặp nhiều nhất của từng từ trong tập học. Mốc Brown của bài khoảng 85% accuracy.

### Bước 2. HMM bigram

$$
P(\text{nhãn}, \text{từ}) = \prod_i P(\text{nhãn}_i \mid \text{nhãn}_{i-1}) \cdot P(\text{từ}_i \mid \text{nhãn}_i)
$$

Ước lượng xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* chuyển tag và phát từ theo tag từ số đếm có làm trơn Laplace. Viterbi quy hoạch động trên lưới tag để chọn chuỗi có xác suất cao nhất.

```python
import math


def train_hmm(train_examples, alpha=0.01):
    transitions = defaultdict(Counter)
    emissions = defaultdict(Counter)
    tags = set()
    vocab = set()

    for tokens, ts in train_examples:
        prev = "<BOS>"
        for token, tag in zip(tokens, ts):
            transitions[prev][tag] += 1
            emissions[tag][token.lower()] += 1
            tags.add(tag)
            vocab.add(token.lower())
            prev = tag
        transitions[prev]["<EOS>"] += 1

    return transitions, emissions, tags, vocab


def log_prob(table, given, key, smooth_denom, alpha):
    return math.log((table[given].get(key, 0) + alpha) / smooth_denom)


def viterbi(tokens, transitions, emissions, tags, vocab, alpha=0.01):
    tags_list = list(tags)
    n = len(tokens)
    V = [[0.0] * len(tags_list) for _ in range(n)]
    back = [[0] * len(tags_list) for _ in range(n)]

    for j, tag in enumerate(tags_list):
        em_denom = sum(emissions[tag].values()) + alpha * (len(vocab) + 1)
        tr_denom = sum(transitions["<BOS>"].values()) + alpha * (len(tags_list) + 1)
        tr = log_prob(transitions, "<BOS>", tag, tr_denom, alpha)
        em = log_prob(emissions, tag, tokens[0].lower(), em_denom, alpha)
        V[0][j] = tr + em
        back[0][j] = 0

    for i in range(1, n):
        for j, tag in enumerate(tags_list):
            em_denom = sum(emissions[tag].values()) + alpha * (len(vocab) + 1)
            em = log_prob(emissions, tag, tokens[i].lower(), em_denom, alpha)
            best_prev = 0
            best_score = -1e30
            for k, prev_tag in enumerate(tags_list):
                tr_denom = sum(transitions[prev_tag].values()) + alpha * (len(tags_list) + 1)
                tr = log_prob(transitions, prev_tag, tag, tr_denom, alpha)
                score = V[i - 1][k] + tr + em
                if score > best_score:
                    best_score = score
                    best_prev = k
            V[i][j] = best_score
            back[i][j] = best_prev

    last_best = max(range(len(tags_list)), key=lambda j: V[n - 1][j])
    path = [last_best]
    for i in range(n - 1, 0, -1):
        path.append(back[i][path[-1]])
    return [tags_list[j] for j in reversed(path)]
```

Mốc Brown khoảng 93%. Chuyển `DET NOUN` thường hơn `NOUN DET`, nên lịch sử tag thêm tín hiệu.

### Bước 3. Tagger hiện đại

Local transition và emission có phạm vi hạn chế với `saw` trong `I bought a saw` và `I saw the movie`. CRF dùng hậu tố, hình dạng và các từ xung quanh, bài nêu khoảng 97%; BiLSTM-CRF hoặc transformer khoảng 98% trở lên. Cần tính đến mức đồng thuận gán nhãn, mốc minh họa khoảng 97%, và đánh giá trên tập giữ lại.

### Bước 4. Phác thảo parsing phụ thuộc

**Transition-based** dùng stack và shift/reduce để tạo cung như arc-eager, arc-standard; MaltParser và parser mạng của Chen–Manning là ví dụ. **Graph-based** chấm từng cung rồi tìm cây điểm cao, chẳng hạn Eisner với cây projective hoặc biaffine của Dozat–Manning. Thực tế có thể gọi spaCy.

```python
import spacy

nlp = spacy.load("en_core_web_sm")
doc = nlp("The cats were running at 3pm.")
for token in doc:
    print(f"{token.text:10s} tag={token.tag_:5s} pos={token.pos_:6s} dep={token.dep_:10s} head={token.head.text}")
```

```
The        tag=DT    pos=DET    dep=det        head=cats
cats       tag=NNS   pos=NOUN   dep=nsubj      head=running
were       tag=VBD   pos=AUX    dep=aux        head=running
running    tag=VBG   pos=VERB   dep=ROOT       head=running
at         tag=IN    pos=ADP    dep=prep       head=running
3pm        tag=NN    pos=NOUN   dep=pobj       head=at
.          tag=.     pos=PUNCT  dep=punct      head=running
```

Cột `dep` và `head` cho biết từ phụ thuộc thành phần nào.

Họ transition-based đọc token lần lượt, đưa vào stack và áp dụng thao tác tạo cạnh. Giải mã tham lam thường nhanh. Họ graph-based xem xét những cặp head–dependent có thể có và chọn cấu trúc cây điểm cao, với đánh đổi chi phí chấm cạnh và giải mã. Giáo trình của Jurafsky và Martin trong mục đọc thêm trình bày đầy đủ các họ thuật toán.

## Áp dụng

spaCy có các mô hình `en_core_web_sm/md/lg/trf`, đọc `token.tag_` cho Penn, `token.pos_` cho UD, `token.dep_` cho quan hệ. Stanza có nhiều ngôn ngữ, trankit dùng transformer cho UD, NLTK `pos_tag` tiện dạy học.

### Ứng dụng

POS giúp lemmatization. Cây phụ thuộc liên kết tính từ với khía cạnh, kiểm tra hòa hợp chủ ngữ–động từ, tách truy vấn phim đạo diễn Wes Anderson và có Bill Murray thành các điều kiện, hoặc chuyển phân tích giữa ngôn ngữ bằng UD. Với ngân sách thấp, POS, parser và gazetteer vẫn giải được nhiều bài.

Với trích xuất cấu trúc từ đầu ra LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*, có thể dùng cây để kiểm tra tính bắt buộc của thành phần bổ nghĩa và sự hòa hợp chủ–vị. Với dịch máy, cấu trúc phụ thuộc ở hai phía cũng là dữ kiện để xem việc căn chỉnh đã bảo toàn quan hệ ngữ pháp thế nào.

## Đầu ra của bài

Lưu tại `outputs/skill-grammar-pipeline.md`.

```markdown
---
name: grammar-pipeline
description: Thiết kế pipeline POS và phụ thuộc cho NLP.
version: 1.0.0
phase: 5
lesson: 07
tags: [nlp, pos, parsing]
---

1. Chọn PTB cho pipeline tiếng Anh cũ hoặc UD cho đa ngôn ngữ.
2. Nêu ID mô hình spaCy, stanza hoặc trankit theo yêu cầu.
3. Đưa 3–5 dòng lấy .pos_, .dep_ và .head.
4. Kiểm tra mơ hồ danh từ/động từ như saw, book, can và chỗ gắn cụm giới từ. Đọc tay 20 kết quả.
Ưu tiên parser sẵn có cho ứng dụng và kiểm tra độ ổn định khi đổi hoa/thường.
```

## Bài tập

1. **Dễ.** Dùng tag phổ biến nhất trên tập đã gán tag, chẳng hạn Brown. Đo câu giữ lại và đối chiếu mốc 85%.
2. **Vừa.** Học HMM bigram, báo precision/recall mỗi tag và nhóm nhầm nhiều nhất.
3. **Khó.** Trích bộ ba chủ ngữ–động từ–tân ngữ từ 1.000 câu bằng spaCy. Đo trên 50 bộ ba gán tay; ghi lỗi câu bị động, liên hợp và lược chủ ngữ.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| POS | Loại ngữ pháp của token |
| Penn Treebank | Tập nhãn tiếng Anh chi tiết |
| Universal Dependencies | Quy ước xuyên ngôn ngữ cho tag và quan hệ |
| Cây phụ thuộc | Mỗi từ có head và nhãn trên cung |
| Viterbi | Quy hoạch động tìm chuỗi tag có xác suất lớn nhất |

## Đọc thêm

- [Jurafsky and Martin — Speech and Language Processing, chapters 8 and 18](https://web.stanford.edu/~jurafsky/slp3/) · POS và phân tích cú pháp.  
- [Universal Dependencies project](https://universaldependencies.org/) · Treebank và quy ước UD.  
- [spaCy linguistic features guide](https://spacy.io/usage/linguistic-features) · Thuộc tính trên token trong spaCy.  
- [Chen and Manning (2014). A Fast and Accurate Dependency Parser using Neural Networks](https://nlp.stanford.edu/pubs/emnlp2014-depparser.pdf) · Parser phụ thuộc mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)*.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/named-entity-recognition) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/cnns-rnns-for-text)
