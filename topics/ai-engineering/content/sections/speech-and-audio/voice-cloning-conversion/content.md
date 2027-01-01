---
schema: 1
id: voice-cloning-conversion
legacyId: phase-06-speech-and-audio/08-voice-cloning-conversion
title: Sao chép giọng và chuyển đổi giọng
order: 8
numLabel: "08"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 06, bài 06 (Nhận dạng người nói) và bài 07 (TTS)
summary: Sao chép giọng dùng văn bản để tổng hợp tiếng nói theo giọng tham
  chiếu. Chuyển đổi giọng giữ nội dung của một bản thu, rồi tổng hợp lại theo
  giọng khác. Cả hai đều cần tách nội dung khỏi đặc trưng người nói.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/08-voice-cloning-conversion/docs/en.md
---

## Vấn đề

Mô hình như ElevenLabs, F5-TTS, OpenVoice v2 và VoiceBox cho phép điều kiện hóa hoặc thích ứng với giọng từ một mẫu ngắn. Đoạn khoảng năm giây có thể đủ để thử zero-shot trong điều kiện phù hợp. Ứng dụng gồm TTS hỗ trợ tiếp cận, lồng tiếng và lưu giọng cho công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* trợ giúp giao tiếp. Cùng khả năng đó có thể bị lạm dụng để giả danh qua điện thoại, tạo deepfake chính trị hoặc xâm phạm quyền với bản thu.

- **Sao chép bằng TTS.** Văn bản và mẫu giọng tham chiếu đi vào mô hình, âm thanh tiếng nói theo giọng đó đi ra.
- **Chuyển đổi tiếng nói.** Bản thu người A nói nội dung X và giọng tham chiếu người B đi vào mô hình, đầu ra là nội dung X với âm sắc đích.

Cả hai xem tiếng nói như tổ hợp của nội dung, giọng người nói và ngữ điệu. Pipeline trong bài yêu cầu có bản ghi đồng ý trước khi sinh và gắn dấu vào đầu ra. Bản gốc dẫn EU AI Act và California AB 2905 nhưng hai văn bản có phạm vi khác nhau. Điều 50 quy định nghĩa vụ đánh dấu đầu ra tổng hợp và công bố một số deepfake theo vai trò và trường hợp áp dụng. AB 2905 liên quan đến công bố việc dùng giọng tổng hợp trong hệ thống gọi tự động. [EU AI Act, Điều 50](https://eur-lex.europa.eu/eli/reg/2024/1689/oj) · [California AB 2905](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202320240AB2905)

## Khái niệm

```mermaid
flowchart TD
    V["Văn bản đích"] --> C["Biểu diễn nội dung"]
    A["Phát ngôn nguồn nếu chuyển đổi"] --> C
    R["Mẫu giọng tham chiếu có đồng ý"] --> S["Embedding người nói"]
    C & S --> G["Bộ tổng hợp tiếng nói"]
    G --> W["Dạng sóng và dấu nhận biết"]
```

**Sao chép zero-shot.** Đưa một đoạn tham chiếu khoảng năm giây vào mô hình đã học trên hàng nghìn người nói. Speaker encoder tạo embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*, decoder TTS điều kiện hóa theo cả embedding và văn bản. Ví dụ F5-TTS, YourTTS, XTTS v2 và OpenVoice v2.

**Tinh chỉnh few-shot.** Thu khoảng 5–30 phút giọng đích rồi gắn LoRA vào mô hình nền. Bài nêu ví dụ huấn luyện khoảng một giờ để cải thiện chất lượng. Coqui, ElevenLabs và cộng đồng F5-TTS có các quy trình tương ứng.

**Chuyển đổi giọng (VC).**

- **Nhận dạng rồi tổng hợp.** Trích nội dung bằng mô hình kiểu ASR, ví dụ xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* âm vị theo khung (PPG), rồi tổng hợp bằng biểu diễn giọng đích. Có thể hỗ trợ khác ngôn ngữ và giọng địa phương. Bài nêu kNN-VC và Diff-HierVC.
- **Tách yếu tố trong latent.** Học autoencoder có nút thắt để phân tách nội dung, người nói và ngữ điệu. Khi suy luận, thay thành phần giọng. Ví dụ AutoVC và các biến thể VITS-VC.

**Cách dùng codec thần kinh.** Các mô hình họ VALL-E và NaturalSpeech dùng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* âm thanh rời rạc từ codec, rồi học dự đoán chuỗi hoặc dùng flow matching trên biểu diễn âm thanh. Bản gốc liệt kê VALL-E, VALL-E 2, NaturalSpeech 3 và VoiceBox như các hướng tham chiếu về tổng hợp có điều kiện. Kiến trúc chọn biểu diễn khác nhau theo mô hình.

### Đồng ý, dấu và phát hiện

**Dấu âm thanh.** PerTh và SilentCipher nhúng mã ngắn khó nghe ra vào dạng sóng. Tùy cấu hình, mã khoảng 16–32 bit có thể sống qua một số phép mã hóa lại, streaming và chỉnh sửa.

**Kiểm tra đồng ý.** Ghép mỗi đầu ra với bản ghi đồng ý kiểm chứng được. Ví dụ: người sở hữu giọng xác nhận tên, ngày và mục đích X được phép. Lưu nhật ký có khả năng phát hiện sửa đổi.

**Phát hiện.** AASIST, RawNet2 và Wav2Vec2-AASIST là các ví dụ detector. Bản gốc nêu dải EER 0,8–2,3% cho một số thiết lập chống giả với mẫu tạo bởi các hệ như ElevenLabs, VALL-E 2 và Bark. Hiệu năng này phụ thuộc tập và mẫu giả dùng để thử.

### Các mốc so sánh

| Mô hình | Zero-shot | SECS với giọng đích | WER | Tham số theo bài |
| --- | --- | --- | --- | --- |
| F5-TTS | Có | 0,72 | 2,1% | 335 triệu |
| XTTS v2 | Có | 0,65 | 3,5% | 470 triệu |
| OpenVoice v2 | Có | 0,70 | 2,8% | 220 triệu |
| VALL-E 2 | Có | 0,77 | 2,4% | 370 triệu |
| VoiceBox | Có | 0,78 | 2,1% | 330 triệu |

Bản gốc nêu SECS trên 0,70 là một mốc tham khảo. SECS phụ thuộc encoder, tập và người nói; dùng kiểm tra nghe để đánh giá mức khó phân biệt.

![TTS lấy nội dung từ chữ còn voice conversion lấy nội dung từ lời đã nói. Cả hai có thể dùng điều kiện giọng đích.](assets/sp-voice-factorize.png)

*TTS lấy nội dung từ chữ còn voice conversion lấy nội dung từ lời đã nói. Cả hai có thể dùng điều kiện giọng đích.*

## Thực hành

### Bước 1. Tách yếu tố bằng nhận dạng và tổng hợp

```python
def clone_pipeline(ref_audio, text, target_embedder, tts_model):
    speaker_emb = target_embedder.encode(ref_audio)
    mel = tts_model(text, speaker=speaker_emb)
    return vocoder(mel)
```

`code/main.py` minh họa việc thay embedding. Phần triển khai chính nằm trong speaker encoder và `tts_model`.

### Bước 2. Sao chép zero-shot bằng F5-TTS

```python
from f5_tts.api import F5TTS
tts = F5TTS()
wav = tts.infer(
    ref_file="rohit_5s.wav",
    ref_text="The quick brown fox jumps over the lazy dog.",
    gen_text="Please add milk and bread to my list.",
)
```

Bản chép tham chiếu cần khớp lời đọc trong bản thu, vì lệch văn bản dễ làm hỏng căn chỉnh.

### Bước 3. Chuyển đổi bằng kNN-VC

```python
import torch
from knnvc import KNNVC  # 2023 model, https://github.com/bshall/knn-vc
vc = KNNVC.load("wavlm-base-plus")
out_wav = vc.convert(source="my_voice.wav", target_pool=["alice_1.wav", "alice_2.wav"])
```

WavLM trích embedding từng khung của nguồn và kho giọng đích. kNN-VC thay mỗi khung nguồn bằng láng giềng gần trong kho rồi tổng hợp. Đây là cách phi tham số, có thể thử với khoảng một phút tiếng nói đích có đồng ý.

### Bước 4. Nhúng dấu âm thanh

```python
from silentcipher import SilentCipher
sc = SilentCipher(model="2024-06-01")
payload = b"consent_id:abc123;ts:1745353200"
watermarked = sc.embed(wav, sr=24000, message=payload)
detected = sc.detect(watermarked, sr=24000)   # returns payload bytes
```

Mẫu minh họa payload khoảng 32 bit. Đo mức khôi phục sau mã hóa MP3 và khi có nhiễu nhẹ.

### Bước 5. Kiểm tra đồng ý trước khi gọi mô hình

```python
def cloned_inference(text, ref_audio, consent_record):
    assert verify_signature(consent_record), "Signed consent required"
    assert consent_record["speaker_id"] == hash_speaker(ref_audio)
    wav = tts.infer(ref_file=ref_audio, gen_text=text)
    wav = watermark(wav, payload=consent_record["id"])
    return wav
```

## Áp dụng

| Tình huống | Lựa chọn trong bài |
| --- | --- |
| Zero-shot với khoảng 5 giây tham chiếu | F5-TTS hoặc OpenVoice v2. |
| Triển khai thương mại | ElevenLabs Instant Voice Clone v2.5 theo điều khoản sản phẩm. |
| Chuyển đổi tiếng nói | kNN-VC hoặc Diff-HierVC. |
| Tinh chỉnh nhiều người nói | StyleTTS 2 với adapter giọng. |
| Chuyển ngôn ngữ | XTTS v2 hoặc VALL-E X. |
| Phát hiện giọng giả | Wav2Vec2-AASIST. |

## Các lỗi thường gặp

- **Bản chép lệch mẫu.** Với F5-TTS, kiểm cả lời nói và dấu câu có vai trò ngữ điệu.
- **Bản tham chiếu vang.** Thu gần micro trong không gian ít dội.
- **Lệch cảm xúc.** Mẫu vui có thể làm đầu ra duy trì ngữ điệu vui dù tác vụ khác. Chọn mẫu đúng mục đích.
- **Lẫn đặc trưng ngôn ngữ.** Mô hình có thể giữ giọng tiếng Anh khi đọc tiếng Pháp. Đo chuyển giọng trên mô hình đa ngôn ngữ.
- **Thiếu dấu nhận biết.** Kiểm tra việc đánh dấu đầu ra và công bố theo phạm vi áp dụng, đồng thời tự thử xem detector đọc được dấu sau biến đổi dự kiến.

## Đầu ra của bài

Lưu tại `outputs/skill-voice-cloner.md` để thiết kế pipeline thỏa mục tiêu chất lượng, có bước đồng ý và đóng dấu.

```markdown
---
name: voice-cloner
description: Chọn cách sao chép, chuyển đổi hoặc thích ứng giọng, cách lưu đồng ý, watermark và bộ lọc triển khai.
version: 1.0.0
phase: 6
lesson: 08
tags: [voice-cloning, voice-conversion, watermark, consent, safety]
---

Với ngôn ngữ, độ dài mẫu, ngân sách thích ứng, giấy phép, trạng thái đồng ý và quy mô, hãy trả về:
1. Cách làm. Zero-shot (F5-TTS, VibeVoice, Orpheus, OpenVoice V2), chuyển đổi (kNN-VC hoặc tone-color OpenVoice V2), hoặc thích ứng (XTTS v2 + LoRA, VITS tinh chỉnh đầy đủ).
2. Chuẩn bị mẫu. Nêu độ dài, SNR từ 20 dB, mono từ 16 kHz, cắt im lặng, `ref_text` khớp mẫu F5-TTS. Loại mẫu có nhạc nền.
3. Bản ghi đồng ý. Chủ giọng xác nhận tên, ngày, mục đích, phạm vi và cách rút lại. Bản gốc lấy trên bảy năm làm một ví dụ giữ hồ sơ; đặt thời hạn theo trường hợp áp dụng.
4. Watermark. AudioSeal 16 bit trên mỗi đầu ra. Dò dấu trong CI trước phát hành.
5. Bộ lọc. Kiểm tra tên người nổi tiếng, chính trị gia và trẻ vị thành niên, giới hạn số yêu cầu mỗi người mỗi giờ, nhật ký và cách dừng khẩn.
Triển khai kèm chiến lược đánh dấu, cổng xét trường hợp nhạy cảm, mẫu tối thiểu ba giây và SNR tối thiểu 20 dB. Kiểm tra giấy phép trọng số F5-TTS trước mục đích thương mại và báo chênh lệch giọng khi đổi ngôn ngữ.

Ví dụ đầu vào: “Ứng dụng hỗ trợ tiếp cận, để người mắc ALS lưu giọng khi còn nói được, rồi dùng TTS sau khi mất giọng. Tiếng Anh tại Mỹ.”
Ví dụ đầu ra:
- Cách làm: OpenVoice V2 (MIT), zero-shot với mẫu sáu giây. Người dùng là chủ giọng và trực tiếp xác nhận mục đích.
- Mẫu: Thu năm đoạn sáu giây trong phòng yên, micro USB, 24 kHz. Giữ tham chiếu có bản chép và tạo embedding trung tâm.
- Đồng ý: Chữ ký số và xác nhận bằng video cho mục đích dùng giọng sau chẩn đoán. Mã hóa bản lưu và cung cấp kênh rút đồng ý. Mốc 10 năm là giả định của ví dụ.
- Dấu: AudioSeal với mã ngắn đại diện cho bản ghi `patient_id` và `clip_id`; không nhúng thông tin nhận dạng trực tiếp. Detector kiểm trong CI.
- Bộ lọc: Lọc tên riêng theo phạm vi ứng dụng, ghi sự kiện mỗi lần sinh, chỉ phục vụ trong phiên ứng dụng đã đăng nhập.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/08-voice-cloning-conversion/outputs/skill-voice-cloner.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py`, đo cosine giữa hai “người nói” giả lập trước và sau khi thay embedding.
2. **Vừa.** Dùng OpenVoice v2 với giọng của chính mình. Đo SECS giữa tham chiếu và đầu ra, rồi đo CER bằng Whisper.
3. **Khó.** Nhúng dấu SilentCipher vào 20 đoạn giọng đã được phép sử dụng. Mã hóa rồi giải mã MP3 128 kbps, dò payload và báo độ chính xác theo bit.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Zero-shot clone | Sao chép từ mẫu ngắn | Dùng mô hình đã học và embedding người nói, không tinh chỉnh thêm. |
| PPG | Phonetic posteriorgram | Xác suất âm vị theo khung từ hệ nhận dạng. |
| kNN-VC | Chuyển bằng láng giềng | Lấy đại diện gần nhất trong kho giọng đích cho mỗi khung nguồn. |
| Neural codec TTS | Kiểu VALL-E | Dự đoán biểu diễn âm thanh, có thể tự hồi quy trên token codec. |
| Watermark | Dấu trong tín hiệu | Payload nhúng vào audio và có thể còn sau một số phép nén. |
| SECS | Mức giữ giọng | Cosine embedding của mẫu đích và đầu ra. |
| AASIST | Detector chống giả | Phân loại dấu hiệu giọng thật và giọng giả hoặc phát lại. |

## Đọc thêm

- [Chen et al. (2024). F5-TTS](https://arxiv.org/abs/2410.06885) · Zero-shot TTS với F5.  
- [Baevski et al. / Microsoft (2023). VALL-E](https://arxiv.org/abs/2301.02111) and [VALL-E 2 (2024)](https://arxiv.org/abs/2406.05370) · Tổng hợp tiếng nói theo token codec.  
- [Qian et al. (2019). AutoVC](https://arxiv.org/abs/1905.05879) · Tách nội dung và giọng trong latent.  
- [Baas, Waubert de Puiseau, Kamper (2023). KNN-VC](https://arxiv.org/abs/2305.18975) · Chuyển giọng bằng truy hồi.  
- [SilentCipher (2024) — Audio Watermarking](https://github.com/sony/silentcipher) · Nhúng và dò dấu âm thanh.  
- [ASVspoof 2025 results](https://www.asvspoof.org/) · Các bộ dữ liệu và đánh giá ASVspoof.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/text-to-speech) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/music-generation)
