---
schema: 1
id: eagle3-speculative-decoding
legacyId: phase-17-infrastructure-and-production/05-eagle3-speculative-decoding
title: Giải mã suy đoán EAGLE-3 trong sản xuất
order: 5
numLabel: "05"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng tỷ lệ chấp nhận nháp)
prereq: Phase 17 · 04 (Bên trong engine phục vụ), Phase 10 · 18 (Dự đoán nhiều token ).
summary: Giải mã suy đoán ghép model nháp nhanh với model đích. Model nháp đề
  xuất K token, model đích kiểm tra trong một lượt forward, và chi phí token
  được chấp nhận được gộp vào lượt kiểm tra. Năm 2026, EAGLE-3 là một biến thể
  dùng trong sản xuất, huấn luyện đầu nháp dựa trên trạng thái ẩn của model
  đích. Bài báo dải chấp nhận alpha 0,6–0,8 trên chat phổ thông.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/docs/en.md
---

Câu hỏi cần đo là alpha trên lưu lượng của bạn. Bài gốc dùng ngưỡng khoảng 0,55 để cảnh báo về chi phí phần nháp bị loại khi tải đồng thời cao. Đo trước khi bật cờ.
 


## Mục tiêu học tập

- Nêu các thế hệ giải mã suy đoán và chỉ ra EAGLE-3 khác EAGLE-2 và model nháp cổ điển thế nào.
- Định nghĩa tỷ lệ chấp nhận alpha, tính mức tăng tốc kỳ vọng từ alpha và độ dài nháp K, tìm điểm hòa vốn cho độ đồng thời mục tiêu.
- Giải thích vì sao vLLM cần bật tính năng tường minh và vì sao đo alpha trên lưu lượng thật trước khi bật.
- Viết kế hoạch đo gồm benchmark, phân phối prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, mức đồng thời và chỉ số quyết định.

## Vấn đề

Decode bị giới hạn bởi bộ nhớ. Trên H100 chạy Llama 3.3 70B FP8, ví dụ bài này đọc khoảng 70 GB trọng số từ HBM mỗi bước để phát một token mỗi chuỗi. Băng thông HBM giới hạn thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* trong cấu hình đó.

Giải mã suy đoán tạo K token ứng viên bằng model nháp rẻ, rồi kiểm K token bằng một lượt forward của model đích. Token được xác nhận dùng chung chi phí lượt kiểm đó.

Cách cổ điển dùng model nhỏ cùng họ, chẳng hạn Llama 3.2 1B nháp cho Llama 3.3 70B. Phân phối của model nhỏ khác đích, khiến mức chấp nhận thấp. EAGLE, EAGLE-2 rồi EAGLE-3 huấn luyện đầu nháp nhẹ từ trạng thái bên trong model đích để hai phân phối gần nhau hơn. Bài so khoảng 0,4 của model nháp cổ điển với 0,6–0,8 của EAGLE-3.

Trong vLLM, bật bằng `speculative_config`. Nếu bật trước khi đo alpha trên tải thật, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* đuôi có thể tăng.

## Khái niệm

### Giải mã suy đoán tiết kiệm gì

Với decode thường, mỗi token cần một lượt model đích. Mô hình ước lượng của bài dùng `1 + K * alpha` token kỳ vọng cho mỗi lượt đích và tăng tốc `(1 + K * alpha) / (1 + epsilon)`, với epsilon là chi phí thêm để nháp và kiểm tra. K = 5, alpha = 0,7, epsilon = 0,1 thì `(1 + 5*0.7) / (1 + 0.1) = 4.5 / 1.1 = 4.1x`. Bài dẫn mức thường thấy khoảng 2–3 lần vì alpha phụ thuộc tải và epsilon tăng theo batch *(chú thích: nhóm mẫu xử lý cùng lúc)*.

Nếu alpha là xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* chấp nhận từng vị trí độc lập, số token nháp được lấy từ đầu chuỗi có kỳ vọng `alpha + alpha² + ... + alphaᴷ`. Công thức `K * alpha` ở đây diễn giải alpha là tỷ lệ token được chấp nhận quan sát trên cả phần nháp.

### Vì sao phải đo alpha trên tải của mình

Bài gốc mô tả một số đường xử lý từ chối là kiểm rồi chạy lại lượt đích. Về thuật toán, phần đuôi sau token bị từ chối sẽ bị bỏ, còn có thể lấy token thay thế từ phân phối hiệu chỉnh ngay trong lượt xác minh, tùy triển khai. Dù vậy nháp không được dùng vẫn có giá, và phần chấp nhận ngắn làm giảm lợi ích gộp lượt.

Ở mức alpha 0,4 và độ đồng thời cao, ví dụ 256, batch decode thường đã chia sẻ được chi phí đọc trọng số. Phần tăng chi phí do draft và verify có thể vượt phần tiết kiệm. Với phần cứng và tải được bài nói đến, alpha dưới 0,55 là một tín hiệu để đo lại.

Biến thể EAGLE-3 huấn luyện trên ShareGPT có thể đạt 0,6–0,8 trên chat tương tự. Tải lập trình, y tế hoặc pháp lý với đầu nháp huấn luyện chung có thể chỉ 0,4–0,6. Huấn luyện đầu nháp theo lĩnh vực có thể nâng alpha với chi phí thấp hơn tinh chỉnh model đích.

### Các thế hệ EAGLE

- **Model nháp cổ điển:** model nhỏ cùng họ, alpha 0,3–0,5. Tải hai model, model nháp tiến K bước cho mỗi lượt kiểm của đích.
- **EAGLE-1 (2024):** đầu nháp học từ trạng thái ẩn model đích, bài mô tả ở lớp cuối. Thêm ít tham số và alpha khoảng 0,5–0,6.
- **EAGLE-2 (2025, mốc bản gốc):** độ dài linh động và cây nháp, kiểm nhiều nhánh trong một lượt đích. Alpha khoảng 0,6–0,7 và scheduler phức tạp hơn.
- **EAGLE-3 (2025–2026, mốc bản gốc):** dùng đặc trưng từ nhiều lớp của đích, bám phân phối tốt hơn, alpha khoảng 0,6–0,8 với chat phổ thông.

### Quy trình triển khai trong sản xuất

1. Chạy model đích riêng, đo TTFT, ITL và thông lượng tại mức đồng thời mục tiêu.
2. Bật nháp EAGLE-3 qua `speculative_config` của vLLM và chạy lại benchmark.
3. Ghi tỷ lệ chấp nhận alpha. Bài gốc nêu chỉ số `spec_decode_metrics.accepted_tokens_per_request` rồi chia cho độ dài nháp. Nếu độ dài nháp thay đổi, tính tổng token nháp được chấp nhận chia tổng token nháp đề xuất, dùng tên metric theo phiên bản.
4. Nếu alpha dưới 0,55 trên phân phối tải thật, đo lại khi tắt suy đoán hoặc thử nháp huấn luyện theo miền.
5. Chạy lại ở độ đồng thời sản xuất và xác nhận ITL P99 đạt mục tiêu.

### Bẫy của độ trễ đuôi P99

ITL trung bình có thể giảm trong khi P99 tăng. Bản gốc minh họa chuỗi nháp, kiểm tra hỏng và chạy lại nối tiếp khi batch đầy. Chi phí chi tiết phụ thuộc cách engine chấp nhận, thay token và lên lịch vòng kế. Dùng P99 cùng tỷ lệ chấp nhận và thông lượng khi quyết định.

### Các nơi đã triển khai

Bài gốc dẫn Google dùng speculative decoding trong AI Overviews năm 2025 để giảm thời gian phản hồi với cùng chất lượng. Tài liệu vLLM V1 dùng `speculative_config` và đánh dấu tương thích với chunked prefill trong ma trận *(chú thích: bảng số xếp theo hàng và cột)*. SGLang hỗ trợ EAGLE-3 và bài khuyến nghị thử cho tải dùng nhiều prefix. Ví dụ Google đề cập đến kỹ thuật suy đoán nói chung.

### Điểm hòa vốn

Từ `S(alpha, K) = (1 + K*alpha) / (1 + verify_overhead)`, đặt S bằng 1 được `alpha_breakeven = verify_overhead / K`. Với overhead khoảng 0,15 và K = 5, theo mô hình đơn giản ra alpha 0,03. Khi đồng thời cao, lượt kiểm đắt lên và decode thường đã chia sẻ đọc bộ nhớ giữa các chuỗi, nên bài dẫn điểm hòa vốn thực tế cao hơn, khoảng 0,45–0,55.

### Khi nên cân nhắc tắt giải mã suy đoán

- Sinh offline với batch bằng một và độ trễ ít quan trọng.
- Đầu ra dưới khoảng 50 token, nơi phí nháp và kiểm có thể chiếm phần lớn.
- Tải chuyên ngành thiếu đầu nháp khớp miền khiến alpha thấp.
- Tổ hợp tính năng chưa được xác nhận. Xem ma trận của phiên bản vLLM đang dùng, ví dụ v0.18.0 ghi tương thích với chunked prefill.

![EAGLE-3 kiểm phần nháp trong một lượt của model đích](assets/05-eagle3-speculative-decoding.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/eagle3-speculative-decoding/code/main.py) mô phỏng decode có và không có suy đoán với nhiều giá trị alpha và K. Xem điểm hòa vốn, tăng tốc và độ trễ đuôi, rồi thay tham số để tìm điều kiện kỹ thuật còn có lợi.

## Đưa vào dự án

[`outputs/skill-eagle3-rollout.md`](/api/resources/ai-engineering/infrastructure-and-production/eagle3-speculative-decoding/outputs/skill-eagle3-rollout.md) nhận model đích, phân phối lưu lượng và độ đồng thời, rồi lập kế hoạch đo baseline, bật cấu hình, đo alpha (bài dùng mốc 0,55) và kiểm ITL P99.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/eagle3-speculative-decoding/code/main.py). Với K = 5, alpha bao nhiêu để tăng tốc gấp hai và gấp ba? Kết quả nhạy thế nào với `verify_overhead`?
2. Tải sản xuất gồm 70% chat phổ thông đạt alpha 0,7 và 30% code đạt 0,4 với EAGLE-3 huấn luyện trên ShareGPT. Tính alpha gộp và đánh giá có lợi về chi phí decode hay không.
3. Đọc tài liệu `speculative_config` của vLLM. Nêu ba chế độ model nháp, EAGLE và N-gram, rồi kiểm tổ hợp với các tính năng khác ở phiên bản của bạn.
4. Bật EAGLE-3 làm ITL trung bình giảm 25% nhưng P99 tăng 15%. Chẩn đoán và đề xuất cách giảm đuôi.
5. Tính phần bộ nhớ đầu nháp EAGLE-3 cho Llama 3.3 70B. So với Llama 3.2 1B làm model nháp cổ điển.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Speculative decoding | Nháp rồi kiểm | Đề xuất K token rẻ rồi kiểm bằng một lượt model đích |
| Acceptance rate alpha | Tỷ lệ chấp nhận nháp | Phần token nháp được đích chấp nhận |
| Draft length K | Spec K | Số token nháp mỗi lượt đích, thường 4–8 |
| Verify overhead epsilon | Chi phí suy đoán bổ sung | Chi phí nháp và kiểm thêm so với một lượt đích thường |
| EAGLE-3 | Một thế hệ EAGLE | Dùng đặc trưng nhiều lớp đích, alpha 0,6–0,8 trên chat phổ thông trong ví dụ |
| `speculative_config` | Cấu hình suy đoán vLLM | Tùy chọn bật cơ chế ở vLLM V1 |
| N-gram spec decode | Nháp N-gram | Tìm mẫu token lặp trong prompt để đề xuất nháp |
| Break-even alpha | Alpha hòa vốn | Tỷ lệ mà mức tăng tốc bằng 1 ở mức đồng thời đang đo |
| Rejected-draft two-pass | Chi phí phần nháp bị loại | Cách bài gốc mô tả lượt xử lý lại, một yếu tố có thể tăng P99 |

## Đọc thêm

- Cấu hình chính thức và tương thích với chunked prefill trong V1. [vLLM — Speculative Decoding docs](https://docs.vllm.ai/en/latest/features/spec_decode/)
- Danh mục các trường cấu hình. [vLLM Speculative Config API](https://docs.vllm.ai/en/latest/api/vllm/config/speculative/)
- Cách xây đầu nháp EAGLE ban đầu. [EAGLE paper (arXiv:2401.15077)](https://arxiv.org/abs/2401.15077)
- Nháp thích ứng và kiểm theo cây. [EAGLE-2 paper (arXiv:2406.16858)](https://arxiv.org/abs/2406.16858)
- Hệ thống LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* hiệu quả với giải mã suy đoán. [UC Berkeley EECS-2025-224](https://www2.eecs.berkeley.edu/Pubs/TechRpts/2025/EECS-2025-224.html)
- Danh sách việc cần kiểm khi triển khai. [BentoML — Speculative Decoding](https://bentoml.com/llm/inference-optimization/speculative-decoding)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/vllm-serving-internals) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/sglang-radixattention)
