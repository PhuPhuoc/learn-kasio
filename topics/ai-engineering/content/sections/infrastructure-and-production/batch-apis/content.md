---
schema: 1
id: batch-apis
legacyId: phase-17-infrastructure-and-production/15-batch-apis
title: Batch API — Mức giảm 50% trong ngành
order: 15
numLabel: "15"
durationMin: 45
type: Tìm hiểu
language: Python (thư viện chuẩn, so phí batch và đồng bộ), có demo TypeScript đi kèm
prereq: Phase 17 · 14 (Cache prompt và cache ngữ nghĩa).
summary: Các nhà cung cấp lớn có batch API bất đồng bộ với mức giảm khoảng 50%
  và cửa sổ hoàn thành khoảng 24 giờ ở các gói được nêu. Bài lấy OpenAI,
  Anthropic, Google, Fireworks và Together làm ví dụ. Nếu cả batch và giá cache
  áp dụng, tải qua đêm có tiền tố lớn có thể xuống khoảng 10% phí đồng bộ không
  cache.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/15-batch-apis/docs/en.md
---

Tạo nội dung, phân loại tài liệu, trích dữ liệu, tạo báo cáo, gắn nhãn hàng loạt và gắn thẻ danh mục thường chịu được độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* dài. Bài chia tải thành tương tác đồng bộ có cache, bán tương tác qua hàng đợi có dự phòng và batch *(chú thích: nhóm mẫu xử lý cùng lúc)* theo lịch. Dùng SLA của người dùng để chọn, đặc biệt với tính năng trông như tương tác nhưng chấp nhận vài phút chờ.



## Mục tiêu học tập

- Nêu ba batch API OpenAI, Anthropic và Google, cùng mốc giảm 50% và cửa sổ 24 giờ của ví dụ.
- Tính chi phí khi thêm batch và input cache cho phân loại qua đêm, so với chạy đồng bộ không cache.
- Xếp một tải vào tương tác, bán tương tác hoặc batch rồi giải thích.
- Nhận diện hai bẫy là yêu cầu có một phần cần phản hồi nhanh và schema dữ liệu batch khác hãng.

## Vấn đề

Pipeline qua đêm tóm tắt 50.000 tài liệu, phân cụm bản tóm tắt, rồi viết báo cáo điều hành. Chạy đồng bộ tốn bốn giờ và 2.000 USD mỗi đêm. Gói batch giảm giá 50%. Nếu thêm cache cho system prompt chung, ví dụ tổng phí giảm còn 180 USD/đêm, gần 9% mức ban đầu.

Đội sản phẩm có thể giả định báo cáo cần thời gian thực trong khi cam kết chỉ là «có trước sáng mai». Chọn đúng hình thức xử lý giúp nhận phần tiết kiệm mà SLA cho phép.

## Khái niệm

### Ba batch API

**OpenAI Batch API:** tải tệp JSONL liệt kê yêu cầu, dùng `/v1/batches` với cửa sổ 24 giờ, bài dẫn khoảng 2–8 giờ thực tế. Giảm 50% giá token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đầu vào và đầu ra theo gói. Áp giá cache nếu model, bảng giá và chế độ đó hỗ trợ.

**Anthropic Message Batches:** giảm 50%, có cửa sổ 24 giờ và `cache_control`. Yêu cầu trùng tiền tố có thể dùng prompt cache theo điều kiện của dịch vụ. Bản gốc gọi đầu vào là tải JSONL. Theo tài liệu API, tạo batch bằng mảng `requests` trong thân JSON, còn kết quả tải ở dạng JSONL.

**Google Vertex AI Batch Prediction:** nhận đầu vào như BigQuery hoặc Cloud Storage ở luồng tương ứng. Bài dẫn mức giảm tương tự cho Gemini và khả năng tích hợp pipeline Vertex. Kiểm định dạng chính xác của API và model đang dùng.

### Ý nghĩa của bất đồng bộ

Job có cửa sổ xử lý tới 24 giờ, có thể xong sớm hơn nhiều. Bài dẫn P50 khoảng 2–6 giờ vì nhà cung cấp có thể xếp batch lúc GPU rảnh. Cần xử lý trạng thái hết hạn và kết quả từng phần nếu thời hạn qua mà một số yêu cầu chưa xong.

### Kết hợp với cache

Tải tóm tắt 50.000 tài liệu, system prompt 4K token giống nhau, đầu ra 200 token:

- Đồng bộ không cache, trả giá đầy đủ `50000 × ($input × 4000 + $output × 200)` trong mô hình đơn giản.
- Đồng bộ có cache, system prompt được ghi lần đầu và 49.999 lượt sau ưu tiên đọc với giá vào rẻ khoảng mười lần nếu liên tục trúng.
- Batch có cache, trong mô hình bài áp thêm mức giảm 50% cho các khoản đủ điều kiện.

Kết quả có thể gần 10% phí đồng bộ không cache. Phần giảm thực tế phụ thuộc tỷ trọng đầu ra, phí ghi, TTL, hit rate và chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* từng nhà cung cấp.

### Phân loại tải

**Tương tác:** người dùng chờ UI trả dữ liệu ngay. TTFT quan trọng. Gọi đồng bộ, có thể dùng prompt cache.

**Bán tương tác:** người dùng gửi việc rồi quay lại sau vài phút. Dùng hàng đợi bất đồng bộ, cho phép gọi đồng bộ dự phòng khi batch không đáp ứng. Ví dụ lập chỉ mục RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* số lượng vừa.

**Batch:** người dùng cần kết quả trước sáng hoặc cuối ngày. Hợp pipeline nội dung, phân loại quy mô lớn và phân tích offline. Kết hợp cache ở phần lặp nếu có hỗ trợ.

Tính năng chạy ở môi trường sản xuất vẫn có thể dùng SLA dài. Phân loại theo thời điểm người dùng cần kết quả.

### Bẫy bán tương tác

Báo cáo sức khỏe khách hàng tạo mỗi đêm vẫn có nút «làm mới». Người dùng chấp nhận chờ 5–10 phút nhưng đội chạy đồng bộ. Trong ví dụ, 50 lượt làm mới đồng thời tốn gấp mười lần cách gom batch và gửi báo cáo qua email. Hỏi người dùng sẽ cảm nhận cửa sổ 24 giờ như thế nào. Nếu quá dài nhưng vài phút vẫn ổn, thiết kế một hàng đợi cấp ứng dụng với thời hạn riêng.

### Bẫy schema đầu vào và đầu ra

- OpenAI nhận JSONL, mỗi dòng một yêu cầu.
- Anthropic dùng đối tượng yêu cầu chứa thông điệp trong mảng batch; tài liệu trả từng kết quả qua JSONL.
- Vertex có luồng BigQuery hoặc Cloud Storage. Bản gốc nêu TFRecord trong hệ Batch Prediction nói chung, còn Gemini batch theo tài liệu cần định dạng như JSONL phù hợp với endpoint hoặc schema BigQuery.

Một batch client đa hãng cần adapter từng nhà cung cấp. Gateway như Portkey hoặc LiteLLM có thể bọc API gốc, vẫn cần hiểu schema và trạng thái job bên dưới.

### Số liệu cần nhớ

- Nhiều gói batch được dẫn giảm 50% giá input và output.
- Ví dụ có cửa sổ tới 24 giờ, P50 khoảng 2–6 giờ theo bài.
- Batch cộng cache có thể xuống khoảng 10% phí đồng bộ không cache với tiền tố chiếm phần lớn.
- Khi chấp nhận 24 giờ, xét batch cùng kiểm trạng thái hết hạn và việc gọi lại.

![Chọn hàng đợi theo thời điểm người dùng cần kết quả](assets/15-batch-apis.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/batch-apis/code/main.py) tính chi phí đồng bộ, đồng bộ có cache, batch và batch có cache cho 50.000 tài liệu. Nó báo số USD và tỷ lệ tiết kiệm. Có bản TypeScript [`code/main.ts`](/api/resources/ai-engineering/infrastructure-and-production/batch-apis/code/main.ts) trong repo.

## Đưa vào dự án

[`outputs/skill-batch-triager.md`](/api/resources/ai-engineering/infrastructure-and-production/batch-apis/outputs/skill-batch-triager.md) dùng đặc điểm tải để khuyến nghị tương tác, bán tương tác hay batch và ước tính khoản tiết kiệm.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/batch-apis/code/main.py). Với 100.000 tài liệu, system prompt 3K token và đầu ra 500 token, tính batch cộng cache tiết kiệm bao nhiêu so với đồng bộ.
2. Chọn ba tính năng thật và phân loại từng tính năng vào tương tác, bán tương tác hoặc batch.
3. Người dùng phàn nàn báo cáo chờ ba giờ. Viết tiêu chí để xác định phân loại sai hay kỳ vọng độ trễ chưa được làm rõ.
4. Hạn batch là 24 giờ, P99 là 20 giờ. Bạn báo người dùng thế nào và hệ phía sau xử lý ra sao ở sát hạn?
5. Tính độ dài tiền tố chung mà từ đó batch có cache rẻ hơn chạy qua đêm trên GPU đặt trước của mình.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Batch API | Giảm giá bất đồng bộ | Xử lý nhóm yêu cầu theo cửa sổ, thường có mức giảm giá |
| JSONL | Định dạng batch | Một đối tượng JSON mỗi dòng, dùng cho đầu vào hoặc kết quả theo API |
| Message Batches | Batch Anthropic | API gom yêu cầu Messages |
| Batch Prediction | Batch Vertex | Dịch vụ xử lý lô của Vertex AI |
| Turnaround SLA | Cửa sổ 24 giờ | Hạn xử lý công bố, khác P50 2–6 giờ trong ví dụ |
| Workload triage | Chọn mức tương tác | Chọn đường tương tác, bán tương tác hoặc batch |
| Output schema | Dạng kết quả | Bố cục và ngữ nghĩa kết quả theo nhà cung cấp |
| Stacked discount | Batch cộng cache | Có thể xuống khoảng 10% phí đồng bộ không cache khi đủ điều kiện |

## Đọc thêm

- JSONL và ngữ nghĩa /v1/batches. [OpenAI Batch API](https://platform.openai.com/docs/guides/batch)
- Định dạng batch và tương tác cache_control. [Anthropic Message Batches](https://docs.anthropic.com/en/docs/build-with-claude/batch-processing)
- Cách chạy batch Gemini. [Vertex AI Batch Prediction](https://cloud.google.com/vertex-ai/generative-ai/docs/multimodal/batch-prediction-gemini)
- So sánh giá Anthropic và OpenAI ở mốc được dẫn. [Finout — OpenAI vs Anthropic API Pricing 2026](https://www.finout.io/blog/openai-vs-anthropic-api-pricing-comparison)
- So sánh giá API LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*. [Zen Van Riel — LLM API Cost Comparison 2026](https://zenvanriel.com/ai-engineer-blog/llm-api-cost-comparison-2026/)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/prompt-semantic-caching) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/model-routing)
