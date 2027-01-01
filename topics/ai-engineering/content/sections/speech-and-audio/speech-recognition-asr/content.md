---
schema: 1
id: speech-recognition-asr
legacyId: phase-06-speech-and-audio/04-speech-recognition-asr
title: Nhận dạng tiếng nói (ASR) — CTC, RNN-T và attention
order: 4
numLabel: "04"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 06, bài 02 (Spectrogram và mel), Phase 05, bài 08 (CNN/RNN) và bài
  10 (Attention)
summary: ASR liên kết dự đoán theo từng bước âm thanh với một mô hình chuỗi để
  tạo văn bản. CTC, RNN-T và attention cung cấp ba cách căn chỉnh và giải mã
  khác nhau.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/04-speech-recognition-asr/docs/en.md
---

## Vấn đề

Từ 10 giây âm thanh 16 kHz, ta muốn chuỗi như “turn on the kitchen lights”. Khung âm thanh và ký tự không khớp một-một. “Okay” có thể dài 200 hoặc 1.200 ms, khoảng lặng chen giữa các cụm, độ dài âm vị thay đổi và chưa biết trước số token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đích.

1. **CTC.** Dự đoán phân phối token từng khung, gồm token *blank*. Khi giải mã, gộp lặp rồi bỏ blank. Giải mã tham lam không tự hồi quy, ví dụ wav2vec 2.0 và MMS.
2. **RNN-T.** Mạng kết hợp dự đoán token từ khung hiện tại và lịch sử đầu ra. Phù hợp streaming, ví dụ ASR trên thiết bị của Google hoặc NVIDIA Parakeet.
3. **Encoder–decoder với attention.** Encoder nén khung nguồn thành trạng thái ẩn. Decoder dùng cross-attention để sinh token tự hồi quy, như Whisper và SeamlessM4T.

Bảng dưới dùng số liệu mà bài gốc nêu: Parakeet-TDT-1.1B 1,40% và Whisper-Large-v3-turbo 1,58% WER trên LibriSpeech test-clean. Chênh lệch trong vận hành, như streaming và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, có thể quan trọng hơn mức cách biệt trên tập này.

## Khái niệm

```mermaid
flowchart TD
    X["Khung đặc trưng"] --> E["Encoder"]
    E --> C["CTC: dự đoán từng khung"]
    E --> J["RNN-T: joiner"]
    P["Lịch sử token"] --> J
    E --> A["Decoder với cross-attention"]
    C --> Y["Chuỗi văn bản"]
    J --> Y
    A --> Y
```

**Trực giác CTC.** Encoder trả $T $ phân phối trên $ V+1 $ token, gồm $ V $ ký tự và blank. Với đích $ y $ dài $ U<T $ trong ví dụ, mọi căn chỉnh theo khung thu gọn về $ y$ đều góp xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)*. Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* CTC cộng qua các căn chỉnh hợp lệ. Khi suy luận tham lam, lấy argmax từng khung, gộp các lần lặp liền nhau rồi bỏ blank.

CTC nhanh và có thể streaming với encoder nhân quả hoặc hạn chế lookahead. Giả định độc lập có điều kiện của các đầu ra theo khung khiến nó thiếu một mô hình ngôn ngữ tự hồi quy nội tại. Có thể cộng log-xác suất từ LM ngoài khi beam search, gọi là shallow fusion.

**Trực giác RNN-T.** Predictor nhúng lịch sử token đã phát. Joiner kết hợp trạng thái predictor với khung encoder và cho phân phối $V+1$ mục, trong đó mục bổ sung là null hoặc không phát token. Cách này mô hình hóa sự phụ thuộc giữa các token đầu ra. Với encoder streaming, giải mã chỉ cần khung đã tới và token quá khứ. Huấn luyện phức tạp hơn và tốn bộ nhớ cho lưới loss nhiều chiều, nên thường có kernel chuyên biệt.

**Encoder–decoder với attention.** Encoder 6–32 tầng transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* chạy trên log-mel. Decoder 6–32 tầng dùng cross-attention với đầu ra encoder rồi sinh token tự hồi quy. Attention ngoại tuyến có thể nhìn bất kỳ vị trí nào của đoạn. Chất lượng ngoại tuyến thường tốt và có thể học bằng công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* seq2seq chuẩn. Độ trễ sinh tăng theo số token. Muốn streaming cần giới hạn attention, chia đoạn hoặc chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* xác nhận kết quả, như Whisper-Streaming.

### WER

**Word Error Rate** bằng $(S+D+I)/N $. $ S $ là số lần thay, $ D $ số lần xóa, $ I $ số lần chèn và $ N$ là số từ trong bản tham chiếu. Đây là khoảng cách Levenshtein cấp từ chia cho độ dài tham chiếu. WER thấp hơn là tốt hơn. Bản gốc dùng 20% và 5% làm mốc định tính cho các tình huống đơn giản, còn mức chấp nhận phụ thuộc tác vụ.

| Mô hình | LibriSpeech test-clean | LibriSpeech test-other | Tham số |
| --- | --- | --- | --- |
| Parakeet-TDT-1.1B | 1,40% | 2,78% | 1,1 tỉ |
| Whisper-Large-v3-turbo | 1,58% | 3,03% | 809 triệu |
| Canary-1B Flash | 1,48% | 2,87% | 1 tỉ |
| SeamlessM4T v2 | 1,7% | 3,5% | 2,3 tỉ |

Các mốc trên theo bài gốc. TDT là một biến thể transducer, còn các cấu hình CTC thuần kiểu wav2vec 2.0 được bài nêu khoảng 1,8–2,1% trên test-clean.

![a a ∅ ∅ a b b ∅ c → a ∅ a b ∅ c → a a b c. Ký hiệu ∅ biểu diễn blank.](assets/ctc-collapse.png)

*a a ∅ ∅ a b b ∅ c → a ∅ a b ∅ c → a a b c. Ký hiệu ∅ biểu diễn blank.*

## Thực hành

### Bước 1. Giải mã CTC tham lam

```python
def ctc_greedy(frame_logits, blank=0, vocab=None):
    # frame_logits: list of per-frame probability vectors
    preds = [max(range(len(p)), key=lambda i: p[i]) for p in frame_logits]
    out = []
    prev = -1
    for p in preds:
        if p != prev and p != blank:
            out.append(p)
        prev = p
    return "".join(vocab[i] for i in out) if vocab else out
```

Hai thao tác theo thứ tự: gộp lặp liền nhau rồi bỏ blank. Ví dụ `a a _ _ a b b _ c` thành `a a b c`. Blank giữ ranh giới giữa hai lần phát `a`.

### Bước 2. Beam search cho CTC

```python
def ctc_beam(frame_logits, beam=8, blank=0):
    import math
    beams = [([], 0.0)]  # (tokens, log_prob)
    for p in frame_logits:
        log_p = [math.log(max(pi, 1e-10)) for pi in p]
        candidates = []
        for seq, lp in beams:
            for t, lpt in enumerate(log_p):
                new = seq[:] if t == blank else (seq + [t] if not seq or seq[-1] != t else seq)
                candidates.append((new, lp + lpt))
        candidates.sort(key=lambda x: -x[1])
        beams = candidates[:beam]
    return beams[0][0]
```

Đoạn code phác thảo nguyên lý. Để xử lý đúng hai token giống nhau ngăn cách bằng blank, prefix beam search cần giữ riêng xác suất tiền tố kết thúc bằng blank và bằng token thường. Bài tập 2 yêu cầu hoàn thiện bước này và hệ thực tế có thể cộng điểm LM.

### Bước 3. Tính WER

```python
def wer(ref, hyp):
    r, h = ref.split(), hyp.split()
    dp = [[0] * (len(h) + 1) for _ in range(len(r) + 1)]
    for i in range(len(r) + 1):
        dp[i][0] = i
    for j in range(len(h) + 1):
        dp[0][j] = j
    for i in range(1, len(r) + 1):
        for j in range(1, len(h) + 1):
            cost = 0 if r[i - 1] == h[j - 1] else 1
            dp[i][j] = min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + cost,
            )
    return dp[len(r)][len(h)] / max(1, len(r))
```

### Bước 4. Suy luận với Whisper

```python
import whisper
model = whisper.load_model("large-v3-turbo")
result = model.transcribe("clip.wav")
print(result["text"])
```

Bản gốc nêu tốc độ khoảng 20 lần thời gian thực trên GPU 24 GB ở một thiết lập. Tốc độ thực phụ thuộc phần cứng, batching và giải mã.

### Bước 5. Streaming với Parakeet hoặc wav2vec 2.0

```python
from transformers import pipeline
asr = pipeline("automatic-speech-recognition", model="nvidia/parakeet-tdt-1.1b")
for chunk in streaming_audio():
    print(asr(chunk, return_timestamps=True))
```

Streaming cần xử lý khung theo đoạn và giữ trạng thái hoặc ngữ cảnh qua đoạn. Bài nêu NeMo cho Parakeet và `transformers` với `chunk_length_s`. Chia tệp bằng pipeline minh họa cách xử lý từng khúc. Để đo streaming thực, kiểm tra thêm thời gian ra kết quả từng phần và quy tắc giữ trạng thái.

## Áp dụng

| Tình huống | Lựa chọn trong bài |
| --- | --- |
| Tiếng Anh, ngoại tuyến | Whisper-large-v3-turbo. |
| Đa ngôn ngữ | SeamlessM4T v2. |
| Streaming, độ trễ thấp | Parakeet-TDT-1.1B hoặc Riva. |
| Thiết bị biên dưới 500 ms | Whisper-Tiny lượng tử hóa hoặc Moonshine. |
| Bản ghi dài | Whisper chia khúc theo VAD, ví dụ WhisperX. |
| Chuyên ngành | Tinh chỉnh wav2vec 2.0 và kết hợp LM miền. |

## Các lỗi thường gặp khi triển khai

- **Bỏ VAD.** Whisper có thể sinh câu như “Thanks for watching!” khi đầu vào im lặng. Kiểm tra và lọc đoạn không có tiếng nói.
- **Nhầm cấp đo.** Tính WER theo từ sau quy tắc chuẩn hóa như chữ thường và bỏ dấu câu. Thước đo theo ký tự là CER.
- **Lệch nhận diện ngôn ngữ.** Nhiễu có thể làm bộ phát hiện tự động chọn nhầm. Cố định `language="en"` khi biết chắc tiếng Anh.
- **Bản ghi dài không chia đoạn.** Whisper xử lý từng cửa sổ 30 giây. Bài gợi ý khúc 30 giây với khoảng gối 5 giây. Ánh xạ tham số theo thư viện.

## Đầu ra của bài

Lưu tại `outputs/skill-asr-picker.md` để chọn mô hình, giải mã, chia khúc và LM fusion.

```markdown
---
name: asr-picker
description: Chọn ASR, kiểu giải mã, chia khúc và cách kết hợp LM theo yêu cầu triển khai.
version: 1.0.0
phase: 6
lesson: 04
tags: [audio, asr, speech-recognition]
---

Với danh sách ngôn ngữ, miền, giới hạn độ trễ, phần cứng, chế độ ngoại tuyến hay luồng và thời lượng đoạn, hãy trả về:
1. Mô hình. Whisper-large-v3-turbo, Parakeet-TDT, Canary-Flash, wav2vec 2.0 hoặc Moonshine. Nêu lý do một câu.
2. Giải mã. Greedy, độ rộng beam, temperature fallback, trọng số LM fusion. Gắn với mục tiêu chất lượng.
3. Chia khúc và VAD. Độ dài khúc, bước hoặc khoảng gối, Silero hay cơ chế của Whisper.
4. Ngôn ngữ. Ép ngôn ngữ hoặc tự nhận diện, xử lý khung pha ngôn ngữ.
5. Đánh giá. WER trên tập đúng miền, độ phủ theo người nói và tỉ lệ chữ bịa trên mẫu im lặng.
Dùng VAD cho Whisper bản ghi dài và ghi quy tắc chuẩn hóa WER (chữ thường, bỏ dấu câu). Đánh dấu beam lớn hơn 16 khi không dùng LM để xác minh lợi ích.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/04-speech-recognition-asr/outputs/skill-asr-picker.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` để giải mã tham lam đầu ra CTC tự dựng và tính WER với tham chiếu.
2. **Vừa.** Hoàn thiện prefix beam search ở bước 2, tính đúng quy tắc gộp blank. So với greedy trên 10 ví dụ tổng hợp.
3. **Khó.** Dùng `whisper-large-v3-turbo` trên 100 phát ngôn đầu của [LibriSpeech test-clean](https://www.openslr.org/12), tính WER và đối chiếu số liệu công bố.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| CTC | Loss với blank | Lấy tổng xác suất trên các căn chỉnh khung–token hợp lệ. |
| RNN-T | Transducer streaming | Dùng encoder, predictor lịch sử token và joiner để phát token hoặc blank. |
| Encoder–decoder attention | Kiểu Whisper | Decoder sinh tự hồi quy và tính cross-attention lên nguồn đã mã hóa. |
| WER | Tỉ lệ lỗi từ | `(S+D+I)/N` trên cấp từ. |
| Blank | Không phát token | Ký hiệu đặc biệt để căn chỉnh trong CTC hoặc transducer. |
| LM fusion | Mô hình ngôn ngữ ngoài | Cộng log-xác suất LM với trọng số khi beam search. |
| VAD | Phát hiện hoạt động giọng nói | Tìm đoạn có người nói để định tuyến hoặc loại khoảng lặng. |

## Đọc thêm

- [Graves et al. (2006). Connectionist Temporal Classification](https://www.cs.toronto.edu/~graves/icml_2006.pdf) · Bài báo CTC.  
- [Graves (2012). Sequence Transduction with RNNs](https://arxiv.org/abs/1211.3711) · Bài báo RNN-T.  
- [Radford et al. / OpenAI (2022). Whisper: Robust Speech Recognition via Large-Scale Weak Supervision](https://arxiv.org/abs/2212.04356) · Whisper năm 2022 và nền của v3-turbo.  
- [NVIDIA NeMo — Parakeet-TDT card](https://huggingface.co/nvidia/parakeet-tdt-1.1b) · Thẻ mô hình Parakeet-TDT.  
- [Hugging Face — Open ASR Leaderboard](https://huggingface.co/spaces/hf-audio/open_asr_leaderboard) · Bảng kết quả ASR mở trên nhiều mô hình.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/audio-classification) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/whisper-architecture-finetuning)
