---
schema: 1
id: building-a-tokenizer
legacyId: phase-10-llms-from-scratch/02-building-a-tokenizer
title: Xây dựng bộ tách token từ đầu
order: 2
numLabel: "02"
durationMin: 90
type: Xây dựng
language: Python
prereq: "Phase 10, Bài 01 (Tokenizer : BPE, WordPiece, SentencePiece)"
summary: Bài 01 cho bạn một món đồ chơi. Bài này cho bạn một thứ vũ khí.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/02-building-a-tokenizer/docs/en.md
---

## Mục tiêu học tập

- Xây dựng một bộ tách token *(chú thích: công cụ chia văn bản thành token (tokenizer))* BPE cấp sản xuất xử lý được Unicode, chuẩn hóa khoảng trắng và token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đặc biệt
- Cài đặt phương án dự phòng theo mức byte để tokenizer mã hóa được mọi đầu vào (kể cả emoji, CJK và mã nguồn) mà không có token không xác định
- Thêm các mẫu regex tiền tách token để chia văn bản tại ranh giới từ trước khi áp dụng phép gộp BPE
- Huấn luyện một tokenizer tùy chỉnh trên kho ngữ liệu và đánh giá tỷ lệ nén của nó so với tiktoken trên văn bản đa ngôn ngữ

## Vấn đề

Bộ tách token BPE của bạn từ Bài 01 hoạt động tốt với văn bản tiếng Anh. Giờ ném vào nó tiếng Nhật. Hoặc emoji. Hoặc mã Python có lẫn tab và dấu cách.

Nó vỡ.

Không phải vì BPE sai -- mà vì bản cài đặt chưa đầy đủ. Một tokenizer cấp sản xuất xử lý byte thô trong mọi bảng mã, chuẩn hóa Unicode trước khi tách, quản lý các token đặc biệt không bao giờ bị gộp, kết hợp tiền tách token với tách từ phụ, và làm tất cả việc này đủ nhanh để không trở thành nút thắt cho một pipeline huấn luyện xử lý 15 nghìn tỷ token.

Tokenizer của GPT-2 có 50.257 token. Llama 3 có 128.256. GPT-4 có khoảng 100.000. Đây không phải những con số đồ chơi. Các bảng gộp phía sau những từ vựng đó được huấn luyện trên hàng trăm gigabyte văn bản, và cỗ máy xung quanh -- chuẩn hóa, tiền tách token, chèn token đặc biệt, định dạng chat template -- chính là thứ phân biệt một tokenizer xử lý được "hello world" với một tokenizer xử lý được cả internet.

Bạn sẽ xây dựng cỗ máy đó.

## Khái niệm

### Toàn bộ pipeline

Một tokenizer trong sản xuất không phải một thuật toán. Nó là một pipeline gồm năm giai đoạn, mỗi giai đoạn giải quyết một vấn đề khác nhau.

```mermaid
graph LR
    A[Raw Text] --> B[Normalize]
    B --> C[Pre-Tokenize]
    C --> D[BPE Merge]
    D --> E[Special Tokens]
    E --> F[Token IDs]

    style A fill:#1a1a2e,stroke:#e94560,color:#fff
    style B fill:#1a1a2e,stroke:#e94560,color:#fff
    style C fill:#1a1a2e,stroke:#e94560,color:#fff
    style D fill:#1a1a2e,stroke:#e94560,color:#fff
    style E fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#e94560,color:#fff
```

Mỗi giai đoạn có nhiệm vụ cụ thể:

| Giai đoạn | Nó làm gì | Tại sao quan trọng |
|-------|-------------|----------------|
| Chuẩn hóa | Unicode NFKC, tùy chọn chữ thường, tùy chọn bỏ dấu | Chữ ghép "fi" (U+FB01) trở thành "fi" (hai ký tự). Không có bước này, cùng một từ nhận token khác nhau. |
| Tiền tách token | Chia văn bản thành các khối trước khi BPE | Ngăn BPE gộp vượt ranh giới từ. "the cat" không bao giờ được tạo ra token "e c". |
| Gộp BPE | Áp dụng quy tắc gộp đã học lên chuỗi byte | Nén cốt lõi. Biến byte thô thành token từ phụ. |
| Token đặc biệt | Chèn [BOS], [EOS], [PAD], dấu chat template | Các token này có ID cố định. Chúng không bao giờ tham gia phép gộp BPE. Mô hình cần chúng cho cấu trúc. |
| Ánh xạ ID | Chuyển chuỗi token thành ID số nguyên | Mô hình thấy số nguyên, không phải chuỗi. |

### BPE mức byte

Tokenizer của Bài 01 hoạt động trên byte UTF-8. Đó là lựa chọn đúng. Nhưng ta đã bỏ qua một điều quan trọng: điều gì xảy ra khi những byte đó không phải UTF-8 hợp lệ?

BPE mức byte giải quyết điều này bằng cách coi mọi giá trị byte có thể (0-255) là một token hợp lệ. Từ vựng gốc của bạn đúng 256 mục. Mọi tệp -- văn bản, nhị phân, bị hỏng -- đều có thể được tách token mà không sinh token không xác định.

GPT-2 thêm một thủ thuật: ánh xạ mỗi byte tới một ký tự Unicode in được để từ vựng vẫn dễ đọc với con người. Byte 0x20 (dấu cách) trở thành ký tự "G" trong ánh xạ của họ. Điều này thuần túy thẩm mỹ. Thuật toán không quan tâm.

Sức mạnh thực sự: BPE mức byte xử lý được mọi ngôn ngữ trên trái đất. Ký tự tiếng Trung mỗi ký tự chiếm 3 byte UTF-8. Tiếng Nhật có thể 3-4 byte. Tiếng Ả Rập, Devanagari, emoji -- tất cả chỉ là chuỗi byte. Thuật toán BPE tìm mẫu trong các chuỗi byte này giống hệt cách nó tìm mẫu trong byte ASCII tiếng Anh.

### Tiền tách token

Trước khi BPE chạm vào văn bản của bạn, bạn cần chia nó thành các khối. Điều này ngăn thuật toán gộp tạo ra token vượt ranh giới từ.

GPT-2 dùng một mẫu regex để chia văn bản:

```
'(?:[sdmt]|ll|ve|re)| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+
```

Mẫu này tách tại các từ rút gọn ("don't" trở thành "don" + "'t"), từ có dấu cách đầu tùy chọn, số, dấu câu và khoảng trắng. Dấu cách đầu được giữ dính vào từ -- nên "the cat" trở thành [" the", " cat"], không phải ["the", " ", "cat"].

Llama dùng SentencePiece, bỏ qua regex hoàn toàn. Nó coi dòng byte thô là một chuỗi dài và để thuật toán BPE tự tìm ra ranh giới. Cách này đơn giản hơn nhưng cho BPE nhiều tự do hơn để tạo token vượt từ.

Sự lựa chọn này quan trọng. Regex của GPT-2 ngăn tokenizer học rằng "the" ở cuối một từ và "the" ở đầu từ tiếp theo nên gộp lại. SentencePiece cho phép điều đó, đôi khi tạo ra nén hiệu quả hơn nhưng token khó diễn giải hơn.

### Token đặc biệt

Mọi tokenizer trong sản xuất đều dành riêng token ID cho các dấu cấu trúc:

| Token | Mục đích | Được dùng bởi |
|-------|---------|---------|
| `[BOS]` / `<s>` | Đầu chuỗi | Llama 3, GPT |
| `[EOS]` / `</s>` | Cuối chuỗi | Mọi mô hình |
| `[PAD]` | Đệm để căn lô | BERT, T5 |
| `[UNK]` | Token không xác định (BPE mức byte loại bỏ nó) | BERT, WordPiece |
| `<\|im_start\|>` | Đầu ranh giới tin nhắn chat | ChatGPT, Qwen |
| `<\|im_end\|>` | Cuối ranh giới tin nhắn chat | ChatGPT, Qwen |
| `<\|user\|>` | Dấu lượt người dùng | Llama 3 |
| `<\|assistant\|>` | Dấu lượt trợ lý | Llama 3 |

Token đặc biệt không bao giờ bị BPE tách. Chúng được so khớp chính xác trước khi thuật toán gộp chạy, thay bằng ID cố định, và văn bản xung quanh được tách token bình thường.

### Chat template

Đây là nơi hầu hết mọi người bị nhầm lẫn và hầu hết bản cài đặt bị hỏng.

Khi bạn gửi tin nhắn tới một mô hình chat, API nhận danh sách tin nhắn:

```
[
  {"role": "system", "content": "You are helpful."},
  {"role": "user", "content": "Hello"},
  {"role": "assistant", "content": "Hi there!"}
]
```

Mô hình không thấy JSON. Nó thấy một chuỗi token phẳng. Chat template chuyển tin nhắn thành chuỗi phẳng đó dùng token đặc biệt. Mỗi mô hình làm việc này một cách khác nhau:

```
Llama 3:
<|begin_of_text|><|start_header_id|>system<|end_header_id|>

You are helpful.<|eot_id|><|start_header_id|>user<|end_header_id|>

Hello<|eot_id|><|start_header_id|>assistant<|end_header_id|>

Hi there!<|eot_id|>

ChatGPT:
<|im_start|>system
You are helpful.<|im_end|>
<|im_start|>user
Hello<|im_end|>
<|im_start|>assistant
Hi there!<|im_end|>
```

Làm sai template và mô hình sinh ra rác. Nó được huấn luyện trên đúng một định dạng. Bất kỳ sai lệch nào -- thiếu dòng mới, đổi token, thừa dấu cách -- đẩy đầu vào ra ngoài phân phối huấn luyện.

### Tốc độ

Python quá chậm cho việc tách token trong sản xuất.

tiktoken (OpenAI) viết bằng Rust với binding Python. HuggingFace tokenizers cũng bằng Rust. SentencePiece bằng C++. Những thứ này đạt tốc độ nhanh gấp 10-100 lần so với Python thuần.

Để thấy quy mô: tách token 15 nghìn tỷ token cho tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* Llama 3 ở tốc độ 1 triệu token mỗi giây (Python nhanh) sẽ mất 174 ngày. Ở tốc độ 100 triệu token mỗi giây (Rust), nó mất 1,7 ngày.

Bạn đang xây dựng bằng Python để hiểu thuật toán. Trong sản xuất, bạn sẽ dùng bản cài đặt biên dịch sẵn và chỉ chạm vào lớp bọc Python.

![Sơ đồ minh họa](assets/weight-tying.png)

## Xây dựng

### Bước 1: Mã hóa mức byte

Nền tảng. Chuyển bất kỳ chuỗi nào thành dãy byte, ánh xạ mỗi byte tới một ký tự in được để hiển thị, và đảo ngược quá trình.

```python
def bytes_to_tokens(text):
    return list(text.encode("utf-8"))

def tokens_to_text(token_bytes):
    return bytes(token_bytes).decode("utf-8", errors="replace")
```

Thử trên văn bản đa ngôn ngữ để xem số byte:

```python
texts = [
    ("English", "hello"),
    ("Chinese", "你好"),
    ("Emoji", "🔥"),
    ("Mixed", "hello你好🔥"),
]

for label, text in texts:
    b = bytes_to_tokens(text)
    print(f"{label}: {len(text)} chars -> {len(b)} bytes -> {b}")
```

"hello" là 5 byte. "你好" là 6 byte (mỗi ký tự 3 byte). Emoji lửa là 4 byte. Tokenizer mức byte không quan tâm đó là ngôn ngữ gì. Byte là byte.

### Bước 2: Tiền tách token bằng regex

Chia văn bản thành các khối bằng mẫu regex của GPT-2. Mỗi khối được BPE tách token độc lập.

```python
import re

try:
    import regex
    GPT2_PATTERN = regex.compile(
        r"""'(?:[sdmt]|ll|ve|re)| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+"""
    )
except ImportError:
    GPT2_PATTERN = re.compile(
        r"""'(?:[sdmt]|ll|ve|re)| ?[a-zA-Z]+| ?[0-9]+| ?[^\s\w]+|\s+(?!\S)|\s+"""
    )

def pre_tokenize(text):
    return [match.group() for match in GPT2_PATTERN.finditer(text)]
```

Mô-đun `regex` hỗ trợ escape thuộc tính Unicode (`\p{L}` cho chữ cái, `\p{N}` cho chữ số). Mô-đun `re` của thư viện chuẩn không hỗ trợ, nên ta dự phòng bằng lớp ký tự ASCII. Với tokenizer đa ngôn ngữ trong sản xuất, hãy cài `regex`.

Thử xem:

```python
print(pre_tokenize("Hello, world! Don't stop."))
# [' Hello', ',', ' world', '!', " Don", "'t", ' stop', '.']
```

Dấu cách đầu vẫn dính vào từ. Từ rút gọn tách tại dấu nháy đơn. Dấu câu trở thành khối riêng. BPE sẽ không bao giờ gộp token vượt các ranh giới này.

### Bước 3: BPE trên chuỗi byte

Thuật toán cốt lõi từ Bài 01, nhưng giờ hoạt động trên các khối đã tiền tách token một cách độc lập.

```python
from collections import Counter

def get_byte_pairs(chunks):
    pairs = Counter()
    for chunk in chunks:
        byte_seq = list(chunk.encode("utf-8"))
        for i in range(len(byte_seq) - 1):
            pairs[(byte_seq[i], byte_seq[i + 1])] += 1
    return pairs

def apply_merge(byte_seq, pair, new_id):
    merged = []
    i = 0
    while i < len(byte_seq):
        if i < len(byte_seq) - 1 and byte_seq[i] == pair[0] and byte_seq[i + 1] == pair[1]:
            merged.append(new_id)
            i += 2
        else:
            merged.append(byte_seq[i])
            i += 1
    return merged
```

### Bước 4: Xử lý token đặc biệt

Token đặc biệt cần so khớp chính xác và ID cố định. Chúng bỏ qua BPE hoàn toàn.

```python
class SpecialTokenHandler:
    def __init__(self):
        self.special_tokens = {}
        self.pattern = None

    def add_token(self, token_str, token_id):
        self.special_tokens[token_str] = token_id
        escaped = [re.escape(t) for t in sorted(self.special_tokens.keys(), key=len, reverse=True)]
        self.pattern = re.compile("|".join(escaped))

    def split_with_specials(self, text):
        if not self.pattern:
            return [(text, False)]
        parts = []
        last_end = 0
        for match in self.pattern.finditer(text):
            if match.start() > last_end:
                parts.append((text[last_end:match.start()], False))
            parts.append((match.group(), True))
            last_end = match.end()
        if last_end < len(text):
            parts.append((text[last_end:], False))
        return parts
```

### Bước 5: Lớp tokenizer đầy đủ

Nối mọi thứ lại: chuẩn hóa, chia theo token đặc biệt, tiền tách token, gộp BPE, ánh xạ sang ID.

```python
import unicodedata

class ProductionTokenizer:
    def __init__(self):
        self.merges = {}
        self.vocab = {i: bytes([i]) for i in range(256)}
        self.special_handler = SpecialTokenHandler()
        self.next_id = 256

    def normalize(self, text):
        return unicodedata.normalize("NFKC", text)

    def train(self, text, num_merges):
        text = self.normalize(text)
        chunks = pre_tokenize(text)
        chunk_bytes = [list(chunk.encode("utf-8")) for chunk in chunks]

        for i in range(num_merges):
            pairs = Counter()
            for seq in chunk_bytes:
                for j in range(len(seq) - 1):
                    pairs[(seq[j], seq[j + 1])] += 1
            if not pairs:
                break
            best = max(pairs, key=pairs.get)
            new_id = self.next_id
            self.next_id += 1
            self.merges[best] = new_id
            self.vocab[new_id] = self.vocab[best[0]] + self.vocab[best[1]]
            chunk_bytes = [apply_merge(seq, best, new_id) for seq in chunk_bytes]

    def add_special_token(self, token_str):
        token_id = self.next_id
        self.next_id += 1
        self.special_handler.add_token(token_str, token_id)
        self.vocab[token_id] = token_str.encode("utf-8")
        return token_id

    def encode(self, text):
        text = self.normalize(text)
        parts = self.special_handler.split_with_specials(text)
        all_ids = []
        for part_text, is_special in parts:
            if is_special:
                all_ids.append(self.special_handler.special_tokens[part_text])
            else:
                for chunk in pre_tokenize(part_text):
                    byte_seq = list(chunk.encode("utf-8"))
                    for pair, new_id in self.merges.items():
                        byte_seq = apply_merge(byte_seq, pair, new_id)
                    all_ids.extend(byte_seq)
        return all_ids

    def decode(self, ids):
        byte_parts = []
        for token_id in ids:
            if token_id in self.vocab:
                byte_parts.append(self.vocab[token_id])
        return b"".join(byte_parts).decode("utf-8", errors="replace")

    def vocab_size(self):
        return len(self.vocab)
```

### Bước 6: Kiểm thử đa ngôn ngữ

Phép thử thực sự. Ném tiếng Anh, tiếng Trung, emoji và mã nguồn vào nó.

```python
corpus = (
    "The quick brown fox jumps over the lazy dog. "
    "The quick brown fox runs through the forest. "
    "Machine learning models process natural language. "
    "Deep learning transforms how we build software. "
    "def train(model, data): return model.fit(data) "
    "def predict(model, x): return model(x) "
)

tok = ProductionTokenizer()
tok.train(corpus, num_merges=50)

bos = tok.add_special_token("<|begin|>")
eos = tok.add_special_token("<|end|>")

test_texts = [
    "The quick brown fox.",
    "你好世界",
    "Hello 🌍 World",
    "def foo(x): return x + 1",
    f"<|begin|>Hello<|end|>",
]

for text in test_texts:
    ids = tok.encode(text)
    decoded = tok.decode(ids)
    print(f"Input:   {text}")
    print(f"Tokens:  {len(ids)} ids")
    print(f"Decoded: {decoded}")
    print()
```

Ký tự tiếng Trung sinh ra mỗi ký tự 3 byte. Emoji sinh ra 4 byte. Không có cái nào làm sập tokenizer. Không có cái nào sinh token không xác định. Đó là sức mạnh của BPE mức byte.

## Sử dụng

### So sánh các tokenizer thật

Tải các tokenizer thực tế từ Llama 3, GPT-4 và Mistral. Xem mỗi cái xử lý cùng một đoạn văn đa ngôn ngữ thế nào.

```python
import tiktoken

gpt4_enc = tiktoken.get_encoding("cl100k_base")

test_paragraph = "Machine learning is powerful. 机器学习很强大。 L'apprentissage automatique est puissant. 🤖💪"

tokens = gpt4_enc.encode(test_paragraph)
pieces = [gpt4_enc.decode([t]) for t in tokens]
print(f"GPT-4 ({len(tokens)} tokens): {pieces}")
```

```python
from transformers import AutoTokenizer

llama_tok = AutoTokenizer.from_pretrained("meta-llama/Meta-Llama-3-8B")
mistral_tok = AutoTokenizer.from_pretrained("mistralai/Mistral-7B-v0.1")

for name, tok in [("Llama 3", llama_tok), ("Mistral", mistral_tok)]:
    tokens = tok.encode(test_paragraph)
    pieces = tok.convert_ids_to_tokens(tokens)
    print(f"{name} ({len(tokens)} tokens): {pieces[:20]}...")
```

Bạn sẽ thấy số token khác nhau cho cùng một văn bản. Llama 3 với từ vựng 128K gộp các mẫu phổ biến mạnh tay hơn. GPT-4 với 100K nằm ở giữa. Mistral với 32K sinh nhiều token hơn nhưng có lớp embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* nhỏ hơn.

Sự đánh đổi luôn giống nhau: từ vựng lớn hơn nghĩa là chuỗi ngắn hơn nhưng nhiều tham số hơn.

## Đóng gói

Bài này tạo ra một prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* để xây dựng và gỡ lỗi các tokenizer trong sản xuất. Xem `outputs/prompt-tokenizer-builder.md`.

## Bài tập

1. **Dễ:** Thêm phương thức `get_token_bytes(id)` hiển thị byte thô cho bất kỳ token ID nào. Dùng nó để xem các token gộp phổ biến nhất của bạn thực sự đại diện cho gì.
2. **Trung bình:** Cài đặt bộ tiền tách token kiểu Llama, tách theo khoảng trắng và chữ số nhưng giữ dấu cách đầu. So sánh từ vựng của nó với cách tiếp cận regex GPT-2 trên cùng kho ngữ liệu.
3. **Khó:** Thêm một phương thức chat template nhận danh sách tin nhắn `{"role": ..., "content": ...}` và tạo ra đúng chuỗi token cho định dạng chat Llama 3. Kiểm thử nó đối chiếu với bản cài đặt của HuggingFace.

## Thuật ngữ chính

| Thuật ngữ | Mọi người nói | Nó thực sự có nghĩa là |
|------|----------------|----------------------|
| BPE mức byte | "Tokenizer hoạt động trên byte" | BPE với từ vựng gốc gồm 256 giá trị byte -- xử lý mọi đầu vào không có token không xác định |
| Tiền tách token | "Chia trước khi BPE" | Chia bằng regex hoặc quy tắc giúp BPE không gộp vượt ranh giới từ |
| Chuẩn hóa NFKC | "Dọn dẹp Unicode" | Phân tách chuẩn tắc rồi hợp thành tương thích -- chữ ghép "fi" thành "fi", chữ "A" toàn chiều rộng thành "A" |
| Chat template | "Cách tin nhắn trở thành token" | Định dạng chính xác để chuyển danh sách tin nhắn role/content thành chuỗi token phẳng -- tùy mô hình và phải khớp định dạng huấn luyện |
| Token đặc biệt | "Token điều khiển" | Các token ID dành riêng bỏ qua BPE -- [BOS], [EOS], [PAD], dấu chat -- so khớp chính xác trước khi gộp |
| Fertility | "Token mỗi từ" | Tỷ lệ token đầu ra trên số từ đầu vào -- 1,3 cho tiếng Anh trong GPT-4, 2-3 cho tiếng Hàn, cao hơn nghĩa là lãng phí ngữ cảnh |
| tiktoken | "Tokenizer của OpenAI" | Bản cài đặt BPE bằng Rust với binding Python -- nhanh gấp 10-100 lần Python thuần |
| Bảng gộp | "Từ vựng" | Danh sách có thứ tự các phép gộp cặp byte học được trong huấn luyện -- ĐÂY chính là kiến thức đã học của tokenizer |

## Đọc thêm

- [Mã nguồn OpenAI tiktoken](https://github.com/openai/tiktoken) -- bản cài đặt BPE bằng Rust được GPT-3.5/4 sử dụng
- [HuggingFace tokenizers](https://github.com/huggingface/tokenizers) -- thư viện tokenizer bằng Rust hỗ trợ BPE, WordPiece, Unigram
- [Bài báo Llama 3 (Meta, 2024)](https://arxiv.org/abs/2407.21783) -- chi tiết về từ vựng 128K và huấn luyện tokenizer
- [SentencePiece (Kudo & Richardson, 2018)](https://arxiv.org/abs/1808.06226) -- tách token không phụ thuộc ngôn ngữ
- [Mã nguồn tokenizer GPT-2](https://github.com/openai/gpt-2/blob/master/src/encoder.py) -- ánh xạ byte-sang-Unicode gốc

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/tokenizers) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/data-pipelines)
