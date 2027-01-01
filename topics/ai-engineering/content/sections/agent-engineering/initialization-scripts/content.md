---
schema: 1
id: initialization-scripts
legacyId: phase-14-agent-engineering/35-initialization-scripts
title: Script khởi tạo cho agent
order: 35
numLabel: "35"
durationMin: 45
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 32 (Workbench tối thiểu), Phase 14 · 34 (Bộ nhớ trong repo).
summary: Mỗi phiên bắt đầu từ đầu đều tốn công thiết lập. Agent đọc lại các tệp,
  thử lại các phép kiểm tra và tìm lại các đường dẫn. Script khởi tạo thực hiện
  công việc đó một lần rồi lưu kết quả vào trạng thái.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/35-initialization-scripts/docs/en.md
---

## Mục tiêu học tập

- Nhận diện công việc agent có thể dùng lại giữa các phiên.
- Viết script khởi tạo tất định để kiểm tra runtime, phụ thuộc và tình trạng của repo.
- Lưu kết quả để agent đọc lại ở đầu phiên.
- Khi khởi tạo lỗi, dừng sớm và báo lỗi rõ ràng tại một nơi.

## Vấn đề

Khi mở phiên, agent đoán phiên bản Python và lệnh kiểm thử, liệt kê thư mục gốc năm lần để tìm điểm vào, thử import gói chưa cài rồi hỏi người dùng tệp cấu hình nằm ở đâu. Đến lúc sửa mã, agent đã dùng 10.000 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* cho công việc thiết lập có thể gom vào một script.

Chạy script khởi tạo trước mọi thao tác của agent. Script ghi `init_report.json` để agent đọc khi bắt đầu.

## Khái niệm

```mermaid
flowchart TD
    N0["Bắt đầu phiên"]
    N1["init_agent.py"]
    N2["Probes runtime và repo"]
    N3["init_report.json"]
    N4["Kết quả"]
    N5["Đủ điều kiện"]
    N6["Vòng tác nhân"]
    N7["Lỗi chặn"]
    N8["Báo cho người phụ trách"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N4 --> N5
    N5 --> N6
    N4 --> N7
    N7 --> N8
```

[Hình PNG · Khởi động với preflight có báo cáo](/api/media/ai-engineering/sections/agent-engineering/assets/35-00.png)

### Những gì script khởi tạo kiểm tra

| Hạng mục | Tác dụng |
|---|---|
| Phiên bản runtime | Phát hiện sai phiên bản Python hoặc Node trước khi phát sinh lỗi khó thấy |
| Phụ thuộc đã cài | Phát hiện sớm gói thiếu với chi phí thấp hơn khoảng mười lần |
| Lệnh kiểm thử | Xác định agent có cách kiểm chứng hay workbench đang thiếu cấu hình |
| Đường dẫn trong repo | Phân giải đường dẫn một lần và cố định kết quả vì đường dẫn viết cứng dễ lỗi thời |
| Biến môi trường | Phát hiện biến bắt buộc như `OPENAI_API_KEY` bị thiếu trước khi chạy |
| Độ mới của trạng thái và bảng công việc | Nhận diện dữ liệu sót lại sau khi phiên trước gặp sự cố |
| Commit tốt gần nhất | Làm mốc cho bản diff bàn giao cuối phiên |

### Dừng sớm và báo lỗi tập trung

Khi phép kiểm tra thất bại, dừng phiên và báo người vận hành. Mục đích của khởi tạo là chặn phiên khi workbench chưa sẵn sàng.

### Tính lũy đẳng

Chạy script hai lần liên tiếp. Kết quả lần thứ hai chỉ đổi dấu thời gian. Tính lũy đẳng cho phép gắn script vào CI, hook hoặc lệnh slash trước tác vụ.

### Khởi tạo và quy tắc đầu phiên

Quy tắc ở bài 33 mô tả điều kiện để hành động. Script khởi tạo chuẩn bị thông tin cần thiết để kiểm tra điều kiện đó. Quy tắc cần có phép kiểm cụ thể và script cần biết điều kiện nào quyết định có được bắt đầu phiên hay không.

```mermaid
flowchart TD
    N0["Môi trường và dependency"]
    N1["Kiểm preflight"]
    N2["Lệnh test và đường dẫn"]
    N3["State, board và mốc LKG"]
    N4["Báo cáo dạng máy đọc"]
    N5["Cho chạy hay dừng"]
    N0 --> N1
    N2 --> N1
    N3 --> N1
    N1 --> N4
    N4 --> N5
```

[Hình PNG · Các lớp kiểm trước khi khởi động tác nhân](/api/media/ai-engineering/sections/agent-engineering/assets/35-01.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/initialization-scripts/code/main.py) triển khai `init_agent.py` với năm phép kiểm tra gồm phiên bản Python, các phụ thuộc qua `importlib.util.find_spec`, khả năng phân giải lệnh kiểm thử, biến môi trường bắt buộc và độ mới của tệp trạng thái. Mỗi phép kiểm trả về `(name, status, detail)`. Script ghi toàn bộ kết quả vào `init_report.json` và thoát mã khác 0 nếu có lỗi mức chặn.

Chạy demo.

```
python3 code/main.py
```

Script in bảng kết quả, ghi `init_report.json` rồi thoát mã 0 khi thành công. Khi thất bại, script trả mã khác 0 và liệt kê các phép kiểm lỗi.

## Mẫu triển khai thực tế

**Neo vào commit tốt gần nhất.** So sánh commit hiện tại với tệp `LKG` ghi ở lần merge thành công trước đó. Nếu diff vượt ngân sách mặc định 50 tệp, dừng và yêu cầu con người phê chuẩn mốc mới. AI Code Review của Cloudflare áp dụng nguyên tắc cùng một mốc tốt gần nhất để phạm vi reviewer ổn định qua các phiên.

**Tệp khóa có TTL.** Ghi `prereqs.lock` sau lượt kiểm tra thành công đầu tiên. Trong N giờ tiếp theo, mặc định 24 giờ, script đọc khóa trước. Nếu khóa còn hạn và mã băm manifest phụ thuộc khớp, có thể dùng lại kết quả. Cách làm tương tự cache layer của Docker, kết hợp phép kiểm lũy đẳng với mã băm nội dung.

**Đường khởi tạo nhanh và tất định.** Gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* để phân loại lỗi hoặc gọi dịch vụ bên ngoài để xác minh giấy phép nên được xử lý như một workflow riêng. Nếu một phép kiểm mất quá ba giây trong lần chạy thử, đưa nó ra khỏi khởi tạo hoặc cache kết quả.

## Áp dụng

- **Hook Claude Code.** Hook `pre-task` gọi script, chỉ khởi chạy agent khi script thành công.
- **GitHub Actions.** Job `setup-agent` chạy script. Job agent phụ thuộc vào job này.
- **Entrypoint Docker.** Container chạy script trước khi gọi `exec` vào runtime agent. Khi lỗi, người vận hành xem log.

Script có thể chuyển qua các framework vì nó chạy độc lập. Bash, Make hoặc tệp tác vụ đều có thể bọc nó.

## Đưa vào dự án

[`outputs/skill-init-script.md`](/api/resources/ai-engineering/agent-engineering/initialization-scripts/outputs/skill-init-script.md) đặt câu hỏi để hiểu dự án, phân loại công việc thiết lập thành các phép kiểm và tạo `init_agent.py` riêng cho dự án cùng workflow CI chạy trước mọi bước agent.

## Bài tập

1. Thêm phép so sánh commit hiện tại với commit tốt gần nhất và từ chối khởi động khi hơn 50 tệp đổi.
2. Ghi `prereqs.lock` và từ chối khởi động nếu khóa cũ hơn bảy ngày.
3. Thêm cờ `--fix` tự cài phụ thuộc phát triển còn thiếu. Thay đổi phụ thuộc runtime phải có phê duyệt.
4. Chuyển các phép kiểm viết cứng sang registry YAML. Giải thích đánh đổi.
5. Đặt ngân sách thời gian cho từng phép kiểm. Đánh dấu phép kiểm chạy hơn ba giây để xem lại thiết kế workbench.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Nghĩa cụ thể |
|---|---|---|
| Probe | Phép kiểm | Hàm tất định trả `(name, status, detail)` |
| Init report | Kết quả thiết lập | JSON nằm cạnh trạng thái, chứa kết quả các phép kiểm |
| Idempotent | Chạy lại an toàn | Hai lần chạy cho cùng báo cáo, ngoại trừ dấu thời gian |
| Fail loud | Báo lỗi rõ | Dừng và thông báo đến người vận hành, yêu cầu xử lý lỗi tường minh |
| Setup tax | Chi phí khởi động | Token agent dùng để tìm lại thông tin có sẵn ở mỗi phiên |

## Đọc thêm

- [Anthropic, Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [GitHub Actions, composite actions for setup](https://docs.github.com/en/actions/sharing-automations/creating-actions/creating-a-composite-action)
- Kiểm trước commit và CI trong khởi tạo. [microservices.io, GenAI dev platform: guardrails](https://microservices.io/post/architecture/2026/03/09/genai-development-platform-part-1-development-guardrails.html)
- Điều kiện cần có ở khởi tạo. [Augment Code, How to Build Your AGENTS.md (2026)](https://www.augmentcode.com/guides/how-to-build-agents-md)
- Bắt đầu phiên có tính đến thu gọn ngữ cảnh. [Codex Blog, Codex CLI Context Compaction](https://codex.danielvaughan.com/2026/03/31/codex-cli-context-compaction-architecture/)
- Bộ quy tắc mà script giúp kiểm được. [bài 33](/topics/ai-engineering/sections/agent-engineering/lessons/instructions-as-executable-constraints)
- Tệp trạng thái mà script khởi tạo. [bài 34](/topics/ai-engineering/sections/agent-engineering/lessons/repo-memory-and-state)
- Cổng xác minh dùng kết quả khởi tạo. [bài 38](/topics/ai-engineering/sections/agent-engineering/lessons/verification-gates)
- Bàn giao đọc commit tốt gần nhất từ báo cáo. [bài 40](/topics/ai-engineering/sections/agent-engineering/lessons/multi-session-handoff)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/repo-memory-and-state) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/scope-contracts)
