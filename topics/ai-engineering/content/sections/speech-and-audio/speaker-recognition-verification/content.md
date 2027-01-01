---
schema: 1
id: speaker-recognition-verification
legacyId: phase-06-speech-and-audio/06-speaker-recognition-verification
title: Nhận dạng và xác minh người nói
order: 6
numLabel: "06"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 06, bài 02 (Spectrogram và mel), Phase 05, bài 22 (Embedding )
summary: ASR hỏi người ta nói gì. Nhận dạng người nói hỏi ai đã nói. Embedding
  và cosine là các phép tính cơ bản, còn EER giúp so sánh hệ thống và chọn hướng
  hiệu chỉnh ngưỡng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/06-speaker-recognition-verification/docs/en.md
---

## Vấn đề

Người dùng đọc một mật ngữ. Hệ thống có thể cần kiểm tra họ có đúng là người đã khai danh tính hay không (*verification*, 1:1), tìm giọng họ trong cả kho đã đăng ký (*identification*, 1:N), hoặc xác định rằng họ là người chưa đăng ký (*open-set*).

Trước 2018, GMM-UBM và i-vector có EER khá nhưng nhạy với kênh thu, chẳng hạn điện thoại so với laptop, cũng như cảm xúc. Giai đoạn 2018–2022 phổ biến x-vector dùng TDNN và loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* phân cách góc. Từ 2022, ECAPA-TDNN và embedding WavLM-large là những hướng mạnh được bài nêu.

**EER (Equal Error Rate)** là mức lỗi tại ngưỡng mà tỉ lệ chấp nhận sai (FAR) và từ chối sai (FRR) bằng nhau hoặc gần bằng nhất. EER là mốc so sánh trong nghiên cứu, bảng xếp hạng và đánh giá hệ thống. Ngưỡng vận hành có thể chọn theo mức FAR cần đạt.

## Khái niệm

```mermaid
flowchart TD
    A["Bản thu đăng ký"] --> E["Embedding tham chiếu"]
    B["Bản thu kiểm tra"] --> T["Embedding kiểm tra"]
    E & T --> S["Điểm cosine hoặc PLDA"]
    S --> D{"Đạt ngưỡng?"}
    D -->|"Có"| Y["Chấp nhận"]
    D -->|"Không"| N["Từ chối"]
```

**Pipeline.** Đăng ký bằng 5–30 giây tiếng nói của người đích. Tính embedding kích thước cố định, chẳng hạn 192 chiều cho ECAPA-TDNN và 256 chiều cho cấu hình WavLM-SV minh họa. Lúc xác minh, tính embedding của phát ngôn mới, lấy cosine và so ngưỡng.

**ECAPA-TDNN (2020).** Viết tắt của Emphasized Channel Attention, Propagation and Aggregation Time-Delay Neural Network. Dùng khối tích chập 1D với squeeze-excitation, pooling có attention và lớp tuyến tính tới 192 chiều ở bản minh họa. Học trên VoxCeleb 1+2 (khoảng 2.700 người nói và 1,1 triệu phát ngôn trong thiết lập nêu) bằng loss Additive Angular Margin.

**WavLM-SV.** Tinh chỉnh backbone WavLM-large tự giám sát bằng AAM. Thường đổi chi phí suy luận và kích thước lớn hơn để lấy chất lượng. **x-vector** dùng TDNN và statistics pooling, vẫn có ích cho CPU hoặc thiết bị biên.

**AAM-softmax.** Thêm biên $m$ vào góc của lớp đúng, `cos(θ + m)`, để ép các lớp phân tách tốt hơn trong không gian góc. Ví dụ thường dùng `m=0.2`, `s=30`.

### Chấm điểm

- **Cosine.** Độ tương đồng giữa embedding đăng ký với embedding kiểm tra. Đặt ngưỡng để quyết định.
- **PLDA (Probabilistic LDA).** Chiếu embedding vào không gian tiềm ẩn và dùng tỉ số khả năng giữa giả thuyết cùng người và khác người. Bài nêu mức giảm EER tương đối 10–20% trong một số cấu hình, phổ biến trước 2020 và vẫn dùng khi phù hợp kho đích.
- **Chuẩn hóa điểm.** S-norm hoặc AS-norm chuẩn hóa điểm theo trung bình và độ lệch chuẩn của nhóm giọng đối chứng. Kiểm tra hiệu quả riêng khi chuyển miền.

### Các mốc so sánh

| Mô hình | EER VoxCeleb1-O | Tham số theo bài | Tốc độ tương đối A100 theo bài |
| --- | --- | --- | --- |
| x-vector | 3,10% | 5 triệu | 400× |
| ECAPA-TDNN | 0,87% | 15 triệu | 200× |
| WavLM-SV large | 0,42% | 316 triệu | 20× |
| pyannote 3.1 segmentation + embedding | 0,65% | 6 triệu | 100× |
| ReDimNet (2024) | 0,39% | 24 triệu | 100× |

### Diarization

Trả lời “ai nói lúc nào” trong bản ghi nhiều người. Dùng VAD để phát hiện tiếng nói, chia đoạn, trích embedding, gom cụm (phân cấp hoặc phổ) rồi làm mượt biên. `pyannote.audio` 3.1 đóng gói phân đoạn, embedding và gom cụm. Theo số liệu minh họa của bài, DER trên AMI ở một thiết lập giảm từ khoảng 23% năm 2022 xuống khoảng 15%.

![Trong ví dụ tổng hợp, FAR và FRR bằng nhau gần ngưỡng 0,48. Ngưỡng vận hành có thể chọn ở điểm khác.](assets/sp-eer-crossover.png)

*Trong ví dụ tổng hợp, FAR và FRR bằng nhau gần ngưỡng 0,48. Ngưỡng vận hành có thể chọn ở điểm khác.*

## Thực hành

### Bước 1. Embedding minh họa từ thống kê MFCC

```python
def embed_mfcc_stats(signal, sr):
    frames = featurize_mfcc(signal, sr, n_mfcc=13)
    mean = [sum(f[i] for f in frames) / len(frames) for i in range(13)]
    std = [
        math.sqrt(sum((f[i] - mean[i]) ** 2 for f in frames) / len(frames))
        for i in range(13)
    ]
    return mean + std  # 26-d
```

Đây là baseline giảng dạy. `code/main.py` chứng minh ý tưởng với dữ liệu người nói tổng hợp.

### Bước 2. Cosine và ngưỡng

```python
def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(x * x for x in b))
    return dot / (na * nb) if na and nb else 0.0

def verify(enroll, test, threshold=0.75):
    return cosine(enroll, test) >= threshold
```

### Bước 3. EER từ các cặp điểm

```python
def eer(same_scores, diff_scores):
    thresholds = sorted(set(same_scores + diff_scores))
    best = (1.0, 1.0, 0.0)  # (fa, fr, threshold)
    for t in thresholds:
        fr = sum(1 for s in same_scores if s < t) / len(same_scores)
        fa = sum(1 for s in diff_scores if s >= t) / len(diff_scores)
        if abs(fa - fr) < abs(best[0] - best[1]):
            best = (fa, fr, t)
    return (best[0] + best[1]) / 2, best[2]
```

Định dạng kết quả là `(eer, threshold_at_eer)`. Báo cả EER lẫn ngưỡng tương ứng. Đoạn gốc có lỗi khởi tạo `best = (1.0, 1.0, 0.0)`: độ lệch FAR–FRR ban đầu bằng 0 nên điều kiện cập nhật nghiêm ngặt không chạy và hàm luôn trả `(1.0, 0.0)`. Khi làm bài, khởi tạo độ lệch tốt nhất bằng vô cực hoặc dùng cách lưu độ lệch trong bài 16.

### Bước 4. Dùng mô hình SpeechBrain

```python
from speechbrain.pretrained import EncoderClassifier

clf = EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb")

# enroll: average the embeddings of 3-5 clean samples
enroll = torch.stack([clf.encode_batch(load(x)) for x in enrollment_clips]).mean(0)
# verify
score = clf.similarity(enroll, clf.encode_batch(load("test.wav"))).item()
verdict = score > 0.25   # ECAPA typical threshold; tune on your data
```

### Bước 5. Diarization bằng pyannote

```python
from pyannote.audio import Pipeline

pipe = Pipeline.from_pretrained("pyannote/speaker-diarization-3.1")
diarization = pipe("meeting.wav", num_speakers=None)
for turn, _, speaker in diarization.itertracks(yield_label=True):
    print(f"{turn.start:.1f}–{turn.end:.1f}  {speaker}")
```

## Áp dụng

| Tình huống | Lựa chọn trong bài |
| --- | --- |
| Xác minh 1:1 trên thiết bị biên | ECAPA-TDNN và ngưỡng cosine. |
| Open-set trên máy chủ | WavLM-SV với AS-norm. |
| Diarization cuộc họp và podcast | `pyannote/speaker-diarization-3.1`. |
| Phát hiện phát lại hoặc giọng giả | AASIST hoặc RawNet2. |
| Thiết bị rất nhỏ | TitaNet-Small của NeMo để thử cùng phát hiện từ khóa và đăng ký. |

## Các lỗi thường gặp

- **Lệch kênh.** VoxCeleb từ video web khác âm thanh cuộc gọi. Đánh giá trên kênh đích.
- **Phát ngôn ngắn.** Bài lưu ý EER có thể tăng mạnh dưới ba giây.
- **Mẫu đăng ký nhiễu.** Dùng ít nhất ba đoạn sạch và lấy trung bình embedding nếu quy trình cho phép.
- **Ngưỡng giữ nguyên qua mọi điều kiện.** Tinh chỉnh lại trên tập dev cùng miền và kênh.
- **Nhầm phép chấm.** L2-normalize nếu dùng tích vô hướng thay cosine. Cosine đúng đã chia cho chuẩn hai vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*.

## Đầu ra của bài

Lưu tại `outputs/skill-speaker-verifier.md` để chọn mô hình, thiết kế đăng ký, tinh chỉnh ngưỡng và cân nhắc chống giả mạo.

```markdown
---
name: speaker-verifier
description: Thiết kế xác minh người nói hoặc diarization với mô hình, cách đăng ký và chọn ngưỡng.
version: 1.0.0
phase: 6
lesson: 06
tags: [audio, speaker, verification, diarization]
---

Theo tác vụ xác minh, nhận dạng hoặc diarization, miền, kênh, nguy cơ và dữ liệu dùng hiệu chỉnh, hãy trả về:
1. Bộ nhúng. Chọn ECAPA-TDNN, WavLM-SV, ReDimNet hoặc x-vector và nêu lý do.
2. Đăng ký. Số đoạn, thời lượng tối thiểu, mức nhiễu tối đa và kênh tương thích.
3. Chấm điểm. Cosine hay PLDA, dùng AS-norm hay không và kích thước nhóm đối chứng.
4. Ngưỡng. Mục tiêu FAR theo rủi ro hoặc EER, số mẫu để hiệu chỉnh.
5. Chống giả. AASIST/RawNet2, thử thách liveness hoặc phát hiện phát lại.
Với ứng dụng chống gian lận, chạy chống giả trước xác minh. Báo EER kèm tập thử, kênh và phân bố độ dài. Hiệu chỉnh ngưỡng cosine lại khi chuyển miền.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/06-speaker-recognition-verification/outputs/skill-speaker-verifier.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` để tạo hồ sơ âm sắc tổng hợp, đăng ký và tính EER trên danh sách 100 cặp thử.
2. **Vừa.** Dùng SpeechBrain ECAPA trên 30 phát ngôn VoxCeleb1, gồm 5 người, mỗi người 6 đoạn. So EER khi dùng cosine và PLDA.
3. **Khó.** Ghép đăng ký, diarization và xác minh bằng `pyannote.audio`. Đo DER trên tập dev AMI.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| EER | Mức lỗi cân bằng | Giá trị FAR và FRR tại điểm giao nhau. |
| Verification | Xác minh 1:1 | Kiểm tra có phải người đã khai danh tính hay không. |
| Identification | Nhận dạng 1:N | Tìm ai đang nói trong kho ứng viên. |
| Open-set | Có người lạ | Dữ liệu kiểm tra có thể gồm người chưa đăng ký. |
| Enrollment | Đăng ký giọng | Tạo embedding tham chiếu của người nói. |
| AAM-softmax | Loss biên góc | Thêm biên vào logit góc lớp đúng để tách cụm. |
| PLDA | Chấm theo tỉ số khả năng | Mô hình xác suất trên embedding cho hai giả thuyết cùng/khác người. |
| DER | Tỉ lệ lỗi diarization | Lỗi bỏ sót, báo nhầm và nhầm người nói. |

## Đọc thêm

- [Snyder et al. (2018). X-Vectors: Robust DNN Embeddings for Speaker Recognition](https://www.danielpovey.com/files/2018_icassp_xvectors.pdf) · Bài báo x-vector cổ điển.  
- [Desplanques et al. (2020). ECAPA-TDNN](https://arxiv.org/abs/2005.07143) · Kiến trúc ECAPA-TDNN.  
- [Chen et al. (2022). WavLM: Large-Scale Self-Supervised Pre-Training for Full Stack Speech Processing](https://arxiv.org/abs/2110.13900) · Backbone tự giám sát cho xác minh và diarization.  
- [Bredin et al. (2023). pyannote.audio 3.1](https://github.com/pyannote/pyannote-audio) · Pipeline diarization và embedding.  
- [VoxCeleb leaderboard (updated 2026)](https://www.robots.ox.ac.uk/~vgg/data/voxceleb/) · Tập dữ liệu và mốc đánh giá VoxCeleb.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/whisper-architecture-finetuning) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/text-to-speech)
