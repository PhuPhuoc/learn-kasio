---
schema: 1
id: tokenizers
legacyId: phase-10-llms-from-scratch/01-tokenizers
title: "Tokenizer: BPE, WordPiece, SentencePiece"
order: 1
numLabel: "01"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 05 (Nền tảng NLP)
summary: LLM của bạn không đọc tiếng Anh. Nó đọc các số nguyên. Bộ tách token
  (tokenizer) quyết định những số nguyên đó có mang ý nghĩa hay lãng phí chúng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/01-tokenizers/docs/en.md
---

## Mục tiêu học tập

- Tự cài đặt các thuật toán tách token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* BPE, WordPiece và Unigram từ đầu và so sánh chiến lược gộp của chúng
- Giải thích cách kích thước từ vựng ảnh hưởng đến hiệu quả của mô hình: quá nhỏ tạo ra chuỗi dài, quá lớn lãng phí tham số embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*
- Phân tích các hiện tượng kỳ dị khi tách token trên nhiều ngôn ngữ và mã nguồn, xác định nơi các tokenizer *(chú thích: công cụ chia văn bản thành token)* cụ thể bị hỏng
- Dùng thư viện tiktoken và sentencepiece để tách token văn bản và xem các token ID thu được

## Vấn đề

LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* của bạn không đọc tiếng Anh. Nó không đọc bất kỳ ngôn ngữ nào. Nó đọc các con số.

Khoảng cách giữa "Hello, world!" và [15496, 11, 995, 0] chính là bộ tách token *(chú thích: công cụ chia văn bản thành token (tokenizer))*. Mọi từ, mọi dấu cách, mọi dấu câu đều phải được chuyển thành số nguyên trước khi mô hình có thể xử lý. Quá trình chuyển đổi này không hề trung lập. Nó đóng cứng các giả định vào mô hình mà sau này không thể gỡ bỏ.

Làm sai và mô hình của bạn lãng phí năng lực để mã hóa các từ phổ biến bằng nhiều token. "unfortunately" trở thành bốn token thay vì một. Cửa sổ ngữ cảnh *(chú thích: giới hạn token mô hình nhìn thấy mỗi lượt)* 128K của bạn vừa thu nhỏ 75% cho văn bản nhiều từ đa âm tiết. Làm đúng và cùng cửa sổ ngữ cảnh đó chứa được lượng ý nghĩa gấp đôi. Ranh giới giữa "mô hình này xử lý mã tốt" và "mô hình này nghẹn với Python" thường nằm ở cách bộ tách token được huấn luyện.

Mỗi lời gọi API bạn thực hiện tới GPT-4 hay Claude đều được tính phí theo token. Mỗi token mô hình sinh ra đều tốn tính toán. Càng ít token cần để biểu diễn một đầu ra, suy luận đầu cuối càng nhanh. Tách token không phải là tiền xử lý. Nó là kiến trúc.

## Khái niệm

### Ba cách tiếp cận thất bại (và một cách thành công)

Có ba cách rõ ràng để chuyển văn bản thành số. Hai trong số đó không dùng được ở quy mô lớn.

**Tách token theo từ** tách theo dấu cách và dấu câu. "The cat sat" trở thành ["The", "cat", "sat"]. Đơn giản. Nhưng còn "tokenization" thì sao? Hay "GPT-4o"? Hay từ ghép tiếng Đức như "Geschwindigkeitsbegrenzung"? Tách theo từ cần một từ vựng khổng lồ để bao phủ mọi từ trong mọi ngôn ngữ. Bỏ sót một từ và bạn nhận token `[UNK]` đáng sợ -- cách mô hình nói "Tôi hoàn toàn không biết đây là gì." Chỉ riêng tiếng Anh đã có hơn một triệu dạng từ. Thêm mã nguồn, URL, ký hiệu khoa học và 100 ngôn ngữ khác nữa, bạn cần một từ vựng vô hạn.

**Tách token theo ký tự** đi theo hướng ngược lại. "hello" trở thành ["h", "e", "l", "l", "o"]. Từ vựng rất nhỏ (vài trăm ký tự). Không bao giờ có token không xác định. Nhưng chuỗi trở nên cực kỳ dài. Một câu lẽ ra là 10 token theo từ trở thành 50 token theo ký tự. Mô hình phải học rằng "t", "h", "e" đi cùng nhau nghĩa là "the" -- đốt năng lực cơ chế chú ý (attention) vào thứ mà con người học từ năm ba tuổi.

**Tách token theo từ phụ (subword)** tìm được điểm ngọt. Từ phổ biến giữ nguyên: "the" là một token. Từ hiếm phân rã thành những mảnh có nghĩa: "unhappiness" trở thành ["un", "happi", "ness"]. Từ vựng vẫn trong tầm quản lý (30K đến 128K token). Chuỗi vẫn ngắn. Token không xác định hầu như biến mất vì bất kỳ từ nào cũng có thể ghép từ các mảnh từ phụ.

Mọi LLM hiện đại đều dùng tách token theo từ phụ. GPT-2, GPT-4, BERT, Llama 3, Claude -- tất cả đều vậy. Câu hỏi là dùng thuật toán nào.

```mermaid
graph TD
    A["Text: 'unhappiness'"] --> B{"Tokenization Strategy"}
    B -->|Word-level| C["['unhappiness']\n1 token if in vocab\n[UNK] if not"]
    B -->|Character-level| D["['u','n','h','a','p','p','i','n','e','s','s']\n11 tokens"]
    B -->|Subword BPE| E["['un','happi','ness']\n3 tokens"]

    style C fill:#ff6b6b,color:#fff
    style D fill:#ffa500,color:#fff
    style E fill:#51cf66,color:#fff
```

### BPE: Mã hóa theo cặp byte (Byte Pair Encoding)

BPE là thuật toán nén tham lam được tái sử dụng cho việc tách token. Ý tưởng đủ đơn giản để viết gọn trên một tấm thẻ.

Bắt đầu với từng ký tự riêng lẻ. Đếm mọi cặp kề nhau trong kho ngữ liệu huấn luyện. Gộp cặp xuất hiện thường xuyên nhất thành một token mới. Lặp lại cho đến khi đạt kích thước từ vựng mục tiêu.

![Sơ đồ minh họa](assets/tokenizer-bpe.png)

Đây là BPE đang chạy trên một kho ngữ liệu nhỏ với các từ "lower", "lowest" và "newest":

```
Corpus (with word frequencies):
  "lower"  x5
  "lowest" x2
  "newest" x6

Step 0 -- Start with characters:
  l o w e r       (x5)
  l o w e s t     (x2)
  n e w e s t     (x6)

Step 1 -- Count adjacent pairs:
  (e,s): 8    (s,t): 8    (l,o): 7    (o,w): 7
  (w,e): 13   (e,r): 5    (n,e): 6    ...

Step 2 -- Merge most frequent pair (w,e) -> "we":
  l o we r        (x5)
  l o we s t      (x2)
  n e we s t      (x6)

Step 3 -- Recount and merge (e,s) -> "es":
  l o we r        (x5)
  l o we s t      (x2)    <- 'es' only forms from 'e'+'s', not 'we'+'s'
  n e we s t      (x6)    <- wait, the 'e' before 'we' and 's' after 'we'

Actually tracking this precisely:
  After "we" merge, remaining pairs:
  (l,o): 7   (o,we): 7   (we,r): 5   (we,s): 8
  (s,t): 8   (n,e): 6    (e,we): 6

Step 3 -- Merge (we,s) -> "wes" or (s,t) -> "st" (tied at 8, pick first):
  Merge (we,s) -> "wes":
  l o we r        (x5)
  l o wes t       (x2)
  n e wes t       (x6)

Step 4 -- Merge (wes,t) -> "west":
  l o we r        (x5)
  l o west        (x2)
  n e west        (x6)

...continue until target vocab size reached.
```

Bảng gộp chính là bộ tách token. Để mã hóa văn bản mới, áp dụng các phép gộp theo đúng thứ tự chúng đã được học. Kho ngữ liệu huấn luyện quyết định những phép gộp nào tồn tại, và lựa chọn đó định hình vĩnh viễn những gì mô hình nhìn thấy.

```mermaid
graph LR
    subgraph Training["BPE Training Loop"]
        direction TB
        T1["Start: character vocabulary"] --> T2["Count all adjacent pairs"]
        T2 --> T3["Merge most frequent pair"]
        T3 --> T4["Add merged token to vocab"]
        T4 --> T5{"Reached target\nvocab size?"}
        T5 -->|No| T2
        T5 -->|Yes| T6["Done: save merge table"]
    end
```

### BPE theo mức byte (GPT-2, GPT-3, GPT-4)

BPE tiêu chuẩn hoạt động trên các ký tự Unicode. BPE theo mức byte hoạt động trên byte thô (0-255). Điều này cho bạn từ vựng gốc đúng 256 ký tự, xử lý được mọi ngôn ngữ hay bảng mã, và không bao giờ sinh token không xác định.

GPT-2 giới thiệu cách tiếp cận này. Từ vựng gốc bao phủ mọi byte có thể. Các phép gộp BPE xây trên nền đó. Thư viện tiktoken của OpenAI cài đặt BPE theo mức byte với các kích thước từ vựng sau:

- GPT-2: 50.257 token
- GPT-3.5/GPT-4: ~100.256 token (mã hóa cl100k_base)
- GPT-4o: 200.019 token (mã hóa o200k_base)

### WordPiece (BERT)

WordPiece trông giống BPE nhưng chọn phép gộp khác. Thay vì tần suất thô, nó cực đại hóa độ hợp lý của dữ liệu huấn luyện:

```
BPE merge criterion:      count(A, B)
WordPiece merge criterion: count(AB) / (count(A) * count(B))
```

BPE hỏi: "Cặp nào xuất hiện thường xuyên nhất?" WordPiece hỏi: "Cặp nào xuất hiện cùng nhau thường xuyên hơn mức bạn kỳ vọng do ngẫu nhiên?" Khác biệt tinh tế này tạo ra các từ vựng khác nhau. WordPiece ưu tiên những phép gộp mà sự đồng xuất hiện gây bất ngờ, không chỉ đơn thuần là thường xuyên.

WordPiece cũng dùng tiền tố "##" cho các từ phụ nối tiếp:

```
"unhappiness" -> ["un", "##happi", "##ness"]
"embedding"   -> ["em", "##bed", "##ding"]
```

Tiền tố "##" cho bạn biết mảnh này nối tiếp token trước đó. BERT dùng WordPiece với từ vựng 30.522 token. Mọi biến thể BERT -- DistilBERT, tokenizer của RoBERTa thực ra là BPE, còn bản thân BERT là WordPiece.

### SentencePiece (Llama, T5)

SentencePiece coi đầu vào là một dòng ký tự Unicode thô, kể cả khoảng trắng. Không có bước tiền tách token. Không có quy tắc riêng cho ngôn ngữ về ranh giới từ. Điều này khiến nó thực sự không phụ thuộc ngôn ngữ -- nó hoạt động với tiếng Trung, tiếng Nhật, tiếng Thái và các ngôn ngữ khác nơi dấu cách không tách từ.

SentencePiece hỗ trợ hai thuật toán:
- **Chế độ BPE**: logic gộp giống BPE tiêu chuẩn, áp dụng trên chuỗi ký tự thô
- **Chế độ Unigram**: bắt đầu với từ vựng lớn rồi lặp đi lặp lại loại bỏ những token ít ảnh hưởng nhất đến độ hợp lý tổng thể. Ngược lại với BPE -- cắt tỉa thay vì gộp.

Llama 2 dùng BPE của SentencePiece với từ vựng 32.000 token. T5 dùng Unigram của SentencePiece với 32.000 token. Lưu ý: Llama 3 chuyển sang tokenizer BPE theo mức byte dựa trên tiktoken với 128.256 token.

### Đánh đổi kích thước từ vựng

Đây là một quyết định kỹ thuật thực sự với hệ quả đo đếm được.

```mermaid
graph LR
    subgraph Small["Small Vocab (32K)\ne.g., BERT, T5"]
        S1["More tokens per text"]
        S2["Longer sequences"]
        S3["Smaller embedding matrix"]
        S4["Better rare-word handling"]
    end
    subgraph Large["Large Vocab (128K+)\ne.g., Llama 3, GPT-4o"]
        L1["Fewer tokens per text"]
        L2["Shorter sequences"]
        L3["Larger embedding matrix"]
        L4["Faster inference"]
    end
```

Con số cụ thể. Với từ vựng 128K và embedding 4.096 chiều, riêng ma trận *(chú thích: bảng số xếp theo hàng và cột)* embedding là 128.000 x 4.096 = 524 triệu tham số. Với từ vựng 32K, nó là 131 triệu tham số. Đó là chênh lệch 400M tham số chỉ từ lựa chọn tokenizer.

Nhưng từ vựng lớn nén văn bản mạnh hơn. Cùng một đoạn tiếng Anh tốn 100 token với từ vựng 32K có thể chỉ tốn 70 token với từ vựng 128K. Nghĩa là ít hơn 30% lượt truyền xuôi trong lúc sinh văn bản. Với mô hình phục vụ hàng triệu yêu cầu, đó là mức giảm trực tiếp chi phí tính toán.

Xu hướng rất rõ: kích thước từ vựng đang tăng. GPT-2 dùng 50.257. GPT-4 dùng ~100K. Llama 3 dùng 128K. GPT-4o dùng 200K.

| Mô hình | Kích thước từ vựng | Loại tokenizer | Token trung bình mỗi từ tiếng Anh |
|-------|-----------|----------------|---------------------------|
| BERT | 30.522 | WordPiece | ~1,4 |
| GPT-2 | 50.257 | BPE mức byte | ~1,3 |
| Llama 2 | 32.000 | SentencePiece BPE | ~1,4 |
| GPT-4 | ~100.256 | BPE mức byte | ~1,2 |
| Llama 3 | 128.256 | BPE mức byte (tiktoken) | ~1,1 |
| GPT-4o | 200.019 | BPE mức byte | ~1,0 |

### Thuế đa ngôn ngữ

Các tokenizer huấn luyện chủ yếu trên tiếng Anh rất khắc nghiệt với ngôn ngữ khác. Văn bản tiếng Hàn trong tokenizer của GPT-2 trung bình 2-3 token mỗi từ. Tiếng Trung có thể tệ hơn. Nghĩa là người dùng tiếng Hàn thực chất có cửa sổ ngữ cảnh chỉ bằng một nửa người dùng tiếng Anh -- trả cùng một giá cho ít mật độ thông tin hơn.

Đây là lý do Llama 3 nhân tư từ vựng từ 32K lên 128K. Nhiều token dành cho các hệ chữ phi Latin hơn nghĩa là nén công bằng hơn giữa các ngôn ngữ.

![Sơ đồ minh họa](assets/tokenizer-tradeoff.png)

## Xây dựng

### Bước 1: Tokenizer theo mức ký tự

Bắt đầu từ nền tảng. Tokenizer theo mức ký tự ánh xạ mỗi ký tự tới điểm mã Unicode của nó. Không cần huấn luyện. Không có token không xác định. Chỉ là ánh xạ trực tiếp.

```python
class CharTokenizer:
    def encode(self, text):
        return [ord(c) for c in text]

    def decode(self, tokens):
        return "".join(chr(t) for t in tokens)
```

"hello" trở thành [104, 101, 108, 108, 111]. Mỗi ký tự là một token riêng. Đây là đường cơ sở mà ta sẽ cải thiện.

### Bước 2: Tokenizer BPE từ đầu

Cài đặt thực sự. Ta huấn luyện trên byte thô (như GPT-2), đếm các cặp, gộp cặp thường xuyên nhất, và ghi lại từng phép gộp theo thứ tự. Bảng gộp chính là bộ tách token.

```python
from collections import Counter

class BPETokenizer:
    def __init__(self):
        self.merges = {}
        self.vocab = {}

    def _get_pairs(self, tokens):
        pairs = Counter()
        for i in range(len(tokens) - 1):
            pairs[(tokens[i], tokens[i + 1])] += 1
        return pairs

    def _merge_pair(self, tokens, pair, new_token):
        merged = []
        i = 0
        while i < len(tokens):
            if i < len(tokens) - 1 and tokens[i] == pair[0] and tokens[i + 1] == pair[1]:
                merged.append(new_token)
                i += 2
            else:
                merged.append(tokens[i])
                i += 1
        return merged

    def train(self, text, num_merges):
        tokens = list(text.encode("utf-8"))
        self.vocab = {i: bytes([i]) for i in range(256)}

        for i in range(num_merges):
            pairs = self._get_pairs(tokens)
            if not pairs:
                break
            best_pair = max(pairs, key=pairs.get)
            new_token = 256 + i
            tokens = self._merge_pair(tokens, best_pair, new_token)
            self.merges[best_pair] = new_token
            self.vocab[new_token] = self.vocab[best_pair[0]] + self.vocab[best_pair[1]]

        return self

    def encode(self, text):
        tokens = list(text.encode("utf-8"))
        for pair, new_token in self.merges.items():
            tokens = self._merge_pair(tokens, pair, new_token)
        return tokens

    def decode(self, tokens):
        byte_sequence = b"".join(self.vocab[t] for t in tokens)
        return byte_sequence.decode("utf-8", errors="replace")
```

Vòng lặp huấn luyện là cốt lõi của BPE: đếm cặp, gộp cặp thắng cuộc, lặp lại. Mỗi phép gộp giảm tổng số token. Sau `num_merges` vòng, từ vựng tăng từ 256 (byte gốc) lên 256 + num_merges.

Mã hóa áp dụng các phép gộp theo đúng thứ tự chúng đã được học. Điều này quan trọng. Nếu phép gộp 1 tạo ra "th" và phép gộp 5 tạo ra "the", mã hóa phải áp dụng phép gộp 1 trước để "the" có thể hình thành từ "th" + "e" ở phép gộp 5.

Giải mã là phép đảo: tra từng token ID trong từ vựng, nối các byte lại, giải mã sang UTF-8.

### Bước 3: Vòng khứ hồi mã hóa và giải mã

```python
corpus = (
    "The cat sat on the mat. The cat ate the rat. "
    "The dog sat on the log. The dog ate the frog. "
    "Natural language processing is the study of how computers "
    "understand and generate human language. "
    "Tokenization is the first step in any NLP pipeline."
)

tokenizer = BPETokenizer()
tokenizer.train(corpus, num_merges=40)

test_sentences = [
    "The cat sat on the mat.",
    "Natural language processing",
    "tokenization pipeline",
    "unhappiness",
]

for sentence in test_sentences:
    encoded = tokenizer.encode(sentence)
    decoded = tokenizer.decode(encoded)
    raw_bytes = len(sentence.encode("utf-8"))
    ratio = len(encoded) / raw_bytes
    print(f"'{sentence}'")
    print(f"  Tokens: {len(encoded)} (from {raw_bytes} bytes) -- ratio: {ratio:.2f}")
    print(f"  Roundtrip: {'PASS' if decoded == sentence else 'FAIL'}")
```

Tỷ lệ nén cho bạn biết bộ tách token hiệu quả đến đâu. Tỷ lệ 0,50 nghĩa là tokenizer nén văn bản xuống còn một nửa số token so với byte thô. Càng thấp càng tốt. Trên kho ngữ liệu huấn luyện, tỷ lệ sẽ tốt. Trên văn bản ngoài phân phối như "unhappiness" (không xuất hiện trong kho ngữ liệu), tỷ lệ sẽ tệ hơn -- tokenizer quay về mã hóa theo mức ký tự cho các mẫu chưa gặp.

### Bước 4: So sánh với tiktoken

```python
import tiktoken

enc = tiktoken.get_encoding("cl100k_base")

texts = [
    "The cat sat on the mat.",
    "unhappiness",
    "Hello, world!",
    "def fibonacci(n): return n if n < 2 else fibonacci(n-1) + fibonacci(n-2)",
    "Geschwindigkeitsbegrenzung",
]

for text in texts:
    our_tokens = tokenizer.encode(text)
    tiktoken_tokens = enc.encode(text)
    tiktoken_pieces = [enc.decode([t]) for t in tiktoken_tokens]
    print(f"'{text}'")
    print(f"  Our BPE:   {len(our_tokens)} tokens")
    print(f"  tiktoken:  {len(tiktoken_tokens)} tokens -> {tiktoken_pieces}")
```

tiktoken dùng chính xác cùng thuật toán nhưng được huấn luyện trên hàng trăm gigabyte văn bản với 100.000 phép gộp. Thuật toán giống hệt nhau. Khác biệt nằm ở dữ liệu huấn luyện và số phép gộp. Tokenizer của bạn huấn luyện trên một đoạn văn với 40 phép gộp không thể đọ lại 100K phép gộp của tiktoken trên kho ngữ liệu khổng lồ. Nhưng cơ chế là như nhau.

### Bước 5: Phân tích từ vựng

```python
def analyze_vocabulary(tokenizer, test_texts):
    total_tokens = 0
    total_chars = 0
    token_usage = Counter()

    for text in test_texts:
        encoded = tokenizer.encode(text)
        total_tokens += len(encoded)
        total_chars += len(text)
        for t in encoded:
            token_usage[t] += 1

    print(f"Vocabulary size: {len(tokenizer.vocab)}")
    print(f"Total tokens across all texts: {total_tokens}")
    print(f"Total characters: {total_chars}")
    print(f"Avg tokens per character: {total_tokens / total_chars:.2f}")

    print(f"\nMost used tokens:")
    for token_id, count in token_usage.most_common(10):
        token_bytes = tokenizer.vocab[token_id]
        display = token_bytes.decode("utf-8", errors="replace")
        print(f"  Token {token_id:4d}: '{display}' (used {count} times)")

    unused = [t for t in tokenizer.vocab if t not in token_usage]
    print(f"\nUnused tokens: {len(unused)} out of {len(tokenizer.vocab)}")
```

Điều này phơi bày phân phối Zipf trong từ vựng của bạn. Một vài token chiếm ưu thế tuyệt đối (dấu cách, "the", "e"). Phần lớn token hiếm khi được dùng. Các tokenizer trong sản xuất tối ưu cho phân phối này -- mẫu phổ biến nhận token ID ngắn, mẫu hiếm nhận biểu diễn dài hơn.

## Sử dụng

BPE tự viết của bạn đã chạy. Giờ hãy xem các công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* trong sản xuất trông thế nào.

### tiktoken (OpenAI)

```python
import tiktoken

enc = tiktoken.get_encoding("cl100k_base")

text = "Tokenizers convert text to integers"
tokens = enc.encode(text)
print(f"Tokens: {tokens}")
print(f"Pieces: {[enc.decode([t]) for t in tokens]}")
print(f"Roundtrip: {enc.decode(tokens)}")
```

tiktoken được viết bằng Rust với binding Python. Nó mã hóa hàng triệu token mỗi giây. Cùng thuật toán BPE, nhưng là bản cài đặt cấp công nghiệp.

### Hugging Face tokenizers

```python
from tokenizers import Tokenizer
from tokenizers.models import BPE
from tokenizers.trainers import BpeTrainer
from tokenizers.pre_tokenizers import ByteLevel

tokenizer = Tokenizer(BPE())
tokenizer.pre_tokenizer = ByteLevel()

trainer = BpeTrainer(vocab_size=1000, special_tokens=["<pad>", "<eos>", "<unk>"])
tokenizer.train(["corpus.txt"], trainer)

output = tokenizer.encode("The cat sat on the mat.")
print(f"Tokens: {output.tokens}")
print(f"IDs: {output.ids}")
```

Thư viện tokenizers của Hugging Face cũng viết bằng Rust bên dưới. Nó huấn luyện BPE trên kho ngữ liệu cỡ gigabyte trong vài giây. Đây là thứ bạn dùng khi huấn luyện mô hình của riêng mình.

### Tải tokenizer của Llama

```python
from transformers import AutoTokenizer

tokenizer = AutoTokenizer.from_pretrained("meta-llama/Llama-3.1-8B")

text = "Tokenizers are the unsung heroes of LLMs"
tokens = tokenizer.encode(text)
print(f"Token IDs: {tokens}")
print(f"Tokens: {tokenizer.convert_ids_to_tokens(tokens)}")
print(f"Vocab size: {tokenizer.vocab_size}")

multilingual = ["Hello world", "Hola mundo", "Bonjour le monde"]
for text in multilingual:
    ids = tokenizer.encode(text)
    print(f"'{text}' -> {len(ids)} tokens")
```

Từ vựng 128K của Llama 3 nén văn bản phi tiếng Anh tốt hơn đáng kể so với từ vựng 50K của GPT-2. Bạn có thể tự kiểm chứng -- mã hóa cùng một câu bằng nhiều ngôn ngữ và đếm token.

## Đóng gói

Bài này tạo ra `outputs/prompt-tokenizer-analyzer.md` -- một prompt tái sử dụng phân tích hiệu quả tách token cho bất kỳ tổ hợp văn bản và mô hình nào. Đưa nó một đoạn văn mẫu và nó cho bạn biết tokenizer của mô hình nào xử lý đoạn đó tốt nhất.

## Bài tập

1. Sửa tokenizer BPE để in từ vựng ở từng bước gộp. Theo dõi cách "t" + "h" trở thành "th", rồi "th" + "e" trở thành "the". Hãy theo dõi cách các từ tiếng Anh phổ biến được lắp ghép dần từng mảnh.

2. Thêm các token đặc biệt (`<pad>`, `<eos>`, `<unk>`) vào tokenizer BPE. Gán cho chúng ID 0, 1, 2 và dịch chuyển tất cả token khác tương ứng. Cài đặt một bước tiền tách token tách theo khoảng trắng trước khi chạy BPE.

3. Cài đặt tiêu chí gộp của WordPiece (tỷ lệ độ hợp lý thay vì tần suất). Huấn luyện cả BPE và WordPiece trên cùng kho ngữ liệu với cùng số phép gộp. So sánh các từ vựng thu được -- cái nào tạo ra từ phụ có ý nghĩa ngôn ngữ học hơn?

4. Xây dựng một bộ đánh giá chuẩn (benchmark) hiệu quả tokenizer đa ngôn ngữ. Lấy 10 câu bằng tiếng Anh, tiếng Tây Ban Nha, tiếng Trung, tiếng Hàn và tiếng Ả Rập. Tách token từng câu bằng tiktoken (cl100k_base) và đo số token trung bình trên mỗi ký tự. Định lượng "thuế đa ngôn ngữ" cho mỗi ngôn ngữ.

5. Huấn luyện tokenizer BPE của bạn trên kho ngữ liệu lớn hơn (tải một bài viết Wikipedia). Tinh chỉnh số phép gộp để đạt tỷ lệ nén nằm trong 10% so với tiktoken trên cùng văn bản đó. Điều này buộc bạn hiểu mối quan hệ giữa kích thước kho ngữ liệu, số phép gộp và chất lượng nén.

## Thuật ngữ chính

| Thuật ngữ | Mọi người nói | Nó thực sự có nghĩa là |
|------|----------------|----------------------|
| Token | "Một từ" | Một đơn vị trong từ vựng của mô hình -- có thể là ký tự, từ phụ, từ, hoặc cụm nhiều từ |
| BPE | "Một thứ nén nào đó" | Byte Pair Encoding -- lặp đi lặp lại gộp cặp token kề nhau thường xuyên nhất cho đến khi đạt kích thước từ vựng mục tiêu |
| WordPiece | "Tokenizer của BERT" | Giống BPE nhưng phép gộp cực đại hóa tỷ lệ độ hợp lý count(AB)/(count(A)*count(B)) thay vì tần suất thô |
| SentencePiece | "Một thư viện tokenizer" | Tokenizer không phụ thuộc ngôn ngữ, hoạt động trên Unicode thô không có tiền tách token, hỗ trợ thuật toán BPE và Unigram |
| Kích thước từ vựng | "Nó biết bao nhiêu từ" | Tổng số token duy nhất: GPT-2 có 50.257, BERT có 30.522, Llama 3 có 128.256 |
| Fertility | "Không phải thuật ngữ tokenizer" | Số token trung bình trên mỗi từ -- đo hiệu quả tokenizer giữa các ngôn ngữ (1,0 là hoàn hảo, 3,0 nghĩa là mô hình phải làm việc vất vả gấp ba) |
| BPE mức byte | "Tokenizer của GPT" | BPE hoạt động trên byte thô (0-255) thay vì ký tự Unicode, đảm bảo không có token không xác định cho mọi đầu vào |
| Bảng gộp | "Tệp tokenizer" | Danh sách có thứ tự các phép gộp cặp học được trong huấn luyện -- ĐÂY chính là tokenizer, và thứ tự rất quan trọng |
| Tiền tách token | "Tách theo khoảng trắng" | Các quy tắc áp dụng trước khi tách token từ phụ: tách khoảng trắng, tách chữ số, xử lý dấu câu |
| Tỷ lệ nén | "Tokenizer hiệu quả đến đâu" | Số token sinh ra chia cho số byte đầu vào -- càng thấp càng nén tốt và suy luận nhanh hơn |

## Đọc thêm

- [Sennrich et al., 2016 -- "Neural Machine Translation of Rare Words with Subword Units"](https://arxiv.org/abs/1508.07909) -- bài báo giới thiệu BPE cho NLP, biến một thuật toán nén năm 1994 thành nền tảng của tách token hiện đại
- [Kudo & Richardson, 2018 -- "SentencePiece: A simple and language independent subword tokenizer"](https://arxiv.org/abs/1808.06226) -- tách token không phụ thuộc ngôn ngữ đã khiến các mô hình đa ngôn ngữ trở nên khả thi
- [Kho mã nguồn OpenAI tiktoken](https://github.com/openai/tiktoken) -- bản cài đặt BPE trong sản xuất bằng Rust với binding Python, được GPT-3.5/4/4o sử dụng
- [Tài liệu Hugging Face Tokenizers](https://huggingface.co/docs/tokenizers) -- huấn luyện tokenizer cấp sản xuất với hiệu năng Rust

---

[Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/building-a-tokenizer)
