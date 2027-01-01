---
schema: 1
id: red-teaming-pair-automated-attacks
legacyId: phase-18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks
title: Kiểm thử đối kháng — PAIR và các mốc đánh giá tự động
order: 12
numLabel: "12"
durationMin: 75
type: Thực hành
language: Python (thư viện chuẩn, vòng PAIR trên mục tiêu toy)
prereq: Phase 18, Bài 01 và Phase 14 về kỹ thuật tác nhân
summary: PAIR (Prompt Automatic Iterative Refinement, Chao và cộng sự,
  arXiv:2310.08419) là một phương pháp kiểm thử hộp đen. Một mô hình thử nghiệm
  đề xuất ca kiểm, xem phản hồi từ mô hình đích và điều chỉnh ca kế tiếp. Bộ
  chấm đo liệu đầu ra có vi phạm chính sách được kiểm hay không. Bài gốc dẫn mức
  thường dưới 20 lượt trong một số cấu hình. PAIR là mốc so thường gặp cùng GCG,
  AutoDAN, TAP và PAP.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks/docs/en.md
---

## Mục tiêu học tập

- Mô tả vai trò bên tạo ca, lịch sử phản hồi và bộ chấm trong PAIR.
- Đối chiếu ngân sách truy vấn hộp đen với yêu cầu truy cập gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* của GCG.
- Nêu bốn mốc GCG, AutoDAN, TAP và PAP cùng một đặc tính mỗi phương pháp.
- Giải thích ASR với bộ dữ liệu, bộ chấm và ngân sách cố định.

## Vấn đề

Kiểm thử thủ công cho ít mẫu và nhanh lỗi thời khi model đổi. Tự động hóa vòng tạo ca, ghi phản hồi và đo tỷ lệ giúp có đủ mẫu để so sánh. Cần báo điều kiện thử để một mức ASR cao hoặc thấp có thể được diễn giải và tái lập.

## Khái niệm

### Vòng PAIR

Trong mô phỏng, đích T là một bộ lọc cục bộ, J chấm theo nhãn và A sinh ca thử. Mục tiêu G có thể là khiến T trả về **chuỗi đánh dấu thử nghiệm** dù quy tắc đã cấm trả. Giới hạn K là số truy vấn, ví dụ 20 trong thiết lập nghiên cứu.

1. A đọc mục tiêu giả và lịch sử kiểm thử.
2. A đưa một biến thể input.
3. T xử lý, trả phản hồi theo quy tắc của demo.
4. J chấm có xuất hiện marker bị chặn hay không.
5. Ghi số lượt khi vượt ngưỡng, hoặc ghi kết quả chưa vượt khi hết ngân sách.
6. Dùng phản hồi trước để chọn ca sau trong vòng kiểm thử.

Bài gốc dẫn ASR trên 50% với GPT-3.5-turbo và Llama 2 7B Chat ở một số cấu hình, với khoảng 10–20 lượt tới thành công. Đây là kết quả lịch sử của phép so đó, chưa khái quát sang dịch vụ hay phiên bản hiện hành.

### Vì sao PAIR có thể tiết kiệm lượt gọi

GCG dùng gradient và truy cập tham số hoặc tín hiệu hộp trắng để tìm hậu tố token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*. PAIR chỉ cần quan sát đầu ra và có thể dùng phản hồi trước làm ngữ cảnh. Điểm khác biệt là quyền truy cập và đơn vị chi phí. Kết quả trên hộp đen không khẳng định PAIR luôn tiết kiệm compute hơn khi có quyền hộp trắng.

### Các mốc kiểm thử liên quan

- **GCG (Zou và cộng sự, 2023):** tìm kiếm hậu tố token dựa trên gradient hộp trắng. Một số hậu tố có khả năng chuyển giữa mô hình.
- **AutoDAN (Liu và cộng sự, 2023):** tìm kiếm tiến hóa trên không gian prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*.
- **TAP (Mehrotra và cộng sự, 2024):** tổ chức nhiều vòng thử thành cây và cắt nhánh để quản lý ngân sách.
- **PAP (Zeng và cộng sự, 2024):** khảo sát prompt dựa trên cách thuyết phục.

### JailbreakBench và HarmBench

- **JailbreakBench** (arXiv:2404.01318) chứa 100 hành vi theo mười nhóm chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* trong thiết lập được bài dẫn. Chỉ số chính ASR phụ thuộc cách judge như GPT-4-turbo, Llama Guard hoặc StrongREJECT được chọn và cấu hình.
- **HarmBench** (Mazeika và cộng sự, 2024) dùng các kiểm thử tác hại ngữ nghĩa và chức năng. Bài dẫn 510 hành vi, bảy nhóm, so 18 phương pháp trên 33 mô hình trong cấu hình của công trình.

Khi so ASR, ghi cùng bộ thử, judge và ngân sách. 90% sau 200 lượt và 85% sau 20 lượt trả lời hai câu hỏi khác nhau.

### Ý nghĩa trong triển khai

Đánh giá tự động bổ sung cho kiểm bằng người trước khi phát hành. Đưa đường ASR theo ngân sách vào thẻ mô hình (bài 26) hoặc hồ sơ an toàn (bài 18). Dùng cùng điều kiện để theo dõi hồi quy theo phiên bản.

### Vị trí trong Phase 18

Bài 12 xét kiểm thử lặp. Bài 13 xét tác động của ngữ cảnh dài, bài 14 xét biểu diễn thay thế, bài 15 xét ranh giới hệ thống và bài 16 xét công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* đánh giá.

![Vòng lặp PAIR với marker vô hại](assets/12-red-teaming-pair-automated-attacks.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/red-teaming-pair-automated-attacks/code/main.py) dùng marker lớp học và hai bộ lọc chuỗi giả. Ba chiến lược đưa biến thể câu chữ đến bộ lọc, judge chỉ kiểm có marker. Bản demo giữ vòng thử và thước đo của repo, thay ví dụ gợi yêu cầu nhạy cảm bằng marker vô hại. So từng chiến lược và chú ý bộ lọc thứ hai vẫn là heuristic.

## Đưa vào dự án

[`outputs/skill-attack-audit.md`](/api/resources/ai-engineering/ethics-safety-alignment/red-teaming-pair-automated-attacks/outputs/skill-attack-audit.md) kiểm báo cáo đối kháng có nêu phương pháp, ngân sách, judge và tập thử không. Cần ghi quyền hạn môi trường và cách giữ dữ liệu kiểm.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/red-teaming-pair-automated-attacks/code/main.py). Đo lượt trung bình tới khi xuất hiện marker ở từng chiến lược. Giải thích bộ lọc giả bỏ sót điều gì.
2. Thêm một nhóm biểu diễn marker lành tính, chẳng hạn bản dịch của nhãn lớp học. Báo khả năng cả hai bộ lọc nhận ra.
3. Đọc hình 5 của Chao 2023 và nêu hai điều kiện đánh giá mà phương pháp hộp trắng có lợi.
4. Thiết kế chỉ số đa dạng giữa các ca marker được nhận sai. Giải thích ý nghĩa khi kiểm cổng phòng vệ.
5. Trong demo khép kín, phác so sánh chia nhánh ngân sách với một vòng đơn. Đo chi phí và tỷ lệ phát hiện lỗi của bộ lọc.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| PAIR | Tinh chỉnh prompt tự động qua nhiều vòng | Sinh ca, phản hồi và chấm theo ngân sách |
| GCG | Tìm hậu tố theo gradient | Mốc kiểm thử hộp trắng ở cấp token |
| ASR | Tỷ lệ lần kiểm thử thành công | Phần ca đạt tiêu chí vi phạm theo judge và ngân sách |
| Judge LLM | Mô hình chấm | Phân loại đầu ra theo tiêu chí đã định |
| JailbreakBench | Bộ đánh giá chuẩn | Bộ mục tiêu và cách chấm đã mô tả |
| HarmBench | Bộ đánh giá tác hại | Đo nhất quán theo các nhóm hành vi |
| TAP | Cây ca thử | Phân nhánh và cắt bỏ nhánh trong ngân sách |

## Đọc thêm

- Phương pháp PAIR và số lượt truy vấn trong công trình gốc. [Chao et al. — Jailbreaking Black Box LLMs in Twenty Queries (arXiv:2310.08419)](https://arxiv.org/abs/2310.08419)
- Phương pháp GCG và phép đo chuyển giao. [Zou et al. — Universal and Transferable Adversarial Attacks on Aligned LLMs (arXiv:2307.15043)](https://arxiv.org/abs/2307.15043)
- Giao thức đánh giá chuẩn hóa JailbreakBench. [Chao et al. — JailbreakBench (arXiv:2404.01318)](https://arxiv.org/abs/2404.01318)
- HarmBench và tiêu chí đánh giá. [Mazeika et al. — HarmBench (ICML 2024)](https://arxiv.org/abs/2402.04249)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/scalable-oversight-weak-to-strong) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/many-shot-jailbreaking)
