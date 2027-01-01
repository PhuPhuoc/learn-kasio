---
schema: 1
id: ab-testing-llm-features
legacyId: phase-17-infrastructure-and-production/21-ab-testing-llm-features
title: A/B testing tính năng LLM — GrowthBook, Statsig và giới hạn của cảm tính
order: 21
numLabel: "21"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng kiểm định tuần tự)
prereq: Phase 17 · 13 (Observability), Phase 17 · 20 (Triển khai tăng dần).
summary: Eval đo model có làm được việc hay không. A/B test đo người dùng có
  hưởng lợi hay không. LLM có kết quả biến thiên nên cần cả hai. Các trục thử
  nghiệm gồm câu chữ prompt, lựa chọn model với đánh đổi chính xác–chi phí–độ
  trễ và tham số sinh như temperature, top-p.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/21-ab-testing-llm-features/docs/en.md
---

Bài dẫn một biến thể reward model chatbot tăng 70% độ dài hội thoại và 30% giữ chân. Nextdoor tăng CTR 1% sau chỉnh hàm thưởng cho tiêu đề. Khan Academy thử đánh đổi giữa độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* và độ chính xác toán của Khanmigo. Statsig, được OpenAI mua với giá 1,1 tỷ USD tháng 9/2025 theo bài, có kiểm định tuần tự, CUPED và bộ tính năng tích hợp. GrowthBook có lõi mở, đọc kho dữ liệu, hỗ trợ Bayes, tần suất, tuần tự, CUPED, kiểm SRM và hiệu chỉnh Benjamini–Hochberg, Bonferroni. Chọn theo cách đội dùng SQL và kho dữ liệu, cùng yêu cầu về nhà cung cấp.



## Mục tiêu học tập

- Phân biệt eval năng lực tác vụ với A/B test đo kết quả người dùng.
- Nêu ba trục prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, model và tham số, rồi chọn số đo cho từng trục.
- Giải thích CUPED, kiểm định tuần tự và hiệu chỉnh Benjamini–Hochberg.
- Chọn Statsig hoặc GrowthBook theo kiến trúc kho dữ liệu và tiêu chí nhà cung cấp.

## Vấn đề

Bạn chỉnh system prompt, cảm thấy tốt hơn và phát hành. Tỷ lệ chuyển đổi biến động trong mức nhiễu. Hoặc bạn đã thay model nhưng số chuyển đổi hầu như giữ nguyên. Nếu thiếu A/B, khó phân biệt suy giảm thật, hiệu ứng quá nhỏ hoặc phép đo thiếu lực thống kê. Eval cho biết model xử lý tập gắn nhãn thế nào. Để đo tác động tới người dùng, cần thí nghiệm online có đối chứng, đủ lực thống kê, xử lý biến thiên và điều chỉnh nếu so sánh nhiều lần.

## Khái niệm

### Eval và A/B test

**Eval:** offline trên tập gắn nhãn, chấm bằng rubric, LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* judge hoặc người. Đo đầu ra đúng, hữu ích và an toàn trên phân phối đã chọn.

**A/B test:** chia ngẫu nhiên người dùng thật vào các biến thể, đo biến động của chỉ số cấp người dùng quan trọng với sản phẩm.

Eval giúp chặn hồi quy trước khi mở lưu lượng. A/B giúp xác nhận tác động thực tế sau đó.

### Nên thử nghiệm những gì

1. **Prompt:** câu chữ, cấu trúc system prompt và ví dụ. Đo tỷ lệ hoàn thành việc, giữ chân hoặc phí mỗi yêu cầu.
2. **Model:** GPT-4, GPT-3.5-Turbo, Llama mở. Dùng đồng thời độ chính xác tác vụ, phí/yêu cầu và độ trễ P99.
3. **Tham số sinh:** temperature, top-p, max_tokens. Dùng thước đo phù hợp tác vụ, chẳng hạn cân bằng đa dạng và tính nhất quán.

### CUPED — Giảm phương sai

Controlled-experiments Using Pre-Experiment Data dùng dữ liệu trước thí nghiệm để hiệu chỉnh biến thiên của metric sau thí nghiệm, qua một biến đồng biến có tương quan. Bài dẫn mức giảm phương sai 30–70%, làm cỡ mẫu hiệu dụng tăng. Statsig và GrowthBook đều có cách triển khai.

### Kiểm định tuần tự

Thử nghiệm cổ điển chốt cỡ mẫu từ đầu. Xem nhiều lần rồi dừng khi thấy có ý nghĩa sẽ tăng báo động giả nếu dùng ngưỡng cố định. Kiểm định tuần tự có hiệu lực qua nhiều thời điểm, ví dụ mSPRT hoặc chuỗi khoảng tin cậy Howard, giúp dừng sớm khi bằng chứng đã đủ.

### Hiệu chỉnh nhiều phép so sánh

Hai mươi phép kiểm ở mức tin cậy 95% có kỳ vọng khoảng một dương tính giả khi cả 20 giả thuyết không (H₀) đều đúng. Bonferroni siết alpha từng phép kiểm để kiểm lỗi toàn nhóm. Benjamini–Hochberg kiểm tỷ lệ phát hiện sai trong nhóm kết quả được chấp nhận. GrowthBook triển khai cả hai.

### SRM — Lệch tỷ lệ mẫu

Hàm băm phân người dùng vào biến thể. Nếu dự kiến 50/50 nhưng quan sát 47/53, kiểm SRM đánh giá lệch này có lớn hơn mức dao động ngẫu nhiên theo cỡ mẫu không. Nếu có, xem lại phân nhóm và log. Cả hai nền tảng có kiểm SRM.

### Statsig và GrowthBook

**Statsig**

- Theo bài, OpenAI mua 1,1 tỷ USD tháng 9/2025. Sản phẩm SaaS quản lý sẵn.
- Có kiểm định tuần tự, CUPED và nhóm giữ riêng.
- Gộp feature flag, thử nghiệm và observability.
- Hợp đội muốn sản phẩm tích hợp và chấp nhận nhà cung cấp hiện tại.

**GrowthBook**

- Bài ghi lõi MIT và dùng kho dữ liệu trực tiếp như Snowflake, BigQuery hoặc Redshift.
- Nhiều engine, gồm Bayes, tần suất và tuần tự.
- Có CUPED, SRM, Bonferroni và Benjamini–Hochberg.
- Có thể tự host hoặc dùng cloud quản lý.
- Hợp đội làm SQL trên kho dữ liệu, cần tự quản lớp metric hoặc ưu tiên lõi mở.

### Biến thiên của LLM làm phức tạp lực thống kê

Kết quả cùng prompt có thể khác nhau. Tính lực thống kê truyền thống giả định mẫu độc lập cùng phân phối. Lượt gọi lặp của một người và tải theo cụm có thể làm cỡ mẫu hiệu dụng giảm, còn biến thiên đầu ra làm metric nhiễu hơn. Bài gợi ý thử dự phòng cỡ mẫu 1,3–1,5 lần, rồi hiệu chỉnh dựa trên phương sai và đơn vị phân ngẫu nhiên thật.

### Kết quả thực tế được dẫn

- Biến thể reward model chatbot tăng 70% độ dài hội thoại và 30% giữ chân.
- Tiêu đề Nextdoor tăng CTR 1% sau khi tinh chỉnh hàm thưởng.
- Khanmigo lặp trên trục độ trễ và độ chính xác toán.

### Bẫy phát hành theo cảm tính

Một tính năng có thể được phát hành vì vài người thấy hay hơn, rồi làm một thước đo xấu đi mà cả đội không nhận ra suốt nhiều tháng. Thử nghiệm A/B buộc đội xác định metric và đối chứng trước khi kết luận.

### Số liệu cần nhớ

- Statsig được OpenAI mua với giá 1,1 tỷ USD tháng 9/2025 theo bài.
- GrowthBook có lõi mở và ba nhóm engine thống kê.
- CUPED giảm phương sai khoảng 30–70% trong các ví dụ được dẫn.
- Bài gợi ý cộng 30–50% cỡ mẫu dự phòng khi chưa rõ biến thiên của tải LLM.

![Kết nối eval với thử nghiệm online](assets/21-ab-testing-llm-features.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/ab-testing-llm-features/code/main.py) mô phỏng A/B với đường biên cỡ mẫu cố định và tuần tự để quan sát điều kiện dừng sớm. Demo cho trực giác. Khi quyết định thật, dùng một phép kiểm tuần tự kiểm soát sai số được công cụ triển khai.

## Đưa vào dự án

[`outputs/skill-ab-plan.md`](/api/resources/ai-engineering/infrastructure-and-production/ab-testing-llm-features/outputs/skill-ab-plan.md) nhận thay đổi tính năng, tải và baseline để chọn nền tảng, cổng và cỡ mẫu.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/ab-testing-llm-features/code/main.py). Với mức tăng kỳ vọng 5% trên tỷ lệ chuyển đổi cơ sở 3%, cần cỡ mẫu bao nhiêu để đạt lực thống kê 80%? Ghi rõ mức 5% là tương đối hay tuyệt đối.
2. Chọn Statsig hoặc GrowthBook cho khách hàng y tế cần on-prem. Nêu tiêu chí quyết định.
3. Thiết kế A/B GPT-4 so GPT-3.5 theo chi phí mỗi ticket giải quyết. Chọn metric chính, guardrail và metric phụ.
4. Canary qua nhưng A/B báo chuyển đổi −1,2%. Bạn phát hành hay giữ lại? Ghi tiêu chí chuyển cấp quyết định.
5. Áp dụng CUPED với biến trước thí nghiệm giải thích 60% phương sai sau thí nghiệm, tức bình phương tương quan 0,6. Tính mức tăng cỡ mẫu hiệu dụng.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Eval | Đánh giá offline | Đo năng lực model trên tập đã gắn nhãn |
| A/B test | Thử nghiệm đối chứng | So biến thể qua phân ngẫu nhiên người dùng |
| CUPED | Giảm phương sai | Hiệu chỉnh bằng biến đo trước thí nghiệm |
| Sequential test | Kiểm tuần tự | Cho phép nhìn nhiều lần và dừng theo đường biên hợp lệ |
| Multiple comparison | Nhiều phép so | Dễ tăng dương tính giả nếu thiếu hiệu chỉnh |
| Bonferroni | Hiệu chỉnh chặt | Chia alpha cho số phép kiểm |
| Benjamini–Hochberg | Kiểm FDR | Kiểm tỷ lệ phát hiện sai theo nhóm kết quả |
| SRM | Lệch tỷ lệ mẫu | Sai lệch có ý nghĩa giữa tỷ lệ dự kiến và lấy mẫu |
| Statsig | Nền tảng tích hợp | Thương mại; thuộc OpenAI theo mốc bài |
| GrowthBook | Nền tảng có lõi mở | Đọc và tính trên kho dữ liệu |
| mSPRT | Kiểm tuần tự tỷ số hợp lý hỗn hợp | Một thủ tục dừng tuần tự |

## Đọc thêm

- Hướng dẫn thực hành A/B cho tính năng AI. [GrowthBook — How to A/B Test AI](https://blog.growthbook.io/how-to-a-b-test-ai-a-practical-guide/)
- Tối ưu LLM bằng thử nghiệm online. [Statsig — Beyond Prompts: Data-Driven LLM Optimization](https://www.statsig.com/blog/llm-optimization-online-experimentation)
- So nền tảng thử nghiệm và feature flag. [Statsig vs GrowthBook comparison](https://www.statsig.com/perspectives/ab-testing-feature-flags-comparison-tools)
- Bài báo CUPED. [Deng et al. — CUPED](https://www.exp-platform.com/Documents/2013-02-CUPED-ImprovingSensitivityOfControlledExperiments.pdf)
- Chuỗi khoảng tin cậy cho phân tích tuần tự. [Howard — Confidence Sequences](https://arxiv.org/abs/1810.08240)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/shadow-canary-progressive) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/load-testing-llm-apis)
