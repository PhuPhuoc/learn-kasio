---
schema: 1
id: chaos-engineering-llm
legacyId: phase-17-infrastructure-and-production/24-chaos-engineering-llm
title: Chaos engineering cho LLM sản xuất
order: 24
numLabel: "24"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng thí nghiệm chaos)
prereq: Phase 17 · 23 (SRE cho AI), Phase 17 · 13 (Observability).
summary: Trước khi thử trên sản xuất, cần SLI/SLO, trace/metric/log, rollback tự
  động, runbook và người trực. Bốn mặt phẳng gồm điều khiển lịch thử, đích bị
  tác động, an toàn để lọc lưu lượng và dừng thử, và quan sát. Kết quả quay về
  điều chỉnh SLO và biện pháp vận hành.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/24-chaos-engineering-llm/docs/en.md
---

Tạm dừng nếu tốc độ tiêu ngân sách lỗi ngày vượt gấp hai dự kiến trong ví dụ. Dùng cửa sổ hạn chế cảnh báo theo phạm vi và gắn trace ID để khử trùng. Nhịp tham chiếu gồm canary nhỏ hằng tuần, game day hằng tháng và audit khả năng phục hồi hằng quý. Lỗi dành cho LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* gồm quá tải bộ nhớ, lỗi mạng, hãng model lỗi, prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* sai định dạng và bão thu hồi KV. Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* có Harness Chaos Engineering, LitmusChaos và Chaos Mesh.



## Mục tiêu học tập

- Nêu năm điều kiện cần là SLI/SLO, quan sát, rollback, runbook và người trực, giải thích tác dụng của từng điều kiện.
- Vẽ bốn mặt phẳng và vòng phản hồi vào SLO.
- Nêu năm kịch bản LLM, gồm bộ nhớ, mạng, lỗi nhà cung cấp, prompt sai định dạng và bão thu hồi KV.
- Chọn Harness, LitmusChaos hoặc Chaos Mesh theo stack.

## Vấn đề

Các stack LLM có lỗi lạ so với dịch vụ HTTP thường. Một prompt 4K có dữ liệu bất thường làm tokenizer *(chú thích: công cụ chia văn bản thành token)* chậm 12 giây trong ví dụ. Một nhà cung cấp trả 429, gateway retry, tải đồng thời tăng tới mức OOM. Bão thu hồi KV sau một đợt tải đột biến gây prefill lại hàng loạt và bão hòa compute. Thử làm lỗi có kiểm soát trong môi trường được phép để thấy phản ứng toàn hệ.

## Khái niệm

### Điều kiện trước khi thử

1. **SLI và SLO:** có chỉ số và mục tiêu rõ để biết trạng thái bình thường.
2. **Observability:** trace, số đo và log đã đưa lên dashboard.
3. **Rollback tự động:** có đường đổi cờ/chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* như bài 20.
4. **Runbook:** có cấu trúc như bài 23.
5. **Người trực:** chỉ định người phản ứng và kết thúc thí nghiệm khi cần.

Thiếu một trong các lớp này làm khó phân biệt sự cố tự nhiên, tác động của thí nghiệm và khi nào nên dừng.

### Bốn mặt phẳng và vòng phản hồi

**Điều khiển:** lịch thí nghiệm qua workflow Litmus, lịch Chaos Mesh hoặc giao diện Harness.

**Đích:** dịch vụ, pod, node, load balancer và kho dữ liệu nằm trong phạm vi thử.

**An toàn:** nút dừng khẩn, cửa sổ lọc cảnh báo, giới hạn phạm vi ảnh hưởng và cổng ngân sách lỗi.

**Quan sát:** chỉ số vận hành bình thường cùng đối chiếu trace ID để tách lỗi do phép thử.

**Phản hồi:** dùng kết quả chỉnh SLO, cập nhật runbook và sửa code.

### Guardrail cho thí nghiệm

- **Cảnh báo tốc độ tiêu:** dừng thử nếu tốc độ tiêu ngân sách lỗi hằng ngày vượt hai lần dự kiến trong ví dụ.
- **Cửa sổ giảm nhiễu:** chỉ lọc thông báo đã xác định thuộc phạm vi thí nghiệm. Giữ cảnh báo quan trọng độc lập để phát hiện sự cố tự nhiên.
- **Đối chiếu trace ID:** gắn dấu cho yêu cầu thí nghiệm để người trực truy nguyên và gộp cảnh báo trùng.

### Năm thí nghiệm riêng cho LLM

1. **Quá tải bộ nhớ:** trong môi trường kiểm thử, dùng tải ngữ cảnh dài và đồng thời cao để mô phỏng áp lực KV và preempt. Quan sát service từ chối có kiểm soát hay crash.
2. **Lỗi mạng:** mô phỏng mất kết nối giữa gateway và backend kiểm thử. Đo fallback có đáp ứng SLA không (bài 19).
3. **Sự cố nhà cung cấp:** cấu hình stub trả 429 cho mọi yêu cầu, rồi kiểm policy có chuyển sang hãng dự phòng không (bài 16 và 19).
4. **Prompt sai định dạng:** dùng fixture kiểm thử Unicode hợp lệ và đầu vào lỗi ở các độ dài được phép. Đo giới hạn thời gian tokenizer và xem một request có chặn cả worker không.
5. **Bão thu hồi KV:** tạo áp lực block cache trong cụm kiểm thử vLLM. Quan sát LMCache có khôi phục yêu cầu hay dịch vụ xuống cấp.

### Nhịp tổ chức

- **Hằng tuần:** thí nghiệm canary nhỏ ở staging, có thể tối đa một phần nhỏ như 5% sản xuất khi đã đủ điều kiện.
- **Hằng tháng:** game day theo một kịch bản, có các đội liên quan và biên bản hậu kiểm.
- **Hằng quý:** audit khả năng phục hồi liên đội và cập nhật sơ đồ phụ thuộc.

### Công cụ

- **Harness Chaos Engineering:** thương mại, đề xuất thử nghiệm bằng AI, giảm phạm vi ảnh hưởng và tích hợp công cụ MCP.
- **LitmusChaos:** công cụ workflow Kubernetes, dự án CNCF theo bài. Kiểm trạng thái cấp dự án hiện tại nếu tiêu chí chọn yêu cầu.
- **Chaos Mesh:** dùng CRD Kubernetes, dự án CNCF theo bài.
- **Gremlin:** thương mại, phạm vi thử nghiệm rộng.
- **AWS FIS và Azure Chaos Studio:** dịch vụ được quản lý trên đám mây.

### Bắt đầu nhỏ

Trong cụm được phép, dừng một replica decode dưới tải đều và quan sát đổi tuyến, thời gian hồi phục. Nếu đã đo và có nút dừng, tăng phạm vi sang mô phỏng lỗi mạng.

Một phép thử riêng LLM là stub một tuyến mô phỏng 429 khoảng năm phút rồi quan sát fallback. Lỗi có thể ở cấu hình dự phòng ít khi được kích hoạt.

### Số liệu cần nhớ

- Bốn mặt phẳng là điều khiển, đích, an toàn và quan sát.
- Bài tạm dừng ở hai lần tốc độ tiêu ngân sách lỗi dự kiến.
- Nhịp ví dụ gồm canary tuần, game day tháng, audit quý.
- Năm thí nghiệm bao phủ bộ nhớ, mạng, nhà cung cấp, đầu vào sai định dạng và bão KV.

![Bốn mặt phẳng trong thí nghiệm chaos](assets/24-chaos-engineering-llm.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/chaos-engineering-llm/code/main.py) mô phỏng ba thí nghiệm cùng cổng mặt phẳng an toàn, in thí nghiệm nào sẽ bị dừng khi vượt tốc độ tiêu ngân sách lỗi.

## Đưa vào dự án

[`outputs/skill-chaos-plan.md`](/api/resources/ai-engineering/infrastructure-and-production/chaos-engineering-llm/outputs/skill-chaos-plan.md) dùng stack và độ trưởng thành để chọn ba thí nghiệm đầu cùng công cụ.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/chaos-engineering-llm/code/main.py). Thí nghiệm nào kích hoạt cổng burn-rate và vì sao?
2. Thiết kế năm thí nghiệm đầu cho RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* chạy vLLM trên môi trường được phép. Đặt tiêu chí thành công.
3. Cảnh báo burn-rate dừng thử nghiệm. Phân biệt nguyên nhân từ chaos hay một sự cố tự nhiên bằng dữ liệu gì?
4. Phân tích nên thử trên sản xuất hay staging. Nêu điều kiện an toàn khiến thử trên sản xuất có giá trị.
5. Nêu ba dạng lỗi LLM cần mô phỏng ngoài lỗi mạng chung.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| SLI/SLO | Mục tiêu dịch vụ | Chỉ số và ngưỡng mục tiêu cần có trước khi thử |
| Blast radius | Phạm vi ảnh hưởng | Dịch vụ và người dùng có thể bị tác động |
| Burn-rate alert | Cổng ngân sách lỗi | Cảnh báo tốc độ tiêu ngân sách vượt ngưỡng |
| Game day | Diễn tập liên đội | Buổi thử theo kịch bản có lịch |
| LitmusChaos | Kubernetes workflow | Công cụ chaos dùng workflow |
| Chaos Mesh | Kubernetes CRD | Công cụ chaos dùng tài nguyên Kubernetes |
| Harness CE | Chaos có trợ giúp AI | Sản phẩm Harness với gợi ý thí nghiệm |
| Malformed prompt | Prompt sai định dạng | Đầu vào kiểm parser, tokenizer và giới hạn xử lý |
| KV eviction storm | Bão thu hồi KV | Nhiều block bị loại, gây prefill lại dây chuyền |

## Đọc thêm

- Hướng dẫn chaos engineering. [DevSecOps School — Chaos Engineering 2026 Guide](https://devsecopsschool.com/blog/chaos-engineering/)
- Sách về observability cho LLM. [Ankush Sharma — Observability for Large Language Models (Apress, 2026)](https://link.springer.com/book/10.1007/979-8-8688-2827-0)
- Tài liệu LitmusChaos. [LitmusChaos (CNCF)](https://litmuschaos.io/)
- Tài liệu Chaos Mesh. [Chaos Mesh (CNCF)](https://chaos-mesh.org/)
- Tài liệu Harness Chaos Engineering. [Harness Chaos Engineering](https://www.harness.io/products/chaos-engineering)
- Dịch vụ AWS Fault Injection Service. [AWS FIS](https://aws.amazon.com/fis/)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/sre-for-ai) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/security-secrets-audit)
