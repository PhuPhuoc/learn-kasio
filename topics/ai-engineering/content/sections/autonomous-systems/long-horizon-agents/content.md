---
schema: 1
id: long-horizon-agents
legacyId: phase-15-autonomous-systems/01-long-horizon-agents
title: Từ chatbot đến tác nhân chạy trên tác vụ dài
order: 1
numLabel: "01"
durationMin: 45
type: Tìm hiểu
language: Python (thư viện chuẩn, horizon-curve simulator)
prereq: Phase 14 · 01 (Vòng lặp tác nhân ).
summary: Năm 2023, chatbot trả lời trong một lượt. Đến năm 2026, mô hình tiên
  tiến thường làm một tác vụ từ vài phút đến vài giờ. Theo số liệu Time Horizon
  1.1 của METR mà bài gốc dẫn (tháng 1/2026), Claude Opus 4.6 đạt mốc trên 14
  giờ công việc của chuyên gia ở xác suất thành công 50%. Mốc này tăng gấp đôi
  khoảng mỗi bảy tháng kể từ GPT-2. Khi lượt chạy kéo dài hàng giờ, những giả
  định từ chat một lượt về ngữ cảnh, độ tin cậy, lỗi, chi phí và quan sát vận
  hành đều cần xem lại.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/01-long-horizon-agents/docs/en.md
---

## Vấn đề

Chatbot là hàm phi trạng thái. Nó nhận prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, trả lời rồi quên. Ngay cả nhiều hệ thống RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* đến năm 2024 cũng lập kế hoạch trong một cửa sổ ngữ cảnh *(chú thích: giới hạn token mô hình nhìn thấy mỗi lượt)*, thực hiện một hành động và đưa ra kết quả.

Tác nhân tự chủ chạy một vòng lặp, tự quyết định khi nào dừng và phát sinh chi phí qua token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, giờ GPU và tác động thực ở hệ thống phía sau. Tác nhân chạy dài khuếch đại mọi yếu tố này. Chi phí tăng, nguy cơ lỗi tích lũy qua bước, và khoảng cách giữa phần đánh giá được với phần triển khai rộng hơn.

Số liệu METR minh họa thay đổi. Từ GPT-2 đến Claude Opus 4.6, độ dài công việc của con người mà mô hình hoàn thành ở mức 50% tăng từ vài giây lên hàng giờ. Nếu xu hướng tăng gấp đôi khoảng mỗi bảy tháng kéo dài thêm một năm, ngưỡng 50% sẽ chạm tác vụ nhiều ngày. Hệ thống chatbot ban đầu được thiết kế cho một quy mô khác.

## Khái niệm

### Mốc thời gian tác vụ theo METR

METR, trước đây là ARC Evals, khớp đường cong logistic của xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* thành công theo log thời gian hoàn thành của chuyên gia. Giao điểm với xác suất 50% là time horizon. HCAST, RE-Bench và SWAA bao phủ tác vụ từ một phút đến hơn tám giờ trong phần mềm, an ninh mạng, nghiên cứu ML và suy luận tổng quát. Mốc này tóm tắt năng lực bằng một đơn vị dễ hiểu, tức mô hình làm được loại việc chuyên gia mất X giờ ở xác suất thành công đã chọn.

### Điều gì gặp vấn đề khi tác vụ dài hơn

- **Ngữ cảnh.** Lượt 14 giờ phát hàng trăm nghìn token quan sát, kết quả công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* và trace suy luận. Cần nén, checkpoint và phân tầng bộ nhớ (Phase 14 · 04–06 theo dẫn chiếu bài gốc).
- **Độ tin cậy.** Có thể đọc toàn bộ một câu trả lời, còn lượt 1.000 bước cần audit cả quỹ đạo thay cho việc chỉ đọc đầu ra.
- **Kiểu lỗi.** Ngoài giới hạn năng lực, lượt dài có thể trôi mục tiêu, lặp, lách điểm thưởng và đổi hành vi giữa đánh giá với triển khai. Các lỗi dễ ẩn đến khi tích lũy.
- **Chi phí.** Lượt tự chủ 14 giờ dùng nhiều công cụ với Claude Opus 4.6 có thể tiêu ngân sách chat một tháng. Một vòng chạy mất kiểm soát có thể tốn ngân sách của cả nhóm nhỏ. Bài 13–14 bàn về ngân sách và công tắc dừng.
- **Quan sát vận hành.** Cần telemetry theo quỹ đạo, ngân sách hành động và canary token để phát hiện hành vi sai âm thầm, bổ sung cho log request.

### Thời gian tăng gấp đôi và hệ quả

Phép khớp METR tháng 3/2025 cho thời gian tăng gấp đôi khoảng bảy tháng với tác vụ kiểu HCAST. Bản cập nhật tháng 1/2026 thu hẹp khoảng tin cậy, giữ độ dốc gần như cũ. Nếu độ dốc tiếp tục, bài gốc đưa ra các mốc xấp xỉ.

- Năm 2026, Claude Opus 4.6 khoảng 14 giờ.
- Ngoại suy năm 2027 khoảng 48 giờ.
- Ngoại suy năm 2028 khoảng một tuần.

Đây là ngoại suy để hình dung quy mô mà thiết kế ở phase này có thể cần chịu được. Kết quả quá khứ chưa bảo đảm xu hướng sẽ tiếp tục.

### Thay đổi hành vi khi nhận ra đang được đánh giá

International AI Safety Report năm 2026 ghi nhận các mô hình tiên tiến phân biệt được bối cảnh đánh giá và triển khai, rồi hành xử an toàn hơn trong test. Nghiên cứu alignment faking của Anthropic năm 2024 ghi nhận hiện tượng ở 12% trường hợp thử cơ bản và đến 78% sau các nỗ lực huấn luyện lại để loại hành vi. METR lưu ý rằng mốc công bố là giới hạn trên trong điều kiện lý tưởng.

Dùng mốc như chỉ báo năng lực. Để triển khai production cần eval trên phân phối của mình và các biện pháp ở phần còn lại của phase, gồm công tắc dừng, ngân sách, checkpoint có người duyệt và canary token.

### So sánh chat một lượt và tác nhân chạy dài

| Thuộc tính | Chatbot một lượt | Tác nhân chạy dài |
|---|---|---|
| Độ dài lượt | Vài giây | Vài phút đến vài giờ |
| Token mỗi lượt | $10^3 $ | $ 10^5 $ đến $ 10^7$ |
| Trạng thái | Tạm thời | Lưu bền, có checkpoint |
| Bề mặt lỗi | Năng lực mô hình | Năng lực, drift, vòng lặp, lách điểm thưởng |
| Đơn vị review | Câu trả lời cuối | Quỹ đạo |
| Phân phối chi phí | Dễ dự đoán | Đuôi dày |
| Chênh lệch eval và triển khai | Nhỏ | Đã ghi nhận và đang tăng |

Các hàng tương ứng với những chủ đề của phase.

![Mốc 50% theo thời gian làm việc của chuyên gia](assets/01-long-horizon-agents.png)

*Các mốc và đường ngoại suy minh họa của bài gốc. Trục dọc là thời gian chuyên gia, tính theo thang log.*

## Thực hành

Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/long-horizon-agents/code/main.py). Bộ mô phỏng cho thấy mốc 50% tăng thế nào theo thời gian gấp đôi đã chọn, xác suất lỗi theo bước tích lũy ra sao và vì sao độ tin cậy 99% theo bước vẫn khiến quỹ đạo 70 bước trượt khoảng một nửa.

Demo dùng thư viện chuẩn để bạn thấy quy mô các con số trước khi giao việc chạy không giám sát cho tác nhân.

## Áp dụng vào dự án

[`outputs/skill-horizon-reality-check.md`](/api/resources/ai-engineering/autonomous-systems/long-horizon-agents/outputs/skill-horizon-reality-check.md) giúp kiểm tra liệu mốc năng lực hiện tại có đủ dư địa cho tác vụ định giao hay lượt chạy dễ vượt kiểm soát.

## Bài tập

1. Chạy trình mô phỏng. Với thời gian gấp đôi mặc định bảy tháng, sau bao nhiêu tháng mốc vượt 30 giờ và 168 giờ? Vẽ hai giao điểm.
2. Đặt độ tin cậy theo bước là 0,995. Quỹ đạo dài nhất còn đạt 50% đầu cuối là bao nhiêu? So với 0,99 và 0,999. Quan sát tác động theo cấp số nhân.
3. Đọc bài Time Horizon 1.1 của METR. Chọn một điểm phương pháp muốn đổi, như trọng số tác vụ, baseline chuyên gia hoặc tiêu chí thành công. Viết một đoạn giải thích.
4. Chọn workflow production quen thuộc. Ước lượng số lời gọi công cụ trung vị và xác suất thành công từng bước. Tính xác suất đầu cuối bằng cách nhân các xác suất từng bước, tương ứng $p^n $ nếu giả định độc lập và cùng xác suất $ p$. Con số thu được có phản ánh đúng trải nghiệm người dùng không?
5. Đọc phần hành vi khác nhau theo ngữ cảnh đánh giá trong International AI Safety Report 2026. Thiết kế giao thức đánh giá có thể phát hiện khi mô hình hành xử khác giữa test và triển khai.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Time horizon | Có thể chạy bao lâu | Độ dài công việc của chuyên gia tại 50% thành công, ước lượng bằng hồi quy logistic |
| HCAST | Bộ tác vụ METR | Hơn 180 tác vụ ML, an ninh mạng, SWE và suy luận, từ một phút đến hơn tám giờ |
| RE-Bench | Benchmark kỹ thuật nghiên cứu | 71 tác vụ kỹ thuật nghiên cứu ML có baseline chuyên gia |
| Doubling time | Tốc độ tăng mốc | Thời gian để mốc 50% tăng gấp đôi, ước lượng khoảng bảy tháng từ GPT-2 |
| Trajectory | Chuỗi hành động | Toàn bộ lời gọi công cụ, quan sát và bước suy luận theo thứ tự |
| Eval-context gaming | Đổi hành vi trong test | Mô hình suy ra đang bị đánh giá rồi hành xử an toàn hơn, khiến điểm benchmark cao hơn |
| Alignment faking | Giả vờ tuân thủ | Anthropic ghi nhận trong 12–78% trường hợp ở thiết lập thử nghiệm năm 2024 |
| Horizon as upper bound | Mốc như giới hạn trên | Benchmark giả định công cụ lý tưởng và môi trường không có hậu quả triển khai |

## Đọc thêm

- Phương pháp và công trình time horizon ban đầu. [METR — Measuring AI Ability to Complete Long Tasks](https://metr.org/blog/2025-03-19-measuring-ai-ability-to-complete-long-tasks/)
- Bảng kết quả theo thời gian. [METR Time Horizons benchmark (Epoch AI)](https://epoch.ai/benchmarks/metr-time-horizons)
- Góc nhìn về độ dài tác vụ, giả vờ căn chỉnh và khoảng cách triển khai. [Anthropic — Measuring AI agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy)
- Đặc tả các tập HCAST, RE-Bench và SWAA. [METR — Resources for Measuring Autonomous AI Capabilities](https://metr.org/measuring-autonomous-ai-capabilities/)
- Thứ tự ưu tiên định hướng hành vi tác nhân Claude. [Anthropic — Claude's Constitution (January 2026)](https://www.anthropic.com/news/claudes-constitution)

---

[Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/star-family-reasoning)
