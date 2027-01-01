---
schema: 1
id: multimodal-document-qa
legacyId: phase-19-capstone-projects/04-multimodal-document-qa
title: Hỏi đáp tài liệu đa phương thức — PDF ưu tiên thị giác, bảng biểu, biểu
  đồ (Capstone)
order: 4
numLabel: "04"
durationMin: 1800
type: Capstone
language: Python (pipeline), TypeScript (UI trình xem)
prereq: Phase 4 (thị giác máy tính), Phase 5 (NLP), Phase 7 (transformer ),
  Phase 11 (kỹ thuật LLM ), Phase 12 (đa phương thức), Phase 17 (hạ tầng)
summary: Đến năm 2026, biên giới của hỏi đáp tài liệu đã dịch chuyển khỏi hướng
  OCR-rồi-văn-bản sang hướng tương tác muộn (late interaction) ưu tiên thị giác.
  ColPali, ColQwen2.5, và ColQwen3-omni coi mỗi trang PDF là một hình ảnh, sinh
  embedding đa vector tương tác muộn, và để truy vấn chú ý trực tiếp vào các
  mảng ảnh (patch). Trên báo cáo 10-K tài chính, bài báo khoa học, và ghi chú
  viết tay, mẫu hình này vượt hướng OCR-trước-một-khoảng-lớn. Hãy xây pipeline
  đầu-cuối trên 10k trang và công bố so sánh đặt cạnh nhau với hướng
  OCR-then-text.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/04-multimodal-document-qa/docs/en.md
---

**Phase liên quan:** P4 · P5 · P7 · P11 · P12 · P17

## Bài toán

Các doanh nghiệp ngồi trên những tệp PDF mà pipeline OCR làm hỏng: báo cáo 10-K quét có bảng bị xoay, bài báo khoa học dày đặc phương trình, biểu đồ chỉ có nghĩa khi nhìn dưới dạng ảnh, chú thích viết tay. Coi chúng theo hướng văn bản trước nghĩa là mất đi nửa tín hiệu. Câu trả lời năm 2026 là truy xuất đa vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* tương tác muộn trên ảnh trang thô. ColPali (Illuin Tech) giới thiệu phương pháp này; ColQwen2.5-v0.2 và ColQwen3-omni đẩy độ chính xác lên. Trên ViDoRe v3, truy xuất ưu tiên thị giác điểm cao hơn hướng OCR-then-text với khoảng cách có ý nghĩa — và khoảng cách nới rộng ra trên biểu đồ, bảng biểu, và chữ viết tay.

Sự đánh đổi là lưu trữ và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*. Một embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* ColQwen là ~2048 vector mảng ảnh mỗi trang, chứ không phải một vector 1024 chiều duy nhất. Lưu trữ thô phình to. DocPruner (2026) giảm 50% mà không có mất mát độ chính xác đo được. Bạn sẽ lập chỉ mục 10k trang, đo nDCG@5 trên ViDoRe v3, phục vụ câu trả lời dưới 2 giây, và so sánh trực tiếp với baseline OCR-then-text.

## Khái niệm

Tương tác muộn nghĩa là mỗi token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* truy vấn chấm điểm với mỗi token mảng ảnh, và điểm lớn nhất cho mỗi token truy vấn được cộng lại. Bạn có được khớp nối chi tiết mà không cần một vector gộp duy nhất. Một chỉ mục đa vector (Vespa, Qdrant multi-vector, hoặc AstraDB) lưu các embedding theo từng mảng ảnh và chạy MaxSim lúc truy xuất.

Bộ trả lời là một model thị giác-ngôn ngữ nhận truy vấn cộng top-k trang đã truy xuất dưới dạng ảnh và viết câu trả lời kèm vùng bằng chứng (hộp bao hoặc tham chiếu trang). Qwen3-VL-30B, Gemini 2.5 Pro, và InternVL3 là lựa chọn tiên phong năm 2026. Với phương trình và ký hiệu khoa học, một đường dự phòng OCR (Nougat, dots.ocr) được ghép vào như một kênh văn bản tuỳ chọn.

Đánh giá là một ma trận *(chú thích: bảng số xếp theo hàng và cột)* hai chiều. Một trục: loại nội dung (đoạn văn bản thường, bảng đặc, biểu đồ cột/đường, ghi chú viết tay, phương trình). Trục kia: cách tiếp cận truy xuất (tương tác muộn ưu tiên thị giác so với OCR-then-text so với kết hợp). Mỗi ô nhận nDCG@5 và độ chính xác câu trả lời. Báo cáo là sản phẩm bàn giao.

## Kiến trúc

```
PDFs -> page renderer (PyMuPDF, 180 DPI)
           |
           v
  ColQwen2.5-v0.2 embed (multi-vector per page, ~2048 patches)
           |
           +------> DocPruner 50% compression
           |
           v
   multi-vector index (Vespa or Qdrant multi-vector)
           |
query ----+----> retrieve top-k pages (MaxSim)
           |
           v
  VLM answerer: Qwen3-VL-30B | Gemini 2.5 Pro | InternVL3
    inputs: query + top-k page images + optional OCR text
           |
           v
  answer with cited page numbers + evidence regions
           |
           v
  Streamlit / Next.js viewer: highlighted boxes on source page
```

## Ngăn xếp công nghệ

- Hiển thị trang: PyMuPDF (fitz) ở 180 DPI, chuẩn hoá hướng dọc
- Model tương tác muộn: ColQwen2.5-v0.2 hoặc ColQwen3-omni (nhóm vidore trên Hugging Face)
- Chỉ mục: Vespa với trường đa vector, hoặc Qdrant multi-vector, hoặc AstraDB với MaxSim
- Cắt tỉa: chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* DocPruner 2026 (giữ các mảng ảnh phương sai cao, nén 50% với mất mát độ chính xác < 0,5%)
- Dự phòng OCR (phương trình / bảng đặc): dots.ocr hoặc Nougat
- Bộ trả lời VLM: Qwen3-VL-30B tự lưu trữ hoặc Gemini 2.5 Pro dạng dịch vụ; InternVL3 làm dự phòng
- Đánh giá: bộ đánh giá chuẩn ViDoRe v3, M3DocVQA cho suy luận đa trang
- UI trình xem: Next.js 15 với lớp phủ canvas cho vùng bằng chứng

![Sơ đồ minh họa](assets/ce-late-interaction.png)

## Xây dựng

1. **Nạp dữ liệu.** Duyệt một kho 10k trang PDF gồm 10-K, bài báo khoa học, và tài liệu quét. Hiển thị mỗi trang thành PNG 1536x2048. Lưu `{doc_id, page_num, image_path}`.

2. **Sinh embedding.** Chạy ColQwen2.5-v0.2 trên ảnh mỗi trang. Đầu ra có dạng ~2048 embedding mảng ảnh với chiều 128. Áp DocPruner để giữ nửa tín hiệu cao nhất. Ghi vào trường đa vector của Vespa hoặc Qdrant multi-vector.

3. **Truy vấn.** Với mỗi truy vấn đến, sinh embedding bằng tháp truy vấn (embedding mức token). Chạy MaxSim trên chỉ mục: với mỗi token truy vấn, lấy tích vô hướng lớn nhất trên các embedding mảng ảnh của trang, rồi cộng lại. Trả về top-k trang.

4. **Tổng hợp.** Gọi Qwen3-VL-30B với truy vấn và ảnh top-5 trang. Prompt: "Answer using only the supplied pages. Cite each claim by (doc_id, page) and name the region (figure, table, paragraph)."

5. **Vùng bằng chứng.** Hậu xử lý câu trả lời để trích các vùng được trích dẫn. Nếu VLM phát ra hộp bao (Qwen3-VL có làm), vẽ chúng thành lớp phủ trong trình xem.

6. **Dự phòng OCR.** Với các trang được xác định là đặc phương trình (theo phương pháp heuristic trên phương sai ảnh), chạy Nougat hoặc dots.ocr và truyền văn bản OCR như một kênh bổ sung cạnh ảnh.

7. **Đánh giá.** Chạy ViDoRe v3 (nDCG@5 cho truy xuất) và M3DocVQA (độ chính xác hỏi đáp đa trang). Cũng chạy pipeline OCR-then-text trên cùng kho với cùng bộ tổng hợp. Tạo ma trận loại nội dung × cách tiếp cận.

8. **UI.** Nguyên mẫu Streamlit trước; trình xem sản xuất Next.js 15 với lớp phủ vùng bằng chứng theo từng trang.

## Cách dùng

```
$ doc-qa ask "what was the 2024 operating margin change for segment EMEA?"
[retrieve]   top-5 pages in 320ms (ColQwen2.5, MaxSim, Vespa)
[synth]      qwen3-vl-30b, 1.4s, cited (form-10k-2024, p. 88) + (..., p. 92)
answer:
  EMEA operating margin moved from 18.2% to 16.8%, a 140bp decline.
  cited: 10-K-2024.pdf p.88 (Table 4, Segment Operating Margin)
         10-K-2024.pdf p.92 (MD&A, Operating Performance)
[viewer]     open with highlighted bounding boxes overlaid on p.88 Table 4
```

## Bàn giao

`outputs/skill-doc-qa.md` mô tả sản phẩm bàn giao: một hệ thống hỏi đáp tài liệu đa phương thức ưu tiên thị giác, được tinh chỉnh cho một kho tài liệu cụ thể và đánh giá so với baseline OCR-then-text trên ViDoRe v3.

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | Độ chính xác ViDoRe v3 / M3DocVQA | Số liệu bộ đánh giá chuẩn so với baseline OCR-text và bảng xếp hạng công bố |
| 20 | Neo vùng bằng chứng | Phần vùng được trích dẫn thực sự chứa đoạn trả lời |
| 20 | Kỹ thuật lưu trữ và độ trễ | Tỉ lệ nén DocPruner, p95 của chỉ mục, p95 của câu trả lời |
| 20 | Suy luận đa trang | Độ chính xác trên tập 100 câu hỏi đa trang được gán nhãn thủ công |
| 15 | UX kiểm tra nguồn | Độ rõ ràng của trình xem, độ trung thực của lớp phủ, công cụ so sánh cạnh nhau |
| **100** | | |

## Bài tập

1. Đo ColQwen2.5-v0.2 so với ColQwen3-omni trên cùng kho. Trang nào một model làm đúng còn model kia bỏ sót? Thêm thẻ "content class" vào chỉ mục để định tuyến theo loại.

2. Cắt tỉa embedding mạnh tay (75%, 90%). Tìm vách nén: điểm mà nDCG@5 trên ViDoRe rơi xuống dưới baseline OCR.

3. Xây một hệ kết hợp: chạy OCR-then-text và ColQwen song song, trộn bằng RRF, xếp hạng lại bằng cross-encoder. Hệ kết hợp có thắng cả hai khi chạy riêng không? Nó giúp nhiều nhất ở đâu?

4. Đổi Qwen3-VL-30B sang một VLM nhỏ hơn (Qwen2.5-VL-7B). Đo đường cong độ chính xác trên mỗi đô-la.

5. Thêm hỗ trợ ghi chú viết tay. Hiển thị kho chữ viết tay, sinh embedding bằng ColQwen, đo truy xuất. So sánh với một pipeline OCR chữ viết tay.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Thực chất nghĩa là gì |
|------|-----------------|------------------------|
| Tương tác muộn | "Truy xuất kiểu ColPali" | Token truy vấn chấm điểm độc lập với các mảng ảnh trang; MaxSim tổng hợp lại |
| Đa vector | "Embedding theo mảng ảnh" | Mỗi tài liệu có nhiều vector, chứ không phải một vector gộp |
| MaxSim | "Chấm điểm tương tác muộn" | Với mỗi token truy vấn, lấy độ tương đồng lớn nhất trên các vector tài liệu; cộng lại |
| DocPruner | "Nén mảng ảnh" | Kỹ thuật cắt tỉa năm 2026 giữ 50% mảng ảnh với mất mát độ chính xác không đáng kể |
| ViDoRe v3 | "Bộ đánh giá chuẩn truy xuất tài liệu" | Tiêu chuẩn năm 2026 để đo truy xuất tài liệu thị giác |
| Vùng bằng chứng | "Hộp bao được trích dẫn" | Một hộp bao trên trang nguồn định vị đoạn trả lời |
| Dự phòng OCR | "Kênh phương trình" | Pipeline văn bản dùng song song với thị giác cho các trang nhiều phương trình hoặc bảng |

## Đọc thêm

- [Kho ColPali (Illuin Tech)](https://github.com/illuin-tech/colpali) — tham chiếu truy xuất tài liệu tương tác muộn
- [Bài báo ColPali (arXiv:2407.01449)](https://arxiv.org/abs/2407.01449) — bài báo phương pháp nền tảng
- [Dòng ColQwen trên Hugging Face](https://huggingface.co/vidore) — các checkpoint sẵn sàng cho sản xuất
- [M3DocRAG (Adobe)](https://arxiv.org/abs/2411.04952) — baseline RAG đa phương thức đa trang
- [Hướng dẫn đa vector của Vespa](https://docs.vespa.ai/en/colpali.html) — ngăn xếp phục vụ tham chiếu
- [Hỗ trợ đa vector của Qdrant](https://qdrant.tech/documentation/concepts/vectors/#multivectors) — chỉ mục thay thế
- [Đa vector của AstraDB](https://docs.datastax.com/en/astra-db-serverless/databases/vector-search.html) — chỉ mục managed thay thế
- [Nougat OCR](https://github.com/facebookresearch/nougat) — dự phòng OCR xử lý được phương trình

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/realtime-voice-assistant) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/autonomous-research-agent)
