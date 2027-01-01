---
schema: 1
id: text-generation-pre-transformer
legacyId: phase-05-nlp-foundations-to-advanced/16-text-generation-pre-transformer
title: Sinh văn bản trước transformer — Mô hình n-gram
order: 16
numLabel: "16"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 05, bài 01 và Phase 02, bài 14
summary: Perplexity đo mức bất ngờ trước token kế tiếp. Làm trơn giữ xác suất
  của chuỗi chưa gặp ở mức dương.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/16-text-generation-pre-transformer/docs/en.md
---

## Vấn đề

Trước RNN và embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*, LM dự đoán từ tiếp theo bằng đếm. Ví dụ ngữ cảnh “the cat” đi trước “sat” 47 lần, “jumped” 12 lần và “refrigerator” 0 lần. Chuẩn hóa tạo phân phối. Cách này từng dùng trong nhận dạng tiếng nói, kiểm tra chính tả và dịch máy ngữ đoạn; hiện vẫn phù hợp thiết bị nhỏ. Xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* 0 của một n-gram unseen làm cả câu có xác suất 0, khiến cần nghiên cứu làm trơn. Kneser–Ney là một kết quả quan trọng.

Từ khoảng 1980 đến 2015, n-gram là nền của nhiều hệ nhận dạng, kiểm lỗi và dịch theo cụm. Chỉ một đoạn chưa gặp cũng đủ đưa xác suất cả câu về 0 nếu nhân tuần tự các xác suất điều kiện. Do câu dài thường có ít nhất một đoạn mới, làm trơn là yêu cầu để đánh giá thực tế và là kết quả của nhiều thập niên nghiên cứu.

## Khái niệm

```mermaid
flowchart TD
    C["Kho đã tách token"] --> N["Đếm n-gram và tiền tố"]
    N --> S["Làm trơn phân phối"]
    S --> P["Dự đoán hoặc sinh từ tiếp"]
    S --> E["Đo perplexity trên tập giữ lại"]
```

### Trò đoán ký tự

Che ký tự kế, yêu cầu người chơi đoán theo một thứ tự rồi ghi số lượt tới khi đúng. Lặp hàng trăm vị trí. Người chơi thứ hai dùng cùng quy tắc dự đoán có thể khôi phục ký tự từ vị trí đoán đúng, nên dãy thứ hạng là một mã hóa có thể giải. Shannon (1951) dùng các thống kê dự đoán để ước lượng entropy tiếng Anh in. Bảng 27 ký hiệu có trần $\log_2(27)\approx4,75$ bit/ký tự. Với đến 100 ký tự ngữ cảnh, mốc ước lượng là 0,6–1,3 bit/ký tự. LM học bằng cách giảm mức bất ngờ, đo qua cross-entropy trung bình mỗi ký hiệu.

Perplexity là $2^{H_{\rm bit}}$ hoặc $ e^{H_{\rm nat}}$. Đoán đều 27 ký hiệu cho perplexity 27; 1 bit/ký tự tương ứng 2. Trigram dùng hai token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* quá khứ; transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* có thể dùng hàng chục hay hàng trăm nghìn. Bên dưới dùng log tự nhiên trên token từ. Cần giữ đơn vị và tokenizer *(chú thích: công cụ chia văn bản thành token)* khi so.

![Log₂(27) ≈ 4,75 là mốc đồng xác suất. Shannon dùng phỏng đoán của con người để đặt chặn cho entropy tiếng Anh.](assets/prediction-game.png)

*Log₂(27) ≈ 4,75 là mốc đồng xác suất. Shannon dùng phỏng đoán của con người để đặt chặn cho entropy tiếng Anh.*

Với n cố định, tính $P(w_i\mid w_{i-n+1},\ldots,w_{i-1})$ từ tần suất.

$$
P(w \mid \text{ngữ cảnh}) = \frac{\mathop{\mathrm{count}}(\text{ngữ cảnh}, w)}{\mathop{\mathrm{count}}(\text{ngữ cảnh})}
$$

Một phân tích Brown được bài dẫn cho thấy khoảng 30% 4-gram trên tập giữ lại chưa xuất hiện khi học. Các cách làm trơn:

1. **Laplace:** cộng 1, có thể chuyển quá nhiều khối xác suất sang biến cố hiếm.
2. **Good–Turing:** dùng phân bố tần suất của tần suất để ước lượng phần cho biến cố chưa gặp.
3. **Nội suy:** trộn các ước lượng bậc $n,n-1,\ldots$.
4. **Backoff:** lùi ngữ cảnh ngắn khi count bằng 0; Katz chuẩn hóa phần còn lại.
5. **Absolute discounting:** trừ một lượng $D$ và phân phối lại.
6. **Kneser–Ney:** dùng độ đa dạng ngữ cảnh cho mô hình bậc dưới. `Francisco` thường đến sau `San`, nên count nhiều chưa đồng nghĩa nó xuất hiện tốt trong ngữ cảnh mới.

Perplexity lấy hàm mũ của trung bình âm log-likelihood trên tập giữ lại. Mức 100 tương đương độ phân nhánh hiệu dụng của 100 lựa chọn đều.

$$
\text{độ bối rối} = \exp\left(-\frac{1}{N} \sum_i \log P(w_i \mid \text{ngữ cảnh}_i)\right)
$$

![Ví dụ dự đoán “Francisco” sau “visited San”. Hình minh họa đường lùi của backoff.](assets/ngram-backoff.png)

*Ví dụ dự đoán “Francisco” sau “visited San”. Hình minh họa đường lùi của backoff.*

Trong trò thử, số lần đoán cho từng chữ được dùng làm dữ liệu phân tích, không chỉ để xem người chơi nào đoán tốt. Nếu một người có cùng thứ tự đoán và biết số lần đến đáp án, họ sẽ tái tạo được văn bản. Việc có thể mã hóa lại bằng ít thông tin hơn tạo một chặn cho entropy. Khoảng 0,6–1,3 bit vào năm 1951 cho thấy mức độ ràng buộc của câu tiếng Anh đã có thể đo trước khi mô hình hiện đại học được chúng.

Xem chiều dài ngữ cảnh như bộ nhớ của người chơi. Trigram chỉ biết hai token liền trước, trong khi transformer có thể đọc khoảng 100.000 token ở cấu hình thích hợp. Quy tắc dự đoán ký hiệu tiếp theo vẫn giữ nguyên. Cross-entropy là chi phí thông tin trung bình, còn perplexity có thể đọc như hệ số phân nhánh trung bình. Ví dụ perplexity 100 ứng với độ bất định của việc chọn đều giữa 100 ứng viên. Kết quả tính theo ký tự với log cơ số 2 và theo token với log tự nhiên cần quy đổi cơ số và giữ cùng đơn vị so sánh.

## Thực hành

### Bước 1. Đếm trigram

```python
from collections import Counter, defaultdict


def train_ngram(corpus_tokens, n=3):
    ngrams = Counter()
    contexts = Counter()
    for sentence in corpus_tokens:
        padded = ["<s>"] * (n - 1) + sentence + ["</s>"]
        for i in range(len(padded) - n + 1):
            ctx = tuple(padded[i:i + n - 1])
            word = padded[i + n - 1]
            ngrams[ctx + (word,)] += 1
            contexts[ctx] += 1
    return ngrams, contexts


def raw_probability(ngrams, contexts, context, word):
    ctx = tuple(context)
    if contexts.get(ctx, 0) == 0:
        return 0.0
    return ngrams.get(ctx + (word,), 0) / contexts[ctx]
```

Đầu vào là câu đã tách token, đầu ra số đếm n-gram và ngữ cảnh. `<s>` và `</s>` đánh biên câu.

### Bước 2. Làm trơn Laplace

```python
def laplace_probability(ngrams, contexts, vocab_size, context, word):
    ctx = tuple(context)
    numerator = ngrams.get(ctx + (word,), 0) + 1
    denominator = contexts.get(ctx, 0) + vocab_size
    return numerator / denominator
```

Cộng một tránh 0 nhưng có thể ưu ái quá nhiều cho biến cố chưa gặp.

### Bước 3. Kneser–Ney bigram nội suy

```python
def kneser_ney_bigram_model(corpus_tokens, discount=0.75):
    unigrams = Counter()
    bigrams = Counter()
    unigram_contexts = defaultdict(set)

    for sentence in corpus_tokens:
        padded = ["<s>"] + sentence + ["</s>"]
        for i, w in enumerate(padded):
            unigrams[w] += 1
            if i > 0:
                prev = padded[i - 1]
                bigrams[(prev, w)] += 1
                unigram_contexts[w].add(prev)

    total_unique_bigrams = sum(len(ctx_set) for ctx_set in unigram_contexts.values())
    continuation_prob = {
        w: len(ctx_set) / total_unique_bigrams for w, ctx_set in unigram_contexts.items()
    }

    context_totals = Counter()
    for (prev, w), count in bigrams.items():
        context_totals[prev] += count

    unique_follow = defaultdict(set)
    for (prev, w) in bigrams:
        unique_follow[prev].add(w)

    def prob(prev, w):
        count = bigrams.get((prev, w), 0)
        denom = context_totals.get(prev, 0)
        if denom == 0:
            return continuation_prob.get(w, 1e-9)
        first_term = max(count - discount, 0) / denom
        lambda_prev = discount * len(unique_follow[prev]) / denom
        return first_term + lambda_prev * continuation_prob.get(w, 1e-9)

    return prob
```

`continuation_prob` đo số kiểu tiền tố có từ. `lambda_prev` là phần khối xác suất tách ra bởi discount. Điểm cuối cộng xác suất đã chiết khấu với xác suất continuation theo trọng số.

### Bước 4. Sinh văn bản bằng lấy mẫu

```python
import random


def generate(prob_fn, vocab, prefix, max_len=30, seed=0):
    rng = random.Random(seed)
    tokens = list(prefix)
    for _ in range(max_len):
        candidates = [(w, prob_fn(tokens[-1], w)) for w in vocab]
        total = sum(p for _, p in candidates)
        r = rng.random() * total
        acc = 0.0
        for w, p in candidates:
            acc += p
            if r <= acc:
                tokens.append(w)
                break
        if tokens[-1] == "</s>":
            break
    return tokens
```

Lấy theo phân phối có thể đổi đầu ra theo seed. So greedy hoặc thay nhiệt độ để kiểm soát độ đa dạng.

### Bước 5. Perplexity

```python
import math


def perplexity(prob_fn, sentences):
    total_log_prob = 0.0
    total_tokens = 0
    for sentence in sentences:
        padded = ["<s>"] + sentence + ["</s>"]
        for i in range(1, len(padded)):
            p = prob_fn(padded[i - 1], padded[i])
            total_log_prob += math.log(max(p, 1e-12))
            total_tokens += 1
    return math.exp(-total_log_prob / total_tokens)
```

Nhỏ hơn tốt hơn với cùng tokenizer/tập. Bài nêu mốc Brown khoảng 140 với KN 4-gram và 15–30 với transformer trong một thiết lập so sánh.

## Áp dụng

N-gram dạy count, MLE và smoothing; KenLM dùng cho chấm lại trong tiếng nói và dịch; trigram vẫn có thể chạy hoàn thành từ trên thiết bị. Đo KN như baseline trước khi kết luận LM thần kinh có cải thiện.

## Đầu ra của bài

Lưu tại `outputs/prompt-lm-baseline.md`.

```markdown
---
name: lm-baseline
description: Dựng baseline n-gram có thể tái lập.
phase: 5
lesson: 16
---

1. Chọn trigram, 4-gram cho kho lớn hoặc 5-gram khi chấm lại tiếng nói.
2. Dùng modified Kneser–Ney; Laplace phù hợp minh họa.
3. Chọn kenlm trong hệ chạy hoặc nltk.lm trong bài học.
4. Báo perplexity trên tập giữ lại với cùng cách token hóa, và tỷ lệ OOV.
Đặt <UNK> khi huấn luyện nếu cần xử lý từ chưa gặp. Chỉ so perplexity giữa hệ có cùng đơn vị token.
```

## Bài tập

1. **Dễ.** Học trigram trên 1.000 câu Shakespeare, sinh 20 câu. Đọc xem chúng có hợp lý cục bộ nhưng khó mạch lạc toàn câu không.
2. **Vừa.** Đo perplexity KN trên phần Shakespeare giữ lại. So Laplace và kiểm tra mốc giảm 30–50% của bài.
3. **Khó.** Viết sửa chính tả theo trigram, tạo ứng viên và xếp bằng xác suất ngữ cảnh. Đo trên tập Birkbeck công khai.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| N-gram | $n$ token liên tiếp |
| Làm trơn | Chuyển khối xác suất cho sự kiện chưa gặp |
| Perplexity | Hàm mũ của âm log-xác suất trung bình |
| Backoff | Lùi về ngữ cảnh ngắn hơn |
| Kneser–Ney | Discount tuyệt đối cộng xác suất continuation |
| Continuation | Xác suất theo số kiểu ngữ cảnh chứa từ |
| Entropy văn bản | Số bit trung bình trên đơn vị, phụ thuộc ngữ cảnh và cách tính |

## Đọc thêm

- [Shannon (1951). Prediction and Entropy of Printed English](https://www.princeton.edu/~wbialek/rome/refs/shannon_51.pdf) · Thí nghiệm đoán ký tự in của Shannon.  
- [Jurafsky and Martin — Speech and Language Processing, Chapter 3 (2026 draft)](https://web.stanford.edu/~jurafsky/slp3/3.pdf) · Ước lượng n-gram và smoothing.  
- [Chen and Goodman (1998). An Empirical Study of Smoothing Techniques for Language Modeling](https://dash.harvard.edu/handle/1/25104739) · So thực nghiệm các phương pháp làm trơn.  
- [Kneser and Ney (1995). Improved Backing-off for M-gram Language Modeling](https://ieeexplore.ieee.org/document/479394) · Kneser–Ney.  
- [KenLM](https://kheafield.com/code/kenlm/) · KenLM cho suy luận độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* thấp.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/topic-modeling) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/chatbots-rule-to-neural)
