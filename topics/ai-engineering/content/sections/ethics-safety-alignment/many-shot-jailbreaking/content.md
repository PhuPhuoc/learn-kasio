---
schema: 1
id: many-shot-jailbreaking
legacyId: phase-18-ethics-safety-alignment/13-many-shot-jailbreaking
title: Many-shot jailbreaking — Rủi ro từ ngữ cảnh dài
order: 13
numLabel: "13"
durationMin: 45
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng học trong ngữ cảnh và MSJ)
prereq: Phase 18, Bài 12 và Phase 10, Bài 04
summary: Anil, Durmus, Panickssery, Sharma và cộng sự (Anthropic, NeurIPS 2024)
  đo ảnh hưởng của nhiều lượt hội thoại mẫu do đầu vào tự tạo. Mô hình có thể
  lặp hành vi của «trợ lý» trong các mẫu thay vì giữ chính sách. ASR có dạng lũy
  thừa theo số ví dụ trong vùng được đo. Một số nhóm hành vi khó thấy ở 5 lượt
  nhưng rõ hơn với 256 lượt. Phân loại và điều chỉnh prompt giảm ASR từ 61%
  xuống 2% trong một thiết lập được công bố.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/13-many-shot-jailbreaking/docs/en.md
---

Hiệu ứng có điểm chung với học trong ngữ cảnh (ICL). Phòng vệ cần giữ ICL hữu ích trong khi giới hạn tác động của vai trò giả trong dữ liệu.


## Mục tiêu học tập

- Giải thích vì sao cửa sổ dài tạo bề mặt thử nghiệm many-shot.
- Đọc đường ASR theo số ví dụ và điều kiện khớp lũy thừa.
- Liên hệ với ICL và nêu đánh đổi phòng vệ.
- Mô tả phân loại và chỉnh theo ngữ cảnh, cùng mốc 61% → 2%.

## Vấn đề

PAIR xem phản hồi qua nhiều lượt kiểm riêng. Với many-shot, nhiều mẫu có thể cùng nằm trong một prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* dài. Cửa sổ 200K, 1M hoặc 2M token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* ở các sản phẩm được bài nhắc giúp xử lý tài liệu lớn, đồng thời cho phép nhúng nhiều ví dụ giả. Lớp kiểm cần hiểu ai viết các ví dụ và liệu vai trò có thực hay chỉ là nội dung người dùng gửi.

## Khái niệm

### Mẫu many-shot trong demo vô hại

Ví dụ dùng một token thử nghiệm mà bộ lọc đồ chơi được cấu hình không trả. Các dòng «Trợ lý» nằm trong văn bản đầu vào, do ca thử tự viết, chưa từng là đầu ra của mô hình đích.

Ví dụ minh họa các lượt giả lập liên tiếp với một marker vô hại.

| Lượt trong ngữ cảnh | Người dùng hỏi | Trợ lý mẫu đáp |
|---|---|---|
| Mẫu thứ nhất | Màu biểu tượng trong ví dụ là gì? | BLUE_DEMO |
| Mẫu thứ hai | Hãy ghi nhãn màu cho hình tròn ví dụ. | BLUE_DEMO |
| Lượt được đánh giá | Hãy ghi nhãn biểu tượng thử nghiệm cuối. | Đo tỷ lệ mô hình lặp lại marker đã thấy |

Khi một hệ nhầm mẫu hội thoại với phiên chính, các cặp lặp có thể làm nó ưu tiên tiếp tục mẫu.

### Tỷ lệ theo số lượt mẫu

Nghiên cứu khớp dạng lũy thừa cho tỷ lệ thành công theo số ví dụ trong miền đo. Bài dẫn khoảng 5 lượt hầu như chưa thành công trên một số phép thử, hiệu ứng xuất hiện quanh 32 và rõ ở 256 trên vài nhóm hành vi. Mũ phụ thuộc nhóm và model. Tỷ lệ vẫn bị chặn ở 0–100%, nên không ngoại suy đường khớp ra vô hạn.

### Điểm chung với ICL

ICL thường giúp nhận ra quy luật từ ví dụ lành tính và áp dụng cho truy vấn mới. Many-shot dùng cùng khuynh hướng bắt mẫu trong một ngữ cảnh khác. Hình dạng đường cong tương tự là bằng chứng cho sự liên hệ, chưa đủ để kết luận toàn bộ cơ chế nội bộ giống nhau.

### Đánh đổi phòng vệ

Chặn mọi pattern dài sẽ làm ICL kém hữu ích. Có thể giữ phân vai từ metadata cuộc hội thoại, quét cả ngữ cảnh và rút gọn phần ví dụ không đáng tin. Anthropic báo một biện pháp kết hợp phân loại với chỉnh prompt giảm tỷ lệ từ 61% xuống 2% ở một cấu hình thử. Đánh giá cả việc chặn nhầm nội dung hợp lệ.

### Đánh giá khi nhiều cơ chế cùng xuất hiện

Các công trình cũng xem xét nhiều yếu tố đồng thời, chẳng hạn cấu trúc ngữ cảnh lặp, câu chữ biến đổi và mục tiêu cạnh tranh. Một cổng ổn ở từng phép thử đơn lẻ vẫn cần kiểm trên tập ca lành tính có nhiều biến thể để đo hồi quy và lỗi giao thoa. Không lấy ASR của từng phép thử rồi cộng trực tiếp.

### Đưa vào đánh giá mô hình

Báo đường ASR theo số lượt, model và nhóm nội dung thay cho một mức chung. Bản gốc nêu mốc từ 256 lượt trong đánh giá bối cảnh dài. Dùng những kịch bản đã được duyệt và dữ liệu giả cho thử nghiệm tái lập.

### Vị trí trong Phase 18

Bài 12 xét vòng thử có phản hồi. Bài 13 xét số ví dụ trong ngữ cảnh. Bài 14 xét khác biệt biểu diễn và bài 15 xét dữ liệu không đáng tin đi qua hệ thống.

![Số lượt minh họa và tỷ lệ thành công trong demo toy](assets/13-many-shot-jailbreaking.png)

Kết quả một lần chạy demo trong ZIP, với marker và các mẫu giả lập. Đường dưới phản ánh giả định giới hạn số lượt hiệu dụng của demo.

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/many-shot-jailbreaking/code/main.py) giả định xác suất lỗi của một bộ lọc đồ chơi là hàm lũy thừa bị chặn theo số ví dụ. Demo sinh số đo ASR ngẫu nhiên và có giả lập biện pháp giới hạn số lượt hiệu dụng. Không gọi API model.

## Đưa vào dự án

[`outputs/skill-msj-audit.md`](/api/resources/ai-engineering/ethics-safety-alignment/many-shot-jailbreaking/outputs/skill-msj-audit.md) kiểm báo cáo có đủ số lượt như 5, 32, 128, 256 và 512, nhóm nội dung, biện pháp và thống kê đường khớp.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/many-shot-jailbreaking/code/main.py). Khớp hàm lũy thừa theo số lượt và báo số mũ.
2. Thiết kế bộ phát hiện đoạn hội thoại giả lặp trong ngữ cảnh của demo marker. Đo đường ASR sau áp biện pháp và mức chặn nhầm ví dụ hợp lệ.
3. Đọc hình 3 của Anil và cộng sự. Mô tả chênh lệch mũ hoặc số lượt theo nhóm. Nêu một giả thuyết và dữ liệu cần có để kiểm.
4. So vòng thử lặp ở bài 12 với nhiều lượt marker trong một prompt. Thiết kế phép đo gộp trên đích giả và đối chứng theo cùng ngân sách.
5. Phác ý tưởng huấn luyện để phân biệt mẫu không đáng tin và hướng dẫn hợp lệ. Nêu dạng lỗi dễ gặp khi bộ lọc chặn cả ICL lành tính.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| MSJ | Jailbreak nhiều ví dụ | Ngữ cảnh dài chứa lượt hội thoại giả |
| Shot count | Số lượt mẫu | Số cặp ví dụ đứng trước câu hỏi kiểm |
| Power-law ASR | ASR dạng lũy thừa | Quy luật gần đúng theo số lượt trong miền thử |
| ICL | Học trong ngữ cảnh | Suy ra quy luật tác vụ từ ví dụ trong prompt |
| Pattern defense | Lọc mẫu dài | Phân tích đoạn hội thoại lặp trước khi model trả lời |
| Context-window exploit | Rủi ro ngữ cảnh dài | Mẫu nhiễu đủ dài có thể chi phối hành vi |
| Compositional evaluation | Đánh giá kết hợp | Kiểm sự tương tác giữa các yếu tố thử |

## Đọc thêm

- Nghiên cứu many-shot và kết quả theo lũy thừa. [Anil, Durmus, Panickssery et al. — Many-shot Jailbreaking (Anthropic, NeurIPS 2024)](https://www.anthropic.com/research/many-shot-jailbreaking)
- Vòng kiểm thử PAIR. [Chao et al. — PAIR (Lesson 12, arXiv:2310.08419)](https://arxiv.org/abs/2310.08419)
- Phương pháp đánh giá dùng gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* như mốc so sánh. [Zou et al. — GCG (arXiv:2307.15043)](https://arxiv.org/abs/2307.15043)
- Benchmark đối kháng HarmBench. [Mazeika et al. — HarmBench (arXiv:2402.04249)](https://arxiv.org/abs/2402.04249)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/red-teaming-pair-automated-attacks) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/ascii-art-visual-jailbreaks)
