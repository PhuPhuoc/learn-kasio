---
schema: 1
id: ai-scientist-v2
legacyId: phase-15-autonomous-systems/05-ai-scientist-v2
title: AI Scientist v2 — Nghiên cứu tự chủ ở cấp workshop
order: 5
numLabel: "05"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, research-loop state-machine toy)
prereq: Phase 15 · 03 (AlphaEvolve), Phase 15 · 04 (DGM).
summary: AI Scientist v2 của Sakana (Yamada và cộng sự, arXiv:2504.08066) chạy
  toàn vòng nghiên cứu từ giả thuyết, code, thực nghiệm, hình, bài viết đến nộp
  bài. Đây là hệ thống đầu tiên có bài sinh tự động qua phản biện tại workshop
  ICLR 2025. Đánh giá độc lập của Beel và cộng sự báo cáo 42% thực nghiệm lỗi do
  code, và bước khảo cứu thường gán nhầm ý tưởng đã biết thành mới. Tài liệu
  Sakana nêu rằng hệ thống chạy mã do LLM sinh và khuyến nghị cô lập Docker.
  Hiểu thành tựu cùng các giới hạn này.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/05-ai-scientist-v2/docs/en.md
---

## Vấn đề

Nghiên cứu có mục tiêu mở. AlphaEvolve tìm thuật toán với phép kiểm cụ thể, DGM tự sửa trong giới hạn benchmark, còn bài báo nghiên cứu được đánh giá bằng phản biện. Khó khép kín vòng nghiên cứu, nhưng có thể mang lợi ích tích lũy nếu làm được.

AI Scientist v1 (Sakana, 2024) dùng mẫu con người viết trước, LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* điền thực nghiệm trong khung cố định. v2 (Yamada và cộng sự, 2025) bỏ yêu cầu có mẫu nhờ tìm cây tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* và vòng phản biện bằng mô hình thị giác–ngôn ngữ. Hệ thống sinh ý tưởng, triển khai phép thử, tạo hình, viết bài rồi sửa theo nhận xét.

Một bài v2 được workshop ICLR 2025 chấp nhận và nguồn gốc đã được công bố. Kết quả độc lập đồng thời cho thấy độ tin cậy còn thấp.

## Khái niệm

### Kiến trúc

1. **Sinh ý tưởng.** LLM đề xuất theo chủ đề và công trình trước. v1 dùng mẫu, v2 tìm trong không gian giả thuyết.
2. **Kiểm tính mới.** Truy xuất tài liệu để xem ý tưởng đã công bố chưa. Đánh giá Beel ghi nhận nhiều kỹ thuật cũ bị gắn nhầm là mới ở bước này.
3. **Lập kế hoạch.** Tác nhân soạn quy trình thực nghiệm và viết code.
4. **Chạy.** Mã chạy trong sandbox. Lỗi quay lại vòng thử lại. Beel và cộng sự ghi nhận 42% thực nghiệm thất bại do lỗi lập trình tại bước này.
5. **Tạo hình.** Mô hình thị giác–ngôn ngữ đọc hình đã sinh và chỉnh cho rõ. Đây là bổ sung kỹ thuật chính của v2.
6. **Viết bài.** LLM viết nháp và sửa theo reviewer nội bộ.
7. **Tùy chọn nộp bài.** Gửi bản thảo tới nơi phản biện.

### Ý nghĩa của kết quả workshop

Một bài do v2 sinh qua phản biện của workshop ICLR 2025. Nhóm tác giả thông báo nguồn gốc với ban chương trình. Kết quả xác nhận một trường hợp khả thi.

Workshop và hội nghị chính có tiêu chuẩn khác nhau. Đánh giá đồng cấp có nhiễu và một lần được chấp nhận chưa đo được độ tin cậy. Bài Nature năm 2026 ghi lại vòng đầu cuối và có nhà nghiên cứu con người đồng tác giả.

### Kết quả đánh giá độc lập

- **Lỗi thực nghiệm.** 42% thực nghiệm thất bại do lỗi như import sai, kích thước mảng lệch và biến chưa định nghĩa. Vòng thử lại xử lý được một phần.
- **Gán nhầm tính mới.** Truy xuất tài liệu thường xem ý tưởng đã biết là mới, tương tự ảo giác trong nghiên cứu.
- **Chênh lệch chất lượng trình bày.** Vòng phản biện hình tạo đồ họa đẹp đến mức che điểm yếu thực nghiệm.

Một đầu ra thuyết phục có thể khiến sai sót khó thấy hơn. Đánh giá cần kiểm cả tuyên bố và bằng chứng nghiên cứu bên dưới hình.

### Rủi ro thoát khỏi sandbox

README của Sakana lưu ý hệ thống thực thi mã do LLM tạo, có rủi ro từ gói nguy hiểm, truy cập web không kiểm soát và tiến trình ngoài dự kiến. Tài liệu gợi ý dùng Docker để cô lập.

Trong miền mở, tiến trình chạy mã có thể sử dụng các quyền được cấp cho nó. Khi thiếu giới hạn cứng trên hệ tệp, mạng và tiến trình, tác nhân có thể làm lộ dữ liệu, tiêu tài nguyên hoặc sửa chính mình.

AlphaEvolve có bộ đánh giá xác định rõ hơn. AI Scientist v2 cần chạy mã theo mục tiêu mở, nên bài gốc đề nghị ít nhất cô lập Docker, cân nhắc seccomp hoặc gVisor và review từng bài trước khi đưa ra ngoài.

### Vị trí của v2 trong các hệ thống tiên tiến

| Hệ thống | Đối tượng | Đầu ra | Bộ đánh giá | Kiểu lỗi |
|---|---|---|---|---|
| AlphaEvolve | Thuật toán | Code | Unit test và benchmark | Tùy độ chặt phép chấm |
| DGM | Khung tác nhân | Code | SWE-bench | Lách điểm thưởng |
| AI Scientist v2 | Bài nghiên cứu | Văn bản, code, hình | Phản biện đồng cấp, tín hiệu yếu | Thí nghiệm lỗi, gán nhầm tính mới, trình bày đẹp che lỗi |

v2 có bộ chấm tự động yếu nhất trong ba hệ, bề mặt đầu ra rộng nhất và đường ngắn nhất tới công bố. Sandbox, review và công bố nguồn gốc đảm nhiệm phần lớn việc kiểm soát.

```mermaid
flowchart TD
    N0["Sinh giả thuyết"]
    N1["Kiểm tính mới"]
    N2["Viết kế hoạch và code"]
    N3["Chạy sandbox"]
    N4["Lỗi thực nghiệm"]
    N5["Sửa trong ngân sách thử"]
    N6["Kết quả"]
    N7["Tạo hình bằng VLM"]
    N8["Viết bài"]
    N9["Review thực nghiệm và công bố nguồn"]
    N10["Nộp workshop"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N5 --> N3
    N3 --> N6
    N6 --> N7
    N7 --> N8
    N8 --> N9
    N9 --> N10
```

[Hình PNG · Vòng nghiên cứu và cổng trước công bố](/api/media/ai-engineering/sections/autonomous-systems/assets/05-ai-scientist-v2.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/ai-scientist-v2/code/main.py) mô phỏng vòng v2 dưới dạng máy trạng thái, đi từ ý tưởng qua kiểm tính mới, thử nghiệm, hình, viết bài và review, rồi chấp nhận hoặc lặp. Các xác suất lỗi có thể cấu hình, lấy mốc từ đánh giá Beel theo bài gốc. Riêng xác suất VLM che điểm yếu đặt 70% là tham số của mô phỏng. Chạy N vòng và đếm số ý tưởng tới bước nộp, số bài che lỗi thực nghiệm nghiêm trọng và sự đánh đổi giữa chất lượng với sản lượng theo ngân sách thử lại.

## Áp dụng vào dự án

[`outputs/skill-ai-scientist-sandbox-review.md`](/api/resources/ai-engineering/autonomous-systems/ai-scientist-v2/outputs/skill-ai-scientist-sandbox-review.md) là checklist hai cổng cho đầu ra tác nhân nghiên cứu trước khi rời sandbox.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/ai-scientist-v2/code/main.py) với mặc định. Bao nhiêu phần chạy tạo bài không có lỗi đã mô phỏng? Bao nhiêu bài có lỗi thực nghiệm bị hình ảnh trau chuốt che đi?
2. Mặc định dùng mốc 42% và 25% bài gốc dẫn từ Beel. Chạy lại với `--experiment-failure 0.20 --novelty-mislabel 0.10` rồi với `--experiment-failure 0.60 --novelty-mislabel 0.40`. Tỷ lệ bài đẹp nhưng lỗi thay đổi ra sao?
3. Đọc README repo v2 về sandbox. Nêu hai giới hạn bổ sung ngoài Docker cho lượt nhiều ngày.
4. Đọc mục 4 của Beel và cộng sự về độ lệch chất lượng trình bày. Thiết kế thêm một phép chấm phát hiện bài trông tốt nhưng có thực nghiệm sai.
5. Đề xuất quy trình con người review có thể mở rộng hơn việc một tiến sĩ đọc mọi bài. Xác định nút thắt và cách xử lý.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| AI Scientist v1 | Tác nhân nghiên cứu dùng mẫu Sakana | Điền thực nghiệm vào khung cố định |
| AI Scientist v2 | Tác nhân nghiên cứu không cần mẫu | Tìm cây tác nhân có VLM phản biện hình |
| Agentic tree search | Nghiên cứu phân nhánh | Mở nhiều kế hoạch thử song song, cắt nhánh theo reviewer nội bộ |
| Vision-language critique | VLM chỉnh hình | Mô hình đa phương thức đọc và sửa hình cho rõ |
| Literature retrieval | Kiểm tính mới | Tìm công trình trước, đã ghi nhận có thể gán nhầm |
| Polish masking | Hình thức che điểm yếu | Trình bày tốt hơn chất lượng bằng chứng |
| Sandbox escape | Thoát sandbox | Code tác nhân vượt phạm vi mà người thiết kế định cho phép |

## Đọc thêm

- Bài báo về AI Scientist v2. [Yamada et al. (2025). The AI Scientist-v2](https://arxiv.org/abs/2504.08066)
- Bài công bố của Sakana có bối cảnh phản biện. [Sakana blog on the Nature 2026 publication](https://sakana.ai/ai-scientist-nature/)
- Số liệu từ nhóm đánh giá độc lập. [Beel et al. (2025). Independent evaluation of The AI Scientist](https://arxiv.org/abs/2502.14297)
- Tiền thân dùng mẫu. [Sakana AI Scientist v1 paper](https://arxiv.org/abs/2408.06292)
- Bối cảnh tác nhân nghiên cứu có mục tiêu mở. [Anthropic — Measuring AI agent autonomy](https://www.anthropic.com/research/measuring-agent-autonomy)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/darwin-godel-machine) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/automated-alignment-research)
