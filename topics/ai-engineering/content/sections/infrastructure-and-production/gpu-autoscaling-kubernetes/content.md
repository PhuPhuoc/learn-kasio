---
schema: 1
id: gpu-autoscaling-kubernetes
legacyId: phase-17-infrastructure-and-production/03-gpu-autoscaling-kubernetes
title: Tự động mở rộng GPU trên Kubernetes — Karpenter, KAI Scheduler và gang
  scheduling
order: 3
numLabel: "03"
durationMin: 75
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng scale theo hàng đợi)
prereq: Phase 17 · 02 (Kinh tế nền tảng suy luận), Phase 17 · 04 (Bên trong
  engine phục vụ).
summary: Có ba tầng phối hợp. Karpenter cấp node động, trong bài mất dưới một
  phút và nhanh hơn Cluster Autoscaler 40%. KAI Scheduler lập lịch theo nhóm
  (gang), nhận biết topology và hỗ trợ hàng đợi phân cấp. Nó ngăn cảnh bảy phần
  đã cấp tài nguyên phải đợi GPU thứ tám. Bộ autoscale cấp ứng dụng như NVIDIA
  Dynamo Planner và llm-d Workload Variant Autoscaler dựa trên độ sâu hàng đợi,
  mức dùng KV cache và các tín hiệu suy luận, thay cho CPU hay duty cycle của
  DCGM.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes/docs/en.md
---

`DCGM_FI_DEV_GPU_UTIL` đo tỷ lệ thời gian GPU hoạt động. Mức 100% có thể ứng với 10 hoặc 100 yêu cầu. vLLM cấp trước bộ nhớ KV nên chỉ số bộ nhớ thường thiếu tín hiệu thu nhỏ. Bài này ghép ba tầng và xem rủi ro chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* mặc định `WhenEmptyOrUnderutilized` của Karpenter khi công việc GPU đang phục vụ.



## Mục tiêu học tập

- Vẽ ba lớp tự động mở rộng, gồm cấp node, lập lịch theo nhóm và autoscale cấp ứng dụng, cùng công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* của từng lớp.
- Giải thích hạn chế của `DCGM_FI_DEV_GPU_UTIL` làm tín hiệu HPA cho vLLM, rồi nêu hai lựa chọn là độ sâu hàng đợi và mức dùng KV cache.
- Mô tả gang scheduling và bẫy cấp một phần khiến bảy trong tám GPU chờ rảnh.
- Chỉ ra chính sách `WhenEmptyOrUnderutilized` và cấu hình thay thế mà bài gợi ý cho tải GPU.

## Vấn đề

Bạn chạy dịch vụ LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* trên Kubernetes và dùng `DCGM_FI_DEV_GPU_UTIL` cho Horizontal Pod Autoscaler (HPA). Trong giờ làm việc, GPU luôn hiện 100%. Trong kịch bản của bài, HPA không đáp ứng vì tín hiệu bão hòa thiếu thông tin về phần tải tăng thêm. Thêm replica bằng tay làm TTFT giảm nhưng HPA vẫn không phản ứng theo tải.

Ở một sự cố khác, prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* một triệu token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đến lúc 2 giờ sáng. Cluster Autoscaler mất ba phút cấp node nên yêu cầu timeout.

Khi chạy model 70B cần tám GPU trên hai node, cụm có sẵn bảy GPU rải trên ba node. Cluster Autoscaler cấp node cho GPU còn thiếu. Trong bốn phút chờ node lên, bảy GPU đã giữ bị bỏ phí.

Ba dạng lỗi thuộc ba tầng. Cần ghép cấp node, lập lịch theo nhóm và tự động mở rộng theo tín hiệu ứng dụng.

## Khái niệm

### Tầng 1 · Cấp node bằng Karpenter

Karpenter theo dõi pod Pending rồi cấp node trong khoảng 45–60 giây. Ví dụ trong bài cho Cluster Autoscaler khoảng 90–120 giây với node GPU. Karpenter chọn loại instance theo ràng buộc `NodePool`. Khi pod cần một node tám H100, nó có thể cấp node phù hợp trực tiếp thay vì mở rộng một nhóm node cũ.

**Bẫy gom node.** Chính sách `consolidationPolicy: WhenEmptyOrUnderutilized` có thể đưa node đang phục vụ ra khỏi cụm để chuyển pod sang instance rẻ hơn. Với suy luận, yêu cầu đang chạy có thể gián đoạn và model 70B phải nạp lại, làm mất năng lực nhiều phút.

Cấu hình cho phép gom node trống trong pool GPU:

```yaml
disruption:
  consolidationPolicy: WhenEmpty
  consolidateAfter: 1h
```

Sau một giờ node trống, Karpenter có thể gom node. Cấu hình này giới hạn riêng quyết định consolidation. Hết hạn node, drift hoặc gián đoạn hạ tầng có chính sách riêng.

### Tầng 2 · Lập lịch theo nhóm bằng KAI Scheduler

KAI Scheduler (dự án từng có tên «Karp» theo bài gốc) bổ sung các cơ chế bên cạnh kube-scheduler mặc định:

**Gang scheduling.** Lập lịch cả nhóm hoặc hoãn toàn nhóm. Khối suy luận phân tán cần tám GPU chỉ được nhận chỗ khi đủ điều kiện của nhóm. Cấp từng phần có thể khiến bảy pod chạy rồi chờ vô hạn, vẫn tốn phí.

**Nhận biết topology.** Xét GPU cùng miền NVLink, cùng rack hoặc kết nối bằng InfiniBand để đặt pod. Với ví dụ tensor parallel của mô hình DeepSeek cỡ 67B, ưu tiên đặt trong một miền NVLink để giảm chi phí trao đổi.

**Hàng đợi phân cấp.** Các đội dùng chung GPU theo ưu tiên và quota. Tác vụ huấn luyện chỉ chiếm chỗ tài nguyên sản xuất của đội khác khi chính sách cho phép.

KAI chạy như scheduler phụ cạnh kube-scheduler. Đánh dấu workload dùng nó. Ray và vLLM production-stack có tích hợp được bài dẫn.

### Tầng 3 · Tín hiệu cấp ứng dụng

`DCGM_FI_DEV_GPU_UTIL` phản ánh tỷ lệ thời gian có công việc GPU trong khoảng lấy mẫu. 100% có thể là 10 hoặc 100 yêu cầu đồng thời. Theo chỉ số đó đơn thuần, bộ scale khó thấy tải còn chờ.

vLLM và engine tương tự cấp trước KV cache theo `--gpu-memory-utilization`. Bộ nhớ có thể gần 90% ngay với một yêu cầu. Dùng mức chiếm bộ nhớ thô để điều khiển HPA làm mất tín hiệu thu nhỏ.

**Các tín hiệu ứng dụng bài gợi ý:**

- Độ sâu hàng đợi, cụ thể là số yêu cầu chờ prefill.
- Mức dùng KV cache, tức phần block dành cho các chuỗi đang chạy.
- TTFT P99 từng replica để theo dõi SLA.
- Goodput, số yêu cầu mỗi giây đạt toàn bộ SLO.

NVIDIA Dynamo Planner và llm-d Workload Variant Autoscaler có thể dùng các tín hiệu phù hợp để thêm hoặc bớt replica, thay vai trò HPA chung trong kiến trúc suy luận.

### Chọn công cụ theo quyết định

| Quyết định mở rộng | Công cụ |
| --- | --- |
| Thêm hoặc bỏ node | Karpenter |
| Lập lịch tác vụ nhiều GPU | KAI Scheduler |
| Thêm hoặc bỏ replica | Dynamo Planner, llm-d WVA hoặc HPA tùy chỉnh theo hàng đợi |
| Chọn loại GPU | Karpenter NodePool |
| Thu hồi tài nguyên của tác vụ ưu tiên thấp | Hàng đợi KAI Scheduler |

### Tách prefill và decode làm thay đổi cách scale

Nếu tách prefill và decode như bài 17, có hai lớp pod với tín hiệu khác nhau. Prefill mở rộng theo độ sâu hàng đợi, decode theo áp lực KV cache. Bài mô tả llm-d tách thành các `Service` với bộ mở rộng riêng theo vai. Dùng bộ điều khiển cho từng nhóm để hai tín hiệu phản ánh đúng tải.

### Khởi động nguội ảnh hưởng đến mở rộng

Các biện pháp ở bài 10 giảm thời gian chờ khi phải cấp node mới. Karpenter cần khoảng 45–60 giây, rồi tải model 20 GB và khởi tạo engine. Cộng lại, yêu cầu từ trạng thái không có replica có thể chờ 2–5 phút. Giữ một nhóm worker ấm với `min_workers=1` cho đường quan trọng về SLO hoặc áp dụng checkpoint cấp ứng dụng như Modal.

### Số liệu cần nhớ

- Karpenter khoảng 45–60 giây để cấp node GPU so với 90–120 giây của Cluster Autoscaler trong ví dụ.
- KAI Scheduler giúp tránh bẫy bảy trong tám GPU bị giữ chờ.
- Dùng độ sâu hàng đợi hoặc mức dùng KV thay cho duty cycle `DCGM_FI_DEV_GPU_UTIL` ở vòng autoscale này.
- `WhenEmptyOrUnderutilized` có thể làm gián đoạn workload đang chạy. Bài chọn `WhenEmpty` và `consolidateAfter: 1h` cho pool suy luận.

![Ba tầng mở rộng phục vụ LLM trên Kubernetes](assets/03-gpu-autoscaling-kubernetes.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/gpu-autoscaling-kubernetes/code/main.py) mô phỏng ba lớp trên tải GPU đột biến. So HPA theo duty cycle, HPA theo độ sâu hàng đợi và scale có lập lịch gang bằng KAI. Demo báo số yêu cầu không được phục vụ, số phút GPU rảnh và điểm tổng hợp.

## Đưa vào dự án

[`outputs/skill-gpu-autoscaler-plan.md`](/api/resources/ai-engineering/infrastructure-and-production/gpu-autoscaling-kubernetes/outputs/skill-gpu-autoscaler-plan.md) thiết kế phương án mở rộng ba tầng từ topology cụm, hình dạng tải và SLO.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/gpu-autoscaling-kubernetes/code/main.py). Với tải đột biến, HPA theo duty cycle bỏ bao nhiêu yêu cầu mà HPA theo độ sâu hàng đợi phục vụ được? Chênh lệch đến từ đâu?
2. Thiết kế Karpenter NodePool để phục vụ Llama 3.3 70B FP8 trên H100 SXM5. Ghi rõ `capacity-type`, `disruption.consolidationPolicy`, `consolidateAfter` và taint để chặn workload không dùng GPU.
3. Khi triển khai kẹt Pending dù GPU còn trống, xác định lỗi ở Karpenter, kube-scheduler hay KAI Scheduler. Dùng số đo nào để xác nhận?
4. Chọn một tín hiệu tự mở rộng cho pod prefill tách riêng và một tín hiệu cho pod decode. Giải thích cả hai.
5. Tính chi phí do bẫy `WhenEmptyOrUnderutilized` đối với dịch vụ 24/7 có trung bình 60 lần bỏ yêu cầu mỗi ngày và TTFT P99 trên 10 giây.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Karpenter | Bộ cấp node | Autoscale node Kubernetes, có thể cấp dưới một phút |
| Cluster Autoscaler | Bộ mở rộng theo nhóm node | Bộ autoscale node dùng nhóm có sẵn, chậm hơn trong ví dụ |
| KAI Scheduler | Scheduler GPU | Scheduler phụ cho gang, topology và hàng đợi |
| Gang scheduling | Cả nhóm hoặc chờ | Lập lịch N pod như một nhóm |
| Topology awareness | Nhận biết cấu trúc mạng | Đặt pod theo miền NVLink, InfiniBand và rack |
| `DCGM_FI_DEV_GPU_UTIL` | GPU utilization | Duty cycle hoạt động GPU, thiếu thông tin hàng đợi |
| Queue depth | Yêu cầu chờ | Tín hiệu mở rộng cho nút thắt prefill |
| KV cache utilization | Áp lực KV | Tín hiệu mở rộng cho nút thắt decode |
| Consolidation | Gom node | Loại node hoặc thay bằng loại phù hợp hơn để tiết kiệm |
| `WhenEmpty` và `1h` | Gom node trống | Giới hạn consolidation ở node trống sau thời gian chờ |

## Đọc thêm

- Tài liệu thiết kế và ví dụ cấu hình. [KAI Scheduler GitHub](https://github.com/kai-scheduler/KAI-Scheduler)
- Ngữ nghĩa chính sách gián đoạn và gom node. [Karpenter Disruption Controls](https://karpenter.sh/docs/concepts/disruption/)
- Tín hiệu mở rộng của Dynamo Planner. [NVIDIA — Disaggregated LLM Inference on Kubernetes](https://developer.nvidia.com/blog/deploying-disaggregated-llm-inference-workloads-on-kubernetes/)
- Cách tích hợp KAI với RayCluster. [Ray docs — KAI Scheduler for RayClusters](https://docs.ray.io/en/latest/cluster/kubernetes/k8s-ecosystem/kai-scheduler.html)
- Hướng dẫn mở rộng cụm EKS. [AWS EKS Compute and Autoscaling Best Practices](https://docs.aws.amazon.com/eks/latest/best-practices/aiml-compute.html)
- Thiết kế Workload Variant Autoscaler. [llm-d GitHub](https://github.com/llm-d/llm-d)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/inference-platform-economics) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/vllm-serving-internals)
