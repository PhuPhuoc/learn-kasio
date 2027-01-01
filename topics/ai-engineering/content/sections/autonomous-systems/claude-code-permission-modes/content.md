---
schema: 1
id: claude-code-permission-modes
legacyId: phase-15-autonomous-systems/10-claude-code-permission-modes
title: Chế độ quyền cho tác nhân tự chủ
order: 10
numLabel: "10"
durationMin: 45
type: Tìm hiểu
language: Python (thư viện chuẩn, two-stage classifier simulator)
prereq: Phase 15 · 01 (Tác nhân chạy dài), Phase 15 · 09 (Tác nhân lập trình).
summary: Thang quyền quy định việc tác nhân có thể tự làm, từ lập kế hoạch có
  người duyệt tới chế độ bỏ qua bước xác nhận. Claude Code là ví dụ với sáu chế
  độ. `plan` dùng để khảo sát và viết kế hoạch. `default`, có nhãn Manual theo
  bài gốc, xin xác nhận hành động có rủi ro. `acceptEdits` tự duyệt sửa tệp và
  vẫn kiểm lệnh shell. `bypassPermissions` bỏ qua xác nhận. Auto Mode (`auto`)
  thêm mô hình phân loại riêng để rà hành động trước khi chạy và chặn việc vượt
  quyền yêu cầu. Ngân sách có thể đặt qua `max_turns` và `max_budget_usd`. Khả
  dụng tùy gói, thiết lập tổ chức, mô hình và nhà cung cấp. Anthropic coi bộ
  phân loại là một lớp trong hệ thống bảo vệ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/10-claude-code-permission-modes/docs/en.md
---

## Vấn đề

Tác nhân chạy trên máy chạm được hệ tệp, mạng, thông tin xác thực, clipboard, tab trình duyệt và terminal được cấp. Bruce Schneier và các tác giả khác xem computer use là lớp công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* có đặc tính rủi ro riêng.

Claude Code dùng sáu chế độ, trải từ `plan`, `default`, `acceptEdits` tới `bypassPermissions`. Mỗi chế độ cân tốc độ với công sức xét từng hành động. Auto Mode (tháng 3/2026) chuyển một phần quyết định sang bộ phân loại để phát hiện hành động vượt yêu cầu.

Câu hỏi kỹ thuật là chế độ nào phù hợp, bắt được gì và còn bỏ lọt gì.

## Khái niệm

### Sáu chế độ quyền

| Chế độ | Hành vi | Lúc dùng |
|---|---|---|
| `plan` | Khảo sát và trình kế hoạch cho người dùng duyệt trước khi triển khai | Việc lạ, mã gần production, lần đầu làm ở repo |
| `default` | Chạy hành động được phép và hỏi với thao tác cần duyệt, như lệnh shell, thao tác phá hủy hoặc lời gọi mạng trong cấu hình ví dụ | Phần lớn phiên tương tác |
| `acceptEdits` | Tự duyệt sửa tệp, shell và mạng vẫn theo quy tắc cấp quyền | Refactor nhiều tệp |
| `auto` | Bộ phân loại riêng rà hành động trước khi chạy và chặn vượt yêu cầu | Tác vụ dài trong workspace giới hạn |
| `dontAsk` | Không hỏi, từ chối hành động chưa được cho phép theo quy tắc | Sandbox dùng một lần, CI, nghiên cứu |
| `bypassPermissions` | Bỏ qua các bước hỏi quyền thông thường | Container dùng một lần, đủ cô lập theo mô tả gốc |

Bản gốc gọi `default` là Manual trong UI và mô tả `plan` rà mọi hành động. Tài liệu Claude Code phân biệt thao tác khảo sát chỉ đọc với thao tác thay đổi trong `plan` và mô tả quy tắc cấp quyền chi tiết theo công cụ. [Tài liệu cấu hình quyền](https://code.claude.com/docs/en/permissions).

### Cách Auto Mode hoạt động

Theo mốc phát hành 24/3/2026 trong bài, Auto Mode giao việc duyệt từng hành động cho mô hình riêng.

1. Bộ phân loại đối chiếu hành động đề xuất với tác vụ đã khai và trạng thái phiên. Hành động vượt yêu cầu bị chặn và có thể chuyển cho người dùng xử lý.
2. `auto` chỉ hiện khi gói, tổ chức, mô hình và nhà cung cấp hỗ trợ.

Ngân sách đi cùng bộ phân loại gồm `max_turns` cho tổng lượt, `max_budget_usd` để dừng khi đạt trần tiền và giới hạn theo công cụ, chẳng hạn tối đa N lần `WebFetch`.

### Hệ thống có thể bắt gì

- Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* injection rõ trong đầu vào công cụ, dẫn tới dạng hành động đã biết nguy hiểm.
- Vòng lặp công cụ, như năm hành động gần giống nhau liên tiếp.
- Lệnh shell rõ ràng ngoài phạm vi trong phiên chỉ giao sửa tệp.

### Hệ thống có thể bỏ lọt gì

- **Prompt injection tinh vi.** Nội dung có thể uốn hành vi mà từng bước chưa kích hoạt cờ. Bài 11 trình bày vì sao lớp prompt injection gián tiếp khó vá triệt để.
- **Sai lệch ở cấp ngữ nghĩa.** Từng hành động trông an toàn trong khi chuỗi gây hại. Chấm từng bước khó nắm tổng ý định của người dùng.
- **Lộ dữ liệu qua kênh hợp lệ.** Việc ghi một tệp và đẩy Git có thể đều được phép riêng lẻ. Nếu tệp chứa dữ liệu riêng và đích là repo công khai, tổ hợp gây lộ dữ liệu.

### Bối cảnh bản xem trước nghiên cứu

Bài gốc mô tả Auto Mode ra mắt dạng research preview. Anthropic hướng dẫn ghép bộ phân loại với ngân sách, danh sách cho phép, workspace cô lập và audit quỹ đạo (bài 12–16). Tác vụ thực có ngữ cảnh người dùng mơ hồ nên bộ phân loại có thể hành xử khác với lúc vượt eval offline (bài 01).

### Áp thang quyền vào workflow

- Việc lạ nên bắt đầu bằng `plan` để đọc kế hoạch trước khi có thay đổi.
- Refactor quen thuộc có thể dùng `acceptEdits` để giảm lần bấm duyệt.
- Chạy nền với `auto` trong workspace có phạm vi tác động đã kiểm. Hạn chế quyền mạng, bỏ thông tin xác thực và mount production nếu tác vụ không cần.
- Với sandbox dùng một lần, bài gốc thảo luận `dontAsk` hoặc `bypassPermissions` khi cả container và thông tin xác thực đều dùng một lần.

```mermaid
flowchart TD
    N0["Hành động đề xuất"]
    N1["Bộ phân loại riêng"]
    N2["Yêu cầu và trạng thái phiên"]
    N3["Trong phạm vi"]
    N4["Kiểm ngân sách và công cụ"]
    N5["Thực thi"]
    N6["Có dấu hiệu vượt quyền"]
    N7["Chặn hoặc chuyển người duyệt"]
    N0 --> N1
    N2 --> N1
    N1 --> N3
    N3 --> N4
    N4 --> N5
    N1 --> N6
    N6 --> N7
```

[Hình PNG · Auto Mode rà quyền trước khi chạy](/api/media/ai-engineering/sections/autonomous-systems/assets/10-claude-code-permission-modes.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/claude-code-permission-modes/code/main.py) mô phỏng hai tầng rà hành động. Giai đoạn 1 dùng từ khóa chi phí thấp. Giai đoạn 2 duyệt chậm hơn với nhiều quy tắc. Driver đưa quỹ đạo tổng hợp có tác vụ an toàn, prompt injection và vòng lặp. Quan sát điểm chặn và điểm lọt.

Hai tầng là cách dạy đơn giản hóa. `auto` của sản phẩm dùng mô hình phân loại riêng, và bài gốc không coi hai tầng trong demo là hợp đồng triển khai.

## Áp dụng vào dự án

[`outputs/skill-permission-mode-picker.md`](/api/resources/ai-engineering/autonomous-systems/claude-code-permission-modes/outputs/skill-permission-mode-picker.md) khớp mô tả tác vụ với chế độ quyền, trần ngân sách và yêu cầu cô lập.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/claude-code-permission-modes/code/main.py). Hành động giả lập nào không bị tầng 1 gắn cờ nhưng tầng 2 bắt? Ca nào lọt cả hai?
2. Mở rộng tầng 1 để phát hiện chuỗi lệnh mạng đáng ngờ trong fixture tổng hợp, chẳng hạn dòng có hostname minh họa và đường dẫn `/exfil`. Tính tỷ lệ dương tính giả trên tập hành động an toàn.
3. Đọc tài liệu “How the agent loop works”. Liệt kê trạng thái bên ngoài agent chạm mặc định trong `default`. Trạng thái nào cần cổng riêng trước khi chạy `auto` không giám sát?
4. Thiết kế ngân sách 24 giờ gồm `max_turns`, `max_budget_usd`, trần theo công cụ và danh sách cho phép. Giải thích mỗi giới hạn.
5. Mô tả quỹ đạo mô phỏng mà từng bước được duyệt nhưng khi ghép lại thì sai mục tiêu. Bài 14 thảo luận công tắc dừng và canary token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Permission mode | Mức quyền agent | Sáu chính sách duyệt hành động có tên |
| plan mode | Chế độ lập kế hoạch | Agent khảo sát và viết kế hoạch để duyệt trước triển khai |
| acceptEdits | Cho phép sửa tệp | Tự duyệt sửa tệp, shell vẫn theo quyền |
| auto | Duyệt tự động | Bộ phân loại riêng rà và chặn hành động vượt yêu cầu |
| bypassPermissions | Bỏ qua xác nhận | Chế độ dành cho môi trường dùng một lần theo bài |
| Stage 1 | Kiểm từ khóa nhanh | Quy tắc chi phí thấp trong demo |
| Stage 2 | Rà nhiều điều kiện | Bộ review chậm hơn cho hành động có cờ trong demo |
| Research preview | Xem trước nghiên cứu | Giai đoạn tiếp tục khảo sát kiểu lỗi |

## Đọc thêm

- Chế độ quyền, ngân sách và định dạng hành động. [Anthropic — How the agent loop works](https://code.claude.com/docs/en/agent-sdk/agent-loop)
- Mô hình chạy được quản lý. [Anthropic — Claude Managed Agents overview](https://platform.claude.com/docs/en/managed-agents/overview)
- Tính năng và công bố Auto Mode. [Anthropic — Claude Code product page](https://www.anthropic.com/product/claude-code)
- Lớp lý giải ảnh hưởng quyết định của bộ phân loại. [Anthropic — Claude's Constitution (January 2026)](https://www.anthropic.com/news/claudes-constitution)
- Góc nhìn nội bộ về quyền cho lượt chạy dài. [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/coding-agent-landscape) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/browser-agents)
