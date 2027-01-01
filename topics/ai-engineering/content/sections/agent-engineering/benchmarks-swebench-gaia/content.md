---
schema: 1
id: benchmarks-swebench-gaia
legacyId: phase-14-agent-engineering/19-benchmarks-swebench-gaia
title: "Benchmark đánh giá tác nhân: SWE-bench, GAIA và AgentBench"
order: 19
numLabel: "19"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn)
prereq: Bài 06, Phase 14.
summary: SWE-bench kiểm bản vá code, GAIA kiểm dùng công cụ đa năng và
  AgentBench kiểm suy luận qua nhiều môi trường. Để đọc điểm, cần biết cấu trúc
  tập đánh giá, nguy cơ nhiễm dữ liệu và giới hạn phép đo.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/19-benchmarks-swebench-gaia/docs/en.md
---

## Mục tiêu học tập

- Mô tả test harness SWE-bench và lý do dùng `FAIL_TO_PASS`.
- Giải thích vì sao có tập 500 tác vụ SWE-bench Verified và các mẫu bị loại.
- Nêu thiết kế câu hỏi GAIA và ba mức khó.
- Nhận diện tám môi trường AgentBench và trở ngại chính với mô hình mã nguồn mở.
- Tóm tắt phát hiện nhiễm của SWE-bench+ và hệ quả.

## Vấn đề

Leaderboard cho biết mô hình nào dẫn đầu trên một tập. Muốn giải thích điểm, phải hỏi lời giải có lọt vào huấn luyện hay đề hay không, tập có đo đúng tác vụ quan tâm không, và evaluator có chấm chặt qua AST, trạng thái hoặc đánh giá người hay không.

## Khái niệm

### SWE-bench của Jimenez và cộng sự

Có 2.294 issue GitHub thật từ 12 repo Python. Agent nhận codebase ở commit trước bản sửa, kèm diễn giải issue và trả patch. Evaluator áp patch, chạy bộ test, bắt buộc `FAIL_TO_PASS` từ trượt thành đạt và giữ `PASS_TO_PASS` đạt. SWE-agent (Yang và cộng sự, 2024) đạt 12,5% ở mốc ra mắt bằng cách thiết kế giao diện biên tập tệp và tìm kiếm phù hợp với mô hình.

### SWE-bench Verified

OpenAI công bố tháng 8/2024 tập con 500 tác vụ chọn thủ công. Loại issue mơ hồ, test không đáng tin và trường hợp kết quả sửa chưa rõ. Dùng để kiểm khả năng tạo bản vá hữu ích trên repo thật.

### Nhiễm dữ liệu

Bài gốc nêu hơn 94% issue xuất hiện trước mốc dữ liệu của nhiều mô hình. SWE-bench+ tìm thấy 32,67% bản vá được chấp nhận có dấu lộ lời giải trong issue, và 31,08% đáng nghi do độ phủ test yếu. Verified được lọc nhưng vẫn có nguy cơ nhiễm. Một mô hình 50% SWE-bench có thể còn 35% SWE-bench+. Ghi phiên bản tập và báo các điểm đối chiếu khi công bố.

### GAIA của Mialon và cộng sự

GAIA có 466 câu, 300 giữ cho leaderboard riêng. Câu hỏi được thiết kế đơn giản về khái niệm cho người (92%) nhưng khó cho AI (GPT-4 có plugin đạt 15% theo mốc bài). Đo suy luận, đa phương thức, web và dùng tool. Có ba mức khó, mức ba cần chuỗi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* dài qua nhiều phương thức. Đây là bài đo tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* đa năng.

### AgentBench của Liu và cộng sự

Có tám môi trường ở các nhóm code/terminal Bash, DB, đồ thị tri thức, game như AlfWorld và LTP, web như WebShop/Mind2Web, và sinh mở. Tập nhiều lượt khoảng 4.000–13.000 lượt mỗi split. Theo bài, suy luận dài hạn, quyết định và tuân thủ chỉ dẫn là trở ngại của các mô hình mở so với mô hình thương mại.

### Những mặt chưa được đo

Chi phí token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và thời gian thực, hành vi an toàn khi đầu vào đối kháng, chất lượng trong miền sản phẩm và những lỗi ở đuôi tệ nhất. Dùng eval riêng ở bài 30 để kiểm việc triển khai của bạn.

### Những cách đo dễ sai

- Chỉ nhìn điểm SWE-bench 50% mà quên phân phối bước và chi phí P50/P75/P95.
- Báo điểm tập gốc mà không giải thích Verified hoặc SWE-bench+.
- Tối ưu đúng tập benchmark nhưng xa nhu cầu production.

```mermaid
flowchart TD
    N0["Issue và commit trước sửa"]
    N1["Tác nhân"]
    N2["Bản vá"]
    N3["Áp lên fixture"]
    N4["FAIL_TO_PASS"]
    N5["PASS_TO_PASS"]
    N6["Cả hai cổng đạt?"]
    N7["Tính là đã giải"]
    N8["Ghi lỗi hoặc hồi quy"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 --> N4
    N3 --> N5
    N4 --> N6
    N5 --> N6
    N6 --> N7
    N6 --> N8
```

[Hình PNG · Hai cổng kiểm một bản vá SWE-bench](/api/media/ai-engineering/sections/agent-engineering/assets/19-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/benchmarks-swebench-gaia/code/main.py) có ba lỗi tổng hợp, tác nhân mẫu đề xuất patch, runner kiểm `FAIL_TO_PASS` và `PASS_TO_PASS`, cùng bộ phân độ khó kiểu GAIA theo độ sâu phân rã.

```
python3 code/main.py
```

Đầu ra báo tỷ lệ giải theo từng tác vụ và nhóm độ khó, minh họa bộ chấm.

## Sử dụng

SWE-bench Verified phù hợp tác nhân code. GAIA dùng split leaderboard riêng cho tác nhân đa năng. AgentBench dùng để so nhiều môi trường. Dùng eval riêng khi đo hành vi cụ thể của sản phẩm.

## Đóng gói để dùng lại

[`outputs/skill-benchmark-harness.md`](/api/resources/ai-engineering/agent-engineering/benchmarks-swebench-gaia/outputs/skill-benchmark-harness.md) thiết kế harness kiểu SWE-bench với hai cổng test hồi quy và sửa lỗi.

## Bài tập

1. Chuyển harness sang repo thuộc quyền của bạn, viết ba test `FAIL_TO_PASS` cho lỗi đã biết.
2. Thêm metric số bước, tính số bước mỗi tác vụ được giải.
3. Đọc SWE-bench+ và kiểm lộ lời giải bằng so mẫu giữa issue và diff.
4. Lấy một câu GAIA ở split công khai. Vẽ quỹ đạo khả dĩ của agent cỡ GPT-4 và nêu các tool cần.
5. Đọc kết quả AgentBench theo môi trường. Chọn môi trường gần sản phẩm nhất và mô tả chuẩn dẫn đầu ở đó.

## Thuật ngữ chính

| Thuật ngữ | Tên ngắn | Ý nghĩa |
|---|---|---|
| SWE-bench | Benchmark code | 2.294 issue và bộ test cho patch |
| SWE-bench Verified | Tập chọn thủ công | 500 tác vụ đã sàng lọc |
| `FAIL_TO_PASS` | Cổng sửa lỗi | Test trượt trước sửa phải đạt sau sửa |
| `PASS_TO_PASS` | Cổng hồi quy | Test đang đạt vẫn phải đạt |
| GAIA | Benchmark đa năng | 466 câu dùng nhiều công cụ, dễ cho người hơn AI |
| AgentBench | Benchmark nhiều môi trường | Tám môi trường nhiều lượt |
| Contamination | Nhiễm dữ liệu | Nội dung benchmark lộ vào huấn luyện hoặc đề |
| SWE-bench+ | Rà nhiễm | Phân tích lộ lời giải ở patch được chấp nhận |

## Đọc thêm

- Benchmark gốc. [Jimenez et al., SWE-bench (arXiv:2310.06770)](https://arxiv.org/abs/2310.06770)
- Tập con được tuyển chọn. [OpenAI, SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/)
- Benchmark cho agent đa năng. [Mialon et al., GAIA (arXiv:2311.12983)](https://arxiv.org/abs/2311.12983)
- Bộ đánh giá đa môi trường. [Liu et al., AgentBench (arXiv:2308.03688)](https://arxiv.org/abs/2308.03688)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/agno-and-mastra-runtimes) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/benchmarks-webarena-osworld)
