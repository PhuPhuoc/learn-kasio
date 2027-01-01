---
schema: 1
id: audio-language-whisper-to-af3
legacyId: phase-12-multimodal-ai/19-audio-language-whisper-to-af3
title: "Mô hình âm thanh–ngôn ngữ: từ Whisper đến Audio Flamingo 3"
order: 19
numLabel: "19"
durationMin: 180
type: Thực hành xây dựng
language: Python thuần, log-Mel và khung audio Q-Former
prereq: Phase 06, Bài 03
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/19-audio-language-whisper-to-af3/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/audio-language-whisper-to-af3/code/main.py)

> Whisper (Radford và cộng sự, 12/2022) dùng 680 nghìn giờ lời nói đa ngữ giám sát yếu và transformer encoder–decoder. Chép lời giúp hiểu nội dung câu nói. Nhận dạng nhạc cụ, cảm xúc, sự kiện và nguồn âm cần giữ thêm tín hiệu âm học. SALMONN, Qwen-Audio, LTU và Audio Flamingo 3 phát triển hướng đó.


## Mục tiêu học tập

- Tính log-Mel bằng cửa sổ, FFT, bộ lọc Mel và log.
- So Whisper, BEATs và AF-Whisper theo kiểu âm thanh.
- Dựng Q-Former để query đọc nhiều khung encoder.
- So ASR nối LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* với mô hình đọc đặc trưng audio trực tiếp.

## Bài toán

Transcript có ích cho tìm và tóm tắt lời nói. Nhiều thông tin như người nói, ngữ điệu, âm môi trường và vị trí sự kiện không được lưu trong chữ. Ba đường thiết kế:

1. **Nối tầng:** Whisper chép lời, LLM phân tích transcript. Dễ chạy cho nội dung lời nói sạch.
2. **End-to-end:** Encoder âm thanh đưa token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* trực tiếp cho LLM, giữ tín hiệu ngoài chữ. Cần dữ liệu huấn luyện phù hợp.
3. **Lai:** Hỗ trợ cả chép lời và suy luận qua đặc trưng audio, như Qwen-Audio hay AF3.

## Khái niệm

### Phổ log-Mel

1. Đưa waveform về 16 kHz.
2. Tính STFT với cửa sổ minh họa 25 ms và bước 10 ms.
3. Lấy biên độ hoặc công suất phổ theo cấu hình.
4. Áp ngân hàng bộ lọc thang Mel, ví dụ 80 dải trong 0–8.000 Hz.
5. Dùng log để nén dải động, ví dụ $\log(1+x)$ trong demo.

Đầu ra là ma trận *(chú thích: bảng số xếp theo hàng và cột)* thời gian × số dải. Clip 30 giây ở xấp xỉ 100 khung phổ/giây cho khoảng 3.000 × 80. Số chính xác phụ thuộc padding, chiều dài FFT và việc lấy khung cuối.

### Encoder Whisper

Whisper biến log-Mel thành chuỗi trạng thái theo thời gian. Độ sâu và số dải Mel phụ thuộc biến thể. Decoder ASR sinh chữ bằng cross-attention lên trạng thái encoder. Khi dùng cho LLM âm thanh, có thể đóng băng encoder rồi học cầu nối, sau đó đóng băng hoặc tinh chỉnh LLM theo thiết kế.

### BEATs và bộ mã hóa âm thanh chuyên biệt

Whisper học từ lời nói là chính. BEATs (Chen và cộng sự, 2022) tự giám sát trên AudioSet, nhắm tín hiệu môi trường và âm nhạc. SALMONN ghép Whisper với BEATs. AF-Whisper của Audio Flamingo 3 bắt đầu từ Whisper-large-v3 và tiếp tục học chung lời nói, âm nền và nhạc để lấy ngôn ngữ lẫn âm học từ một encoder.

```mermaid
flowchart TD
    N0["Waveform"]
    N1["Phổ log-Mel"]
    N2["Whisper ASR"]
    N3["Transcript"]
    N4["Encoder âm thanh"]
    N5["Cầu nối audio"]
    N6["LLM trả lời"]
    N0 --> N1
    N1 --> N2
    N1 --> N4
    N2 --> N3
    N4 --> N5
    N3 --> N6
    N5 --> N6
```

### Audio Q-Former

Như BLIP-2, đặt 32 hoặc 64 query học được để đọc các frame encoder. Token query làm đầu vào LLM. Giai đoạn căn chỉnh có thể học riêng cầu nối bằng đối sánh và caption trên AudioCaps/Clotho. Giai đoạn instruction mở LLM hoặc adapter và dùng dữ liệu yêu cầu–đáp án.

### SALMONN, Qwen-Audio, LTU và AF3

- **SALMONN.** Whisper + BEATs + Q-Former + LLaMA, hỗ trợ lý luận từ âm thanh đa dạng. Mốc MMAU minh họa khoảng 0,55.
- **Qwen-Audio.** Dùng nhiều dữ liệu và nhắm nhiều lượt; bài nêu mốc khoảng 0,60.
- **LTU.** Listen, Think, Understand, tập trung vào dữ liệu cần suy luận trên đoạn âm thanh.
- **Audio Flamingo 3 (7/2025).** Qwen2.5-7B, AF-Whisper, adapter nhỏ và hơn một triệu cặp chỉ dẫn theo nguồn. Bài dùng mốc MMAU 0,72 và nêu tăng 3–5 điểm ở một số tác vụ nếu bật suy luận theo yêu cầu.

### Qua transcript và đọc âm trực tiếp

Nối tầng đủ khi tóm tắt nội dung đã nói. Transcript thông thường thiếu tâm trạng thể hiện bằng hòa âm hoặc ngữ điệu, đặc trưng người nói, tiếng môi trường và các dấu hiệu để phân biệt âm thật/tổng hợp. Timestamp ASR giúp giữ mốc lời nói, nhưng không tự tạo nhãn âm khác. End-to-end đọc được tín hiệu để suy luận, còn độ chính xác phụ thuộc dữ liệu, encoder và phép đo.

### Chọn quy trình sản phẩm

ASR → LLM đơn giản, rẻ cho chép lời và nội dung chữ. AF3/Qwen-Audio hoặc pipeline lai hợp phân tích cảm xúc theo ngữ điệu, âm môi trường, chồng lời, phân đoạn người nói và bài hỏi nhiều bước. Cần kiểm riêng các câu cần đặc trưng âm học.

### MMAU

Bộ đo khoảng 10 nghìn cặp audio–QA cho lời nói, nhạc và môi trường, gồm phân loại, thời gian, nhân quả và hỏi đáp mở. Bản gốc so mốc 0,72 ở AF3 và khoảng 0,78 ở model đóng trong thiết lập được dẫn. Dùng cùng tập con và phiên bản để so.

![Log-Mel giữ cả nhịp thời gian và dải tần](assets/19-audio-text-ctc.png)

*Log-Mel giữ cả nhịp thời gian và dải tần*

## Đưa vào sử dụng

`code/main.py` viết cửa sổ, DFT trực tiếp và ngân hàng Mel bằng thư viện chuẩn. Q-Former toy nhận frame encoder và tính Q/K/V, attention rồi N token. Demo so dựa transcript với dùng audio trong ví dụ mô phỏng.

## Đóng gói sản phẩm

`outputs/skill-audio-llm-pipeline-picker.md` nhận yêu cầu chép lời, gắn nhãn âm, cảm xúc, diarization hay phân loại môi trường. Trả pipeline nối tầng, AF3 trực tiếp hoặc cấu hình lai.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/audio-language-whisper-to-af3/outputs/skill-audio-llm-pipeline-picker.md)

## Bài tập

1. Tính chiều log-Mel 30 giây ở 16 kHz, cửa sổ 25 ms, bước 10 ms và 80 dải. So khi đầu vào 48 kHz có và không resample, ghi quy ước biên.
2. Vì sao Whisper yếu hơn trên âm nhạc? Nêu đặc trưng âm học BEATs có thể giữ tốt hơn.
3. So 32 và 64 query. Chọn tác vụ cần 64 và tác vụ 32 đã đủ để tiết kiệm compute.
4. Đọc AF3 mục 4, nêu ba tác vụ audio có thể hưởng lợi từ suy luận theo yêu cầu.
5. Dựng pipeline diarization nhỏ trên audio được phép dùng. Biểu diễn đổi người nói bằng ID và mốc thế nào?

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Log-Mel | Đặc trưng Mel | Ma trận thời gian–tần số theo dải Mel, nén log |
| Audio Q-Former | Bộ nén audio | Query đọc frame encoder thành token cố định |
| Cascaded | ASR rồi LLM | Dùng transcript ở tầng suy luận |
| End-to-end | Audio-LM | Đặc trưng âm trực tiếp vào model |
| BEATs | Encoder AudioSet | Tự giám sát trên nhiều loại âm thanh |
| MMAU | Benchmark suy luận audio | QA cho lời nói, âm nhạc và âm môi trường |
| On-demand thinking | Suy luận theo yêu cầu | Dùng thêm tính toán khi câu hỏi khó |

## Đọc thêm

- [Radford et al. — Whisper (arXiv:2212.04356)](https://arxiv.org/abs/2212.04356)
- [Chu et al. — Qwen-Audio (arXiv:2311.07919)](https://arxiv.org/abs/2311.07919)
- [Goel et al. — Audio Flamingo 3 (arXiv:2507.08128)](https://arxiv.org/abs/2507.08128)
- [Tang et al. — SALMONN (arXiv:2310.13289)](https://arxiv.org/abs/2310.13289)
- [Gong et al. — LTU (arXiv:2305.10790)](https://arxiv.org/abs/2305.10790)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/long-video-million-token) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai) · [Bài sau →](/topics/ai-engineering/sections/multimodal-ai/lessons/omni-models-thinker-talker)
