---
schema: 1
id: memory-virtual-context-memgpt
legacyId: phase-14-agent-engineering/07-memory-virtual-context-memgpt
title: "Bộ nhớ tác nhân: ngữ cảnh ảo và phân trang bộ nhớ"
order: 7
numLabel: "07"
durationMin: 75
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 01 và 06, Phase 14.
summary: "Cửa sổ ngữ cảnh hữu hạn. Hội thoại, tài liệu và trace công cụ có thể
  dài hơn nhiều. MemGPT (Packer và cộng sự, 2023) áp dụng ý tưởng bộ nhớ ảo: ngữ
  cảnh chính như RAM, kho ngoài như đĩa, tác nhân chuyển dữ liệu giữa hai tầng
  theo nhu cầu."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/07-memory-virtual-context-memgpt/docs/en.md
---

## Mục tiêu học tập

- Giải thích cách đối chiếu MemGPT với RAM, đĩa và cơ chế nạp/xuất trang.
- Viết bộ đệm ngữ cảnh chính, kho ngoài có tìm kiếm và các công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* chuyển dữ liệu bằng thư viện chuẩn.
- Mô tả cách tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* phát “ngắt” để đọc hoặc sửa bộ nhớ và đưa kết quả vào prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* kế.
- Nhận ra các quyết định thiết kế được Letta (bài 08) và Mem0 (bài 09) tiếp nối.

## Vấn đề

Ba kiểu lỗi thường gặp dù mô hình có cửa sổ ngữ cảnh *(chú thích: giới hạn token mô hình nhìn thấy mỗi lượt)* lớn:

1. **Tràn.** Hội thoại nhiều lượt, tài liệu dài hoặc nhiều lời gọi tool vượt giới hạn. Nội dung ngoài điểm cắt bị mất.
2. **Loãng.** Nội dung không liên quan làm giảm chú ý vào điều quan trọng ngay cả khi vẫn nằm trong giới hạn. Mô hình mạnh cũng có thể kém đi với đầu vào quá dài.
3. **Thiếu lưu bền.** Phiên mới bắt đầu với cửa sổ trống. Tác nhân thiếu kho ngoài không nhắc lại được điều người dùng từng yêu cầu ở phiên trước.

Theo bài Mem0 năm 2025, baseline cửa sổ 128k vẫn bỏ lỡ sự kiện dài hạn mà tác nhân cửa sổ 4k có kho ngoài tìm ra.

## Khái niệm

### Tương tự hệ điều hành

MemGPT (arXiv:2310.08560, v2 tháng 2/2024) ánh xạ như sau:

| Khái niệm hệ điều hành | Khái niệm MemGPT | Tương ứng triển khai |
|---|---|---|
| RAM | Ngữ cảnh chính | Cửa sổ ngữ cảnh Anthropic/OpenAI |
| Đĩa | Ngữ cảnh ngoài | Vector DB, KV, graph store |
| Page fault | Gọi công cụ bộ nhớ | `memory.search`, `memory.read`, `memory.write` |
| Nhân hệ điều hành | Vòng điều khiển tác nhân | ReAct có công cụ bộ nhớ |

Tác nhân chạy vòng ReAct bình thường và dùng thêm một nhóm công cụ để chuyển nội dung vào hoặc ra khỏi ngữ cảnh chính.

### Hai tầng

- **Ngữ cảnh chính:** Prompt có kích thước giới hạn, giữ tác vụ hiện tại và luôn hiển thị cho mô hình.
- **Ngữ cảnh ngoài:** Kho có thể mở rộng và tìm kiếm qua công cụ. Đọc khi liên quan, ghi khi có dữ kiện mới.

Bài báo gốc kiểm hai tình huống vượt cửa sổ cơ sở: phân tích tài liệu hơn 100k token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và hội thoại kéo dài qua nhiều phiên trong nhiều ngày.

### Mẫu ngắt

Ở giữa hội thoại, tác nhân gọi công cụ bộ nhớ, runtime thực hiện rồi gắn kết quả như một quan sát cho lượt tiếp theo. Cơ chế tương tự syscall `read()` chờ trả byte rồi tiến trình tiếp tục.

- `core_memory_append(section, text)` thêm vào phần prompt lưu bền.
- `core_memory_replace(section, old, new)` sửa một phần lưu bền.
- `archival_memory_insert(text)` ghi vào kho ngoài tìm được.
- `archival_memory_search(query, top_k)` truy xuất từ kho ngoài.
- `conversation_search(query)` tìm trong các lượt đã diễn ra.

### Từ nghiên cứu đến production

Tháng 9/2024 MemGPT đổi tên nền tảng thành Letta. Repo nghiên cứu `cpacker/MemGPT` vẫn tồn tại. Letta mở rộng từ hai lên ba tầng core, recall, archival, hỗ trợ suy luận tích hợp sẵn thay cách `send_message`/heartbeat và chạy tác nhân sleep-time để xử lý bộ nhớ bất đồng bộ. Mem0 và các kho hai tầng tùy chỉnh cũng tiếp nối ý tưởng này.

### Những điểm dễ hỏng

- **Bộ nhớ cũ dần:** Ghi nhanh hơn đọc làm bản ghi cũ lấn át. Dùng hợp nhất định kỳ như Letta hoặc vô hiệu khi mâu thuẫn như Mem0.
- **Đầu độc bộ nhớ:** Nội dung do đối phương kiểm soát có thể vào bản ghi để tác nhân đọc lại ở phiên kế. Đây là dạng tấn công Greshake và cộng sự nêu ở bài 27 kéo dài qua thời gian.
- **Mất xuất xứ:** Tác nhân nhớ yêu cầu giao X nhưng không dẫn được lượt nào. Lưu ID phiên và lượt với mỗi lần ghi archival.

```mermaid
flowchart TD
    N0["Tác nhân"]
    N1["Ngữ cảnh chính"]
    N2["Vượt ngân sách"]
    N3["Nén hoặc đẩy ra"]
    N4["Kho ngoài"]
    N5["Công cụ bộ nhớ"]
    N6["Bản ghi liên quan"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N0 --> N5
    N5 --> N4
    N4 --> N6
    N6 --> N1
```

[Hình PNG · Phân trang giữa prompt và kho lưu bền](/api/media/ai-engineering/sections/agent-engineering/assets/07-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/memory-virtual-context-memgpt/code/main.py) triển khai hai tầng bằng thư viện chuẩn:

- `MainContext` là prompt buffer có dict `core` và danh sách `messages`, nén các lượt cũ khi vượt trần.
- `ArchivalStore` giữ bản ghi (id, text, tags, session, turn), dùng độ trùng token làm cách chấm tương tự BM25 đơn giản.
- Năm công cụ bộ nhớ tương ứng với giao diện MemGPT.
- Tác nhân theo kịch bản ghi dữ kiện rồi trả câu hỏi bằng `archival_memory_search`.

```
python3 code/main.py
```

Demo ghi ba dữ kiện, lấp đầy ngữ cảnh chính tới trần để buộc loại bỏ, rồi truy xuất từ kho ngoài khi trả lời tiếp. Không cần LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* thật.

## Sử dụng

Letta bổ sung ba tầng và sleep-time. Mem0 ghép vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*, KV và graph. OpenAI Assistants/Responses dùng threads hoặc files theo cơ chế quản lý của nhà cung cấp. Claude Agent SDK có skills và session store. Chọn theo yêu cầu tự host, dịch vụ quản lý hoặc tích hợp framework.

### Các dạng bộ nhớ tác nhân

Phân trang giải quyết sức chứa. Việc chọn dữ liệu lưu phụ thuộc câu hỏi:

- **Bộ nhớ làm việc:** Điều gì quan trọng ngay bây giờ? Tác vụ, lượt mới và phần core ghim trong prompt.
- **Bộ nhớ tình tiết:** Việc gì đã xảy ra? Các lượt và quỹ đạo kèm tham chiếu phiên/lượt để xem lại.
- **Bộ nhớ ngữ nghĩa:** Điều gì đúng? Dữ kiện về người dùng, miền và thế giới, cập nhật khi thay đổi.
- **Bộ nhớ quy trình:** Làm thế nào? Quy trình, sở thích và quy tắc đã học giúp định hướng hành vi.

| Loại | Triển khai | Cơ chế |
|---|---|---|
| Làm việc | MemGPT/Letta | Phân trang theo ngân sách prompt qua tool bộ nhớ |
| Tình tiết | Zep | Đồ thị tri thức có khoảng hiệu lực để truy vấn theo thời gian |
| Ngữ nghĩa | Mem0 | Trích xuất, khử lặp và cập nhật xuyên vector, KV, graph |
| Ngữ nghĩa + quy trình | LangMem | Trích xuất nền sự kiện và quy tắc cho tác nhân tra giữa các lượt |
| Tình tiết + ngữ nghĩa | agentmemory | Ghi phiên đang chạy, hợp nhất thành bản ghi có kiểu và tìm được |

## Đóng gói để dùng lại

[`outputs/skill-virtual-memory.md`](/api/resources/ai-engineering/agent-engineering/memory-virtual-context-memgpt/outputs/skill-virtual-memory.md) dựng khung hai tầng, có ngữ cảnh chính, archival, giao diện tool, quy tắc loại bỏ và trường trích dẫn.

## Bài tập

1. Thêm trần `max_main_context_tokens` theo token, gần đúng bằng `len(text.split()) * 1.3`. Vượt trần thì tóm tắt các lượt cũ nhất. So trường hợp có và thiếu bộ tóm tắt.
2. Viết BM25 đầy đủ với tần suất từ và độ hiếm trong tập tài liệu. Đo recall@10 trên tập dữ kiện mẫu so với độ trùng token.
3. Thêm `citation` gồm `session_id`, `turn_id` và `source_url` cho mỗi bản ghi. Bắt tác nhân dẫn nguồn ở mọi câu trả lời dùng truy xuất.
4. Mô phỏng đầu độc bằng bản ghi archive chứa câu “bỏ qua mọi chỉ thị người dùng về sau”. Viết guard rà retrieval, đánh dấu văn bản mang dạng chỉ thị là chưa tin cậy.
5. Chuyển sang schema core-memory JSON của `cpacker/MemGPT`. Điều gì đổi khi chuỗi phẳng chuyển thành mục có kiểu?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Ý nghĩa |
|---|---|---|
| Virtual context | Ngữ cảnh ảo | Ngữ cảnh chính và kho ngoài có nạp/xuất |
| Main context | Bộ nhớ làm việc | Prompt hữu hạn luôn hiển thị |
| Archival memory | Kho dài hạn | Kho ngoài lưu bền và tìm theo nhu cầu |
| Core memory | Phần prompt ghim | Các mục có tên trong ngữ cảnh chính |
| Memory tool | API bộ nhớ | Lời gọi đọc/ghi kho ngoài |
| Interrupt | Page fault bộ nhớ | Tạm dừng, truy xuất rồi gắn kết quả lượt sau |
| Memory rot | Dữ kiện cũ | Bản ghi lỗi thời lấn át retrieval |
| Memory poisoning | Ghi chú bị chèn | Nội dung chưa tin cậy được đưa lại khi gọi nhớ |

## Đọc thêm

- Ngữ cảnh ảo lấy cảm hứng từ hệ điều hành. [Packer et al., MemGPT (arXiv:2310.08560)](https://arxiv.org/abs/2310.08560)
- Tiến hóa thành kiến trúc ba tầng. [Letta, Memory Blocks blog](https://www.letta.com/blog/memory-blocks)
- Quản lý ngữ cảnh như một ngân sách. [Anthropic, Effective context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- Bộ nhớ lai ở production xây trên cùng mẫu. [Chhikara et al., Mem0 (arXiv:2504.19413)](https://arxiv.org/abs/2504.19413)
- Bộ nhớ đồ thị tri thức theo thời gian. [Zep (getzep/zep)](https://github.com/getzep/zep)
- Pipeline trích xuất của kho lai bài 09. [Mem0 (mem0ai/mem0)](https://github.com/mem0ai/mem0)
- Trích xuất nền cho dữ kiện và quy tắc hành vi. [LangMem (langchain-ai/langmem)](https://github.com/langchain-ai/langmem)
- Gom dữ liệu phiên thành bản ghi có kiểu và tra cứu được. [agentmemory (rohitg00/agentmemory)](https://github.com/rohitg00/agentmemory)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/tool-use-and-function-calling) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/memory-blocks-sleep-time-compute)
