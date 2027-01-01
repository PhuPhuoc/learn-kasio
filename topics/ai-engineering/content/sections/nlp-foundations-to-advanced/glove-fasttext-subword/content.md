---
schema: 1
id: glove-fasttext-subword
legacyId: phase-05-nlp-foundations-to-advanced/04-glove-fasttext-subword
title: GloVe, fastText và embedding từ con
order: 4
numLabel: "04"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 05, bài 03
summary: Word2Vec học vector theo từ, GloVe khai thác ma trận đồng xuất hiện,
  fastText học các mảnh ký tự và BPE tạo đơn vị đầu vào cho transformer.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/04-glove-fasttext-subword/docs/en.md
---

## Vấn đề

LSA và HAL nghiên cứu phân rã ma trận *(chú thích: bảng số xếp theo hàng và cột)* đồng xuất hiện, song song với cập nhật skip-gram. GloVe cho thấy chọn loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* có trọng số phù hợp có thể cạnh tranh với Word2Vec. Hai cách vẫn khó xử lý từ chưa gặp, chẳng hạn `Zoomer-approved`, `dogecoin` và biến thể hình thái hiếm. fastText ghép embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* từ n-gram ký tự. Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* còn cần từ vựng giới hạn nhưng bao phủ văn bản mở, nên dùng BPE và các tokenizer *(chú thích: công cụ chia văn bản thành token)* từ con liên quan.

Câu hỏi của GloVe là chênh lệch đến từ bản thân cập nhật lặp của Word2Vec hay từ cách xử lý số đếm. Bài gốc nêu rằng phân rã với loss được chọn có chủ đích có thể cho kết quả ngang hoặc hơn, với chi phí học thấp hơn ở thiết lập so sánh. Ngược lại, bộ từ vựng theo từ chỉ có thể chứa hữu hạn mục, cỡ một triệu trong ví dụ bài nêu. Mỗi tên riêng mới và dạng biến tố hiếm đều có thể vượt ngoài danh sách đó. Học các đơn vị dưới từ cho phép ghép lại chúng thay vì mở rộng danh sách từ nguyên dạng mãi.

## Khái niệm

**GloVe.** $X_{ij}$ đếm từ $ j $ xuất hiện gần $ i $. Học $ v_i\cdot v_j+b_i+b_j\approx\log X_{ij}$ với trọng số cho mẫu đồng xuất hiện.

**fastText.** Từ là tổng vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* các n-gram ký tự có dấu biên và mục cả từ khi có. Những mảnh của `where` có thể gồm `<wh`, `whe`, `her`, `ere`, `re>`, cùng mục từ đầy đủ. Học theo kiểu Word2Vec. Từ chưa thấy `whereupon` dùng những mảnh đã gặp.

**BPE.** Bắt đầu bằng ký tự hoặc byte riêng. Đếm cặp liền nhau và lặp $k $ lần gộp cặp thường gặp nhất. Với bảng byte đủ 256 mục, sau $ k $ lần gộp có tối đa $ 256+k$ đơn vị cơ sở và đơn vị ghép, chưa tính token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đặc biệt. Các mảnh thường gặp như `ing`, `tion`, `the` trở thành token riêng.

![Trong corpus ví dụ, ba cặp đứng đầu cùng xuất hiện 9 lần. Hình minh họa một lựa chọn giữa các cặp hòa điểm.](assets/n5-subword-merge.png)

*Trong corpus ví dụ, ba cặp đứng đầu cùng xuất hiện 9 lần. Hình minh họa một lựa chọn giữa các cặp hòa điểm.*

## Thực hành

### GloVe: phân rã ma trận đồng xuất hiện

```python
import numpy as np
from collections import Counter


def build_cooccurrence(docs, window=5):
    pair_counts = Counter()
    vocab = {}
    for doc in docs:
        for token in doc:
            if token not in vocab:
                vocab[token] = len(vocab)
    for doc in docs:
        indexed = [vocab[t] for t in doc]
        for i, center in enumerate(indexed):
            for j in range(max(0, i - window), min(len(indexed), i + window + 1)):
                if i != j:
                    distance = abs(i - j)
                    pair_counts[(center, indexed[j])] += 1.0 / distance
    return vocab, pair_counts


def glove_train(vocab, pair_counts, dim=16, epochs=100, lr=0.05, x_max=100, alpha=0.75, seed=0):
    n = len(vocab)
    rng = np.random.default_rng(seed)
    W = rng.normal(0, 0.1, size=(n, dim))
    W_tilde = rng.normal(0, 0.1, size=(n, dim))
    b = np.zeros(n)
    b_tilde = np.zeros(n)

    for epoch in range(epochs):
        for (i, j), x_ij in pair_counts.items():
            weight = (x_ij / x_max) ** alpha if x_ij < x_max else 1.0
            diff = W[i] @ W_tilde[j] + b[i] + b_tilde[j] - np.log(x_ij)
            coef = weight * diff

            grad_W_i = coef * W_tilde[j]
            grad_W_tilde_j = coef * W[i]
            W[i] -= lr * grad_W_i
            W_tilde[j] -= lr * grad_W_tilde_j
            b[i] -= lr * coef
            b_tilde[j] -= lr * coef

    return W + W_tilde
```

Trọng số điển hình $f(x)=(x/x_{\max})^\alpha $ dưới ngưỡng và 1 từ ngưỡng trở lên. Các cặp hiếm có trọng số thấp, trọng số cặp rất thường gặp bị chặn. Khi dùng vector, có thể cộng bảng từ tâm $ W $ và bảng ngữ cảnh $\widetilde W$.

### fastText: embedding biết từ con

```python
def char_ngrams(word, n_min=3, n_max=6):
    wrapped = f"<{word}>"
    grams = {wrapped}
    for n in range(n_min, n_max + 1):
        for i in range(len(wrapped) - n + 1):
            grams.add(wrapped[i:i + n])
    return grams
```

```python
>>> char_ngrams("where")
{'<where>', '<wh', 'whe', 'her', 'ere', 're>', '<whe', 'wher', 'here', 'ere>', '<wher', 'where', 'here>'}
```

Mỗi từ có tập n-gram thường dài 3–6 ký tự. Dùng tổng vector n-gram thay vector một từ trong skip-gram.

```python
def fasttext_vector(word, ngram_table):
    grams = char_ngrams(word)
    vecs = [ngram_table[g] for g in grams if g in ngram_table]
    if not vecs:
        return None
    return np.sum(vecs, axis=0)
```

Một từ ngoài vocab vẫn có vector nếu tồn tại n-gram đã biết. `whereupon` chia sẻ `<wh`, `her`, `ere` và các mảnh dài hơn của `where`.

### BPE: học từ vựng các mảnh

```python
def learn_bpe(corpus, k_merges):
    vocab = Counter()
    for word, freq in corpus.items():
        tokens = tuple(word) + ("</w>",)
        vocab[tokens] = freq

    merges = []
    for _ in range(k_merges):
        pair_freq = Counter()
        for tokens, freq in vocab.items():
            for a, b in zip(tokens, tokens[1:]):
                pair_freq[(a, b)] += freq
        if not pair_freq:
            break
        best = pair_freq.most_common(1)[0][0]
        merges.append(best)

        new_vocab = Counter()
        for tokens, freq in vocab.items():
            new_tokens = []
            i = 0
            while i < len(tokens):
                if i + 1 < len(tokens) and (tokens[i], tokens[i + 1]) == best:
                    new_tokens.append(tokens[i] + tokens[i + 1])
                    i += 2
                else:
                    new_tokens.append(tokens[i])
                    i += 1
            new_vocab[tuple(new_tokens)] = freq
        vocab = new_vocab
    return merges


def apply_bpe(word, merges):
    tokens = list(word) + ["</w>"]
    for a, b in merges:
        new_tokens = []
        i = 0
        while i < len(tokens):
            if i + 1 < len(tokens) and tokens[i] == a and tokens[i + 1] == b:
                new_tokens.append(a + b)
                i += 2
            else:
                new_tokens.append(tokens[i])
                i += 1
        tokens = new_tokens
    return tokens
```

```python
>>> corpus = Counter({"low": 5, "lower": 2, "newest": 6, "widest": 3})
>>> merges = learn_bpe(corpus, k_merges=10)
>>> apply_bpe("lowest", merges)
['low', 'est</w>']
```

Những phần như `low`, `est`, `tion` hình thành sau các lần gộp. Tokenizer lớn có thể học hàng chục nghìn mục. Nếu có bộ byte đầy đủ hoặc byte fallback, văn bản lạ vẫn mã hóa được; biến thể chỉ có ký tự không mặc nhiên bảo đảm điều đó.

## Áp dụng

```python
import fasttext.util
fasttext.util.download_model("en", if_exists="ignore")
ft = fasttext.load_model("cc.en.300.bin")
print(ft.get_word_vector("whereupon").shape)
print(ft.get_word_vector("zoomerapproved").shape)
```

```python
from transformers import AutoTokenizer

tok = AutoTokenizer.from_pretrained("gpt2")
print(tok.tokenize("unbelievably tokenized"))
```

```
['un', 'bel', 'iev', 'ably', 'Ġtoken', 'ized']
```

Trong GPT-2, `Ġ` thường biểu diễn khoảng trắng trước token. BERT dùng WordPiece; T5 và nhiều mô hình LLaMA dùng triển khai SentencePiece hoặc biến thể khác theo checkpoint.

### Chọn theo tác vụ

| Tình huống | Lựa chọn |
| --- | --- |
| Vector từ chung, không cần xử lý OOV | GloVe 300 chiều |
| Nhiều từ mới, lỗi chính tả hoặc hình thái phong phú | fastText |
| Huấn luyện tiếp hoặc chạy transformer có sẵn | Dùng tokenizer đi kèm chính checkpoint |
| Học LM từ đầu | Học BPE hoặc SentencePiece trên kho đích |
| Phân loại tuyến tính | Thử TF-IDF từ bài 02 |

## Đầu ra của bài

Lưu tại `outputs/skill-embeddings-picker.md`.

```markdown
---
name: tokenizer-picker
description: Chọn chiến lược tách token cho mô hình ngôn ngữ hoặc pipeline văn bản.
version: 1.0.0
phase: 5
lesson: 04
tags: [nlp, tokenization, embeddings]
---

Từ dữ liệu và tác vụ, đưa ra:
1. Tách theo từ, BPE, WordPiece, SentencePiece hay byte, kèm lý do.
2. Cỡ vocab, ví dụ 32k cho tiếng Anh hoặc 64k–100k cho đa ngôn ngữ.
3. Thư viện và lệnh huấn luyện với đối số cụ thể.
4. Một rủi ro tái lập, ghi rõ cặp tokenizer–model phải đi cùng nhau.
Giữ tokenizer của mô hình tiền huấn luyện khi tinh chỉnh. Với kho nhiều hệ chữ, cân nhắc SentencePiece có byte fallback. Chọn đơn vị dưới từ cho LM cần bao phủ văn bản mở.
```

## Bài tập

1. **Dễ.** Chạy `char_ngrams("playing")` và `char_ngrams("played")`. Tính Jaccard và kiểm tra các mảnh chung như `pla`, `lay`, `play`.
2. **Vừa.** Ghi tăng trưởng vocab trong `learn_bpe`. Vẽ token trên mỗi ký tự theo số phép gộp. Quan sát nén nhanh ban đầu và đo vùng tương đương khoảng 2–3 ký tự mỗi token, tùy kho.
3. **Khó.** Học BPE 1.000 phép gộp từ toàn bộ tác phẩm Shakespeare. So từ phổ biến và tên riêng hiếm, đo token trung bình mỗi từ trước và sau rồi ghi điều bất ngờ.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Ma trận đồng xuất hiện | Tần suất mục $j $ xuất hiện trong cửa sổ quanh $ i$ |
| Từ con | N-gram ký tự hoặc đơn vị học được dưới từ |
| BPE | Lặp gộp cặp liền nhau phổ biến nhất |
| OOV | Ngoài từ vựng cố định |
| BPE cấp byte | Bắt đầu với 256 byte để bao phủ dữ liệu mã hóa |

## Đọc thêm

- [Pennington, Socher, Manning (2014). GloVe: Global Vectors for Word Representation](https://nlp.stanford.edu/pubs/glove.pdf) · Loss phân rã có trọng số của GloVe.  
- [Bojanowski et al. (2017). Enriching Word Vectors with Subword Information](https://arxiv.org/abs/1607.04606) · Embedding ký tự của fastText.  
- [Sennrich, Haddow, Birch (2016). Neural Machine Translation of Rare Words with Subword Units](https://arxiv.org/abs/1508.07909) · BPE cho dịch máy và từ hiếm.  
- [Hugging Face tokenizer summary](https://huggingface.co/docs/transformers/tokenizer_summary) · So các họ tokenizer.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/word-embeddings-word2vec) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/sentiment-analysis)
