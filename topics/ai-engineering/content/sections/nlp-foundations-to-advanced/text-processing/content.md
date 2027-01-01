---
schema: 1
id: text-processing
legacyId: phase-05-nlp-foundations-to-advanced/01-text-processing
title: Xử lý văn bản — Tách token, stemming và lemmatization
order: 1
numLabel: "01"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 02, bài 14 (Naive Bayes)
summary: Ngôn ngữ có nhiều cách biến đổi, còn mô hình nhận các đơn vị rời rạc.
  Tiền xử lý nối hai phần đó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/01-text-processing/docs/en.md
---

## Vấn đề

Mô hình nhận các số nguyên ứng với `The cats were running.`. Pipeline NLP phải xác định ranh giới từ và quyết định khi nào nên gộp `run`, `running` và `ran` về một biểu diễn, khi nào cần phân biệt chúng. Tách `don't` thành một token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* khi học nhưng thành `do`, `n't` khi chạy sẽ làm lệch phân phối. Gộp nhầm `organization` với `organ` có thể làm hỏng chủ đề. Bỏ thẻ từ loại dễ khiến lemmatizer xử lý động từ như danh từ. Bài tự viết ba bước rồi so cách NLTK và spaCy thực hiện.

Ba câu hỏi xuất hiện ngay đầu pipeline. Một từ bắt đầu và kết thúc ở đâu? Gốc của từ là gì? Khi nào việc dùng chung một biểu diễn cho `run`, `running` và `ran` giúp mô hình, và khi nào các dạng cần được giữ riêng? Sai ở bước tách token sẽ làm nhiễu ngay đầu vào học. Việc tự viết từng bước giúp thấy các đánh đổi khi chuyển sang thư viện.

## Khái niệm

- **Tokenization** chia chuỗi thành đơn vị mô hình nhận. NLP cổ điển hay dùng từ, transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* dùng từ con, bài không có ranh giới khoảng trắng có thể dùng ký tự hoặc bộ tách từ theo ngôn ngữ.
- **Stemming** cắt hậu tố theo luật. Nhanh nhưng có thể gộp quá mức, ví dụ `running → run` hữu ích, còn `organization → organ` làm mất nghĩa.
- **Lemmatization** tìm dạng từ điển dựa vào ngữ pháp, bảng tra hoặc phân tích hình thái. Để đổi `ran → run` và `better → good`, cần biết thì quá khứ và dạng so sánh.

Stemming phù hợp khi ưu tiên tốc độ và chấp nhận nhiễu, chẳng hạn lập chỉ mục hoặc phân loại sơ bộ. Lemmatization phù hợp khi cần giữ nghĩa cho hỏi đáp, tìm kiếm ngữ nghĩa hoặc văn bản người dùng đọc.

![Đổi “cat” thành “cut” bằng một phép thay ký tự a → u.](assets/edit-distance.png)

*Đổi “cat” thành “cut” bằng một phép thay ký tự a → u.*

## Thực hành

### Bước 1. Bộ tách token bằng regex

Tách theo mẫu, giữ dấu câu thành token riêng.

```python
import re

def tokenize(text):
    return re.findall(r"[A-Za-z]+(?:'[A-Za-z]+)?|[0-9]+|[^\sA-Za-z0-9]", text)
```

Mẫu được thử theo thứ tự: từ có thể chứa dấu nháy bên trong như `don't`, chữ số và ký tự lẻ không phải chữ, số hay khoảng trắng.

```python
>>> tokenize("The cats weren't running at 3pm.")
['The', 'cats', "weren't", 'running', 'at', '3', 'pm', '.']
```

`3pm` thành `['3','pm']` do regex tách chuỗi chữ và chữ số. URL, email, hashtag cũng bị vỡ. Đưa mẫu chuyên biệt lên trước mẫu chung nếu cần giữ nguyên chúng.

### Bước 2. Porter stemmer, bước 1a

Porter đầy đủ có năm giai đoạn, còn bước 1a xử lý các hậu tố tiếng Anh phổ biến.

```python
def stem_step_1a(word):
    if word.endswith("sses"):
        return word[:-2]
    if word.endswith("ies"):
        return word[:-2]
    if word.endswith("ss"):
        return word
    if word.endswith("s") and len(word) > 1:
        return word[:-1]
    return word
```

```python
>>> [stem_step_1a(w) for w in ["caresses", "ponies", "caress", "cats"]]
['caress', 'poni', 'caress', 'cat']
```

Đọc luật từ trên xuống, luật khớp sớm thắng. Ví dụ đồ chơi trả `poni` từ `ponies` thay vì dạng từ điển `pony`. Porter và lemmatizer có mục tiêu khác nhau; hiện thực Porter chuẩn thường vẫn cho stem `poni`.

### Bước 3. Lemmatizer dùng bảng tra

Bản minh họa dùng bảng lemma nhỏ và phương án dự phòng hình thái.

```python
LEMMA_TABLE = {
    ("running", "VERB"): "run",
    ("ran", "VERB"): "run",
    ("runs", "VERB"): "run",
    ("better", "ADJ"): "good",
    ("best", "ADJ"): "good",
    ("cats", "NOUN"): "cat",
    ("cat", "NOUN"): "cat",
    ("were", "VERB"): "be",
    ("was", "VERB"): "be",
    ("is", "VERB"): "be",
}

def lemmatize(word, pos):
    key = (word.lower(), pos)
    if key in LEMMA_TABLE:
        return LEMMA_TABLE[key]
    if pos == "VERB" and word.endswith("ing"):
        return word[:-3]
    if pos == "NOUN" and word.endswith("s"):
        return word[:-1]
    return word.lower()
```

```python
>>> lemmatize("running", "VERB")
'run'
>>> lemmatize("cats", "NOUN")
'cat'
>>> lemmatize("better", "ADJ")
'good'
>>> lemmatize("watched", "VERB")
'watched'
```

`watched` không có trong bảng và fallback chỉ nhận `ing`. Hệ thực tế còn xử lý `ed`, động từ bất quy tắc, dạng so sánh và số nhiều đổi âm như `children → child`. Có thể dùng WordNet, bộ phân tích hình thái của spaCy hoặc công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* chuyên biệt.

### Bước 4. Ghép pipeline

```python
def preprocess(text, pos_tagger=None):
    tokens = tokenize(text)
    stems = [stem_step_1a(t.lower()) for t in tokens]
    tags = pos_tagger(tokens) if pos_tagger else [(t, "NOUN") for t in tokens]
    lemmas = [lemmatize(word, pos) for word, pos in tags]
    return {"tokens": tokens, "stems": stems, "lemmas": lemmas}
```

Bài 07 sẽ xây POS tagger. Trong ví dụ này, mặc định danh từ khi chưa có tagger giới hạn chất lượng lemma.

## Áp dụng

### NLTK

```python
import nltk
nltk.download("punkt_tab")
nltk.download("wordnet")
nltk.download("averaged_perceptron_tagger_eng")

from nltk.tokenize import word_tokenize
from nltk.stem import PorterStemmer, WordNetLemmatizer
from nltk import pos_tag

text = "The cats were running."
tokens = word_tokenize(text)
stems = [PorterStemmer().stem(t) for t in tokens]
lemmatizer = WordNetLemmatizer()
tagged = pos_tag(tokens)


def nltk_pos_to_wordnet(tag):
    if tag.startswith("V"):
        return "v"
    if tag.startswith("J"):
        return "a"
    if tag.startswith("R"):
        return "r"
    return "n"


lemmas = [lemmatizer.lemmatize(t, nltk_pos_to_wordnet(tag)) for t, tag in tagged]
```

`word_tokenize` xử lý dạng rút gọn, Unicode và nhiều ca ngoài regex. PorterStemmer chạy đầy đủ. WordNetLemmatizer cần đổi tag kiểu Penn Treebank sang ký hiệu từ loại mà WordNet nhận.

### spaCy

```python
import spacy

nlp = spacy.load("en_core_web_sm")
doc = nlp("The cats were running.")

for token in doc:
    print(token.text, token.lemma_, token.pos_)
```

```
The      the     DET
cats     cat     NOUN
were     be      AUX
running  run     VERB
.        .       PUNCT
```

`nlp(text)` chạy cả tách token, gán POS và lemmatization. spaCy thường nhanh khi chạy số lượng lớn, có pipeline tích hợp; NLTK tiện nghiên cứu và đổi từng thành phần.

### Chọn công cụ

| Tình huống | Công cụ |
| --- | --- |
| Dạy học, nghiên cứu, thay từng bước | NLTK |
| Hệ thực tế, nhiều ngôn ngữ, ưu tiên tốc độ | spaCy |
| Pipeline transformer | Tokenizer kèm mô hình qua tokenizers hoặc transformers |

### Hai lỗi khi đưa vào sử dụng

**Trôi khả năng tái lập.** Phiên bản thư viện có thể đổi cách tách token hoặc tìm lemma. Nếu một phiên bản trả `['do', "n't"]` còn phiên bản khác trả `["don't"]`, mô hình nhìn thấy hai biểu diễn khác nhau cho cùng đầu vào. Nếu tập huấn luyện được tách theo quy ước khác đầu vào suy luận, accuracy giảm âm thầm. Ghim phiên bản trong `requirements.txt` và dùng khoảng 20 câu cố định để kiểm thử hồi quy khi nâng cấp.

**Lệch tiền xử lý giữa train và inference *(chú thích: chạy mô hình đã huấn luyện để dự đoán/sinh kết quả)*.** Nếu học với chữ thường, bỏ stopword và stemming nhưng phục vụ trên văn bản thô, mô hình nhận phân phối khác. Đóng gói và gọi cùng một hàm tiền xử lý trong cả hai đường chạy.

Cố định kết quả mong đợi của 20 câu trong kiểm thử hồi quy. Đặt hàm tiền xử lý trong cùng gói với mô hình để mã huấn luyện và mã phục vụ gọi cùng một phiên bản, tránh phải viết lại từ một ô notebook.

## Đầu ra của bài

Lưu prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* sau ở `outputs/prompt-preprocessing-advisor.md`.

```markdown
---
name: preprocessing-advisor
description: Gợi ý cách tách token, stemming và lemmatization cho một bài NLP.
phase: 5
lesson: 01
---

Từ mô tả tác vụ, hãy đưa ra:
1. Bộ tách token (regex, NLTK word_tokenize, spaCy hoặc tokenizer transformer) và lý do.
2. Có cần stemming, lemmatization, cả hai hay giữ nguyên từ. Giải thích.
3. Tên thư viện và hàm cụ thể. Nếu dùng NLTK, ghi cách ánh xạ POS.
4. Một dạng lỗi cần kiểm tra.

Tránh stemming cho văn bản dùng để hiển thị. Kiểm tra POS trước khi lemmatize. Nếu dữ liệu ngoài tiếng Anh, chọn pipeline phù hợp ngôn ngữ.
```

## Bài tập

1. **Dễ.** Mở rộng `tokenize` để URL thành một token. Kiểm tra với `tokenize("Visit https://example.com today.")`.
2. **Vừa.** Viết bước Porter 1b. Khi từ có nguyên âm và kết thúc bằng `ed` hoặc `ing`, thử bỏ hậu tố và xử lý phụ âm kép, ví dụ `hopping → hop`.
3. **Khó.** Tra WordNet trước, dùng Porter khi không tra được. Trên kho đã gán tag, so accuracy với WordNet thuần và Porter thuần.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Token | Đơn vị mô hình đọc, có thể là từ, từ con, ký tự hay byte |
| Stem | Kết quả cắt hậu tố theo luật, có thể không phải từ thật |
| Lemma | Dạng từ điển, thường cần ngữ cảnh ngữ pháp |
| POS tag | Thẻ từ loại, ví dụ NOUN, VERB, ADJ |
| Hình thái học | Quy luật biến đổi theo thì, số, cách và các thuộc tính khác |

## Đọc thêm

- [Porter, M. F. (1980). An algorithm for suffix stripping](https://tartarus.org/martin/PorterStemmer/def.txt) · Bài báo năm trang về các luật Porter.  
- [spaCy 101 — linguistic features](https://spacy.io/usage/linguistic-features) · Các khâu ngôn ngữ của pipeline spaCy.  
- [NLTK book, chapter 3](https://www.nltk.org/book/ch03.html) · Những trường hợp tách token cần chú ý.

---

[Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/bag-of-words-tfidf)
