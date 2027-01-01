---
schema: 1
id: memory-blocks-sleep-time-compute
legacyId: phase-14-agent-engineering/08-memory-blocks-sleep-time-compute
title: Khối bộ nhớ và xử lý trong thời gian rảnh
order: 8
numLabel: "08"
durationMin: 75
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 07, Phase 14.
summary: Mô hình có thể sửa trực tiếp từng khối bộ nhớ chức năng. Tác nhân
  sleep-time hợp nhất bộ nhớ bất đồng bộ khi tác nhân chính rảnh. Hai ý tưởng
  giúp mở rộng bộ nhớ qua nhiều hội thoại.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/08-memory-blocks-sleep-time-compute/docs/en.md
---

## Mục tiêu học tập

- Nêu vai trò ba tầng core, recall và archival của Letta.
- Giải thích Human block, Persona block và khối do người dùng khai báo có kiểu.
- Mô tả sleep-time compute, vì sao tách khỏi luồng tính độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* và có thể dùng mô hình mạnh hơn.
- Viết vòng lặp mẫu hai tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))*, trong đó một bên phục vụ phản hồi và bên kia hợp nhất các khối giữa các lượt.

## Vấn đề

MemGPT đã xử lý luồng bộ nhớ ảo. Vận hành thực tế còn ba vấn đề:

1. **Độ trễ:** Nếu phải cắt bớt, tóm tắt hay hòa giải bộ nhớ khi người dùng đang đợi, các lượt chậm nhất càng kéo dài.
2. **Dữ kiện cũ:** Ghi chồng chất, nội dung đã mâu thuẫn vẫn còn và lấn át retrieval.
3. **Mất cấu trúc:** Kho phẳng không biểu diễn được Human và Persona luôn nằm trong prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, còn Task thay theo phiên.

Letta là tên nền tảng từ năm 2024, còn mẫu trong bài báo giữ tên MemGPT. Letta V1 là đợt làm mới sau đó. Block biểu diễn cấu trúc tường minh, tác nhân nền phụ trách hợp nhất.

## Khái niệm

### Ba tầng

| Tầng | Phạm vi | Vị trí | Ai ghi |
|---|---|---|---|
| Core | Luôn hiển thị | Trong prompt chính | Tool của tác nhân và lần cập nhật nền |
| Recall | Lịch sử hội thoại | Truy xuất được | Ghi từng lượt tự động |
| Archival | Dữ kiện chung | Vector, KV và graph | Tool hoặc lần ingest nền |

Core tiếp nối MemGPT core. Recall giữ cả phần hội thoại bị đẩy khỏi prompt. Archival là kho ngoài dùng theo nhu cầu.

### Các khối bộ nhớ

Block là phần lưu bền, có kiểu và sửa được trong core. MemGPT định nghĩa Human block lưu tên, vai trò, sở thích và mục tiêu của người dùng, Persona block lưu danh tính, giọng điệu và ràng buộc tác nhân. Letta hỗ trợ khối tùy chỉnh như `Task` cho mục tiêu, `Project` cho dữ kiện codebase và `Safety` cho ràng buộc cứng.

Mỗi khối có `id`, `label`, `value`, `limit` tính bằng ký tự và `description` giúp mô hình hiểu khi nào chỉnh sửa. Tool gồm `block_append(label, text)`, `block_replace(label, old, new)`, `block_read(label)` và `block_summarize(label)`, dùng khi sắp chạm trần.

### Xử lý trong thời gian rảnh

Letta đưa tác nhân thứ hai chạy nền để đọc transcript và ngữ cảnh codebase, ghi `learned_context` vào block chung, hợp nhất hoặc vô hiệu bản ghi archive.

- Tác nhân chính không phải đợi công việc bộ nhớ trước khi trả lời.
- Tác nhân nền có thể dùng mô hình tốn kém và chậm hơn vì rời luồng chính.
- Khử trùng, tóm tắt và vô hiệu dữ kiện mâu thuẫn vào lúc người dùng không chờ.

Điều này tương tự việc làm tác vụ trước, sau đó mới củng cố bài học vào bộ nhớ dài hạn.

### Suy luận tích hợp sẵn

Letta V1 (`letta_v1_agent`) chuyển từ `send_message`/heartbeat và token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* `Thought:` inline sang suy luận sẵn trong mô hình. OpenAI Responses API và Anthropic Messages API hỗ trợ dữ liệu suy luận qua trường riêng truyền tiếp giữa các lượt. Vòng ReAct vẫn giữ cấu trúc. Trace phản ánh dữ liệu có cấu trúc của API và runtime.

### Những điểm dễ hỏng

- **Block phình ra:** `block_append` liên tục chạm trần. Tóm tắt trước lượt ghi làm vượt giới hạn.
- **Drift âm thầm:** Tác nhân nền ghi lại khối mà tác nhân chính không biết. Ghim phiên bản và hiện diff trong trace.
- **Hợp nhất bị đầu độc:** Dữ liệu đối phương kiểm soát có thể đi vào core qua tác nhân nền. Áp ranh giới bài 27 cho luồng này.

```mermaid
flowchart TD
    N0["Người dùng"]
    N1["Tác nhân chính"]
    N2["Phản hồi"]
    N3["Lịch sử recall"]
    N4["Tác nhân nền"]
    N5["Hợp nhất và cập nhật"]
    N6["Vô hiệu ghi chú cũ"]
    N7["Archival"]
    N8["Khối core dùng chung"]
    N0 --> N1
    N1 --> N2
    N1 --> N3
    N3 --> N4
    N4 --> N5
    N4 --> N6
    N6 --> N7
    N5 --> N8
    N8 --> N1
```

[Hình PNG · Khối core được hợp nhất ngoài luồng trả lời](/api/media/ai-engineering/sections/agent-engineering/assets/08-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/memory-blocks-sleep-time-compute/code/main.py) có `Block` với các trường nêu trên, `BlockStore` cho CRUD và `near_limit(label)`, `PrimaryAgent` phục vụ lượt trả lời và `SleepTimeAgent` hợp nhất giữa các lượt. Trace có ba lượt, các lượt ghi và một lần chạy nền để tóm tắt cùng vô hiệu một dữ kiện cũ.

```
python3 code/main.py
```

Transcript thể hiện các lượt chính tạo ghi thô nhanh, lượt nền nén và dọn dữ liệu.

## Sử dụng

Letta có tự host và đám mây quản lý. Claude Agent SDK skills có hình dạng tương tự một khối tri thức có tên, phiên bản và nạp theo nhu cầu. Nếu tự dựng backend, có thể bám hợp đồng API Letta để dễ di chuyển.

## Đóng gói để dùng lại

[`outputs/skill-memory-blocks.md`](/api/resources/ai-engineering/agent-engineering/memory-blocks-sleep-time-compute/outputs/skill-memory-blocks.md) sinh hệ thống block dạng Letta với hook sleep-time, quy tắc an toàn và trường dẫn nguồn.

## Bài tập

1. Thêm `block_summarize` thay giá trị bằng bản tóm tắt khi `near_limit` đúng. Ngưỡng nào giảm đồng thời số lần tóm tắt và tràn block?
2. Khử lặp archival khi hai bản ghi trùng hơn 90% token. Chạy chỉ ở lượt nền.
3. Quản lý phiên bản block. Mỗi lần ghi lưu giá trị cũ và diff. Thêm `block_history(label)` để xem vì sao tác nhân quên X.
4. Xem tác nhân nền như bên ghi chưa tin cậy. Khi sửa Persona hoặc Safety, cần tác nhân thứ hai duyệt trước khi commit.
5. Chuyển ví dụ sang Letta API `letta_v1_agent`. Xem schema block và dạng trace suy luận tích hợp sẵn khác ở đâu.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Ý nghĩa |
|---|---|---|
| Memory block | Mục prompt sửa được | Phần core có kiểu và lưu bền |
| Human block | Bộ nhớ người dùng | Dữ kiện người dùng ghim vào core |
| Persona block | Danh tính tác nhân | Nhận dạng, giọng điệu, ràng buộc ở core |
| Sleep-time compute | Công việc bộ nhớ nền | Tác nhân khác hợp nhất ngoài luồng chính |
| Core / Recall / Archival | Ba tầng | Luôn thấy, hội thoại và kho ngoài |
| Block limit | Trần block | Giới hạn ký tự làm phát sinh nhu cầu tóm tắt |
| Native reasoning | Kênh suy luận | Dữ liệu suy luận được API hỗ trợ |
| Learned context | Đầu ra tác nhân nền | Dữ kiện ghi vào block dùng chung |

## Đọc thêm

- Mẫu khối bộ nhớ. [Letta, Memory Blocks blog](https://www.letta.com/blog/memory-blocks)
- Hợp nhất bất đồng bộ. [Letta, Sleep-time Compute blog](https://www.letta.com/blog/sleep-time-compute)
- Đổi sang suy luận tích hợp. [Letta, Rearchitecting the Agent Loop](https://www.letta.com/blog/letta-v1-agent)
- Công trình nguồn. [Packer et al., MemGPT (arXiv:2310.08560)](https://arxiv.org/abs/2310.08560)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/memory-virtual-context-memgpt) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/hybrid-memory-mem0)
