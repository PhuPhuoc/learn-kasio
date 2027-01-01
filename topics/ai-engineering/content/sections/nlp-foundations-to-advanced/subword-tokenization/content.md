---
schema: 1
id: subword-tokenization
legacyId: phase-05-nlp-foundations-to-advanced/19-subword-tokenization
title: Tách từ con — BPE, WordPiece, Unigram và SentencePiece
order: 19
numLabel: "19"
durationMin: 60
type: Lý thuyết
language: Python
prereq: Phase 05, bài 01 và 04
summary: Từ con dung hòa giữa từ vựng cấp từ dễ gặp mục chưa biết và chuỗi cấp
  ký tự quá dài.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/19-subword-tokenization/docs/en.md
---

## Vấn đề

Vocab 50.000 từ vẫn có thể đổi `untokenizable` thành `[UNK]`, khiến mô hình mất nội dung của từ đó. Nếu nhiều từ hiếm cùng xuất hiện, tổn thất tích lũy. Tokenizer *(chú thích: công cụ chia văn bản thành token)* từ con giữ từ phổ biến thành một token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và tách từ hiếm như `un`, `token`, `izable`. Tokenizer cấp byte hoặc fallback byte có thể bao phủ chuỗi Unicode hợp lệ mà không cần từ điển đầy đủ.

Hãy xét cả tài liệu ở phân vị độ dài hoặc độ hiếm cao của kho, chẳng hạn văn bản có 40 từ hiếm. Việc thay đồng loạt bằng cùng một nhãn `[UNK]` làm mất khả năng phân biệt chúng. Ba họ chính được khảo sát là BPE, Unigram và WordPiece. Ba công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* trong bài là tiktoken, SentencePiece và Hugging Face Tokenizers.

## Khái niệm

```mermaid
flowchart TD
    X["Kho văn bản"]
    X --> B["BPE: bắt đầu nhỏ và gộp theo tần suất"]
    X --> U["Unigram: bắt đầu lớn rồi tỉa theo likelihood"]
    X --> W["WordPiece: chọn đơn vị giúp mục tiêu khớp dữ liệu"]
```

- **BPE:** đếm cặp kề nhau, gộp cặp phổ biến nhất và lặp đến cỡ vocab đích. Nhiều họ GPT, Llama, Gemma, Qwen và Mistral dùng một biến thể BPE tùy phiên bản.
- **BPE cấp byte:** khởi đầu bằng 256 byte. GPT-2 có 50.257 mục, gồm 256 byte, 50.000 phép gộp và một token đặc biệt.
- **Unigram:** bắt đầu nhiều mục ứng viên, gán xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* từng mục, bỏ các mục ít ảnh hưởng log-likelihood. Có thể ngẫu nhiên hóa cách tách lúc học như subword regularization. Ví dụ T5, mBART, ALBERT, XLNet và một số tokenizer Gemma.
- **WordPiece:** thường giải thích theo độ phù hợp xác suất/điểm tương đối của cặp, khác gộp theo số đếm thô. BERT, DistilBERT và ELECTRA dùng họ WordPiece.
- **SentencePiece và tiktoken:** SentencePiece học BPE/Unigram trên chuỗi Unicode và biểu diễn khoảng trắng bằng `▁`. tiktoken cung cấp encoder nhanh cho vocab đã xây. Hugging Face Tokenizers hỗ trợ cả học và chạy.

Khi học vocab mới, thử SentencePiece hoặc HF Tokenizers. Khi đếm token cho GPT, dùng đúng encoding, ví dụ `cl100k_base` hoặc `o200k_base` theo mô hình.

![Mỗi vòng áp dụng một quy tắc đã học. Với bốn phép gộp minh họa, “lowest” còn hai token low và est.](assets/bpe-merge.png)

*Mỗi vòng áp dụng một quy tắc đã học. Với bốn phép gộp minh họa, “lowest” còn hai token low và est.*

## Thực hành

### Bước 1. Tự viết BPE

```python
def train_bpe(corpus, num_merges):
    vocab = {tuple(word) + ("</w>",): count for word, count in corpus.items()}
    merges = []
    for _ in range(num_merges):
        pairs = Counter()
        for symbols, freq in vocab.items():
            for a, b in zip(symbols, symbols[1:]):
                pairs[(a, b)] += freq
        if not pairs:
            break
        best = pairs.most_common(1)[0][0]
        merges.append(best)
        vocab = apply_merge(vocab, best)
    return merges
```

Marker `</w>` giữ ranh giới cuối từ. Số lần xuất hiện từ làm trọng số cặp. Danh sách phép gộp có thứ tự và phải dùng đúng lúc mã hóa.

### Bước 2. Mã hóa theo phép gộp

```python
def encode_bpe(word, merges):
    symbols = list(word) + ["</w>"]
    for a, b in merges:
        i = 0
        while i < len(symbols) - 1:
            if symbols[i] == a and symbols[i + 1] == b:
                symbols = symbols[:i] + [a + b] + symbols[i + 2:]
            else:
                i += 1
    return symbols
```

Bản ngây thơ có chi phí khoảng $O(n|\mathrm{merges}|)$. Runtime thực tế tra hạng gộp, có thể dùng hàng đợi ưu tiên để nhanh hơn nhiều.

### Bước 3. SentencePiece

```python
import sentencepiece as spm

spm.SentencePieceTrainer.train(
    input="corpus.txt",
    model_prefix="my_tokenizer",
    vocab_size=8000,
    model_type="bpe",          # or "unigram"
    character_coverage=0.9995, # lower for CJK (e.g. 0.9995 for English, 0.995 for Japanese)
    normalization_rule_name="nmt_nfkc",
)

sp = spm.SentencePieceProcessor(model_file="my_tokenizer.model")
print(sp.encode("untokenizable", out_type=str))
# ['▁un', 'token', 'izable']
```

Không bắt buộc tiền tách từ. `character_coverage` quy định phần tần suất ký tự muốn giữ. Ký tự hiếm có thể thành `<unk>` nếu không có byte fallback.

### Bước 4. tiktoken

```python
import tiktoken
enc = tiktoken.get_encoding("o200k_base")
print(enc.encode("untokenizable"))        # [127340, 101028]
print(len(enc.encode("Hello, world!")))   # 4
```

Backend Rust dùng encoding tương thích checkpoint để đếm token, ước lượng chi phí và ngân sách ngữ cảnh.

## Các lỗi thường gặp

- **Trôi tokenizer:** vocab A khi học, vocab B lúc phục vụ làm token ID sai. Ghim bản `tokenizer.json` bằng kiểm tra checksum trong CI.
- **Khoảng trắng:** `hello` có thể khác ` hello`. Ghi `add_special_tokens` và `add_prefix_space` nếu thư viện hỗ trợ.
- **Thiếu độ phủ đa ngôn ngữ:** corpus Anh áp đảo làm một số hệ chữ sinh nhiều token hơn. Mốc 5–10 lần trong nguồn là ví dụ cấu hình cũ, cần đo trên mô hình đang dùng.
- **Emoji:** một emoji có thể bị chia thành nhiều token, nên đo cả cụm có ký tự nối.

## Áp dụng

| Tình huống | Mốc thử |
| --- | --- |
| Huấn luyện đơn ngôn ngữ | HF Tokenizers BPE |
| Đa ngôn ngữ | SentencePiece Unigram, thử coverage 0,9995 |
| Đếm theo GPT | tiktoken và encoding đúng checkpoint |
| Từ vựng code/toán/protein | Học BPE theo miền nếu có thể huấn luyện tương ứng |
| Mô hình nhỏ trên thiết bị | Thử Unigram với vocab nhỏ |

Bài đưa mốc 32k dưới 1B tham số, 50–100k với 1–10B và trên 200k khi đa ngôn ngữ rộng, để làm điểm xuất phát chứ không thay phép đo.

## Đầu ra của bài

Lưu tại `outputs/skill-bpe-vs-wordpiece.md`.

```markdown
---
name: tokenizer-picker
description: Chọn thuật toán, thư viện và cỡ vocab theo dữ liệu và cách triển khai.
version: 1.0.0
phase: 5
lesson: 19
tags: [nlp, tokenization]
---

1. Chọn BPE, Unigram hoặc WordPiece và giải thích.
2. Chọn SentencePiece, HF Tokenizers hoặc tiktoken.
3. Đề xuất cỡ vocab theo nghìn dựa trên cỡ mô hình và ngôn ngữ.
4. Ghi character_coverage, byte_fallback và token đặc biệt.
5. Đo token mỗi từ, OOV, tỉ lệ nén và tính bằng nhau sau encode–decode.
Giữ checkpoint tokenizer cố định trong CI. Với hệ chữ hiếm, kiểm tra coverage dưới 0,995; với vocab đơn ngữ dưới 16k, đo phân mảnh trước khi dùng.
```

## Bài tập

1. **Dễ.** Học BPE tối đa 500 phép gộp trên kho nhỏ ở `code/main.py`. Mã hóa ba từ giữ lại, đếm bao nhiêu từ thành đúng một token. Nếu hết cặp trước 500, ghi số phép gộp thực tế.
2. **Vừa.** So `cl100k_base`, `o200k_base` và SentencePiece BPE tự học vocab 32k trên 100 câu Wikipedia tiếng Anh. Báo tỉ lệ nén mỗi bản.
3. **Khó.** Học BPE, Unigram và WordPiece trên cùng kho, chạy bộ phân loại cảm xúc nhỏ. Đo chênh có quá một điểm F1 không.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| BPE | Gộp cặp liền nhau phổ biến |
| Byte-level BPE | BPE có bảng cơ sở đủ 256 byte |
| Unigram | Tỉa vocab dựa trên likelihood |
| SentencePiece | Học BPE/Unigram trên văn bản thô |
| tiktoken | Encoder nhanh với mã hóa đã tạo |
| Merge list | Thứ tự phép gộp để áp lại khi mã hóa |
| Character coverage | Tỉ lệ tần suất ký tự được giữ |

## Đọc thêm

- [Sennrich, Haddow, Birch (2015). Neural Machine Translation of Rare Words with Subword Units](https://arxiv.org/abs/1508.07909) · BPE cho từ hiếm trong dịch máy.  
- [Kudo (2018). Subword Regularization with Unigram Language Model](https://arxiv.org/abs/1804.10959) · Điều chuẩn từ con với Unigram.  
- [Kudo, Richardson (2018). SentencePiece: A simple and language independent subword tokenizer](https://arxiv.org/abs/1808.06226) · Thiết kế SentencePiece.  
- [Hugging Face — Summary of the tokenizers](https://huggingface.co/docs/transformers/tokenizer_summary) · Tổng quan các kiểu tokenizer.  
- [OpenAI tiktoken repo](https://github.com/openai/tiktoken) · Bảng encoding và ví dụ tiktoken.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/multilingual-nlp) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/structured-outputs-constrained-decoding)
