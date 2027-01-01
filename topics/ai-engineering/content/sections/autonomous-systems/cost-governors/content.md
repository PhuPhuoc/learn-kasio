---
schema: 1
id: cost-governors
legacyId: phase-15-autonomous-systems/13-cost-governors
title: Ngân sách hành động, trần vòng lặp và bộ điều tiết chi phí
order: 13
numLabel: "13"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, layered cost-governor simulator)
prereq: Phase 15 · 10 (Chế độ quyền), Phase 15 · 12 (Thực thi bền vững).
summary: Chi phí LLM hằng tháng của một tác nhân thương mại điện tử tăng từ
  1.200 lên 4.800 USD sau khi thêm skill theo dõi đơn. Tác nhân tìm được vòng
  thăm dò trạng thái mới và tiếp tục tiêu ngân sách. Agent Governance Toolkit
  của Microsoft (2/4/2026 theo bài gốc) hệ thống hóa các lớp bảo vệ gồm
  `max_tokens` mỗi request, ngân sách token và tiền theo tác vụ, trần ngày hoặc
  tháng, trần lượt, định tuyến mô hình theo tầng, cache prompt, giới hạn ngữ
  cảnh, HITL cho thao tác đắt và công tắc dừng khi quá ngân sách. Claude Code
  Agent SDK có các cơ chế tương ứng. Trần tốc độ chi tiêu, chẳng hạn 50 USD
  trong 10 phút, bắt vòng lặp sớm hơn trần tháng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/13-cost-governors/docs/en.md
---

## Vấn đề

Tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* tự chủ tốn tiền ở mỗi lượt. Vòng lỗi có thể tiếp tục suy luận, gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* rồi bị tính phí nếu chưa có gì chặn. Kiểu lỗi này được gọi là Denial of Wallet.

Đặt lớp giới hạn theo từng request, tác vụ, giờ, ngày và tháng. Hệ tốt có thể phát hiện vòng mất kiểm soát trong vài phút, rò chi phí chậm trong vài giờ và bản phát hành tốn bất thường trong một ngày. Các lớp cũng giúp giữ ngân sách cho tác nhân chạy lâu.

Phép tính đơn giản. Khó ở việc chọn và duy trì giới hạn. Danh mục dưới đây dựa trên các cơ chế bài dẫn từ Microsoft và Anthropic.

## Khái niệm

### Các lớp điều tiết chi phí

1. **`max_tokens` mỗi request.** Đặt trần đầu ra của một lần gọi.
2. **Ngân sách token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* theo tác vụ.** Dừng khi tổng lượt chạm trần N token.
3. **Ngân sách tiền theo tác vụ.** Tính bằng tiền, như `max_budget_usd` của Claude Code.
4. **Trần theo công cụ.** Giới hạn số lần `WebFetch`, `shell_exec` và các công cụ khác.
5. **Trần vòng lặp (`max_turns`).** Giới hạn tổng số lượt để ngăn suy luận vô hạn.
6. **Trần theo phút, giờ, ngày và tháng.** Cửa sổ trượt bắt tăng chi phí ở nhiều thang thời gian.
7. **Giới hạn tốc độ chi tiêu.** Ví dụ cắt quyền nếu vượt 50 USD trong 10 phút, phát hiện vòng lặp trước trần tháng.
8. **Định tuyến mô hình theo tầng.** Mặc định mô hình nhỏ. Chỉ nâng tầng khi bộ phân loại đánh giá tác vụ cần.
9. **Cache prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*.** Lưu system prompt và ngữ cảnh ổn định ở nhà cung cấp. Đọc từ cache có đơn giá thấp hơn tùy bảng giá, bài gốc mô tả chi phí gửi lại giảm mạnh.
10. **Giới hạn cửa sổ ngữ cảnh *(chú thích: giới hạn token mô hình nhìn thấy mỗi lượt)*.** Nén hoặc tóm tắt để đầu vào hoạt động dưới ngưỡng và giảm token.
11. **Checkpoint HITL trước việc đắt.** Yêu cầu người xác nhận trước lời gọi chậm, tải lớn hay chuyển lên mô hình đắt.
12. **Công tắc dừng khi vượt.** Khi một trần kích hoạt, phiên dừng, hệ thống ghi trần bị vượt và dùng đường mở lại riêng.

### Vì sao cần nhiều lớp

Trần tháng có thể tác động quá trễ khi một vòng tiêu nhanh. Trần request chỉ ràng buộc một lần gọi. Ghép giới hạn với kiểu lỗi:

- **Vòng mất kiểm soát.** Thử lại mỗi năm giây, dùng trần tốc độ.
- **Rò chậm.** Làm khoảng gấp đôi việc mỗi tác vụ, dùng trần ngày.
- **Bản phát hành lỗi.** Bản mới dùng gấp năm token, dùng trần tuần hoặc tháng.
- **Nhu cầu tăng thực.** Trần giờ hoặc ngày kèm log rõ để phân biệt.

### Các điểm đặt ngân sách trong khung chạy

Theo tài liệu Claude Code Agent SDK mà bài dẫn, `max_turns` đặt trần lượt, `max_budget_usd` đặt trần tiền, `allowed_tools` và `disallowed_tools` đặt danh sách công cụ, còn hook trước khi dùng công cụ hỗ trợ ghi nhận chi phí tùy biến.

Kết hợp với thang quyền bài 10. Với `autoMode`, bộ phân loại quyền và kiểm chi phí giải quyết hai vấn đề riêng. Bài gốc khuyến nghị đặt giới hạn phiên rõ ràng.

### EU AI Act và OWASP Agentic Top 10

Bài gốc liên hệ Agent Governance Toolkit với OWASP Agentic Top 10 và giám sát con người theo Điều 14 EU AI Act. Với hệ thống AI rủi ro cao thuộc phạm vi điều luật, cần giám sát hiệu quả tương xứng rủi ro, mức tự chủ và bối cảnh. Log và giới hạn chi phí có thể hỗ trợ thiết kế kiểm soát. [Văn bản EU AI Act trên EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX%3A32024R1689).

### Ca chi phí từ 1.200 lên 4.800 USD

Theo ví dụ tài liệu Microsoft được bài dẫn, công cụ mới cho tác nhân thương mại điện tử thăm dò trạng thái đơn trong mọi phiên. Hệ thống thiếu phát hiện vòng, trần công cụ và cảnh báo tăng tuần. Nhóm thêm trần theo công cụ cùng cảnh báo tăng hằng ngày. Mỗi công cụ mới có thể mở vòng lặp mới, nên cần xem lại cả trần lẫn cảnh báo.

```mermaid
flowchart TD
    N0["Lời gọi hoặc hành động"]
    N1["Trần đầu ra mỗi request"]
    N2["Trần lượt, tiền và từng tool"]
    N3["Tốc độ chi tiêu ngắn hạn"]
    N4["Trần ngày và tháng"]
    N5["Quyết định ngân sách"]
    N6["Vượt trần"]
    N7["Dừng và báo"]
    N8["Còn ngân sách"]
    N9["Cho phép"]
    N0 --> N1
    N0 --> N2
    N0 --> N3
    N0 --> N4
    N1 --> N5
    N2 --> N5
    N3 --> N5
    N4 --> N5
    N5 --> N6
    N6 --> N7
    N5 --> N8
    N8 --> N9
```

[Hình PNG · Phối hợp các cửa sổ ngân sách](/api/media/ai-engineering/sections/autonomous-systems/assets/13-cost-governors.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/cost-governors/code/main.py) mô phỏng lượt có và thiếu bộ điều tiết nhiều lớp. Tác nhân đi vào vòng thăm dò từ lượt 30. Thiết kế dùng cửa sổ trượt để chặn tốc độ tăng chi phí sớm hơn trần tháng.

**Đối chiếu demo nguồn:** Với cấu hình gốc, lượt nhiều lớp dừng ở lượt 200 do `max_turns`. Ngưỡng 5 USD/phút cao hơn tốc độ tiêu mô phỏng, nên thí nghiệm ở bài tập 1 cần hạ ngưỡng để quan sát bộ giới hạn tốc độ.

## Áp dụng vào dự án

[`outputs/skill-agent-budget-audit.md`](/api/resources/ai-engineering/autonomous-systems/cost-governors/outputs/skill-agent-budget-audit.md) audit các lớp điều tiết của triển khai dự kiến và chỉ ra lớp còn thiếu.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/cost-governors/code/main.py) và ghi lý do dừng của các cấu hình. Trong bản sao thực hành, đặt `velocity_usd_per_min=0.02` ở lượt nhiều lớp để kiểm trần tốc độ kích hoạt trước trần lượt. Tắt giới hạn tốc độ rồi đo tiền mô phỏng trước khi `max_turns` chặn.
2. Thiết kế trần theo công cụ cho tác nhân trình duyệt. Công cụ nào cần trần chặt nhất? Có công cụ nào cho chạy không trần mà rủi ro vẫn chấp nhận được?
3. Đọc tài liệu Agent Governance Toolkit. Liệt kê loại trần và ánh xạ vào vòng mất kiểm soát, rò chậm, bản phát hành lỗi hoặc tăng nhu cầu.
4. Ước tính giá cho lượt qua đêm, ví dụ phân loại 50 issue. Đặt `max_budget_usd` bằng hai lần ước tính điểm và giải thích vì sao.
5. `max_budget_usd` tính chi phí cộng dồn theo phiên. Thiết kế trần tốc độ bên ngoài bổ sung. Nêu khi nào cắt và quy trình mở lại.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Denial of Wallet | Hóa đơn tăng mất kiểm soát | Vòng sinh chi phí thiếu trần |
| max_tokens | Trần request | Trần kích thước một lần sinh |
| max_turns | Trần vòng lặp | Trần số lượt tác nhân mỗi phiên |
| max_budget_usd | Công tắc ngân sách | Trần tiền phiên, dừng khi vượt |
| Velocity limit | Trần tốc độ chi | Giới hạn trong cửa sổ ngắn, ví dụ 50 USD/10 phút |
| Tiered routing | Mô hình nhỏ trước | Nâng lên mô hình lớn khi có lý do |
| Prompt caching | Cache system prompt | Cache nhà cung cấp giảm chi phí xử lý đầu vào lặp |
| HITL checkpoint | Cổng người duyệt | Cần con người xác nhận trước hành động đắt |

## Đọc thêm

- Trần lượt, trần tiền và danh sách công cụ. [Anthropic Claude Code Agent SDK — agent loop and budgets](https://code.claude.com/docs/en/agent-sdk/agent-loop)
- Checkpoint điều tiết chi phí. [Microsoft Agent Framework — human-in-the-loop and governance](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop)
- Kiểm soát chi phí ở dịch vụ quản lý. [Anthropic — Claude Managed Agents overview](https://platform.claude.com/docs/en/managed-agents/overview)
- Cơ chế cache. [Anthropic — Prompt caching (Claude API docs)](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- Đặc điểm chi phí của tác nhân chạy dài. [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/durable-execution) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/kill-switches-canaries)
