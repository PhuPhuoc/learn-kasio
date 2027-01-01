---
schema: 1
id: vllm-production-stack-lmcache
legacyId: phase-17-infrastructure-and-production/18-vllm-production-stack-lmcache
title: Stack phục vụ sản xuất — Đưa KV khỏi GPU và định tuyến theo cache
order: 18
numLabel: "18"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng offload KV)
prereq: Phase 17 · 04 (Bên trong engine phục vụ), Phase 17 · 06
  (SGLang/RadixAttention).
summary: Stack phục vụ sản xuất ghép router, engine và observability trong
  Kubernetes. Có thể đưa KV khỏi GPU để dùng lại qua các yêu cầu hoặc engine, từ
  DRAM CPU xuống tầng đĩa/Ceph. vLLM production-stack là triển khai tham chiếu,
  LMCache là lớp offload. Bài dẫn Connector API từ vLLM 0.9.0 và đường offload
  bất đồng bộ được mô tả với vLLM 0.11.0 trong bài viết tháng 01/2026.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/18-vllm-production-stack-lmcache/docs/en.md
---

Offload thường chạy nền, nhưng trượt cache và đưa block trở lại GPU vẫn làm tăng độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*. LMCache còn hữu ích khi thiếu chỗ KV cho các yêu cầu đang chạy và có thể khôi phục từ CPU thay vì prefill lại. Phép đo 16 H100 80 GB trên bốn máy a3-highgpu-4g cho thấy native CPU offload và LMCache đều tăng thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* khi KV vượt HBM, còn tải KV nhỏ thì gần baseline với ít overhead.



## Mục tiêu học tập

- Vẽ các lớp router, engine, KV offload và observability của vLLM production-stack.
- Giải thích Connector API từ v0.9.0 và cách offload bất đồng bộ giảm thời gian chặn engine.
- Định lượng lúc LMCache trên DRAM CPU giúp ích vì KV vượt HBM và lúc nó chỉ tăng overhead.
- Chọn vLLM CPU offload cục bộ hay LMCache connector theo tải và môi trường.

## Vấn đề

vLLM dùng hết HBM và thường xuyên preempt khi tăng đồng thời. Yêu cầu bị tạm dừng, vào lại hàng đợi và prefill lại prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* 2K nhiều lần. GPU tính phần trùng thay cho công việc mới, khiến goodput thấp hơn thông lượng thô.

Mua GPU tăng chi phí theo số lượng. HBM gắn với phần cứng. DRAM CPU rẻ hơn, một socket có thể hơn 512 GB, đủ làm nơi giữ KV tạm dù chậm hơn HBM. LMCache chuyển KV sang DRAM để khôi phục lượt bị preempt hoặc dùng lại tiền tố giữa các engine.

## Khái niệm

### vLLM production-stack

Repo `github.com/vllm-project/production-stack` là triển khai tham chiếu trên Kubernetes:

- **Router:** nhận sự kiện KV để chọn engine như bài 11.
- **Engine:** worker vLLM theo GPU hoặc theo nhóm tensor/pipeline parallel.
- **Offload KV:** máy chủ LMCache hoặc connector gốc.
- **Observability:** Prometheus scrape, dashboard Grafana và trace OTel.
- **Control plane:** tìm dịch vụ, cấu hình và cập nhật cuốn chiếu.

Bài mô tả đóng gói thành Helm chart cùng lớp operator/điều phối.

### KV Offloading Connector API từ v0.9.0

Connector API cho phép cắm backend KV. Engine chuyển block cho connector lưu trên RAM, đĩa, object storage hoặc LMCache. Khi cần, connector đưa block vào lại.

Bài mô tả đường bất đồng bộ của vLLM 0.11.0 trong công bố tháng 01/2026. Engine có thể tiếp tục khi offload chạy nền trong ca thường gặp. Độ trễ và thông lượng còn phụ thuộc tỷ lệ trúng, tải và áp lực hệ thống. Tài liệu được dẫn lưu ý đường offload kernel tùy chỉnh có thể giảm thông lượng khi ít trúng và lập lịch async có giới hạn tương thích với một số kiểu suy đoán.

### CPU offload gốc và LMCache

**Native vLLM CPU offload** giữ block trên RAM host của engine đó. Triển khai gọn, tránh một chặng mạng, hữu ích khi một engine thiếu HBM.

**LMCache connector** cho phép dùng chung block qua nhiều engine với backend chia sẻ, ví dụ DRAM CPU và tầng lưu trữ Ceph/S3 nếu cấu hình hỗ trợ. Có benchmark 16 H100. Nên đánh giá khi nhiều engine phục vụ RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* hoặc template có tiền tố chung.

### Hành vi benchmark

Phép thử dùng 16 H100 80 GB trên bốn máy a3-highgpu-4g:

- KV nhỏ do prompt ngắn hoặc ít đồng thời, các cấu hình gần baseline, LMCache có overhead khoảng 3–5%.
- KV trung bình, LMCache có thể giúp nhờ tiền tố dùng lại giữa engine.
- KV vượt HBM, cả native CPU offload và LMCache tăng thông lượng rõ. LMCache có lợi hơn ở ví dụ chia sẻ được giữa engine.

### Khi LMCache có tác dụng lớn

- Nhiều tenant có system prompt chung, trong phạm vi cache và cách ly được phép.
- RAG dùng lại đoạn tài liệu thường xuyên.
- Nhiều biến thể LoRA trên cùng model cơ sở, nếu khóa cache xác nhận model và adapter tương thích. Adapter có thể ảnh hưởng KV nên không chia sẻ một cách mặc định.
- Tải preempt nhiều, với thời gian đọc từ CPU thấp hơn chi phí prefill lại.

### Khi offload có thể làm chậm

- HBM còn dư và chi phí quản lý block cao hơn lợi ích.
- Ngữ cảnh dưới 1K token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, tính lại prefill có thể nhanh hơn chuyển KV.
- Tải hẹp của một tenant thiếu trùng lặp có ích hoặc không bị preempt.

### Kết hợp với phục vụ tách tầng

Khi dùng tách prefill/decode ở bài 17, KV từ prefill có thể lưu tại LMCache nếu chưa dùng ngay. Yêu cầu sau kéo từ đó. Router ở bài 11 có thể chọn engine có KV cục bộ hoặc đường tới cache chung, tùy catalogue sự kiện và cấu hình.

### Số liệu cần nhớ

- vLLM 0.9.0 đưa Connector API theo mốc của bài.
- Công bố offload bất đồng bộ tháng 01/2026 mô tả đường từ v0.11.0. Độ trễ phụ thuộc tải và tỷ lệ trúng.
- Benchmark 16 H100 cho thấy LMCache có ích khi KV vượt HBM.
- Áp lực HBM nhỏ có thể chịu thêm 3–5% overhead.

![Cache KV cục bộ và chia sẻ giữa engine](assets/18-vllm-production-stack-lmcache.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/vllm-production-stack-lmcache/code/main.py) mô phỏng tải preempt nhiều khi có hoặc không có LMCache. Xem số lượt tránh prefill lại, tăng thông lượng và ngưỡng mức dùng HBM hòa vốn.

## Đưa vào dự án

[`outputs/skill-vllm-stack-decider.md`](/api/resources/ai-engineering/infrastructure-and-production/vllm-production-stack-lmcache/outputs/skill-vllm-stack-decider.md) nhận hình dạng tải và triển khai để chọn native offload, LMCache hoặc giữ KV trên GPU.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/vllm-production-stack-lmcache/code/main.py). Mức sử dụng HBM nào bắt đầu có lợi cho LMCache?
2. Một tenant có system prompt 6K dùng chung cho 200 truy vấn/giờ. Tính mức tiết kiệm LMCache kỳ vọng mỗi tenant.
3. LMCache server là điểm lỗi đơn. Thiết kế HA, gồm replica và đường dự phòng sang native offload hoặc prefill lại.
4. LMCache lưu lên Ceph dùng đĩa quay. Đọc 500 MB KV của prompt 4K trên 70B FP8 mất bao lâu so với prefill lại?
5. Phân tích overhead của đường bất đồng bộ vLLM 0.11.0. Chi phí xuất hiện ở bước nào và trong điều kiện nào?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Production-stack | Triển khai tham chiếu | Stack Kubernetes của vLLM với Helm và điều phối |
| Connector API | Giao diện backend KV | Gắn bộ lưu KV ngoài engine |
| Native CPU offload | Đẩy KV vào host | Giữ KV trong RAM trên cùng máy engine |
| LMCache | Cache KV cho cụm | Backend KV chia sẻ giữa engine, có thể phân tầng |
| 0.11.0 async | Offload nền | Chuyển block chồng lấp việc engine xử lý |
| Preemption | Tạm dừng để nhường chỗ | Yêu cầu nhường KV khi HBM áp lực |
| Prefix reuse | Dùng lại tiền tố | Giảm prefill cho truy vấn mở đầu giống nhau |
| Ceph tier | Tầng đĩa | Lưu cache bền hơn bên dưới DRAM |

## Đọc thêm

- Bài công bố KV Offloading Connector tháng 01/2026. [vLLM Blog — KV Offloading Connector (Jan 2026)](https://blog.vllm.ai/2026/01/08/kv-offloading-connector.html)
- Triển khai Helm và hạ tầng điều phối. [vLLM Production Stack GitHub](https://github.com/vllm-project/production-stack)
- Bài báo LMCache ở quy mô doanh nghiệp. [LMCache for Enterprise-Scale LLM Inference (arXiv:2510.09665)](https://arxiv.org/html/2510.09665v2)
- Mã nguồn connector và cache. [LMCache GitHub](https://github.com/LMCache/LMCache)
- Các bản phát hành vLLM để kiểm hành vi theo phiên bản. [vLLM 0.11.0 release notes](https://github.com/vllm-project/vllm/releases)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/disaggregated-prefill-decode) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/ai-gateways)
