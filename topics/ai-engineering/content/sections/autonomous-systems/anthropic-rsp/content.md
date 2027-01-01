---
schema: 1
id: anthropic-rsp
legacyId: phase-15-autonomous-systems/19-anthropic-rsp
title: Responsible Scaling Policy v3.0 của Anthropic
order: 19
numLabel: "19"
durationMin: 45
type: Tìm hiểu
language: Python (thư viện chuẩn, RSP threshold decision engine)
prereq: Phase 15 · 06 (AAR), Phase 15 · 07 (RSI).
summary: RSP v3.0 có hiệu lực ngày 24/2/2026 theo mốc bài gốc. Bản này phân biệt
  biện pháp Anthropic tự cam kết với khuyến nghị toàn ngành, gồm chuẩn bảo mật
  RAND SL-4. Nó đưa Frontier Safety Roadmap và Risk Report thành tài liệu thường
  kỳ, bỏ cam kết tạm dừng theo cách ghi năm 2023 và nêu ngưỡng AI R&D-4. Khi đạt
  ngưỡng, bài mô tả yêu cầu công bố lập luận an toàn về rủi ro sai căn chỉnh và
  biện pháp. Theo đánh giá Anthropic mà bài dẫn, Claude Opus 4.6 chưa vượt
  ngưỡng, đồng thời đã khó loại trừ hơn với độ tin cậy cao. SaferAI chấm phiên
  bản trước 2,2 và hạ v3.0 xuống 1,9, nhóm “yếu” cùng OpenAI và DeepMind theo
  rubric của họ. Bài tập trung vào ngưỡng định tính và việc bỏ điều khoản tạm
  dừng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/19-anthropic-rsp/docs/en.md
---

## Vấn đề

Chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* mở rộng quy mô của phòng lab frontier vừa là tài liệu kỹ thuật, vừa là tài liệu quản trị và tín hiệu về quan điểm với cơ quan quản lý. Bài xét bản Anthropic v3.0 ở thời điểm được ghim để hiểu cách phòng lab mô tả rủi ro thảm họa và công bố đánh đổi.

So với v2, v3.0 bổ sung Roadmap, Risk Report và ngưỡng AI R&D-4. Cách ghi cam kết tạm dừng cũ được thay. Biện pháp chia thành cam kết của Anthropic và khuyến nghị cho ngành. SaferAI hạ điểm từ 2,2 xuống 1,9 dù tài liệu trình bày rõ thêm ở một số mặt.

## Khái niệm

### Hai tầng biện pháp giảm thiểu

- **Việc Anthropic tự thực hiện.** Hành động của công ty dù phòng lab khác làm gì, như biện pháp bảo mật và cổng triển khai đã nêu trong cột cam kết.
- **Khuyến nghị toàn ngành.** Các điểm Anthropic đề xuất tập thể thực hiện, gồm tiêu chuẩn bảo mật RAND SL-4.

Cấu trúc hai cột là điểm mới so với v2. Khi đọc biện pháp, xác định đúng cột để phân biệt hành động công ty dự kiến với khuyến nghị cho các bên.

### Ngưỡng AI R&D-4

Bài gốc dùng AI R&D-4 để gọi ngưỡng tự động hóa phần đáng kể nghiên cứu AI ở chi phí cạnh tranh. Tài liệu v3.0 mô tả ngưỡng R&D tự động theo khả năng làm thay hoặc tăng tốc mạnh công việc nhóm chuyên gia. Cách vận hành ngưỡng AI R&D trong tài liệu lấy mốc nén hai năm tiến bộ AI giai đoạn 2018–2024 vào một năm. Xem cả cách đo và lập luận an toàn cho việc tiếp tục mở rộng trong văn bản. [RSP v3.0](https://www.anthropic.com/responsible-scaling-policy/rsp-v3-0).

Theo đánh giá được bài dẫn, Opus 4.6 chưa vượt. Việc khó loại trừ ngưỡng với độ tin cậy cao cho thấy cần tiếp tục đo. AAR ở bài 06 và RSI ở bài 07 liên quan trực tiếp. AAR đạt mốc chất lượng nghiên cứu trên việc hẹp là một dữ kiện để theo dõi, còn vượt ngưỡng toàn pipeline cần bằng chứng thêm.

### Frontier Safety Roadmap và Risk Report

- **Frontier Safety Roadmap.** Tài liệu hướng tới tương lai về công việc an toàn dự kiến, năng lực kỳ vọng và nghiên cứu giảm thiểu.
- **Risk Report.** Nhìn lại mô hình cụ thể sau phát hành, báo năng lực quan sát và rủi ro còn lại.

Cả hai được công bố và cập nhật theo nhịp đã nêu. Đối chiếu kế hoạch trong Roadmap với thực tế ghi trong Risk Report.

### Bỏ điều khoản tạm dừng

RSP 2023 cam kết dừng huấn luyện khi mô hình qua ngưỡng cụ thể đến khi có biện pháp. v3.0 dùng cách diễn đạt mềm hơn về lập luận an toàn và mức đủ của biện pháp. SaferAI và một số nhà phân tích xem đây là điểm lùi lớn.

Lý do bài gốc nêu là thang benchmark thay đổi, khiến cách định lượng năm 2023 khó áp vào mốc năm 2026. Luồng phản biện xem điều khoản dừng là cơ chế tạo độ tin cậy cho cam kết công khai.

### Điểm SaferAI

SaferAI là tổ chức độc lập chấm chính sách kiểu RSP. Theo bài gốc, thang có 4,0 là mức tốt nhất trong các chính sách được xét và 1,0 là mức danh nghĩa. Anthropic giảm từ 2,2 ở chính sách trước xuống 1,9 ở v3.0, từ “vừa” xuống “yếu”, cùng nhóm OpenAI và DeepMind.

Bài gốc quy điểm hạ cho việc dùng ngưỡng định tính, bỏ dừng bắt buộc, dựa vào lập luận tổng thể thay cho danh sách biện pháp cụ thể ở AI R&D-4 và review chủ yếu qua Safety Advisory Group với mức giám sát độc lập hạn chế.

### Cách đọc tài liệu quản trị

Xem RSP như chính sách công khai của phòng lab về rủi ro thảm họa. Đọc kỹ ngưỡng, điều kiện cam kết, ai kiểm và điều gì được công bố để hiểu thực tế cơ chế quản trị.

```mermaid
flowchart TD
    N0["Năng lực mô hình"]
    N1["Xét ngưỡng R&D"]
    N2["Cột cam kết Anthropic"]
    N3["Cột khuyến nghị toàn ngành"]
    N4["Lập luận an toàn và biện pháp"]
    N5["RAND SL-4 và phối hợp"]
    N6["Đối chiếu kế hoạch và báo cáo"]
    N7["Frontier Safety Roadmap"]
    N8["Risk Report"]
    N0 --> N1
    N1 --> N2
    N1 --> N3
    N2 --> N4
    N3 --> N5
    N4 --> N6
    N7 --> N6
    N8 --> N6
```

[Hình PNG · Đọc ngưỡng, biện pháp và bằng chứng trong RSP v3.0](/api/media/ai-engineering/sections/autonomous-systems/assets/19-anthropic-rsp.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/anthropic-rsp/code/main.py) là engine nhỏ minh họa logic ngưỡng RSP. Cho mô hình giả và vài thước đo năng lực, engine trả đã vượt AI R&D-4 theo tiêu chí demo hay chưa, phần của lập luận an toàn và quyết định có thể tiếp tục theo thiết lập.

## Áp dụng vào dự án

[`outputs/skill-scaling-policy-review.md`](/api/resources/ai-engineering/autonomous-systems/anthropic-rsp/outputs/skill-scaling-policy-review.md) review chính sách Anthropic, OpenAI, DeepMind hoặc nội bộ theo hai tầng, ngưỡng, cam kết tạm dừng và review độc lập.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/anthropic-rsp/code/main.py) với ba mô hình giả ở mức năng lực khác nhau. Kiểm kết luận ngưỡng và mẫu lập luận an toàn.
2. Đọc toàn văn RSP v3.0. Liệt kê biện pháp ở cột khuyến nghị toàn ngành. Biện pháp nào trước đây thuộc phần Anthropic tự cam kết theo v2?
3. Đọc phương pháp SaferAI. Thử tái lập điểm 1,9 bằng rubric và chỉ hàng ảnh hưởng lớn nhất.
4. Đề xuất cam kết thay điều khoản tạm dừng năm 2023, giữ độ tin cậy và tính đến việc đổi thang benchmark.
5. So với OpenAI Preparedness Framework v2 ở bài 20. Chọn một chỗ mỗi chính sách làm chặt hơn và dẫn căn cứ.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| RSP | Chính sách mở rộng của Anthropic | Responsible Scaling Policy, v3.0 có hiệu lực 24/2/2026 theo bài |
| AI R&D-4 | Ngưỡng tự động hóa nghiên cứu | Mức tự động hóa hoặc tăng tốc lớn R&D AI được bài thảo luận |
| Affirmative case | Lập luận an toàn | Lập luận chủ động về rủi ro và biện pháp |
| Frontier Safety Roadmap | Kế hoạch an toàn | Công việc dự kiến và kỳ vọng năng lực |
| Risk Report | Báo cáo nhìn lại | Năng lực quan sát và rủi ro còn sau phát hành |
| Two-tier mitigation | Hai tầng giảm thiểu | Cam kết công ty và khuyến nghị ngành |
| Pause commitment | Điều khoản 2023 | Cam kết rõ về dừng huấn luyện, cách ghi thay đổi ở v3.0 |
| SaferAI rating | Điểm RSP độc lập | Rubric bên ngoài, 1,9 ở v3.0 và 2,2 ở phiên bản trước |

## Đọc thêm

- Văn bản đầy đủ của RSP v3.0. [Anthropic — Responsible Scaling Policy v3.0](https://anthropic.com/responsible-scaling-policy/rsp-v3-0)
- Tóm tắt thay đổi từ phiên bản trước. [Anthropic — RSP v3.0 announcement](https://www.anthropic.com/news/responsible-scaling-policy-v3)
- Roadmap công bố định kỳ theo v3.0. [Anthropic — Frontier Safety Roadmap](https://www.anthropic.com/responsible-scaling-policy/roadmap)
- Báo cáo nhìn lại Claude Opus 4.6. [Anthropic — Risk Report: February 2026](https://www.anthropic.com/feb-2026-risk-report)
- Liên hệ ngưỡng R&D AI với độ tự chủ đo được. [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/llama-guard) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/openai-preparedness-deepmind-fsf)
