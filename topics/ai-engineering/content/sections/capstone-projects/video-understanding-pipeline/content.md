---
schema: 1
id: video-understanding-pipeline
legacyId: phase-19-capstone-projects/12-video-understanding-pipeline
title: Đường ống hiểu video (Cảnh, Hỏi đáp, Tìm kiếm)
order: 12
numLabel: "12"
durationMin: 1800
type: Capstone
language: Python (đường ống), TypeScript (giao diện)
prereq: Phase 4 (thị giác máy tính), Phase 6 (giọng nói), Phase 7
  (transformers), Phase 11 (kỹ thuật LLM ), Phase 12 (đa phương thức), Phase 17
  (hạ tầng)
summary: "Twelve Labs đã sản phẩm hóa Marengo + Pegasus. VideoDB phát hành API
  CRUD-cho-video. Molmo 2 của AI2 công bố các điểm lưu (checkpoint) VLM mở. Ngữ
  cảnh dài của Gemini xử lý native hàng giờ video. TimeLens-100K đã định nghĩa
  temporal grounding ở quy mô lớn. Đường ống năm 2026 đã ổn định: phân đoạn
  cảnh, chú thích + embedding theo từng cảnh, căn chỉnh bản ghi lời, chỉ mục đa
  vector, và một truy vấn trả lời kèm mốc thời gian (bắt đầu, kết thúc) cùng bản
  xem trước khung hình. Capstone là tiếp nhận 100 giờ, đạt các bộ đánh giá chuẩn
  công khai, và đo ảo giác ở các câu hỏi đếm và câu hỏi hành động."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/12-video-understanding-pipeline/docs/en.md
---

**Phase liên quan:** P4 · P6 · P7 · P11 · P12 · P17

## Vấn đề

Hỏi đáp trên video dài là bài toán đa phương thức ngốn băng thông nhất ở quy mô năm 2026. Gemini 2.5 Pro có thể đọc native một video dài 2 giờ, nhưng việc tiếp nhận 100 giờ video vào một kho văn bản có thể truy vấn vẫn đòi hỏi một chỉ mục ở mức cảnh. Hình dạng production kết hợp phân đoạn cảnh (TransNetV2 hoặc PySceneDetect), chú thích từng cảnh bằng một VLM (Gemini 2.5, Qwen3-VL-Max, hoặc Molmo 2), căn chỉnh bản ghi lời (Whisper-v3-turbo với mốc thời gian từng từ), và một chỉ mục đa vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* lưu chú thích, embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* khung hình, và bản ghi lời song song. Đường ống truy vấn trả lời kèm mốc thời gian (bắt đầu, kết thúc) cùng bản xem trước khung hình.

Các bộ đánh giá chuẩn *(chú thích: bộ bài kiểm tra cố định để so sánh mô hình)* là công khai (ActivityNet-QA, NeXT-GQA) cộng với tập tùy chỉnh 100 truy vấn của riêng bạn. Ảo giác ở các câu hỏi đếm và câu hỏi loại hành động là lớp lỗi được biết là khó; capstone đo nó một cách tường minh.

## Khái niệm

Ba đường ống chạy song song khi tiếp nhận. **Phân đoạn cảnh** cắt video thành các cảnh. **Chú thích VLM** tạo một chú thích cho mỗi cảnh và một embedding khung hình từ một khung khóa. **Căn chỉnh ASR** tạo ra mốc thời gian ở mức từ. Ba luồng được nối với nhau theo (scene_id, khoảng thời gian). Mỗi cảnh nhận ba loại vector trong một chỉ mục đa vector (Qdrant): embedding chú thích, embedding khung khóa, embedding bản ghi lời.

Khi truy vấn, câu hỏi ngôn ngữ tự nhiên bắn tới cả ba vector; các kết quả được hợp nhất với RRF; một bộ chuyển đổi căn chỉnh thời gian (kiểu TimeLens) tinh chỉnh cửa sổ (bắt đầu, kết thúc) trong cảnh đứng đầu. Bộ tổng hợp VLM (Gemini 2.5 Pro hoặc Qwen3-VL-Max) nhận truy vấn + các cảnh đứng đầu + các khung hình đã cắt và trả lời kèm mốc thời gian được trích dẫn và một bản xem trước khung hình.

Phép đo ảo giác rất quan trọng. Các câu hỏi đếm ("có bao nhiêu người bước vào phòng?") và loại hành động ("đầu bếp có rót trước khi khuấy không?") nổi tiếng là không đáng tin. Hãy báo cáo độ chính xác tách riêng khỏi các câu hỏi mô tả.

## Kiến trúc

```
video file / URL
      |
      v
PySceneDetect / TransNetV2  (scene segmentation)
      |
      +--- per-scene keyframe --- VLM caption + frame embedding
      |                            (Gemini 2.5 Pro / Qwen3-VL-Max / Molmo 2)
      |
      +--- audio channel --- Whisper-v3-turbo ASR + word timestamps
      |
      v
multi-vector Qdrant: {caption_emb, keyframe_emb, transcript_emb}
      |
query:
  dense queries against all three -> RRF merge -> top-k scenes
      |
      v
TimeLens / VideoITG temporal grounding (refine start/end within scene)
      |
      v
VLM synth: query + top scenes + frame previews
      |
      v
answer + (start, end) timestamps + frame thumbs + citations
```

## Bộ công cụ

- Phân đoạn cảnh: TransNetV2 (mới nhất 2024-26) hoặc PySceneDetect
- ASR: Whisper-v3-turbo qua faster-whisper với mốc thời gian từng từ
- VLM chú thích + trả lời: Gemini 2.5 Pro hoặc Qwen3-VL-Max hoặc Molmo 2
- Căn chỉnh thời gian: bộ chuyển đổi huấn luyện trên TimeLens-100K hoặc VideoITG
- Chỉ mục: Qdrant với hỗ trợ đa vector (chú thích / khung hình / bản ghi lời)
- Giao diện: Next.js 15 với trình phát video HTML5 và ảnh thu nhỏ cảnh
- Đánh giá: ActivityNet-QA, NeXT-GQA, tập tùy chỉnh 100 câu hỏi gán nhãn thủ công
- Bộ đánh giá chuẩn ảo giác: các tập con đếm và loại hành động với nhãn thủ công

![Sơ đồ minh họa](assets/cf-scene-index.png)

## Xây dựng

1. **Bộ dò tiếp nhận.** Chấp nhận URL YouTube hoặc MP4 cục bộ. Hạ độ phân giải xuống 720p nếu cần. Lưu lại `{video_id, file_path}`.

2. **Phân đoạn cảnh.** Chạy TransNetV2 hoặc PySceneDetect để tạo `[{scene_id, start_ms, end_ms, keyframe_path}]`. Mục tiêu 100 giờ: ~6k-8k cảnh.

3. **Lượt ASR.** Chạy Whisper-v3-turbo trên âm thanh; xuất mốc thời gian từng từ; chia thành các lát bản ghi lời theo từng cảnh.

4. **Chú thích VLM.** Theo từng cảnh, gọi Gemini 2.5 Pro (hoặc Qwen3-VL-Max) với khung khóa và một mẫu chú thích ngắn. Tạo chú thích + embedding khung hình.

5. **Chỉ mục đa vector.** Bộ sưu tập Qdrant với ba vector được đặt tên. Tải trọng: `{video_id, scene_id, start_ms, end_ms, keyframe_url}`.

6. **Truy vấn.** Câu hỏi ngôn ngữ tự nhiên bắn ba truy vấn dày đặc; hợp nhất với hợp nhất xếp hạng nghịch đảo; top-k=5 cảnh.

7. **Căn chỉnh thời gian.** Chạy bộ chuyển đổi kiểu TimeLens trên cảnh đứng đầu để tinh chỉnh cửa sổ (bắt đầu, kết thúc) trong cảnh.

8. **Tổng hợp VLM.** Gọi Gemini 2.5 Pro với truy vấn + các đoạn cảnh top-3 (dưới dạng ảnh hoặc đoạn ngắn) + bản ghi lời. Yêu cầu trích dẫn `(video_id, start_ms, end_ms)`.

9. **Đánh giá.** Chạy ActivityNet-QA và NeXT-GQA. Xây dựng một tập tùy chỉnh 100 truy vấn. Báo cáo độ chính xác tổng thể + phân tách theo lớp (đếm, hành động, mô tả).

## Sử dụng

```
$ video-qa ask --url=https://youtube.com/watch?v=X "how many cars pass the intersection in the first minute?"
[scene]    23 scenes detected
[asr]      transcript complete, 4m12s
[index]    69 vectors written (23 scenes x 3)
[query]    top scene: scene 3 [01:32-01:54], confidence 0.84
[ground]   refined window: [00:12-00:58]
[synth]    gemini 2.5 pro, 1.4s
answer:    5 cars pass the intersection between 00:12 and 00:58.
citations: [scene 3: 00:12-00:58]
          [frame preview at 00:14, 00:27, 00:44, 00:51, 00:57]
```

## Nộp bài

`outputs/skill-video-qa.md` là sản phẩm bàn giao. Được cho một URL YouTube hoặc một video được tải lên, đường ống lập chỉ mục các cảnh và trả lời câu hỏi kèm trích dẫn có mốc thời gian.

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | IoU căn chỉnh thời gian | Giao trên hợp trên tập căn chỉnh giữ lại |
| 20 | Độ chính xác hỏi đáp | NeXT-GQA và 100 truy vấn tùy chỉnh |
| 20 | Thông lượng tiếp nhận | Số giờ video trên mỗi đô la chi ra |
| 20 | Trải nghiệm giao diện và trích dẫn | Liên kết mốc thời gian, dải ảnh thu nhỏ, nhảy tới khung hình |
| 15 | Tỉ lệ ảo giác | Độ chính xác câu đếm và loại hành động tách riêng |
| **100** | | |

## Bài tập

1. Đổi Gemini 2.5 Pro sang Qwen3-VL-Max ở lượt chú thích. Báo cáo độ lệch chất lượng chú thích trên một mẫu 50 cảnh do người chấm điểm.

2. Giảm embedding khung hình theo từng cảnh xuống một vector gộp thay vì đa vector. Đo mức hồi quy trong truy xuất.

3. Xây dựng chế độ "đếm nghiêm ngặt": bộ tổng hợp trích xuất từng đối tượng được đếm kèm một mốc thời gian và người dùng nhấp để xác minh. Đo xem việc xác minh của người dùng có giảm ảo giác không.

4. Đánh giá chi phí tiếp nhận: số giờ video trên mỗi đô la qua ba lựa chọn VLM. Chọn điểm cân bằng tối ưu.

5. Thêm bản ghi lời có phân tách người nói: chạy phân tách người nói pyannote trên âm thanh và nhúng bản ghi lời theo từng người nói. Trình diễn các truy vấn "Alice nói gì về X?".

## Thuật ngữ chính

| Thuật ngữ | Người ta thường nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| Phân đoạn cảnh | "Phát hiện cảnh quay" | Cắt video thành các cảnh tại ranh giới cảnh quay |
| Chỉ mục đa vector | "Chú thích + khung hình + bản ghi lời" | Bộ sưu tập Qdrant với các vector được đặt tên cho từng biểu diễn |
| Căn chỉnh thời gian | "Chính xác là khi nào" | Tinh chỉnh cửa sổ (bắt đầu, kết thúc) cho câu trả lời truy vấn |
| Embedding khung hình | "Biểu diễn thị giác" | Một embedding vector của khung khóa; dùng cho độ tương đồng thị giác của cảnh |
| Hợp nhất RRF | "Hợp nhất xếp hạng nghịch đảo" | Chiến lược hợp nhất nhiều danh sách xếp hạng; một thủ thuật truy xuất lai kinh điển |
| Ảo giác đếm | "Đếm nhầm" | Chế độ thất bại đã biết của VLM ở các câu hỏi "có bao nhiêu X" |
| ActivityNet-QA | "Bộ đánh giá chuẩn Video-QA" | Bộ đánh giá chuẩn độ chính xác hỏi đáp video dài |

## Đọc thêm

- [AI2 Molmo 2](https://allenai.org/blog/molmo2) — các điểm lưu *(chú thích: bản lưu trạng thái để chạy tiếp (checkpoint))* VLM mở
- [TimeLens (CVPR 2026)](https://github.com/TencentARC/TimeLens) — căn chỉnh thời gian ở quy mô lớn
- [Gemini Video ngữ cảnh dài](https://deepmind.google/technologies/gemini) — tài liệu tham chiếu lưu trữ
- [VideoDB](https://videodb.io) — tài liệu tham chiếu API CRUD-cho-video
- [Twelve Labs Marengo + Pegasus](https://www.twelvelabs.io) — tài liệu tham chiếu thương mại
- [TransNetV2](https://github.com/soCzech/TransNetV2) — mô hình phân đoạn cảnh
- [PySceneDetect](https://github.com/Breakthrough/PySceneDetect) — lựa chọn thay thế mở kinh điển
- [ActivityNet-QA](https://arxiv.org/abs/1906.02467) — bộ đánh giá chuẩn tham chiếu

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/llm-observability-dashboard) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/mcp-server-with-registry)
