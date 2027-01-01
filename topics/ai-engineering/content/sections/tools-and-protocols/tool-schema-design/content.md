---
schema: 1
id: tool-schema-design
legacyId: phase-13-tools-and-protocols/05-tool-schema-design
title: "Thiết kế schema công cụ: tên, mô tả và ràng buộc"
order: 5
numLabel: "05"
durationMin: 45
type: Tìm hiểu · **Ngôn ngữ:** Python · **Tiên quyết:** Bài 01, 04 · **Thời
  lượng:** 45 phút
language: ""
prereq: ""
summary: Công cụ chạy đúng vẫn có thể được chọn sai. Tên, mô tả và đối số rõ
  giúp model phân biệt các mục gần nhau. Chênh lệch 10–20 điểm phần trăm là mốc
  từ các phép thử được nguồn dẫn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md
---

## Mục tiêu học tập

- Viết mô tả hai câu về trường hợp nên dùng và nên loại, dưới mốc 1.024 ký tự.
- Chọn tên ổn định, rõ và theo snake_case.
- Chọn công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* nguyên tử hay nhiều hành động.
- Chạy linter và sửa phát hiện.

## Bài toán

Registry 30 tool có cả `search_contacts` và `get_customer_details` mô tả “tra người” sẽ dễ chọn nhầm. Nếu tool giá cổ phiếu chỉ mô tả “dữ liệu tài chính”, model có thể bỏ lỡ và đoán. Bài dẫn ví dụ registry 50 tool tăng từ 62% tới 89% khi sửa mô tả; mức thật cần đo trên câu hỏi đại diện.

## Khái niệm

### Đặt tên

1. Dùng snake_case.
2. Ưu tiên động từ + đối tượng, như `get_weather`.
3. Tránh chỉ dấu thời quá khứ hoặc tương lai trong tên.
4. Giữ tên đã công bố. Thêm bản mới khi có thay đổi phá tương thích.
5. Dùng prefix miền, ví dụ `notes_list`, `notes_search` và `notes_create`.
6. Truyền thành phố bằng tham số, không ghim Tokyo vào tên.

### Mẫu mô tả

```
Use when {condition}. Do not use for {close-but-wrong-cases}.
```

```
Use when the user asks about current conditions for a specific city.
Do not use for historical weather or multi-day forecasts.
```

Diễn đạt bằng tiếng Việt: dùng khi người dùng hỏi điều kiện thời tiết hiện tại ở một thành phố; không dùng cho lịch sử hoặc dự báo nhiều ngày. Biên loại trừ giúp phân biệt tool gần nhau. Bài gợi ý dưới 1.024 ký tự. Nêu đơn vị và định dạng đầu vào ngay trong mô tả, ví dụ tên thành phố tiếng Anh và nhiệt độ Celsius trừ khi `units` đổi.

### Nguyên tử và nguyên khối

```python
do_everything(action: str, target: str, options: dict)
```

Tool tổng hợp ép model suy từ `action` chuỗi và dict tùy chọn. Bài dẫn giảm 15–30% trong một số phép so.

```python
notes_list()
notes_create(title, body)
notes_delete(note_id)
notes_search(query)
```

Tên riêng và schema riêng dễ chọn. Nếu `action` có hơn ba giá trị, xem xét tách theo thao tác và quyền.

### Đối số

Enum cho tập đóng như đơn vị. Chỉ yêu cầu dữ liệu cần thiết, hoặc cho phép null khi strict buộc khóa phải hiện. Dùng pattern cho ID, chẳng hạn `^note-[0-9]{8}$`. Tránh kiểu mở quá rộng. Mô tả định dạng UTC ISO 8601 và một ví dụ để model điền chính xác.

### Thông báo lỗi làm tín hiệu sửa

```
BAD  : TypeError: object of type 'NoneType' has no attribute 'lower'
GOOD : Invalid input: 'city' is required. Example: {"city": "Bengaluru"}.
```

Lỗi có đường dẫn, trường thiếu và một mẫu sửa giúp model sửa lượt tiếp. Tránh đưa stack trace hoặc nội dung nhạy cảm. Bản gốc nêu giảm số lần thử lại trong benchmark nội bộ.

### Phiên bản hóa

Giữ tên/kiểu đã công bố. Thêm `get_weather_v2` khi hợp đồng thay đổi, ghi deprecation và giữ thời gian chuyển đổi. Thêm tham số tùy chọn thường tương thích nhưng cần kiểm chế độ strict và client cũ.

### Phòng metadata bị đầu độc

Mô tả từ server được đưa vào ngữ cảnh, có thể chứa mệnh lệnh ngoài tác vụ. Linter kiểm mẫu như thẻ system giả, cụm bỏ chỉ dẫn trước và URL rút gọn. Bài 15 thêm kiểm nguồn, quyền và giới hạn thực thi; linter chỉ là một lớp.

### Benchmark

StableToolBench đo chọn trên registry chuẩn. MCPToolBench++ xét thêm discovery. SafeToolBench xét bộ công cụ có mô tả đối kháng. Dùng ca đại diện của ứng dụng để ghi baseline và đưa vào CI.

```mermaid
flowchart TD
    N0["Yêu cầu"]
    N1["Mô tả năng lực"]
    N2["Chọn tool"]
    N3["Schema đối số"]
    N4["Kiểm tra quyền"]
    N5["Executor"]
    N6["Không có tool phù hợp"]
    N7["Lỗi kiểu"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N1 --> N6
    N3 --> N7
```

[Hình PNG · Mô tả và schema cùng định tuyến](/api/media/ai-engineering/sections/tools-and-protocols/assets/05-05.png)

## Đưa vào sử dụng

`code/main.py` phát hiện tên sai, mô tả dưới 40/vượt 1.024 ký tự, thiếu câu loại trừ, tham số không định kiểu, mẫu đáng ngờ và tool `action:str` quá rộng. Chạy GOOD_REGISTRY và BAD_REGISTRY để xem khác biệt.

## Đóng gói sản phẩm

`outputs/skill-tool-schema-linter.md` trả danh sách phát hiện, mức nghiêm trọng và đề xuất sửa cho CI.

## Bài tập

1. Viết lại BAD_REGISTRY, đếm vi phạm và độ dài trước/sau.
2. Thiết kế notes/list, search, create, update, delete và prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* summarize. Mục tiêu linter không báo.
3. Chọn một MCP server phổ biến, đọc mô tả và nêu ít nhất hai cải tiến cụ thể.
4. Nối linter vào CI, chặn PR có mức `block`.
5. Đọc field guide Composio, thêm một quy tắc chưa có.

## Thuật ngữ

| Thuật ngữ | Nghĩa |
|---|---|
| Tool schema | Hợp đồng đối số |
| Tool description | Mô tả khi dùng và loại |
| Atomic tool | Một tên cho một thao tác |
| Monolithic tool | Tool nhiều hành động qua trường action |
| Enum | Tập giá trị đóng |
| Tool poisoning | Metadata cố chèn lệnh |
| Selection accuracy | Tỷ lệ chọn đúng tool |
| Description linter | Kiểm schema và mô tả tự động |
| Namespace | Prefix của nhóm tool |
| StableToolBench | Bộ đo chọn công cụ |

## Đọc thêm

- [Composio — How to build tools for AI agents: field guide](https://composio.dev/blog/how-to-build-tools-for-ai-agents-a-field-guide) — đặt tên và mô tả.
- [OneUptime — Tool schemas for agents](https://oneuptime.com/blog/post/2026-01-30-tool-schemas/view) — ràng buộc tham số.
- [Databricks — Agent system design patterns](https://docs.databricks.com/aws/en/generative-ai/guide/agent-system-design-patterns) — mẫu thiết kế registry.
- [Anthropic — Building agents with the Claude Agent SDK](https://www.anthropic.com/engineering/building-agents-with-the-claude-agent-sdk) — thiết kế mô tả Claude.
- [OpenAI — Function calling best practices](https://platform.openai.com/docs/guides/function-calling#best-practices) — strict và công cụ nguyên tử.

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/structured-output) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-fundamentals)
