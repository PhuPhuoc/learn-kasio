---
schema: 1
id: metr-external-evaluation
legacyId: phase-15-autonomous-systems/21-metr-external-evaluation
title: METR Time Horizons và đánh giá năng lực bên ngoài
order: 21
numLabel: "21"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, logistic-fit horizon estimator)
prereq: Phase 15 · 01 (Tác nhân chạy dài), Phase 15 · 19 (RSP).
summary: METR, trước đây là ARC Evals, là tổ chức phi lợi nhuận 501(c)(3) độc
  lập từ tháng 12/2023. Time Horizon 1.1 ra mắt tháng 1/2026, khớp đường
  logistic của xác suất hoàn thành theo log thời gian chuyên gia. Giao điểm 50%
  là time horizon. Hoạt động 2025–2026 được bài dẫn gồm đánh giá GPT-5.1,
  GPT-5.1-Codex-Max và thử nghiệm giám sát tác vụ ngoài yêu cầu. HCAST có hơn
  180 tác vụ ML, an ninh mạng, SWE và suy luận từ một phút đến hơn tám giờ.
  RE-Bench có 71 tác vụ kỹ thuật nghiên cứu ML với baseline chuyên gia. SWAA bao
  phủ tác vụ ngắn. Số đo METR dùng điều kiện thử lý tưởng; khoảng cách hành vi
  với triển khai đặt giới hạn cho cách diễn giải (bài 01).
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/21-metr-external-evaluation/docs/en.md
---

## Vấn đề

Chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* mở rộng ở bài 19–20 phụ thuộc độ mạnh của phép đo. Ngưỡng AI R&D-4 và tự chủ dài hạn có ý nghĩa vận hành khi có đánh giá cụ thể.

METR đánh giá các mô hình frontier, thường trước phát hành và dưới NDA với phòng lab, rồi công bố phương pháp. TH1.1 là một hiện vật chính. Nó tóm tắt xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* 50% bằng độ dài công việc mà chuyên gia mất X giờ để thực hiện.

Hiểu cả phép khớp và cách diễn giải giúp đọc con số như “14 giờ” mà không đánh đồng với độ dài tác nhân thực sự chạy hoặc cam kết chất lượng ở production.

## Khái niệm

### Bối cảnh METR

- Tách từ ARC Evals thành tổ chức độc lập 501(c)(3) vào tháng 12/2023.
- Đánh giá năng lực tự chủ của mô hình tiên tiến, thường trước khi phát hành.
- Hoạt động với Anthropic và OpenAI trong 2025–2026 theo bài.
- Kết quả nổi bật gồm TH1.0 (tháng 3/2025), TH1.1 (tháng 1/2026) và thử nghiệm đánh giá bộ giám sát.

### Khớp đường Time Horizon

1. Thu bộ tác vụ có thời gian chuyên gia từ vài phút đến nhiều giờ, với các tập HCAST, RE-Bench và SWAA.
2. Chạy mô hình trên mỗi tác vụ và ghi thành công hoặc thất bại.
3. Khớp logistic, biểu diễn $P(\text{thành công})$ theo $\log(\text{thời gian chuyên gia})$.
4. Mốc 50% là thời gian chuyên gia ứng với $P=0{,}5$.

Khi thời gian chuyên gia tăng, mô hình thường có xác suất hoàn thành thấp hơn. Đường logistic mô hình hóa xu hướng từ xác suất cao xuống thấp theo độ khó. Có thể chọn 10%, 50% hay 90%. METR trình bày nhiều ngưỡng và dùng 50% làm con số dễ hiểu.

### Các mốc của phương pháp TH1.1

- **Claude Opus 4.6.** Bài gốc lấy khoảng 14 giờ ở mức 50% theo benchmark TH1.1. Tháng 1/2026 là mốc công bố phương pháp TH1.1.
- **Thời gian tăng gấp đôi.** Phép khớp sau năm 2023 của TH1.1 cho 130,8 ngày, khoảng 4,3 tháng. Mốc khoảng bảy tháng thuộc phép khớp trên dải dài hơn. Bảng TH1.1 đặt hai cách tính cạnh nhau. [METR Time Horizon 1.1](https://metr.org/blog/2026-01-29-time-horizon-1-1/).

Phase 15 dùng các con số này để đọc cách RSP v3.0 và FSF v3 liên hệ phép đo với đánh giá ngưỡng.

### Các bộ benchmark

- **HCAST.** Bài ghi 189 tác vụ ML, an ninh mạng, kỹ thuật phần mềm và suy luận tổng quát, từ một phút đến hơn tám giờ chuyên gia. Đây là một nguồn lớn của bộ time horizon.
- **RE-Bench.** 71 tác vụ kỹ thuật nghiên cứu ML có baseline người. Đo một phần việc liên quan ngưỡng R&D AI.
- **SWAA.** Tác vụ ngắn để hiệu chuẩn đầu thấp của đường cong.

### Thử nghiệm nguyên mẫu cho bộ giám sát

METR thử xem monitor có bắt được lúc mô hình làm thêm việc ngoài yêu cầu hay khi bộ giám sát mất hiệu lực. Các thử nghiệm hỗ trợ hiểu nhóm Undermining Safeguards trong OpenAI PF v2 và giám sát căn chỉnh đánh lừa trong DeepMind FSF v3 (bài 20).

### Vì sao dùng mốc như chỉ báo trong điều kiện thuận lợi

- **Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* lý tưởng hóa.** Benchmark cấp công cụ rõ và dữ liệu có định dạng tốt.
- **Hậu quả mô phỏng.** Bài thử tách khỏi việc tính tiền, xóa dữ liệu thật hoặc liên hệ người thật.
- **Nhận ra bối cảnh eval.** Mô hình có thể đổi hành vi lúc thử theo International AI Safety Report 2026 (bài 01).
- **Thiếu biến thiên của người dùng thật.** Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* benchmark có cấu trúc, còn yêu cầu thực có thể mơ hồ và phụ thuộc ngữ cảnh.

Dùng mốc để hình dung năng lực trong điều kiện benchmark. Để có tỷ lệ thành công triển khai, đo trên phân phối tác vụ, công cụ và điều kiện của mình.

### Vai trò của đánh giá bên ngoài

Phòng lab có động cơ tối ưu chỉ số do họ công bố. Tổ chức độc lập METR công khai phương pháp và có công trình phản biện giúp giảm vấn đề. Phần dữ liệu hoặc phiên bản mà các lab cho tiếp cận vẫn ảnh hưởng phép đo.

### Dùng mốc trong thực hành

- **Lọc năng lực.** Nếu mốc dưới nhiều so với thời gian chuyên gia, tránh giao tự chủ toàn bộ (xem skill bài 01).
- **Theo dõi xu hướng.** Thời gian gấp đôi cho biết tốc độ cần đánh giá lại biện pháp bảo vệ.
- **Ước lượng ban đầu.** Bắt đầu từ mốc như 14 giờ rồi hiệu chỉnh theo phân phối, công cụ và bối cảnh triển khai.

![Cùng dữ liệu nền, mốc 50% dịch khi kết quả bị thổi phồng](assets/21-metr-external-evaluation.png)

*Khớp đúng dữ liệu giả của demo bài 21 (seed 3, 160 tác vụ). Hai điểm đánh dấu giao điểm xác suất 50%.*

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/metr-external-evaluation/code/main.py) khớp đường logistic từ dữ liệu giả theo log thời gian chuyên gia và xuất mốc 50%, 10% và 90%. Trên đường xác suất giảm, mốc 90% ngắn hơn và tương ứng yêu cầu độ tin cậy cao hơn mốc 10%. Demo còn tăng giả tỷ lệ thành công để chỉ ra ảnh hưởng của eval-context gaming.

## Áp dụng vào dự án

[`outputs/skill-horizon-interpretation.md`](/api/resources/ai-engineering/autonomous-systems/metr-external-evaluation/outputs/skill-horizon-interpretation.md) review tuyên bố time horizon của nhà cung cấp và phân tích khoảng cách từ benchmark đến triển khai.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/metr-external-evaluation/code/main.py). So mốc khớp 50% với giá trị chuẩn dữ liệu giả. Giảm một nửa lưới thời gian tác vụ rồi quan sát ước tính.
2. Đọc bài TH1.1. Xác định loại tác vụ có độ tin cậy cao nhất và thấp nhất. Giải thích độ lệch.
3. Đọc tài nguyên “Measuring Autonomous AI Capabilities”. Liệt kê nhóm HCAST. Chọn một nhóm đáng tăng trọng số cho tác vụ production của bạn.
4. Trong demo, đổi khoảng 20% kết quả trượt thành đạt để mô phỏng số liệu bị thổi phồng. Báo mốc mới và ảnh hưởng của mức 20%.
5. Thiết kế eval horizon trên backlog lỗi hoặc tập việc đại diện. Mô tả cách thu, cách khớp và diễn giải. So với METR.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| METR | Tổ chức đánh giá bên ngoài | Tiền thân ARC Evals, độc lập từ 12/2023 |
| Time Horizon | Thước đo năng lực | Độ dài công việc chuyên gia ở xác suất thành công đã chọn, thường 50% |
| HCAST | Bộ tác vụ chính | Hơn 180 tác vụ từ một phút đến hơn tám giờ |
| RE-Bench | Kỹ thuật nghiên cứu | 71 tác vụ R&D ML có baseline người |
| SWAA | Bộ tác vụ ngắn | Hiệu chuẩn đầu thấp của đường cong |
| Doubling time | Thời gian gấp đôi | Khoảng thời gian để mốc 50% tăng gấp đôi, tùy dải dữ liệu |
| Eval-context gaming | Đổi hành vi khi thấy bị đánh giá | Hành vi test có thể khác triển khai |
| Upper bound | Mốc trong điều kiện thuận lợi | Chỉ báo benchmark cần hiệu chỉnh khi triển khai |

## Đọc thêm

- Đặc tả HCAST, RE-Bench và SWAA. [METR — Resources for Measuring Autonomous AI Capabilities](https://metr.org/measuring-autonomous-ai-capabilities/)
- Công trình time horizon ban đầu. [METR — Measuring AI Ability to Complete Long Tasks](https://metr.org/blog/2025-03-19-measuring-ai-ability-to-complete-long-tasks/)
- Trang nghiên cứu và phương pháp phiên bản 1.1. [METR — Time Horizon 1.1 (January 2026)](https://metr.org/research/)
- Bảng kết quả theo thời gian. [Epoch AI — METR Time Horizons benchmark](https://epoch.ai/benchmarks/metr-time-horizons)
- Góc nhìn của nhà cung cấp về phép đo METR. [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/openai-preparedness-deepmind-fsf) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/cais-caisi-societal-risk)
