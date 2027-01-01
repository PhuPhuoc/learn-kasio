---
schema: 1
id: neural-audio-codecs
legacyId: phase-06-speech-and-audio/13-neural-audio-codecs
title: Codec âm thanh thần kinh — EnCodec, SNAC, Mimi, DAC và token ngữ nghĩa, âm học
order: 13
numLabel: "13"
durationMin: 60
type: Lý thuyết
language: Python
prereq: Phase 06, bài 02 (Spectrogram), Phase 10, bài 11 (Lượng tử hóa ), Phase
  05, bài 19 (Tokenizer từ con)
summary: EnCodec, SNAC, Mimi và DAC biến dạng sóng liên tục thành biểu diễn rời
  rạc mà transformer có thể dự đoán. Một số codec ưu tiên thông tin ngữ nghĩa ở
  codebook đầu và chi tiết âm học ở các codebook sau.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/13-neural-audio-codecs/docs/en.md
---

## Vấn đề

LM làm việc với token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* rời rạc. Dạng sóng là tín hiệu liên tục trước khi số hóa. Để học mô hình sinh tiếng nói hoặc nhạc như MusicGen, Moshi, Sesame CSM, VibeVoice và Orpheus, một hướng là dùng codec học được: encoder phân lượng âm thanh thành chuỗi mã, decoder dựng lại dạng sóng.

1. **Ưu tiên tái tạo.** EnCodec và DAC tối ưu độ trung thực cảm nhận. Token âm học giữ cả đặc trưng người nói, âm sắc và nhiễu nền.
2. **Ưu tiên nội dung.** Mimi và SpeechTokenizer hướng codebook đầu lưu nội dung ngôn ngữ hay âm vị, thường dùng chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* từ đặc trưng tự giám sát như WavLM. Mã sau lưu chi tiết âm học.

Codec chỉ tối ưu tái tạo có thể cho biểu diễn khó học khi cần sinh từ văn bản. Mô hình phải học cả cấu trúc ngôn ngữ và âm học trên cùng chuỗi mã. Biểu diễn có tầng nội dung và tầng âm học giúp sắp xếp công việc rõ hơn, như những họ mô hình Moshi và Sesame CSM thảo luận trong bài.

## Khái niệm

```mermaid
flowchart TD
    X["Dạng sóng"] --> E["Encoder liên tục"]
    E --> R["Lượng tử hóa và lấy phần dư"]
    R --> S["Mimi: mã đầu ưu tiên nội dung"]
    R --> A["Các mã chi tiết âm học"]
    S & A --> D["Tổng vector và giải mã"]
    D --> Y["Dạng sóng tái tạo"]
```

### Lượng tử hóa vector phần dư (RVQ)

RVQ dùng nhiều codebook nhỏ nối nhau. Codebook đầu xấp xỉ đầu ra encoder. Codebook sau xấp xỉ phần chênh còn lại; tiếp tục cho tới tầng cuối. Nếu mỗi codebook có 1.024 lựa chọn, tám tầng có tối đa $1024^8\approx 10^{24}$ tổ hợp chỉ số. Khi giải mã, cộng các vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* đã chọn trong một khung rồi dùng decoder tái tạo âm thanh.

### Bốn codec được dùng trong bài

- **EnCodec (Meta, 2022).** Encoder–decoder dạng sóng với nút thắt RVQ. Cấu hình 24 kHz, tối đa 32 tầng tùy mức bitrate. Với 75 khung/giây và 10 bit/mã, hai codebook cho khoảng 1,5 kbps và tám cho 6 kbps. MusicGen dùng EnCodec ở cấu hình riêng cho nhạc.
- **DAC (Descript, 2023).** RVQ với codebook chuẩn hóa L2, kích hoạt tuần hoàn và loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* cải tiến. Có checkpoint 44,1 kHz dải rộng. Bài nêu một thử nghiệm gần như không phân biệt bằng tai ở cấu hình khoảng 12 codebook.
- **SNAC (Hubert Siuzdak, 2024).** RVQ đa quy mô. Tầng thô chạy ở tốc độ khung thấp hơn tầng tinh. Ví dụ khoảng 12 Hz cho phác thảo và 50 Hz cho chi tiết. Cấu trúc phân cấp này phù hợp với cách Orpheus-3B dự đoán token.
- **Mimi (Kyutai, 2024).** Dùng 12,5 khung/giây và mã nội dung cùng mã âm học. Bài ghi cấu hình tám codebook ở một số bước và dẫn mốc 4,4 kbps ở bảng so sánh. Hai mốc tương ứng cấu hình số tầng khác nhau. Mô hình căn chỉnh codebook ngữ nghĩa với đặc trưng chưng cất từ mô hình tiếng nói tự giám sát. [Giải thích codec Mimi của Kyutai](https://kyutai.org/codec-explainer)

### Tốc độ khung ảnh hưởng độ dài chuỗi LM

Tốc độ khung thấp cho chuỗi ngắn hơn trước khi tính số codebook trên từng khung.

| Codec | Tốc độ khung | Khung trong một giây | Điểm dùng |
| --- | --- | --- | --- |
| EnCodec-24k | 75 Hz | 75 | Nhạc và audio tổng quát. |
| DAC-44.1k | ~86 Hz | ~86 | Tái tạo dải rộng. |
| SNAC-24k (thô) | ~12 Hz | ~12 | LM tự hồi quy với biểu diễn phân cấp. |
| Mimi | 12,5 Hz | 12,5 tính trung bình | Tiếng nói theo luồng. |

Một đoạn 10 giây ở 12,5 Hz có khoảng 125 khung codec.

### Token ngữ nghĩa và token âm học

```
frame_t → [semantic_token_t, acoustic_token_0_t, acoustic_token_1_t, ..., acoustic_token_6_t]
```

- **Token ngữ nghĩa**, codebook 0 trong minh họa Mimi, nhấn mạnh nội dung, âm vị và từ. Học qua loss phụ trợ dự đoán đặc trưng tiếng nói.
- **Token âm học**, tầng 1–7 trong ví dụ tám tầng, giữ âm sắc, đặc trưng người nói, ngữ điệu, nhiễu nền và chi tiết.

Một LM tự hồi quy có thể dự đoán mã ngữ nghĩa trước từ điều kiện văn bản, rồi dự đoán mã âm học theo nội dung và giọng tham chiếu. Cách phân tách này giúp khâu giữ nội dung và khâu mang âm sắc làm việc theo tín hiệu riêng.

### So chất lượng tái tạo

| Codec | Bitrate | PESQ | ViSQOL |
| --- | --- | --- | --- |
| Opus-20kbps | 20 kbps | 4,0 | 4,3 |
| EnCodec-6kbps | 6 kbps | 3,2 | 3,8 |
| DAC-6kbps | 6 kbps | 3,5 | 4,0 |
| SNAC-3kbps | 3 kbps | 3,3 | 3,8 |
| Mimi-4.4kbps | 4,4 kbps | 3,1 | 3,7 |

Các số theo bảng bài gốc, cần giữ cùng bitrate, tập và cách tính để kết luận. Codec thông thường như Opus mạnh ở truyền âm với chất lượng cảm nhận. Codec thần kinh còn cung cấp chuỗi token phù hợp để LM học sinh nội dung.

![Cộng các mã được chọn: 0,50 + 0,25 + 0,0625 = 0,8125, xấp xỉ đầu vào 0,83.](assets/rvq-codec-cascade.png)

*Cộng các mã được chọn: 0,50 + 0,25 + 0,0625 = 0,8125, xấp xỉ đầu vào 0,83.*

## Thực hành

### Bước 1. Mã hóa bằng EnCodec

```python
from encodec import EncodecModel
import torch

model = EncodecModel.encodec_model_24khz()
model.set_target_bandwidth(6.0)  # kbps

wav = torch.randn(1, 1, 24000)
with torch.no_grad():
    encoded = model.encode(wav)
codes, scale = encoded[0]
# codes: (1, n_codebooks, n_frames), dtype=int64
```

Ở 6 kbps với 75 khung/giây, `n_codebooks=8`. Mỗi chỉ số 0–1023 cần 10 bit.

### Bước 2. Giải mã và đo sai số tái tạo

```python
with torch.no_grad():
    wav_recon = model.decode([(codes, scale)])

from torchaudio.functional import compute_deltas
import torch.nn.functional as F

mse = F.mse_loss(wav_recon[:, :, :wav.shape[-1]], wav).item()
```

### Bước 3. Đọc tách ngữ nghĩa và âm học kiểu Mimi

```python
from moshi.models import loaders
mimi = loaders.get_mimi()

with torch.no_grad():
    codes = mimi.encode(wav)  # shape (1, 8, frames@12.5Hz)

semantic = codes[:, 0]
acoustic = codes[:, 1:]
```

Đầu ngữ nghĩa được căn chỉnh với đặc trưng mô hình tiếng nói tự giám sát. Có thể học transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* chuyển văn bản thành mã ngữ nghĩa rồi dùng mô-đun sinh âm học điều kiện hóa theo giọng tham chiếu.

### Bước 4. Tính độ dài token codec

Với đoạn 10 giây, 12,5 khung/giây và tám codebook:

$$
N_{\text{token}} = 10 \times 12.5 \times 8 = 1000 \text{ token}
$$

Chuỗi có 1.000 chỉ số nếu trải phẳng. Biểu diễn nhiều tầng có thể dự đoán một phần đồng thời. Tốc độ hoàn thành còn phụ thuộc kiến trúc, số bước tự hồi quy và phần cứng.

## Áp dụng

| Tác vụ | Codec được nêu |
| --- | --- |
| Sinh nhạc thông dụng | EnCodec theo cấu hình của mô hình. |
| Tái tạo độ trung thực cao | DAC-44.1k. |
| LM tự hồi quy cho TTS | SNAC hoặc Mimi. |
| Tiếng nói full-duplex | Mimi 12,5 Hz. |
| Kho hiệu ứng theo văn bản | EnCodec với điều kiện văn bản kiểu T5. |
| Sửa audio chi tiết | DAC với inpainting. |

Bài gợi ý Mimi/SNAC để khởi đầu trong sinh tiếng nói, Opus khi mục tiêu chính là nén và truyền.

## Các lỗi thường gặp

- **Thêm quá nhiều codebook.** Tăng số chỉ số trên mỗi khung và chi phí LM. Bài gợi ý thử 8–12 rồi đo đánh đổi.
- **Lệch tốc độ khung.** LM học từ Mimi 12,5 Hz có thể không học tiếp đúng với EnCodec ở nhịp khác nếu không đổi biểu diễn và căn chỉnh lại.
- **Coi các codebook ngang nhau.** Bỏ tầng ngữ nghĩa đầu có thể làm mất khả năng nghe hiểu. Tầng cuối chủ yếu ảnh hưởng chi tiết trong ví dụ Mimi.
- **Chỉ đo tái tạo.** Codec tái tạo đẹp vẫn có thể khó dùng để sinh từ văn bản nếu token thiếu cấu trúc nội dung.

## Đầu ra của bài

Lưu mẫu ở `outputs/skill-codec-picker.md` để chọn codec cho sinh âm thanh hoặc nén truyền dẫn.

```markdown
---
name: codec-picker
description: Chọn EnCodec, DAC, SNAC, Mimi hoặc codec khác cho sinh âm thanh và nén.
version: 1.0.0
phase: 6
lesson: 13
tags: [codec, encodec, dac, snac, mimi, rvq, semantic-tokens]
---

Theo tác vụ LM sinh, nén, hội thoại full-duplex, chỉnh nhạc và chất lượng yêu cầu, hãy trả về:
1. Codec. EnCodec-24k, EnCodec-48k, DAC-44.1k, SNAC-24k, Mimi hoặc Opus cho nén thông thường. Nêu lý do.
2. Nhịp khung và codebook. Ngân sách bitrate, số bộ mã, thường 4–12, và số token cho đoạn đích.
3. Sắp xếp token. Trải phẳng, phân cấp như SNAC hay ngữ nghĩa–âm học như Mimi. Nêu LM sẽ đọc thế nào.
4. Decoder. Dùng decoder của codec, vocoder ngoài như HiFi-GAN hoặc chỉ dự đoán token trong tầng LM trước khi giải mã ở khâu khác.
5. Huấn luyện. Có cần học encoder/decoder không? Có tinh chỉnh theo miền âm thanh hay giữ codec đóng băng?
Kiểm tra số token nếu thử DAC cho LM tự hồi quy độ trễ thấp: 86 × 8 × 10 = 6.880 trong giả định này. Mimi thiên về tiếng nói. Nếu cần mã ngữ nghĩa riêng, chọn codec có tầng đó hoặc thiết kế thêm tầng nội dung.

Ví dụ đầu vào: “LM tự hồi quy cho TTS tiếng Anh, TTFA 200 ms.”
Ví dụ đầu ra:
- Codec: Mimi để dùng nội dung codebook 0 rồi chi tiết 1–7 trong cấu hình tám tầng.
- Nhịp 12,5 Hz, tám codebook, 1.000 token trong 10 giây; tính lại bitrate theo số mức từng codebook của checkpoint.
- Token: Dự đoán codebook 0 từ văn bản và giọng tham chiếu; dự đoán 1–7 theo mã nội dung và giọng.
- Decoder: Dùng decoder Mimi tích hợp.
- Huấn luyện: Học LM văn bản sang mã, giữ Mimi đóng băng.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/13-neural-audio-codecs/outputs/skill-codec-picker.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` để lượng tử hóa vô hướng rồi lượng tử hóa phần dư. Đo sai số khi thêm codebook.
2. **Vừa.** Cài `encodec`, so 1, 4, 8 và 32 codebook trên đoạn tiếng nói giữ lại. Nếu checkpoint giới hạn số tầng, ghi cấu hình đạt được. Vẽ PESQ hoặc MSE theo bitrate.
3. **Khó.** Mã hóa một đoạn bằng Mimi. Thay chỉ số codebook 0 bằng số nguyên ngẫu nhiên trong miền rồi giải mã. Lặp với codebook 7. So mức ảnh hưởng lên khả năng nghe hiểu và chi tiết.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| RVQ | Lượng tử hóa phần dư | Nối nhiều codebook, mỗi tầng lượng tử hóa sai số còn lại. |
| Frame rate | Nhịp codec | Số khung token mỗi giây, khác tần số lấy mẫu dạng sóng. |
| Semantic codebook | Tầng nội dung | Codebook căn chỉnh đặc trưng SSL để giữ nội dung nói. |
| Acoustic codebook | Tầng âm học | Mã chi tiết về âm sắc, ngữ điệu, nhiễu và người nói. |
| PESQ / ViSQOL | Chỉ số cảm nhận | Thước đo khách quan thường so tương quan với MOS. |
| EnCodec | Codec Meta | Baseline RVQ, có cấu hình dùng trong MusicGen. |
| Mimi | Codec Kyutai | 12,5 Hz, tách nội dung và âm học, dùng trong Moshi. |

## Đọc thêm

- [Défossez et al. (2023). EnCodec](https://arxiv.org/abs/2210.13438) · Codec RVQ EnCodec.  
- [Kumar et al. (2023). Descript Audio Codec (DAC)](https://arxiv.org/abs/2306.06546) · DAC và cải tiến độ trung thực.  
- [Siuzdak (2024). SNAC](https://arxiv.org/abs/2410.14411) · RVQ đa quy mô SNAC.  
- [Kyutai (2024). Mimi codec](https://kyutai.org/codec-explainer) · Mimi và chưng cất biểu diễn ngữ nghĩa.  
- [Borsos et al. (2023). AudioLM](https://arxiv.org/abs/2209.03143) · AudioLM với tầng ngữ nghĩa và âm học.  
- [Zeghidour et al. (2021). SoundStream](https://arxiv.org/abs/2107.03312) · SoundStream, codec RVQ hỗ trợ streaming.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/voice-assistant-pipeline) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/voice-activity-detection-turn-taking)
