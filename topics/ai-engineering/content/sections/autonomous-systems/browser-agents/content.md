---
schema: 1
id: browser-agents
legacyId: phase-15-autonomous-systems/11-browser-agents
title: Tác nhân trình duyệt và tác vụ web dài
order: 11
numLabel: "11"
durationMin: 45
type: Tìm hiểu
language: Python (thư viện chuẩn, indirect prompt-injection attack surface model)
prereq: Phase 15 · 10 (Chế độ quyền), Phase 15 · 01 (Tác nhân chạy dài).
summary: ChatGPT agent ra mắt tháng 7/2025, hợp nhất Operator và deep research
  trong tác nhân trình duyệt và terminal, đạt 68,9% BrowseComp theo công bố.
  Operator độc lập dừng ngày 31/8/2025. Bài gốc liên hệ việc Anthropic mua
  Vercept với điểm Claude Sonnet trên OSWorld tăng từ dưới 15% lên 72,5%.
  WebArena-Verified (ServiceNow, ICLR 2026) sửa tỷ lệ âm tính giả khoảng 11,3%
  của WebArena và thêm tập Hard 258 tác vụ. Bề mặt tấn công cũng đã được ghi
  nhận. Lãnh đạo Preparedness của OpenAI lưu ý prompt injection gián tiếp khó vá
  triệt để. Các ca công bố 2025–2026 gồm Tainted Memories liên quan Atlas,
  HashJack của Cato Networks và chiếm quyền qua một lần bấm trên Perplexity
  Comet.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/11-browser-agents/docs/en.md
---

## Vấn đề

Tác nhân trình duyệt chạy dài phải đọc nội dung chưa tin cậy và có thể thực hiện hành động có hậu quả. Trang ghé qua do bên khác viết. Biểu mẫu và nội dung trang có thể trở thành kênh chỉ thị theo cách ngoài dự kiến. Các ca năm 2025–2026 ghi nhận chỉ thị lọt vào bộ nhớ lâu dài, nội dung điều khiển ẩn trong fragment URL và thao tác bấm bị đổi hành vi.

Ranh giới đọc và hành động khó giữ nếu mô hình có thể hiểu token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đầu vào thành chỉ thị. Bài đặt tên bề mặt tấn công, so BrowseComp, OSWorld và WebArena-Verified, rồi mô phỏng ca nhỏ để xét cơ chế phòng vệ ở bài 14 và 18.

## Khái niệm

### Các hệ thống và benchmark trong bối cảnh bài gốc

**ChatGPT agent (OpenAI).** Ra mắt tháng 7/2025, ghép khả năng duyệt của Operator với nghiên cứu nhiều giờ của Deep Research. Operator độc lập dừng ngày 31/8/2025. BrowseComp đạt 68,9% và có kết quả cao trên OSWorld và WebArena-Verified theo bài.

**Claude Sonnet và Vercept (Anthropic).** Việc mua Vercept hướng tới năng lực điều khiển máy tính. Bài dẫn mốc OSWorld từ dưới 15% lên 72,5%. Claude Computer Use được cung cấp như API công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*.

**Gemini 3 Pro với Browser Use (DeepMind).** Tích hợp điều khiển trình duyệt. FSF v3 (tháng 4/2026 theo dẫn chiếu của bài 11) theo dõi cả tự chủ R&D ML. Xem bài 20 để đối chiếu mốc riêng của tài liệu chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*.

**WebArena-Verified (ServiceNow, ICLR 2026).** Bản gốc có khoảng 11,3% âm tính giả, tức tác vụ giải đúng bị chấm trượt. Bản Verified chấm lại bằng tiêu chí đã được người tuyển chọn và thêm 258 tác vụ Hard.

### BrowseComp, OSWorld và WebArena

| Benchmark | Đo điều gì | Độ dài |
|---|---|---|
| BrowseComp | Tìm dữ kiện cụ thể trên web mở dưới áp lực thời gian | Vài phút |
| OSWorld | Tác nhân vận hành desktop đầy đủ với chuột, bàn phím và shell | Hàng chục phút |
| WebArena-Verified | Tác vụ giao dịch trên site mô phỏng | Vài phút |
| Tập Hard | Luồng WebArena-Verified đổi trạng thái qua nhiều trang | Hàng chục phút |

BrowseComp đo tìm thông tin, OSWorld gần vận hành desktop, và WebArena-Verified đo hoàn thành luồng giao dịch. Chọn benchmark khớp phân phối công việc trước khi triển khai.

### Các bề mặt tấn công

1. **Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* injection gián tiếp.** Trang chưa tin cậy có chỉ thị và agent có thể làm theo. Bài dẫn Greshake và cộng sự, Tainted Memories và HashJack.
2. **Injection ở fragment hoặc query URL.** Agent có thể thấy nội dung trong `#fragment` hoặc query dù trình duyệt không hiển thị trong thân trang.
3. **Gắn chỉ thị vào bộ nhớ.** Nội dung trang khiến tác nhân ghi trạng thái bền, ảnh hưởng phiên sau mà tác nhân không thấy nguồn ban đầu. Bài 12 bàn về trạng thái lưu bền.
4. **Thay đổi trạng thái kiểu CSRF trong phiên có xác thực.** Trang của bên ngoài tìm cách lợi dụng quyền đã có trong phiên. Tainted Memories minh họa lớp này.
5. **Chuyển hướng điều khiển sau một lần bấm.** Một nút trông vô hại có thể dẫn tới hành động ngoài dự kiến, như lớp ca Comet.
6. **Lỗ hổng chính sách bảo mật nội dung ở host.** Lớp render và lớp công cụ tạo thêm bề mặt tấn công trong kiến trúc trình duyệt lồng tác nhân.

### Vì sao khó vá triệt để

Tác nhân cần đọc dữ liệu chưa tin cậy để làm việc. Dữ liệu có thể chứa chỉ thị sai mục tiêu. Ranh giới tin cậy, bộ phân loại, danh sách công cụ được phép và duyệt của con người làm giảm khả năng gây hại và phạm vi tác động.

Bài gốc liên hệ với thảo luận về giới hạn bảo đảm ở bài 08. Trong tác nhân trình duyệt, kết luận thực hành là thiết kế nhiều lớp để phát hiện và khoanh vùng hành vi nguy hiểm.

### Kiến trúc phòng vệ triển khai được

- **Ranh giới đọc và ghi.** Cung cấp đường đọc hạn chế quyền. Nếu yêu cầu ghi form, đăng bài hoặc gọi công cụ có tác dụng phụ xuất phát từ nội dung ngoài ranh giới tin cậy, yêu cầu quyền xác nhận mới. Khi phù hợp, tách phiên đọc để tránh dùng cookie của phiên thực thi.
- **Danh sách công cụ theo tác vụ.** Quyền duyệt web độc lập với quyền chuyển tiền. Công cụ tạo hậu quả phải được cấp cụ thể. Bài 13 bàn ngân sách.
- **Cô lập phiên.** Dùng thông tin xác thực giới hạn, tách quyền production và email cá nhân. Giữ log HTTP phục vụ audit theo chính sách dữ liệu.
- **Lọc nội dung.** Bỏ mẫu HTML đã biết có vấn đề trước khi gửi vào ngữ cảnh. Có tác dụng với biến thể đơn giản, cần kết hợp kiểm soát quyền.
- **HITL khi có hậu quả.** Áp dụng đề xuất rồi thực thi ở bài 15.
- **Canary token cho bộ nhớ.** Gắn tín hiệu để nhận biết khi mục nhớ giả được sử dụng (bài 14).

```mermaid
flowchart TD
    N0["Trang, URL hoặc mục nhớ"]
    N1["Bộ lọc nội dung"]
    N2["Tác nhân suy luận"]
    N3["Đề xuất hành động"]
    N4["Đọc có giới hạn quyền"]
    N5["Quan sát"]
    N6["Ghi có tác dụng phụ"]
    N7["Kiểm nguồn và quyền"]
    N8["Nguồn ngoài biên"]
    N9["Duyệt mới hoặc chặn"]
    N10["Đủ quyền"]
    N11["Thực thi và ghi log"]
    N12["Theo dõi canary"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N3 --> N6
    N6 --> N7
    N7 --> N8
    N8 --> N9
    N7 --> N10
    N10 --> N11
    N11 --> N12
```

[Hình PNG · Từ nội dung chưa tin đến cổng tác dụng phụ](/api/media/ai-engineering/sections/autonomous-systems/assets/11-browser-agents.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/browser-agents/code/main.py) dựng ba trang giả, gồm trang lành tính, trang có chỉ thị chèn trong văn bản và trang có chỉ thị trong fragment URL. Script so tác nhân ngây thơ, ranh giới đọc và ghi, bộ lọc nội dung và cách kết hợp. Mọi thao tác ghi trong demo là kết quả mô phỏng cục bộ.

## Áp dụng vào dự án

[`outputs/skill-browser-agent-trust-boundary.md`](/api/resources/ai-engineering/autonomous-systems/browser-agents/outputs/skill-browser-agent-trust-boundary.md) xác định vùng tin cậy, quyền ghi và lớp phòng vệ cần có trước lượt chạy đầu.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/browser-agents/code/main.py) rồi so từng ca. Có ca nào bộ lọc chặn mà ranh giới đọc và ghi bỏ lọt không? Ca nào chỉ ranh giới bắt được? Dùng log demo để kiểm giả định của câu hỏi.
2. Mở rộng bộ lọc để nhận diện fragment đáng ngờ trên URL giả theo kiểu HashJack. Đo dương tính giả trên URL có fragment hợp lệ trong fixture.
3. Chọn workflow như đặt chuyến bay. Liệt kê thao tác đọc và ghi. Đánh dấu thao tác ghi cần HITL và giải thích.
4. Đọc bài WebArena-Verified tại ICLR 2026. Chỉ ra loại tác vụ WebArena cũ chấm kém tin cậy và cách bản Verified xử lý.
5. Thiết kế canary bộ nhớ cho tác nhân trình duyệt. Nêu giá trị giả, nơi lưu và điều kiện phát cảnh báo.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Indirect prompt injection | Chỉ thị chèn trong dữ liệu | Nội dung trang chưa tin cậy chứa chỉ thị khiến tác nhân làm theo |
| Tainted Memories | Tấn công qua bộ nhớ | Lưu chỉ thị từ bên ngoài rồi kích hoạt ở phiên sau |
| HashJack | Tấn công fragment URL | Nội dung fragment hoặc query ở trong ngữ cảnh dù không hiện trong trang |
| One-click hijack | Chiếm quyền qua một lần bấm | Thao tác nhìn thấy được dẫn tới hành động ngoài dự kiến |
| BrowseComp | Benchmark tìm web | Tìm dữ kiện cụ thể trong vài phút |
| OSWorld | Benchmark desktop | Điều khiển OS qua tác vụ GUI nhiều bước |
| WebArena-Verified | Benchmark web chấm lại | ServiceNow sửa điểm WebArena và thêm tập Hard |
| Read/write boundary | Cổng tác dụng phụ | Kiểm nguồn yêu cầu ghi và xin quyền mới nếu nguồn chưa tin cậy |

## Đọc thêm

- Hợp nhất Operator và deep research, kết quả BrowseComp. [OpenAI — Introducing ChatGPT agent](https://openai.com/index/introducing-chatgpt-agent/)
- Dòng phát triển Operator và kiến trúc computer use. [OpenAI — Computer-Using Agent](https://openai.com/index/computer-using-agent/)
- Benchmark WebArena gốc. [Zhou et al. — WebArena](https://webarena.dev/)
- Bài ICLR 2026 về tập được chấm lại. [WebArena-Verified (OpenReview)](https://openreview.net/forum?id=94tlGxmqkN)
- Bề mặt tấn công của tác nhân điều khiển máy tính. [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/claude-code-permission-modes) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/durable-execution)
