---
schema: 1
id: data-pipelines
legacyId: phase-10-llms-from-scratch/03-data-pipelines
title: Pipeline dữ liệu cho tiền huấn luyện
order: 3
numLabel: "03"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 10, Bài 01-02 (Tokenizer , Xây dựng bộ tách token )
summary: Mô hình là một tấm gương. Nó phản chiếu bất cứ thứ gì bạn nạp vào. Nạp
  rác, nó phản chiếu rác với độ trôi chảy hoàn hảo.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/03-data-pipelines/docs/en.md
---

## Mục tiêu học tập

- Xây dựng một pipeline dữ liệu dạng luồng tách token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, chia khối, xáo trộn và gom lô cho hàng terabyte văn bản mà không nạp tất cả vào bộ nhớ
- Cài đặt các bộ lọc chất lượng dữ liệu (khử trùng lặp, nhận diện ngôn ngữ, lọc nội dung) được dùng trong các pipeline tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* thực tế
- Tạo chuỗi huấn luyện có độ dài cố định với mặt nạ chú ý (attention mask) đúng và xử lý ranh giới tài liệu
- Đo thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* pipeline để đảm bảo dataloader theo kịp tốc độ huấn luyện trên GPU

## Vấn đề

Bạn đã có tokenizer. Giờ bạn cần dữ liệu.

Không phải một tập dữ liệu. Không phải một tệp CSV. Hàng terabyte văn bản -- đã làm sạch, khử trùng lặp, lọc chất lượng, tách token thành chuỗi độ dài cố định, và phục vụ thành các lô ngẫu nhiên nhanh đủ để cụm 8 GPU của bạn không bao giờ phải chờ lô tiếp theo.

Hầu hết mọi người nghĩ huấn luyện LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* là về kiến trúc mô hình. Không phải. Llama 3 dùng 15,6 nghìn tỷ token. GPT-3 dùng 300 tỷ. DeepSeek-V2 dùng 8,1 nghìn tỷ. Kiến trúc giữa cả ba gần như giống nhau: các khối transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* xếp chồng với lớp chú ý và feedforward. Chênh lệch chất lượng đầu ra đến áp đảo từ dữ liệu.

Bài báo Chinchilla của DeepMind làm rõ điều này. Với một ngân sách tính toán cho trước, có một tỷ lệ tối ưu giữa tham số mô hình và token huấn luyện. Chinchilla cho thấy hầu hết mô hình năm 2022 bị huấn luyện thiếu trầm trọng -- chúng có quá nhiều tham số so với lượng dữ liệu chúng thấy. Một mô hình 70B tham số huấn luyện trên 1,4 nghìn tỷ token (tối ưu theo Chinchilla) vượt trội hơn một mô hình 280B huấn luyện trên 300 tỷ token (Gopher).

Pipeline dữ liệu của bạn quyết định mô hình học ngôn ngữ hay học nhiễu.

## Khái niệm

### Dữ liệu đến từ đâu

Mọi mô hình ngôn ngữ lớn đều được huấn luyện trên hỗn hợp nhiều nguồn. Thành phần chính xác là bí mật được bảo vệ nghiêm ngặt với hầu hết phòng thí nghiệm, nhưng ta biết đủ để hiểu các hạng mục.

| Nguồn | Kích thước | Chất lượng | Được dùng bởi |
|--------|------|---------|---------|
| Common Crawl | ~250 TB thô | Thấp (cần lọc mạnh) | GPT-3, Llama, hầu hết mô hình mở |
| Wikipedia | ~20 GB | Cao | Mọi LLM lớn |
| Mã GitHub | ~1 TB+ | Trung bình (nhiều bản trùng, mã chết) | StarCoder, CodeLlama, DeepSeek-Coder |
| Sách (BookCorpus, Pile) | ~100 GB | Cao | GPT-2, GPT-3, các mô hình sớm |
| Bài báo học thuật (arXiv, S2ORC) | ~100 GB | Cao cho STEM | Llama, Galactica |
| StackOverflow, Reddit | ~100 GB | Trung bình | Llama, Falcon |
| Web đã tuyển chọn (C4, RefinedWeb) | ~5 TB | Trung bình-Cao (đã lọc trước) | T5, Falcon |

Llama 3 công bố hỗn hợp dữ liệu của mình: khoảng 50% dữ liệu web, 25% mã, 13% sách và bài báo học thuật, 8% dữ liệu toán, và 4% dữ liệu web đa ngôn ngữ. Tổng cộng là 15,6 nghìn tỷ token từ các nguồn vượt quá 5 TB văn bản thô.

Tỷ lệ quan trọng ngang với tổng kích thước. Quá nhiều dữ liệu web và mô hình trở thành một con vẹt Reddit. Quá ít mã và nó không lập trình được. Quá ít toán và nó thất bại với suy luận. Cân đúng hỗn hợp này là một trong những phần khó nhất của huấn luyện LLM, và không có công thức -- nó đòi hỏi thử nghiệm và đánh giá.

### Làm sạch dữ liệu

Dữ liệu web thô rất bẩn. Một bản dump Common Crawl điển hình chứa:

- Thẻ HTML và JavaScript
- Đầu trang, chân trang, menu điều hướng mẫu
- Trang trùng lặp (trùng chính xác và gần trùng)
- Thư rác do máy tạo
- Thông tin nhận dạng cá nhân (PII)
- Văn bản chất lượng thấp (danh sách từ khóa, thư rác SEO)
- Nội dung phi văn bản được mã hóa thành văn bản

Làm sạch vấn đề này là bắt buộc. Đó là ranh giới giữa một mô hình sinh ra các đoạn văn mạch lạc và một mô hình xuất ra thẻ HTML lẫn với danh sách sản phẩm.

```mermaid
graph TD
    A[Raw Text] --> B[HTML Strip]
    B --> C[Language Detection]
    C --> D[Quality Filter]
    D --> E[Deduplication]
    E --> F[PII Removal]
    F --> G[Clean Text]

    style A fill:#1a1a2e,stroke:#e94560,color:#fff
    style B fill:#1a1a2e,stroke:#e94560,color:#fff
    style C fill:#1a1a2e,stroke:#e94560,color:#fff
    style D fill:#1a1a2e,stroke:#e94560,color:#fff
    style E fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#e94560,color:#fff
    style G fill:#1a1a2e,stroke:#e94560,color:#fff
```

Mỗi bước loại bỏ một hạng mục nhiễu:

**Loại bỏ HTML:** Xóa mọi thẻ đánh dấu. Chỉ giữ nội dung văn bản nhìn thấy được. Các thư viện như `trafilatura` hay `readability` trích nội dung bài viết còn loại đi điều hướng, quảng cáo và khung mẫu.

**Nhận diện ngôn ngữ:** Dùng mô hình nhận diện ngôn ngữ của fastText (lid.176.bin) để phân loại từng tài liệu. Lọc đến ngôn ngữ mục tiêu. Một tài liệu được phân loại là tiếng Anh với độ tin cậy dưới 0,8 có lẽ không phải tiếng Anh sạch.

**Lọc chất lượng:** Đây là chỗ thú vị. RefinedWeb (tập dữ liệu phía sau Falcon) dùng bộ lọc dựa trên perplexity: huấn luyện một mô hình ngôn ngữ nhỏ trên Wikipedia, rồi chấm điểm từng tài liệu. Perplexity cao nghĩa là tài liệu khác với Wikipedia -- có thể là thư rác, danh sách từ khóa, hoặc nội dung do máy tạo. Các tài liệu có perplexity trên ngưỡng bị loại.

**Khử trùng lặp:** Bước làm sạch có tác động mạnh nhất. Common Crawl chứa một lượng khổng lồ trang trùng lặp -- tuyên bố pháp lý, thông báo cookie, điều khoản dịch vụ. Huấn luyện trên bản trùng lặp lãng phí tính toán và có thể khiến mô hình ghi nhớ rồi lặp lại nguyên văn những đoạn cụ thể.

**Loại bỏ PII:** Tên, địa chỉ email, số điện thoại, số an sinh xã hội. Nhận diện bằng regex cho PII có cấu trúc, mô hình NER cho tên trong ngữ cảnh.

### Khử trùng lặp với MinHash

Khử trùng lặp chính xác dễ: băm từng tài liệu, loại bản trùng. Nhưng bản gần trùng mới là vấn đề thực sự. Hai bản sao của cùng một bài tin với quảng cáo xung quanh hơi khác nhau là gần trùng. Nội dung giống nhau 95%, nhưng từng byte thì khác.

MinHash + Băm nhạy vị trí (Locality-Sensitive Hashing, LSH) giải quyết việc này một cách hiệu quả.

```mermaid
graph LR
    A[Document] --> B[Shingling]
    B --> C[MinHash Signature]
    C --> D[LSH Buckets]
    D --> E[Candidate Pairs]
    E --> F[Jaccard Similarity]
    F --> G[Deduplicated Set]

    style A fill:#1a1a2e,stroke:#e94560,color:#fff
    style B fill:#1a1a2e,stroke:#e94560,color:#fff
    style C fill:#1a1a2e,stroke:#e94560,color:#fff
    style D fill:#1a1a2e,stroke:#e94560,color:#fff
    style E fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#e94560,color:#fff
    style G fill:#1a1a2e,stroke:#e94560,color:#fff
```

Ý tưởng:

1. **Shingling:** Chuyển mỗi tài liệu thành một tập n-gram (ví dụ 5-gram từ hoặc ký tự). "the quick brown fox" với shingle 3 từ trở thành {"the quick brown", "quick brown fox"}.

2. **MinHash:** Với tập shingle của mỗi tài liệu, tính k giá trị băm. Mỗi giá trị băm là giá trị băm nhỏ nhất trên toàn bộ shingle dưới một hàm băm khác. Điều này tạo ra một "chữ ký" kích thước cố định xấp xỉ độ tương đồng Jaccard giữa hai tài liệu bất kỳ.

3. **LSH:** Nhóm tài liệu vào các xô dựa trên các dải của chữ ký MinHash. Tài liệu trong cùng xô là ứng viên gần trùng. Điều này tránh so sánh từng cặp -- bạn chỉ so sánh các ứng viên.

4. **Xác minh:** Với mỗi cặp ứng viên, tính độ tương đồng Jaccard chính xác. Loại một bản sao nếu độ tương đồng vượt ngưỡng (thường là 0,8).

Nhóm Llama báo cáo đã loại khoảng 38% dữ liệu web của họ qua khử trùng lặp. Đó không phải con số nhỏ. Hơn một phần ba Common Crawl là nội dung trùng hoặc gần trùng.

### Đóng gói chuỗi (Sequence Packing)

Mô hình của bạn kỳ vọng chuỗi đầu vào độ dài cố định. Tài liệu của bạn độ dài biến đổi. Có cái 50 token. Có cái 50.000 token.

Cách ngây thơ: đệm mọi tài liệu tới độ dài chuỗi tối đa. Cách này lãng phí lượng tính toán khổng lồ cho token đệm không đóng góp gì vào việc học.

Cách tốt hơn: đóng gói nhiều tài liệu vào một chuỗi duy nhất, phân tách bằng token kết thúc chuỗi. Một chuỗi 2048 token có thể chứa ba tài liệu ngắn nối nhau với token [EOS] ở giữa.

```mermaid
graph TD
    subgraph Naive Packing
        A1["Doc A (200 tokens)"] --> P1["[PAD] x 1848"]
        A2["Doc B (500 tokens)"] --> P2["[PAD] x 1548"]
        A3["Doc C (100 tokens)"] --> P3["[PAD] x 1948"]
    end

    subgraph Efficient Packing
        B1["Doc A (200) | Doc B (500) | Doc C (100) | Doc D (400) | Doc E (848)"]
    end

    style A1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style A2 fill:#1a1a2e,stroke:#e94560,color:#fff
    style A3 fill:#1a1a2e,stroke:#e94560,color:#fff
    style P1 fill:#333,stroke:#666,color:#999
    style P2 fill:#333,stroke:#666,color:#999
    style P3 fill:#333,stroke:#666,color:#999
    style B1 fill:#1a1a2e,stroke:#16c784,color:#fff
```

Mặt nạ chú ý phải được đặt đúng. Token của Tài liệu A không được chú ý tới token của Tài liệu B trong cùng chuỗi đã đóng gói. Điều này đòi hỏi một mặt nạ chú ý dạng khối chéo.

Tài liệu dài bị cắt ngắn hoặc chia thành các khối tại ranh giới chuỗi. Điểm chia quan trọng: chia giữa câu buộc mô hình thấy những ý nghĩ dở dang. Một số pipeline căn điểm chia theo ranh giới đoạn hoặc câu khi có thể.

### Định luật nhân rộng Chinchilla

Với ngân sách tính toán cố định $C$ (đo bằng FLOPs), kích thước mô hình tối ưu $N$ và kích thước tập dữ liệu $D$ tuân theo:

```math
\begin{aligned}
N_{\text{opt}} &\sim C^{0.5} \\
D_{\text{opt}} &\sim C^{0.5}
\end{aligned}
```

Trên thực tế, điều này nghĩa là bạn nên nhân rộng kích thước mô hình và kích thước tập dữ liệu gần bằng nhau. Một mô hình có 10 lần tham số cần khoảng 10 lần token huấn luyện để đạt cùng mức loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*.

| Mô hình | Tham số | Token huấn luyện | Tối ưu theo Chinchilla? |
|-------|-----------|----------------|-------------------|
| GPT-3 | 175B | 300B | Không (huấn luyện thiếu 3-4 lần) |
| Chinchilla | 70B | 1,4T | Có (theo thiết kế) |
| Llama 2 | 70B | 2T | Huấn luyện thừa (cố ý) |
| Llama 3 | 70B | 15T | Huấn luyện thừa nặng |

Llama 3 cố ý vi phạm định luật Chinchilla. Meta phát hiện rằng huấn luyện thừa trên nhiều dữ liệu hơn -- vượt xa tỷ lệ tối ưu tính toán -- tạo ra mô hình tốt hơn cho suy luận. Chi phí huấn luyện thêm trả một lần, nhưng mô hình nhỏ hơn thì rẻ hơn để phục vụ mãi mãi. Cách này đôi khi được gọi là nhân rộng tối ưu cho suy luận ("inference-optimal"), và nó đã thành chuẩn ngành từ 2024.

![Sơ đồ minh họa](assets/l5-data-pipeline.png)

## Xây dựng

### Bước 1: Làm sạch văn bản

Loại bỏ HTML, chuẩn hóa khoảng trắng, xóa nội dung phi văn bản. Ta sẽ dùng một văn bản thuộc phạm vi công cộng (Project Gutenberg) làm kho ngữ liệu nhỏ.

```python
import re

def clean_text(text):
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"http\S+", "", text)
    text = re.sub(r"[^\x20-\x7E\n]", "", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r" {2,}", " ", text)
    return text.strip()

def quality_filter(text, min_words=50, max_ratio_caps=0.3, max_ratio_special=0.1):
    words = text.split()
    if len(words) < min_words:
        return False
    caps_ratio = sum(1 for w in words if w.isupper()) / len(words)
    if caps_ratio > max_ratio_caps:
        return False
    special_chars = sum(1 for c in text if not c.isalnum() and not c.isspace())
    if special_chars / max(len(text), 1) > max_ratio_special:
        return False
    return True
```

Bộ lọc chất lượng bắt được thư rác SEO (VIẾT HOA TOÀN BỘ), nhiễu do máy tạo (tỷ lệ ký tự đặc biệt cao) và trang sơ sài (quá ngắn). Chỉ riêng ba kiểm tra này đã loại một lượng rác đáng ngạc nhiên khỏi các crawl web.

### Bước 2: Khử trùng lặp MinHash

Cài đặt MinHash từ đầu. Không cần thư viện ngoài -- chỉ cần `hashlib`.

```python
import hashlib
from collections import defaultdict

def get_shingles(text, k=5):
    words = text.lower().split()
    if len(words) < k:
        return set()
    return {" ".join(words[i:i+k]) for i in range(len(words) - k + 1)}

def minhash_signature(shingles, num_hashes=128):
    signature = []
    for i in range(num_hashes):
        min_hash = float("inf")
        for shingle in shingles:
            h = int(hashlib.sha256(f"{i}:{shingle}".encode()).hexdigest(), 16)
            min_hash = min(min_hash, h)
        signature.append(min_hash)
    return signature

def lsh_buckets(signature, bands=16):
    rows_per_band = len(signature) // bands
    buckets = []
    for b in range(bands):
        start = b * rows_per_band
        band_data = tuple(signature[start:start + rows_per_band])
        bucket_hash = hashlib.md5(str(band_data).encode()).hexdigest()
        buckets.append((b, bucket_hash))
    return buckets

def deduplicate(documents, threshold=0.8, num_hashes=128, bands=16):
    signatures = []
    shingle_sets = []
    for doc in documents:
        shingles = get_shingles(doc)
        shingle_sets.append(shingles)
        signatures.append(minhash_signature(shingles, num_hashes))

    bucket_map = defaultdict(list)
    for doc_idx, sig in enumerate(signatures):
        for band_id, bucket_hash in lsh_buckets(sig, bands):
            bucket_map[(band_id, bucket_hash)].append(doc_idx)

    duplicate_pairs = set()
    for bucket_docs in bucket_map.values():
        if len(bucket_docs) < 2:
            continue
        for i in range(len(bucket_docs)):
            for j in range(i + 1, len(bucket_docs)):
                duplicate_pairs.add((bucket_docs[i], bucket_docs[j]))

    removed = set()
    for i, j in duplicate_pairs:
        if i in removed or j in removed:
            continue
        s1, s2 = shingle_sets[i], shingle_sets[j]
        if not s1 or not s2:
            continue
        jaccard = len(s1 & s2) / len(s1 | s2)
        if jaccard >= threshold:
            removed.add(j)

    return [doc for idx, doc in enumerate(documents) if idx not in removed], len(removed)
```

Tham số `num_hashes=128` và `bands=16` kiểm soát sự đánh đổi độ chính xác-độ phủ. Nhiều hash hơn cho ước lượng độ tương đồng chính xác hơn. Nhiều dải hơn tăng độ phủ (bắt được nhiều bản trùng hơn) với cái giá là nhiều dương tính giả hơn. Các giá trị này hoạt động tốt với văn bản web điển hình.

### Bước 3: Tách token và đóng gói chuỗi

Lấy văn bản đã làm sạch và khử trùng lặp, tách token, rồi đóng gói thành chuỗi độ dài cố định cho huấn luyện.

```python
def tokenize_corpus(documents, tokenizer):
    all_tokens = []
    for doc in documents:
        tokens = tokenizer.encode(doc)
        all_tokens.extend(tokens)
        all_tokens.append(tokenizer.eos_id)
    return all_tokens

def pack_sequences(token_ids, seq_length, pad_id=0):
    sequences = []
    attention_masks = []
    for i in range(0, len(token_ids), seq_length):
        seq = token_ids[i:i + seq_length]
        mask = [1] * len(seq)
        if len(seq) < seq_length:
            pad_count = seq_length - len(seq)
            seq = seq + [pad_id] * pad_count
            mask = mask + [0] * pad_count
        sequences.append(seq)
        attention_masks.append(mask)
    return sequences, attention_masks
```

### Bước 4: DataLoader cho huấn luyện

Sinh các lô chuỗi đã đóng gói theo thứ tự ngẫu nhiên. Đây là thứ vòng lặp huấn luyện tiêu thụ.

```python
import random

class PreTrainingDataLoader:
    def __init__(self, sequences, attention_masks, batch_size, shuffle=True):
        self.sequences = sequences
        self.attention_masks = attention_masks
        self.batch_size = batch_size
        self.shuffle = shuffle

    def __len__(self):
        return (len(self.sequences) + self.batch_size - 1) // self.batch_size

    def __iter__(self):
        indices = list(range(len(self.sequences)))
        if self.shuffle:
            random.shuffle(indices)
        for start in range(0, len(indices), self.batch_size):
            batch_idx = indices[start:start + self.batch_size]
            batch_seqs = [self.sequences[i] for i in batch_idx]
            batch_masks = [self.attention_masks[i] for i in batch_idx]
            yield batch_seqs, batch_masks
```

### Bước 5: Thống kê tập dữ liệu

Tính những con số quan trọng: tổng token, token duy nhất, tỷ lệ nén, phân phối độ dài tài liệu.

```python
from collections import Counter

def compute_statistics(documents, token_ids, sequences, tokenizer_vocab_size):
    total_chars = sum(len(d) for d in documents)
    total_tokens = len(token_ids)
    unique_tokens = len(set(token_ids))
    compression_ratio = total_chars / total_tokens

    doc_lengths = [len(d.split()) for d in documents]
    avg_doc_length = sum(doc_lengths) / max(len(doc_lengths), 1)
    max_doc_length = max(doc_lengths) if doc_lengths else 0
    min_doc_length = min(doc_lengths) if doc_lengths else 0

    token_counts = Counter(token_ids)
    top_tokens = token_counts.most_common(10)

    non_pad_tokens = sum(sum(1 for t in seq if t != 0) for seq in sequences)
    total_positions = sum(len(seq) for seq in sequences)
    utilization = non_pad_tokens / max(total_positions, 1)

    stats = {
        "total_documents": len(documents),
        "total_characters": total_chars,
        "total_tokens": total_tokens,
        "unique_tokens": unique_tokens,
        "vocab_utilization": unique_tokens / tokenizer_vocab_size,
        "compression_ratio": compression_ratio,
        "avg_doc_length_words": avg_doc_length,
        "max_doc_length_words": max_doc_length,
        "min_doc_length_words": min_doc_length,
        "num_sequences": len(sequences),
        "sequence_utilization": utilization,
        "top_10_tokens": top_tokens,
    }
    return stats
```

Tỷ lệ nén cho bạn biết tokenizer hiệu quả đến đâu trên kho ngữ liệu này. Văn bản tiếng Anh thường nén còn khoảng 3-4 ký tự mỗi token. Nếu bạn thấy 1,5 ký tự mỗi token, tokenizer của bạn đang tách quá mạnh tay. Nếu bạn thấy 8+, nó đã học được các phép gộp rất đặc thù theo miền.

Độ sử dụng chuỗi cho bạn biết bao nhiêu phần trong các chuỗi đã đóng gói là dữ liệu thật so với phần đệm. Dưới 90% nghĩa là việc đóng gói của bạn chưa hiệu quả -- bạn đang lãng phí tính toán cho token đệm.

## Sử dụng

### So sánh với HuggingFace Datasets

Tải cùng kho ngữ liệu qua thư viện datasets của HuggingFace và so sánh tốc độ pipeline.

```python
from datasets import load_dataset
from transformers import AutoTokenizer

ds = load_dataset("wikitext", "wikitext-2-raw-v1", split="train")
tokenizer = AutoTokenizer.from_pretrained("meta-llama/Meta-Llama-3-8B")

import time

start = time.time()
tokenized = ds.map(
    lambda x: tokenizer(x["text"], truncation=True, max_length=2048),
    batched=True,
    num_proc=4,
)
hf_time = time.time() - start
total_tokens = sum(len(t) for t in tokenized["input_ids"])
print(f"HuggingFace: {total_tokens:,} tokens in {hf_time:.2f}s ({total_tokens/hf_time:,.0f} tokens/sec)")
```

Pipeline của HuggingFace dùng tokenizer bằng Rust bên dưới và xử lý song song trên 4 lõi. Pipeline Python thuần của bạn sẽ chậm hơn 10-50 lần. Khoảng cách đó là lý do các nhóm sản xuất dùng tokenizer đã biên dịch. Thuật toán là như nhau. Ngôn ngữ cài đặt tạo nên khác biệt.

## Đóng gói

Bài này tạo ra một prompt để xác thực và gỡ lỗi chất lượng dữ liệu trong các pipeline huấn luyện LLM. Xem `outputs/prompt-data-quality-checker.md`.

## Bài tập

1. **Dễ:** Thêm nhận diện ngôn ngữ vào pipeline làm sạch bằng một heuristic đơn giản (phân tích bộ ký tự). Lọc chỉ lấy tài liệu tiếng Anh và đo xem bao nhiêu tài liệu bị loại.
2. **Trung bình:** Cài đặt khử trùng lặp chính xác bằng băm SHA-256 song song với khử gần trùng MinHash. So sánh số bản trùng bắt được bởi mỗi phương pháp trên một kho ngữ liệu crawl từ web.
3. **Khó:** Xây dựng một bộ lọc chất lượng dựa trên perplexity. Huấn luyện một mô hình ngôn ngữ bigram nhỏ trên văn bản Wikipedia, chấm điểm từng tài liệu theo perplexity, và loại 20% thấp nhất. So sánh chất lượng đầu ra của mô hình khi huấn luyện trên dữ liệu đã lọc so với chưa lọc.

## Thuật ngữ chính

| Thuật ngữ | Mọi người nói | Nó thực sự có nghĩa là |
|------|----------------|----------------------|
| Common Crawl | "Internet" | Một tổ chức phi lợi nhuận crawl web hàng tháng -- ~250TB thô, điểm khởi đầu cho hầu hết dữ liệu huấn luyện LLM |
| MinHash | "Một mẹo băm nào đó" | Kỹ thuật ước lượng độ tương đồng Jaccard giữa các tập bằng chữ ký kích thước cố định -- cho phép phát hiện gần trùng ở quy mô lớn |
| LSH | "Băm nhạy vị trí" | Phương pháp nhóm các mục tương tự vào cùng một xô -- giảm so sánh từng cặp từ $O(n^2)$ xuống gần tuyến tính |
| Đóng gói chuỗi | "Nối các tài liệu" | Đưa nhiều tài liệu vào chuỗi độ dài cố định với mặt nạ chú ý đúng -- loại bỏ lãng phí do đệm |
| Nhân rộng Chinchilla | "Huấn luyện trên nhiều dữ liệu hơn" | Với ngân sách tính toán cố định, hiệu năng tối ưu đòi hỏi nhân rộng kích thước mô hình và token huấn luyện gần bằng nhau |
| Fertility | "Token mỗi từ" | Số token trung bình mỗi từ -- 1,3 cho tiếng Anh trong GPT-4, cao hơn với các hệ chữ phi Latin |
| Trộn dữ liệu | "Chọn dữ liệu huấn luyện" | Tỷ lệ giữa mã, văn bản, toán và dữ liệu đa ngôn ngữ -- không có công thức, cần thử nghiệm |
| Bộ lọc perplexity | "Chấm điểm chất lượng" | Dùng một mô hình ngôn ngữ nhỏ để chấm điểm tài liệu -- perplexity cao nghĩa là văn bản khác với dữ liệu tham chiếu sạch |
| Khử trùng lặp | "Loại bỏ bản sao" | Loại tài liệu trùng chính xác và gần trùng -- thường loại 30-40% dữ liệu web thô |
| Mặt nạ chú ý | "Token nào cần nhìn" | Mặt nạ nhị phân ngăn cơ chế chú ý vượt ranh giới tài liệu trong chuỗi đã đóng gói |

## Đọc thêm

- [Hoffmann et al., 2022 -- Training Compute-Optimal Large Language Models (Chinchilla)](https://arxiv.org/abs/2203.15556) -- bài báo đã thay đổi cách ta nghĩ về quy mô dữ liệu
- [Penedo et al., 2023 -- The RefinedWeb Dataset for Falcon LLM](https://arxiv.org/abs/2306.01116) -- cách lọc Common Crawl xuống chất lượng cao
- [Touvron et al., 2023 -- Llama 2: Open Foundation and Fine-Tuned Chat Models](https://arxiv.org/abs/2307.09288) -- chi tiết pipeline dữ liệu của Llama 2
- [Lee et al., 2022 -- Deduplicating Training Data Makes Language Models Better](https://arxiv.org/abs/2107.06499) -- tại sao khử trùng lặp quan trọng hơn bạn nghĩ
- [Broder, 1997 -- On the Resemblance and Containment of Documents](https://ieeexplore.ieee.org/document/666900) -- bài báo MinHash gốc
- [Meta, 2024 -- Llama 3 Technical Report](https://arxiv.org/abs/2407.21783) -- 15,6T token, tỷ lệ trộn dữ liệu, pipeline lọc

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/building-a-tokenizer) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/pre-training-mini-gpt)
