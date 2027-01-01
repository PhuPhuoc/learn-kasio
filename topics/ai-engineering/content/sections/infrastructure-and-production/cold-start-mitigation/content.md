---
schema: 1
id: cold-start-mitigation
legacyId: phase-17-infrastructure-and-production/10-cold-start-mitigation
title: Giảm khởi động nguội cho LLM serverless
order: 10
numLabel: "10"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng đường khởi động nguội)
prereq: Phase 17 · 02 (Kinh tế nền tảng suy luận), Phase 17 · 03 (Tự động mở rộng GPU).
summary: Một model 70B trên node mới có thể chờ khoảng 3–8 phút mới sinh token
  đầu. Với điểm cuối serverless, đó là thời gian gián đoạn mà người dùng thấy
  được.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/10-cold-start-mitigation/docs/en.md
---

Có năm lớp giảm khởi động nguội. Dùng ảnh node nạp sẵn như Bottlerocket hai volume, tải model dạng stream như NVIDIA Run:ai Model Streamer tích hợp trong vLLM, snapshot bộ nhớ GPU như Modal để khởi động lại nhanh tới 10 lần, pool replica ấm với `min_workers=1`, và tải phân tầng NVMe → DRAM → HBM như ServerlessLLM với mức giảm 10–200 lần trong nghiên cứu. Cách bổ sung là di chuyển phiên bằng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đầu vào cỡ KB thay cho KV cache cỡ GB.

Bài dẫn Modal khoảng 2–4 giây và Baseten mặc định 5–10 giây, dưới một giây với làm ấm trước trong ví dụ. Ta sẽ đo, dự toán và kết hợp các lớp theo tải.



## Mục tiêu học tập

- Liệt kê năm lớp giảm cold start và một công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* hoặc mẫu ở từng lớp.
- Tính tổng thời gian cold start cho model 70B từ cấp node, tải trọng số xuống, đưa trọng số vào HBM và khởi tạo engine.
- Giải thích vì sao chuyển token đầu vào cỡ KB trong live migration có thể tốt hơn chuyển KV cỡ GB, cùng chi phí tính lại.
- Phân tích chi phí GPU rảnh so với độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* đuôi, và nêu ngưỡng SLA khiến cần `min_workers > 0` trong ví dụ.

## Vấn đề

Điểm cuối LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* serverless giảm về 0 replica qua đêm. Tải tăng lúc 8 giờ sáng. Yêu cầu đầu chờ bốn việc:

1. Karpenter cấp node GPU trong 45–60 giây.
2. Container kéo ảnh 30 GB chứa trọng số trong 120–300 giây.
3. Engine nạp trọng số vào HBM trong 45–120 giây tùy model và lưu trữ.
4. vLLM hoặc TRT-LLM khởi tạo CUDA graph, KV cache pool và tokenizer *(chú thích: công cụ chia văn bản thành token)* trong 10–30 giây.

Bài cộng 220–510 giây, khoảng 3–8 phút, tới token đầu. SLA của bạn là hai giây. Giữ pool ấm với `min_workers=1` có thể tránh chờ nhưng trả phí một GPU cả ngày. Năm sản phẩm, mỗi sản phẩm một replica ấm, tốn `5 × 24 × 30 = 3.600` giờ GPU mỗi tháng ngay cả khi không có lượt gọi.

Mục tiêu là giữ lợi ích chi phí serverless với độ trễ gần hệ chạy thường trực.

## Khái niệm

### Lớp 1 · Ảnh node nạp sẵn với Bottlerocket

Bottlerocket trên AWS tách volume hệ điều hành và dữ liệu. Chụp snapshot volume dữ liệu với ảnh container đã kéo rồi tham chiếu snapshot ID trong `EC2NodeClass`. Node mới khởi động đã có dữ liệu trọng số trên volume cục bộ gắn cho node, có thể bỏ bước kéo ảnh và giảm phần nạp tiếp theo. Bài dẫn tích hợp Karpenter và mức tiết kiệm 2–4 phút với model lớn.

Trên GCP, mẫu tương ứng dùng ảnh VM đã chuẩn bị container layer. Trên Azure có thể dùng snapshot managed disk. Thời gian đọc lần đầu phụ thuộc cách nền tảng khôi phục block từ snapshot.

### Lớp 2 · Tải model dạng stream bằng Run:ai Model Streamer

Thay vì đợi đọc toàn bộ file một cách tuần tự, chuyển trọng số vào bộ nhớ GPU theo phần và chồng lấp đọc dữ liệu với chuẩn bị tính toán. Bản gốc minh họa theo lớp Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*, còn việc phục vụ token đầu đòi các phần cần cho lượt forward đã sẵn sàng. Run:ai Model Streamer của NVIDIA tích hợp trong vLLM, làm việc với S3, GCS và lưu trữ cục bộ. Bài dẫn thời gian nạp trọng số giảm gần một nửa với model lớn.

### Lớp 3 · Snapshot bộ nhớ GPU với Modal

Modal chụp trạng thái GPU sau nạp, gồm trọng số, CUDA graph và vùng nhớ KV theo mô tả của bài. Lượt khởi động sau giải tuần tự trực tiếp vào HBM. Bài báo tăng tốc tới 10 lần và minh họa khả năng khởi động gần giống GPU đã ấm sau khoảng hai giây. Snapshot phụ thuộc topology và loại GPU. Nếu chuyển sang SKU khác, cần tạo snapshot tương ứng.

### Lớp 4 · Pool replica ấm với min_workers=1

Giữ ít nhất một replica sẵn sàng. Chi phí là giá GPU theo giờ nhân thời gian chạy liên tục. Ví dụ model nhỏ trả 0,85–1,50 USD/giờ để tránh 30 giây, model lớn trả 4 USD/giờ để tránh năm phút. Bài xem TTFT P99 dưới 60 giây trên model 70B trở lên là mốc thường cần pool ấm hoặc cơ chế khác đã đo đáp ứng tương đương.

### Lớp 5 · Nạp phân tầng với ServerlessLLM

ServerlessLLM phân tầng lưu trữ NVMe dung lượng lớn, DRAM làm tầng đệm và HBM tốc độ cao dung lượng nhỏ. Trọng số có thể nạp trước vào DRAM rồi chuyển vào HBM khi cần. Bài báo nghiên cứu giảm độ trễ nạp nguội 10–200 lần so với đường nạp đơn giản từ đĩa. Triển khai thực tế còn sớm trong bối cảnh bài, có tích hợp với vLLM.

### Lớp bổ sung · Di chuyển phiên đang chạy

Khi node sắp mất vì thu hồi spot hoặc drain, cách thường dùng khởi động replica khác rồi chuyển hàng đợi. Live migration chuyển token đầu vào cỡ kilobyte tới nơi đã nạp model, rồi tính lại KV ở đích. Tính lại có thể rẻ hơn truyền nhiều gigabyte cache qua mạng. Mẫu này áp dụng được khi phục vụ tách tầng.

### Tính chi phí pool ấm

Với SLA TTFT P99 hai giây, tính số replica cần giữ và đường phục vụ nào nên được cấp riêng:

- Chat trực tiếp và tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* thoại giá trị cao, thử `min_workers=1–2`.
- Batch *(chú thích: nhóm mẫu xử lý cùng lúc)* nền như phân loại qua đêm, có thể giảm về 0 và chấp nhận cold start 5–10 phút.
- Gói cao cấp có thể đặt `min_workers` theo tenant với năng lực chuyên dụng.

### Đo trước khi tối ưu

Phân rã cold start model 70B trên node mới trong ví dụ:

| Giai đoạn | Thời gian | Cách giảm |
| --- | ---: | --- |
| Cấp node | 50 giây | Bottlerocket, ảnh nạp sẵn hoặc pool ấm |
| Kéo ảnh | 180 giây | Volume dữ liệu nạp sẵn, có thể bỏ bước |
| Chuyển trọng số vào HBM | 75 giây | Model streamer giảm còn khoảng nửa hoặc snapshot GPU giảm khởi tạo lại |
| Khởi tạo engine | 20 giây | Lưu và dùng lại CUDA graph khi phù hợp |
| Forward đầu tiên | 3 giây | Phần độ trễ nội tại |
| **Tổng nguội** | **328 giây** | |
| **Tổng sau giảm** | **khoảng 15 giây** | Nhanh khoảng 22 lần trong ví dụ |

### Số liệu cần nhớ

- Modal khoảng 2–4 giây với snapshot GPU trong mốc được dẫn.
- Baseten mặc định khoảng 5–10 giây, dưới một giây nếu đã làm ấm trong ví dụ.
- Model 70B khởi động từ nguội hoàn toàn khoảng 3–8 phút.
- Run:ai Model Streamer tăng tốc nạp trọng số khoảng hai lần.
- ServerlessLLM giảm độ trễ 10–200 lần ở phép đo nghiên cứu.

![Thời gian khởi động nguội của model 70B trong ví dụ](assets/10-cold-start-mitigation.png)

Kịch bản trong bài cộng 328 giây trước và khoảng 15 giây sau khi phối hợp biện pháp. Kéo ảnh và nạp trọng số chiếm 255 giây trong cấu hình nguội này.

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/cold-start-mitigation/code/main.py) mô phỏng đường khởi động với từng biện pháp bật hoặc tắt. Nó báo tổng thời gian, chi phí pool ấm và điểm hòa vốn theo tần suất yêu cầu.

## Đưa vào dự án

[`outputs/skill-cold-start-planner.md`](/api/resources/ai-engineering/infrastructure-and-production/cold-start-mitigation/outputs/skill-cold-start-planner.md) nhận SLA, cỡ model và hình dạng tải để chọn các lớp giảm cold start nên kết hợp.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/cold-start-mitigation/code/main.py). Tính tốc độ yêu cầu hòa vốn mà giữ replica ấm rẻ hơn thiệt hại từ bỏ yêu cầu do vượt SLO khi khởi động nguội.
2. Triển khai model 13B với SLA TTFT P99 ba giây. Tìm cách kết hợp ít lớp nhất để đạt mục tiêu.
3. Nạp sẵn Bottlerocket giúp bỏ kéo ảnh. Tính thời gian đưa trọng số model 70B từ NVMe tái tạo snapshot vào HBM nếu đọc 7 GB/giây.
4. Nhà cung cấp hỗ trợ snapshot GPU. Đội lo rò rỉ PII. Phân tích rủi ro thực tế và biện pháp như snapshot tạm thời, mã hóa và cách ly namespace.
5. Thiết kế pool ấm phân tầng cho khách trả tiền, dùng thử và batch. Tính số replica cho mỗi nhóm.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Cold start | Khởi động nguội | Từ yêu cầu tới token đầu trên replica mới |
| Warm pool | Số replica ấm tối thiểu | `min_workers >= 1` để luôn có replica sẵn |
| Pre-seeded image | Ảnh nạp sẵn | Node đã có layer ảnh và dữ liệu model |
| Bottlerocket | Hệ điều hành node AWS | Hệ điều hành container có mẫu snapshot volume dữ liệu |
| Model streamer | Nạp model dạng stream | Chồng lấp đọc trọng số với chuẩn bị tính toán |
| GPU snapshot | Checkpoint GPU | Lưu trạng thái sau nạp và khôi phục khi khởi động |
| Tiered loading | Nạp NVMe, DRAM, HBM | Dùng các cấp lưu trữ rồi nạp theo nhu cầu |
| Live migration | Di chuyển phiên | Chuyển token đầu vào và tính lại KV tại đích |
| `min_workers` | Replica ấm | Mức replica tối thiểu trong serverless |
| Scale-to-zero | Giảm về 0 | Tránh phí replica rảnh, chịu cold start khi tải trở lại |

## Đọc thêm

- Benchmark và kiến trúc checkpoint của Modal. [Modal — Cold start performance](https://modal.com/docs/guide/cold-start)
- Mẫu snapshot volume dữ liệu nạp trước. [AWS Bottlerocket](https://github.com/bottlerocket-os/bottlerocket)
- Chồng lấp đọc trọng số và chuẩn bị tính toán. [NVIDIA Run:ai Model Streamer](https://github.com/run-ai/runai-model-streamer)
- Cách cấu hình làm ấm trước của Baseten. [Baseten — Cold starts](https://docs.baseten.co/deployment/autoscaling/cold-starts)
- Thiết kế nạp theo tầng. [ServerlessLLM paper (USENIX OSDI'24)](https://www.usenix.org/conference/osdi24/presentation/fu)
- Mẫu di chuyển khi phục vụ tách tầng. [NVIDIA — Disaggregated LLM Inference on Kubernetes](https://developer.nvidia.com/blog/deploying-disaggregated-llm-inference-workloads-on-kubernetes/)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/production-quantization) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/multi-region-kv-locality)
