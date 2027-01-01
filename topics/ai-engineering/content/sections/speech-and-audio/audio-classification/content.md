---
schema: 1
id: audio-classification
legacyId: phase-06-speech-and-audio/03-audio-classification
title: Phân loại âm thanh — Từ k-NN trên MFCC đến AST và BEATs
order: 3
numLabel: "03"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 06, bài 02 (Spectrogram và mel), Phase 03, bài 06 (CNN), Phase 05,
  bài 08 (CNN/RNN cho văn bản)
summary: Từ phân biệt tiếng chó sủa với còi báo động tới nhận diện ngôn ngữ, đều
  là bài toán phân loại âm thanh. Kiến trúc thay đổi, nhưng việc chọn đúng thước
  đo như AUC, F1 và recall từng lớp vẫn quan trọng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/03-audio-classification/docs/en.md
---

## Vấn đề

Với đoạn âm thanh 10 giây, có thể cần phân loại tiếng đô thị (còi, khoan, chó), lệnh thoại (yes/no/stop), ngôn ngữ (en/es/ar), cảm xúc (giận dữ/trung tính) hoặc bối cảnh âm thanh (trong nhà/ngoài trời, tiếng người nói lao xao). Một baseline thường dùng cho các nhãn loại trừ nhau là log-mel → CNN hay transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* → softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)*.

Khó khăn chính nằm ở dữ liệu. Tập âm thanh có thể lệch lớp nặng, dịch chuyển giữa bản thu sạch và nhiễu, hoặc chứa nhãn khó thống nhất như “tiếng ồn đô thị” so với “tiếng ồn nhà hàng”. Bản gốc quy phần lớn công sức cho tuyển chọn dữ liệu, tăng cường và đánh giá. Chỉ chuyển từ CNN sang transformer ít khi giải quyết hết các yếu tố này.

## Khái niệm

```mermaid
flowchart TD
    S["Đoạn âm thanh"] --> M["MFCC gộp theo thời gian"]
    S --> L["Log-mel"]
    M --> K["Láng giềng k-NN"]
    L --> C["CNN trên bản đồ phổ"]
    L --> A["AST trên các patch"]
    S --> B["Backbone âm thanh tiền huấn luyện"]
    K & C & A & B --> P["Điểm từng lớp"]
```

- **k-NN trên MFCC (baseline từ thập niên 1990).** Biểu diễn mỗi đoạn bằng MFCC, tính tương tự cosine với kho mẫu có nhãn và lấy biểu quyết đa số trong $k$ mẫu gần nhất. Có thể chạy không GPU và đạt baseline tốt trên tập nhỏ, sạch như Speech Commands hoặc ESC-50.
- **CNN 2D trên log-mel (2015–2019).** Dùng ma trận *(chú thích: bảng số xếp theo hàng và cột)* `(T, n_mels)` như ảnh, qua ResNet-18 hoặc mạng kiểu VGG, gộp trung bình theo thời gian và softmax theo lớp. Vẫn là baseline phổ biến khi so phương pháp trên bộ âm thanh.
- **Audio Spectrogram Transformer (AST, 2021–2024).** Chia log-mel thành patch như 16×16, cộng embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* vị trí rồi đưa vào ViT. Bài gốc nêu mAP 0,485 trên AudioSet cho thiết lập học có giám sát *(chú thích: học từ dữ liệu có nhãn đáp án)*.
- **BEATs và WavLM-base.** Tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* tự giám sát ở quy mô lớn rồi tinh chỉnh theo tác vụ, giúp giảm lượng dữ liệu gán nhãn. Bản gốc nêu mức khoảng 1–10% dữ liệu so với học có giám sát từ đầu, cùng kết quả BEATs-iter3 nhỉnh hơn AST trên AudioSet ở một so sánh. Hãy coi đây là mốc tham khảo theo thiết lập.
- **Encoder Whisper đóng băng.** Bỏ decoder, gắn bộ phân loại tuyến tính. Là baseline đáng thử cho nhận diện ngôn ngữ hoặc sự kiện đơn giản, kể cả khi chưa tăng cường âm thanh.

### Mất cân bằng lớp

ESC-50 cân bằng với 50 lớp, mỗi lớp 40 đoạn. Bài gốc dùng UrbanSound8K và AudioSet để minh họa các mức lệch mạnh hơn, đặc biệt đuôi dài của 632 lớp AudioSet. Có ba hướng chính.

- Lấy mẫu cân bằng trong huấn luyện, giữ phân bố kiểm thử theo mục đích đánh giá.
- **Mixup.** Nội suy tuyến tính hai đoạn và hai nhãn đi cùng.
- **SpecAugment.** Che các dải tần số và khoảng thời gian ngẫu nhiên trong spectrogram.

### Đánh giá

- **Một nhãn trong nhiều lớp**, chẳng hạn Speech Commands: accuracy top-1 hoặc top-5.
- **Nhiều nhãn trên một đoạn**, chẳng hạn AudioSet: mAP.
- **Lệch lớp nặng:** recall từng lớp cùng macro-F1.

Các mốc ở bảng dưới là số liệu trích theo bản gốc của bài, phụ thuộc tập và thiết lập.

| Benchmark | Baseline | Mốc so sánh trong bài | Nguồn bài gốc nêu |
| --- | --- | --- | --- |
| ESC-50 | 82% (AST) | 97,0% (BEATs-iter3) | Bài báo BEATs |
| AudioSet mAP | 0,485 (AST) | 0,548 (BEATs-iter3) | Bảng HEAR mà bài dẫn |
| Speech Commands v2 | 98% (CNN) | 99,0% (Audio-MAE) | Kết quả HEAR v2 |

![Ví dụ bài dùng 13 hệ số MFCC mỗi khung và gộp thành một vector cho cả đoạn.](assets/mfcc-pipeline.png)

*Ví dụ bài dùng 13 hệ số MFCC mỗi khung và gộp thành một vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* cho cả đoạn.*

## Thực hành

### Bước 1. Trích đặc trưng

```python
def featurize_mfcc(signal, sr, n_mfcc=13, n_mels=40, frame_len=400, hop=160):
    mag = stft_magnitude(signal, frame_len, hop)
    fb = mel_filterbank(n_mels, frame_len, sr)
    mels = apply_filterbank(mag, fb)
    log = log_transform(mels)
    return [dct_ii(frame, n_mfcc) for frame in log]
```

### Bước 2. Tạo vector độ dài cố định

```python
def summarize(mfcc_frames):
    n = len(mfcc_frames[0])
    mean = [sum(f[i] for f in mfcc_frames) / len(mfcc_frames) for i in range(n)]
    var = [
        sum((f[i] - mean[i]) ** 2 for f in mfcc_frames) / len(mfcc_frames) for i in range(n)
    ]
    return mean + var
```

Tính mean và variance theo thời gian cho mỗi hệ số tạo vector 26 chiều từ 13 MFCC. Cách này tính rất nhanh. Bài gốc dẫn đây từng là phương án cạnh tranh với một số baseline mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* trên ESC-50.

### Bước 3. Phân loại k-NN

```python
def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a)) or 1e-12
    nb = math.sqrt(sum(x * x for x in b)) or 1e-12
    return dot / (na * nb)

def knn_classify(q, bank, labels, k=5):
    sims = sorted(range(len(bank)), key=lambda i: -cosine(q, bank[i]))[:k]
    votes = Counter(labels[i] for i in sims)
    return votes.most_common(1)[0][0]
```

### Bước 4. Dùng CNN trên log-mel

Ví dụ PyTorch:

```python
import torch.nn as nn

class AudioCNN(nn.Module):
    def __init__(self, n_mels=80, n_classes=50):
        super().__init__()
        self.body = nn.Sequential(
            nn.Conv2d(1, 32, 3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
            nn.Conv2d(32, 64, 3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
            nn.Conv2d(64, 128, 3, padding=1), nn.ReLU(),
            nn.AdaptiveAvgPool2d(1),
        )
        self.head = nn.Linear(128, n_classes)

    def forward(self, x):  # x: (B, 1, T, n_mels)
        return self.head(self.body(x).flatten(1))
```

Bài gốc dùng mạng khoảng 3 triệu tham số và nêu mốc khoảng 10 phút trên một RTX 4090 với ESC-50, accuracy trên 80% trong cấu hình minh họa.

### Bước 5. Tinh chỉnh audio transformer tiền huấn luyện

```python
from transformers import ASTFeatureExtractor, ASTForAudioClassification

ext = ASTFeatureExtractor.from_pretrained("MIT/ast-finetuned-audioset-10-10-0.4593")
model = ASTForAudioClassification.from_pretrained(
    "MIT/ast-finetuned-audioset-10-10-0.4593",
    num_labels=50,
    ignore_mismatched_sizes=True,
)

inputs = ext(audio, sampling_rate=16000, return_tensors="pt")
logits = model(**inputs).logits
```

Ví dụ dùng AST trên Hub. Với BEATs, bản gốc dẫn tải checkpoint từ repo Microsoft rồi dùng `BEATs` và `BEATsConfig` của repo ấy. Vòng lặp tinh chỉnh theo cấu trúc tương tự. [Mã nguồn và checkpoint BEATs](https://github.com/microsoft/unilm/tree/master/beats)

## Áp dụng

| Tình huống | Khởi đầu |
| --- | --- |
| Tập rất nhỏ, dưới 1.000 đoạn | k-NN trên thống kê MFCC, thêm tăng cường. |
| Tập 1.000–100.000 đoạn | Tinh chỉnh BEATs hoặc AST. |
| Tập trên 100.000 đoạn | Thử huấn luyện từ đầu hoặc tinh chỉnh encoder Whisper. |
| Thời gian thực và thiết bị biên | CNN trên 40 MFCC, lượng tử hóa int8 theo kiểu phát hiện từ khóa. |
| Nhiều nhãn như AudioSet | BEATs-iter3 với BCE, mixup và SpecAugment. |
| Nhận diện ngôn ngữ | MMS-LID hoặc SpeechBrain VoxLingua107. |

Thử đầu phân loại trên backbone đóng băng trước. Với biểu diễn phù hợp, vài giờ tinh chỉnh có thể tiến gần mốc chất lượng mạnh mà không cần huấn luyện từ đầu.

## Đầu ra của bài

Lưu tại `outputs/skill-classifier-designer.md` để chọn kiến trúc, tăng cường, cân bằng lớp và cách đánh giá.

```markdown
---
name: classifier-designer
description: Chọn kiến trúc, tăng cường, cách xử lý lệch lớp và chỉ số cho bài phân loại âm thanh.
version: 1.0.0
phase: 6
lesson: 03
tags: [audio, classification, beats, ast]
---

Với miền, số nhãn, mật độ nhãn mỗi đoạn, lượng dữ liệu và môi trường triển khai, hãy trả về:
1. Kiến trúc. Chọn k-NN–MFCC, CNN 2D, AST, BEATs hoặc encoder Whisper. Nêu lý do một câu.
2. Tăng cường. Số mặt nạ thời gian và tần số của SpecAugment, hệ số α của mixup và mức nhiễu nền.
3. Cân bằng lớp. Chọn sampler cân bằng, focal loss hoặc trọng số lớp theo tỉ lệ giữa đuôi và đầu phân bố.
4. Loss và chỉ số. CE, BCE hoặc focal. Chọn chỉ số chính top-1, mAP hoặc macro-F1 và chỉ số phụ.
5. Chia và đánh giá. K-fold phân tầng, tách người nói giữa các tập nếu là tiếng nói, chia theo thời gian với luồng.
Với nhiều nhãn, yêu cầu mAP. Tách người nói ở tác vụ có điều kiện theo người. Dưới 10.000 đoạn có nhãn, hãy thử backbone tự giám sát tiền huấn luyện trước khi học từ đầu.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/03-audio-classification/outputs/skill-classifier-designer.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` để học baseline k-NN trên MFCC với bốn lớp tín hiệu sin tổng hợp ở cao độ khác nhau. Báo ma trận nhầm lẫn.
2. **Vừa.** Thay `summarize` bằng mean, variance, skew và kurtosis. So gộp bốn moment với mean + variance trên cùng tập giả lập.
3. **Khó.** Dùng `torchaudio` huấn luyện CNN 2D trên ESC-50, bắt đầu với phép chia fold 1. Báo accuracy của kiểm định chéo 5 fold. Bổ sung SpecAugment với mặt nạ thời gian 20, tần số 10 rồi báo chênh lệch.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| AudioSet | Bộ so sánh âm thanh lớn | Kho YouTube gán nhãn yếu của Google, khoảng 2 triệu đoạn và 632 lớp trong hệ phân loại. |
| ESC-50 | Benchmark nhỏ | 50 lớp âm thanh môi trường, 40 đoạn mỗi lớp. |
| AST | Audio Spectrogram Transformer | ViT trên patch log-mel, kết quả mạnh thời điểm công bố năm 2021. |
| BEATs | Học tự giám sát cho âm thanh | Mô hình của Microsoft, bản iter3 được bài nêu trong so sánh AudioSet. |
| Mixup | Tăng cường theo cặp | $x=\lambda x_1+(1-\lambda)x_2 $, $ y=\lambda y_1+(1-\lambda)y_2$. |
| SpecAugment | Tăng cường bằng mặt nạ | Che dải theo trục thời gian hoặc tần số. |
| mAP | Chỉ số nhiều nhãn | Trung bình AP theo lớp. AP tóm tắt đường precision–recall. |

## Đọc thêm

- [Gong, Chung, Glass (2021). AST: Audio Spectrogram Transformer](https://arxiv.org/abs/2104.01778) · Kiến trúc AST giai đoạn 2021–2024.  
- [Chen et al. (2022, rev. 2024). BEATs: Audio Pre-Training with Acoustic Tokenizers](https://arxiv.org/abs/2212.09058) · Tiền huấn luyện âm thanh bằng tokenizer âm học.  
- [Park et al. (2019). SpecAugment](https://arxiv.org/abs/1904.08779) · Kỹ thuật tăng cường bằng mặt nạ.  
- [Piczak (2015). ESC-50 dataset](https://github.com/karolpiczak/ESC-50) · Benchmark 50 loại âm thanh môi trường.  
- [Gemmeke et al. (2017). AudioSet](https://research.google.com/audioset/) · Hệ phân loại và kho dữ liệu AudioSet.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/spectrograms-mel-features) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/speech-recognition-asr)
