---
schema: 1
id: ocr-document-understanding
legacyId: phase-04-computer-vision/19-ocr-document-understanding
title: OCR và hiểu tài liệu
order: 19
numLabel: "19"
durationMin: 45
type: Lý thuyết và sử dụng
language: Python
prereq: Phase 04, bài 06 và Phase 07, bài 02
summary: OCR thường phát hiện vùng chữ, nhận dạng ký tự rồi khôi phục bố cục. Hệ
  đầu cuối có thể gộp các khâu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/19-ocr-document-understanding/docs/en.md
---

## Mục tiêu học tập

- Theo dõi OCR cổ điển từ phát hiện đến nhận dạng và bố cục, so với Donut hoặc Qwen-VL-OCR.
- Dùng CTC cho huấn luyện nhận dạng chuỗi không cần căn ký tự.
- Dùng PaddleOCR hoặc EasyOCR mà không huấn luyện.
- Chọn công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* phù hợp cho OCR, phân tích bố cục hay trích trường dữ liệu.

## Vấn đề

Hóa đơn, giấy tờ, sách quét, biểu mẫu, bảng trắng và ảnh chụp màn hình đều chứa chữ. OCR chuyển pixel thành văn bản. Phân tích bố cục gom các đoạn, bảng, tiêu đề và hình. Hiểu tài liệu trả trường có nghĩa, chẳng hạn `invoice_total = 42.50`. Bài toán lấy tổng tiền đòi hỏi thêm ngữ cảnh và quan hệ bố cục ngoài những gì bộ nhận dạng ký tự trả.

## Khái niệm

### Pipeline cổ điển

```mermaid
flowchart TD
    I["Ảnh tài liệu"] --> D["Phát hiện tứ giác chứa dòng hoặc từ"]
    D --> R["Cắt vùng chữ và chuẩn hóa chiều cao"]
    R --> S["CNN, BiLSTM và CTC nhận dạng"]
    S --> O["Sắp lại thứ tự đọc"]
    O --> T["Văn bản và trường dữ liệu"]
```

Thứ tự đọc phụ thuộc ngôn ngữ và bố cục, ví dụ chữ Latin thường trên xuống, trái sang phải, còn tiếng Ả Rập và bố cục tiếng Nhật cần quy tắc khác.

### CTC

Mô hình OCR xuất chuỗi phân phối trên từ vựng và ký hiệu blank. CTC (Graves và cộng sự, 2006) cộng xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* của mọi căn chỉnh có thể rút về chuỗi đích. Gộp ký tự lặp liền nhau trước rồi xóa blank, nên không cần nhãn từng vị trí ngang.

Ví dụ `h h h _ _ e e l l _ l l o _ _` gộp thành `h _ e l _ l o _`. Xóa `_` cho `hello`. Blank giữa hai cụm `l` giữ được hai chữ `l`.

CTC giúp CRNN học nhận dạng từ ảnh dòng từ năm 2015 và vẫn được dùng rộng rãi.

### Mô hình đầu cuối

Donut (Kim và cộng sự, 2022) dùng encoder ảnh và decoder văn bản để phát JSON trực tiếp. TrOCR nhận dạng dòng với encoder thị giác và decoder transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*. Qwen-VL-OCR và InternVL là VLM có thể tinh chỉnh để đọc tài liệu phức tạp. PaddleOCR cung cấp pipeline DB + CRNN và các biến thể mới. Kiểu đầu cuối cần dữ liệu và tính toán nhiều hơn, nhưng giảm việc lỗi của từng tầng truyền sang tầng sau.

### Phân tích bố cục

LayoutLMv3 hoặc detector học trên DocLayNet gán vùng thành tiêu đề, đoạn văn, hình, bảng, chú thích. Sau đó sắp vùng theo thứ tự đọc. Với biểu mẫu, mô hình trích khóa–giá trị có thể dùng ảnh, chữ đã nhận dạng và vị trí, hoặc đọc thẳng ảnh như Donut ở tài liệu giàu bố cục.

### Đánh giá

- **CER** · Khoảng cách Levenshtein theo ký tự chia độ dài tham chiếu, đề xuất dưới 2% cho bản quét sạch.
- **WER** · Tính tương tự theo từ.
- **F1 theo trường** · Kiểm tra trường như tổng tiền xuất hiện đúng.
- **Khoảng cách chỉnh sửa JSON** · Có thể dùng khoảng cách cây chuẩn hóa kiểu Donut.

![Khoảng blank giữa hai cụm l giữ được hai chữ l trong chuỗi hello.](assets/cv3-ctc-collapse.png)

*Khoảng blank giữa hai cụm l giữ được hai chữ l trong chuỗi hello.*

## Thực hành

### Bước 1. CTC loss và giải mã tham lam

```python
import torch
import torch.nn as nn
import torch.nn.functional as F


def ctc_loss(log_probs, targets, input_lengths, target_lengths, blank=0):
    """
    log_probs:      (T, N, C) log-softmax over vocab including blank at index 0
    targets:        (N, S) int targets (no blanks)
    input_lengths:  (N,) per-sample time steps used
    target_lengths: (N,) per-sample target length
    """
    return F.ctc_loss(log_probs, targets, input_lengths, target_lengths,
                      blank=blank, reduction="mean", zero_infinity=True)


def greedy_ctc_decode(log_probs, blank=0):
    """
    log_probs: (T, N, C) log-softmax
    returns: list of index sequences (blanks removed, repeats merged)
    """
    preds = log_probs.argmax(dim=-1).transpose(0, 1).cpu().tolist()
    out = []
    for seq in preds:
        decoded = []
        prev = None
        for idx in seq:
            if idx != prev and idx != blank:
                decoded.append(idx)
            prev = idx
        out.append(decoded)
    return out
```

`F.ctc_loss` có thể dùng cuDNN khi điều kiện đầu vào phù hợp. Greedy đơn giản hơn beam search. Bài gốc dùng chênh khoảng một điểm CER làm mốc tham khảo.

### Bước 2. TinyCRNN

CNN và BiLSTM cho OCR một dòng.

```python
class TinyCRNN(nn.Module):
    def __init__(self, vocab_size=40, hidden=128, feat=32):
        super().__init__()
        self.cnn = nn.Sequential(
            nn.Conv2d(1, feat, 3, 1, 1), nn.BatchNorm2d(feat), nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(feat, feat * 2, 3, 1, 1), nn.BatchNorm2d(feat * 2), nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(feat * 2, feat * 4, 3, 1, 1), nn.BatchNorm2d(feat * 4), nn.ReLU(inplace=True),
            nn.MaxPool2d((2, 1)),
            nn.Conv2d(feat * 4, feat * 4, 3, 1, 1), nn.BatchNorm2d(feat * 4), nn.ReLU(inplace=True),
            nn.MaxPool2d((2, 1)),
        )
        self.rnn = nn.LSTM(feat * 4, hidden, bidirectional=True, batch_first=True)
        self.head = nn.Linear(hidden * 2, vocab_size)

    def forward(self, x):
        # x: (N, 1, H, W)
        f = self.cnn(x)                # (N, C, H', W')
        f = f.mean(dim=2).transpose(1, 2)  # (N, W', C)
        h, _ = self.rnn(f)
        return F.log_softmax(self.head(h).transpose(0, 1), dim=-1)  # (W', N, vocab)
```

Đầu vào có chiều cao cố định, CNN gộp chiều cao về 1. Chiều rộng trở thành thời gian cho CTC.

### Bước 3. Ảnh chữ tổng hợp

Mỗi ký tự trên nền trắng được biểu diễn bằng sáu thanh đen mã hóa nhị phân chỉ số trong từ vựng. Các mẫu cần mang thông tin phân biệt `a` và `x` để huấn luyện có tín hiệu.

```python
import numpy as np

GLYPHS = "0123456789abcdefghijklmnopqrstuvwxyz"

def synthetic_line(text, height=32, char_width=16):
    W = char_width * len(text)
    img = np.ones((height, W), dtype=np.float32)
    for i, c in enumerate(text):
        x = i * char_width
        code = GLYPHS.find(c) + 1
        for bit in range(6):
            if code >> bit & 1:
                y = 4 + 4 * bit
                img[y:y + 3, x + 2:x + char_width - 2] = 0.0
    return img


def build_batch(strings, vocab):
    H = 32
    W = 16 * max(len(s) for s in strings)
    imgs = np.ones((len(strings), 1, H, W), dtype=np.float32)
    target_lengths = []
    targets = []
    for i, s in enumerate(strings):
        imgs[i, 0, :, :16 * len(s)] = synthetic_line(s)
        ids = [vocab.index(c) for c in s]
        targets.extend(ids)
        target_lengths.append(len(ids))
    return torch.from_numpy(imgs), torch.tensor(targets), torch.tensor(target_lengths)


vocab = ["_"] + list("0123456789abcdefghijklmnopqrstuvwxyz")
imgs, targets, lengths = build_batch(["hello", "world"], vocab)
print(f"images: {imgs.shape}   targets: {targets.shape}   lengths: {lengths.tolist()}")
```

Tập thật thêm phông chữ, xoay, nhiễu, mờ và màu; cấu trúc pipeline vẫn giống.

### Bước 4. Phác thảo huấn luyện

```python
model = TinyCRNN(vocab_size=len(vocab))
opt = torch.optim.Adam(model.parameters(), lr=1e-3)

for step in range(400):
    strings = ["abc" + str(step % 10)] * 4 + ["xyz" + str((step + 1) % 10)] * 4
    imgs, targets, target_lens = build_batch(strings, vocab)
    log_probs = model(imgs)  # (W', 8, vocab)
    input_lens = torch.full((8,), log_probs.size(0), dtype=torch.long)
    loss = ctc_loss(log_probs, targets, input_lens, target_lens, blank=0)
    opt.zero_grad(); loss.backward(); opt.step()
```

Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* có thể giảm từ hàng chục về khoảng 0,3 trong 400 bước trên tập tổng hợp. `code/main.py` chạy vòng tương tự rồi giải mã ba chuỗi thử.

## Áp dụng

PaddleOCR là bộ OCR đa ngôn ngữ, ví dụ API trong bài `paddleocr.PaddleOCR(lang="en").ocr(image_path)`. EasyOCR dùng PyTorch và nhiều ngôn ngữ. Tesseract vẫn hữu ích cho bản quét cũ. Dùng Donut hoặc VLM cho trích trường cấu trúc.

```python
from transformers import DonutProcessor, VisionEncoderDecoderModel

processor = DonutProcessor.from_pretrained("naver-clova-ix/donut-base-finetuned-cord-v2")
model = VisionEncoderDecoderModel.from_pretrained("naver-clova-ix/donut-base-finetuned-cord-v2")
```

Tinh chỉnh Donut với hóa đơn/biểu mẫu lặp bố cục. Với tài liệu đa dạng cần suy luận từ chữ, thử một VLM có khả năng OCR.

## Đầu ra của bài

- `outputs/prompt-ocr-stack-picker.md` · Chọn giữa Tesseract, PaddleOCR, Donut và VLM theo tài liệu và ngôn ngữ.
- `outputs/skill-ctc-decoder.md` · Viết CTC greedy và beam search có chuẩn hóa độ dài.

## Bài tập

1. **Dễ.** Học TinyCRNN trên chuỗi số ngẫu nhiên năm chữ số, 500 bước. Báo CER trên tập giữ lại.
2. **Vừa.** Thay greedy bằng beam search với `beam_width=5`. Báo chênh CER và xác định dạng mẫu beam search đọc tốt hơn.
3. **Khó.** Dùng PaddleOCR trên 20 hóa đơn, trích từng dòng hàng và tính F1 của cặp `{item_name, price}` với nhãn tay.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| OCR | Chuyển vùng ảnh thành văn bản |
| CTC | Cộng xác suất qua các căn chỉnh chuỗi hợp lệ |
| CRNN | CNN + BiLSTM + CTC |
| Donut | Encoder ảnh và decoder chữ trả trường cấu trúc |
| Phân tích bố cục | Phát hiện vùng như tiêu đề, bảng, hình, đoạn |
| Thứ tự đọc | Cách nối các vùng thành trình tự văn bản |
| CER / WER | Khoảng cách chỉnh sửa theo ký tự hoặc từ, chia độ dài chuẩn |
| VLM-OCR | Mô hình thị giác–ngôn ngữ dùng để đọc và hiểu chữ |

## Đọc thêm

[CRNN (Shi et al., 2015)](https://arxiv.org/abs/1507.05717) · Kiến trúc CNN, RNN và CTC.  
[CTC (Graves et al., 2006)](https://www.cs.toronto.edu/~graves/icml_2006.pdf) · Thuật toán CTC gốc.  
[Donut (Kim et al., 2022)](https://arxiv.org/abs/2111.15664) · Hiểu tài liệu đầu cuối với Donut.  
[PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) · Bộ OCR mã nguồn mở.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/open-vocab-clip) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/image-retrieval-metric)
