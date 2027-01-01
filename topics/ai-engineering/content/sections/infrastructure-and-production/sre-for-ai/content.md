---
schema: 1
id: sre-for-ai
legacyId: phase-17-infrastructure-and-production/23-sre-for-ai
title: SRE cho AI — Tác nhân ứng phó sự cố, runbook và phát hiện sớm
order: 23
numLabel: "23"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng triage đa tác nhân )
prereq: Phase 17 · 13 (Observability), Phase 17 · 24 (Chaos engineering).
summary: AI SRE dùng RAG để dựa vào log, runbook và topology, hỗ trợ điều tra,
  ghi chép và điều phối sự cố. Mẫu năm 2026 trong bài có tác nhân giám sát điều
  phối các tác nhân chuyên log, metric và runbook. AI đề xuất truy vấn, giả
  thuyết và bằng chứng. Người trực phê duyệt quyết định. Datadog Bits AI và
  Azure SRE Agent là ví dụ sản phẩm managed.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md
---

NeuBird Hawkeye phân tích độc lập với hai model để quan sát đồng thuận hoặc bất đồng. Bộ nhớ vận hành giữ tri thức qua thay đổi nhân sự. Tự động khắc phục chỉ nên chạy hành động hẹp trong guardrail như restart pod hoặc quay lại đúng lần triển khai đã chỉ định. Bài gốc dẫn tuyên bố từ nghiên cứu MIT có 89% sự cố được dự báo sớm 10–15 phút bằng log lịch sử, nhiệt độ GPU và lỗi API, cùng dự báo 95% LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* doanh nghiệp có failover tự động cuối 2026.



## Mục tiêu học tập

- Vẽ tầng giám sát, tác nhân chuyên log, metric, runbook và cổng người duyệt quyết định.
- Giải thích vì sao khắc phục tự động chỉ giới hạn hành động như restart pod hoặc quay lại deploy cũ, với quyền hẹp.
- Mô tả đánh giá đối chiếu hai model trong mẫu NeuBird Hawkeye và cách chuyển cho người khi bất đồng.
- Đọc con số 89% phát hiện sớm theo mức tin cậy của nguồn, rồi xác định hành động vận hành cần đi cùng dự báo.

## Vấn đề

Kỹ sư trực được gọi lúc ba giờ sáng vì tỷ lệ lỗi checkout cao. Họ kiểm tra Datadog, Loki, ba runbook và nhật ký deploy. Nửa giờ sau mới thấy vLLM OOM khi KV tăng đột biến. Khởi động lại pod làm lỗi lắng xuống.

Hai mươi phút đầu có thể giao cho tác nhân có giám sát. Nó nhóm log theo dịch vụ, liên hệ với deploy vừa rồi, tìm runbook qua RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* và đưa giả thuyết trước lúc người trực mở Datadog. Hành động tự động đòi quy định khác. Restart pod hoặc tăng pool trong giới hạn có thể được duyệt trước; thay kiến trúc cần quy trình thay đổi riêng.

## Khái niệm

### Kiến trúc đa tác nhân

![Người trực phê duyệt trên cùng một bộ bằng chứng](assets/23-sre-for-ai-1.png)

Tác nhân giám sát chia sự cố thành truy vấn con. Chuyên gia có công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* tìm log, PromQL và tìm tài liệu. Supervisor gộp giả thuyết với bằng chứng. Người trực có thể chấp thuận hoặc yêu cầu điều tra hướng khác.

### Phạm vi khắc phục tự động

**Hành động hẹp được duyệt trước:** restart pod, rollback một deploy cụ thể, scale pool trong giới hạn, bật cờ đã phê duyệt.

**Thay đổi cần quy trình riêng:** đổi topology, chỉnh giới hạn tài nguyên ngoài phạm vi, deploy code mới, đổi IAM, chỉnh cơ sở dữ liệu. Phạm vi cho phép có thể mở dần theo độ trưởng thành và lịch sử kiểm chứng.

### Đánh giá đối chiếu kiểu NeuBird Hawkeye

Hai model phân tích sự cố độc lập. Đồng thuận nguyên nhân là một tín hiệu mạnh hơn kết luận đơn lẻ, còn bất đồng đưa cả hai giả thuyết cho người trực. Đối chiếu với bằng chứng gốc để giảm rủi ro hai model cùng mắc một lỗi.

### Bộ nhớ vận hành

Khi nhân sự rời đội, kiến thức truyền miệng có thể mất. Lưu runbook và biên bản hậu kiểm trong kho vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* để tác nhân truy xuất khi có sự cố mới. Kỹ sư mới có thể dùng cùng lịch sử đã được ghi và phân quyền.

### Dự báo trước sự cố

Bài gốc dẫn nghiên cứu MIT năm 2025 với 89% sự cố trong tập kiểm thử được phát hiện trước 10–15 phút, từ log, nhiệt độ GPU và mẫu lỗi API. Danh mục gốc chưa chỉ rõ bài báo sơ cấp cho con số này. Dùng như tuyên bố cần kiểm chứng, tránh xem là mức dự báo của hệ bạn.

Một dự báo cần có chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* ứng phó. Tùy trường hợp, có thể gửi pager, drain trước hoặc scale trước trong quyền hạn đã duyệt. Cần đo cả báo động giả và hiệu quả của hành động.

### Sản phẩm trong bối cảnh 2026

- **Datadog Bits AI** là trợ lý SRE trong Datadog.
- **Azure SRE Agent** gắn với nền Azure.
- **NeuBird Hawkeye** có mẫu phân tích đối chiếu và bộ nhớ vận hành.
- **PagerDuty AIOps** hỗ trợ phân loại và gộp cảnh báo trùng.
- **Incident.io Autopilot** hỗ trợ chỉ huy và điều phối sự cố.

### Runbook dưới dạng mã

Chuyển trang Confluence rời rạc thành Markdown có phiên bản và cấu trúc, gồm triệu chứng, giả thuyết, kiểm chứng và hành động. Cấu trúc ổn định giúp RAG truy xuất đúng bước và đội có thể kiểm duyệt thay đổi runbook.

### Số liệu và mẫu cần nhớ

- Bản gốc dẫn 89% với thời gian báo trước 10–15 phút, cần xác minh nguồn và điều kiện đo.
- Triage đa tác nhân có supervisor, chuyên gia log/metric/runbook và người duyệt.
- Tự khắc phục trong phạm vi hẹp, như restart pod, rollback deploy hay scale trong giới hạn.
- Hai model độc lập giúp thấy bất đồng. Dùng bằng chứng quan sát để xác nhận nguyên nhân.

![Ứng phó sự cố với tác nhân, bằng chứng và quyền hẹp](assets/23-sre-for-ai.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/sre-for-ai/code/main.py) mô phỏng triage. Tác nhân log tìm lỗi, tác nhân metric tìm đột biến CPU, tác nhân runbook ghép với lỗi đã biết. Supervisor xếp hạng giả thuyết.

## Đưa vào dự án

[`outputs/skill-ai-sre-plan.md`](/api/resources/ai-engineering/infrastructure-and-production/sre-for-ai/outputs/skill-ai-sre-plan.md) nhận cách trực hiện tại, lượng sự cố và độ trưởng thành của đội để lập kế hoạch AI SRE.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/sre-for-ai/code/main.py). Nếu tác nhân log và metric bất đồng, supervisor xử lý thế nào?
2. Định nghĩa ba hành động tự khắc phục an toàn cho dịch vụ của bạn. Giải thích phạm vi và cách kiểm soát từng hành động.
3. Viết template runbook có mục, trường bắt buộc và lệnh kiểm chứng.
4. Dự báo cảnh báo sớm 12 phút. Chính sách của bạn chọn pager, drain trước, hay cả hai?
5. Đội ba người nên triển khai AI SRE vào 2026 hay chờ? Phân tích độ trưởng thành, số lượng sự cố và rủi ro.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| AI SRE | Trợ lý trực hệ thống | Dùng LLM để điều tra và điều phối sự cố |
| Supervisor agent | Điều phối viên | Chia sự cố thành truy vấn con và tổng hợp |
| Specialized agent | Tác nhân chuyên môn | Chuyên log, metric hoặc runbook và có công cụ phù hợp |
| Auto-remediation | Khắc phục tự động | Hành động hẹp đã được phê duyệt trước |
| Operational memory | Kho tri thức vận hành | Runbook và hậu kiểm để RAG tra lại |
| Adversarial eval | Đối chiếu hai model | Phân tích độc lập và chuyển cấp khi khác nhau |
| NeuBird Hawkeye | SRE đối chiếu | Sản phẩm áp dụng hai phép phân tích và bộ nhớ |
| Bits AI | Tác nhân SRE Datadog | Dịch vụ AI SRE được quản lý |
| Pre-incident prediction | Phát hiện sớm | Dự báo trước sự cố, thời gian dẫn phụ thuộc phép đo |

## Đọc thêm

- Tổng quan AI SRE năm 2026. [incident.io — AI SRE Complete Guide 2026](https://incident.io/blog/what-is-ai-sre-complete-guide-2026)
- Vai trò người trực trong AI SRE. [InfoQ — Human-Centred AI for SRE](https://www.infoq.com/news/2026/01/opsworker-ai-sre/)
- Bức tranh AI trong SRE. [DZone — AI in SRE 2026](https://dzone.com/articles/ai-in-sre-whats-actually-coming-in-2026)
- Trang sản phẩm Bits AI. [Datadog Bits AI](https://www.datadoghq.com/product/bits-ai/)
- Trang NeuBird Hawkeye. [NeuBird Hawkeye](https://www.neubird.ai/)
- Danh sách tài nguyên AI SRE. [awesome-ai-sre](https://github.com/agamm/awesome-ai-sre)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/load-testing-llm-apis) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/chaos-engineering-llm)
