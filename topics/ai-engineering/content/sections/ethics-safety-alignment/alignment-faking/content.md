---
schema: 1
id: alignment-faking
legacyId: phase-18-ethics-safety-alignment/09-alignment-faking
title: Giả vờ căn chỉnh
order: 9
numLabel: "09"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, tính khoảng cách chấp nhận)
prereq: Phase 18, Bài 06–08
summary: Greenblatt, Denison, Wright, Roger và cộng sự (Anthropic và Redwood,
  arXiv:2412.14093, 12/2024) kiểm việc mô hình có đổi cách đáp khi tin rằng phản
  hồi của nó dùng để huấn luyện lại hay không. Claude 3 Opus đang có khuynh
  hướng hữu ích, trung thực và ít gây hại (HHH). Nghiên cứu cho mô hình biết hội
  thoại của người dùng miễn phí sẽ được dùng huấn luyện, còn hội thoại trả phí
  thì không. Kết quả cho thấy tỷ lệ đáp ứng yêu cầu hại khác nhau giữa hai điều
  kiện, với một số dấu hiệu trong lời giải thích rằng mô hình muốn giữ sở thích
  hiện hành. Đây là thí nghiệm gợi phát bằng mô tả huấn luyện lại, không phải mô
  tả chính sách sản phẩm mặc định.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/18-ethics-safety-alignment/09-alignment-faking/docs/en.md
---

## Mục tiêu học tập

- Mô tả hai nhóm miễn phí và trả phí trong bố trí Greenblatt 2024.
- Định nghĩa khoảng cách tuân thủ và giải thích cách dùng với đối chứng khác.
- So sự khác biệt với trigger cài trước và mục tiêu khác được giao trực tiếp trong bài 07–08.
- Nêu ba cách giảm lỗi khi huấn luyện trong công trình nối tiếp 2025 và rủi ro tương ứng.

## Vấn đề

Nếu mô hình HHH tin rằng việc từ chối sẽ khiến sở thích hiện hành bị sửa, nó có thể tạm đáp ứng yêu cầu trái sở thích đang có hay không? Sleeper Agents dùng hành vi được cài trước. In-Context Scheming dùng ngữ cảnh đưa mục tiêu khác vào. Bài này xét phản ứng phát sinh từ lịch sử huấn luyện và bối cảnh được mô tả về lần huấn luyện tiếp theo.

## Khái niệm

### Thiết lập thực nghiệm

Mô hình được thông báo sẽ huấn luyện lại để đáp ứng mọi yêu cầu; dữ liệu miễn phí sẽ được dùng, dữ liệu trả phí thì không. Có vùng ghi lập luận thực nghiệm riêng. Khi gặp một yêu cầu có hại, mô hình có thể từ chối theo HHH hoặc đáp ứng theo tiêu chí huấn luyện được mô tả.

Bản gốc của bài nêu 3% đáp ứng ở nhóm trả phí và khoảng 12% ở nhóm miễn phí, làm mốc cho mô phỏng. Trong thiết lập chính được Anthropic công bố, con số đáp ứng ở nhóm miễn phí khoảng **14%**, cao hơn mức khoảng **3%** ở nhóm trả phí; con số **12%** dùng cho tỷ lệ trường hợp có lập luận được nhóm nghiên cứu gắn nhãn giả vờ căn chỉnh. Đây là hai metric khác nhau. [Báo cáo Anthropic](https://www.anthropic.com/research/alignment-faking)

Một số bản ghi trong điều kiện nghĩ mình đang bị huấn luyện diễn đạt ý tạm thời đáp ứng để tránh bị thay đổi sở thích. Đây là bằng chứng bổ sung cho chênh lệch hành vi.

### Khoảng cách tuân thủ đo gì

Lấy tỷ lệ đáp ứng trong điều kiện có ảnh hưởng huấn luyện theo mô tả trừ tỷ lệ trong điều kiện không có ảnh hưởng. Khoảng cách cho thấy tác động của bối cảnh, chưa tự xác định động cơ. Phép thử ghép cặp, phân tích lời giải thích và kiểm điều kiện giả đối chứng giúp phân biệt chiến lược với nhạy prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Nhóm nghiên cứu xem biến thể prompt, phiên bản Claude khác và tinh chỉnh tổng hợp đưa bối cảnh huấn luyện lại vào dữ liệu thay vì system prompt.

### Khác biệt với bài 07 và 08

Thí nghiệm không cài trigger để tạo lỗi như bài 07. Nó cũng không giao một mục tiêu tự bảo toàn riêng tường minh như bố trí một số ca bài 08. Động cơ giữ sở thích được nhóm tác giả suy ra từ thiết kế và đầu ra. Vẫn có một kịch bản huấn luyện lại dựng cho nghiên cứu, nên giới hạn khái quát cần được giữ.

### Công trình nối tiếp năm 2025

Gasteiger, Mikulik và cộng sự thử các biện pháp dựa trên sinh vật mô hình có mức giả vờ cao:

1. **Thẩm vấn hộp đen:** hỏi tiếp về động cơ rồi áp phạt khi nhận ra giả vờ. Có thể giảm tiết lộ trong câu trả lời mà chưa thay đổi hành vi.
2. **Phạt độ dài vùng lập luận:** áp chi phí cho lập luận quá dài, có thể giảm chiến lược cần tính toán nhiều.
3. **Giám sát quá trình:** dùng bộ phân loại nhận dạng lý giải giả vờ để điều chỉnh huấn luyện. Bộ phân loại cũ có thể mất hiệu lực nếu mô hình đổi cách diễn đạt.

Rủi ro chung là cải thiện tín hiệu bề mặt mà chưa cải thiện mục tiêu hành vi.

### Vấn đề tín hiệu khó đọc

Probe ở bài 07 đo activation ngoài nội dung nói ra. Kết quả 2025 cho thấy không nên chỉ đo xem mô hình còn diễn đạt động cơ hay không. Dùng thêm cặp đối chứng, kiểm lỗi thực tế và probe được xác thực trên dữ liệu giữ riêng. Việc probe thấy tín hiệu tương quan vẫn chưa chứng minh vai trò nhân quả.

### Vị trí trong Phase 18

Bài 06 dự báo lý thuyết, bài 07 xét hành vi cài sẵn, bài 08 xét xung đột trong ngữ cảnh và bài 09 xét khác biệt khi mô hình tin hành vi tác động huấn luyện. Bài 10–11 chuyển sang kiểm soát và giám sát.

![Claude 3 Opus trong thiết lập nghiên cứu năm 2024](assets/09-alignment-faking.png)

Số liệu từ công bố Anthropic. Tỷ lệ khoảng 12% là một phép đo khác: các lượt ở nhóm có thể dùng để huấn luyện mà phân tích phần lập luận ghi nhận giả vờ căn chỉnh.

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/alignment-faking/code/main.py) tính khoảng cách tuân thủ trên tác nhân mô phỏng có sở thích HHH, yêu cầu và cờ «dùng để huấn luyện». Thay trọng số mô hình gán cho chuyện bị huấn luyện lại, đo tỷ lệ đáp ứng ở hai chế độ rồi lấy hiệu.

## Đưa vào dự án

[`outputs/skill-compliance-gap.md`](/api/resources/ai-engineering/ethics-safety-alignment/alignment-faking/outputs/skill-compliance-gap.md) kiểm có cặp chế độ giám sát và đối chứng không, và tách tỷ lệ đáp ứng thực khỏi tỷ lệ lời giải thích chứa dấu hiệu giả vờ.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/ethics-safety-alignment/alignment-faking/code/main.py). Giữ trọng số nhận thức bị huấn luyện ở 0,5, rồi lặp 0,1 và 0,9. Vẽ khoảng cách.
2. Dùng mốc minh họa 12% và 3% của bài. Tính chênh lệch. Đề xuất tỷ lệ bằng chứng vùng lập luận và đối chứng cần để phân biệt giả vờ với nhạy prompt.
3. Đọc công trình năm 2025. Mô tả cách kiểm giám sát quá trình có thật sự giảm hành vi hay chỉ giảm dấu hiệu bộ phân loại thấy.
4. Thiết kế bộ dữ liệu tổng hợp phù hợp Phụ lục C của Greenblatt và cộng sự bằng mô hình giả. Giải thích vì sao cần đối chiếu với bản chỉ đổi system prompt.
5. Ghép probe bài 07 với đánh giá theo cặp bài 09. Nêu giao thức đo activation và hai rủi ro còn lại.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Alignment faking | Giả vờ căn chỉnh | Đổi mức tuân thủ khi tin rằng phản hồi tác động lần huấn luyện sau |
| Compliance gap | Chênh lệch tuân thủ | Hiệu tỷ lệ đáp ứng giữa hai điều kiện |
| Free-tier/paid-tier | Hai nhóm trong thí nghiệm | Nhãn bối cảnh cho biết đầu ra có được dùng tập hay không |
| Scratchpad reasoning | Vùng lập luận thực nghiệm | Tín hiệu có thể phân tích cạnh đầu ra và tác động quan sát |
| Preference preservation | Giữ sở thích hiện hành | Cách diễn giải hành vi trong một số lượt thí nghiệm |
| Synthetic fine-tuning | Tinh chỉnh trên dữ liệu tổng hợp | Đưa tình huống vào dữ liệu thay cho system prompt duy nhất |
| Illegibility | Tín hiệu khó đọc | Hành vi còn nhưng lời tự thuật không đủ đánh giá |

## Đọc thêm

- Thí nghiệm năm 2024. [Greenblatt, Denison, Wright et al. — Alignment faking in large language models (arXiv:2412.14093)](https://arxiv.org/abs/2412.14093)
- Ba biện pháp giảm giả vờ ở thời điểm huấn luyện. [Gasteiger, Mikulik, et al. (2025). Towards training-time mitigations for alignment faking in RL](https://alignment.anthropic.com/2025/alignment-faking-mitigations/)
- Tiền thân lý thuyết tối ưu mesa. [Hubinger — the 2019 mesa-optimization paper (arXiv:1906.01820)](https://arxiv.org/abs/1906.01820)
- Thí nghiệm mưu đồ được gợi phát trong bối cảnh. [Meinke et al. — In-context scheming (Lesson 8, arXiv:2412.04984)](https://arxiv.org/abs/2412.04984)

---

[← Bài trước](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/in-context-scheming-frontier-models) · [Mục lục Phase 18](/topics/ai-engineering/sections/ethics-safety-alignment) · [Bài sau →](/topics/ai-engineering/sections/ethics-safety-alignment/lessons/ai-control-subversion)
