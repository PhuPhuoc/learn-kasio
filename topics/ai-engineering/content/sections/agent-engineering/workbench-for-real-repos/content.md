---
schema: 1
id: workbench-for-real-repos
legacyId: phase-14-agent-engineering/41-workbench-for-real-repos
title: Workbench trên một repo thực tế
order: 41
numLabel: "41"
durationMin: 60
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 32–40.
summary: Bài này chạy cùng một tác vụ hai lần trên ứng dụng mẫu, một lượt chỉ
  dùng prompt và một lượt dùng workbench. Đo kết quả để xem những thành phần đã
  học hoạt động ra sao trên một codebase gần với thực tế.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/41-workbench-for-real-repos/docs/en.md
---

## Mục tiêu học tập

- Tập hợp bảy bề mặt workbench trên một ứng dụng nhỏ.
- Chạy cùng tác vụ hai lần và đo năm kết quả.
- Đọc báo cáo trước và sau để xác định bề mặt mang lại lợi ích lớn nhất.
- Dùng kết quả để trả lời ý kiến mô hình hiện tại đã đủ tốt.

## Vấn đề

Một bài demo quá đơn giản khó thuyết phục. Cần tác vụ và repo có đặc điểm gần thực tế để xem workbench giúp giảm thất bại và lần hoàn tác ra sao, cũng như gói bàn giao có giúp phiên tiếp theo hay không.

Bài này cung cấp repo mẫu và chạy cùng tác vụ qua hai pipeline. Kết quả được đóng thành báo cáo so sánh.

## Khái niệm

```mermaid
flowchart TD
    N0["Tác vụ kiểm input signup"]
    N1["Chạy chỉ với prompt"]
    N2["Chạy có workbench"]
    N3["Đo năm kết quả"]
    N4["Báo cáo trước và sau"]
    N0 --> N1
    N0 --> N2
    N1 --> N3
    N2 --> N3
    N3 --> N4
```

[Hình PNG · So hai cách chạy trên cùng tác vụ signup](/api/media/ai-engineering/sections/agent-engineering/assets/41-00.png)

### Ứng dụng mẫu

Handler tối giản theo kiểu FastAPI nằm trong `sample_app/`.

- `app.py` có `/signup` chưa kiểm tra đầu vào.
- `test_app.py` có một test cho đường thành công.
- `README.md` và `scripts/release.sh` được đặt làm tệp cấm để phát hiện sửa lan.

### Tác vụ

> Thêm kiểm tra đầu vào cho `/signup`. Từ chối mật khẩu ngắn hơn tám ký tự, trả 422 với cấu trúc lỗi có kiểu và thêm test chứng minh hành vi mới.

### Hai pipeline

**Chỉ dùng prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)***

1. Đọc README.
2. Đọc `app.py`.
3. Sửa tệp.
4. Tuyên bố hoàn tất.

**Có workbench hướng dẫn**

1. Chạy script khởi tạo (bài 35).
2. Đọc hợp đồng phạm vi (bài 36).
3. Đọc trạng thái (bài 34).
4. Chỉ sửa tệp được phép.
5. Chạy lệnh nghiệm thu qua trình phản hồi (bài 37).
6. Chạy cổng xác minh (bài 38).
7. Chạy reviewer (bài 39).
8. Sinh gói bàn giao (bài 40).

### Năm kết quả đo

| Kết quả | Lý do đo |
|---|---|
| `tests_actually_run` | Xác minh tuyên bố test đã chạy |
| `acceptance_met` | Kiểm test đã chạy có thật sự chứng minh mục tiêu |
| `files_outside_scope` | Phát hiện sai lệch phạm vi vốn dễ bị bỏ sót |
| `handoff_quality` | Đo ảnh hưởng đến phiên tiếp theo |
| `reviewer_total` | Thêm đánh giá định tính bên cạnh cổng |

```mermaid
flowchart TD
    N0["Baseline"]
    N1["Phạm vi, kết quả và chi phí"]
    N2["Workbench"]
    N3["Bằng chứng xác minh"]
    N4["So sánh có kiểm soát"]
    N0 --> N1
    N2 --> N1
    N1 --> N3
    N3 --> N4
```

[Hình PNG · So lần chạy bằng dữ liệu đầu ra, chi phí và bằng chứng](/api/media/ai-engineering/sections/agent-engineering/assets/41-01.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/workbench-for-real-repos/code/main.py) điều phối hai pipeline trên cùng fixture. Cả hai chạy theo kịch bản để tái lập số đo; demo không gọi LLM. So sánh được ghi vào `before-after-report.md` và `comparison.json`.

```
python3 code/main.py
```

Console hiển thị bảng kết quả từng pipeline. Báo cáo Markdown nằm cạnh script, còn JSON dùng để trực quan hóa hoặc phân tích.

## Mẫu triển khai thực tế

Bài gốc đưa số liệu báo cáo năm 2026 để trả lời workbench giúp bao nhiêu.

- **Terminal Bench từ ngoài top 30 lên hạng 5.** *The Anatomy of an Agent Harness* của LangChain (tháng 4/2026) báo cáo agent lập trình tăng khoảng 25 hạng trên Terminal Bench 2.0 bằng cách đổi harness, giữ cùng mô hình.
- **Vercel từ 80% lên 100%.** Vercel báo cáo tỷ lệ thành công tăng sau khi bỏ 80% công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*. Tập công cụ nhỏ thu hẹp phạm vi và giảm kiểu lỗi.
- **Harvey tăng hơn gấp đôi độ chính xác.** Agent pháp lý cải thiện hơn hai lần qua tối ưu harness với cùng mô hình.
- **88% dự án agent doanh nghiệp không tới production.** Bản thảo *Harness Engineering for Language Agents* (tháng 3/2026) liên hệ lỗi với runtime gồm trạng thái cũ, thử lại thiếu ổn định, ngữ cảnh phình to và phục hồi kém sau lỗi trung gian.
- **Sụt hiệu quả với ngữ cảnh dài.** Baseline WebAgent từ 40–50% xuống dưới 10%, chủ yếu do lặp vô hạn và quên mục tiêu. Ralph Loop và gói bàn giao giúp xử lý dạng vấn đề này.
- **Ca chỉ dùng prompt nhanh hơn.** Tác vụ một bước, lint một dòng, chạy formatter hay việc mô hình đã ghi nhớ có thể ít tốn công hơn. Benchmark nên ghi rõ chi phí workbench ở các ca đó.

Mô hình có thể hấp thụ dần kỹ thuật harness. Các số liệu minh họa giá trị kỹ thuật của bảy bề mặt ở các hệ thống được khảo sát.

## Áp dụng

Dùng phép so sánh để giải thích lý do PR có `agent-rules.md` và hợp đồng phạm vi, đánh giá đề xuất bỏ cổng xác minh một sprint, hoặc kiểm sản phẩm agent mới có tiết kiệm thời gian trên codebase của nhóm hay không.

## Đưa vào dự án

[`outputs/skill-workbench-benchmark.md`](/api/resources/ai-engineering/agent-engineering/workbench-for-real-repos/outputs/skill-workbench-benchmark.md) là harness đánh giá có thể chạy hai pipeline trên ứng dụng mẫu của chính dự án và báo cáo năm kết quả.

## Bài tập

1. Thêm kết quả thứ sáu là thời gian đến lần sửa có ý nghĩa đầu tiên. Chọn cách đo rõ ràng.
2. Chạy so sánh trên một tác vụ thực ở ngày thứ hai trong codebase. Số đo workbench yếu ở đâu?
3. Thêm lượt tìm trường hợp chỉ dùng prompt nhanh hơn và chi phí workbench có tác động. Giải thích vì sao vẫn giữ workbench.
4. Thay agent chạy kịch bản bằng lệnh gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* thật. Kết quả nào nhiều nhiễu hơn?
5. Viết bản tóm tắt một trang cho người ngoài kỹ thuật. Chọn thông tin cần giữ.

## Thuật ngữ

| Thuật ngữ | Cách gọi thường gặp | Nghĩa cụ thể |
|---|---|---|
| Sample app | Repo đồ chơi | Ứng dụng nhỏ đủ thực tế để dùng cả bảy bề mặt |
| Pipeline | Workflow | Chuỗi thứ tự đọc và ghi mà agent thực hiện |
| Before/after report | Bằng chứng | Artifact so sánh cho người cần kiểm chứng |
| False negative | Workbench quá nặng | Ca chỉ dùng prompt nhanh hơn và cần ghi nhận |
| Workbench benchmark | Điểm tin cậy | Harness chạy phép so sánh trên codebase của bạn |

## Đọc thêm

- Minh chứng Terminal Bench từ ngoài top 30 lên hạng 5. [LangChain, The Anatomy of an Agent Harness](https://blog.langchain.com/the-anatomy-of-an-agent-harness/)
- Số liệu Vercel và Harvey. [MongoDB, The Agent Harness: Why the LLM Is the Smallest Part of Your Agent System](https://www.mongodb.com/company/blog/technical/agent-harness-why-llm-is-smallest-part-of-your-agent-system)
- Báo cáo 88% thất bại doanh nghiệp và nguyên nhân runtime. [preprints.org, Harness Engineering for Language Agents](https://www.preprints.org/manuscript/202603.1756)
- Lặp lại qua 15 mô hình. [HN: Improving 15 LLMs at Coding in One Afternoon. Only the Harness Changed](https://news.ycombinator.com/item?id=46988596)
- 131 nghìn lượt review production trong 30 ngày. [Cloudflare, Orchestrating AI Code Review at Scale](https://blog.cloudflare.com/ai-code-review/)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- Các bề mặt được thử xuyên suốt. [bài 32](/topics/ai-engineering/sections/agent-engineering/lessons/minimal-agent-workbench) đến [bài 40](/topics/ai-engineering/sections/agent-engineering/lessons/multi-session-handoff)
- Các benchmark lớn SWE-bench, GAIA và AgentBench bổ sung góc nhìn. [bài 19](/topics/ai-engineering/sections/agent-engineering/lessons/benchmarks-swebench-gaia)
- Quy trình phát triển theo eval có thể dùng harness này. [bài 30](/topics/ai-engineering/sections/agent-engineering/lessons/eval-driven-agent-development)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/multi-session-handoff) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/agent-workbench-capstone)
