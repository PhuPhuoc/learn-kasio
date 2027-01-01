---
schema: 1
id: managed-llm-platforms
legacyId: phase-17-infrastructure-and-production/01-managed-llm-platforms
title: Nền tảng LLM được quản lý — Bedrock, Vertex AI và Azure OpenAI
order: 1
numLabel: "01"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng so chi phí và độ trễ )
prereq: Phase 11 (Kỹ thuật LLM ), Phase 13 (Công cụ và giao thức).
summary: Ba nhà cung cấp đám mây quy mô lớn theo ba chiến lược. AWS Bedrock là
  chợ mô hình với Claude, Llama, Titan, Stability và Cohere sau một API. Azure
  OpenAI dựa vào hợp tác độc quyền với OpenAI và bán đơn vị thông lượng cấp
  trước (Provisioned Throughput Unit, PTU) để đặt trước năng lực xử lý. Vertex
  AI ưu tiên Gemini, với thế mạnh về ngữ cảnh dài và đa phương thức.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/01-managed-llm-platforms/docs/en.md
---

Bài gốc dẫn số đo năm 2026 của Artificial Analysis, khoảng 50 ms trung vị trên Azure và 75 ms trên Bedrock với triển khai cỡ Llama 3.1 405B tương đương. Bài dùng chênh lệch này để giải thích ưu thế của năng lực chuyên dụng so với tài nguyên dùng chung. Quyết định nên dựa trên danh mục mô hình và khả năng quản trị chi phí (FinOps) phù hợp với sản phẩm. Hãy ghi rõ các đánh đổi trước khi chọn.



## Mục tiêu học tập

- Nêu ba chiến lược (chợ mô hình, hợp tác độc quyền, ưu tiên Gemini) và ghép từng chiến lược với một trường hợp sử dụng.
- Giải thích PTU mang lại gì cho Azure OpenAI và vì sao trong phép so sánh của bài, Bedrock theo nhu cầu chậm hơn khoảng 25 ms ở quy mô 405B.
- Vẽ cách quy thuộc chi phí trên từng nền tảng. Xét Application Inference *(chú thích: chạy mô hình đã huấn luyện để dự đoán/sinh kết quả)* Profiles của Bedrock, một project cho mỗi đội ở Vertex và phạm vi tài nguyên cùng PTU đặt trước ở Azure.
- Viết chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* «tối thiểu hai nhà cung cấp» và giải thích chi phí của việc phụ thuộc một nhà cung cấp trong bối cảnh năm 2026.

## Vấn đề

Bạn đã chọn Claude 3.7 Sonnet và cần đưa mô hình vào phục vụ sản phẩm. Có thể gọi thẳng API Anthropic, gọi qua AWS Bedrock hoặc đi qua một gateway. Gọi trực tiếp đơn giản nhất. Bedrock thêm BAA, VPC endpoint, IAM và quy thuộc sử dụng qua CloudWatch. Gateway thêm chuyển dự phòng, hợp nhất hóa đơn và giới hạn tốc độ giữa nhiều nhà cung cấp.

Danh mục là câu hỏi sâu hơn. Khi sản phẩm cần Claude, Llama lẫn Gemini, bạn có thể phải ghép nhiều nền tảng. Các hãng đám mây lớn có chiến lược khác nhau về việc ai cung cấp lớp mô hình. Bài này đối chiếu ba chiến lược, độ trễ, FinOps và rủi ro bị khóa vào một hãng.

## Khái niệm

### Ba chiến lược

**AWS Bedrock** theo mô hình chợ. Danh mục có Claude (Anthropic), Llama (Meta), Titan (AWS tự phát triển), Stability (ảnh), Cohere (embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*), Mistral và các nhóm mô hình ảnh, embedding. Một API, một cơ chế IAM và một đường xuất CloudWatch. AWS đặt cược rằng khách hàng coi trọng khả năng lựa chọn mô hình.

**Azure OpenAI** theo mô hình hợp tác độc quyền. Có GPT-4, 4o, 5, dòng o, DALL·E, Whisper và tinh chỉnh mô hình OpenAI trong trung tâm dữ liệu Azure. Danh mục Azure OpenAI Service dành cho mô hình OpenAI. Các mô hình khác nằm trong sản phẩm riêng Azure AI Foundry. Azure đặt cược vào các mô hình OpenAI tiên tiến cùng các kiểm soát dành cho doanh nghiệp.

**Vertex AI** ưu tiên Gemini. Có Gemini 1.5, 2.0, 2.5 Flash và Pro, cùng Model Garden cho mô hình bên thứ ba. Vertex đặt cược vào đa phương thức với ngữ cảnh dài, nổi bật là ngữ cảnh một triệu token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* của Gemini.

### Chênh lệch độ trễ khi mở rộng

Artificial Analysis chạy benchmark liên tục. Trong so sánh các triển khai tương đương quy mô Llama 3.1 405B mà bài dẫn, thời gian trung vị đến token đầu tiên (TTFT) khoảng 50 ms ở Azure có PTU và 75 ms ở Bedrock dùng theo nhu cầu. Hai gói cấp năng lực khác nhau. PTU đặt trước năng lực GPU cho tenant. Bedrock có Provisioned Throughput tương ứng, giá khởi điểm khoảng 21 USD/giờ mỗi đơn vị theo bài gốc. Phần lớn khách hàng vẫn dùng gói theo nhu cầu.

Gói dùng chung phải cạnh tranh với tải của khách khác. Gói chuyên dụng có phần năng lực đã đặt trước. Nếu SLA yêu cầu TTFT P99 dưới 100 ms, hãy so PTU ở Azure, Provisioned Throughput ở Bedrock và độ dao động của gói dùng chung.

> Số trên là ví dụ ở thời điểm bản gốc. Không suy ra Llama thuộc danh mục Azure OpenAI Service từ phép so theo quy mô. Đối chiếu model, khu vực và cấu hình cụ thể trước khi lấy làm cam kết độ trễ.

### Kinh tế của thông lượng cấp trước

**Azure PTU.** Đặt một phần compute cho suy luận. Với tải dự báo được, có thể tiết kiệm tới khoảng 70% so với theo nhu cầu theo số liệu bài. Trả phí theo giờ dù tài nguyên rảnh. Điểm hòa vốn thường ở khoảng 40–60% mức sử dụng duy trì.

**Bedrock Provisioned Throughput.** Khoảng 21–50 USD/giờ tùy model và khu vực theo bài dẫn. Điểm hòa vốn cỡ nửa mức sử dụng cực đại. Có yêu cầu cam kết theo tháng trong ví dụ.

**Vertex.** Năng lực đặt trước bán theo SKU Gemini. Giá tùy model và khu vực, ít được quảng bá công khai hơn.

### Khác biệt về quy thuộc chi phí FinOps

**Bedrock Application Inference Profiles** cung cấp quy thuộc chi phí gốc theo profile. Gắn các nhãn `team`, `product`, `feature`, chuyển lượt gọi qua profile, dùng số liệu CloudWatch để tách mức dùng theo profile. Bản gốc ghi tính năng từ năm 2025 và đánh giá mức chi tiết cao. Thực tế dùng tag phân bổ chi phí trong dữ liệu thanh toán cho phần hóa đơn và CloudWatch cho số liệu mức dùng.

**Vertex** tổ chức project GCP theo đội, gắn nhãn từng tài nguyên rồi tổng hợp trong BigQuery Billing Export và DataStudio. Tốn công khai báo nhưng có thể dùng SQL tùy ý trên dữ liệu phí.

**Azure** dựa vào phạm vi subscription và resource group cùng thẻ. PTU đặt trước là mục chi phí riêng. Thẻ gắn với tài nguyên, nên quy thuộc mỗi lượt gọi cần số liệu tùy chỉnh trong Application Insights hoặc gateway thêm header.

Theo bài gốc, Bedrock thuận tiện nhất với tính năng sẵn có, Vertex linh hoạt nhất qua BigQuery, còn Azure cần đo bổ sung để thấy chi phí chi tiết.

### Rủi ro phụ thuộc nhà cung cấp năm 2026

Chọn một hãng từng hợp lý khi một model dẫn trước lâu. Trong bối cảnh bài, vị trí dẫn đầu đổi nhanh, ví dụ Claude 3.7, Gemini 2.5 và GPT-5 qua các quý. Phụ thuộc một hãng có thể chặn quyền tiếp cận nhiều mô hình dẫn đầu.

Mẫu triển khai đặt tối thiểu hai nhà cung cấp cho đường gọi LLM thiết yếu. Bedrock kết hợp Azure OpenAI là một ví dụ, với Claude ở bên này, GPT ở bên kia và chuyển dự phòng qua cùng gateway. Bản gốc cho rằng chênh lệch phí nhỏ nếu gateway chọn tuyến tốt, còn lợi ích về tính sẵn sàng rõ khi có sự cố như sự cố Azure OpenAI tháng 1/2025 hoặc AWS us-east-1.

### Nơi lưu trú dữ liệu, BAA và ngành chịu quản lý

- **Bedrock:** BAA ở nhiều khu vực, VPC endpoint và guardrail, thường được cân nhắc cho fintech.
- **Azure OpenAI:** Các kiểm soát/chứng nhận được bài dẫn gồm HIPAA, SOC 2, ISO 27001 và lựa chọn lưu trú dữ liệu tại EU. Phù hợp để cân nhắc cho doanh nghiệp chịu quản lý.
- **Vertex:** Các lựa chọn HIPAA, GDPR và lưu trú theo khu vực trong bộ tuân thủ Google Cloud.

Đối chiếu chính sách lưu dữ liệu, xử lý log và quyền quét prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* hoặc đầu ra để giám sát lạm dụng. Bản gốc nói nhiều dịch vụ bật mặc định và đường doanh nghiệp có thể xin loại trừ. Phạm vi BAA và điều khoản chỉ áp dụng cho dịch vụ, cấu hình và khu vực được xác nhận trong hợp đồng.

### Số liệu cần nhớ

- TTFT trung vị của Azure trên triển khai tương đương cỡ Llama 3.1 405B trong bài khoảng 50 ms với PTU.
- TTFT trung vị của Bedrock theo nhu cầu khoảng 75 ms.
- Bedrock Provisioned Throughput khoảng 21–50 USD/giờ mỗi đơn vị.
- Azure PTU hòa vốn quanh mức sử dụng duy trì 40–60%.
- Khi mức sử dụng cao, PTU có thể tiết kiệm tới 70% so với theo nhu cầu.

![Ba chiến lược nền tảng LLM được quản lý](assets/01-managed-llm-platforms.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/managed-llm-platforms/code/main.py) so ba nền tảng trên tải tổng hợp. Demo mô phỏng chi phí theo nhu cầu và PTU, độ dao động TTFT và mức chi tiết quy thuộc chi phí. Chạy để xem khi nào PTU hòa vốn và khi nào danh mục rộng đáng đổi lấy chênh lệch TTFT.

## Đưa vào dự án

[`outputs/skill-managed-platform-picker.md`](/api/resources/ai-engineering/infrastructure-and-production/managed-llm-platforms/outputs/skill-managed-platform-picker.md) nhận hồ sơ tải gồm model, SLA TTFT, lượng dùng mỗi ngày và yêu cầu tuân thủ, rồi đề xuất nền tảng chính, đường dự phòng và cách đo chi phí FinOps.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/managed-llm-platforms/code/main.py). Với mô hình cỡ 70B, ở mức sử dụng duy trì nào Azure PTU rẻ hơn gói theo nhu cầu? Tính điểm hòa vốn và so với khoảng 40–60% được dẫn.
2. Sản phẩm cần Claude 3.7 Sonnet và GPT-4o. Thiết kế triển khai hai nhà cung cấp. Model đặt ở hãng nào, dùng gateway gì và chính sách chuyển dự phòng ra sao?
3. Khách hàng y tế chịu quản lý cần BAA, lưu trú dữ liệu ở US-East và TTFT P99 dưới 100 ms. Chọn nền tảng và biện minh bằng ba tính năng cụ thể.
4. Hóa đơn Bedrock tăng gấp bốn tháng này dù lưu lượng giữ nguyên. Nếu thiếu Application Inference Profiles, bạn truy nguyên chi phí thế nào? Có profile rồi cần bao lâu?
5. Đọc trang giá API Anthropic và Bedrock. Với tải Claude 100 triệu token/tháng, tính phương án rẻ nhất trong API Anthropic trực tiếp, Bedrock theo nhu cầu và Bedrock Provisioned Throughput.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Bedrock | Dịch vụ LLM của AWS | Chợ model có Claude, Llama, Titan, Mistral và Cohere |
| Azure OpenAI | ChatGPT trên Azure | Mô hình OpenAI trong trung tâm dữ liệu Azure với kiểm soát doanh nghiệp |
| Vertex AI | LLM của Google | Nền tảng ưu tiên Gemini, có Model Garden cho bên thứ ba |
| PTU | Năng lực chuyên dụng | Đơn vị thông lượng cấp trước, tính tiền theo giờ |
| Application Inference Profile | Gắn thẻ Bedrock | Profile mức dùng/chi phí theo sản phẩm, có thẻ và số liệu CloudWatch |
| Model Garden | Danh mục Vertex | Phần danh mục chứa mô hình bên thứ ba bên cạnh Gemini |
| Tối thiểu hai nhà cung cấp | Dự phòng LLM | Đường LLM thiết yếu có từ hai hãng đám mây lớn |
| BAA | Hồ sơ HIPAA | Business Associate Agreement, thỏa thuận có liên quan khi xử lý PHI |
| Abuse monitoring | Giám sát lạm dụng | Nhà cung cấp quét đầu vào hoặc đầu ra. Doanh nghiệp có thể có tùy chọn loại trừ |

## Đọc thêm

- Bảng giá chính thức và giá thông lượng cấp trước. [AWS Bedrock Pricing](https://aws.amazon.com/bedrock/pricing/)
- Kinh tế PTU và biểu giá. [Azure OpenAI Service Pricing](https://azure.microsoft.com/en-us/pricing/details/azure-openai/)
- Các bậc giá Gemini và phụ phí Model Garden. [Vertex AI Generative AI Pricing](https://cloud.google.com/vertex-ai/generative-ai/pricing)
- Benchmark độ trễ và thông lượng liên tục theo nhà cung cấp. [Artificial Analysis LLM Leaderboard](https://artificialanalysis.ai/)
- Khung ra quyết định cho lãnh đạo kỹ thuật doanh nghiệp. [The AI Journal — AWS Bedrock vs Azure OpenAI CTO Guide 2026](https://theaijournal.co/2026/03/aws-bedrock-vs-azure-openai/)
- Đối chiếu các cách quy thuộc chi phí. [Finout — Bedrock vs Vertex vs Azure FinOps](https://www.finout.io/blog/bedrock-vs.-vertex-vs.-azure-cognitive-a-finops-comparison-for-ai-spend)

---

[Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/inference-platform-economics)
