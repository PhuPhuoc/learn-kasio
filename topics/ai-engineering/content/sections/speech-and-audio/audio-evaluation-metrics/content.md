---
schema: 1
id: audio-evaluation-metrics
legacyId: phase-06-speech-and-audio/17-audio-evaluation-metrics
title: Đánh giá âm thanh — WER, MOS, UTMOS, MMAU, FAD và benchmark mở
order: 17
numLabel: "17"
durationMin: 60
type: Lý thuyết
language: Python
prereq: Phase 06, các bài 04, 06, 07, 09, 10, Phase 02, bài 09 (Đánh giá mô hình)
summary: Chọn chỉ số theo mục tiêu. WER, MOS, EER, FAD và độ trễ đo những khía
  cạnh khác nhau, nên một thước đo tốt ở tác vụ này có thể vô ích cho tác vụ
  khác.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md
---

## Vấn đề

Một mô hình có thể đẹp số trên dashboard và kém khi triển khai nếu chọn sai mục tiêu đánh giá. Bảng sau nối từng tác vụ với chỉ số chính và phụ mà bài đề xuất.

| Tác vụ | Chỉ số chính | Chỉ số bổ sung |
| --- | --- | --- |
| ASR | WER | CER, RTFx, độ trễ token đầu. |
| TTS | MOS, UTMOS | SECS, lỗi khi chép lại bằng ASR, CER, TTFA. |
| Sao chép giọng | SECS, ví dụ cosine ECAPA | MOS và CER. |
| Xác minh người nói | EER | minDCF, FAR và FRR tại ngưỡng vận hành. |
| Diarization | DER | JER và nhầm lẫn người nói. |
| Phân loại âm thanh | Top-1, mAP | Macro-F1 và recall từng lớp. |
| Sinh nhạc | FAD | CLAP và MOS từ người nghe. |
| Audio–language | MMAU-Pro | LongAudioBench, AudioCaps và FENSE. |
| Tiếng nói sang tiếng nói theo luồng | P50 và P95 độ trễ | WER và MOS. |

## Khái niệm

```mermaid
flowchart TD
    Q["Chọn tác vụ đánh giá"] --> A["Chép lời: WER và độ trễ"]
    Q --> B["Sinh tiếng: MOS, SECS và TTFA"]
    Q --> C["Nhận dạng người: EER hoặc DER"]
    Q --> D["Hiểu và sinh audio: MMAU, mAP hoặc FAD"]
    A & B & C & D --> R["Báo phân bố và trường hợp lỗi"]
```

### ASR

- **WER.** $(S+D+I)/N$ theo từ. Chuẩn hóa chữ thường, dấu câu và số trước khi tính. Có thể dùng `jiwer` hoặc normalizer trong Whisper. Mốc dưới 5% là mức tham khảo trên một số tập tiếng đọc.
- **CER.** Cùng công thức ở cấp ký tự. Hữu ích khi phân đoạn từ không rõ, ví dụ tiếng Quan thoại hay Quảng Đông.
- **RTFx.** Số giây audio xử lý được trong mỗi giây thực, là nghịch đảo real-time factor. Cao hơn là thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* lớn hơn. Bài nêu Parakeet-TDT 3.380× và Whisper-large-v3 khoảng 30× trong cấu hình so sánh được dẫn.
- **Trễ token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đầu.** Thời gian từ audio đầu vào tới token đầu. Bài ghi Deepgram Nova-3 khoảng 150 ms ở một cấu hình.

### TTS

- **MOS.** Người nghe chấm 1–5. Bài đề xuất trên 20 người nghe mỗi mẫu và hơn 100 mẫu mỗi mô hình cho một thử nghiệm lớn.
- **UTMOS.** Mô hình dự đoán MOS. Bài ghi tương quan khoảng 0,9 với MOS của người trên một số benchmark và nêu F5-TTS 3,95 so với thu âm gốc 4,08.
- **SECS.** Cosine embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* người nói giữa mẫu tham chiếu và đầu ra, có thể dùng ECAPA. Bài lấy trên 0,75 làm mốc thử, cần kiểm bằng bộ giọng đích.
- **WER sau vòng TTS → ASR.** Chạy Whisper trên audio sinh rồi so với văn bản đầu vào. Tìm suy giảm khả năng nghe hiểu. Mốc bài nêu dưới 2% WER trên một số tập tiếng Anh, còn tập tiếng Quan thoại hay báo CER.
- **TTFA.** Thời gian tới audio đầu. Mốc minh họa Kokoro-82M khoảng 100 ms, F5-TTS khoảng một giây.

### Sao chép giọng

Đọc SECS, MOS và CER cùng nhau. SECS cao và MOS thấp có thể là giữ âm sắc nhưng nói thiếu tự nhiên. MOS cao và SECS thấp có thể là nói tự nhiên bằng giọng ngoài mục tiêu. CER giúp nhận ra lỗi đọc.

### Xác minh người nói

**EER** là mức lỗi tại ngưỡng mà FAR và FRR bằng nhau. Ví dụ ECAPA ở VoxCeleb1-O 0,87% trong số liệu bài nêu. **minDCF** là giá trị nhỏ nhất của chi phí phát hiện theo trọng số lỗi và xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* mục tiêu. Có thể báo thêm FAR/FRR ở ngưỡng vận hành, chẳng hạn mốc FAR 0,01.

### Diarization

**DER** bằng $(FA+\text{bỏ sót}+\text{nhầm người})/\text{tổng thời lượng tham chiếu của người nói}$. Bài lấy khoảng 10–20% cho họp AMI làm mốc và nêu pyannote với pipeline thương mại Precision-2 dưới 10% trên bản thu tốt ở thiết lập so sánh. **JER** tính lỗi theo Jaccard giữa những đoạn tương ứng của từng người, bổ sung góc nhìn so với lỗi gộp theo thời lượng.

### Phân loại audio

Với nhiều nhãn, báo mAP trên các lớp, ví dụ 0,548 của BEATs-iter3 trên AudioSet theo bảng bài. Với một nhãn duy nhất, báo top-1 và top-5, ví dụ 99,0% top-1 Audio-MAE trên Speech Commands v2. Khi lệch lớp, thêm macro-F1 và recall từng lớp để lộ các lớp ít mẫu.

### Sinh nhạc

**FAD** dùng khoảng cách Fréchet trên phân phối embedding VGGish hoặc encoder đã chọn. Bài nêu 4,5 cho MusicGen-small trên MusicCaps và 4,0 cho MusicLM ở so sánh được dẫn. **CLAP** đo tương thích văn bản–âm thanh, với 0,3 là mốc minh họa của bài. **MOS nghe thử** và chọn theo cặp giúp đánh giá cảm nhận thực. Elo 1.293 mà bài dẫn cho Suno v5 đến từ bảng so sánh của nhà cung cấp. TTS Arena đánh giá tiếng nói.

### Benchmark âm thanh–ngôn ngữ

- **MMAU.** Khoảng 10.000 cặp hỏi đáp audio.
- **MMAU-Pro.** Khoảng 1.800 mục khó, gồm speech, sound, music và multi-audio. Đoán đều bốn lựa chọn cho 25%. Bản gốc nêu Gemini 2.5 Pro khoảng 60% tổng và mốc khoảng 22% ở nhiều đoạn trong nhóm thử.
- **LongAudioBench.** Đoạn nhiều phút với câu hỏi ngữ nghĩa. Bài dẫn một cấu hình Audio Flamingo Next tốt hơn Gemini 2.5 Pro.
- **AudioCaps / Clotho.** Benchmark mô tả âm thanh, dùng SPICE, CIDEr hoặc FENSE tùy giao thức.

### Tiếng nói sang tiếng nói theo luồng

Báo **P50, P95 và P99** từ lúc người dùng nói xong tới lúc nghe âm đầu. Bài dùng khoảng 200 ms cho Moshi và 300 ms cho GPT-4o Realtime trong các cấu hình nêu. Báo thêm **WER/MOS** của tiếng nói sinh và thời gian từ khi người dùng chen lời đến khi trợ lý im, với mục tiêu tham khảo dưới 150 ms.

### Các bảng xếp hạng tham chiếu

| Bảng | Phạm vi | Liên kết |
| --- | --- | --- |
| Open ASR Leaderboard | Tiếng Anh, đa ngôn ngữ, bản ghi dài | [Open ASR](https://huggingface.co/spaces/hf-audio/open_asr_leaderboard) |
| TTS Arena | TTS tiếng Anh | [TTS Arena](https://huggingface.co/spaces/TTS-AGI/TTS-Arena) |
| Artificial Analysis Speech | TTS và STT, phiếu so cặp hoặc phép đo ASR | [AA Speech](https://artificialanalysis.ai/speech) |
| MMAU-Pro | Suy luận ALM | [MMAU-Pro](https://sonalkum.github.io/mmau-pro/) |
| SpeakerBench / VoxSRC | Nhận dạng người nói | [VoxSRC](https://voxsrc.github.io/) |
| Nhánh music của MMAU | Hiểu nhạc bằng ALM | [MMAU](https://sakshamsingh1.github.io/mmau/) |
| HEAR | Biểu diễn âm thanh tự giám sát | [HEAR](https://hearbenchmark.com/) |

![Căn chỉnh gán mỗi lỗi thành thay, xóa hoặc chèn. Với ba lỗi trên năm từ tham chiếu, WER bằng 60%.](assets/sp-wer-align.png)

*Căn chỉnh gán mỗi lỗi thành thay, xóa hoặc chèn. Với ba lỗi trên năm từ tham chiếu, WER bằng 60%.*

## Thực hành

### Bước 1. WER sau chuẩn hóa

```python
from jiwer import wer, Compose, ToLowerCase, RemovePunctuation, Strip

transform = Compose([ToLowerCase(), RemovePunctuation(), Strip()])
score = wer(
    truth="Please turn on the lights.",
    hypothesis="please turn on the light",
    truth_transform=transform,
    hypothesis_transform=transform,
)
# ~0.17
```

### Bước 2. WER vòng TTS rồi ASR

```python
def ttr_wer(tts_model, asr_model, texts):
    errors = []
    for txt in texts:
        audio = tts_model.synthesize(txt)
        recog = asr_model.transcribe(audio)
        errors.append(wer(truth=txt, hypothesis=recog))
    return sum(errors) / len(errors)
```

### Bước 3. SECS cho sao chép giọng

```python
from speechbrain.inference.speaker import EncoderClassifier
sv = EncoderClassifier.from_hparams("speechbrain/spkrec-ecapa-voxceleb")

emb_ref = sv.encode_batch(load_wav("reference.wav"))
emb_clone = sv.encode_batch(load_wav("cloned.wav"))
secs = torch.nn.functional.cosine_similarity(emb_ref, emb_clone, dim=-1).item()
```

### Bước 4. FAD cho sinh nhạc

```python
from frechet_audio_distance import FrechetAudioDistance
fad = FrechetAudioDistance()
score = fad.get_fad_score("generated_folder/", "reference_folder/")
```

### Bước 5. EER cho xác minh người nói

Dùng đồ hình tương tự bài 06.

```python
def eer(same_scores, diff_scores):
    thresholds = sorted(set(same_scores + diff_scores))
    best = (1.0, 0.0)
    for t in thresholds:
        far = sum(1 for s in diff_scores if s >= t) / len(diff_scores)
        frr = sum(1 for s in same_scores if s < t) / len(same_scores)
        if abs(far - frr) < best[0]:
            best = (abs(far - frr), (far + frr) / 2)
    return best[1]
```

## Áp dụng

Dùng một bộ đánh giá cố định qua mỗi lần cập nhật mô hình.

1. **Chuẩn hóa trước khi tính lỗi.** Nêu quy tắc xử lý hoa/thường, dấu câu và số.
2. **Báo phân bố.** P50/P95/P99 cho độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, recall từng lớp cho phân loại, kết quả từng nhánh cho MMAU.
3. **Dùng ít nhất một benchmark công khai thông dụng.** Giữ phương pháp phù hợp với giao thức benchmark để người khác có thể so, rồi bổ sung tập riêng giống lưu lượng thật.

## Các lỗi thường gặp

- **Ngoại suy UTMOS.** Mô hình học trên tiếng sạch kiểu VCTK có thể chấm sai audio nhiễu, sao chép hoặc biểu cảm.
- **Thiên lệch người nghe MOS.** 20 người chấm từ dịch vụ crowdsourcing có thể khác người dùng mục tiêu. Tuyển nhóm phù hợp khi kết quả ảnh hưởng quyết định.
- **Đổi tập tham chiếu FAD.** Giữ tập tham chiếu, encoder và chuẩn hóa như nhau khi so mô hình.
- **WER gộp che nhóm khó.** WER 5% toàn tập có thể che 30% với một kiểu giọng. Báo theo vùng, kênh và nhóm phù hợp với đánh giá.
- **Bão hòa benchmark công khai.** Tạo tập nội bộ giữ lại thay vì chỉ dựa vào bảng điểm gần trần.

## Đầu ra của bài

Lưu mẫu tại `outputs/skill-audio-evaluator.md` để chọn chỉ số, benchmark và cách báo cáo khi phát hành hệ thống.

```markdown
---
name: audio-evaluator
description: Chọn thước đo, benchmark, quy tắc chuẩn hóa và cách báo kết quả cho một bản phát hành audio.
version: 1.0.0
phase: 6
lesson: 17
tags: [evaluation, wer, mos, utmos, eer, der, fad, mmau, leaderboard]
---

Với ASR, TTS, sao chép, xác minh, diarization, phân loại, sinh nhạc, LALM hoặc streaming S2S, hãy trả về:
1. Thước đo chính. Chọn một trong WER, MOS, UTMOS, SECS, EER, DER, mAP, FAD, accuracy MMAU-Pro hoặc P95 độ trễ.
2. Thước đo phụ. Một tới ba chiều như tốc độ, đa dạng, độ bền và lý do.
3. Chuẩn hóa. Chữ thường, bỏ dấu câu, viết số thành từ và gộp khoảng trắng khi thích hợp. Ghi dùng normalizer của Whisper hay code riêng.
4. Benchmark công khai. Lí do chọn Open ASR, TTS Arena, MMAU-Pro, VoxCeleb1-O, AudioSet, LongAudioBench hoặc tập khác.
5. Tập nội bộ. Tập đúng miền giữ lại, số mẫu, chia theo nhóm người nói và điều kiện âm học.
6. Định dạng. Báo P50/P95/P99 cho trễ, recall từng lớp, từng nhóm MMAU và mẫu ghi chú phát hành.
Báo phân bố thay vì chỉ một con số độ trễ, recall từng lớp cho phân loại, MOS/UTMOS và SECS khi sao chép. Ghi chuẩn hóa WER cho ASR và dùng cả FAD lẫn đánh giá nghe cho nhạc.

Ví dụ đầu vào: “Phát hành TTS hội thoại Anh–Tây Ban Nha, cần so với Cartesia Sonic đang dùng.”
Ví dụ đầu ra:
- Chính: UTMOS trên cặp audio của 50 prompt mỗi ngôn ngữ và MOS mù A/B với 20 người nghe mỗi ngôn ngữ.
- Phụ: Median và P95 TTFA không thua baseline, SECS trên 0,80 với giọng cố định, WER qua Whisper-large-v3-turbo dưới 2% mỗi ngôn ngữ theo mốc đặt. Dùng CER khi khó tách từ.
- Chuẩn hóa: `EnglishTextNormalizer` cho tiếng Anh, `BasicTextNormalizer` cho Tây Ban Nha và câu pha. Áp vào tham chiếu lẫn giả thuyết. Helper WER trong bài chỉ phù hợp ASCII.
- Benchmark: TTS Arena (Anh) và Artificial Analysis Speech. Mục tiêu cách đối thủ gần nhất không quá 50 điểm Elo trong ví dụ.
- Nội bộ: 200 prompt giữ lại, mỗi ngôn ngữ 100, gồm tiền, ngày, tên sản phẩm, đoạn hai câu, đọc cảm xúc và pha ngôn ngữ. Dùng 10 giọng đại diện.
- Báo cáo: MOS/UTMOS ở đầu, histogram TTFA P50/P95, CDF của SECS, WER/CER từng nhóm và các ca thất bại, chẳng hạn tỉ lệ lỗi câu pha ngôn ngữ.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/17-audio-evaluation-metrics/outputs/skill-audio-evaluator.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` để tính WER, CER, EER, SECS và đại lượng mô phỏng FAD, MMAU trên đầu vào nhỏ.
2. **Vừa.** Xây phép đo WER vòng TTS → ASR. Chạy đầu ra Kokoro hoặc F5-TTS qua Whisper trên 50 prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Đánh dấu prompt có WER trên 10%.
3. **Khó.** Chấm mô hình ALM chọn ở bài 10 trên MMAU-Pro nhánh tiếng nói và nhiều đoạn, mỗi nhánh 50 mục. Báo accuracy theo nhóm và so mốc công bố phù hợp.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| WER | Lỗi từ ASR | `(S+D+I)/N` theo từ sau chuẩn hóa. |
| CER | Lỗi ký tự | Cùng phép đo theo ký tự, hữu ích khi ranh giới từ khó. |
| MOS | Điểm người nghe | Trung bình chấm 1–5, chọn mẫu và số người phù hợp. |
| UTMOS | Điểm MOS dự đoán | Mô hình học máy xấp xỉ điểm cảm nhận. |
| SECS | Độ giống giọng | Cosine embedding giữa audio tham chiếu và đầu ra. |
| EER | Lỗi xác minh cân bằng | Mức lỗi tại điểm FAR bằng FRR. |
| DER | Lỗi gán người nói theo thời gian | Tổng báo nhầm, bỏ sót và nhầm người, chia tổng thời lượng tham chiếu. |
| FAD | Khoảng cách phân phối âm thanh | Fréchet distance trên embedding của mẫu sinh và mẫu tham chiếu. |
| RTFx | Thông lượng | Giây audio trên mỗi giây xử lý. |

## Đọc thêm

- [jiwer](https://github.com/jitsi/jiwer) · Thư viện tính WER, CER và chuẩn hóa.  
- [UTMOS (Saeki et al. 2022)](https://arxiv.org/abs/2204.02152) · Dự đoán MOS bằng mô hình học.  
- [Fréchet Audio Distance (Kilgour et al. 2019)](https://arxiv.org/abs/1812.08466) · Chỉ số Fréchet cho audio.  
- [Open ASR Leaderboard](https://huggingface.co/spaces/hf-audio/open_asr_leaderboard) · Kết quả trên các bộ ASR chuẩn.  
- [TTS Arena](https://huggingface.co/spaces/TTS-AGI/TTS-Arena) · Xếp hạng TTS qua người nghe.  
- [MMAU-Pro benchmark](https://sonalkum.github.io/mmau-pro/) · Bộ đánh giá suy luận ALM.  
- [HEAR benchmark](https://hearbenchmark.com/) · Các benchmark biểu diễn âm thanh HEAR.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/anti-spoofing-audio-watermarking) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio)
