---
schema: 1
id: star-family-reasoning
legacyId: phase-15-autonomous-systems/02-star-family-reasoning
title: STaR, V-STaR và Quiet-STaR — Mô hình tự học suy luận
order: 2
numLabel: "02"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, bootstrap-loop simulator)
prereq: Phase 13 · 01–03 (Suy luận và CoT, theo dẫn chiếu bản gốc), Phase 15 ·
  01 (Tác vụ dài).
summary: Vòng tự cải thiện nhỏ nhất nằm trong lời giải thích. STaR cho mô hình
  sinh chuỗi suy luận, giữ chuỗi đi đến đáp án đúng và tinh chỉnh trên các chuỗi
  đó. V-STaR thêm bộ xác minh để chọn tốt hơn lúc suy luận. Quiet-STaR mở rộng
  đến từng token. Cả ba đều có hiệu quả và có thể giữ cả lối tắt tình cờ cho đáp
  án đúng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/02-star-family-reasoning/docs/en.md
---

## Vấn đề

Thu thập vết suy luận do con người viết là cách trực tiếp để dạy mô hình suy luận. Cách đó chậm, tốn kém và bị giới hạn bởi lượng lời giải thích chất lượng cao con người có thể viết.

STaR (Self-Taught Reasoner, Zelikman và cộng sự, 2022) cho mô hình viết và tự chấm theo đáp án đã biết.

1. Lấy mẫu một vết suy luận cùng đáp án.
2. Giữ vết nếu đáp án cuối đúng.
3. Tinh chỉnh trên các vết đã giữ.
4. Lặp lại.

GSM8K và CommonsenseQA đều cải thiện mà chưa cần nhãn người viết mới. Thiên lệch của vòng lặp là mọi vết cho đáp án đúng đều được giữ, kể cả bước suy luận sai. V-STaR (Hosseini và cộng sự, 2024) thêm bộ xác minh học được. Quiet-STaR (Zelikman và cộng sự, 2024) tổng quát hóa thành lời giải thích nội bộ theo token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*.

## Khái niệm

### STaR khởi động từ những lời giải đúng

Bắt đầu từ mô hình nền có khả năng suy luận còn yếu. Với mỗi bài huấn luyện, lấy mẫu lời giải thích và đáp án. Nếu đáp án khớp nhãn, giữ bộ ba đề bài, lời giải thích và đáp án. Tinh chỉnh trên phần giữ lại rồi lặp.

Khi mô hình chưa từng giải đúng một bài, vòng này thiếu dữ liệu để học bài đó. STaR thêm *rationalization*. Với bài sai, đưa đáp án đúng làm gợi ý và yêu cầu mô hình sinh lời giải dẫn đến đáp án đó. Đưa lời giải mới vào tập huấn luyện.

Bài báo gốc ghi nhận GPT-J trên GSM8K tăng từ 5,8% lên 10,7% sau nhiều vòng có rationalization, tăng gần năm điểm phần trăm. Trên CommonsenseQA, GPT-J 6B huấn luyện bằng STaR đạt 72,5%, gần GPT-3 175B tinh chỉnh với lời giải gán nhãn thủ công (khoảng 73%), dù mô hình sau lớn hơn khoảng 30 lần.

### V-STaR huấn luyện bộ xác minh bằng DPO

STaR bỏ lời giải sai. Hosseini và cộng sự (2024) xem cặp lời giải và nhãn đúng sai là dữ liệu cho bộ xác minh. Họ dùng Direct Preference Optimization trên cả lời giải đúng và sai để tạo bộ xếp hạng. Khi suy luận, lấy mẫu N lời giải và chọn lời giải được xếp cao nhất.

Mức tăng được báo cáo là 4–17 điểm phần trăm trên GSM8K và MATH so với baseline tự cải thiện trước đó. Phần lớn lợi ích đến từ chọn lời giải lúc suy luận, còn tinh chỉnh thêm bộ sinh đóng góp ít hơn.

### Quiet-STaR dùng lời giải thích nội bộ theo token

Zelikman và cộng sự (2024) huấn luyện mô hình sinh một đoạn suy nghĩ nội bộ ngắn trước mỗi vị trí dự đoán token. Một trọng số học được trộn dự đoán có suy nghĩ với dự đoán nền.

Mistral 7B tăng zero-shot từ 5,9% lên 10,9% trên GSM8K và từ 36,3% lên 47,2% trên CommonsenseQA, không cần tinh chỉnh riêng cho tác vụ. Mô hình học khi nào cần suy luận. Token khó cần nhiều suy luận nội bộ hơn token dễ.

### Mối lo an toàn chung

Cả ba lấy đáp án cuối làm tín hiệu gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*. Lời giải đi đến đáp án đúng nhờ đoán, dùng đường tắt hoặc mẫu khó tổng quát hóa vẫn được củng cố. Lối tắt có thể hoạt động trong phân phối rồi hỏng âm thầm ở ngoài phân phối.

Bộ xác minh V-STaR giảm vấn đề bằng cách học xếp hạng lời giải, nhưng dùng cùng tập nhãn. Nó có thể ưu tiên suy luận sai trình bày trôi chảy hơn cách báo bất định trung thực. Một thiết kế chặt hơn kết hợp dữ liệu kiểu STaR với mô hình phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* giám sát từng bước và bộ eval OOD giữ riêng để phá lối tắt đơn giản.

### So sánh

| Phương pháp | Tín hiệu huấn luyện | Chi phí suy luận | Dữ liệu bỏ | Kiểu lỗi đã biết |
|---|---|---|---|---|
| STaR | Giữ lời giải và đáp án khi đúng | 1× | Bỏ mọi lời giải sai | Lời giải theo đường tắt |
| STaR có rationalization | Thêm lần thử có gợi ý đáp án đúng | 1× | Ít hơn | Lời giải sau gợi ý có thể thiếu hợp lý |
| V-STaR | STaR và bộ xác minh DPO từ hai lớp | N×, chọn tốt nhất trong N | Rất ít | Có thể củng cố suy luận sai nhưng tự tin |
| Quiet-STaR | Lời giải theo token và trọng số trộn | 1,5–3× | Rất ít | Gradient vẫn phụ thuộc đáp án |

### Vị trí trong hệ kỹ thuật năm 2026

Mẫu STaR xuất hiện lại ở nhiều kỹ thuật 2025–2026. RL trên bài toán toán học có thể xác minh như DeepSeek-R1, Kimi-k1.5 và o1 mở rộng tín hiệu dựa trên đáp án. Mô hình phần thưởng theo quá trình của Lightman và cộng sự (2023), trong “Let's Verify Step by Step”, chấm bước trung gian. AlphaEvolve (bài 03) áp dụng mẫu cho code với bộ chấm chương trình thay nhãn. Darwin Gödel Machine (bài 04) áp dụng cho chính khung tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))*.

STaR là ví dụ tối giản giúp đọc các vòng tự cải thiện này.

```mermaid
flowchart TD
    N0["Sinh lời giải và đáp án"]
    N1["Kiểm đáp án"]
    N2["Đúng nhờ lập luận"]
    N3["Tập lời giải giữ lại"]
    N4["Đúng nhờ lối tắt"]
    N5["Sai"]
    N6["Gợi ý đáp án và giải lại"]
    N7["Tinh chỉnh mô hình"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N1 --> N4
    N4 --> N3
    N1 --> N5
    N5 --> N6
    N6 --> N3
    N3 --> N7
    N7 --> N0
```

[Hình PNG · STaR giữ cả lời giải đúng và lối tắt](/api/media/ai-engineering/sections/autonomous-systems/assets/02-star-family-reasoning.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/star-family-reasoning/code/main.py) mô phỏng STaR cho phép toán nhỏ. Theo dõi ba thứ.

- Độ chính xác tăng qua các vòng bootstrap.
- Bộ mô phỏng có lớp lời giải “lười” cho đáp án đúng 40% số lần nhưng tổng quát hóa kém. Xem STaR có giữ không.
- Bộ xác minh kiểu V-STaR hỗ trợ suy luận, nhưng khó loại hết các lối tắt đã học ở huấn luyện.

## Áp dụng vào dự án

[`outputs/skill-star-loop-reviewer.md`](/api/resources/ai-engineering/autonomous-systems/star-family-reasoning/outputs/skill-star-loop-reviewer.md) giúp audit pipeline tự học suy luận trước khi huấn luyện.

## Bài tập

1. Chạy mô phỏng với tần suất dùng lối tắt bằng 0 rồi bằng 0,4. Độ chính xác cuối lệch bao nhiêu dù hai lượt đều vượt 90% trên phân phối huấn luyện?
2. Thêm tập test OOD giữ riêng. Lấy bài từ phân phối khác, đánh giá mô hình bootstrap trên tập cùng phân phối và OOD rồi định lượng khoảng cách.
3. Đọc mục 3 của Quiet-STaR (arXiv:2403.09629). Giải thích token “end-of-thought” và đầu học trọng số trộn, mỗi phần ba câu.
4. So bộ lọc giữ nếu đúng với cách giám sát quá trình, chấm phần thưởng riêng từng bước. Nêu chênh lệch chi phí gán nhãn và chất lượng có thể đạt.
5. Thiết kế eval có thể phát hiện lời giải theo đường tắt ở mô hình đã triển khai. Dùng ca phá được lối tắt đơn giản nhất mà STaR dễ củng cố.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| STaR | Self-Taught Reasoner | Lặp tinh chỉnh trên lời giải do mô hình sinh có đáp án đúng |
| Rationalization | Thử lại có gợi ý | Đưa đáp án đúng và yêu cầu giải lại các bài mô hình nền làm sai |
| V-STaR | STaR có verifier | Dùng DPO huấn luyện bộ xác minh từ lời giải đúng và sai, dùng lúc chọn |
| Quiet-STaR | Lời giải theo token | Sinh suy nghĩ nội bộ tại vị trí token và trộn với dự đoán nền |
| Answer-conditioned gradient | Tín hiệu theo kết quả | Vòng huấn luyện thưởng theo đáp án cuối |
| Process reward model | Bộ chấm theo bước | Mô hình phần thưởng học từ độ đúng từng bước |
| Shortcut rationale | Đáp án đúng nhờ lối tắt | Lời giải khớp nhãn bằng mẫu không tổng quát hóa, vẫn được STaR giữ |

## Đọc thêm

- Bài báo gốc về STaR. [Zelikman et al. (2022). STaR: Bootstrapping Reasoning With Reasoning](https://arxiv.org/abs/2203.14465)
- Bộ xác minh DPO để chọn lời giải lúc suy luận. [Hosseini et al. (2024). V-STaR: Training Verifiers for Self-Taught Reasoners](https://arxiv.org/abs/2402.06457)
- Lời giải thích nội bộ theo token. [Zelikman et al. (2024). Quiet-STaR: Language Models Can Teach Themselves to Think Before Speaking](https://arxiv.org/abs/2403.09629)
- Mô hình phần thưởng theo quá trình và tín hiệu gradient tương ứng. [Lightman et al. (2023). Let's Verify Step by Step](https://arxiv.org/abs/2305.20050)
- RL trên tác vụ kiểm chứng được ở quy mô mô hình tiên tiến. [DeepSeek-R1 paper (arXiv:2501.12948)](https://arxiv.org/abs/2501.12948)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/long-horizon-agents) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/alphaevolve-evolutionary-coding)
