---
schema: 1
id: shared-memory-blackboard
legacyId: phase-16-multi-agent-and-swarms/13-shared-memory-blackboard
title: Bộ nhớ chung và mẫu blackboard
order: 13
numLabel: "13"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn, `threading`)
prereq: Phase 16 · 04 (Bốn thành phần), Phase 16 · 09 (Swarm).
summary: Các hệ đa tác nhân dùng kho tin nhắn mà ai cũng đọc, như GroupChat,
  hoặc blackboard đăng ký theo chủ đề, như CA-MCP và Matrix. Đây là phần lưu
  trạng thái của mô hình tối giản. Một lỗi điển hình là đầu độc bộ nhớ. Một tác
  nhân ghi dữ kiện sai, các tác nhân sau dùng như đã kiểm, và chất lượng giảm âm
  thầm. Bài dựng cả hai kiểu bằng thư viện chuẩn rồi so cơ chế bảo vệ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/13-shared-memory-blackboard/docs/en.md
---

## Vấn đề

Hệ cần chỗ chia sẻ dữ kiện. Truyền mọi thứ bằng tin riêng tạo nhiều bản sao. Log toàn cục tăng vô hạn và dễ lan dữ kiện sai. Phần chiếu theo vai trò tiết kiệm ngữ cảnh nhưng cần schema.

Nếu tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* ghi ảo giác vào bộ nhớ chung, các tác nhân sau có thể xây nhiều bước suy luận trên nó. Khi người dùng phát hiện, căn nguyên nằm ở một tin cũ. Bài gọi đây là đầu độc bộ nhớ và liên hệ nhóm lỗi phối hợp trong MAST. Nguồn gốc dữ kiện và verifier độc lập giúp phát hiện.

## Khái niệm

### Hai topology chính

**Kho tin nhắn toàn phần.** Mỗi tác nhân xem toàn tin. GroupChat và MetaGPT là ví dụ. Dễ kiểm, nhưng sau khoảng 10 tác nhân theo mốc kinh nghiệm trong bài, ngữ cảnh có thể bị lấp bởi việc của bên khác.

![Kho thông điệp chung](assets/13-shared-memory-blackboard-1.png)

**Blackboard theo đăng ký.** Tác nhân đăng ký chủ đề và chỉ nhận thông điệp được định tuyến liên quan. CA-MCP (arXiv:2601.11595) và Matrix (arXiv:2511.21686) minh họa dạng này. Thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* tốt hơn khi schema đăng ký có ranh giới rõ.

| Chủ đề | Bên phát | Bên đăng ký |
| --- | --- | --- |
| `prices` | Tác nhân A | Tác nhân D |
| `orders` | Tác nhân B | Tác nhân E |
| `alerts` | Tác nhân C | Tác nhân F |

### Khi mỗi cách hữu ích

- **Kho toàn phần.** Nhóm nhỏ dưới khoảng 10, vai trò khác nhau, hội thoại ngắn. Dễ xem ai đã nói gì.
- **Blackboard.** Nhiều worker cùng loại, thời gian dài, có thể lọc thông điệp để giảm token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và nhiễu ngữ cảnh.

Production có thể dùng kho nhỏ ở tầng lập kế hoạch và blackboard cho nhiều worker bên dưới.

### Một kịch bản đầu độc bộ nhớ

1. Retriever A đọc trang rồi ghi “nghiên cứu báo độ chính xác tăng 42%”.
2. Trang gốc nói 4,2%. A ghi nhầm dấu thập phân.
3. Summarizer B đọc kho rồi tóm tắt “tăng mạnh 42%, nguồn A”.
4. Analyst C dùng bản tóm tắt để đề xuất áp dụng.
5. Báo cáo cuối trích 42% dù nguồn chưa từng nêu như vậy.

Pipeline vẫn chạy và không có test báo lỗi. Dữ kiện sai đi qua ngữ cảnh của các bên nhờ kho chung.

### Vì sao cấu trúc cho lỗi lan

Nếu các bên đọc lại nguồn độc lập, chúng có cơ hội bắt sai khác. Kho chung thiếu ràng buộc dễ biến ngữ cảnh của một bên thành tiền đề của mọi bên. Ba biện pháp:

1. **Ghi nguồn gốc mỗi lần ghi.** Lưu người ghi, thời gian, prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* tham chiếu và nguồn đã dùng để bên đọc đánh giá độ tin cậy.
2. **Quản lý phiên bản theo kiểu chỉ nối thêm.** Bản sửa là mục mới thay thế mục cũ, giữ audit.
3. **Verifier chỉ đọc.** Cho một vai trò lấy mẫu mục, đọc lại nguồn gốc và báo mâu thuẫn. Phán quyết ra kênh riêng, tránh trở thành yếu tố làm nhiễm chính kho đang được kiểm.

### Tiền lệ blackboard của Hayes-Roth (1985)

Hayes-Roth mô tả các Knowledge Source chuyên trách quan sát bảng chung, đóng góp lời giải từng phần và kích hoạt nguồn khác. CA-MCP và Matrix áp dụng dạng tương tự với LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* và dữ liệu JSON. Tài liệu trước LLM đã nghiên cứu tranh chấp ghi, điều khiển theo cơ hội và nhất quán.

### Phần chiếu và toàn bộ kho

Blackboard có thể cấp cùng phần dữ liệu theo chủ đề cho mọi bên đăng ký. Chiếu theo tác nhân cho phép mỗi vai trò nhận phần riêng. Có thể dùng state schema và reducer của LangGraph để thiết kế cách đọc và hợp nhất thay đổi. Cần quy định schema thay cho quy tắc lặp lại trong prompt.

### Xử lý tranh chấp ghi

- **Một bên ghi tuần tự.** Coordinator sắp thứ tự mọi lần ghi. Đơn giản và có thể thành nút thắt.
- **Khóa lạc quan theo phiên bản.** Lần ghi chỉ thành công nếu phiên bản còn khớp. Nếu lệch, đọc lại rồi thử.
- **Phân vùng chủ đề.** Mỗi bên sở hữu chủ đề khác, giảm tranh chấp nếu biên phân vùng hợp lý.

Bài gốc xem ghi tuần tự là mặc định phổ biến vì lượt LLM đủ chậm để giảm khả năng ghi đồng thời.

### Verifier ngoài quyền ghi

Cho verifier đọc kho và kiểm nguồn độc lập. Verifier chỉ ghi được ra kênh xác minh riêng, kết quả chuyển tới người phụ trách hoặc bên ra quyết định khác. Nếu cần ghi nhãn vào bản ghi, thực hiện qua lớp có quyền chuyên biệt, có log. Cách phân quyền này giảm vòng lặp trong đó kho đã nhiễm tác động verifier rồi verifier ghi thêm dữ kiện nhiễm.

![Bộ nhớ dùng chung · lan truyền lỗi và kiểm chứng](assets/13-shared-memory-blackboard.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/shared-memory-blackboard/code/main.py) triển khai hai kho, ca đầu độc giả và metadata nguồn gốc.

- `MessagePool` là log chỉ nối thêm, an toàn luồng và đọc toàn bộ.
- `Blackboard` phát thông điệp theo chủ đề đã đăng ký.
- `ProvenanceEntry` ghi writer, timestamp, prompt_hash và source_uri.
- Kịch bản ba tác nhân mô phỏng lỗi dấu thập phân.
- Hàm verifier đối chiếu kho với nguồn giả cục bộ.

```
python3 code/main.py
```

Lượt đầu cho 42% lan đến khuyến nghị. Lượt hai phát hiện một điểm lệch, driver gắn cờ cho mục retriever. Demo vẫn in tóm tắt và khuyến nghị cũ, để bên đọc biết cần bỏ kết luận đã phụ thuộc vào dữ kiện bị gắn cờ. Quy trình thu hồi đầy đủ là việc cần triển khai thêm nếu áp vào production.

## Áp dụng

[`outputs/skill-memory-auditor.md`](/api/resources/ai-engineering/multi-agent-and-swarms/shared-memory-blackboard/outputs/skill-memory-auditor.md) review nguồn gốc, phiên bản và phân quyền verifier.

## Đưa vào dự án

- Ghi `(writer, timestamp, prompt_hash, tool_calls_cited, source_uri)`.
- Nối mục sửa mới có tham chiếu mục đã bị thay thế.
- Có verifier chỉ đọc với quyền đọc nguồn độc lập.
- Đưa cảnh báo sang kênh tách khỏi nội dung được xem như dữ kiện.
- Theo dõi tỷ lệ mục thay thế. Tỷ lệ tăng là tín hiệu sớm để điều tra.

## Bài tập

1. Chạy demo. Kiểm dữ kiện sai lan ở lượt đầu và bị gắn cờ ở lượt hai.
2. Cho tác nhân B tạo sai kích thước dữ liệu. Mở rộng phép kiểm để bắt cả hai lỗi mà không phụ thuộc từng chuỗi cụ thể.
3. Thay kho thông điệp toàn phần bằng blackboard chia ba chủ đề `prices`, `summaries` và `analyses`. Cách phân vùng này cản trở kịch bản đầu độc nào? Kịch bản nào vẫn xảy ra?
4. Đọc Hayes-Roth (1985), *A Blackboard Architecture for Control*. Tìm hai mẫu điều khiển chưa bàn trong bài mà các hệ năm 2026 có thể áp dụng.
5. Đọc CA-MCP (arXiv:2601.11595). Ánh xạ Shared Context Store sang lớp `MessagePool` hoặc `Blackboard` trong [`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/shared-memory-blackboard/code/main.py). CA-MCP bổ sung thành phần nền tảng nào?

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Message pool | Kho tin nhắn chung | Log chỉ nối thêm, ai cũng đọc được |
| Blackboard | Workspace chung | Pub/sub theo chủ đề, chỉ cấp phần đã đăng ký |
| Provenance | Nguồn gốc | Metadata về bên ghi, lúc ghi, prompt và nguồn |
| Memory poisoning | Nhiễm dữ kiện sai | Lỗi vào kho rồi được tác nhân sau dùng như sự thật |
| Append-only | Chỉ nối thêm | Bổ sung bản sửa tham chiếu mục cũ để giữ audit |
| Unwritable verifier | Verifier ngoài quyền ghi | Đọc dữ kiện và kiểm nguồn độc lập, gửi cờ ra kênh riêng |
| Projection | Phần chiếu | Phần nhìn từ trạng thái chung theo tác nhân |
| Knowledge Source | Chuyên gia đóng góp | Thuật ngữ Hayes-Roth cho bên tham gia blackboard |

## Đọc thêm

- Phân loại MAST, với đầu độc bộ nhớ là một dạng lỗi phối hợp. [Cemri et al. — Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657)
- Kho ngữ cảnh chung cho nhiều server MCP phối hợp. [CA-MCP — Context-Aware Multi-Server MCP](https://arxiv.org/abs/2601.11595)
- Blackboard trên hàng đợi với điều phối phân tán. [Matrix — decentralized multi-agent framework](https://arxiv.org/abs/2511.21686)
- Chiếu trạng thái theo từng tác nhân. [LangGraph state and reducers](https://docs.langchain.com/oss/python/langgraph/workflows-agents)
- Truy xuất nguồn gốc và kiểm chứng trong triển khai thực tế. [Anthropic — How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/a2a-protocol) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/consensus-and-bft)
