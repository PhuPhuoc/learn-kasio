---
schema: 1
id: rag-over-codebase
legacyId: phase-19-capstone-projects/02-rag-over-codebase
title: RAG trên mã nguồn — Tìm kiếm ngữ nghĩa xuyên repo (Capstone)
order: 2
numLabel: "02"
durationMin: 1800
type: Capstone
language: Python (nạp dữ liệu), TypeScript (API + UI)
prereq: Phase 5 (nền tảng NLP), Phase 7 (transformer ), Phase 11 (kỹ thuật LLM
  ), Phase 13 (công cụ ), Phase 17 (hạ tầng)
summary: Mọi tổ chức kỹ thuật nghiêm túc năm 2026 đều vận hành một công cụ tìm
  kiếm mã nội bộ hiểu được ý nghĩa, chứ không chỉ chuỗi ký tự. Sourcegraph Amp,
  tính năng hỏi đáp mã nguồn của Cursor, đồ thị doanh nghiệp của Augment,
  repomap của Aider, MCP nội bộ của Pinterest — cùng một hình hài. Nạp nhiều
  repo, phân tích bằng tree-sitter, sinh embedding cho các đoạn được cắt ở mức
  hàm và lớp, tìm kiếm kết hợp (hybrid), xếp hạng lại, và trả lời kèm trích dẫn.
  Capstone này yêu cầu bạn xây một hệ thống xử lý 2 triệu dòng mã trên 10 repo
  và chịu được việc đánh chỉ mục lại tăng dần ở mỗi lần git push.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/02-rag-over-codebase/docs/en.md
---

**Phase liên quan:** P5 · P7 · P11 · P13 · P17

## Bài toán

Đến năm 2026, mọi tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* lập trình tiên phong đều đi kèm một lớp truy xuất mã nguồn, vì cửa sổ ngữ cảnh *(chú thích: giới hạn token mô hình nhìn thấy mỗi lượt)* đơn thuần không giải quyết được các câu hỏi xuyên repo. Cửa sổ ngữ cảnh 1 triệu token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* của Claude giúp ích, nhưng không xoá được nhu cầu truy xuất có xếp hạng. Tìm kiếm cosine ngây thơ trên các đoạn mã thô làm kết quả bị nhiễm độc trên mã sinh tự động, trên sự trùng lặp trong monorepo, và trên đuôi dài của các ký hiệu ít khi được import. Câu trả lời của giới sản xuất là tìm kiếm kết hợp (dense + BM25) trên các đoạn cắt hiểu cú pháp (AST-aware), có bộ xếp hạng lại (reranker), và được hỗ trợ bởi một đồ thị tham chiếu ký hiệu.

Bạn học điều này bằng cách lập chỉ mục cho một hạm đội repo thật — chứ không phải một repo hướng dẫn — và đo MRR@10, độ trung thành của trích dẫn, và độ tươi cập nhật tăng dần. Các kiểu thất bại mang tính hạ tầng: một monorepo 100k tệp, một lần push chạm vào nửa số tệp, một truy vấn cần vượt qua bốn repo mới trả lời đúng.

## Khái niệm

Một pipeline nạp dữ liệu hiểu cú pháp phân tích từng tệp bằng tree-sitter, trích các nút hàm và lớp, và cắt đoạn theo ranh giới nút thay vì theo cửa sổ token cố định. Mỗi đoạn nhận ba biểu diễn: một embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* đặc (dense) (Voyage-code-3 hoặc nomic-embed-code), các hạng tử BM25 thưa (sparse), và một tóm tắt ngắn bằng ngôn ngữ tự nhiên. Tóm tắt bổ sung một phương thức truy xuất thứ ba — người dùng hỏi "X được phân quyền thế nào" và bản tóm tắt có nhắc "authz", dù trong mã chỉ có `check_permission`.

Truy xuất là kết hợp. Một truy vấn kích hoạt cả tìm kiếm dense lẫn BM25, gộp top-k, và đưa hợp của chúng vào một bộ xếp hạng lại *(chú thích: xếp lại kết quả tìm kiếm theo độ liên quan)* cross-encoder (Cohere rerank-3 hoặc bge-reranker-v2-gemma-2b). Danh sách sau xếp hạng lại được đưa cho một bộ tổng hợp ngữ cảnh dài (Claude Sonnet 4.7 với prompt caching, hoặc Llama 3.3 70B tự lưu trữ) với chỉ dẫn trích dẫn mọi khẳng định theo tệp và khoảng dòng. Câu trả lời không có trích dẫn bị bộ lọc hậu kỳ loại.

Độ tươi cập nhật tăng dần là bài toán hạ tầng. Git push kích hoạt một diff: tệp nào đổi, ký hiệu nào đổi. Chỉ các đoạn bị ảnh hưởng mới sinh lại embedding. Các cạnh ký hiệu xuyên tệp bị ảnh hưởng (import, lời gọi phương thức) được tính lại. Chỉ mục giữ nhất quán mà không phải xử lý lại 2 triệu dòng mỗi commit.

## Kiến trúc

```
git push --> webhook --> ingest worker (LlamaIndex Workflow)
                           |
                           v
             tree-sitter parse + AST chunk
                           |
            +--------------+----------------+
            v              v                v
          dense        BM25 index       summary (LLM)
        (Voyage / bge)  (Tantivy)        (Haiku 4.5)
            |              |                |
            +------> Qdrant / pgvector <----+
                            |
                            v
                      symbol graph (Neo4j / kuzu)
                            |
  query --> LangGraph agent (retrieve -> rerank -> synth)
                            |
                            v
                 Claude Sonnet 4.7 1M context
                            |
                            v
                 answer + file:line citations
```

## Ngăn xếp công nghệ

- Phân tích cú pháp: tree-sitter với 17 ngữ pháp ngôn ngữ (Python, TS, Rust, Go, Java, C++, v.v.)
- Embedding đặc: Voyage-code-3 (dịch vụ lưu trữ) hoặc nomic-embed-code-v1.5 (tự lưu trữ), dự phòng bge-code-v1
- Chỉ mục thưa: Tantivy (Rust) với BM25F, trọng số theo trường giữa tên ký hiệu và thân
- CSDL vector: Qdrant 1.12 với tìm kiếm kết hợp, hoặc pgvector + pgvectorscale cho đội dưới 50 triệu vector
- Model tóm tắt đoạn: Claude Haiku 4.5 hoặc Gemini 2.5 Flash, có prompt caching
- Bộ xếp hạng lại: Cohere rerank-3 hoặc bge-reranker-v2-gemma-2b tự lưu trữ
- Điều phối: LlamaIndex Workflows cho nạp dữ liệu, LangGraph cho tác nhân truy vấn
- Bộ tổng hợp: Claude Sonnet 4.7 (ngữ cảnh 1M) với prompt caching
- Đồ thị ký hiệu: Neo4j (managed) hoặc kuzu (nhúng) cho các cạnh import và gọi hàm
- Quan sát: span Langfuse cho từng bước truy xuất + tổng hợp

![Sơ đồ minh họa](assets/ce-hybrid-retrieval.png)

## Xây dựng

1. **Bộ duyệt nạp dữ liệu.** Duyệt lịch sử git ở mỗi hook push. Thu các tệp đã đổi. Với mỗi tệp, phân tích bằng tree-sitter, trích các nút hàm và lớp cùng toàn bộ khoảng mã nguồn của chúng. Phát ra bản ghi đoạn `{repo, path, start_line, end_line, symbol, body}`.

2. **Bộ tóm tắt đoạn.** Gộp các đoạn thành lô gọi Haiku 4.5, có prompt caching trên phần mở đầu hệ thống. Prompt: "Summarize this function in one sentence, naming its public contract and side effects." Lưu bản tóm tắt cùng đoạn mã.

3. **Nhóm embedding.** Hai hàng đợi song song: đặc (Voyage-code-3 lô 128) và tóm tắt (cùng model, nhưng trên chuỗi tóm tắt). Ghi vector vào Qdrant với payload `{repo, path, start_line, end_line, symbol, kind}`.

4. **Chỉ mục BM25.** Chỉ mục Tantivy có trọng số trường: tên ký hiệu trọng số 4, thân ký hiệu trọng số 1, tóm tắt trọng số 2. Cho phép truy vấn "tìm hàm tên X" song song với "tìm hàm làm X".

5. **Đồ thị ký hiệu.** Với mỗi đoạn, ghi các cạnh: import (tệp này dùng ký hiệu Y từ repo Z), lời gọi (hàm này gọi phương thức M trên lớp C), kế thừa. Lưu trong kuzu. Dùng lúc truy vấn để mở rộng truy xuất qua ranh giới repo.

6. **Tác nhân truy vấn.** LangGraph với ba nút. `retrieve` kích hoạt dense + BM25 song song, khử trùng lặp theo (repo, path, symbol). `rerank` chạy cross-encoder trên top-50 và giữ top-10. `synth` gọi Claude Sonnet 4.7 với các đoạn đã xếp hạng lại trong ngữ cảnh, cache system prompt, và yêu cầu trích dẫn file:line.

7. **Thực thi trích dẫn.** Phân tích đầu ra của model; mọi khẳng định không có neo `(repo/path:start-end)` bị gắn cờ để hỏi lại hoặc bị bỏ. Trả về cho người dùng câu trả lời chỉ gồm phần có trích dẫn.

8. **Đánh chỉ mục lại tăng dần.** Ở mỗi webhook, tính diff ở mức ký hiệu. Chỉ sinh lại embedding cho các đoạn có văn bản đổi. Tính lại cạnh ký hiệu cho các đoạn có import đổi. Đo: một lần push 50 tệp được đánh chỉ mục lại trong dưới 60 giây cho hạm đội 2M dòng mã (LOC).

9. **Đánh giá.** Gán nhãn 100 câu hỏi xuyên repo với đáp án vàng file:line. Đo MRR@10, nDCG@10, độ trung thành trích dẫn (phần khẳng định có neo kiểm chứng được), và độ trễ p50/p99.

## Cách dùng

```
$ code-rag ask "how is S3 multipart abort wired into our retry budget?"
[retrieve]  12 chunks dense + 7 chunks bm25, 16 unique after dedup
[rerank]    top-5 kept (cohere rerank-3)
[synth]     claude-sonnet-4.7, cache hit rate 68%, 2.1s
answer:
  Multipart aborts are triggered by `AbortMultipartOnFail` in
  services/uploader/retry.go:122-148, which decrements the per-bucket
  retry budget defined in config/budgets.yaml:34-51 ...
  citations: [services/uploader/retry.go:122-148, config/budgets.yaml:34-51,
              libs/s3client/multipart.ts:44-61]
```

## Bàn giao

Kỹ năng bàn giao `outputs/skill-codebase-rag.md`. Cho một kho repo, nó dựng pipeline nạp dữ liệu, chỉ mục kết hợp, và tác nhân truy vấn, rồi trả về câu trả lời có trích dẫn cho bất kỳ câu hỏi xuyên repo nào. Tiêu chí chấm:

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | Chất lượng truy xuất | MRR@10 và nDCG@10 trên tập giữ riêng 100 câu hỏi |
| 20 | Độ trung thành trích dẫn | Phần khẳng định trong câu trả lời có neo file:line kiểm chứng được |
| 20 | Độ trễ và quy mô | Độ trễ truy vấn p95 ở 10k QPS trên kích thước kho đã lập chỉ mục |
| 20 | Tính đúng đắn của đánh chỉ mục tăng dần | Thời gian từ git push tới lúc tìm kiếm được trên một commit 50 tệp |
| 15 | UX và định dạng câu trả lời | Trích dẫn bấm được, xem trước đoạn mã, khả năng hỏi tiếp |
| **100** | | |

## Bài tập

1. Đổi Voyage-code-3 sang nomic-embed-code tự lưu trữ. Đo chênh lệch MRR@10. Nêu xem khoảng cách có thu hẹp khi bật xếp hạng lại không.

2. Tiêm 20% mã sinh tự động (mã khuôn mẫu do LLM tạo) vào kho và đánh giá lại. Quan sát hiện tượng nhiễm độc truy xuất. Thêm cờ "generated" vào payload và giảm trọng số các kết quả đó.

3. Đo tìm kiếm kết hợp của Qdrant so với pgvector + pgvectorscale ở kích thước kho của bạn. Báo cáo p99 ở lô 1.

4. Thêm kiểm tra trôi dạt theo phương pháp lấy mẫu: hằng tuần, chạy lại bộ đánh giá 100 câu hỏi. Cảnh báo khi MRR@10 giảm > 5%.

5. Mở rộng sang phân giải ký hiệu xuyên ngôn ngữ: một hàm Python gọi một dịch vụ Go qua gRPC. Dùng đồ thị ký hiệu để nối chúng.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Thực chất nghĩa là gì |
|------|-----------------|------------------------|
| Cắt đoạn hiểu AST | "Chia theo mức hàm" | Cắt mã tại ranh giới nút tree-sitter thay vì cửa sổ token cố định |
| Tìm kiếm kết hợp | "Đặc + thưa" | Chạy BM25 và tìm kiếm vector song song, gộp top-k, xếp hạng lại |
| Xếp hạng lại cross-encoder | "Xếp hạng bậc hai" | Model chấm điểm từng cặp (truy vấn, ứng viên) cùng nhau, chính xác hơn cosine |
| Prompt caching | "System prompt được cache" | Tính năng Claude / OpenAI 2026 giảm giá token tiền tố lặp lại tới 90% |
| Đồ thị ký hiệu | "Đồ thị mã" | Các cạnh import, gọi hàm, kế thừa xuyên tệp và repo |
| Độ trung thành trích dẫn | "Tỉ lệ câu trả lời có căn cứ" | Phần khẳng định mà người dùng kiểm chứng được bằng cách bấm neo và đọc đoạn được tham chiếu |
| Đánh chỉ mục lại tăng dần | "Thời gian push-tới-tìm" | Thời gian thực từ git push đến lúc các ký hiệu đã đổi có thể truy vấn được |

## Đọc thêm

- [Sourcegraph Amp](https://ampcode.com) — trí tuệ mã xuyên repo trong sản xuất
- [Kiến trúc RAG của Sourcegraph Cody](https://sourcegraph.com/blog/how-cody-understands-your-codebase) — bài đi sâu tham chiếu cho capstone này
- [Repo-map của Aider](https://aider.chat/docs/repomap.html) — góc nhìn repo xếp hạng bằng tree-sitter
- [Đồ thị doanh nghiệp của Augment Code](https://www.augmentcode.com) — RAG đồ thị ký hiệu thương mại
- [Tài liệu tìm kiếm kết hợp Qdrant](https://qdrant.tech/documentation/concepts/hybrid-queries/) — triển khai tham chiếu
- [Embedding mã của Voyage AI](https://docs.voyageai.com/docs/embeddings) — chi tiết Voyage-code-3
- [Cohere rerank-3](https://docs.cohere.com/reference/rerank) — tham chiếu cross-encoder
- [Tìm kiếm nội bộ MCP của Pinterest](https://medium.com/pinterest-engineering) — tham chiếu nền tảng nội bộ

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/terminal-native-coding-agent) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/realtime-voice-assistant)
