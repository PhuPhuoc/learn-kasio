---
schema: 1
id: music-generation
legacyId: phase-06-speech-and-audio/09-music-generation
title: Sinh nhạc — MusicGen, Stable Audio, Suno và giấy phép
order: 9
numLabel: "09"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 06, bài 02 (Spectrogram), Phase 04, bài 10 (Diffusion)
summary: Bài khảo sát Suno và Udio ở nhóm thương mại, cùng MusicGen, Stable
  Audio Open và ACE-Step ở nhóm công bố mô hình. Các thỏa thuận bản quyền năm
  2025–2026 là một phần bối cảnh khi chọn hệ thống.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/09-music-generation/docs/en.md
---

## Vấn đề

Từ mô tả văn bản, ta muốn tạo đoạn nhạc dài 30 giây đến bốn phút, có thể gồm lời, giọng hát và cấu trúc.

1. **Nhạc không lời.** Ví dụ “trống lo-fi hip-hop, phím có âm sắc ấm”. Bài nêu MusicGen, Stable Audio và AudioLDM.
2. **Bài hát có lời.** Ví dụ “bài country về đêm mưa ở Texas”. Bài nêu Suno, Udio, YuE và ACE-Step.
3. **Điều kiện hóa và chỉnh sửa.** Có thể nối đoạn, sinh lại phần bridge, đổi thể loại, tách stem hoặc inpaint một vùng. Bài lấy inpainting và tách stem của Udio làm ví dụ.

## Khái niệm

```mermaid
flowchart TD
    P["Mô tả văn bản hoặc mẫu tự tạo"] --> T["Điều kiện hóa"]
    T --> A["LM dự đoán token codec"]
    T --> D["Diffusion trên latent âm thanh"]
    A --> C["Decoder codec"]
    D --> L["Decoder latent"]
    C & L --> W["Dạng sóng"]
```

### LM trên token codec thần kinh

**MusicGen** của Meta (2023) và nhiều biến thể nhận embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* văn bản hoặc giai điệu tham chiếu, dự đoán token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* EnCodec tự hồi quy rồi giải mã. Cấu hình bài nêu dùng 32 kHz và bốn codebook, với cỡ khoảng 300 triệu đến 3,3 tỉ tham số. Chất lượng cấu trúc có thể giảm khi vượt 30 giây. Phần mã AudioCraft mang MIT; trọng số phát hành của Meta mang CC BY-NC 4.0. [Giấy phép mã và trọng số AudioCraft](https://github.com/facebookresearch/audiocraft#license)

**ACE-Step** mở rộng bài toán tới bài hát dài điều kiện hóa theo lời. Bản gốc ghi mốc XL 4 tỉ tham số tháng 4/2026 và dùng làm ví dụ về phương án có mô hình công bố.

### Diffusion trên mel hoặc latent

**Stable Audio** (2023) và **Stable Audio Open** (2024) dùng latent diffusion trên âm thanh nén. Phù hợp âm lặp ngắn, thiết kế âm thanh và lớp âm nền. Cấu trúc một bài dài khó hơn. **AudioLDM** và **AudioLDM2** thích nghi latent diffusion kiểu text-to-image cho tiếng nói, hiệu ứng và nhạc.

### Hệ lai trong sản phẩm — Suno, Udio, Lyria

Trọng số đóng. Bản gốc giả định hệ lai có thể dùng LM tự hồi quy trên codec và vocoder diffusion với các đầu chuyên biệt theo giọng, trống hoặc giai điệu; đó là mô tả suy đoán về kiến trúc nội bộ. Bài dẫn mốc Elo 1.293 cho Suno v5 và nêu việc sinh lại đoạn, tách bass, trống, giọng hát thành các stem ở Udio v4.

### Đánh giá

- **FAD (Fréchet Audio Distance).** Khoảng cách giữa phân phối embedding âm thanh thật và âm thanh sinh, dùng encoder VGGish hoặc PANNs. Càng thấp càng tốt. Bản gốc nêu MusicGen-small khoảng 4,5 trên MusicCaps, mốc so sánh tốt nhất khoảng 3,0.
- **Cảm nhận âm nhạc.** So ưu tiên của người nghe; bài ghi điểm Elo 1.293 trong một bảng so sánh.
- **Khớp văn bản và âm thanh.** Dùng cosine CLAP giữa mô tả và đầu ra.
- **Lỗi âm nhạc.** Nghe chuyển đoạn lệch nhịp, trôi cụm hát và mất cấu trúc sau khoảng 30 giây.

## Bản đồ mô hình trong bài

| Mô hình | Tham số | Độ dài | Giọng hát | Giấy phép hoặc truy cập |
| --- | --- | --- | --- | --- |
| MusicGen-large | 3,3 tỉ | 30 giây | Không | Mã MIT, trọng số CC BY-NC 4.0. |
| Stable Audio Open | 1,2 tỉ | 47 giây | Không | Kiểm tra giấy phép Stability AI đi kèm đúng bản trọng số. |
| ACE-Step XL | 4 tỉ | Trên 2 phút | Có | Apache-2.0 theo biến thể nêu trong bài. |
| YuE | 7 tỉ | Trên 2 phút | Có, đa ngôn ngữ | Apache-2.0 theo bài. |
| Suno v5 | Không công bố | 4 phút | Có | Dịch vụ thương mại. |
| Udio v4 | Không công bố | 4 phút | Có, gồm stem ở cấu hình nêu | Dịch vụ thương mại. |
| Google Lyria 3 | Không công bố | Bài xếp cùng nhóm có RealTime | Tùy biến thể | Dịch vụ thương mại. |
| MiniMax Music 2.5 | Không công bố | 4 phút | Có | API thương mại. |

## Bối cảnh giấy phép 2025–2026

Warner Music Group và Suno công bố dàn xếp và hợp tác cấp phép trong tháng 11/2025. UMG và Udio cũng công bố dàn xếp và hợp tác trên nền tảng được cấp phép. Bản gốc nêu con số 500 triệu USD cho vụ WMG–Suno. Thông cáo của hai bên không xác nhận số tiền này. [Thông cáo WMG–Suno](https://www.wmg.com/news/warner-music-group-and-suno-forge-groundbreaking-partnership) · [Thông cáo UMG–Udio](https://www.universalmusic.com/news/universal-music-group-and-udio-announce-udios-first-strategic-agreements-for-new-licensed-ai-music-creation-platform)

Điều 50 EU AI Act và California SB 942 đặt các nghĩa vụ về công bố hoặc nhận biết nội dung tổng hợp theo đối tượng, ngữ cảnh và phạm vi áp dụng. Chúng không quy định một loại watermark âm thanh duy nhất. Cần đối chiếu điều khoản của checkpoint và quyền dùng đầu ra. Dạng nhạc không lời cũng chịu các điều kiện của tài sản và công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* đã dùng. [EU AI Act](https://eur-lex.europa.eu/eli/reg/2024/1689/oj) · [California SB 942](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202320240SB942) · [Thông tin Stable Audio Open](https://stability.ai/research/stable-audio-open)

Các hướng triển khai mà bài đề cập là chọn nhạc không lời khi đủ yêu cầu, dùng dịch vụ có điều khoản cấp phép phù hợp, huấn luyện trên kho do mình sở hữu hoặc được cấp phép, và ghi xuất xứ bằng metadata và dấu khi thích hợp.

![Các codebook tạo nhiều chỉ số trên mỗi khung. Mô hình sinh dự đoán chuỗi mã, rồi codec dựng lại dạng sóng.](assets/sp-codec-tokens.png)

*Các codebook tạo nhiều chỉ số trên mỗi khung. Mô hình sinh dự đoán chuỗi mã, rồi codec dựng lại dạng sóng.*

## Thực hành

### Bước 1. Ví dụ MusicGen

```python
from audiocraft.models import MusicGen
import torchaudio

model = MusicGen.get_pretrained("facebook/musicgen-small")
model.set_generation_params(duration=10)
wav = model.generate(["upbeat synthwave with driving drums, 128 BPM"])
torchaudio.save("out.wav", wav[0].cpu(), 32000)
```

Ba cỡ là `small` (300 triệu, nhanh), `medium` (1,5 tỉ) và `large` (3,3 tỉ). Bản nhỏ đủ cho thử nghiệm xem ý tưởng có thể hiện được không.

### Bước 2. Điều kiện hóa theo giai điệu

```python
melody, sr = torchaudio.load("humming.wav")
wav = model.generate_with_chroma(
    ["jazz piano cover"],
    melody.squeeze(),
    sr,
)
```

MusicGen-melody nhận chromagram để giữ đường nét giai điệu và đổi âm sắc, chẳng hạn chuyển một mẫu tự ngân thành phối khí tứ tấu dây. `humming.wav` trong ví dụ là đoạn tham chiếu do người thực hành tự tạo và cung cấp.

### Bước 3. Đánh giá FAD

```python
from frechet_audio_distance import FrechetAudioDistance
fad = FrechetAudioDistance()

fad.get_fad_score("generated_folder/", "reference_folder/")
```

Đo khoảng cách embedding VGGish. Hữu ích cho bài kiểm hồi quy theo thể loại. Vẫn nên nghe mẫu để nhận ra lỗi nhịp, cấu trúc hay giọng hát mà thống kê gộp có thể che.

### Bước 4. Ghép mô tả do LLM tạo

Đoạn giả mã nối ý tưởng tạo mô tả với pipeline sinh âm thanh, tương tự cách tách các tầng điều kiện hóa ở bài 07–08.

```python
prompt = "Write a 30-second jazz loop. Describe the drums, bass, and piano voicing."
description = llm.complete(prompt)
music = musicgen.generate([description], duration=30)
```

## Áp dụng

| Mục tiêu | Phương án thảo luận trong bài |
| --- | --- |
| Thiết kế âm không lời | Stable Audio Open. |
| Nhạc thích ứng cho trò chơi | Google Lyria RealTime. |
| Bài dài có giọng, thương mại | Suno hoặc Udio với giấy phép đúng mục đích. |
| Bài có giọng bằng mô hình công bố | ACE-Step XL hoặc YuE. |
| Jingle ngắn | Điều kiện hóa từ mẫu tự ngân khi quyền dùng phù hợp. |
| Nhạc nền cho video nhạc | Mô hình sinh âm thanh kết hợp mô hình video. |

## Các lỗi thường gặp khi triển khai

- **Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* nhắm đến nghệ sĩ hay tác phẩm cụ thể.** Bản gốc minh họa bằng yêu cầu mang tên nghệ sĩ nổi tiếng. Dùng bộ lọc để tránh việc biến công cụ thành đường tái tạo chất liệu được bảo hộ.
- **Lặp và trôi sau 30 giây.** Mô hình tự hồi quy có thể lặp vòng. Thử nối chồng đoạn với crossfade hoặc dùng mô hình hỗ trợ cấu trúc dài.
- **Trôi tempo.** Ghim BPM trong mô tả và kiểm lại với `librosa.beat.beat_track`.
- **Lời hát khó hiểu.** Đo riêng độ rõ lời. Có thể cần mô hình chuyên về giọng hát khi lời là nội dung chính.
- **Đầu ra mono.** Một số mô hình sinh mono hoặc stereo giả. Nếu cần stereo, đo và xử lý khôi phục stereo như một bước riêng.

## Đầu ra của bài

Lưu mẫu ở `outputs/skill-music-designer.md` để chọn mô hình, giấy phép, thời lượng, cấu trúc và metadata công bố.

```markdown
---
name: music-designer
description: Chọn mô hình sinh nhạc, cách kiểm giấy phép, độ dài, cấu trúc và metadata phát hành.
version: 1.0.0
phase: 6
lesson: 09
tags: [music-generation, musicgen, stable-audio, suno, licensing]
---

Với mô tả về nhạc không lời hoặc có lời, thời lượng, nghiên cứu hoặc thương mại, thể loại và ngân sách, hãy trả về:
1. Mô hình. MusicGen (ghi cỡ), Stable Audio Open, ACE-Step XL, YuE, Suno v5, Udio v4, ElevenLabs Music, Lyria 3/RealTime hoặc MiniMax Music 2.5. Nêu lý do một câu.
2. Quyền và giấy phép. Ghi điều khoản thương mại, ghi công CC nếu có, giới hạn phi thương mại và quyền với kho tinh chỉnh. Ghi chủ thể nắm quyền và nguồn cấp quyền.
3. Thời lượng và cấu trúc. Một lần sinh, chia khúc và crossfade, inpaint bridge, tách stem để sửa. Lập kế hoạch xử lý trôi cấu trúc sau khoảng 30 giây.
4. Schema prompt. Tông, BPM, thể loại, nhạc cụ, lời nếu sinh giọng hát và thẻ cảm xúc. Hạn chế tên người nổi tiếng và dấu hiệu nhãn hiệu trong prompt.
5. Công bố và metadata. Cân nhắc dấu AudioSeal, thẻ `isAIGenerated` và công bố theo phạm vi áp dụng của EU AI Act hoặc CA SB 942.
Thiết kế bộ lọc yêu cầu nhắm đến người nổi tiếng, kiểm tra giấy phép trước khi dùng trong sản phẩm thu phí, thêm thẻ công bố với sản phẩm giọng hát và kiểm tra điều khoản khi dựa vào stem từ dịch vụ.

Ví dụ đầu vào: “Nhạc nền không lời cho app thiền, cần quyền thương mại, tối đa năm phút.”
Ví dụ đầu ra:
- Mô hình: Chọn dịch vụ hoặc checkpoint có điều khoản cấp phép định rõ quyền thương mại cho trường hợp này. Bản gốc chọn MusicGen-large nhưng trọng số Meta công bố mang CC BY-NC 4.0, nên không lấy MIT của mã làm căn cứ cho sản phẩm thương mại.
- Giấy phép: Ghi điều khoản của đúng phiên bản, bản thu và đầu ra. Xác định ai giữ quyền theo hợp đồng; không suy từ tên giấy phép mã.
- Độ dài: Thử khúc 30 giây và crossfade ba giây. Mười khúc với chín lần nối chồng cho 273 giây, nên cần thêm khúc hoặc chỉnh độ dài để chạm năm phút. Tạo fade nhẹ đầu/cuối.
- Prompt: “Ambient chậm cho thiền, 60 BPM, dây mềm và pad trầm, giọng Rê thứ, không trống.” Cố định BPM, tông và nhạc cụ.
- Công bố: Ghi nhạc sinh bởi AI trong phần credit; metadata lưu công cụ tạo và ngày ISO. Cân nhắc nhúng dấu theo yêu cầu sản phẩm.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/09-music-generation/outputs/skill-music-designer.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` để xem tiến trình hợp âm và mẫu trống tổng quát ở dạng ký hiệu. Có thể nghe thử mẫu tự sinh bằng trình MIDI trong môi trường của mình.
2. **Vừa.** Dùng ví dụ `audiocraft` với bốn mô tả thể loại chung, đoạn dài 10 giây. Đo FAD với tập tham chiếu do bạn tạo hoặc có quyền sử dụng.
3. **Khó.** Tạo ba biến thể âm sắc của cùng một giai điệu bạn tự sáng tác bằng ACE-Step hoặc MusicGen-melody theo bài. Tính độ tương đồng CLAP với từng mô tả.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| FAD | FID cho audio | Khoảng cách Fréchet giữa hai phân phối embedding thật và sinh. |
| Chromagram | Cao độ theo lớp nốt | Vector 12 chiều mỗi khung, dùng điều kiện hóa theo giai điệu. |
| Stem | Track thành phần | Các phần bass, trống, giọng hát hoặc giai điệu tách thành tín hiệu riêng. |
| Inpainting | Sinh lại một đoạn | Che một vùng thời gian rồi sinh nội dung cho vùng đó. |
| CLAP | Embedding âm thanh và chữ | Học tương phản để đo khớp văn bản–âm thanh. |
| EnCodec | Codec thần kinh | MusicGen dùng một cấu hình 32 kHz với bốn codebook. |

## Đọc thêm

- [Copet et al. (2023). MusicGen](https://arxiv.org/abs/2306.05284) · Baseline sinh nhạc tự hồi quy.  
- [Evans et al. (2024). Stable Audio Open](https://arxiv.org/abs/2407.14358) · Latent diffusion cho đoạn âm thanh ngắn.  
- [ACE-Step](https://github.com/ace-step/ACE-Step) · Mô hình công bố cho bài hát dài.  
- [Suno v5 platform docs](https://suno.com) · Thông tin nền tảng Suno.  
- [AudioLDM2](https://arxiv.org/abs/2308.05734) · Diffusion cho nhạc và hiệu ứng âm thanh.  
- [WMG-Suno settlement coverage](https://www.musicbusinessworldwide.com/warner-music-group-settles-with-suno-strikes-first-of-its-kind-deal-with-ai-song-generator/) · Tường thuật dàn xếp WMG–Suno tháng 11/2025.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/voice-cloning-conversion) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/audio-language-models)
