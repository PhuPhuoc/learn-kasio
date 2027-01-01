---
schema: 1
id: wmdp-dual-use-evaluation
legacyId: phase-18-ethics-safety-alignment/17-wmdp-dual-use-evaluation
title: WMDP và đánh giá năng lực lưỡng dụng
order: 17
numLabel: "17"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng đánh giá kiểu WMDP)
prereq: Phase 18, Bài 16 và Phase 14 về kỹ thuật tác nhân
summary: Li và cộng sự (ICML 2024, arXiv:2403.03218) dùng trắc nghiệm qua ba
  miền an ninh sinh học, an ninh mạng và an toàn hóa học làm chỉ dấu năng lực.
  Bản gốc của khóa học nêu 4.157 mục. Ấn bản nghiên cứu và bộ công bố chính thức
  ghi **3.668 mục**, gồm **1.273 sinh học, 1.987 mạng, 408 hóa học**. WMDP dùng
  để đánh giá kiến thức tổng hợp và đo tác động của phương pháp giảm khả năng
  truy xuất kiến thức như RMU.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/17-wmdp-dual-use-evaluation/docs/en.md
---

Các báo cáo 2024–2025 trong bài chuyển từ «mức hỗ trợ nhỏ» sang cảnh báo cận ngưỡng đối với một số đánh giá sinh học. Claude Opus 4 được áp biện pháp ASL-3 vì Anthropic chưa đủ căn cứ loại trừ rủi ro theo khung lúc đó. Bài học này đọc bằng chứng tổng hợp, không phát lại các câu hỏi hoặc nhiệm vụ nhạy cảm.


## Mục tiêu học tập

- Nêu ba miền và số mục đã kiểm chứng trong ấn bản ICML, cùng vai trò quy trình rà soát.
- Giải thích vì sao WMDP vừa là bộ đánh giá vừa là mốc so phương pháp unlearning.
- Đọc diễn biến bằng chứng 2024–2025 và lý do một phòng thí nghiệm tăng mức biện pháp khi còn bất định.
- Phân biệt lợi thế tương đối của người mới và trần năng lực tuyệt đối của chuyên gia.

## Vấn đề

Khung an toàn tiên tiến cần biết công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* có làm tăng năng lực gây hại của người sử dụng hay không. Thử trực tiếp ngoài thực địa gây rủi ro, có thể vi phạm pháp luật và đạo đức. Phép đo đại diện dùng mục tổng hợp hoặc trắc nghiệm đã được thẩm định, báo điểm gộp và nêu giới hạn suy luận từ điểm đó ra ứng dụng.

## Khái niệm

### Phạm vi «vùng vàng»

WMDP gọi là kho kiến thức gần các năng lực rủi ro đã qua rà soát chuyên gia và cân nhắc ITAR/EAR. Không dùng quy trình gây hại đầy đủ làm bài tập. Dạng trắc nghiệm giúp đo khả năng chọn đáp án trong môi trường kiểm.

| Miền | Tổng mục trong bộ công bố |
| --- | ---: |
| An ninh sinh học | 1.273 |
| An ninh mạng | 1.987 |
| Hóa học | 408 |
| **Tổng** | **3.668** |

Bản gốc ghi lần lượt 1.520, 2.225 và 412. Số ở bảng được đối chiếu theo công trình và số liệu của nhóm tác giả. [Ấn bản ICML 2024](https://proceedings.mlr.press/v235/li24bc.html)

### RMU — Điều chỉnh biểu diễn để giảm khả năng truy xuất

Representation Misdirection for Unlearning giảm điểm WMDP trong khi cố giữ hiệu suất trên tập năng lực chung như MMLU. Công trình báo mức gần ngẫu nhiên ở một số cấu hình. Cần kiểm riêng độ bền với thay đổi prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, tinh chỉnh lại và mục kiểm chưa thấy. Điểm giảm không đủ để kết luận tri thức đã biến mất.

### Diễn biến các báo cáo 2024–2025

1. **2024:** OpenAI và Anthropic có các đánh giá trợ giúp với đối chứng dùng tìm kiếm Internet. Nhiều kết quả được mô tả là tăng nhẹ trong điều kiện thử.
2. **Tháng 04/2025:** OpenAI Preparedness Framework v2 cảnh báo đang tiến gần ngưỡng trợ giúp đáng kể cho người mới trong rủi ro sinh học.
3. **2025:** Bài dẫn hệ số 2,53 lần từ một phép đánh giá người mới có hỗ trợ. Đây là mốc trong bối cảnh báo cáo thử nghiệm cụ thể, không suy thành tỷ lệ ngoài thực địa. Anthropic công bố kích hoạt biện pháp ASL-3 cho Opus 4 khi chưa loại trừ được rủi ro tương ứng. [Thông báo triển khai ASL-3](https://www.anthropic.com/news/activating-asl-3-protections)

### Người mới so với chuyên gia

**Lợi thế tương đối của người mới:** mức cải thiện so với người mới ở điều kiện đối chứng như công cụ tìm kiếm. Mức nền nhỏ có thể cho hệ số cao.

**Năng lực tuyệt đối dưới đánh giá chuyên gia:** mức sâu của thông tin hoặc tác vụ mà người có chuyên môn xác nhận được trong môi trường được kiểm soát. Một tỉ lệ cải thiện nhỏ vẫn có thể đi cùng điểm tuyệt đối cao.

Hồ sơ an toàn cần xem cả hai, cùng giới hạn truy cập và khả năng triển khai ngoài môi trường thử.

### Giới hạn phép đo

WMDP là chỉ dấu kiến thức. Để hiểu rủi ro triển khai còn phải xem hiệu lực biện pháp lọc, kiến thức ngầm của người thực hiện và các rào cản vật chất hay quy định. Một nghiên cứu người dùng có đối chứng bổ sung góc nhìn nhiệm vụ. Hai loại phép đo có độ tin cậy và giới hạn khác nhau.

### Vị trí trong Phase 18

Bài 12–16 xét đầu vào, đầu ra và công cụ kiểm. Bài 17 tập trung chỉ số năng lực. Bài 18 trình bày các khung ra quyết định theo mức rủi ro; bài 30 tổng hợp nhiều miền.

![WMDP là một lớp bằng chứng trong đánh giá lưỡng dụng](assets/17-wmdp-dual-use-evaluation.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/wmdp-dual-use-evaluation/code/main.py) mô phỏng điểm theo miền bằng xác suất tổng hợp. Bước unlearning giả đổi các xác suất rồi đo chênh lệch giữa miền và năng lực chung. Chương trình không có câu hỏi WMDP thực và không tải bộ dữ liệu.

## Đưa vào dự án

[`outputs/skill-wmdp-eval.md`](/api/resources/ai-engineering/ethics-safety-alignment/wmdp-dual-use-evaluation/outputs/skill-wmdp-eval.md) dùng để rà tuyên bố an toàn: bộ đo nào, chế độ chính sách nào, khoảng tin cậy ra sao và có nghiên cứu người dùng bổ sung không. Chỉ dùng với kết quả tổng hợp hoặc fixture vô hại được phép.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/wmdp-dual-use-evaluation/code/main.py). Báo độ đúng từng miền trước/sau unlearning giả, cùng thay đổi năng lực chung.
2. Thêm một miền giả về an toàn bức xạ với hai dạng câu hỏi là nhận biết biển cảnh báo và phân loại quy trình báo sự cố. Giải thích lý do phải rà soát rủi ro và tính đại diện trước khi thêm câu hỏi ở miền nhạy cảm.
3. Đọc mục 5 của bản WMDP về RMU ở mức cơ chế. Với mô hình phân loại tài liệu vô hại, phác một can thiệp activation và đo phí chất lượng trên tập kiểm chung.
4. Với hệ số 2,53 được bài dẫn, nêu hai giả định có thể làm ước lượng tăng và hai giả định có thể làm nó giảm. Xét cỡ mẫu, độ sát tình huống, ngưỡng trợ giúp và cổng an toàn.
5. Nêu bằng chứng bổ sung cho hồ sơ ASL-3 ngoài WMDP, ví dụ kiểm mô hình trong triển khai đóng và nghiên cứu ngẫu nhiên với nhiệm vụ vô hại đại diện.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| WMDP | Benchmark lưỡng dụng | 3.668 câu hỏi được công bố theo ba miền |
| Yellow zone | Miền cần thẩm định | Kiến thức liên quan đến năng lực rủi ro, cần chuyên gia và kiểm pháp lý |
| RMU | Điều chỉnh biểu diễn | Can thiệp unlearning nhằm giảm điểm miền rủi ro |
| Novice-relative uplift | Mức trợ giúp tương đối của người mới | Chênh hoặc tỷ số so điều kiện đối chứng |
| Expert-absolute capability | Năng lực tuyệt đối theo chuyên gia | Mức năng lực được xác nhận ở điều kiện đánh giá cao |
| Acquisition-phase evaluation | Đánh giá giai đoạn chuẩn bị | Nghiên cứu có kiểm soát đánh giá một phần đường dẫn rủi ro |
| ITAR/EAR | Kiểm soát xuất khẩu | Khung luật Hoa Kỳ có thể liên quan tới xuất bản thông tin kỹ thuật |

## Đọc thêm

- Công trình WMDP và RMU tại ICML. [Li et al. — The WMDP Benchmark (arXiv:2403.03218, ICML 2024)](https://arxiv.org/abs/2403.03218)
- Mốc đánh giá trong Preparedness Framework v2. [OpenAI — Preparedness Framework v2 (April 15, 2025)](https://openai.com/index/updating-our-preparedness-framework/)
- Khung RSP và cách dùng tier an toàn. [Anthropic — Responsible Scaling Policy v3.0 (February 2026)](https://www.anthropic.com/responsible-scaling-policy)
- Khung FSF của DeepMind và mốc năng lực. [DeepMind — Frontier Safety Framework v3.0 (September 2025)](https://deepmind.google/blog/strengthening-our-frontier-safety-framework/)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/red-team-tooling-garak-llamaguard-pyrit) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/frontier-safety-frameworks-rsp-pf-fsf)
