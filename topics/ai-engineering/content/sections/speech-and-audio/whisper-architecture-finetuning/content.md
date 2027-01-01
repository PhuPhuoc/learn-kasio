---
schema: 1
id: whisper-architecture-finetuning
legacyId: phase-06-speech-and-audio/05-whisper-architecture-finetuning
title: Whisper — Kiến trúc và tinh chỉnh
order: 5
numLabel: "05"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 06, bài 04 (ASR), Phase 05, bài 10 (Attention), Phase 07, bài 05
  (Transformer đầy đủ)
summary: Whisper là transformer encoder–decoder chạy trên cửa sổ âm thanh 30
  giây. Công trình gốc dùng 680.000 giờ cặp âm thanh–văn bản giám sát yếu và hỗ
  trợ nhiều tác vụ, nhiều ngôn ngữ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/05-whisper-architecture-finetuning/docs/en.md
---

## Vấn đề

OpenAI phát hành Whisper tháng 9/2022. Người dùng có thể đưa đoạn âm thanh vào để nhận văn bản trên khoảng 99 ngôn ngữ. Khả năng chịu nhiễu và tùy chọn chạy trên laptop khiến Whisper trở thành baseline phổ biến cho podcast, trợ lý giọng nói và phụ đề. Đến năm 2024, họ mô hình đã có Large-v3 và Turbo.

Thay đổi miền vẫn làm chất lượng suy giảm. Thuật ngữ, giọng địa phương, tên riêng, đoạn quá ngắn hoặc im lặng đều có thể gây lỗi. Bài tập trung vào ba việc: hiểu kiến trúc, đưa âm thanh dài hoặc streaming vào đúng cách và xác định khi nào cần tinh chỉnh.

## Khái niệm

```mermaid
flowchart TD
    A["Âm thanh mono 16 kHz"] --> F["Log-mel cho cửa sổ 30 giây"]
    F --> E["Tích chập và encoder"]
    P["Token ngôn ngữ và tác vụ"] --> D["Decoder tự hồi quy"]
    E --> D
    D --> O["Token văn bản và timestamp tùy chọn"]
```

**Kiến trúc.** Transformer encoder–decoder chuẩn.

- **Đầu vào.** Log-mel 30 giây với bước 10 ms cho 3.000 khung. Các phiên bản cũ thường có 80 ô mel, Large-v3 và Turbo dùng 128. Khúc ngắn được đệm theo pipeline, khúc dài chia thành các cửa sổ.
- **Encoder.** Tích chập giảm mẫu với stride 2, tiếp đến $N$ khối transformer. Large-v3 có 32 tầng, 1.280 chiều và 20 đầu attention.
- **Decoder.** Các khối transformer dùng self-attention nhân quả và cross-attention tới encoder. Large-v3 có 32 tầng decoder; Turbo dùng 4 tầng.
- **Đầu ra.** Token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* BPE. Bản gốc lấy 51.865 mục từ vựng làm mốc; kích thước cụ thể tùy biến thể.

Large-v3 có khoảng 1,55 tỉ tham số. Bài gốc nêu Turbo giảm độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* tới khoảng 8 lần trong so sánh được dẫn, với mức suy giảm WER nhỏ. [Thẻ mô hình Whisper Large-v3 của OpenAI](https://huggingface.co/openai/whisper-large-v3)

**Tiền tố điều khiển.** Token đặc biệt trong prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* của decoder xác định ngôn ngữ và tác vụ:

```
<|startoftranscript|><|en|><|transcribe|><|notimestamps|> Hello world.<|endoftext|>
```

- `<|en|>` chỉ tiếng Anh trong âm thanh. Có thể bỏ thẻ để mô hình tự phát hiện ngôn ngữ.
- `<|transcribe|>` chép lời sang văn bản cùng ngôn ngữ. `<|translate|>` dịch sang tiếng Anh.
- `<|notimestamps|>` bỏ sinh token timestamp. Timestamp cấp từ có thể cần căn chỉnh thêm.

Đổi `<|en|>` thành `<|fr|>` để báo âm thanh tiếng Pháp khi phiên âm. Cùng một mô hình được điều khiển bằng tiền tố khác nhau.

**Cửa sổ 30 giây.** Bản ghi dài cần chia và ghép kết quả. Whisper gốc xử lý cửa sổ, còn WhisperX, Whisper-Streaming và faster-whisper cung cấp các chiến lược và runtime cho những nhu cầu khác nhau.

**Chuẩn hóa log-mel.** Bản gốc mô tả chuẩn hóa theo mean/std. Mã Whisper thực tế tính công suất mel rồi log10, giới hạn dải động theo mức đỉnh và biến đổi tuyến tính. Gọi `whisper.audio.log_mel_spectrogram` hoặc processor tương ứng với checkpoint. [Mã xử lý âm thanh của Whisper](https://github.com/openai/whisper/blob/main/whisper/audio.py)

### Các biến thể

| Biến thể | Tham số | Mốc tốc độ A100 trong bài | WER LibriSpeech clean trong bài |
| --- | --- | --- | --- |
| Tiny | 39 triệu | 1× thời gian thực | 5,4% |
| Base | 74 triệu | 1× | 4,1% |
| Small | 244 triệu | 1× | 3,0% |
| Medium | 769 triệu | 1× | 2,7% |
| Large-v3 | 1,55 tỉ | 2× | 1,8% |
| Large-v3-turbo | 809 triệu | 8× | 1,58% |
| Whisper-Streaming (2024) | 1,55 tỉ ở cấu hình nêu | Streaming | 2,0% |

### Tinh chỉnh

1. Thu 10–100 giờ âm thanh đúng miền kèm bản chép đã căn chỉnh.
2. Dùng `transformers.Seq2SeqTrainer`. Khi đánh giá bằng văn bản sinh, cấu hình sinh đầu ra của trainer, thường là `predict_with_generate=True`.
3. Có thể gắn LoRA vào `q_proj`, `k_proj`, `v_proj`. Bản gốc nêu mốc giảm bộ nhớ khoảng bốn lần với chênh lệch WER nhỏ trong một thiết lập.
4. Với dưới 10 giờ dữ liệu, thử đông cứng encoder và chỉ tinh chỉnh decoder.
5. Giữ tokenizer *(chú thích: công cụ chia văn bản thành token)* và tiền tố của Whisper.

Bài gốc minh họa WER đọc chính tả y khoa giảm từ 12% xuống 4,5% với Medium và 20 giờ dữ liệu. Ví dụ tiếng Iceland với Turbo và bốn giờ dữ liệu nêu mốc từ 18% xuống 6%. Đây là ví dụ theo miền, không phải kết quả mặc định.

![Vùng attention minh họa dịch sang phải khi decoder tiến qua các token của phát ngôn.](assets/sp-asr-attention.png)

*Vùng attention minh họa dịch sang phải khi decoder tiến qua các token của phát ngôn.*

## Thực hành

### Bước 1. Chạy Whisper có sẵn

```python
import whisper
model = whisper.load_model("large-v3-turbo")
result = model.transcribe(
    "clip.wav",
    language="en",
    task="transcribe",
    temperature=0.0,
    condition_on_previous_text=False,  # prevents runaway repetition
)
print(result["text"])
for seg in result["segments"]:
    print(f"[{seg['start']:.2f}–{seg['end']:.2f}] {seg['text']}")
```

Bài đề xuất thử `temperature=0.0` để dùng một mức giải mã, thay vì chuỗi dự phòng 0,0 → 0,2 → 0,4…, `condition_on_previous_text=False` để tránh lan lỗi giữa cửa sổ và `no_speech_threshold=0.6` để nhận diện trường hợp im lặng.

### Bước 2. Chia khúc bản ghi dài

```python
# whisperx is the 2026 reference for long-form with word-level timestamps
import whisperx
model = whisperx.load_model("large-v3-turbo", device="cuda", compute_type="float16")
segments = model.transcribe("1hour.mp3", batch_size=16, chunk_size=30)
```

WhisperX kết hợp VAD, căn chỉnh từ theo wav2vec 2.0 và phân đoạn người nói với `pyannote.audio`. Các thành phần tùy thuộc mô hình và cấu hình ngôn ngữ.

### Bước 3. Tinh chỉnh bằng LoRA

```python
from transformers import WhisperForConditionalGeneration, WhisperProcessor
from peft import LoraConfig, get_peft_model

model = WhisperForConditionalGeneration.from_pretrained("openai/whisper-large-v3-turbo")
lora = LoraConfig(
    r=16, lora_alpha=32, target_modules=["q_proj", "v_proj"],
    lora_dropout=0.1, bias="none", task_type="SEQ_2_SEQ_LM",
)
model = get_peft_model(model, lora)
# model.print_trainable_parameters()  -> ~3M trainable / 809M total
```

Chạy vòng học Trainer, lưu checkpoint mỗi 1.000 bước trong cấu hình minh họa và tính WER trên tập giữ lại.

### Bước 4. Xem từng tầng học gì

```python
# Grab cross-attention weights during decode to see what the decoder attends to.
with torch.inference_mode():
    out = model.generate(
        input_features=features,
        return_dict_in_generate=True,
        output_attentions=True,
    )
# out.cross_attentions: layer × head × step × src_len
```

Vẽ trọng số cross-attention thành heatmap. Một dải gần đường chéo cho thấy khi decoder tiến qua token, trọng tâm có thể tiến theo khung nguồn. Đây là trực giác hữu ích để đọc căn chỉnh, còn timestamp có thể dựa trên thêm token thời gian hoặc forced alignment.

## Áp dụng

| Tình huống | Lựa chọn trong bài |
| --- | --- |
| Tiếng Anh ngoại tuyến | Large-v3-turbo qua `whisperx`. |
| Di động và thiết bị biên | Whisper-Tiny int8 hoặc Moonshine. |
| Bản ghi dài đa ngôn ngữ | Large-v3 qua `whisperx` cùng diarization. |
| Ngôn ngữ ít dữ liệu | Tinh chỉnh Medium hoặc Turbo với LoRA. |
| Streaming cỡ 2 giây | Whisper-Streaming hoặc Parakeet-TDT. |
| Timestamp tới từng từ | WhisperX với forced alignment qua wav2vec 2.0. |

`faster-whisper` dùng CTranslate2 cho suy luận CPU/GPU. Bài nêu mốc tăng tốc khoảng bốn lần so với bản gốc ở cấu hình so sánh tương ứng.

## Các lỗi thường gặp khi triển khai

- **Sinh chữ trong im lặng.** Dữ liệu caption có thể khiến mô hình dự đoán câu như “Thanks for watching!” khi tín hiệu không rõ. Dùng VAD và đo tỉ lệ lỗi trên đoạn im lặng.
- **Lỗi nối tiếp qua `condition_on_previous_text`.** Một câu sai đi vào ngữ cảnh cửa sổ tiếp theo. Thử `False` khi không cần nối mạch giữa khúc.
- **Đệm đoạn ngắn.** Hai giây âm thanh đệm tới 30 giây có nhiều vùng lặng. Dùng VAD hoặc cấu hình đệm của runtime nếu hỗ trợ.
- **Sai thống kê mel.** Dùng đúng hàm, số ô và chuẩn hóa của Whisper. Mel do một pipeline khác tạo có thể cho kết quả rất kém.

## Đầu ra của bài

Lưu mẫu ở `outputs/skill-whisper-tuner.md` để thiết kế pipeline suy luận hay tinh chỉnh theo miền.

```markdown
---
name: whisper-tuner
description: Thiết kế pipeline suy luận hoặc tinh chỉnh Whisper theo ngôn ngữ, miền và độ trễ.
version: 1.0.0
phase: 6
lesson: 05
tags: [audio, whisper, asr, fine-tuning, lora]
---

Với ngôn ngữ, miền, phân bố độ dài đoạn, ngân sách độ trễ, phần cứng và chất lượng/số giờ dữ liệu, hãy trả về:
1. Biến thể. Tiny, Base, Small, Medium, Large-v3 hay Turbo, cùng lý do.
2. Runtime. Whisper gốc, faster-whisper, whisperx hay whisper-streaming, cùng lý do.
3. Tinh chỉnh. Cả mô hình hay LoRA (r, target_modules), đông cứng encoder hay không, số epoch.
4. Điều kiện suy luận. VAD Silero hoặc cơ chế Whisper, `temperature=0`, `condition_on_previous_text=False` và ngưỡng không tiếng nói.
5. Đánh giá. WER đích trên miền, chuẩn hóa văn bản và tỉ lệ sinh chữ trên đoạn im lặng.
Dùng VAD khi đầu vào tùy ý. Nếu cần bật `condition_on_previous_text=True` cho bản ghi nhiều khúc, thêm kiểm soát lỗi tái diễn. Giữ tokenizer và pipeline mel của Whisper.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/05-whisper-architecture-finetuning/outputs/skill-whisper-tuner.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` để tách token một prompt kiểu Whisper, tính kích thước khi giải mã và in lịch chia khúc cho bản ghi 10 phút.
2. **Vừa.** Cài `faster-whisper`, chép một podcast 10 phút và so WER với bản chép tay. Thử tự phát hiện ngôn ngữ và ép `language="en"`. Trong API faster-whisper, mặc định `language=None` dùng nhận diện tự động.
3. **Khó.** Dùng Hugging Face `datasets` chọn ngôn ngữ Whisper khó nhận như Urdu. Tinh chỉnh Medium bằng LoRA hai epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* trên hai giờ dữ liệu, rồi báo chênh lệch WER.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Cửa sổ 30 giây | Giới hạn một lần mã hóa | Âm thanh dài hơn cần chia khúc. |
| SOT | Start-of-transcript | Token mở đầu prompt decoder. |
| Token timestamp | Căn chỉnh thời gian | Mỗi mốc cách 0,02 giây là một token riêng trong từ vựng. |
| Turbo | Biến thể nhanh | Rút còn bốn tầng decoder và đánh đổi nhỏ về chất lượng tùy tập. |
| WhisperX | Xử lý bản ghi dài | Ghép VAD, Whisper, căn chỉnh và diarization. |
| LoRA | Tinh chỉnh tiết kiệm | Gắn ma trận hạng thấp, cập nhật một phần nhỏ tham số. |
| Ảo giác | Sinh chữ thiếu căn cứ | Mô hình phát câu trôi chảy dù đoạn nhiễu hoặc không có lời. |

## Đọc thêm

- [Radford et al. (2022). Whisper paper](https://arxiv.org/abs/2212.04356) · Kiến trúc và cách huấn luyện Whisper gốc.  
- [OpenAI (2024). Whisper Large-v3-turbo release](https://github.com/openai/whisper/discussions/2363) · Bản Turbo, decoder bốn tầng và mốc tăng tốc.  
- [Bain et al. (2023). WhisperX](https://arxiv.org/abs/2303.00747) · Bản ghi dài, căn chỉnh từ và phân đoạn người nói.  
- [Systran — faster-whisper repo](https://github.com/SYSTRAN/faster-whisper) · Runtime dựa trên CTranslate2.  
- [HuggingFace — Whisper fine-tune tutorial](https://huggingface.co/blog/fine-tune-whisper) · Hướng dẫn tinh chỉnh Whisper.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/speech-recognition-asr) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/speaker-recognition-verification)
