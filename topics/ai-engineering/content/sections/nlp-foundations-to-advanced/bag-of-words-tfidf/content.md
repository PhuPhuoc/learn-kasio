---
schema: 1
id: bag-of-words-tfidf
legacyId: phase-05-nlp-foundations-to-advanced/02-bag-of-words-tfidf
title: Túi từ, TF-IDF và biểu diễn văn bản
order: 2
numLabel: "02"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 05, bài 01 và Phase 02, bài 02
summary: Đếm từ là một baseline mạnh khi dấu hiệu nằm ở những từ xuất hiện trong
  tài liệu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/02-bag-of-words-tfidf/docs/en.md
---

## Vấn đề

Bộ phân loại cần vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* kích thước cố định, trong khi chuỗi token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* có độ dài khác nhau. Ta có thể đếm từ theo từ vựng. Đây từng là nền của bộ lọc thư rác, phân loại chủ đề, dò log bất thường, xếp hạng tìm kiếm trước BM25 và phân tích cảm xúc đời đầu. Với tác vụ hẹp dựa vào sự xuất hiện của từ, baseline này nhanh, giải thích được và có thể cạnh tranh với mô hình embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* lớn. Bài tự viết BoW và TF-IDF, đối chiếu scikit-learn và chỉ ra khi nào cần embedding.

Đếm từ cũng là nền của nhiều benchmark NLP học thuật đời đầu. Trong tác vụ mà sự có mặt của từ đã mang đủ tín hiệu, bài gốc đặt mốc so sánh với embedding cỡ 400 triệu tham số. Phần thực hành cho thấy scikit-learn rút gọn tác vụ thành vài dòng sau khi ta đã nhìn rõ cách tự xây phép đếm và trọng số.

## Khái niệm

**Bag of Words (BoW)** bỏ thứ tự. Mỗi tài liệu có vector bằng độ dài từ vựng, tọa độ $i $ chứa số lần xuất hiện của từ $ i$. **TF-IDF** giảm trọng số từ có ở khắp kho và làm nổi từ hiếm trong kho nhưng thường gặp trong một tài liệu.

$$
\begin{aligned}
\text{TF-IDF}(w, d) &= \text{TF}(w, d) \cdot \text{IDF}(w) \\
&= \frac{\mathop{\mathrm{count}}(w \text{ thuộc } d)}{|d|} \cdot \log\frac{N}{\mathop{\mathrm{df}}(w)}
\end{aligned}
$$

TF là tần suất từ trong tài liệu, DF là số tài liệu có từ đó, $N$ là kích thước kho. Log làm trọng số thay đổi chậm theo tỉ lệ. Cả BoW và TF-IDF tạo vector thưa với trục có nghĩa rõ. Với bộ phân loại tuyến tính, đọc hệ số biết từ nào đẩy điểm lớp lên. Các chiều của embedding BERT 768 chiều khó diễn giải trực tiếp như vậy.

![Hai ma trận có cùng cột từ vựng. Từ hiếm “ran” được tăng trọng số, còn IDF của “the” bằng 1.](assets/bow-tfidf.png)

*Hai ma trận *(chú thích: bảng số xếp theo hàng và cột)* có cùng cột từ vựng. Từ hiếm “ran” được tăng trọng số, còn IDF của “the” bằng 1.*

## Thực hành

### Bước 1. Từ vựng

```python
def build_vocab(docs):
    vocab = {}
    for doc in docs:
        for token in doc:
            if token not in vocab:
                vocab[token] = len(vocab)
    return vocab
```

Đầu vào là danh sách tài liệu đã tách token. `code/main.py` dùng biến thể chuyển chữ thường đơn giản. Đầu ra là `{word:index}`, chỉ số theo thứ tự gặp. scikit-learn có thể sắp theo chữ cái.

### Bước 2. BoW

```python
def bag_of_words(docs, vocab):
    matrix = [[0] * len(vocab) for _ in docs]
    for i, doc in enumerate(docs):
        for token in doc:
            if token in vocab:
                matrix[i][vocab[token]] += 1
    return matrix
```

```python
>>> docs = [["cat", "sat", "on", "mat"], ["cat", "cat", "ran"]]
>>> vocab = build_vocab(docs)
>>> bag_of_words(docs, vocab)
[[1, 1, 1, 1, 0], [2, 0, 0, 0, 1]]
```

Hàng là tài liệu, cột là từ, ô `[i][j]` đếm từ $j $ trong tài liệu $ i$. Tài liệu thứ hai có hai `cat`, tài liệu đầu không có `ran`.

### Bước 3. Tần suất từ và tài liệu

```python
import math


def term_frequency(doc_bow, doc_length):
    return [c / doc_length if doc_length else 0 for c in doc_bow]


def document_frequency(bow_matrix):
    df = [0] * len(bow_matrix[0])
    for row in bow_matrix:
        for j, count in enumerate(row):
            if count > 0:
                df[j] += 1
    return df


def inverse_document_frequency(df, n_docs):
    return [math.log((n_docs + 1) / (d + 1)) + 1 for d in df]
```

Làm trơn $(N+1)/(df+1)$ tránh chia 0. Cộng 1 sau log cho từ có ở mọi tài liệu IDF 1, giống mặc định scikit-learn. Công thức thô dùng $\log(N/df)$.

### Bước 4. TF-IDF

```python
def tfidf(bow_matrix):
    n_docs = len(bow_matrix)
    df = document_frequency(bow_matrix)
    idf = inverse_document_frequency(df, n_docs)
    out = []
    for row in bow_matrix:
        length = sum(row)
        tf = term_frequency(row, length)
        out.append([tf_j * idf_j for tf_j, idf_j in zip(tf, idf)])
    return out
```

```python
>>> docs = [
...     ["the", "cat", "sat"],
...     ["the", "dog", "sat"],
...     ["the", "cat", "ran"],
... ]
>>> vocab = build_vocab(docs)
>>> bow = bag_of_words(docs, vocab)
>>> tfidf(bow)
```

Ba tài liệu có năm từ. `the` xuất hiện trong cả ba nên IDF thấp. `dog` chỉ xuất hiện một lần theo tài liệu nên IDF cao hơn. Với từ vựng hàng nghìn từ, phần lớn ô bằng 0.

### Bước 5. Chuẩn hóa L2

```python
def l2_normalize(matrix):
    out = []
    for row in matrix:
        norm = math.sqrt(sum(x * x for x in row))
        out.append([x / norm if norm else 0 for x in row])
    return out
```

Giảm ảnh hưởng độ dài bằng cách đưa mỗi vector khác 0 lên mặt cầu đơn vị. Cosine giữa hai hàng đã chuẩn hóa là tích vô hướng.

## Áp dụng

```python
from sklearn.feature_extraction.text import CountVectorizer, TfidfVectorizer

docs = ["the cat sat on the mat", "the dog sat on the mat", "the cat ran"]

bow_vectorizer = CountVectorizer()
bow = bow_vectorizer.fit_transform(docs)
print(bow_vectorizer.get_feature_names_out())
print(bow.toarray())

tfidf_vectorizer = TfidfVectorizer()
tfidf = tfidf_vectorizer.fit_transform(docs)
print(tfidf.toarray().round(3))
```

`CountVectorizer` gộp tách từ, từ vựng và đếm. `TfidfVectorizer` thêm trọng số IDF và chuẩn hóa L2. Cả hai trả ma trận thưa. Với khoảng 100.000 tài liệu, giữ dạng thưa đến khi bộ phân loại thực sự yêu cầu dạng đặc.

| Tùy chọn | Hiệu ứng |
| --- | --- |
| `ngram_range=(1,2)` | Thêm bigram để giữ một phần trật tự gần |
| `min_df=2` | Bỏ từ có dưới hai tài liệu |
| `max_df=0.95` | Bỏ từ có ở trên 95% tài liệu |
| `stop_words="english"` | Danh sách stopword sẵn có, cần giữ phủ định khi phân tích cảm xúc |
| `sublinear_tf=True` | Dùng $1+\log(tf)$ để giảm bớt tác động của từ lặp nhiều |

### Khi TF-IDF có lợi

Dùng cho spam, chủ đề, log bất thường, tập chỉ có vài trăm nhãn, hoặc suy luận cần độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* thấp. Pipeline TF-IDF và hồi quy logistic không cần tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)*. Hệ số tuyến tính có thể giải trình các từ ảnh hưởng điểm. Bài gốc lấy mốc từ micro giây cho mô hình tuyến tính đến 10–100 ms cho một lượt transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*, tùy môi trường.

### Khi TF-IDF gặp hạn chế

`The movie was not good at all.` và `The movie was excellent.` giao nhau ở `the, movie, was` dù cảm xúc đối lập. BoW unigram không biết `not` tác động lên `good` theo cú pháp. Từ ngoài từ vựng như `Zoomer-approved` bị bỏ nếu chưa gặp. Embedding từ con ở bài 04 có thể đưa ra biểu diễn cho từ mới.

Một bộ phân loại có thể học dấu hiệu phủ định nếu có đủ dữ liệu và đặc trưng n-gram thích hợp. Biểu diễn đơn thuần theo số đếm khó khái quát hóa quan hệ cú pháp ấy sang cụm từ khác.

### Lai TF-IDF và embedding

```python
def tfidf_weighted_embedding(doc, tfidf_scores, embedding_table, dim):
    vec = [0.0] * dim
    total_weight = 0.0
    for token in doc:
        if token not in embedding_table or token not in tfidf_scores:
            continue
        weight = tfidf_scores[token]
        emb = embedding_table[token]
        for i in range(dim):
            vec[i] += weight * emb[i]
        total_weight += weight
    if total_weight == 0:
        return vec
    return [v / total_weight for v in vec]
```

Gộp embedding từ theo trọng số TF-IDF để giữ cả tương tự ngữ nghĩa và độ hiếm của từ. Bài gốc gợi ý so cách này ở dữ liệu cỡ dưới khoảng 50.000 nhãn cho cảm xúc, chủ đề và ý định.

## Đầu ra của bài

Lưu prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* tại `outputs/prompt-vectorization-picker.md`.

```markdown
---
name: vectorization-picker
description: Chọn BoW, TF-IDF, embedding hoặc cách lai cho phân loại văn bản.
phase: 5
lesson: 02
---

Từ mô tả tác vụ, đưa ra:
1. Biểu diễn và lý do một câu.
2. Thư viện và cấu hình cụ thể: ngram_range, min_df, max_df, sublinear_tf, stop_words.
3. Một lỗi cần kiểm tra trước triển khai.

Với dưới 500 nhãn, bắt đầu bằng TF-IDF và chỉ thử embedding khi lỗi baseline liên quan ngữ nghĩa. Giữ từ phủ định trong phân tích cảm xúc. Xử lý lệch lớp riêng khỏi bước vector hóa.

Ví dụ: 30.000 phiếu hỗ trợ tiếng Anh, 2–3 câu mỗi phiếu, 12 lớp, phải giải trình.
- Dùng TF-IDF để đọc được ảnh hưởng của từ.
- TfidfVectorizer(ngram_range=(1, 2), min_df=3, max_df=0.95, sublinear_tf=True, stop_words=None). Giữ phân biệt “not working” và “working”.
- Dùng get_feature_names_out và kiểm tra theo lớp xem min_df=3 có bỏ từ khóa hiếm.
```

## Bài tập

1. **Dễ.** Viết `cosine_similarity(doc_vec_a, doc_vec_b)` cho vector TF-IDF đã chuẩn hóa. Tài liệu giống nhau phải cho 1,0, còn hai từ vựng rời nhau cho 0,0.
2. **Vừa.** Mở rộng `bag_of_words` nhận `n`. Với $n=2$ trên `["the","cat","sat"]`, kiểm tra hai bigram `the cat`, `cat sat`.
3. **Khó.** Dùng GloVe 100 chiều tải một lần và cache để viết hybrid. Trên 20 Newsgroups so accuracy với TF-IDF và embedding trung bình thường, báo từng cách thắng ở đâu.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| BoW | Đếm từ theo từ vựng, bỏ thứ tự |
| TF | Tần suất từ trong tài liệu, có thể chia cho độ dài |
| DF | Số tài liệu có từ ít nhất một lần |
| IDF | Trọng số nghịch tần suất tài liệu, thường dùng log và làm trơn |
| Vector thưa | Hầu hết tọa độ bằng 0 |
| Cosine | Tích vô hướng trên vector chuẩn hóa L2, 1 trùng hướng và 0 vuông góc |

## Đọc thêm

- [scikit-learn — feature extraction from text](https://scikit-learn.org/stable/modules/feature_extraction.html#text-feature-extraction) · API và các tùy chọn vector hóa.  
- [Salton, G., & Buckley, C. (1988). Term-weighting approaches in automatic text retrieval](https://www.sciencedirect.com/science/article/pii/0306457388900210) · Nghiên cứu trọng số từ cho truy hồi tự động.  
- ["Why TF-IDF Still Beats Embeddings" — Ashfaque Thonikkadavan (Medium)](https://medium.com/@cmtwskb/why-tf-idf-still-beats-embeddings-ad85c123e1b2) · Các điều kiện baseline TF-IDF còn cạnh tranh.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/text-processing) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/word-embeddings-word2vec)
