---
schema: 1
id: supervisor-orchestrator-pattern
legacyId: phase-16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern
title: Mẫu supervisor — Điều phối viên và worker
order: 5
numLabel: "05"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn, `threading`)
prereq: Phase 16 · 04 (Bốn thành phần cơ bản).
summary: Một tác nhân dẫn dắt lập kế hoạch, giao các câu hỏi hẹp cho worker làm
  trong ngữ cảnh riêng và tổng hợp kết quả. Hệ Research của Anthropic dùng
  Claude Opus 4 làm lead và Sonnet 4 làm tác nhân con. Anthropic báo cáo tăng
  90,2% trên eval nội bộ so với Opus 4 chạy đơn. Trong phân tích BrowseComp mà
  bài dẫn, mức dùng token giải thích khoảng 80% biến thiên kết quả.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/05-supervisor-orchestrator-pattern/docs/en.md
---

## Vấn đề

Với câu hỏi “hệ đa tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* đổi gì từ 2023 đến 2026”, một tác nhân có thể đọc năm bài báo nối tiếp, dùng nửa ngữ cảnh để giữ nguyên văn và quên bài đầu khi đến bài cuối.

Supervisor để lead chia câu hỏi và giao từng phần cho worker riêng, ví dụ có cửa sổ 200.000 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* cho mỗi hướng. Lead tổng hợp từ bản tóm tắt. Báo cáo Anthropic liên hệ việc tách ngữ cảnh và tăng ngân sách đọc với mức tăng 90,2% trên eval nghiên cứu nội bộ và phần biến thiên BrowseComp giải thích được bằng token.

## Khái niệm

### Cấu trúc mẫu

![Ai đọc nguồn, ai tổng hợp?](assets/05-supervisor-orchestrator-pattern-1.png)

Worker giữ tư liệu gốc trong ngữ cảnh của mình, trả artifact hẹp cho lead. Lead ghép các câu trả lời con, từng worker có thể làm độc lập trước lúc tổng hợp.

### Vì sao mẫu có lợi

1. **Ngữ cảnh riêng.** Worker tìm di sản FIPA-ACL dùng cửa sổ cho một câu hỏi và không cần mang 40.000 token lập kế hoạch của lead.
2. **Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* chuyên trách.** Lead chia việc và tổng hợp. Worker chỉ tìm điều thay đổi ở một chủ đề hẹp.
3. **Song song.** Thời gian xấp xỉ `max(worker_times) + plan + synthesis` khi chạy đồng thời, thay cho cộng tất cả thời gian worker.

### Bài học kỹ thuật từ Anthropic năm 2025

- **Cân mức nỗ lực.** Câu hỏi đơn giản có thể dùng một tác nhân với 3–10 lần gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*. Ca phức tạp có thể dùng hơn 10 tác nhân. Lead ước lượng mức cần.
- **Từ rộng đến hẹp.** Chia các câu hỏi rộng trước, rồi thêm worker nếu kết quả cho thấy cần đào sâu.
- **Rainbow deployment.** Phiên dài có trạng thái. Ra mắt phiên bản mới dần trong lúc phiên cũ chạy xong.
- **Chi phí token.** Lượt đa tác nhân trong ví dụ dùng khoảng 15 lần token của lượt đơn. Cân giá trị tác vụ trước khi dùng.

### Cách hiện thực trong LangGraph

Ban đầu `langgraph-supervisor` cung cấp `create_supervisor`. Theo tài liệu được bài dẫn, LangChain khuyến nghị dùng tool-calling trực tiếp để kiểm soát chính xác thông tin lead nhận. Helper vẫn là lựa chọn ở phiên bản tương thích.

### Các kiểu lỗi

- **Lead chia câu hỏi sai.** Worker tìm rất chính xác nhưng ở sai mục tiêu.
- **Worker tìm lan.** Thiếu ranh giới thì đầu ra lấn câu hỏi con và gây nhiễu bước tổng hợp.
- **Kết quả mâu thuẫn.** Lead cần hỏi lại có chủ đích hoặc báo rõ bất đồng để người đọc biết còn điểm chưa xác minh.

### Khi mẫu khác hợp hơn

- **Việc tuần tự.** Bước B cần đầu ra A thì dùng pipeline như CrewAI Sequential hoặc đồ thị tuyến tính.
- **Câu hỏi đơn.** Một tác nhân thường nhanh và rẻ hơn. Lead nên ước lượng trước khi tạo worker.
- **Cần tất định.** Khi audit và replay quan trọng hơn định tuyến linh hoạt, dùng đồ thị tĩnh.

![Anthropic Research · điều phối viên và tác nhân con](assets/05-supervisor-orchestrator-pattern.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/supervisor-orchestrator-pattern/code/main.py) dùng `threading` cho ba worker. Lead tách truy vấn, worker chạy song song và lead tổng hợp. Các chính sách theo kịch bản mô phỏng tìm và tóm tắt.

- `Lead.plan(query)` tách ba câu hỏi.
- `Worker.run(sub_q)` trả tóm tắt giả.
- `Lead.run(query)` tạo luồng, đợi worker rồi tổng hợp.

```
python3 code/main.py
```

Đầu ra có kế hoạch, mốc bắt đầu và kết thúc của từng worker và bản tổng hợp. Ba worker 0,3 giây có thể kết thúc khoảng 0,35 giây khi chạy song song, so khoảng 0,9 giây khi tuần tự.

## Áp dụng

[`outputs/skill-supervisor-designer.md`](/api/resources/ai-engineering/multi-agent-and-swarms/supervisor-orchestrator-pattern/outputs/skill-supervisor-designer.md) sinh prompt lead, vai trò worker, quy tắc chia câu hỏi và mẫu tổng hợp từ yêu cầu của người dùng.

## Đưa vào dự án

- **Ghép mô hình.** Lead dùng mô hình suy luận như lớp Opus hoặc `o3`. Worker dùng lớp nhanh hơn như Sonnet hoặc `o4-mini` nếu phù hợp.
- **Timeout worker.** Ví dụ giới hạn gấp đôi thời gian trung vị. Lead thử lại với phạm vi hẹp hoặc tổng hợp phần đã có. Nếu cần dừng cưỡng bức, chọn tiến trình có thể chấm dứt thay vì giả định Python thread tự dừng khi hết thời gian chờ.
- **Trần token.** Đặt giới hạn cứng, ví dụ mười lần đầu vào tổng hợp dự kiến, để bảo vệ ngân sách.
- **Quan sát.** Trace kế hoạch lead, công cụ của worker và tổng hợp.
- **Rainbow rollout.** Chạy dần phiên bản mới và giữ phiên bản cũ cho các phiên còn làm.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/supervisor-orchestrator-pattern/code/main.py) và sửa lead để tạo năm worker thay vì ba. Quan sát tổng thời gian chạy. Từ số worker nào chi phí khởi tạo vượt phần thời gian tiết kiệm nhờ song song?
2. Thêm timeout cho worker. Dừng worker chạy quá 0,5 giây và để lead tổng hợp các kết quả còn lại. Cần thu tín hiệu nào để biết worker đã bị dừng?
3. Thêm bước phát hiện mâu thuẫn trong phần tổng hợp của lead. Nếu hai worker trả kết quả mâu thuẫn, lead ghi rõ bất đồng. Làm sao phát hiện mâu thuẫn mà không gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*?
4. Đọc bài kỹ thuật Research của Anthropic. Liệt kê ba việc cần bổ sung để demo chạy production.
5. So sánh `create_supervisor` cũ của LangGraph với cách gọi công cụ được khuyến nghị. Cách nào cho bạn kiểm soát tốt hơn dữ liệu lead thấy? Vì sao Anthropic chỉ chuyển câu trả lời của tác nhân con vào phần tổng hợp mà giữ nguyên ngữ cảnh đầy đủ tại từng worker?

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Supervisor | Tác nhân lead | Lập kế hoạch, giao việc và tổng hợp |
| Worker | Tác nhân con | Xử lý phần hẹp trong cửa sổ riêng |
| Orchestrator-worker | Mẫu supervisor | Lead điều phối nhiều worker |
| Fresh context | Cửa sổ riêng | Khởi đầu từ prompt và câu hỏi con, không mang lịch sử lead |
| Rainbow deployment | Triển khai chuyển dần phiên bản | Giữ lượt cũ đến khi xong cùng lúc đưa bản mới vào |
| Token dominance | Tác động của token | Mức dùng token giải thích khoảng 80% biến thiên trong phân tích BrowseComp được dẫn |
| Scale effort | Cân nỗ lực theo việc | Lead ước lượng dùng một hay nhiều worker |
| Synthesis conflict | Mâu thuẫn tổng hợp | Worker trả dữ kiện trái nhau và lead cần làm rõ |

## Đọc thêm

- Hệ giám sát tham chiếu trong sản xuất. [Anthropic engineering — How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)
- Giám sát thông qua lời gọi công cụ. [LangGraph workflows and agents](https://docs.langchain.com/oss/python/langgraph/workflows-agents)
- Hàm hỗ trợ cũ vẫn được dùng tại thời điểm bài gốc. [LangGraph supervisor reference](https://reference.langchain.com/python/langgraph-supervisor)
- Biến thể giám sát qua bàn giao. [OpenAI cookbook — Orchestrating Agents: Routines and Handoffs](https://developers.openai.com/cookbook/examples/orchestrating_agents)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/primitive-model) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/hierarchical-architecture)
