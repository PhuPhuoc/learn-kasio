---
schema: 1
id: role-specialization
legacyId: phase-16-multi-agent-and-swarms/08-role-specialization
title: Chuyên môn hóa vai trò — Lập kế hoạch, thực thi, phản biện và xác minh
order: 8
numLabel: "08"
durationMin: 60
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 16 · 04 (Bốn thành phần), Phase 16 · 05 (Supervisor).
summary: Mẫu phổ biến chia tác nhân lập kế hoạch, thực thi và phản biện hoặc xác
  minh. MetaGPT (arXiv:2308.00352) đưa quy trình chuẩn vào prompt cho quản lý
  sản phẩm, kiến trúc sư, quản lý dự án, kỹ sư và QA, theo công thức `Code =
  SOP(Team)`. ChatDev (arXiv:2307.07924) nối người thiết kế, lập trình, review
  và kiểm thử trong chat chain, yêu cầu hỏi lại khi thiếu dữ liệu. Bài nêu lỗi
  xác minh trong nghiên cứu MAST và ví dụ PwC báo độ chính xác từ 10% lên 70%
  khi thêm vòng kiểm có cấu trúc.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/08-role-specialization/docs/en.md
---

## Vấn đề

Ba coder dùng chung bối cảnh có thể cho ba phiên bản gần giống nhau và cùng thiếu kiểm chứng. Thêm người hoặc vòng chưa chắc tăng chất lượng. Chia vai trò cho từng chuyên môn, đưa cho critic công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* review riêng, và cấp bộ test khách quan cho verifier để hệ có căn cứ sửa sai.

## Khái niệm

### Bốn vai trò điển hình

| Vai trò | Việc làm | Công cụ | Đầu ra |
|---|---|---|---|
| **Planner** | Đọc mục tiêu, tạo danh sách bước hoặc đặc tả | Truy xuất kiến thức và tài liệu | Kế hoạch có cấu trúc |
| **Executor** | Làm từng bước | Compiler, shell hoặc API | Artifact |
| **Critic** | Đối chiếu đầu ra với ý định | Quyền chỉ đọc và phân tích tĩnh | Chấp nhận hoặc từ chối kèm lý do |
| **Verifier** | Chạy phép kiểm tất định | Trình chạy test, type checker hoặc validator | Đạt hay trượt kèm bằng chứng |

Critic đánh giá định tính, thường dựa vào LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*. Verifier kiểm tiêu chí cụ thể theo code hoặc hệ đo.

### Mẫu SOP của MetaGPT

MetaGPT mã hóa quy trình kỹ thuật phần mềm thành prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* vai trò. Product Manager viết PRD, Architect thiết kế hệ thống, Project Manager chia việc, Engineer triển khai và QA Engineer chạy test.

Mỗi vai trò có schema đầu vào và đầu ra chặt. Prompt nêu nhiệm vụ và thứ phải bàn giao. Công thức `Code = SOP(Team)` mô tả cách dùng quy trình chuẩn để tạo pipeline dễ dự đoán.

### Hỏi lại để giảm ảo giác trong ChatDev

Khi executor cần chi tiết đặc tả chưa có, nó hỏi designer trước khi tiếp tục. Prompt có thể yêu cầu gọi rõ vai trò biết dữ kiện, thay vì tự lấp khoảng trống bằng giá trị có vẻ hợp lý.

### Vai trò của xác minh

Bài gốc dẫn MAST của Cemri và cộng sự với 1.642 ca lỗi trong quá trình chạy và mốc 21,3% cho khoảng trống xác minh. Một hệ có thể trả kết quả chưa ai kiểm hoặc đã có phép kiểm nhưng không chạy đúng. Số liệu dùng để nhấn mạnh vai trò của lớp kiểm riêng. Dùng bài 23 và nghiên cứu gốc khi cần đối chiếu cách đếm.

Ví dụ PwC dùng CrewAI năm 2025 mà bài dẫn báo tăng 7 lần, từ 10% lên 70%, khi thêm vòng validation có cấu trúc.

### Phản biện và xác minh

Critic giúp nhận ra vấn đề thiết kế, độ rõ hay tính phù hợp. Đầu ra văn bản trôi chảy có thể che lỗi. Verifier dùng kết quả pass/fail có thể lặp lại để bắt lỗi thể hiện khi chạy. Chất lượng của verifier phụ thuộc test và dữ liệu kiểm. Dùng cả hai để bao phủ nhiều kiểu lỗi.

### Kiểu triển khai dễ thất bại

Nếu mọi vai trò đều là LLM và chỉ trả “trông ổn”, hệ thiếu căn cứ tất định. Thêm ít nhất một phép kiểm bằng code ở chỗ có tiêu chí kiểm được.

### Ánh xạ framework

- **CrewAI.** `Agent(role, goal, backstory)` mô tả chuyên môn.
- **LangGraph.** Mỗi node có prompt riêng và cạnh thực thi luồng.
- **AutoGen.** Tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* theo vai trò trong GroupChat.
- **OpenAI Agents SDK.** Công cụ bàn giao giữa các tác nhân chuyên trách.

![Vai trò, hợp đồng và cổng kiểm chứng](assets/08-role-specialization.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/role-specialization/code/main.py) mô phỏng pipeline bốn vai trò cho một hàm Python. Planner xuất đặc tả, executor trả chuỗi code, critic mô phỏng tìm lỗi rõ, verifier chạy chuỗi mẫu bằng `exec` và so test. Một ca code đúng được cả hai bên chấp nhận. Ca nhân thay vì cộng trông hợp lý với critic nhưng test phát hiện lỗi.

**Ghi chú về demo:** Namespace riêng trong `exec` giúp tách tên trong ví dụ. Khi chạy mã chưa tin cậy cần biên cô lập tiến trình, hệ tệp và mạng phù hợp.

```
python3 code/main.py
```

## Áp dụng

[`outputs/skill-role-designer.md`](/api/resources/ai-engineering/multi-agent-and-swarms/role-specialization/outputs/skill-role-designer.md) nhận tác vụ và sinh danh sách 3–5 vai trò, schema từng vai trò và phép kiểm của verifier.

## Đưa vào dự án

- Có ít nhất một verifier tất định khi mục tiêu kiểm bằng code được.
- Viết schema đầu vào, đầu ra tường minh cho mỗi vai trò.
- Khi thiếu chi tiết, executor hỏi planner.
- Cho critic bắt vấn đề thiết kế trước khi chạy verifier tốn công hơn.
- Giới hạn vòng sửa giữa critic và executor, ví dụ hai vòng rồi chuyển người phụ trách.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/role-specialization/code/main.py) và quan sát verifier bắt lỗi critic bỏ sót. Thêm bộ kiểm tra tĩnh đếm số lần xuất hiện `return`. Cách này phát hiện trường hợp nào mà kiểm thử lúc chạy bỏ qua?
2. Thêm vai trò phân tích yêu cầu để chuyển mong muốn thành đặc tả cho planner. Quyết định loại câu hỏi nào phải chuyển lên vai trò này.
3. Đọc mục 3 “Agents” của MetaGPT. Liệt kê schema của năm vai trò.
4. Xem sơ đồ chuỗi hội thoại trong [hình 3 của ChatDev](https://arxiv.org/abs/2307.07924). Chỉ ra điểm trao đổi để giảm ảo giác có thể ngắt một vòng lặp kéo dài vô hạn.
5. Báo cáo PwC ghi nhận độ chính xác tăng bảy lần khi thêm vòng kiểm chứng. Đề xuất ba tác vụ khó hưởng lợi từ verifier vì phép kiểm đúng sai tất định bất khả thi hoặc quá đắt.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Role specialization | Vai trò chuyên trách | Prompt và công cụ riêng cho planner, executor, critic, verifier |
| SOP pattern | Quy trình chuẩn | Schema chặt để biến nhóm thành pipeline |
| Communicative dehallucination | Hỏi lại trước khi suy đoán | Executor hỏi vai trò biết dữ kiện lúc thiếu chi tiết |
| Critic | Reviewer định tính | Đánh giá chất lượng, có thể bỏ lọt mã hoặc văn bản có vẻ hợp lý |
| Verifier | Kiểm tất định | Test runner, type checker hoặc validator trả bằng chứng đạt hay trượt |
| Verification gap | Thiếu xác minh | Kết quả ra khỏi hệ dù chưa có phép kiểm có thể phát hiện lỗi |
| Revision loop | Vòng phản hồi sửa | Critic trả về để executor sửa, cần giới hạn |
| All-LLM anti-pattern | Mọi bước chỉ dùng LLM | Thiếu phép kiểm tất định giữa các vai trò |

## Đọc thêm

- Bài báo về biểu diễn SOP thành prompt vai trò. [Hong et al. — MetaGPT: Meta Programming for Multi-Agent Collaboration](https://arxiv.org/abs/2308.00352)
- Chuỗi hội thoại và trao đổi để giảm ảo giác. [Qian et al. — Communicative Agents for Software Development (ChatDev)](https://arxiv.org/abs/2307.07924)
- MAST, khoảng trống kiểm chứng chiếm 21,3% lỗi đã phân loại. [Cemri et al. — Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657)
- Khai báo vai trò trong CrewAI. [CrewAI docs — Agent roles](https://docs.crewai.com/en/introduction)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/society-of-mind-debate) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/parallel-swarm-networks)
