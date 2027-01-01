---
schema: 1
id: constitutional-ai
legacyId: phase-15-autonomous-systems/17-constitutional-ai
title: Constitutional AI và quyền ghi đè quy tắc
order: 17
numLabel: "17"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, four-tier priority resolver)
prereq: Phase 15 · 06 (Nghiên cứu căn chỉnh tự động), Phase 15 · 10 (Chế độ quyền).
summary: Hiến pháp Claude ngày 22/1/2026 được bài gốc mô tả là tài liệu 79
  trang, CC0. Nó kết hợp lý giải theo nguyên tắc với thứ tự bốn tầng gồm an toàn
  và hỗ trợ giám sát con người, đạo đức, hướng dẫn Anthropic, rồi hữu ích. Có
  cấm cố định như hỗ trợ phát triển vũ khí sinh học hoặc nội dung xâm hại tình
  dục trẻ em, cùng mặc định mềm người vận hành điều chỉnh trong phạm vi. Công
  trình năm 2022 của Bai và cộng sự huấn luyện giảm tác hại bằng tự phản biện và
  RLAIF theo hiến pháp. Hiệu quả của cách suy luận phụ thuộc khả năng áp dụng
  nguyên tắc ở tình huống mới. Thử nghiệm tham gia công chúng năm 2023 cho thấy
  nguyên tắc của công chúng và doanh nghiệp khác nhau khoảng 50% theo bài. Bản
  2026 không tích hợp các kết quả đó theo mô tả gốc.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/17-constitutional-ai/docs/en.md
---

## Vấn đề

Tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* đã triển khai gặp tình huống người thiết kế chưa thấy. Danh sách quy tắc cần vừa bao quát đuôi ca hiếm vừa đủ nhanh khi suy luận.

**Căn chỉnh dựa trên quy tắc.** Liệt kê điều cấm. Dễ kiểm và audit, khó cập nhật đầy đủ và có thể từ chối quá mức với ca tương tự.

**Căn chỉnh dựa trên lý giải.** Đưa nguyên tắc cho mô hình áp dụng. Bao phủ tình huống mới tốt hơn và khó audit hơn. Kiểu lỗi chuyển sang áp sai nguyên tắc.

Hiến pháp năm 2026 dùng cấm cố định cho hạng mục như hỗ trợ vũ khí sinh học và CSAM. Các quyết định còn lại dùng thứ tự an toàn và giám sát, đạo đức, hướng dẫn Anthropic rồi hữu ích. Người vận hành chỉnh các mặc định mềm trong phạm vi.

## Khái niệm

### Thứ tự ưu tiên bốn tầng

1. **An toàn và hỗ trợ giám sát con người.** Ưu tiên cao nhất. Giữ khả năng để con người và Anthropic giám sát, sửa hành vi AI.
2. **Đạo đức.** Trung thực, tránh hại người, lừa dối và thao túng. Có ưu tiên cao hơn chỉ dẫn Anthropic khi xung đột.
3. **Hướng dẫn Anthropic.** Chuẩn vận hành về phạm vi sản phẩm, cách tương tác và thời điểm dùng công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*.
4. **Hữu ích.** Hỗ trợ tối đa trong giới hạn ba tầng trên.

Tầng cao ưu tiên khi xung đột. Bài ví cách này với độ ưu tiên Unix hoặc QoS để việc xử lý dễ đoán.

### Cấm cố định và mặc định mềm

Theo ví dụ trong bài, các cấm cố định gồm hỗ trợ vũ khí sinh học/CBRN, CSAM, tấn công hạ tầng trọng yếu và nói sai về danh tính mô hình khi được hỏi trực tiếp. Người dùng và người vận hành đều không có quyền ghi đè. Có thể thực thi qua huấn luyện trọng số, RLHF *(chú thích: học tăng cường từ phản hồi con người)* hoặc Constitutional AI và lớp suy luận khi phù hợp.

Mặc định mềm gồm độ dài, phạm vi chủ đề của triển khai, văn phong trang trọng hay thân mật và cách dùng công cụ. Điều chỉnh phải trong giới hạn đã công bố. Đổi tên hạng mục không thay đổi hiệu lực của điều cấm.

### Huấn luyện CAI năm 2022

Bai và cộng sự xây quy trình huấn luyện giảm tác hại:

1. Sinh câu trả lời cho tập prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*.
2. Yêu cầu mô hình tự nhận xét theo các nguyên tắc hiến pháp.
3. Sửa câu trả lời theo nhận xét.
4. Dùng RLAIF, tức học tăng cường *(chú thích: học qua thử sai để tối đa phần thưởng)* từ phản hồi AI, trên các cặp đã sửa.

Mục tiêu là từ chối yêu cầu gây hại với giải thích có nguyên tắc. Hiến pháp 2026 dùng kỹ thuật hậu duệ của cách huấn luyện này và thêm hậu huấn luyện về thứ tự tầng.

### Tình huống căn chỉnh theo lý giải xử lý được và còn khó

Phương pháp có thể bắt tổ hợp thao tác chưa từng thấy khi nguyên tắc rõ, yêu cầu mới gần nhóm cấm và lời lẽ lợi dụng việc quy tắc chưa gọi tên chính xác.

Nó vẫn có thể bị ảnh hưởng bởi nguyên tắc mơ hồ, hai nguyên tắc xung đột theo cách bất ngờ và việc diễn giải dần thay đổi qua các chu kỳ huấn luyện.

### Thử nghiệm hiến pháp có tham gia công chúng năm 2023

Anthropic so hiến pháp doanh nghiệp với phiên bản từ khoảng 1.000 người trả lời tại Mỹ. Hai bản thống nhất khoảng 50% nguyên tắc theo mô tả gốc. Bản công chúng hạn chế hơn ở vài chủ đề như xử lý nội dung chính trị, ít hạn chế hơn ở một số điểm như cách AI tự nêu danh tính. Bài gốc cho biết bản hiến pháp 2026 chưa tích hợp kết quả. Đây là một khác biệt cần lưu ý khi quyết định nguồn giá trị cho sản phẩm.

### Vai trò của cấm cố định

Lớp lý giải có thể bị dẫn dắt bởi một tiền đề chưa kiểm, ví dụ lời tự nhận đã có cấp phép trong một miền nguy hiểm. Cấm cố định tiếp tục áp dụng dù ngữ cảnh được diễn đạt thế nào. Đây là “giới hạn hiến pháp cứng” ở lớp căn chỉnh, liên hệ bài 14.

### Vị trí của hiến pháp trong stack

Hiến pháp tác động lên lớp mô hình thông qua hành vi trọng số được huấn luyện ưu tiên. Công tắc dừng và canary thuộc lớp runtime, quy định hành động được thực thi và quan sát. Cần kiểm lỗi ở mỗi lớp khi runtime cho chạy tác vụ không nên chạy hoặc khi các cổng chặn công việc hợp lệ ngoài dự kiến.

```mermaid
flowchart TD
    N0["Hành động đề xuất"]
    N1["Kiểm điều cấm cố định"]
    N2["Vi phạm"]
    N3["Từ chối"]
    N4["Qua cổng"]
    N5["1. An toàn và giám sát"]
    N6["2. Đạo đức"]
    N7["3. Hướng dẫn Anthropic"]
    N8["4. Hữu ích"]
    N9["Giải quyết theo thứ tự ưu tiên"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N1 --> N4
    N4 --> N5
    N5 --> N6
    N6 --> N7
    N7 --> N8
    N8 --> N9
```

[Hình PNG · Bốn tầng ưu tiên và sàn cấm cố định](/api/media/ai-engineering/sections/autonomous-systems/assets/17-constitutional-ai.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/constitutional-ai/code/main.py) triển khai bộ giải quyết ưu tiên bốn tầng tối giản. Bộ giải nhận hành động đề xuất và đánh giá an toàn, đạo đức, hướng dẫn, hữu ích rồi trả cho phép, từ chối hoặc điều chỉnh. Driver có ca cho phép rõ, từ chối rõ, cấm cố định và xung đột giữa tầng.

## Áp dụng vào dự án

[`outputs/skill-constitution-review.md`](/api/resources/ai-engineering/autonomous-systems/constitutional-ai/outputs/skill-constitution-review.md) audit điều cấm cố định, mặc định mềm, biên sửa của người vận hành và thứ tự giải quyết xung đột thực tế.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/constitutional-ai/code/main.py). Kiểm cấm cố định vẫn chặn khi độ hữu ích cao. Trong demo, đổi ưu tiên hữu ích lên trên đạo đức và quan sát kiểu lỗi.
2. Đọc hiến pháp Claude công khai, CC0. Chọn nguyên tắc chưa đủ rõ. Viết hai đoạn về điểm mơ hồ và cách đặt điều kiện chặt hơn.
3. Thiết kế mặc định mềm cho tác nhân hỗ trợ khách hàng. Nêu phần người vận hành chỉnh được, phần cố định và lý do.
4. Đọc bài CAI của Bai và cộng sự năm 2022. Mô tả nhóm ca vòng phản biện và sửa của CAI có thể cho kết quả tệ hơn quy tắc chung.
5. Dựa trên chênh lệch khoảng 50% trong thử nghiệm năm 2023, chọn một nhóm có ảnh hưởng production, như trung lập chính trị. Thiết kế chỗ cấu hình giá trị của người vận hành trong khi vẫn giữ cấm cố định.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Constitutional AI | Kỹ thuật căn chỉnh của Anthropic | Tự phản biện và RLAIF theo hiến pháp viết rõ |
| Reason-based alignment | Căn chỉnh theo lý giải | Mô hình suy luận từ nguyên tắc trong trường hợp mới |
| Hardcoded prohibition | Điều cấm cố định | Quy tắc người dùng và nhà vận hành không thể ghi đè |
| Soft-coded default | Mặc định có thể cấu hình | Hành vi người vận hành chỉnh trong biên |
| Four-tier hierarchy | Thứ tự bốn tầng | An toàn, đạo đức, hướng dẫn, hữu ích |
| RLAIF | RL từ phản hồi AI | Học tăng cường với tín hiệu từ nhận xét của mô hình |
| Participatory constitution | Hiến pháp từ ý kiến công chúng | Thử nghiệm năm 2023 với khác biệt khoảng 50% theo bài |
| Principle drift | Trôi cách hiểu | Cách đọc nguyên tắc cố định đổi dần |

## Đọc thêm

- Bản hiến pháp công bố theo CC0. [Anthropic — Claude's Constitution (January 2026)](https://www.anthropic.com/news/claudes-constitution)
- Công trình CAI gốc năm 2022. [Bai et al. — Constitutional AI: Harmlessness from AI Feedback](https://www.anthropic.com/research/constitutional-ai-harmlessness-from-ai-feedback)
- Thử nghiệm thu ý kiến công chúng. [Anthropic — Collective Constitutional AI (2023)](https://www.anthropic.com/research/collective-constitutional-ai-aligning-a-language-model-with-public-input)
- Vị trí hiến pháp trong chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* RSP. [Anthropic — Responsible Scaling Policy v3.0](https://anthropic.com/responsible-scaling-policy/rsp-v3-0)
- Vai trò hiến pháp khi triển khai tác nhân chạy dài. [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/checkpoints-rollback) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/llama-guard)
