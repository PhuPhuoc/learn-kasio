---
schema: 1
id: finops-llms
legacyId: phase-17-infrastructure-and-production/27-finops-llms
title: FinOps cho LLM — Kinh tế đơn vị và quy thuộc chi phí đa tenant
order: 27
numLabel: "27"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng quy thuộc phí và kill switch)
prereq: Phase 17 · 13 (Observability), Phase 17 · 14 (Caching).
summary: Chi phí API model gắn với giao dịch token thay vì giờ chạy tài nguyên.
  Thiết kế prompt, cửa sổ ngữ cảnh và độ dài đầu ra trở thành quyết định chi
  phí. Gắn ngay ba chiều `user_id` để hiểu phí trên người, `task_id` + `route`
  cho phí theo tác vụ và `tenant_id` để tính hiệu quả từng khách hàng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/27-finops-llms/docs/en.md
---

Tách bốn lớp token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, gồm prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, bộ nhớ và phản hồi. Thang thực thi ví dụ có rate limit khoảng 2–3 lần tải đỉnh dự kiến, trần chi tiêu ngày khoảng 1,5–3 lần mức cam kết, rồi tự tạm dừng khi z-score chi tiêu vượt bốn. Dùng 429 với `Retry-After` ở rate limit, báo động và siết tốc độ khi tới trần, gọi trực ca khi tự dừng. Quy thuộc bằng tag, nối trace ID với hóa đơn, lấy mẫu, mô hình ước lượng hoặc luồng sự kiện. Chọn chi phí mỗi việc được giải quyết hay mỗi artifact làm chỉ số đơn vị.



## Mục tiêu học tập

- Giải thích giới hạn của thẻ tài nguyên và bậc giá khi áp vào lượt gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*, rồi nêu ba chiều quy thuộc phí.
- Liệt kê bốn lớp token và vì sao gộp làm khó tìm nguồn phí.
- Thiết kế thang rate limit, trần chi và kill switch cho sản phẩm đa tenant.
- Chọn chỉ số phí mỗi truy vấn được giải quyết hoặc artifact hoàn thành.

## Vấn đề

Hóa đơn là 40.000 USD nhưng bạn chưa biết tenant nào tiêu, tính năng nào tạo chi phí, người dùng nào dùng bất thường và phí tăng vì prompt phình, công cụ hay ngữ cảnh bộ nhớ.

Thẻ tài nguyên EC2/S3 có thể đi vào hóa đơn. Lượt gọi LLM thường cần ứng dụng tự đóng dấu người dùng, tác vụ và tenant ở nơi tạo yêu cầu rồi giữ đường liên kết tới billing. Bổ sung thẻ sau khi đã chạy thường thiếu dữ liệu ở nhiều trường hợp.

## Khái niệm

### Ba chiều quy thuộc

**Theo người dùng (`user_id`).** Ai tiêu bao nhiêu, phục vụ định giá theo seat, thảo luận mở rộng và nhận diện người dùng nhiều.

**Theo tác vụ (`task_id` và `route`).** Màn hình hay tính năng nào tốn bao nhiêu, giúp sắp ưu tiên hoặc điều chỉnh tính năng đắt.

**Theo tenant (`tenant_id`).** Khách nào có lợi nhuận, phục vụ giá gia hạn, ngưỡng gói và unit economics.

Gắn cả ba ở nguồn phát yêu cầu.

### Bốn lớp token

| Lớp | Ví dụ | Tỷ trọng minh họa |
| --- | --- | ---: |
| Prompt | System và input người dùng | 40–60% |
| Công cụ | Kết quả tool được đưa lại cho model | 20–40% trong tải tác nhân |
| Bộ nhớ | Hội thoại trước hoặc tài liệu truy xuất | 10–30% |
| Phản hồi | Token model tạo | 10–30% |

Các khoảng minh họa cho tải khác nhau. Ghi các lớp riêng trong schema để biết tối ưu phần nào.

### Thang thực thi

1. **Rate limit theo tenant.** Đặt khoảng 2–3 lần đỉnh kỳ vọng trong ví dụ. Trả 429 cùng `Retry-After` để khách điều tiết tải.
2. **Trần chi tiêu ngày.** Đặt khoảng 1,5–3 lần mốc ngày theo hợp đồng trong ví dụ. Khi chạm, siết rate limit và báo đội phụ trách khách hàng.
3. **Kill switch.** Khi z-score chi tiêu vượt bốn so với baseline tenant, tự tạm dừng theo chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*, báo người trực và chuyển cấp vận hành. Với tenant ít dữ liệu, đặt thêm ngưỡng tuyệt đối để tránh dao động nhỏ kích hoạt dừng.

### Các mẫu quy thuộc chi phí

- **Tag-and-aggregate:** đóng dấu metadata ở header, tổng hợp sau. Dễ làm, độ chính xác tùy đường truyền và nơi thu.
- **Nối telemetry với hóa đơn:** join theo trace ID hoặc ID đối soát. Bài đánh giá đây là mẫu chính xác nhất khi có khóa tin cậy.
- **Lấy mẫu rồi ngoại suy:** lấy 5–10% và nhân hệ số. Rẻ cho ước lượng thô, có thể bỏ sót đuôi.
- **Phân bổ bằng mô hình:** hồi quy nguồn chi phí cho dữ liệu cũ thiếu thẻ.
- **Event sourcing:** ghi chi phí thành sự kiện Kafka hoặc Kinesis rồi xử lý theo luồng.
- **Streaming thời gian thực:** cập nhật dashboard dưới một giây trong cấu hình ví dụ.

### Đơn vị chi phí phải gắn với kết quả

Chỉ số USD/triệu token hữu ích khi so biểu giá. Để theo kinh tế sản phẩm, canh chi phí theo:

- Một ticket hỗ trợ được giải quyết.
- Một bài nội dung được tạo.
- Một tác vụ tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* hoàn thành.
- Một phút phiên người dùng.

Phân biệt tác vụ hoàn tất và thử lại để phần tiết kiệm phản ánh kết quả thật.

### Dạng dấu vết quy thuộc chi phí

```
trace_id: abc123
  user_id: u_42
  tenant_id: t_7
  task_id: task_classify_doc
  route: model_haiku
  layers:
    prompt_tokens: 1800
    tool_tokens: 600
    memory_tokens: 400
    response_tokens: 150
  cost_usd: 0.0135
  cached_input: true
  batch: false
```

Phát dữ liệu mỗi lượt gọi, lưu vào data lake, tổng hợp theo các chiều. Stack observability của bài 13 là nơi thu và nối dấu vết.

### Cộng gộp các biện pháp tiết kiệm

Cache, batch *(chú thích: nhóm mẫu xử lý cùng lúc)*, định tuyến và gateway phối hợp:

- L2 cache (bài 14) có thể giảm giá input khoảng mười lần.
- Batch (bài 15) có thể giảm khoảng 50%.
- Chọn model rẻ (bài 16) có ca giảm tới khoảng 60% chi phí.
- Gateway (bài 19) chuẩn hóa dự phòng và kiểm thử lại để tránh lượt gọi dư.

Trường hợp thuận lợi trong bài xuống khoảng 5–10% baseline. Nhiều đội chỉ áp dụng hai hoặc ba cơ chế. Không nhân máy móc các tỷ lệ vì mỗi mức áp vào phần tải đủ điều kiện riêng.

### Số liệu cần nhớ

- Ba chiều quy thuộc là theo người, tác vụ và tenant.
- Bốn lớp token là prompt, công cụ, bộ nhớ và phản hồi.
- Z-score trên bốn kích hoạt dừng trong ví dụ.
- Chỉ số đơn vị gắn với một truy vấn được giải quyết.
- Cộng gộp tối ưu trong điều kiện tốt có thể còn 5–10% chi phí baseline.

![Quy thuộc lượt gọi và kiểm soát chi tiêu tenant](assets/27-finops-llms.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/finops-llms/code/main.py) mô phỏng dịch vụ LLM nhiều tenant và ba tầng thực thi. Nó chèn tải chi tiêu bất thường để minh họa kill switch.

## Đưa vào dự án

[`outputs/skill-finops-plan.md`](/api/resources/ai-engineering/infrastructure-and-production/finops-llms/outputs/skill-finops-plan.md) nhận sản phẩm và quy mô, rồi thiết kế schema chi phí và thang áp hạn mức.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/finops-llms/code/main.py). Z-score nào kích hoạt kill switch và bạn chọn ngưỡng ra sao?
2. Thiết kế dashboard chi phí theo tenant và tác vụ. Nêu năm view xây đầu tiên.
3. Tenant lớn nhất đang lỗ theo kinh tế đơn vị. Xếp ba can thiệp theo mức ảnh hưởng tới khách hàng.
4. Tính chi phí mỗi ticket đã giải quyết, biết ba triệu token/ticket, khoảng 800 ticket/ngày, toàn bộ là input cache GPT-5 ở mức giá lúc ra mắt 0,125 USD/triệu token. Kiểm biểu giá hiện hành nếu dùng để dự toán.
5. Gắn thẻ hồi tố khi nào còn dùng được? Nêu điều kiện chấp nhận và sai số cần báo.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Per-user attribution | Phí theo người dùng | `user_id` gắn với lượt gọi |
| Per-task attribution | Phí tính năng | `task_id` và `route` nhận diện mặt sản phẩm |
| Per-tenant attribution | Phí theo khách | `tenant_id` để tính kinh tế đơn vị |
| Four token layers | Lớp chi phí | Prompt, tool, memory và response |
| Rate limit | Cổng 429 | Hạn tốc độ tenant tại gateway |
| Daily spend cap | Trần ngày | Ngân sách theo tenant có cảnh báo |
| Kill switch | Tạm dừng tự động | Tạm ngưng tiêu theo ngưỡng bất thường đã định |
| Cost per resolved | Chi phí theo kết quả | Tính tiền trên tác vụ giải quyết thành công |
| Telemetry joiner | Nối trace với billing | Đối soát qua ID của lượt gọi |
| Stacked optimization | Kết hợp tối ưu | Cache, batch, route và gateway có thể giảm mạnh phí |

## Đọc thêm

- Tổng quan FinOps cho AI. [FinOps Foundation — FinOps for AI Overview](https://www.finops.org/wg/finops-for-ai-overview/)
- Định nghĩa và triển khai chi phí đơn vị. [FinOps School — Cost per Unit 2026 Guide](https://finopsschool.com/blog/cost-per-unit/)
- Quy thuộc chi phí tác nhân LLM. [Digital Applied — LLM Agent Cost Attribution 2026](https://www.digitalapplied.com/blog/llm-agent-cost-attribution-guide-production-2026)
- Kinh tế LLM được quản lý trên Azure OpenAI. [PointFive — Managed LLMs in Azure OpenAI](https://www.pointfive.co/blog/finops-for-ai-economics-of-managed-llms-in-azure-open-ai)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/compliance-frameworks) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/self-hosted-serving-selection)
