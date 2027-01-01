---
schema: 1
id: load-testing-llm-apis
legacyId: phase-17-infrastructure-and-production/22-load-testing-llm-apis
title: Kiểm thử tải API LLM — Đọc đúng số từ k6 và Locust
order: 22
numLabel: "22"
durationMin: 75
type: Thực hành
language: Python (thư viện chuẩn, sinh phân phối prompt và đo độ trễ )
prereq: Phase 17 · 08 (Chỉ số suy luận), Phase 17 · 03 (Tự động mở rộng GPU).
summary: Công cụ kiểm tải HTTP truyền thống chưa chắc đo đúng streaming, độ dài
  đầu ra thay đổi, độ trễ từng token và mức bão hòa GPU. Với Locust, tokenizer
  viết/chạy dưới GIL có thể tranh CPU với vòng phát yêu cầu, làm backlog phía
  client đội ITL. Lặp một prompt thì chỉ bao phủ một điểm phân phối, dễ trúng
  prefix cache quá nhiều. LLMPerf có các tham số trung bình và độ lệch chuẩn độ
  dài input để sinh tải đa dạng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/22-load-testing-llm-apis/docs/en.md
---

Bài lập bản đồ công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* năm 2026. GenAI-Perf, LLMPerf, LLM-Locust và guidellm đo theo token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*. k6 v2026.1.0 và k6 Operator 1.0 GA (09/2025 theo bài) dùng streaming và các CRD TestRun/PrivateLoadZone để kiểm phân tán Kubernetes. Vegeta hợp tải tốc độ cố định, Locust 2.43.3 cần mở rộng đo streaming cho ngữ cảnh này. Bốn mẫu tải gồm đều, tăng dần, đột biến và chạy bền.



## Mục tiêu học tập

- Giải thích bẫy GIL và prompt đồng nhất khiến kiểm tải LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* báo sai.
- Chọn công cụ theo mục đích. LLMPerf cho benchmark, k6 có đo streaming cho CI, guidellm cho tải tổng hợp lớn, GenAI-Perf cho phép đo tham chiếu NVIDIA.
- Thiết kế tải đều, ramp, spike và soak, chỉ ra dạng lỗi mỗi mẫu bắt được.
- Dựng phân phối prompt bằng trung bình và độ lệch chuẩn token thay cho độ dài cố định.

## Vấn đề

Kiểm bằng k6 ở 500 người dùng đồng thời thấy ổn. Khi phát hành chỉ có 200 người dùng thực nhưng TTFT P99 tăng đột biến và GPU bão hòa. Một nguyên nhân là 500 prompt giống nhau, gộp yêu cầu và cache tiền tố giảm phần công việc thực tế. Một nguyên nhân khác là số đo HTTP gộp thấy một kết nối, thiếu chi tiết 500 token đến ở khoảng cách khác nhau.

## Khái niệm

### Bẫy GIL trong Locust

Với tokenizer *(chú thích: công cụ chia văn bản thành token)* Python giữ GIL, khi chạy tải đồng thời cao, việc đếm token có thể phải chờ vòng phát yêu cầu. Số đo ITL có thể gồm cả backlog ở client. Tách tokenization sang process riêng bằng phần mở rộng phù hợp như LLM-Locust, hoặc dùng công cụ biên dịch như k6 hay LLMPerf có tokenizer Rust. Xác nhận cách đo và CPU của client để phân biệt nghẽn client với server.

### Bẫy prompt đồng nhất

Nhiều harness cho đặt một prompt lặp. Mười nghìn vòng thấy cùng tiền tố, cache có thể trúng gần 100% và thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* đo quá lạc quan.

Lấy mẫu từ phân phối prompt. LLMPerf dùng ví dụ `--mean-input-tokens 500 --stddev-input-tokens 150` để đa dạng độ dài. Cần cả độ đa dạng nội dung và mẫu tiền tố, rồi so tỷ lệ trúng so với tải dự kiến.

### Bốn mẫu tải

1. **Steady-state:** RPS cố định 30–60 phút để tìm hồi quy hiệu năng cơ sở.
2. **Ramp:** tăng tuyến tính từ 0 lên đích trong 15 phút, tìm điểm gãy năng lực và bất thường làm ấm.
3. **Spike:** tăng đột ngột 3–10 lần trong hai phút rồi hạ xuống, xem độ trễ scale, bão hòa hàng đợi và cold start.
4. **Soak:** chạy đều 4–8 giờ, tìm rò RAM, drift pool kết nối và hệ observability bị quá tải.

### Bộ công cụ theo mục đích năm 2026

**LLMPerf (Anyscale):** vòng Python với tokenizer dựa trên Rust, hỗ trợ độ dài input trung bình/độ lệch chuẩn và đo streaming. Ứng viên mặc định cho benchmark suy luận.

**NVIDIA GenAI-Perf:** dùng hệ client Triton và có nhiều metric. Bài 08 đối chiếu công thức ITL loại TTFT với cách bình quân có TTFT được bài gắn cho LLMPerf. Đọc định nghĩa theo phiên bản và trường metric trước khi so TPOT.

**LLM-Locust (TrueFoundry):** mở rộng Locust với DSL quen thuộc và thước đo streaming. Dùng để xử lý nút thắt đếm token của kịch bản Locust.

**guidellm:** benchmark tải tổng hợp quy mô lớn.

**k6 v2026.1.0 và k6 Operator 1.0 GA (09/2025 theo bài):** k6 biên dịch bằng Go, có thể bổ sung cách đo streaming. Operator dùng TestRun và PrivateLoadZone để tổ chức tải phân tán trên Kubernetes. Hợp dựng cổng CI/CD và kiểm SLA với adapter đo token phù hợp.

**Vegeta:** công cụ Go đơn giản cho tải HTTP tốc độ cố định, hữu ích để kiểm bão hòa gateway và rate limit.

**Locust 2.43.3 tiêu chuẩn:** cần phương pháp đo riêng cho streaming LLM. Bài gợi ý LLM-Locust.

### Cổng SLA trong CI

Chạy k6 trong pull request:

- 30–50 vòng theo RPS baseline.
- Kiểm TTFT P50/P95, tỷ lệ 5xx dưới 5% và TPOT dưới ngưỡng.
- Chặn build khi vi phạm.

Bộ mẫu nhỏ phù hợp dò hồi quy sơ bộ. Dùng tải lớn hơn để báo phân vị cao đáng tin.

### Dựng phân phối prompt thực tế

Dùng mẫu lưu lượng đã được phép thu thập, hoặc phân phối công bố như ShareGPT cho chat và HumanEval cho code. Đưa trung bình và độ lệch chuẩn độ dài vào LLMPerf. Cân nhắc phần prompt trùng, độ dài đầu ra và tải burst. Một prompt lặp có ích cho phép đo vi mô về cache, nhưng thiếu đại diện cho benchmark toàn hệ.

### Số liệu cần nhớ

- k6 Operator 1.0 GA tháng 09/2025 và k6 v2026.1.0 theo mốc bài.
- LLMPerf thường chạy 100–1.000 yêu cầu tại độ đồng thời đã ghi rõ.
- Cổng CI ngắn trong bài dùng 30–50 lượt mỗi pull request.
- Bốn mẫu là steady, ramp, spike và soak.

![Bốn hình dạng kiểm tải API LLM](assets/22-load-testing-llm-apis.png)

Mức tải trên trục tung là ví dụ minh họa. Ramp ở đây tăng tới đích trong 15 phút, spike duy trì đỉnh hai phút, soak kéo dài sáu giờ.

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/load-testing-llm-apis/code/main.py) mô phỏng phân phối prompt thực tế, đo TPOT hiệu dụng và đối chiếu với trường hợp lặp prompt đồng nhất.

## Đưa vào dự án

[`outputs/skill-load-test-plan.md`](/api/resources/ai-engineering/infrastructure-and-production/load-testing-llm-apis/outputs/skill-load-test-plan.md) nhận tải và SLA, chọn công cụ và thiết kế bốn hình dạng tải.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/load-testing-llm-apis/code/main.py). So phân phối prompt đồng nhất với phân phối thực tế. Chênh lệch nằm ở thành phần nào?
2. Viết k6 script làm cổng CI với TTFT P95 dưới 800 ms ở 100 người dùng đồng thời trong năm phút.
3. Soak thấy RAM tăng 50 MB/giờ. Nêu ba nguyên nhân và phép đo phân biệt.
4. Spike từ 10 lên 100 RPS. Dự tính thời gian phục hồi khi có Karpenter và vLLM production-stack (bài 03 và 18).
5. GenAI-Perf báo TPOT 6 ms, LLMPerf báo 11 ms trên cùng server. Giải thích và nêu cách so cùng định nghĩa.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| LLMPerf | Harness LLM | Benchmark Anyscale hiểu streaming |
| GenAI-Perf | Công cụ NVIDIA | Harness tham chiếu cho suy luận |
| LLM-Locust | Locust dành cho LLM | Mở rộng thước đo streaming và xử lý bẫy tokenizer |
| guidellm | Benchmark tổng hợp | Công cụ tạo thử nghiệm tải quy mô lớn |
| k6 Operator | k6 trên Kubernetes | Kiểm tải phân tán dựa trên CRD |
| GIL trap | Overhead client Python | Tokenizer phía client tăng số đo trễ |
| Prompt-uniformity trap | Bẫy một prompt | Lặp đầu vào thổi phồng tỷ lệ trúng và thông lượng |
| Steady-state | Tải đều | Giữ RPS cố định |
| Ramp | Tải tăng dần | Tăng tới đích qua thời gian |
| Spike | Tải đột biến | Tăng nhanh rồi trở lại |
| Soak | Chạy bền | Chạy nhiều giờ để tìm lỗi tích lũy |

## Đọc thêm

- Kiểm tải ứng dụng LLM. [TianPan — Load Testing LLM Applications](https://tianpan.co/blog/2026-03-19-load-testing-llm-applications)
- Công cụ, số đo và mô phỏng tải đại diện. [PremAI — Load Testing LLMs 2026](https://blog.premai.io/load-testing-llms-tools-metrics-realistic-traffic-simulation-2026/)
- Nhập môn benchmark suy luận. [NVIDIA NIM — Introduction to LLM Inference Benchmarking](https://docs.nvidia.com/nim/large-language-models/1.0.0/benchmarking.html)
- Mở rộng LLM-Locust. [TrueFoundry — LLM-Locust](https://www.truefoundry.com/blog/llm-locust-a-tool-for-benchmarking-llm-performance)
- Mã nguồn LLMPerf. [LLMPerf](https://github.com/ray-project/llmperf)
- Mã nguồn và cách chạy k6 trên Kubernetes. [k6 Operator](https://github.com/grafana/k6-operator)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/ab-testing-llm-features) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/sre-for-ai)
