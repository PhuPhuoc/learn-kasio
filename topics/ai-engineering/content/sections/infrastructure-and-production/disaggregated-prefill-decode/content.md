---
schema: 1
id: disaggregated-prefill-decode
legacyId: phase-17-infrastructure-and-production/17-disaggregated-prefill-decode
title: Tách prefill và decode — NVIDIA Dynamo và llm-d
order: 17
numLabel: "17"
durationMin: 75
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng phục vụ tách pool và chung pool)
prereq: Phase 17 · 04 (Bên trong engine phục vụ), Phase 17 · 08 (Chỉ số suy luận).
summary: Prefill cần nhiều phép tính, decode nhạy với băng thông bộ nhớ. Tách
  chúng sang hai pool GPU giúp cấp tài nguyên đúng chỗ, rồi truyền KV qua NIXL
  bằng RDMA/InfiniBand hoặc TCP dự phòng. NVIDIA Dynamo (công bố GTC 2025, bản
  1.0 GA theo bài) điều phối bên trên vLLM, SGLang và TRT-LLM. Planner Profiler
  và SLA Planner cân tỷ lệ pool prefill/decode theo SLO.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/docs/en.md
---

NVIDIA công bố khoảng sáu lần thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* cho DeepSeek-R1 MoE trên GB200 NVL72 với Dynamo ở cấu hình độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* trung bình (06/2025). Trang sản phẩm Dynamo được bài dẫn quảng bá tới 50 lần MoE trên GB300 NVL72 so với Hopper. Mức «30 lần» là tổng hợp từ cộng đồng về toàn stack Blackwell, Dynamo và DeepSeek-R1. Bài gốc thiếu nguồn sơ cấp duy nhất cho đúng mức đó.

llm-d (Red Hat và AWS trong mô tả của bài) dùng Kubernetes, tách prefill, decode và router thành Service riêng với bộ scale theo vai trò. llm-d 0.5 thêm offload KV phân cấp, định tuyến LoRA nhận biết cache, mạng UCCL và scale về 0. Bài gốc tổng hợp mức tiết kiệm 30–40%, tức 600–800 nghìn USD/năm trên mức 2 triệu USD/năm ở cùng SLA. Đây là số gộp nhiều ca, dùng để ước lượng quy mô. Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* dưới 512 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* với đầu ra ngắn khó bù chi phí truyền KV.



## Mục tiêu học tập

- Giải thích lý do prefill và decode cần cấp GPU khác nhau và ước lượng phần lãng phí khi chạy chung.
- Vẽ router, pool prefill, pool decode và đường truyền KV qua NIXL.
- Chỉ ra điều kiện prompt và đầu ra ngắn khiến việc tách pool kém hiệu quả.
- Đối chiếu Dynamo điều phối phía trên engine với llm-d dùng primitive Kubernetes.

## Vấn đề

Bạn chạy Llama 3.3 70B trên tám H100. Tải prompt dài, đầu ra ngắn cần nhiều tính toán prefill. Tải prompt ngắn, đầu ra dài dồn chi phí vào decode. Nếu cấp cùng một cấu hình cho cả hai, có thể mua dư cả compute và băng thông HBM. Bài ước lượng 20–40% thời gian GPU bị dùng sai theo nút thắt của tải. Tách pool và dùng kết nối băng thông cao để truyền KV giúp định cỡ riêng.

## Khái niệm

### Vì sao nút thắt khác nhau

**Prefill** chạy Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* qua toàn bộ prompt, phép nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)* chiếm phần lớn. H100 FP8 cho khoảng 2.000 TFLOPS hữu dụng trong ví dụ. Một lượt forward có nhiều token để khai thác batch *(chú thích: nhóm mẫu xử lý cùng lúc)*.

**Decode** sinh mỗi lần một token trên một chuỗi và đọc nhiều trọng số ở mỗi vòng. HBM3 khoảng 3 TB/giây theo bài. Batch đồng thời cao chia sẻ lượt đọc trọng số qua các chuỗi hiệu quả hơn.

H100 xử lý được cả hai nhưng chi phí như nhau. Ở quy mô lớn, cân nhắc pool prefill H100 thiên tính toán, pool decode H200 thiên bộ nhớ hoặc dùng lượng tử mạnh hơn.

### Kiến trúc

![Đường truyền riêng cho KV và token](assets/17-disaggregated-prefill-decode-1.png)

NIXL là thư viện truyền dữ liệu giữa node, hỗ trợ đường RDMA/InfiniBand và TCP theo cấu hình. Trong ví dụ 70B FP8 với prompt 4K, cả đường chuyển cache có thể tốn 20–80 ms. Với prompt ngắn, khoản này có thể lớn hơn phần tiết kiệm khi tách.

### Dynamo và llm-d

**NVIDIA Dynamo** (công bố GTC 2025, 1.0 GA theo bài):

- Điều phối bên trên vLLM, SGLang và TRT-LLM.
- Planner Profiler đo tải, SLA Planner chọn tỷ lệ prefill/decode.
- Lõi Rust, có khả năng mở rộng qua Python.
- NVIDIA dẫn tăng khoảng sáu lần với DeepSeek-R1 MoE trên GB200 NVL72 + Dynamo ở mức độ trễ trung bình (06/2025). Con số cộng đồng tới 30 lần cho toàn stack cần đọc như xu hướng.
- Trang Dynamo dẫn tới 50 lần thông lượng MoE trên GB300 NVL72 + Dynamo so với một baseline Hopper.

**llm-d** (Kubernetes-native):

- Prefill, decode và router là các Service độc lập.
- Tín hiệu scale riêng, ví dụ hàng đợi cho prefill và mức dùng KV cho decode.
- `topologyConstraint packDomain: rack` trong ví dụ gom các nhóm prefill/decode cùng rack để truyền KV nhanh.
- Bản 0.5 trong bối cảnh 2026 thêm offload phân cấp, chọn tuyến LoRA nhận biết cache, UCCL và scale về 0.

Dynamo phù hợp khi muốn lớp điều phối phía trên engine. llm-d phù hợp đội dùng Kubernetes và primitive CNCF.

### Kinh tế

Ví dụ tổng hợp nhiều thông tin khách hàng của bản gốc:

- Chi phí 2 triệu USD/năm khi phục vụ chung prefill và decode.
- Chuyển sang tách tầng bằng Dynamo.
- Giữ số yêu cầu và SLA P99.
- Giảm 600–800 nghìn USD/năm, tức 30–40%.
- Không mua thêm phần cứng trong ví dụ.

Đây là mốc ước lượng tổng hợp. Điểm công bố gần nhất mà bài dẫn là Baseten giảm TTFT hai lần và tăng thông lượng 61% với Dynamo KV routing (10/2025), cùng dự báo VAST + CoreWeave tăng 60–130% token/USD ở tỷ lệ trúng KV 40–60% (12/2025). Định cỡ pool đúng là nguồn tiết kiệm. Tải RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* giàu prefill với tiền tố 8K trở lên có thể hưởng lợi nhiều hơn tải cân bằng.

### Khi tách tầng khó có lợi

- Prompt dưới 512 token và đầu ra dưới 200 token khiến phí chuyển KV lấn lợi ích.
- Cụm dưới bốn GPU khó có đủ lựa chọn pool.
- Đội chưa sẵn sàng vận hành hai pool với mở rộng riêng. Dynamo giúp điều phối, nhưng vẫn cần vận hành và giám sát.
- Hạ tầng thiếu RDMA phải chịu chi phí TCP cao hơn trong ví dụ.

### Tích hợp router nhận biết KV ở bài 11

Router tìm nơi có tiền tố. Nếu pool decode giữ được KV cần thiết, có thể bỏ một phần hoặc toàn bộ prefill theo cấu hình. Khi không có khớp, yêu cầu đi từ prefill tới decode. Vì vậy tỷ lệ trúng cache ảnh hưởng trực tiếp lợi ích tách pool.

### Hiệu quả của MoE trên Blackwell

GB300 NVL72 với Dynamo được bài dẫn tới 50 lần thông lượng MoE so với mốc Hopper. MoE có chuyển expert ở prefill và áp lực bộ nhớ khi decode, nên định cỡ riêng hai pool có thể hỗ trợ cả hai. Bài xem MoE là kiến trúc quan trọng trong các stack model lớn như DeepSeek-V3 và nhắc các biến thể GPT-5 như ví dụ dự kiến.

### Số liệu cần nhớ

Các hãng cập nhật benchmark thường xuyên. Đối chiếu cấu hình, workload và mốc so trước khi trích dẫn.

- DeepSeek-R1 trên GB200 NVL72 với Dynamo khoảng sáu lần ở cấu hình độ trễ trung bình. Mức «tới 30 lần» là gộp cộng đồng.
- GB300 NVL72 với Dynamo tới 50 lần MoE so với baseline Hopper được dẫn.
- Mốc kinh tế tổng hợp giảm 600–800 nghìn USD/năm trên mức 2 triệu USD, giữ SLA.
- Tải prompt trên khoảng 512 token và đầu ra trên 200 token là điểm bắt đầu khảo sát theo bài.
- Chuyển KV qua NIXL cho prompt 4K trên 70B FP8 khoảng 20–80 ms trong ví dụ.

![Tách pool prefill và pool decode](assets/17-disaggregated-prefill-decode.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/disaggregated-prefill-decode/code/main.py) mô phỏng chung và tách pool, báo thông lượng, chi phí mỗi yêu cầu và điểm giao theo độ dài prompt.

## Đưa vào dự án

[`outputs/skill-disaggregation-decider.md`](/api/resources/ai-engineering/infrastructure-and-production/disaggregated-prefill-decode/outputs/skill-disaggregation-decider.md) nhận tải và cụm, rồi đánh giá việc tách có đáng triển khai.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/disaggregated-prefill-decode/code/main.py). Prompt dài bao nhiêu thì tách pool có lợi hơn phục vụ chung?
2. Thiết kế pool prefill và decode cho RAG có tiền tố P99 8K token và đầu ra 300 token.
3. Chọn Dynamo hay llm-d cho đội dùng Kubernetes thuần, không ưu tiên Python. Giải thích.
4. Tính phí chuyển KV khoảng 500 MB cho prefill 4K trên 70B FP8. Với RDMA 100 GB/giây, phần truyền lý tưởng khoảng 5 ms. Với TCP 10 GB/giây khoảng 50 ms. Mức nào ảnh hưởng SLA của bạn?
5. MoE chọn expert khác nhau ở từng token. Phân tích việc tách pool ảnh hưởng gì đến truy cập KV, tải expert và truyền dữ liệu.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Disaggregated serving | Tách prefill/decode | Pool GPU riêng cho mỗi giai đoạn |
| NIXL | Đường truyền NVIDIA | Chuyển KV liên node qua transport hỗ trợ |
| NVIDIA Dynamo | Bộ điều phối | Chạy trên vLLM, SGLang và TRT-LLM |
| llm-d | Điều phối Kubernetes | Stack phục vụ phân tán trên Kubernetes |
| Planner Profiler | Đo workload Dynamo | Đo yêu cầu tài nguyên để định tỷ lệ pool |
| SLA Planner | Chính sách Dynamo | Cân tốc độ prefill và decode để đạt SLO |
| `packDomain: rack` | Ràng buộc topology | Xếp prefill và decode cùng rack |
| UCCL | Lớp truyền thông | Đường mạng được bài dẫn với llm-d 0.5 |
| MoE expert routing | Chọn expert mỗi token | Chuyển token đến nhóm tham số phụ trách |

## Đọc thêm

- Giới thiệu Dynamo. [NVIDIA — Introducing Dynamo](https://developer.nvidia.com/blog/introducing-nvidia-dynamo-a-low-latency-distributed-inference-framework-for-scaling-reasoning-ai-models/)
- Triển khai tách suy luận trên Kubernetes. [NVIDIA — Disaggregated LLM Inference on Kubernetes](https://developer.nvidia.com/blog/deploying-disaggregated-llm-inference-workloads-on-kubernetes/)
- Tách prefill/decode trong TensorRT-LLM. [TensorRT-LLM Disaggregated Serving blog](https://nvidia.github.io/TensorRT-LLM/blogs/tech_blog/blog5_Disaggregated_Serving_in_TensorRT-LLM.html)
- Mã nguồn và tài liệu llm-d. [llm-d GitHub](https://github.com/llm-d/llm-d)
- Ghi chú phát hành llm-d, gồm bản 0.5. [llm-d 0.5 release notes](https://github.com/llm-d/llm-d/releases)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/model-routing) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/vllm-production-stack-lmcache)
