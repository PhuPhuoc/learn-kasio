---
schema: 1
id: checkpoints-rollback
legacyId: phase-15-autonomous-systems/16-checkpoints-rollback
title: Checkpoint và hoàn tác
order: 16
numLabel: "16"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, checkpoint and rollback state machine)
prereq: Phase 15 · 12 (Thực thi bền vững), Phase 15 · 15 (Đề xuất rồi thực thi).
summary: Lưu bền khi đồ thị đổi trạng thái. Nếu worker gặp sự cố, lease hết hạn
  và worker khác lấy checkpoint mới nhất. Cloudflare Durable Objects lưu theo
  khóa qua nhiều giờ hoặc tuần. Mẫu đề xuất rồi thực thi ở bài 15 yêu cầu kế
  hoạch hoàn tác từng hành động và xác minh sau khi chạy. Điều 14 EU AI Act đặt
  yêu cầu giám sát hiệu quả cho hệ thống rủi ro cao. Bài liên hệ yêu cầu này với
  checkpoint tra được, rollback đã diễn tập và audit sống qua lần triển khai.
  Khi thiếu khóa lũy đẳng và kiểm điều kiện trước, lỗi tạm có thể làm lặp thao
  tác từng được duyệt. Xác minh sau thao tác giúp phát hiện bất thường.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/16-checkpoints-rollback/docs/en.md
---

## Vấn đề

Thực thi bền vững (bài 12) giúp agent tiếp tục sau sự cố. Đề xuất rồi thực thi (bài 15) giúp audit quyết định duyệt. Nếu hành động thực hiện dở rồi sự cố, cần biết worker mới tiếp tục và rollback dựa vào trạng thái nào.

- **LangGraph.** Lưu checkpoint transition tới PostgreSQL. Worker khác có thể tiếp tục checkpoint mới nhất sau khi cơ chế lease nhả. `interrupt()` tạm dừng cùng trạng thái đã lưu.
- **Cloudflare Durable Objects.** Lưu trạng thái theo khóa qua nhiều giờ hoặc tuần. Có thể đặt xử lý gần kho trạng thái hành động.
- **Microsoft Agent Framework.** Dùng checkpoint của API workflow. Kết hợp replay với lũy đẳng để thử lại.

Ghép khóa lũy đẳng, điều kiện trước, xác minh sau và kế hoạch rollback. Mỗi phần xử lý một điểm lỗi khác.

## Khái niệm

### Lưu bền mọi lần chuyển trạng thái

Transition là bước từ trạng thái có tên sang trạng thái khác. Bản đơn giản chỉ lưu ở vài điểm commit. Bài đề xuất lưu mọi transition để replay được từ nhiều điểm và phục hồi lease chính xác hơn, với chi phí thêm lần ghi.

### Phục hồi theo lease

Lease ghi nhận worker đang giữ quyền xử lý trong thời hạn ngắn. Khi worker lỗi, lease hết hạn. Worker khác lấy checkpoint mới nhất rồi tiếp tục. Mẫu này hỗ trợ rolling deploy mà vẫn giữ tiến độ công việc đang chạy.

### Ghép lũy đẳng với điều kiện trước

Ví dụ workflow được duyệt chuyển 100 USD từ A sang B khi số dư trên 1.000 USD. Worker gặp sự cố. Trong lúc đó workflow khác khiến số dư còn 500 USD. Lần thử lại có thể giữ nguyên khóa lũy đẳng nhưng điều kiện trước đã đổi. Cần chặn trước khi chuyển tiền.

- **Khóa lũy đẳng.** Ngăn thực thi hai lần khi thử lại.
- **Điều kiện trước.** Kiểm trạng thái hiện tại còn phù hợp với trạng thái dùng để phê duyệt.

### Xác minh sau thao tác

Phản hồi HTTP 200 chưa xác nhận trạng thái đích. Kiểm tác dụng thực bằng phép đọc hoặc xác nhận trạng thái phù hợp.

- Với cơ sở dữ liệu, dùng `UPDATE ... RETURNING *` và kiểm dòng trả về so với trạng thái mong muốn.
- Với email, tìm ID thông điệp trong thư đã gửi.
- Với tệp, đọc lại và tính mã băm.
- Với API, `GET` tài nguyên đích.

Nếu xác minh lỗi, tra trạng thái rồi theo kế hoạch rollback hoặc báo người vận hành. Trường hợp chưa biết hành động có tác dụng cần đối soát trước khi đảo tác dụng.

### Kế hoạch hoàn tác

Mọi hành động có hậu quả theo bài 15 có kế hoạch hoàn tác.

- **Hoàn tác trực tiếp.** Đảo tác dụng trong luồng, chẳng hạn `DELETE` sau `INSERT` hoặc gửi thư đính chính.
- **Giao dịch bù.** Thực hiện hành động mới để trung hòa tác dụng cũ theo mẫu SAGA.
- **Hoàn tác ngoài luồng.** Dừng workflow, cảnh báo người xử lý và giữ trạng thái để điều tra.

Nếu không thể đảo ngược, ghi rõ trong đề xuất để tăng yêu cầu HITL lúc thực thi, chẳng hạn checklist bài 15.

### Diễn giải vận hành của Điều 14

Điều 14 yêu cầu có giám sát con người hiệu quả cho hệ thống AI rủi ro cao thuộc phạm vi điều luật. Bài áp dụng vào bốn kiểm soát vận hành: checkpoint tra cứu được, rollback diễn tập đầu cuối ít nhất một lần, audit được lưu qua triển khai, và cảnh báo khi xác minh lỗi.

Khi một workflow có thể tiếp tục giữa chừng, đường xác minh và rollback cần hiện diện để người vận hành có thể giám sát. [Văn bản EU AI Act trên EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX%3A32024R1689).

### Kiểu lỗi thực thi hai lần

1. Hành động được duyệt với khóa `k`.
2. Commit chạy và trả 200.
3. Workflow lỗi trước khi ghi trạng thái đã commit.
4. Worker mới thấy đã duyệt nhưng chưa có trạng thái commit, rồi chạy lại.
5. Tác dụng phụ xảy ra hai lần.

Ghi ý định đang thực hiện trước khi gọi, truyền khóa lũy đẳng tới đích và chỉ đánh dấu hoàn thành sau khi xác minh. Nếu trạng thái và kết quả không đồng nhất, đối soát đích theo khóa, rồi quyết định dùng kết quả đã có hay thử lại. Bảo đảm đúng một lần phụ thuộc hợp đồng idempotency của đích hoặc cơ chế giao dịch phù hợp.

```mermaid
flowchart TD
    N0["Đề xuất đã duyệt"]
    N1["Kiểm khóa và điều kiện trước"]
    N2["Trượt điều kiện"]
    N3["Dừng"]
    N4["Lần chạy mới"]
    N5["Ghi ý định đang chạy"]
    N6["Thực thi theo khóa"]
    N7["Đọc lại"]
    N8["Sự cố và worker mới"]
    N9["Đối soát ở đích"]
    N10["Đã xác nhận"]
    N11["Ghi hoàn tất"]
    N12["Có lỗi"]
    N13["Rollback hoặc báo"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N1 --> N4
    N4 --> N5
    N5 --> N6
    N6 --> N7
    N5 --> N8
    N8 --> N9
    N9 --> N7
    N7 --> N10
    N10 --> N11
    N7 --> N12
    N12 --> N13
```

[Hình PNG · Khôi phục thao tác đã duyệt qua checkpoint](/api/media/ai-engineering/sections/autonomous-systems/assets/16-checkpoints-rollback.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/checkpoints-rollback/code/main.py) minh họa bốn ca gồm chạy sạch, thử lại sau sự cố, trượt điều kiện trước và rollback khi xác minh trượt. Ca sự cố mặc định chèn lỗi sau khi tác dụng đã xảy ra.

**Ghi chú về demo nguồn:** `committed` được ghi trước giao dịch mô phỏng. Như chú thích trong mã nêu, nếu sự cố nằm sau lần ghi checkpoint nhưng trước giao dịch, lần tiếp tục có thể bỏ qua dù giao dịch chưa chạy. Khi đưa mẫu vào hệ thống thật, cần khóa được thực thi ở đích hoặc đối soát trước khi kết luận hoàn tất.

## Áp dụng vào dự án

[`outputs/skill-rollback-rehearsal.md`](/api/resources/ai-engineering/autonomous-systems/checkpoints-rollback/outputs/skill-rollback-rehearsal.md) thiết kế test diễn tập rollback và audit khả năng giữ dấu vết của backend checkpoint.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/checkpoints-rollback/code/main.py) và kiểm bốn ca. Xác nhận tác dụng của ca lỗi đã cho xảy ra một lần qua các lần thử.
2. Trong mô phỏng, đổi mẫu ghi trạng thái hoàn tất trước thành ghi sau hành động. Đặt lỗi giữa hành động và lần ghi rồi đếm tác dụng trùng khi chạy lại.
3. Thiết kế rollback cho một việc production như đăng lên Slack. Phân loại trực tiếp, giao dịch bù hoặc ngoài luồng và giải thích.
4. Liệt kê mọi transition của workflow quen thuộc. Đánh dấu cần lưu bền hay không và đếm phần cần mà chưa lưu.
5. Thiết kế test đầu cuối chạy workflow, chèn lỗi và xác nhận rollback. Nêu assertion.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Checkpoint | Điểm lưu | Trạng thái workflow ghi vào kho bền |
| Lease | Quyền giữ công việc tạm | Báo worker nào đang chạy, hết hạn khi không gia hạn |
| Precondition | Cổng trạng thái | Điều kiện hiện tại phải còn khớp hành động đã duyệt |
| Post-action verify | Đọc lại sau thao tác | Xác nhận tác dụng ở hệ thống đích |
| In-band rollback | Hoàn tác trực tiếp | Dùng phép nghịch đảo để đảo tác dụng |
| Compensating transaction | Bù theo SAGA | Hành động mới trung hòa tác dụng trước |
| Mark-as-done-first | Thứ tự ghi trạng thái | Demo ghi marker commit trước khi trả kết quả |
| Article 14 | Giám sát theo EU AI Act | Bài liên hệ với checkpoint, rollback và audit vận hành |

## Đọc thêm

- Primitive checkpoint và phục hồi workflow. [Microsoft Agent Framework — Checkpointing and HITL](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop)
- Durable Objects lưu trạng thái. [Cloudflare Agents — Human in the loop](https://developers.cloudflare.com/agents/concepts/human-in-the-loop/)
- Cơ sở quy định về giám sát. [EU AI Act — Article 14: Human oversight](https://artificialintelligenceact.eu/article/14/)
- Độ tin cậy workflow chạy dài. [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy)
- Mẫu workflow cho Claude Code Routines. [Anthropic — Claude Code Agent SDK: agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/propose-then-commit) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/constitutional-ai)
