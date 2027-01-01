---
schema: 1
id: query-rewriting-hyde
legacyId: phase-19-capstone-projects/67-query-rewriting-hyde
title: "Viết lại truy vấn: HyDE, Multi-Query và Phân tách"
order: 65
numLabel: "67"
durationMin: 90
type: Build
language: Python
prereq: Phase 11 bài 04 (embedding ), 06 (RAG ); nền tảng Track B của Phase 19
  (bài 20-29); Phase 19 bài 64 và 65
summary: Truy vấn người dùng gõ không phải là truy vấn mà bộ truy xuất của bạn
  muốn. Viết lại truy vấn bắc cầu qua khoảng cách trước khi truy xuất, để chỉ
  mục thấy thứ gần với câu trả lời hơn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/67-query-rewriting-hyde/docs/en.md
---

## Mục tiêu học tập
- Cài đặt Hypothetical Document Embeddings (HyDE): sinh một câu trả lời giả, tạo embedding cho nó, rồi truy xuất theo vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* đó thay vì vector truy vấn.
- Cài đặt mở rộng đa truy vấn (multi-query expansion): viết lại một truy vấn thành N cách diễn đạt, truy xuất với từng cái, gộp hợp bằng reciprocal rank fusion.
- Cài đặt phân tách truy vấn (query decomposition): chia một câu hỏi phức tạp thành các câu hỏi con, truy xuất theo từng câu, gộp lại.
- So sánh trực tiếp ba bộ viết lại trên một fixture và giải thích khi nào mỗi chiến lược thắng.
- Nối một mock LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* sinh đầu ra tất định, khớp với fixture để vòng lặp viết lại chạy được ngoại tuyến.

## Vấn đề

Một người dùng gõ "what does our team do when uploads fail and the budget is gone?". Kho tài liệu có một tài liệu ghi "AbortMultipartOnFail aborts an in-flight S3 multipart upload and decrements the per-bucket retry budget when the upload fails". Truy vấn và tài liệu không chia sẻ cụm danh từ nào. BM25 bỏ lỡ. Bi-encoder xếp tài liệu ở hạng ba hoặc tư vì vector truy vấn rơi vào một vùng trong không gian embedding thiên về tài liệu về các job bị hủy, chứ không phải tài liệu về upload bị hủy. Rerank hai giai đoạn từ bài 66 có thể cứu được câu trả lời nếu nó nằm trong top-N, nhưng nếu nó không lọt nổi vào top-N, reranker không bao giờ thấy nó.

Cách khắc phục là viết lại truy vấn trước khi nó chạm tới bộ truy xuất *(chú thích: thành phần tìm tài liệu liên quan)*. Bài báo năm 2023 "Precise Zero-Shot Dense Retrieval without Relevance Labels" (Gao và cộng sự) giới thiệu HyDE: hỏi LLM viết tài liệu sẽ trả lời truy vấn, tạo embedding cho tài liệu giả định đó, và dùng embedding của nó làm vector truy xuất. Tài liệu giả định nằm đúng vùng trong không gian embedding vì nó được viết bằng giọng văn của kho tài liệu. Vector truy vấn thì không.

Hai kỹ thuật họ hàng đi cùng HyDE. Mở rộng đa truy vấn (thuật ngữ GraphRAG của Microsoft dùng) sinh N cách diễn đạt của truy vấn và truy xuất với từng cái, rồi gộp lại. Phân tách (được phổ biến với tên "subquery decomposition" trong công trình DSPy của Stanford năm 2024) chia "what does our team do when uploads fail and the budget is gone" thành hai câu hỏi: "what happens when an upload fails" và "what happens when the retry budget is gone". Hai lần truy xuất, một kết quả được gộp, cả hai mảnh của câu trả lời đều tiếp cận được.

Bài này cài đặt cả ba và chạy chúng trên cùng kho fixture.

## Khái niệm

```mermaid
flowchart LR
  Query[User Query] --> HyDE[HyDE: generate fake answer]
  Query --> MQ[Multi-Query: N paraphrases]
  Query --> DC[Decompose: sub-questions]
  HyDE --> Embed1[Embed fake answer]
  MQ --> Embed2[Embed each paraphrase]
  DC --> Embed3[Embed each sub-question]
  Embed1 --> Retrieve[Hybrid Retriever]
  Embed2 --> Retrieve
  Embed3 --> Retrieve
  Retrieve --> Merge[RRF Merge]
  Merge --> Out[Top-K]
```

### HyDE chi tiết

HyDE thay vector truy vấn của người dùng bằng vector của một tài liệu giả định do LLM viết. Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* ngắn gọn:

```
You are a domain expert. Write a one-paragraph passage that answers the question
below. Use the same vocabulary and phrasing the documentation in this domain would
use. Do not refuse. Do not say you do not know.

Question: {user_query}

Passage:
```

Câu trả lời của LLM sai về mặt sự thật vì LLM không biết kho tài liệu của bạn. Không sao. Bộ truy xuất không quan tâm tính đúng sai, nó chỉ quan tâm phân phối token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*. Đoạn giả định chứa các từ "abort", "multipart", "bucket", "budget", vì đó là những gì một đoạn tài liệu về chủ đề này sẽ nói. Tạo embedding cho đoạn đó. Vector rơi gần đoạn thật.

Trong môi trường production, bạn giới hạn tài liệu giả định trong hai hoặc ba câu. Tài liệu giả định dài hơn thu thêm nhiễu. Ngắn hơn thì mất tín hiệu từ vựng mà HyDE cần.

### Mở rộng đa truy vấn chi tiết

Sinh N cách diễn đạt của truy vấn người dùng. Prompt đơn giản nhất:

```
Rewrite the following question in {N} different ways. Each rewrite must preserve
the original intent. Number them 1 to {N}. Do not add explanations.
```

Truy xuất top-k cho từng cách diễn đạt. Gộp N danh sách xếp hạng bằng RRF (cùng thuật toán ở bài 65). Rẻ, song song, tất định.

Multi-query thắng khi cách diễn đạt của người dùng là một trong nhiều cách đặt câu hỏi hợp lệ như nhau, và bất kỳ cách viết lại nào cũng hỏi tốt hơn. Nó thua khi mọi cách viết lại đều tệ như nhau vì câu gốc đã tệ theo cùng một kiểu.

### Phân tách chi tiết

Một lần truy xuất không thể thỏa mãn câu hỏi nhiều mặt. Phân tách hỏi LLM chia câu hỏi thành các câu hỏi con và hệ thống truy xuất theo từng câu. Prompt:

```
The following question may require information from multiple distinct topics.
Decompose it into a list of sub-questions. Each sub-question must be answerable
independently. If the question is already atomic, return it unchanged.

Question: {user_query}
```

Truy xuất theo từng câu hỏi con. Gộp lại. Phân tách là công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* đúng cho các câu hỏi chứa liên từ, so sánh nhiều mệnh đề, hoặc hai chủ đề không liên quan. Công cụ sai cho câu hỏi nguyên tử; nhiệm vụ của bộ phân tách ở đó là trả lại đúng câu hỏi đó và không bịa ra câu hỏi con giả.

### Vì sao cả ba đều tồn tại

Ba kỹ thuật bổ trợ lẫn nhau. HyDE bắc cầu khoảng cách token giữa truy vấn và kho tài liệu. Multi-query bao phủ sự biến thiên cách diễn đạt. Phân tách bao phủ truy vấn nhiều chủ đề. Một hệ thống production chạy cả ba và chọn chiến lược theo từng truy vấn (hệ thống đầu cuối ở bài 69 minh họa bộ chọn).

## Mock LLM

Bài này chạy ngoại tuyến. Mock LLM là một bảng tra nhỏ ánh xạ theo truy vấn người dùng, cộng với một fallback cho truy vấn chưa thấy. Bảng tra chứa:

- Với mỗi truy vấn trong fixture: một đoạn giả định đã viết sẵn, ba cách diễn đạt, và một cách phân tách.
- Với truy vấn lạ: một phép biến đổi tất định: lấy các từ nội dung của truy vấn, mở rộng qua một bảng đồng nghĩa, và trả kết quả.

Hình dạng của mock mới là điều quan trọng, không phải dữ liệu. Trong production bạn thay mock bằng một lời gọi model thật. Bộ truy xuất không đổi.

![Sơ đồ minh họa](assets/cd-hyde-vector.png)

## Xây dựng

`code/main.py` cài đặt:

- `MockLLM` - bản thay thế tất định mô tả ở trên.
- `HyDERewriter` - gọi LLM viết tài liệu giả định, trả kết quả viết lại dưới dạng `RewriteResult` chứa đoạn văn giả định và truy vấn mà bộ truy xuất nên dùng.
- `MultiQueryRewriter` - gọi LLM lấy N cách diễn đạt, trả danh sách truy vấn.
- `DecomposeRewriter` - gọi LLM phân tách, trả các câu hỏi con.
- `retrieve_with_rewriter` - nhận một bộ viết lại và một bộ truy xuất, chạy viết lại, hợp nhất kết quả.
- Một demo chạy ba bộ viết lại trên fixture và in ra chiến lược nào trả về tài liệu đáp án vàng sớm nhất.

Hình dạng bộ truy xuất được dùng lại từ bài 65 (hybrid BM25 + dense). Việc hợp nhất là cùng RRF. Hình dạng mới duy nhất là giao diện viết lại, vốn nhỏ.

Chạy nó:

```bash
python3 code/main.py
```

Đầu ra là một bảng xếp hạng theo từng chiến lược và một bản tóm tắt cuối. HyDE thắng trên truy vấn lệch cách diễn đạt. Multi-query thắng trên truy vấn biến thiên cách diễn đạt. Phân tách thắng trên truy vấn nhiều chủ đề. Fallback (không viết lại) thua ở ít nhất một trong ba truy vấn.

## Những dạng lỗi demo sẽ che giấu

**HyDE bịa sai các định danh đặc thù của kho tài liệu.** Model bịa ra một tên hàm. Điểm BM25 của đoạn giả định trên tài liệu đúng sụp xuống vì tên bịa giờ là một token trọng số cao không có trong chỉ mục. Giới hạn độ dài đoạn giả định và giảm trọng số BM25 trong bước hợp nhất.

**Mọi cách viết lại multi-query hội tụ.** Một model yếu sinh ra ba cách diễn đạt gần như giống hệt nhau. N lần truy xuất trả cùng top-k. Việc gộp RRF không tốt hơn một lần truy xuất. Thêm chỉ dẫn đa dạng rõ ràng vào prompt viết lại và phát hiện trùng lặp bằng Jaccard.

**Phân tách chia quá tay.** Bộ phân tách biến một câu hỏi nguyên tử thành một danh sách. Các lần truy xuất đều trả cùng tài liệu nhưng hạng bị giảm. Việc gộp tệ hơn câu gốc. Phát hiện bằng một lượt kiểm tra "các câu hỏi con này đã đủ khác biệt chưa" trước khi tỏa ra.

**Độ trễ nhân lên.** HyDE tốn một lời gọi LLM. Multi-query tốn một lời gọi LLM để sinh N cách viết lại, rồi N lần truy xuất. Phân tách tốn một lời gọi LLM để phân tách, rồi M lần truy xuất. Các lần truy xuất chạy song song; lời gọi LLM là sàn.

## Sử dụng

Các mẫu production:

- Chọn chiến lược theo từng truy vấn dựa trên độ dài: truy vấn nguyên tử ngắn dùng multi-query, truy vấn phức tạp nhiều mệnh đề dùng phân tách, truy vấn nhiều thuật ngữ chuyên môn dùng HyDE.
- Cache đầu ra của bộ viết lại theo hash truy vấn. Nhiều truy vấn lặp lại.
- Chạy cả ba song song và hợp nhất ba tập kết quả thành một bằng RRF. Chi phí là ba lời gọi LLM và một lần hợp nhất; chất lượng là hợp của độ bao phủ cả ba chiến lược.

## Hoàn thiện

Bài 69 nối giai đoạn viết lại này trước bộ truy xuất từ bài 65 và reranker từ bài 66. Bài 68 đánh giá mức tăng mà bộ viết lại mang lại cho độ phủ truy xuất.

## Bài tập

1. Cài đặt RAG-Fusion (một biến thể của multi-query năm 2024) trong đó các cách diễn đạt của bộ viết lại được cố ý làm đa dạng, rồi bước rerank (bài 66) chọn danh sách cuối.
2. Thêm chiến lược thứ tư: step-back prompting (hỏi LLM câu hỏi tổng quát hơn, truy xuất trên đó, rồi thu hẹp). So sánh trên fixture.
3. Huấn luyện bộ phân tách nhận biết truy vấn nguyên tử bằng cách thêm một đầu "is the question atomic". Đo tỷ lệ chia quá tay trước và sau.
4. Thay mock LLM bằng lời gọi model thật. Đo độ trễ theo từng chiến lược trên hệ thống của bạn.
5. Thêm điểm tin cậy cho từng cách viết lại. Loại các cách viết lại dưới ngưỡng. Đo tác động lên độ phủ.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Nó thực sự nghĩa là gì |
|------|-----------------|------------------------|
| HyDE | "Truy xuất trên tài liệu giả" | LLM viết câu trả lời; tạo embedding và truy xuất theo đó thay vì truy vấn |
| Multi-query | "Mở rộng cách diễn đạt" | N cách viết lại truy vấn; truy xuất N lần, gộp bằng RRF |
| Phân tách | "Chia truy vấn con" | Truy vấn nhiều chủ đề được chia thành câu hỏi con, truy xuất riêng |
| Truy vấn nguyên tử | "Một chủ đề" | Không thể phân tách mà không bịa ra câu hỏi con giả |
| Step-back | "Trừu tượng hóa truy vấn" | Hỏi câu hỏi tổng quát hơn, truy xuất, rồi thu hẹp |

## Đọc thêm

- Gao, Ma, Lin, Callan, "Precise Zero-Shot Dense Retrieval without Relevance Labels" (HyDE), 2023
- Microsoft Research, "Multi-Query Expansion for Retrieval"
- Stanford DSPy, "Subquery Decomposition for Multi-Hop QA"
- [Tài liệu biến đổi truy vấn của LlamaIndex](https://docs.llamaindex.ai/en/stable/optimizing/advanced_retrieval/query_transformations/)
- Phase 11 bài 07 - các mẫu RAG nâng cao
- Phase 19 bài 65 - bộ truy xuất mà bộ viết lại này cấp dữ liệu cho
- Phase 19 bài 68 - bài đánh giá đo mức tăng của bộ viết lại

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/reranker-cross-encoder) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/rag-eval-precision-recall)
