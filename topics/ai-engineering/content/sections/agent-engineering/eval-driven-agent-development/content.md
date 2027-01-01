---
schema: 1
id: eval-driven-agent-development
legacyId: phase-14-agent-engineering/30-eval-driven-agent-development
title: Phát triển tác nhân dựa trên đánh giá
order: 30
numLabel: "30"
durationMin: 60
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Nội dung Phase 14.
summary: Theo hướng dẫn Anthropic mà bài gốc dẫn, bắt đầu từ prompt đơn giản,
  cải thiện bằng đánh giá toàn diện và thêm hệ tác nhân nhiều bước khi cần. Eval
  là vòng ngoài tác động đến mọi lựa chọn ở Phase 14.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/30-eval-driven-agent-development/docs/en.md
---

## Mục tiêu học tập

- Nêu mục đích của benchmark tĩnh, eval offline tùy chỉnh và eval production.
- Mô tả vòng evaluator–optimizer.
- Đặt eval cạnh code, chạy CI và làm cổng merge.
- Ánh xạ các bài trong phase sang ca eval.

## Vấn đề

Một agent qua demo vẫn có thể hỏng production. Benchmark đo năng lực rộng. Để biết agent có sửa đúng cho sản phẩm hay không, cần đánh giá liên tục ở ba tầng và biến từng guardrail, quy tắc đã học hoặc lỗi thật thành ca cụ thể.

## Khái niệm

### Ba tầng đánh giá

1. **Benchmark tĩnh:** SWE-bench Verified cho code (bài 19), WebArena/OSWorld cho web và desktop (bài 20), GAIA cho đa năng, BFCL V4 cho tool use (bài 06). So mô hình và hồi quy. Bài SWE-bench+ nêu 32,67% lộ lời giải, nên báo tập Verified hoặc tập đã kiểm nhiễm.
2. **Eval offline tùy chỉnh:** Dùng LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* chấm ở Langfuse/Phoenix/Opik, chạy patch và test, hoặc so quỹ đạo với gold. OSWorld-Human đo tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* dùng gấp 1,4–2,7 lần số bước gold.
3. **Eval online:** Replay phiên, cảnh báo guardrail, đo chi phí và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* từng bước qua span OTel.

### Evaluator–optimizer

1. Proposer sinh kết quả.
2. Evaluator chấm và chỉ điểm cần sửa.
3. Chỉnh tới khi qua bộ chấm hay chạm trần.

Mẫu này tổng quát hóa Self-Refine (bài 05), có thể bọc quanh workflow cần tăng độ tin cậy.

### Thực hành tốt

Đặt eval cùng repo, chạy mỗi PR qua CI, chặn hồi quy theo baseline như “sụt quá 5% so với main”. Mỗi guardrail có một ca đánh giá. Mỗi quy tắc học từ Reflexion hay learn-rule có một ca lỗi gốc để tái hiện.

### Nối các bài Phase 14 với ca eval

| Bài | Ca eval |
|---|---|
| 01 | Hết ngân sách và chặn lặp |
| 02 | Lập lại kế hoạch đúng khi tool hỏng |
| 03 | Áp phản tư đã học ở lượt sau |
| 05 | Bộ chấm chấp nhận đầu ra đã sửa |
| 06 | Chuyển kiểu đúng và từ chối tool không tồn tại |
| 07–10 | Citation khớp nguồn, vô hiệu dữ kiện cũ |
| 12 | Mỗi workflow cho đầu ra đúng |
| 13 | Resume lấy đúng state |
| 14 | DLQ giữ lỗi handler |
| 16 | Guardrail chặn đúng đầu vào |
| 17 | Kết quả subagent về orchestrator |
| 19–20 | SWE-bench Verified, WebArena và hiệu suất OSWorld |
| 21 | Kiểm từng bước chặn DOM bị chèn |
| 23 | Span có đủ thuộc tính |
| 26 | Detector gắn nhãn kiểu lỗi đã biết |
| 27 | PVE từ chối dữ liệu đầu độc |
| 28 | Supervisor chuyển đúng chuyên gia |
| 29 | DLQ xử lý tỷ lệ lỗi mô phỏng N% |

Có ca tương ứng mỗi hàng sẽ phủ phần lõi kỹ thuật của phase.

### Những điểm đánh giá dễ hỏng

- **Không baseline:** Không biết độ lệch, cần bản tốt gần nhất.
- **Judge tự đoán:** LLM cũng có thể bịa dữ kiện. Dùng tool xác minh theo CRITIC.
- **Học quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)* tập eval:** Cập nhật/luân chuyển ca để giữ độ đại diện.
- **Ca flaky:** Ghim seed và snapshot state để giảm báo trượt giả.

```mermaid
flowchart TD
    N0["Benchmark tĩnh"]
    N1["Baseline"]
    N2["Eval offline theo miền"]
    N3["So hồi quy"]
    N4["Eval production"]
    N5["Tín hiệu lỗi"]
    N6["Cổng CI"]
    N7["Sửa rồi kiểm lại"]
    N0 --> N1
    N2 --> N3
    N1 --> N3
    N4 --> N5
    N5 --> N2
    N3 --> N6
    N3 --> N7
    N7 --> N2
```

[Hình PNG · Ba tầng eval và cổng hồi quy](/api/media/ai-engineering/sections/agent-engineering/assets/30-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/eval-driven-agent-development/code/main.py) có registry ca benchmark, custom và online, tác nhân theo kịch bản, vòng propose–judge–refine và cổng CI so pass rate với baseline.

```
python3 code/main.py
```

Đầu ra có đạt/trượt theo ca, cờ hồi quy và phán quyết CI.

## Sử dụng

Ghi ca ngay trong repo, chạy mỗi PR, chặn hồi quy, theo dõi điểm theo thời gian. Mỗi lỗi production mới được đưa thành ca tái hiện.

## Đóng gói để dùng lại

[`outputs/skill-eval-suite.md`](/api/resources/ai-engineering/agent-engineering/eval-driven-agent-development/outputs/skill-eval-suite.md) dựng bộ eval ba tầng, có cổng CI và theo dõi hồi quy.

## Bài tập

1. Tái hiện một lỗi production của bạn bằng ca eval. Hiện tại tác nhân qua ca đó chưa?
2. Viết rubric ba chiều dữ kiện, giọng điệu và phạm vi. Chấm 50 phiên.
3. Nối CI và làm trượt khi hồi quy từ 5% trở lên.
4. Thêm metric hiệu suất quỹ đạo theo số bước agent chia số bước chuẩn.
5. Ánh xạ mọi bài Phase 14 sang ca eval. Ghi phần nào còn thiếu.

## Thuật ngữ chính

| Thuật ngữ | Tên ngắn | Ý nghĩa |
|---|---|---|
| Static benchmark | Eval có sẵn | SWE-bench, GAIA, AgentBench, WebArena, OSWorld |
| Custom offline eval | Eval theo miền | Chấm mô hình, chạy, hoặc so quỹ đạo riêng |
| Online eval | Eval production | Replay, guardrail alert, chi phí và độ trễ |
| Evaluator–optimizer | Sinh, chấm, chỉnh | Vòng cải thiện theo tiêu chí |
| CI gate | Cổng merge | Chặn build khi điểm hồi quy |
| Baseline | Bản tốt gần nhất | Điểm tham chiếu |
| Trajectory efficiency | Bước so với chuẩn | Số bước tác nhân trên chuẩn chuyên gia |

## Đọc thêm

- Bắt đầu đơn giản và dùng eval để tối ưu. [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- Benchmark được tuyển chọn. [OpenAI, SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/)
- Benchmark dùng công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*. [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html)
- Eval và phát lại phiên trong thực tế. [Langfuse docs](https://langfuse.com/)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/production-runtimes) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/agent-workbench-why-models-fail)
