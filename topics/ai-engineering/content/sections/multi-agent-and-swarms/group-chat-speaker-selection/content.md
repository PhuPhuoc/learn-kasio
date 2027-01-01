---
schema: 1
id: group-chat-speaker-selection
legacyId: phase-16-multi-agent-and-swarms/10-group-chat-speaker-selection
title: GroupChat và chọn tác nhân phát biểu
order: 10
numLabel: "10"
durationMin: 60
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 16 · 04 (Bốn thành phần).
summary: Điều phối qua hội thoại chung đưa N tác nhân vào một kho tin nhắn. Bộ
  chọn LLM, xoay vòng hoặc tùy chỉnh quyết định lượt tiếp. Hành vi của nhóm hình
  thành khi tác nhân phản ứng với kho. AutoGen v0.2 và nhánh AG2 giữ semantics
  GroupChat tương tự, còn AutoGen v0.4 thiết kế lại theo actor và sự kiện. Bài
  mô tả Microsoft Agent Framework là hướng kế nhiệm AutoGen và Semantic Kernel
  trong bối cảnh RC tháng 2/2026.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/10-group-chat-speaker-selection/docs/en.md
---

## Vấn đề

Đồ thị tĩnh phù hợp luồng biết trước. Trong hội thoại, coder có thể hỏi reviewer, researcher hay writer tùy nhu cầu. Việc vẽ sẵn mọi cạnh có thể làm đồ thị phình. GroupChat để các bên dùng chung tin và chọn lượt theo tình hình.

## Khái niệm

### Cấu trúc

![Hội thoại theo kho tin nhắn chung](assets/10-group-chat-speaker-selection-1.png)

Các tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* xem kho chung, hàm chọn xác định ai nói tiếp ở mỗi lượt.

### Ba kiểu bộ chọn

- **Xoay vòng.** Chu kỳ cố định, tất định, tăng theo N tác nhân. Chủ đề pháp lý vẫn có thể đến lượt coder.
- **LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* chọn.** Mô hình đọc tin gần đây rồi chọn chuyên gia. Có thêm chi phí và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* mỗi lượt. Một số API AutoGen hỗ trợ kiểu chọn này.
- **Tùy chỉnh.** Hàm Python áp quy tắc cần thiết, ví dụ nếu coder vừa nói thì chuyển verifier.

### API ConversableAgent

```
agent = ConversableAgent(
    name="coder",
    system_message="You write Python.",
    llm_config={...},
)
chat = GroupChat(agents=[coder, reviewer, tester], messages=[])
manager = GroupChatManager(groupchat=chat, llm_config={...})
```

Đoạn ví dụ theo API nhóm hội thoại đời cũ. `GroupChatManager` gọi selector sau mỗi lượt và chạy đến khi có điều kiện dừng.

### Điều kiện kết thúc

- Trần số lượt hoặc vòng.
- Sentinel `TERMINATE` do tác nhân phát.
- Verifier nhẹ kiểm mục tiêu sau mỗi lượt.

### Các nhánh phát triển

AutoGen v0.4 đầu năm 2025 viết lại theo mô hình actor hướng sự kiện. AG2 phát triển từ API v0.2 và giữ một đường tương thích GroupChat. Bài gốc ghi AutoGen chuyển sang chế độ bảo trì tháng 2/2026 và Microsoft Agent Framework RC kết hợp hướng phát triển của AutoGen với Semantic Kernel. Ý tưởng GroupChat có trong nhiều nhánh, API cụ thể cần đối chiếu theo phiên bản.

### Khi GroupChat phù hợp

- Hội thoại nổi lên từ nhu cầu theo lượt.
- Tác vụ nhiều vai trò trao đổi hai chiều, ví dụ coder hỏi researcher, researcher hỏi archivist rồi quay lại coder.
- Khảo sát ý tưởng khi chưa xác định hẳn pipeline.

### Khi GroupChat dễ lỗi

- **Yêu cầu tất định.** Bộ chọn LLM có thể cho lượt tiếp khác nhau qua nhiều lần chạy.
- **Xu nịnh dây chuyền.** Tác nhân thiên về bên tự tin nhất. Bổ sung vai trò phản biện hoặc tiêu chí bằng chứng.
- **Ngữ cảnh phình.** Mọi bên đọc toàn tin nên sau khoảng 10 lượt cần cân nhắc chiếu dữ liệu theo vai trò.
- **Một bên chiếm lượt.** Selector chọn lặp một chuyên gia. Đo công bằng lượt và đưa ngưỡng vào quy tắc chọn.

### So GroupChat với supervisor

Trong supervisor, lead lập kế hoạch và chọn worker thực thi. Trong GroupChat, selector dựa trên kho tin chung để chọn trong nhóm ngang hàng. Cả hai dùng bốn thành phần bài 04. GroupChat trong bài dùng kho toàn lịch sử và cho phép bộ chọn LLM.

![GroupChat · chọn người nói theo trạng thái chung](assets/10-group-chat-speaker-selection.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/group-chat-speaker-selection/code/main.py) dựng GroupChat bằng Python chuẩn với coder, reviewer và manager. Demo chạy xoay vòng và chọn mô phỏng theo ngữ cảnh, dừng khi gặp `TERMINATE`. Đầu ra là hội thoại và trace lý do chọn lượt.

```
python3 code/main.py
```

## Áp dụng

[`outputs/skill-groupchat-selector.md`](/api/resources/ai-engineering/multi-agent-and-swarms/group-chat-speaker-selection/outputs/skill-groupchat-selector.md) cấu hình cách chọn và dữ liệu đưa vào bộ chọn, gồm tin gần đây, chuyên môn và số lượt đã nói.

## Đưa vào dự án

- Đặt trần lượt, ví dụ 10–20 cho ca điển hình.
- Theo dõi lượt theo tác nhân và báo mất cân bằng.
- Dùng tín hiệu `TERMINATE` hoặc verifier có quyền kết thúc.
- Sau khoảng 10 tin, xét kho chiếu để giảm token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* từng vai.
- Log đầu vào và lựa chọn của selector khi dùng LLM.

## Bài tập

1. Chạy demo. So transcript của xoay vòng và bộ chọn mô phỏng. Bên nào chiếm lượt?
2. Thêm trần số lượt nói theo tác nhân. Kiểm thay đổi trong transcript.
3. Thêm điều kiện dừng khi đạt mục tiêu. Dừng ngay lúc reviewer trả về `approved`. Đo tần suất điều kiện đó kích hoạt trước giới hạn số vòng.
4. Đọc [tài liệu GroupChat của AutoGen](https://microsoft.github.io/autogen/stable/user-guide/core-user-guide/design-patterns/group-chat.html). Xác định bộ chọn mặc định của `GroupChatManager` hoặc API tương ứng trong phiên bản tài liệu.
5. So GroupChat v0.2 trong AG2 với v0.4 theo sự kiện. Kiến trúc v0.4 tăng khả năng cụ thể nào về thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)*, chịu lỗi hoặc ghép thành phần?

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| GroupChat | Phòng chat tác nhân | Kho tin chung và hàm chọn lượt |
| Speaker selection | Chọn người nói | Dùng xoay vòng, LLM hoặc tùy chỉnh |
| GroupChatManager | Chủ trì | Thành phần quản lý lượt trong API ví dụ |
| ConversableAgent | Agent trao đổi tin | Lớp nhận và gửi tin trong dòng API tương ứng |
| Termination token | Tín hiệu dừng | Sentinel như `TERMINATE` |
| Hot speaker | Agent chiếm lượt | Bộ chọn thiên về cùng một bên |
| Context bloat | Ngữ cảnh phình | Lịch sử đưa vào mỗi tác nhân tăng theo lượt |
| Projection | Phần chiếu theo vai | Chọn phần kho cần đưa cho tác nhân |

## Đọc thêm

- Triển khai tham chiếu cho GroupChat. [AutoGen group chat docs](https://microsoft.github.io/autogen/stable/user-guide/core-user-guide/design-patterns/group-chat.html)
- Nhánh cộng đồng tiếp nối AutoGen v0.2. [AG2 repo](https://github.com/ag2ai/ag2)
- Framework kế nhiệm, bản RC tháng 2/2026. [Microsoft Agent Framework docs](https://learn.microsoft.com/en-us/agent-framework/)
- Chi tiết chuyển sang actor hướng sự kiện. [AutoGen v0.4 release notes](https://microsoft.github.io/autogen/stable/)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/parallel-swarm-networks) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/handoffs-and-routines)
