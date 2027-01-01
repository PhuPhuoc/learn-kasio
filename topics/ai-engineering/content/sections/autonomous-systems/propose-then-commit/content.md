---
schema: 1
id: propose-then-commit
legacyId: phase-15-autonomous-systems/15-propose-then-commit
title: Con người trong vòng lặp — Đề xuất rồi thực thi
order: 15
numLabel: "15"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, propose-then-commit state machine with idempotency)
prereq: Phase 15 · 12 (Thực thi bền vững), Phase 15 · 14 (Cơ chế cảnh báo và dừng).
summary: Mẫu HITL được bài tổng hợp cho năm 2026 lưu đề xuất trong kho bền cùng
  khóa lũy đẳng. Người review xem ý định, nguồn dữ liệu, quyền sẽ dùng, phạm vi
  tác động và kế hoạch hoàn tác. Hệ thống thực thi sau xác nhận rõ ràng và kiểm
  xem tác dụng phụ thực sự xảy ra. LangGraph dùng `interrupt()` với checkpoint
  PostgreSQL, Microsoft Agent Framework dùng `RequestInfoEvent`, Cloudflare dùng
  `waitForApproval()`. Cả ba có cùng hình dạng. Kiểu lỗi điển hình là duyệt qua
  loa. Checklist hỏi đáp giúp reviewer xác nhận các điểm cụ thể trước khi duyệt.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/15-propose-then-commit/docs/en.md
---

## Vấn đề

Khi agent xin duyệt hành động, cấu trúc review nên giúp người dùng kiểm nhanh bằng chứng liên quan. Quyết định tức thì dễ chỉ là phản xạ. Review có cấu trúc tốn công hơn nhưng để lại căn cứ.

Mẫu HITL năm 2023 thường hỏi đồng bộ, chẳng hạn xin gửi email đến X với nội dung Y. Người dùng có thể bấm duyệt liên tục. Khi có lỗi, log có nhiều lần duyệt mà người dùng khó nhớ lý do.

Mẫu đề xuất rồi thực thi chuyển việc chờ sang kho lưu bền, kèm metadata và yêu cầu đồng ý rõ. LangGraph, Microsoft Agent Framework và Cloudflare cung cấp primitive tương ứng.

## Khái niệm

### Máy trạng thái đề xuất rồi thực thi

1. **Đề xuất.** Agent tạo hành động rồi ghi vào kho bền như PostgreSQL, Redis có lưu bền hoặc Durable Object. Bản ghi gồm:
   - Ý định, vì sao tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* muốn làm.
   - Dòng nguồn dữ liệu, nguồn nào dẫn đến đề xuất.
   - Quyền liên quan, gồm scope, tệp và endpoint.
   - Phạm vi tác động trong trường hợp xấu.
   - Kế hoạch hoàn tác sau khi đã thực thi.
   - Khóa lũy đẳng riêng cho đề xuất, gửi lại trả cùng bản ghi.
2. **Trình review.** Người có thẩm quyền xem đề xuất và metadata.
3. **Thực thi.** Hành động chạy sau khi có xác nhận rõ ràng.
4. **Xác minh.** Đọc lại hệ thống đích để xác nhận tác dụng phụ. Nếu chưa kiểm được, ghi trạng thái lỗi hoặc chưa rõ và kích hoạt cảnh báo.

### Khóa lũy đẳng

Giả sử người dùng duyệt chuyển 100 USD từ A sang B. Mạng lỗi, workflow thử lại. Thiếu khóa lũy đẳng, người dùng duyệt một lần mà giao dịch có thể chạy hai lần. Khóa liên kết duyệt với một tác dụng duy nhất, lần lặp lấy kết quả cũ hoặc không phát sinh giao dịch mới.

Stripe và AWS dùng mẫu khóa lũy đẳng tương tự trong API. Microsoft Agent Framework áp dụng nguyên tắc này cho phê duyệt tác nhân theo tài liệu bài dẫn.

### Vì sao phê duyệt tồn tại qua tiến trình

Trạng thái chờ nằm ngoài quyền sở hữu của tác nhân. Workflow tạm dừng theo bài 12 và tiếp tục đúng điểm khi duyệt tới. Checkpoint PostgreSQL trong LangGraph có thể giữ phiên để một lần duyệt sau hai ngày vẫn gắn đúng đề xuất.

### Duyệt qua loa và checklist hỏi đáp

Nút “Duyệt” và “Từ chối” đơn thuần dễ làm thao tác quá nhanh. Checklist yêu cầu trả lời từng câu cụ thể trước khi kích hoạt nút duyệt.

- Bạn hiểu hành động chạm tài nguyên nào chưa?
- Bạn đã xác nhận phạm vi tác động có thể chấp nhận chưa?
- Nếu lỗi, có kế hoạch hoàn tác chưa?

Nếu chưa thể trả lời, reviewer yêu cầu thêm thông tin hoặc từ chối. Bài dẫn nghiên cứu an toàn agent của Anthropic cho mẫu giảm tình trạng duyệt qua loa.

### Hành động có hậu quả

- **Cần HITL.** Ghi bất khả nghịch, giao dịch tài chính, gửi thông tin ra ngoài, đổi cơ sở dữ liệu production và phá hủy dữ liệu tệp.
- **Tùy ngữ cảnh.** Sửa tệp cục bộ, đổi staging hoặc thao tác ghi có rollback rõ.
- **Thông thường chỉ cần quyền đọc sẵn có.** Đọc tệp, liệt kê tài nguyên và gọi API chỉ đọc. Kiểm riêng phạm vi truy cập với dữ liệu nhạy cảm.

### Xác minh sau thực thi

Workflow có thể báo đã gọi commit mà backend chưa ghi vì mạng phân vùng hoặc điều kiện tranh chấp. Đọc lại tài nguyên để kiểm trạng thái thực tế. Bài liên hệ với giao dịch dùng `RETURNING` và `GetObject` sau `PutObject` của AWS.

### Điều 14 của EU AI Act

Điều 14 yêu cầu hệ thống AI rủi ro cao thuộc phạm vi quy định có giám sát hiệu quả của con người, phù hợp rủi ro và bối cảnh sử dụng. Văn bản cũng yêu cầu lưu ý xu hướng tin đầu ra tự động quá mức. Mẫu đề xuất rồi thực thi với checklist là cách thiết kế mà bài gốc liên hệ với toolkit Microsoft. [Văn bản chính thức trên EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX%3A32024R1689).

```mermaid
flowchart TD
    N0["Đề xuất có khóa lũy đẳng"]
    N1["Kho bền"]
    N2["Trình người review"]
    N3["Checklist"]
    N4["Chưa đủ căn cứ"]
    N5["Chờ hoặc từ chối"]
    N6["Đã đồng ý"]
    N7["Thực thi idempotent"]
    N8["Đọc lại hệ thống đích"]
    N9["Khớp"]
    N10["Hoàn tất"]
    N11["Sai hoặc chưa rõ"]
    N12["Cảnh báo và đối soát"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N3 --> N6
    N6 --> N7
    N7 --> N8
    N8 --> N9
    N9 --> N10
    N8 --> N11
    N11 --> N12
```

[Hình PNG · Đề xuất, duyệt, thực thi và xác minh](/api/media/ai-engineering/sections/autonomous-systems/assets/15-propose-then-commit.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/propose-then-commit/code/main.py) dùng Python chuẩn để cài máy trạng thái. Kho bền là JSON. Khóa lũy đẳng là mã băm từ `thread_id`, tên hành động và payload đã sắp khóa. Driver mô phỏng duyệt thành công, thử lại sau lỗi tạm thời mà không thực thi hai lần và so duyệt qua loa với checklist hỏi đáp.

## Áp dụng vào dự án

[`outputs/skill-hitl-design.md`](/api/resources/ai-engineering/autonomous-systems/propose-then-commit/outputs/skill-hitl-design.md) review workflow và tìm phần còn thiếu trong metadata, tính lũy đẳng, xác minh hay checklist.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/propose-then-commit/code/main.py). Xác nhận thử lại đề xuất đã duyệt dùng bản ghi bền và không chạy lại. Trong demo, thêm dấu thời gian vào khóa rồi quan sát lý do thao tác bị thực thi hai lần.
2. Thêm trường `rollback`. Mô phỏng bước verify trượt và cho thấy rollback được kích hoạt.
3. Đọc tài liệu `RequestInfoEvent`. Chọn một trường API có mà engine demo thiếu, thêm vào và giải thích nó ngăn gì.
4. Thiết kế ba câu hỏi checklist trước khi đăng lên tài khoản mạng xã hội công khai. Giải thích vai trò từng câu.
5. Chọn ca có thể dùng hỏi duyệt đồng bộ mà chưa cần kho bền. Nêu lý do và rủi ro chấp nhận.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Propose-then-commit | Duyệt hai pha | Ghi đề xuất, nhận đồng ý, thực thi rồi xác minh |
| Idempotency key | Khóa thử lại an toàn | Khóa riêng để lần lặp không tạo thêm tác dụng |
| Data lineage | Nguồn dữ liệu | Nội dung cụ thể dẫn tới đề xuất |
| Blast radius | Phạm vi tác động | Mức ảnh hưởng nếu thao tác sai |
| Rubber-stamp | Duyệt qua loa | Bấm đồng ý mà chưa review |
| Challenge-and-response | Checklist hỏi đáp | Reviewer phải xác nhận từng câu hỏi cụ thể |
| RequestInfoEvent | Primitive Microsoft | Yêu cầu HITL bền kèm metadata |
| interrupt() / waitForApproval() | Primitive framework | Cơ chế tương ứng của LangGraph và Cloudflare |

## Đọc thêm

- RequestInfoEvent và phê duyệt lưu bền. [Microsoft Agent Framework — Human in the loop](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop)
- waitForApproval() và Durable Objects. [Cloudflare Agents — Human in the loop](https://developers.cloudflare.com/agents/concepts/human-in-the-loop/)
- Giám sát con người để giảm rủi ro tác vụ dài. [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy)
- Yêu cầu giám sát với hệ thống rủi ro cao. [EU AI Act — Article 14: Human oversight](https://artificialintelligenceact.eu/article/14/)
- Vai trò giám sát trong hiến pháp. [Anthropic — Claude's Constitution (January 2026)](https://www.anthropic.com/news/claudes-constitution)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/kill-switches-canaries) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/checkpoints-rollback)
