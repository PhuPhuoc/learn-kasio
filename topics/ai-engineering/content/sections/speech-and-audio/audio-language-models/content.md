---
schema: 1
id: audio-language-models
legacyId: phase-06-speech-and-audio/10-audio-language-models
title: Mô hình âm thanh–ngôn ngữ — Qwen2.5-Omni, Audio Flamingo và GPT-4o Audio
order: 10
numLabel: "10"
durationMin: 45
type: Lý thuyết
language: Python
prereq: Phase 06, bài 04 (ASR), Phase 12, bài 03 (Vision–Language), Phase 07,
  bài 10 theo bản gốc
summary: Một mô hình âm thanh–ngôn ngữ có thể trả lời về tiếng nói, âm thanh môi
  trường và âm nhạc. Khoảng cách giữa mô hình công bố và dịch vụ đóng phụ thuộc
  tập thử, đặc biệt khi phải so nhiều đoạn âm thanh.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/10-audio-language-models/docs/en.md
---

## Vấn đề

Trong năm giây gồm tiếng chó sủa, tiếng người hét “stop!” rồi im lặng, người dùng có thể hỏi bốn dạng khác nhau.

- **Phiên âm.** Người đó nói gì?
- **Suy luận ngữ nghĩa.** Người đó có gặp nguy hiểm không? Cần xét cả tiếng sủa, tiếng hét và khoảng lặng. Tín hiệu có thể chưa đủ để kết luận.
- **Hiểu nhạc.** Nhạc cụ nào đang chơi giai điệu?
- **Truy hồi trong audio dài.** Chỗ nào trong bài giảng 90 phút giải thích gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* descent?

ALM hay LALM nhận câu hỏi và âm thanh rồi tạo câu trả lời bằng ngôn ngữ tự nhiên. ASR thuần chủ yếu trả bản chép lời.

## Khái niệm

```mermaid
flowchart TD
    A["Âm thanh"] --> E["Encoder âm thanh"]
    E --> P["Projector sang chiều embedding"]
    T["Token câu hỏi"] --> M["Ngữ cảnh hỗn hợp"]
    P --> M
    M --> L["LLM decoder"]
    L --> R["Văn bản hoặc decoder tiếng nói"]
```

### Kiến trúc ba phần

1. **Encoder âm thanh.** Ví dụ encoder Whisper, BEATs, CLAP, WavLM hoặc encoder riêng.
2. **Projector.** Lớp tuyến tính hay MLP đổi biểu diễn âm thanh sang không gian embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* của LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*.
3. **LLM.** Decoder họ Llama, Qwen, Gemma hoặc nền khác, nhận token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* chữ xen embedding âm thanh và sinh văn bản.

Có ba giai đoạn huấn luyện điển hình. Đầu tiên đóng băng encoder và LLM, học projector trên cặp phiên âm hoặc caption. Tiếp theo tinh chỉnh toàn bộ hoặc dùng LoRA trên dữ liệu làm theo chỉ dẫn, gồm hỏi đáp, suy luận, hiểu nhạc. Cuối cùng có thể thêm decoder tiếng nói để nhận và trả bằng giọng, như Qwen2.5-Omni và AF3-Chat.

### Bản đồ mô hình trong bài

| Mô hình | Backbone | Encoder âm thanh | Đầu ra | Truy cập hoặc giấy phép theo bài |
| --- | --- | --- | --- | --- |
| Qwen2.5-Omni-7B | Qwen2.5-7B | Riêng + Whisper theo bài | Chữ và tiếng | Apache-2.0 |
| Qwen3-Omni | Qwen3 | Riêng | Chữ và tiếng | Apache-2.0 |
| Audio Flamingo 3 | Qwen2 | AF-CLAP | Chữ | NVIDIA, phi thương mại |
| Audio Flamingo Next | Qwen2 | AF-CLAP v2 | Chữ | NVIDIA, phi thương mại |
| SALMONN | Vicuna | Whisper + BEATs | Chữ | Kiểm tra điều khoản và backbone theo checkpoint |
| LTU / LTU-AS | Llama | CAV-MAE | Chữ | Apache-2.0 theo bài |
| GAMA | Llama | AST + Q-Former | Chữ | Apache-2.0 theo bài |
| Gemini 2.5 Flash/Pro | Gemini | Đóng | Chữ và tiếng theo cấu hình | API |
| GPT-4o Audio | GPT-4o | Đóng | Chữ và tiếng | API |

### Kết quả benchmark

MMAU-Pro dùng khoảng 1.800 câu hỏi–đáp về tiếng nói, âm thanh, nhạc và các tình huống trộn, có nhánh so nhiều đoạn. Bảng dưới ghi mốc mà bài dẫn.

| Mô hình | Tổng | Tiếng nói | Âm thanh | Nhạc | Nhiều đoạn |
| --- | --- | --- | --- | --- | --- |
| Gemini 2.5 Pro | ~60% | 73,4% | 51,9% | 64,9% | ~22% |
| Gemini 2.5 Flash | ~57% | 73,4% | 50,5% | 64,9% | 21,2% |
| GPT-4o Audio | 52,5% | — | — | — | 26,5% |
| Qwen2.5-Omni-7B | 52,2% | 57,4% | 47,6% | 61,5% | ~20% |
| Audio Flamingo 3 | ~54% | — | — | — | — |
| Audio Flamingo Next | Mốc mạnh trên LongAudioBench | — | — | — | — |

Khoảng 20–26% ở cột nhiều đoạn gần mức 25% của đoán đều trong câu hỏi bốn lựa chọn. Đây là lý do đánh giá từng nhánh thay vì suy rộng từ điểm tổng. LongAudioBench và MMAU-Pro đo những yêu cầu khác nhau.

### Ứng dụng phù hợp

- Rà bản ghi tổng đài để tìm phát ngôn công bố bắt buộc.
- Mô tả sự kiện âm thanh cho người khiếm thính ngoài việc chép lời.
- Kiểm duyệt nội dung dựa trên lời nói, sắc thái giọng và bối cảnh nền.
- Chia chương podcast hoặc họp theo chủ đề.
- Tìm trong danh mục nhạc theo dấu hiệu như chuyển giọng ở đoạn B.

### Giới hạn hiện tại trong bài

- Phân tích nhạc lý chi tiết hơn hợp âm.
- Gán đúng người nói trong suy luận kéo dài quá khoảng 10 phút.
- So hoặc đối chiếu nhiều đoạn âm thanh.
- Suy luận streaming thời gian thực khi mô hình chủ yếu xử lý theo lô.

![Ba embedding audio và token chữ cùng được đưa vào ngữ cảnh của LLM sau phép chiếu.](assets/v4-alm-tokens.png)

*Ba embedding audio và token chữ cùng được đưa vào ngữ cảnh của LLM sau phép chiếu.*

## Thực hành

### Bước 1. Hỏi Qwen2.5-Omni

```python
from transformers import AutoModelForCausalLM, AutoProcessor

processor = AutoProcessor.from_pretrained("Qwen/Qwen2.5-Omni-7B")
model = AutoModelForCausalLM.from_pretrained("Qwen/Qwen2.5-Omni-7B", torch_dtype="auto")

audio, sr = load_wav("clip.wav", sr=16000)
messages = [{
    "role": "user",
    "content": [
        {"type": "audio", "audio": audio},
        {"type": "text", "text": "What sounds do you hear, and what's happening?"},
    ],
}]
inputs = processor.apply_chat_template(messages, tokenize=True, return_tensors="pt")
output = model.generate(**inputs, max_new_tokens=200)
print(processor.decode(output[0], skip_special_tokens=True))
```

### Bước 2. Mẫu projector

```python
import torch.nn as nn

class AudioProjector(nn.Module):
    def __init__(self, audio_dim=1280, llm_dim=4096):
        super().__init__()
        self.down = nn.Linear(audio_dim, llm_dim)
        self.act = nn.GELU()
        self.up = nn.Linear(llm_dim, llm_dim)

    def forward(self, audio_features):
        return self.up(self.act(self.down(audio_features)))
```

Projector thường có một đến ba lớp tuyến tính. Giai đoạn 1 học phép nối trên các cặp âm thanh–phiên âm.

### Bước 3. Đánh giá MMAU hoặc LongAudioBench

```python
from datasets import load_dataset
mmau = load_dataset("gamma-lab-umd/MMAU-Pro", split="test")
mcq = mmau.filter(lambda item: len(item["choices"] or []) > 1)

correct = 0
for item in mcq:
    answer = call_model(item["audio_path"], item["question"], item["choices"])
    if answer == item["answer"]:
        correct += 1
print(f"Accuracy: {correct / len(mcq):.3f}")
```

`audio_path` trỏ vào `data.zip` của tập dữ liệu, khoảng 47 GB theo bài. Tải và giải nén dữ liệu được phép dùng trước khi chạy. Vòng exact match chỉ là phép kiểm nhanh, điểm không cùng quy trình với số công bố.

Bộ chấm chính thức dùng tương tự embedding (NV-Embed-v2) cho trắc nghiệm, LLM judge cho câu mở và regex cho yêu cầu làm theo chỉ dẫn. Ghi dự đoán vào cột `model_output` và chạy `evaluate_mmau_pro_comprehensive.py`. Báo riêng từng `category` như speech, sound, music và multi để thấy chỗ thất bại. [Repo MMAU-Pro](https://github.com/sonalkum/MMAUPro)

## Áp dụng

| Tác vụ | Lựa chọn trong bài |
| --- | --- |
| Hỏi đáp audio tự do với mô hình công bố | Qwen2.5-Omni-7B. |
| Audio dài với mô hình công bố | Audio Flamingo Next. |
| Dịch vụ đóng để so | Gemini 2.5 Pro. |
| Tác tử vào và ra bằng giọng | Qwen2.5-Omni hoặc GPT-4o Audio. |
| Suy luận nhạc | Audio Flamingo 3 hoặc 2 với AF-CLAP thiên về nhạc. |
| Rà cuộc gọi | Gemini 2.5 Pro qua API kết hợp RAG tài liệu chính sách. |

## Các lỗi thường gặp

- **Tin quá mức vào xử lý nhiều đoạn.** Nếu cần biết đoạn nào có X, đo trực tiếp bài so sánh trước.
- **Suy giảm với bản ghi dài.** Gán người nói có thể sai sau khoảng 10 phút. Chạy diarization rồi tóm tắt theo đoạn.
- **Sinh nội dung từ im lặng.** Một số hệ dùng encoder kiểu Whisper có thể mắc lỗi tương tự. Dùng VAD khi phù hợp.
- **Chọn mốc đẹp.** Báo cáo có thể chỉ nêu nhóm tốt nhất. Đo riêng nhánh multi-audio MMAU-Pro.

## Đầu ra của bài

Lưu tại `outputs/skill-alm-picker.md` để chọn hệ, nhóm benchmark và đầu ra chữ hay tiếng.

```markdown
---
name: alm-picker
description: Chọn mô hình âm thanh–ngôn ngữ, nhóm benchmark, phương thức đầu ra và điều kiện chuyển phương án.
version: 1.0.0
phase: 6
lesson: 10
tags: [alm, lalm, qwen-omni, audio-flamingo, gemini-audio, mmau]
---

Với loại tín hiệu (tiếng nói, âm thanh, nhạc, nhiều đoạn hay audio dài), cách trả kết quả, độ trễ và giấy phép, hãy trả về:
1. Mô hình. Qwen2.5-Omni-7B, Qwen3-Omni, SALMONN, Audio Flamingo 3, AF-Next, LTU, GAMA, Gemini 2.5 Pro hoặc GPT-4o Audio. Nêu lý do một câu.
2. Nhánh benchmark. Chọn speech, sound, music hoặc multi-audio trong MMAU-Pro, LongAudioBench, AudioCaps hay ClothoAQA theo tác vụ.
3. Đầu ra. Chữ hoặc chữ và tiếng (Qwen-Omni, GPT-4o Audio). Tính ngân sách thêm cho speech decoder nếu cần.
4. Kiểm soát. Khi điểm nhiều đoạn dưới 30%, tránh dùng kết quả so đoạn để tự quyết định. Với audio trên 10 phút, thử diarization trước.
5. Chuyển hướng. Ưu tiên Whisper cho phiên âm, BEATs cho phân loại hoặc pyannote cho diarization khi mô hình chuyên trách phù hợp hơn.
Với so sánh nhiều đoạn, đo độc lập trên nhánh multi-audio và lấy mốc lớn hơn 40% như tiêu chí ví dụ. Kiểm chứng lại mốc nhà cung cấp trên tập đích.

Ví dụ đầu vào: “Rà cuộc gọi ngân hàng dài 10 phút để xác định nhân viên có đọc phần công bố bắt buộc hay không.”
Ví dụ đầu ra:
- Mô hình: Whisper-large-v3-turbo chép lời, Gemini 2.5 Pro qua API đối chiếu nội dung công bố trên transcript.
- Benchmark: nhánh speech của MMAU-Pro (73,4% với Gemini 2.5 Pro theo bài) và tập chuẩn 50 cuộc gọi của đơn vị.
- Đầu ra: văn bản.
- Kiểm soát: pyannote 3.1 tách người nói trước, gửi phân đoạn riêng và ghi điểm tự tin theo cuộc.
- Chuyển hướng: một cuộc thiếu công bố đi vào hàng kiểm tra của người phụ trách thay vì xử lý tự động.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/06-speech-and-audio/10-audio-language-models/outputs/skill-alm-picker.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py` để xem projector đơn giản và định tuyến giả lập từ embedding âm thanh cùng token chữ sang token đầu ra.
2. **Vừa.** Đo Qwen2.5-Omni-7B trên 100 câu MMAU-Pro thuộc nhánh tiếng nói và đối chiếu mốc của bài báo.
3. **Khó.** Ghép encoder BEATs, projector hai tầng và Llama-3.2-1B đóng băng để tạo caption. Chỉ tinh chỉnh projector trên AudioCaps và so với SALMONN trên Clotho-AQA.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| LALM | LLM nhận âm thanh | Encoder âm thanh, projector và LLM decoder. |
| Projector | Bộ nối | MLP nhỏ ánh xạ đặc trưng âm thanh vào embedding LLM. |
| MMAU | Benchmark hỏi đáp | Kho khoảng 10.000 cặp hỏi đáp về tiếng nói, âm thanh và nhạc. |
| MMAU-Pro | Bản đánh giá khó hơn | Khoảng 1.800 câu, gồm suy luận và nhiều đoạn. |
| LongAudioBench | Đánh giá audio dài | Đoạn nhiều phút với truy vấn ngữ nghĩa. |
| Voice-in/voice-out | Nhập xuất tiếng nói | Hệ nhận tiếng nói và có đầu phát tiếng nói. |

## Đọc thêm

- [Chu et al. (2024). Qwen2-Audio](https://arxiv.org/abs/2407.10759) · Kiến trúc Qwen2-Audio.  
- [Alibaba (2025). Qwen2.5-Omni](https://huggingface.co/Qwen/Qwen2.5-Omni-7B) · Qwen2.5-Omni hỗ trợ vào và ra bằng giọng.  
- [NVIDIA (2025). Audio Flamingo 3](https://arxiv.org/abs/2507.08128) · Audio Flamingo 3 cho âm thanh dài.  
- [NVIDIA (2026). Audio Flamingo Next](https://arxiv.org/abs/2604.10905) · Kết quả LongAudioBench của Audio Flamingo Next.  
- [Tang et al. (2023). SALMONN](https://arxiv.org/abs/2310.13289) · Kiến trúc SALMONN hai encoder.  
- [MMAU-Pro leaderboard](https://sonalkum.github.io/mmau-pro/) · Bảng kết quả MMAU-Pro.

---

[← Bài trước](/topics/ai-engineering/sections/speech-and-audio/lessons/music-generation) · [Mục lục Phase 06](/topics/ai-engineering/sections/speech-and-audio) · [Bài sau →](/topics/ai-engineering/sections/speech-and-audio/lessons/real-time-audio-processing)
