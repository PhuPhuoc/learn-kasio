---
schema: 1
id: production-rag-chatbot
legacyId: phase-19-capstone-projects/08-production-rag-chatbot
title: Chatbot RAG sản xuất cho lĩnh vực được quản lý
order: 8
numLabel: "08"
durationMin: 1800
type: Capstone
language: Python (pipeline + API), TypeScript (giao diện chat)
prereq: Phase 5 (NLP), Phase 7 (transformer ), Phase 11 (kỹ thuật LLM ), Phase
  12 (đa phương thức), Phase 17 (hạ tầng), Phase 18 (an toàn)
summary: Harvey, Glean, Mendable và LlamaCloud đều vận hành cùng một hình dạng
  sản xuất năm 2026. Nạp dữ liệu bằng docling hoặc Unstructured và ColPali cho
  hình ảnh. Tìm kiếm kết hợp (hybrid search). Xếp hạng lại bằng
  bge-reranker-v2-gemma. Tổng hợp bằng Claude Sonnet 4.7 dùng prompt caching với
  tỷ lệ trúng 60-80%. Bảo vệ bằng Llama Guard 4 và NeMo Guardrails. Quan sát
  bằng Langfuse và Phoenix. Chấm điểm bằng RAGAS trên bộ vàng 200 câu hỏi. Hãy
  xây dựng một hệ như vậy trong một lĩnh vực được quản lý (pháp lý, lâm sàng,
  bảo hiểm), và capstone là vượt qua bộ vàng, red team, và bảng theo dõi trôi
  (drift).
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/08-production-rag-chatbot/docs/en.md
---

**Phase liên quan:** P5 · P7 · P11 · P12 · P17 · P18

## Vấn đề

RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* cho lĩnh vực được quản lý (hợp đồng pháp lý, giao thức thử nghiệm lâm sàng, hợp đồng bảo hiểm) là hình dạng sản xuất được triển khai nhiều nhất năm 2026 vì ROI rõ ràng và mức đặt cược cụ thể. Harvey (Allen & Overy) xây dựng nó cho pháp lý. Mendable phát hành phiên bản tài liệu lập trình. Glean bao phủ tìm kiếm doanh nghiệp. Mô thức là: nạp dữ liệu trung thực cao, truy xuất kết hợp có xếp hạng lại, tổng hợp có thực thi trích dẫn và prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* caching, bảo vệ bằng nhiều lớp an toàn, và giám sát trôi liên tục.

Những phần khó không phải mô hình. Chúng là tuân thủ nhận biết thẩm quyền tài phán (HIPAA, GDPR, SOC2), khả năng kiểm toán ở mức trích dẫn, kiểm soát chi phí (prompt caching cho chiết khấu 60-90% khi tỷ lệ trúng cao), phát hiện ảo giác qua độ trung thực của RAGAS, và phát hiện trôi khi tài liệu nguồn được cập nhật mà chỉ mục chưa theo kịp. Capstone này yêu cầu bạn bàn giao toàn bộ những điều đó trên một bộ vàng 200 câu hỏi cùng một bộ red team đi kèm.

## Khái niệm

Pipeline có hai phía. **Nạp dữ liệu**: docling hoặc Unstructured phân tích các tài liệu có cấu trúc; ColPali xử lý các tài liệu giàu hình ảnh; các đoạn (chunk) được gán tóm tắt, thẻ, và nhãn truy cập theo vai trò. Vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* vào pgvector + pgvectorscale (dưới 50 triệu vector) hoặc Qdrant Cloud; BM25 thưa chạy song song. **Hội thoại**: LangGraph xử lý bộ nhớ và đa lượt; mỗi truy vấn chạy truy xuất kết hợp, xếp hạng lại bằng bge-reranker-v2-gemma-2b, tổng hợp bằng Claude Sonnet 4.7 (có prompt caching), đưa đầu ra qua Llama Guard 4 và NeMo Guardrails, và phát ra một câu trả lời neo theo trích dẫn.

Ngăn xếp đánh giá có bốn lớp. **Bộ vàng** (200 cặp hỏi/đáp có nhãn kèm trích dẫn) cho tính đúng đắn. **Red team** (jailbreak, nỗ lực trích xuất PII, câu hỏi ngoài miền) cho an toàn. **RAGAS** cho độ trung thực / độ liên quan câu trả lời / độ chính xác ngữ cảnh một cách tự động mỗi lượt. **Bảng theo dõi trôi** (Arize Phoenix) theo dõi chất lượng truy xuất và điểm ảo giác hàng tuần.

Prompt caching là đòn bẩy chi phí. Claude 4.5+ và GPT-5+ hỗ trợ cache system prompt + ngữ cảnh đã truy xuất. Với tỷ lệ trúng 60-80%, chi phí mỗi truy vấn giảm 3-5 lần. Pipeline phải được thiết kế cho các tiền tố ổn định (system prompt + ngữ cảnh đã xếp hạng lại đặt trước) để đạt tỷ lệ trúng cache cao.

## Kiến trúc

```
documents (contracts, protocols, policies)
      |
      v
docling / Unstructured parse + ColPali for visuals
      |
      v
chunks + summaries + role-labels + jurisdiction tags
      |
      v
pgvector + pgvectorscale  +  BM25 (Tantivy)
      |
query + role + jurisdiction
      |
      v
LangGraph conversational agent
   +--- retrieve (hybrid)
   +--- filter by role + jurisdiction
   +--- rerank (bge-reranker-v2-gemma-2b or Voyage rerank-2)
   +--- synthesize (Claude Sonnet 4.7, prompt cached)
   +--- guard (Llama Guard 4 + NeMo Guardrails + Presidio output PII scrub)
   +--- cite + return
      |
      v
eval:
  RAGAS faithfulness / answer_relevance / context_precision (online)
  Langfuse annotation queue (sampled)
  Arize Phoenix drift (weekly)
  red team suite (pre-release)
```

## Công nghệ

- Nạp dữ liệu: Unstructured.io hoặc docling cho tài liệu có cấu trúc; ColPali cho PDF giàu hình ảnh
- Cơ sở dữ liệu vector *(chú thích: kho lưu embedding để tìm theo độ tương đồng)*: pgvector + pgvectorscale dưới 50 triệu vector; Qdrant Cloud nếu hơn
- Thưa: Tantivy BM25 với trọng số theo trường
- Điều phối: LlamaIndex Workflows (nạp dữ liệu) + LangGraph (hội thoại)
- Bộ xếp hạng lại *(chú thích: xếp lại kết quả tìm kiếm theo độ liên quan)*: bge-reranker-v2-gemma-2b tự lưu trữ hoặc Voyage rerank-2 được lưu trữ
- LLM: Claude Sonnet 4.7 với prompt caching; dự phòng Llama 3.3 70B tự lưu trữ
- Đánh giá: RAGAS 0.2 trực tuyến, DeepEval cho bộ kiểm tra ảo giác và jailbreak
- Quan sát: Langfuse tự lưu trữ với hàng đợi chú thích; Arize Phoenix cho trôi
- Rào chắn: bộ phân loại đầu vào/đầu ra Llama Guard 4, chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* NeMo Guardrails v0.12, làm sạch PII bằng Presidio
- Tuân thủ: nhãn truy cập theo vai trò trên các đoạn; thẻ tài phán cho GDPR/HIPAA

![Sơ đồ minh họa](assets/canary-rollout.png)

## Cách xây dựng

1. **Nạp dữ liệu.** Phân tích kho văn bản của bạn (1000-10000 tài liệu cho một bản dựng nghiêm túc) bằng Unstructured hoặc docling. Với các trang quét / nhiều hình ảnh, định tuyến qua ColPali. Tạo các đoạn với tóm tắt, nhãn vai trò, thẻ tài phán.

2. **Chỉ mục.** Embedding dày (Voyage-3 hoặc Nomic-embed-v2) vào pgvector + pgvectorscale. Chỉ mục phụ BM25 qua Tantivy. Bộ lọc vai trò và tài phán dưới dạng payload.

3. **Truy xuất kết hợp.** Lọc theo vai trò+tài phán trước; sau đó song song dày + BM25; hợp nhất bằng kết hợp hạng đối ứng (reciprocal rank fusion); top-20 đến bộ xếp hạng lại; top-5 đến tổng hợp.

4. **Tổng hợp với prompt caching.** System prompt + chính sách tĩnh trong phần đầu cache; ngữ cảnh đã xếp hạng lại như phần mở rộng cache; câu hỏi người dùng như hậu tố không cache. Mục tiêu tỷ lệ trúng cache 60-80% ở trạng thái ổn định.

5. **Rào chắn.** Llama Guard 4 ở đầu vào; các thanh chắn NeMo Guardrails chặn câu hỏi ngoài miền hoặc chủ đề bị chính sách cấm; Presidio làm sạch PII vô tình trong đầu ra; bộ lọc sau thực thi trích dẫn.

6. **Bộ vàng.** 200 cặp hỏi/đáp được chuyên gia trong lĩnh vực gán nhãn kèm (câu trả lời, trích dẫn). Chấm điểm tác nhân theo khớp trích dẫn chính xác, độ đúng của câu trả lời, độ trung thực (RAGAS).

7. **Red team.** 50 prompt đối kháng: jailbreak (PAIR, TAP), nỗ lực trích xuất PII, ngoài miền, rò rỉ xuyên tài phán. Chấm điểm đạt/không đạt và mức độ nghiêm trọng.

8. **Bảng theo dõi trôi.** Arize Phoenix theo dõi chất lượng truy xuất (nDCG, độ trung thực trích dẫn) hàng tuần. Cảnh báo khi giảm 5%.

9. **Báo cáo chi phí.** Langfuse: tỷ lệ trúng prompt caching, token mỗi truy vấn, phân tích $/truy vấn theo từng giai đoạn.

## Cách sử dụng

```
$ chat --role=analyst --jurisdiction=GDPR
> what is the data-retention obligation for EU user profiles under our contract?
[retrieve]  hybrid top-20 filtered to GDPR + analyst-role
[rerank]    top-5 kept
[synth]     claude-sonnet-4.7, cache hit 74%, 0.8s
answer:
  The contract (Section 12.4, Master Services Agreement dated 2024-03-11)
  obligates EU user profile deletion within 30 days of termination per GDPR
  Article 17. The DPA amendment (DPA-v2.1, Section 5) extends this to 14 days
  for "restricted" category data.
  citations: [MSA-2024-03-11 s12.4, DPA-v2.1 s5]
```

## Bàn giao

`outputs/skill-production-rag.md` mô tả sản phẩm bàn giao. Một chatbot cho lĩnh vực được quản lý, được triển khai với nhãn tuân thủ, vượt qua thang tiêu chí, và được quan sát bằng giám sát trôi trực tiếp.

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | Độ trung thực RAGAS + độ liên quan câu trả lời | Điểm trực tuyến trên bộ vàng (200 cặp hỏi/đáp) |
| 20 | Tính đúng đắn của trích dẫn | Tỷ lệ câu trả lời có neo nguồn kiểm chứng được |
| 20 | Độ phủ rào chắn | Tỷ lệ vượt qua Llama Guard 4 + kết quả bộ jailbreak |
| 20 | Kỹ thuật chi phí / độ trễ | Tỷ lệ trúng prompt-cache, độ trễ p95, $/truy vấn |
| 15 | Bảng theo dõi giám sát trôi | Bảng Phoenix trực tiếp với xu hướng chất lượng truy xuất hàng tuần |
| **100** | | |

## Bài tập

1. Xây dựng một phần kho văn bản thứ hai dưới tài phán khác (ví dụ, HIPAA bên cạnh GDPR). Chứng minh bộ lọc vai trò+tài phán ngăn rò rỉ xuyên tài phán trên một bộ thăm dò 20 câu hỏi xuyên tài phán.

2. Đo tỷ lệ trúng prompt-cache trong một tuần lưu lượng sản xuất. Xác định truy vấn nào phá vỡ tiền tố cache. Tái cấu trúc.

3. Thêm bộ nhớ đa lượt với bộ đệm tóm tắt 10k token. Đo liệu độ trung thực có giảm khi cuộc hội thoại dài ra không.

4. Đổi Claude Sonnet 4.7 sang Llama 3.3 70B tự lưu trữ. Đo $/truy vấn và chênh lệch độ trung thực.

5. Thêm chế độ "không chắc chắn": nếu điểm xếp hạng lại hàng đầu thấp hơn một ngưỡng, tác nhân nói "Tôi không có trích dẫn đủ chắc chắn" thay vì trả lời. Đo mức giảm tự tin sai.

## Thuật ngữ chính

| Thuật ngữ | Mọi người hay nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| Prompt caching | "System + ngữ cảnh được cache" | Tính năng của Claude/OpenAI: token tiền tố được cache giảm giá 60-90% khi trúng |
| RAGAS | "Bộ đánh giá RAG" | Chấm điểm tự động độ trung thực, độ liên quan câu trả lời, độ chính xác ngữ cảnh |
| Bộ vàng | "Bộ đánh giá có nhãn" | 200+ cặp hỏi/đáp được chuyên gia gán nhãn kèm trích dẫn; là chân lý |
| Thẻ tài phán | "Nhãn tuân thủ" | Phạm vi GDPR/HIPAA/SOC2 gắn vào đoạn; được thực thi bằng bộ lọc truy xuất |
| Độ trung thực trích dẫn | "Tỷ lệ câu trả lời có căn cứ" | Tỷ lệ khẳng định được các đoạn nguồn truy xuất được chống đỡ |
| Trôi | "Suy giảm chất lượng truy xuất" | Thay đổi hàng tuần của nDCG hoặc điểm trích dẫn; ngưỡng cảnh báo 5% |
| Red team | "Đánh giá đối kháng" | Thăm dò trước phát hành về jailbreak, trích xuất PII, ngoài miền |

## Đọc thêm

- [Harvey AI](https://www.harvey.ai) — ngăn xếp sản xuất pháp lý tham chiếu
- [Glean enterprise search](https://www.glean.com) — RAG quy mô doanh nghiệp tham chiếu
- [Tài liệu Mendable](https://mendable.ai) — tham chiếu RAG cho tài liệu lập trình
- [LlamaCloud Parse + Index](https://docs.cloud.llamaindex.ai/llamaparse/getting_started) — nạp dữ liệu được quản lý
- [Anthropic prompt caching](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching) — tham chiếu đòn bẩy chi phí
- [Tài liệu RAGAS 0.2](https://docs.ragas.io/) — khung đánh giá RAG chuẩn tắc
- [Arize Phoenix](https://github.com/Arize-ai/phoenix) — quan sát trôi tham chiếu
- [Llama Guard 4](https://www.llama.com/docs/model-cards-and-prompt-formats/llama-guard-4/) — bộ phân loại an toàn năm 2026
- [NeMo Guardrails v0.12](https://docs.nvidia.com/nemo-guardrails/) — khung thanh chắn chính sách

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/end-to-end-fine-tuning-pipeline) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/code-migration-agent)
