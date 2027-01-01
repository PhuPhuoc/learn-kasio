---
schema: 1
id: word-embeddings-word2vec
legacyId: phase-05-nlp-foundations-to-advanced/03-word-embeddings-word2vec
title: Embedding từ — Tự viết Word2Vec
order: 3
numLabel: "03"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 05, bài 02 và Phase 03, bài 03
summary: Những từ có ngữ cảnh tương tự thường nằm gần nhau trong không gian
  embedding học được.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec/docs/en.md
---

## Vấn đề

TF-IDF gán `dog` và `puppy` hai cột riêng. Tín hiệu học từ `dog` khó chuyển sang `puppy` nếu thiếu ví dụ. Danh sách đồng nghĩa khó bao phủ từ hiếm, biệt ngữ và ngôn ngữ mới. Word2Vec (2013) dùng mạng nông và ngữ cảnh trên kho dữ liệu lớn để đưa hai từ gần nhau, đôi khi còn thể hiện quan hệ như `king - man + woman ≈ queen`.

Mục tiêu là để mô hình đã học tín hiệu từ `dog` tận dụng luôn tín hiệu ấy cho `puppy`. Bài gốc mô tả một mạng hai lớp rất đơn giản với các đợt huấn luyện quy mô cực lớn, có tác động tới cách làm NLP trong nhiều năm.

## Khái niệm

**Giả thuyết phân bố** của Firth cho rằng từ xuất hiện trong hoàn cảnh giống nhau thường liên hệ về nghĩa.

- **Skip-gram** từ tâm dự đoán từ lân cận. Ví dụ `cat → (the,sat,on)` trong cửa sổ 2. Huấn luyện thường chậm hơn nhưng hữu ích với từ hiếm.
- **CBOW** gộp từ lân cận để dự đoán từ tâm, chẳng hạn `(the,sat,on) → cat`.

Mô hình có một tầng ẩn tuyến tính. One-hot đầu vào chọn một hàng của $W $, phép chiếu $ W'$ tạo logits *(chú thích: vector điểm số thô trước khi qua softmax)* từ vựng. Sau học thường giữ $ W$ làm embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*.

```mermaid
flowchart TD
    A["One-hot của từ tâm"] -->|"Tra W"| B["Embedding d chiều"]
    B -->|"Chiếu bằng W′"| C["Điểm các từ ngữ cảnh"]
    C --> D["Softmax hoặc lấy mẫu âm khi học"]
```

Softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* toàn bộ từ vựng 100.000 mục tốn kém. Negative sampling biến mỗi cặp thành bài phân loại nhị phân, học điểm cao cho cặp thật và thấp cho một số từ âm được lấy mẫu.

![Cộng độ dịch man → king vào woman cho một vector gần queen trong hình minh họa.](assets/word-vector-arithmetic.png)

*Cộng độ dịch man → king vào woman cho một vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* gần queen trong hình minh họa.*

## Thực hành

### Bước 1. Sinh cặp từ kho văn bản

```python
def skipgram_pairs(docs, window=2):
    pairs = []
    for doc in docs:
        for i, center in enumerate(doc):
            for j in range(max(0, i - window), min(len(doc), i + window + 1)):
                if i == j:
                    continue
                pairs.append((center, doc[j]))
    return pairs
```

```python
>>> skipgram_pairs([["the", "cat", "sat", "on", "mat"]], window=2)
[('the', 'cat'), ('the', 'sat'),
 ('cat', 'the'), ('cat', 'sat'), ('cat', 'on'),
 ('sat', 'the'), ('sat', 'cat'), ('sat', 'on'), ('sat', 'mat'),
 ...]
```

Mỗi cặp tâm–ngữ cảnh nằm trong cửa sổ là một mẫu dương.

### Bước 2. Hai bảng embedding

```python
import numpy as np


def init_embeddings(vocab_size, dim, seed=0):
    rng = np.random.default_rng(seed)
    W = rng.normal(0, 0.1, size=(vocab_size, dim))
    W_prime = rng.normal(0, 0.1, size=(vocab_size, dim))
    return W, W_prime
```

$W $ là bảng từ tâm giữ lại, $ W'$ là bảng ngữ cảnh, thường bỏ hoặc lấy trung bình với $ W$. Khởi tạo ngẫu nhiên nhỏ. Cấu hình thật có thể dùng 10.000 từ và 100 chiều; mô hình dạy học dùng 50 × 16.

### Bước 3. Loss lấy mẫu âm

```python
def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -20, 20)))


def train_pair(W, W_prime, center_idx, context_idx, negative_indices, lr):
    v_c = W[center_idx]
    u_pos = W_prime[context_idx]
    u_negs = W_prime[negative_indices]

    pos_score = sigmoid(v_c @ u_pos)
    neg_scores = sigmoid(u_negs @ v_c)

    grad_center = (pos_score - 1) * u_pos
    for i, u in enumerate(u_negs):
        grad_center += neg_scores[i] * u

    W[context_idx] = W[context_idx]
    W_prime[context_idx] -= lr * (pos_score - 1) * v_c
    for i, neg_idx in enumerate(negative_indices):
        W_prime[neg_idx] -= lr * neg_scores[i] * v_c
    W[center_idx] -= lr * grad_center
```

Lấy $k$ từ âm cho mỗi cặp dương. Logistic loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* đưa sigmoid của tích vô hướng dương gần 1 và của cặp âm gần 0. Gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* cập nhật cả hai bảng. Có thể lần theo phép suy đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)* trong bài báo để hiểu từng hạng.

### Bước 4. Huấn luyện kho nhỏ

```python
def train(docs, dim=16, window=2, k_neg=5, epochs=100, lr=0.05, seed=0):
    vocab = build_vocab(docs)
    vocab_size = len(vocab)
    rng = np.random.default_rng(seed)
    W, W_prime = init_embeddings(vocab_size, dim, seed=seed)
    pairs = skipgram_pairs(docs, window=window)

    for epoch in range(epochs):
        rng.shuffle(pairs)
        for center, context in pairs:
            c_idx = vocab[center]
            ctx_idx = vocab[context]
            negs = rng.integers(0, vocab_size, size=k_neg)
            negs = [n for n in negs if n != ctx_idx and n != c_idx]
            train_pair(W, W_prime, c_idx, ctx_idx, negs, lr)
    return vocab, W
```

Những từ chung ngữ cảnh dần có vector gần nhau. Tập nhỏ chỉ cho hiệu ứng yếu, kho hàng tỉ token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* thể hiện rõ hơn.

### Bước 5. Phép loại suy

```python
def nearest(vocab, W, target_vec, topk=5, exclude=None):
    exclude = exclude or set()
    inv_vocab = {i: w for w, i in vocab.items()}
    norms = np.linalg.norm(W, axis=1, keepdims=True) + 1e-9
    W_norm = W / norms
    target = target_vec / (np.linalg.norm(target_vec) + 1e-9)
    sims = W_norm @ target
    order = np.argsort(-sims)
    out = []
    for i in order:
        if i in exclude:
            continue
        out.append((inv_vocab[i], float(sims[i])))
        if len(out) == topk:
            break
    return out


def analogy(vocab, W, a, b, c, topk=5):
    v = W[vocab[b]] - W[vocab[a]] + W[vocab[c]]
    return nearest(vocab, W, v, topk=topk, exclude={vocab[a], vocab[b], vocab[c]})
```

```python
>>> analogy(vocab, W, "man", "king", "woman")
[('queen', 0.71), ('monarch', 0.62), ('princess', 0.59), ...]
```

Trên vector Google News 300 chiều, `king - man + woman` có thể gần `queen`. Đây là cấu trúc hình học học từ đồng xuất hiện, không bảo đảm mọi quan hệ khái niệm đều tuyến tính.

## Áp dụng

```python
from gensim.models import Word2Vec

sentences = [
    ["the", "cat", "sat", "on", "the", "mat"],
    ["the", "dog", "ran", "across", "the", "room"],
]

model = Word2Vec(
    sentences,
    vector_size=100,
    window=5,
    min_count=1,
    sg=1,
    negative=5,
    workers=4,
    epochs=30,
)

print(model.wv["cat"])
print(model.wv.most_similar("cat", topn=3))
```

Trong ứng dụng, thường tải vector huấn luyện sẵn. Gensim là công cụ thông dụng khi cần học trên dữ liệu riêng.

- **GloVe.** Phương pháp phân rã ma trận đồng xuất hiện của Stanford. Có checkpoint 50, 100, 200 hoặc 300 chiều với độ bao phủ tổng quát. Xem bài 04.
- **fastText.** Facebook mở rộng Word2Vec bằng cách nhúng các n-gram ký tự. Khi gặp từ ngoài từ vựng, mô hình ghép biểu diễn từ các phần quen thuộc. Xem bài 04.
- **Word2Vec Google News.** Bộ vector 300 chiều với từ vựng khoảng 3 triệu mục, công bố năm 2013 và vẫn được dùng.

### Khi Word2Vec hữu ích

- **Truy hồi nhẹ trong một miền.** Có thể huấn luyện trên tóm tắt y khoa trong khoảng một giờ trên laptop ở thiết lập nhỏ để học từ vựng chuyên ngành.
- **Đặc trưng dựa trên quan hệ tương tự.** Lấy trung bình độ lệch của các cặp kiểu `man - woman` làm một trục ứng viên. Chiếu bỏ thành phần theo trục ấy là một kỹ thuật trong nghiên cứu thiên lệch, với giả định cần kiểm tra.
- **Quan sát embedding.** Giảm vector 100 chiều bằng PCA hoặc t-SNE để quan sát các cụm hình thành.
- **Thiết bị thiếu GPU.** Một lần lấy embedding từ chỉ cần đọc một hàng của bảng vector.

### Hạn chế

Một vector của `bank` dùng cho cả bờ sông và ngân hàng; `table` cũng không tách được nghĩa đồ nội thất và bảng dữ liệu. ELMo, BERT và embedding ngữ cảnh tạo vector khác nhau cho từng lần xuất hiện. Word2Vec không tạo được vector cho từ ngoài vocab như `Zoomer-approved`. fastText ghép từ con để xử lý trường hợp này ở bài 04.

## Đầu ra của bài

Lưu tại `outputs/skill-embedding-probe.md`.

```markdown
---
name: embedding-probe
description: Kiểm tra Word2Vec bằng phép loại suy, hàng xóm và chẩn đoán vector.
version: 1.0.0
phase: 5
lesson: 03
tags: [nlp, embeddings, debugging]
---

Nhận gensim.models.KeyedVectors và từ vựng.
1. Thử king : man :: queen : woman; paris : france :: tokyo : japan; walking : walked :: swimming : ?. Báo top-1 và cosine.
2. Thử năm từ trong miền do người dùng cung cấp. In năm hàng xóm và cosine mỗi từ.
3. Kiểm tra similarity(a,b) == similarity(b,a) trong sai số dấu phẩy động.
4. Báo vector có norm dưới 0,01 hoặc trên 100 để kiểm tra quá trình học.
Đánh giá cả phép đo nội tại và tác vụ đích. Chỉ số loại suy một mình không đủ để kết luận chất lượng.
```

## Bài tập

1. **Dễ.** Học trên 20 câu về mèo và chó. Sau 200 epoch kiểm tra `nearest(vocab,W,W[vocab["cat"]])` có `dog` trong top 3. Nếu cần, tăng epoch hoặc từ vựng.
2. **Vừa.** Thêm subsampling từ phổ biến. Với tần suất trên `10^-5`, xác suất bỏ tăng theo tần suất. Đo ảnh hưởng lên độ tương tự từ hiếm.
3. **Khó.** Học trên 20 Newsgroups. Tạo trục `he - she` và `doctor - nurse`, chiếu tên nghề lên hai trục và báo nghề có độ chênh lớn nhất.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Embedding từ | Vector đặc, thường 100–300 chiều, học từ ngữ cảnh |
| Skip-gram | Dùng từ tâm dự đoán từ xung quanh |
| Negative sampling | Huấn luyện nhị phân với một số từ âm thay softmax đầy đủ |
| Embedding tĩnh | Cùng một vector cho mọi ngữ cảnh của từ |
| Embedding ngữ cảnh | Vector phụ thuộc lần xuất hiện |
| OOV | Từ chưa có trong từ vựng huấn luyện |

## Đọc thêm

- [Mikolov et al. (2013). Distributed Representations of Words and Phrases and their Compositionality](https://arxiv.org/abs/1310.4546) · Bài báo negative sampling.  
- [Rong, X. (2014). word2vec Parameter Learning Explained](https://arxiv.org/abs/1411.2738) · Suy ra gradient của Word2Vec.  
- [gensim Word2Vec tutorial](https://radimrehurek.com/gensim/models/word2vec.html) · Cấu hình huấn luyện trong Gensim.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/bag-of-words-tfidf) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/glove-fasttext-subword)
