---
schema: 1
id: inference-metrics-goodput
legacyId: phase-17-infrastructure-and-production/08-inference-metrics-goodput
title: Chỉ số suy luận — TTFT, TPOT, ITL, goodput và P99
order: 8
numLabel: "08"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, tính phân vị và goodput)
prereq: Phase 17 · 04 (Bên trong engine phục vụ).
summary: TTFT gồm prefill, chờ hàng đợi và thời gian qua mạng. TPOT đo thời gian
  decode mỗi token, thường gần với trung bình của các khoảng ITL, tùy công cụ xử
  lý token đầu. Độ trễ đầu cuối (E2E) gộp TTFT với thời gian sinh phần đầu ra.
  Thông lượng là token mỗi giây trên toàn cụm. Goodput ở bài này là tỷ lệ yêu
  cầu đạt đồng thời mọi SLO.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/08-inference-metrics-goodput/docs/en.md
---

Thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* cao nhưng goodput thấp có thể cho thấy token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* tới người dùng quá muộn. Bài dẫn Llama 3.1 8B Instruct trên TRT-LLM năm 2026 với TTFT trung bình 162 ms, TPOT 7,33 ms và E2E 1.093 ms. Báo P50, P90 và P99 bên cạnh trung bình. Bài minh họa chênh lệch số đo khi GenAI-Perf loại TTFT khỏi ITL còn phép đo đầu token của LLMPerf tính cả TTFT.



## Mục tiêu học tập

- Định nghĩa TTFT, TPOT, ITL, E2E, throughput và goodput, cùng phần xử lý mà mỗi chỉ số phản ánh.
- Đọc P50/P90/P99 để đánh giá phục vụ LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* có phân phối độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* lệch phải.
- Đặt SLO đa điều kiện, chẳng hạn TTFT < 500 ms, TPOT < 15 ms và E2E < 2 giây, rồi tính goodput.
- Nêu hai công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* có thể báo TPOT khác nhau trên cùng một lượt đo và giải thích cách định nghĩa.

## Vấn đề

Một cụm phát 15.000 token/giây nhưng 40% yêu cầu vượt hai giây từ đầu đến cuối. Nhiều người có thể rời phiên dù thông lượng cao.

Prefill bị giới hạn tính toán và nhạy với độ dài prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Decode bị giới hạn bộ nhớ và chịu ảnh hưởng kích thước batch *(chú thích: nhóm mẫu xử lý cùng lúc)*. Chờ hàng đợi đến từ vận hành, còn truyền mạng phụ thuộc kết nối và khoảng cách. Đo riêng các thành phần, đọc phân vị, rồi lấy goodput làm chỉ số gộp cho việc yêu cầu có được phục vụ đúng mục tiêu hay không.

## Khái niệm

### TTFT — Thời gian đến token đầu

`TTFT = queue_time + network_request + prefill_time`

Prompt dài làm prefill chiếm phần lớn. Theo ví dụ, Llama 3.3 70B FP8 trên H100 cần khoảng 800 ms chỉ để prefill 32K token. Thời gian chờ phụ thuộc scheduler khi có tải. Phần mạng gồm giờ truyền và TLS. TTFT đo khoảng người dùng đợi trước khi nhận token đầu, vì vậy hãy xác định điểm đặt đồng hồ và chiều mạng đã tính.

### TPOT và ITL — Thời gian giữa các token

TPOT (time per output token) thường được tính trung bình ở cấp yêu cầu sau token đầu. ITL (inter-token latency) có thể là mẫu riêng của từng khoảng giữa token liên tiếp hoặc số tổng hợp các khoảng đó. Nhiều công cụ báo một dạng trung bình, nhưng cần đọc chính xác định nghĩa.

`TPOT = (decode_forward_time + scheduler_overhead) / tokens_produced`

Trên Llama 3.3 70B và H100 có chunked prefill, TPOT trung bình trong bài khoảng 7 ms. Nếu bỏ chunking, prefill của chuỗi bên cạnh có thể đẩy khoảng giữa token lên 50 ms. Quan sát P99 để thấy đỉnh đó.

### Độ trễ đầu cuối

`E2E = TTFT + TPOT * output_tokens + network_response`

Đây là xấp xỉ dùng trong bài. Khi TTFT đã tính token đầu và TPOT tính khoảng giữa token, có N − 1 khoảng sau token đầu cho N token. Đo trực tiếp E2E từ phía client tránh cộng phần mạng hai lần. Với đầu ra trên 500 token, decode thường chiếm phần lớn. Với đầu ra ngắn và prompt dài, TTFT chiếm phần lớn. Báo E2E theo nhóm độ dài đầu ra.

### Thông lượng

`throughput = total_output_tokens / elapsed_time`

Chỉ số gộp cho biết hiệu suất cả cụm. Cần thêm phân phối độ trễ để thấy tình trạng của từng yêu cầu.

### Goodput — Mức phục vụ đạt SLO

`goodput = fraction of requests meeting (TTFT <= a) AND (TPOT <= b) AND (E2E <= c)`

Yêu cầu chỉ đạt khi thỏa tất cả ngưỡng. Bài báo tỷ lệ đạt, còn một số tài liệu dùng yêu cầu đạt SLO mỗi giây. Nhân tỷ lệ đạt với tốc độ yêu cầu để đổi đơn vị. Ví dụ 60% goodput là thấp dù thông lượng cao, còn một hệ thông lượng thấp hơn có thể nhắm tới 99% yêu cầu đạt. Bài dẫn MLPerf Inference *(chú thích: chạy mô hình đã huấn luyện để dự đoán/sinh kết quả)* v6.0 và theo dõi SLA nội bộ làm bối cảnh đo hiệu suất có ràng buộc độ trễ.

### Vì sao số trung bình chưa đủ

Phân phối độ trễ LLM lệch phải. Trong batch có chuỗi prefill dài, ví dụ 500 token với TPOT gần 7 ms và 20 token gần 60 ms có thể cho trung bình khoảng 9 ms. Bài minh họa P99 tới 65 ms khi các khoảng ở đuôi tiếp tục dao động.

Báo cùng lúc P50, P90 và P99. Khi tối ưu trải nghiệm nhóm yêu cầu chậm nhất, P99 là tín hiệu quan trọng.

### Số tham chiếu cho Llama 3.1 8B Instruct trên TRT-LLM năm 2026

- TTFT trung bình 162 ms.
- TPOT trung bình 7,33 ms.
- E2E trung bình 1.093 ms.
- TPOT P99 khoảng 10–25 ms tùy chunked prefill.

Đây là các mốc NVIDIA được dẫn. Thay model, phần cứng và tải làm số đo đổi. Bài minh họa model 70B có thể chênh 3–5 lần và H100 với B200 chênh khoảng ba lần.

### Bẫy khi so công cụ đo

- **NVIDIA GenAI-Perf:** đo khoảng đầu ra sau token đầu, tách TTFT.
- **LLMPerf:** bài gốc minh họa cách tính bình quân bao gồm TTFT, bắt đầu từ token đầu. Khi dùng kết quả thật hãy xem đúng trường metric và phiên bản, vì một công cụ có thể báo nhiều công thức.

Cho TTFT 500 ms, 100 token đầu ra và 700 ms decode sau token đầu. Cách tách TTFT báo `ITL = 700/99 = 7.07 ms`. Cách tính từ đầu yêu cầu báo `ITL = 1200/100 = 12.00 ms`. Báo tên công cụ và công thức khi công bố kết quả.

### Xây SLO

Ví dụ SLO cho chat model 70B hướng người tiêu dùng năm 2026:

- TTFT P99 ≤ 800 ms.
- TPOT P99 ≤ 25 ms.
- E2E P99 ≤ 3 giây với đầu ra dưới 300 token.
- Goodput mục tiêu ≥ 99%.

SLO doanh nghiệp trong ví dụ đặt TTFT chặt hơn (200–400 ms) và E2E linh hoạt hơn. Viết rõ từng giới hạn, đo cả ba và báo goodput. Khi tính goodput từng yêu cầu, dùng ngưỡng độ trễ tương ứng cho từng yêu cầu, rồi đánh giá phân vị trên toàn tập.

### Cách đo

- Dùng lưu lượng thật hoặc tải tổng hợp sát thực tế. Tham số ví dụ của LLMPerf là `--mean-input-tokens 800 --stddev-input-tokens 300 --mean-output-tokens 150`.
- Benchmark tại độ đồng thời gấp hai mức đỉnh.
- Chạy 30–50 lượt và lấy phân vị trên mẫu gộp.
- Công bố công cụ, phiên bản, model, phần cứng, độ đồng thời và phân phối prompt.

![Đo độ trễ từng phần và kiểm SLO kết hợp](assets/08-inference-metrics-goodput.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/inference-metrics-goodput/code/main.py) sinh phân phối độ trễ giả, áp SLO và báo goodput. Nó cũng minh họa hai cách tính TPOT trên cùng dấu vết.

[Inside an LLM Serving GPU](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?users=1) cho thấy TPOT trên NVIDIA L4. Một bước decode đọc 16,41 GB trọng số, có cận khoảng 54,7 ms ở 300 GB/giây. Lượt đo trong bài là 60,16 ms.

## Đưa vào dự án

[`outputs/skill-slo-goodput-gate.md`](/api/resources/ai-engineering/infrastructure-and-production/inference-metrics-goodput/outputs/skill-slo-goodput-gate.md) nhận tải và SLO, rồi tạo cách benchmark để chặn release trong CI/CD dựa trên goodput.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/inference-metrics-goodput/code/main.py). Sinh phân phối có 1% đuôi đột biến. Khi siết ngưỡng TPOT từ 30 ms xuống 15 ms, goodput đổi thế nào?
2. Hãng báo «15.000 token/giây trên Llama 3.3 70B H100». Nêu ba câu hỏi cần trả lời trước khi dùng số này.
3. Giải thích vì sao chunked prefill có thể giúp TPOT P99 nhiều hơn TPOT trung bình.
4. Viết SLO cho trợ lý thoại, nơi người dùng nghe token đầu. Chỉ số nào người dùng cảm nhận rõ nhất?
5. Đọc README LLMPerf và tài liệu GenAI-Perf. Tìm ba chỉ số khác mà hai công cụ định nghĩa hoặc đo khác nhau.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| TTFT | Thời gian tới token đầu | Chờ, mạng và prefill; prompt dài thường nặng prefill |
| TPOT | Thời gian mỗi token đầu ra | Thời gian decode trung bình mỗi token theo cách tính đã chọn |
| ITL | Khoảng giữa token | Khoảng giữa các token liên tiếp, có thể được công cụ tổng hợp |
| E2E | Độ trễ đầu cuối | Từ gửi yêu cầu tới hoàn tất phản hồi |
| Throughput | Token/giây | Thông lượng cả cụm, đọc cùng phân vị độ trễ |
| Goodput | Yêu cầu đạt SLO | Tỷ lệ hoặc tốc độ yêu cầu đạt mọi ngưỡng |
| P99 | Độ trễ đuôi | 99% mẫu ở mức này hoặc thấp hơn |
| SLO đa điều kiện | Đồng thời đạt các giới hạn | Chỉ cần vượt một ngưỡng là yêu cầu không đạt |
| GenAI-Perf và LLMPerf | Chênh lệch công cụ đo | Cần đối chiếu định nghĩa và cách xử lý TTFT |

## Đọc thêm

- Các định nghĩa TTFT, ITL và TPOT. [NVIDIA NIM — LLM Benchmarking Metrics](https://docs.nvidia.com/nim/benchmarking/llm/latest/metrics.html)
- Định nghĩa khác và quy trình đo. [Anyscale — LLM Serving Benchmarking Metrics](https://docs.anyscale.com/llm/serving/benchmarking/metrics)
- Đo trên triển khai thực tế. [BentoML — LLM Inference Metrics](https://bentoml.com/llm/inference-optimization/llm-inference-metrics)
- Benchmark mã nguồn mở dựa trên Ray. [LLMPerf](https://github.com/ray-project/llmperf)
- Công cụ benchmark của NVIDIA. [GenAI-Perf](https://github.com/triton-inference-server/perf_analyzer/blob/main/genai-perf/README.md)
- Bộ benchmark suy luận chuẩn hóa. [MLPerf Inference](https://mlcommons.org/benchmarks/inference-datacenter/)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/tensorrt-llm-blackwell) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/production-quantization)
