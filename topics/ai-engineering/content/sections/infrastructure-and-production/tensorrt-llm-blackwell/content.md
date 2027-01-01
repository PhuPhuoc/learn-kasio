---
schema: 1
id: tensorrt-llm-blackwell
legacyId: phase-17-infrastructure-and-production/07-tensorrt-llm-blackwell
title: Biên dịch suy luận theo phần cứng — FP8 và NVFP4 trên Blackwell
order: 7
numLabel: "07"
durationMin: 75
type: Tìm hiểu
language: Python (thư viện chuẩn, tính bộ nhớ và giá FP8/NVFP4)
prereq: Phase 17 · 04 (Bên trong engine phục vụ), Phase 10 · 13 (Lượng tử hóa ).
summary: Biên dịch chuyên biệt đổi tính di động lấy thông lượng. TensorRT-LLM là
  ví dụ tối ưu cho NVIDIA Blackwell. Trên GB200 NVL72 với Dynamo điều phối,
  InferenceX của SemiAnalysis đo 0,012 USD/triệu token trên model 120B trong quý
  I–II/2026. Mốc H100 với vLLM khoảng 0,09 USD/triệu token, chênh cỡ bảy lần.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/07-tensorrt-llm-blackwell/docs/en.md
---

Stack phối hợp hai định dạng dấu phẩy động và hai kỹ thuật phục vụ. FP8 dùng cho KV cache và kernel attention nhờ dải động. NVFP4 dùng microscaling 4 bit cho trọng số và activation. Dự đoán nhiều token (MTP) và tách prefill/decode có thể tăng thêm 2–3 lần theo bài. Hỗ trợ model ngay ngày công bố (day-0) cho phép tải trọng số FP4 trực tiếp.

TRT-LLM là mã nguồn mở nhưng chuyên biệt NVIDIA, CUDA và Blackwell. Hãy tính trên hỗn hợp model và phần cứng của mình trước khi chọn.



## Mục tiêu học tập

- Giải thích vai trò của FP8 cho KV cache và attention khi trọng số dùng NVFP4.
- Tính dung lượng HBM của model lớn với BF16, FP8 và NVFP4, rồi phân tích nguồn tiết kiệm.
- Nêu các tính năng Blackwell mà TRT-LLM tận dụng, gồm FP4 day-0, MTP, phục vụ tách tầng và primitive all-to-all.
- Quyết định khi nào lợi ích chi phí trong phép so bảy lần với vLLM trên Hopper đáng để phụ thuộc NVIDIA.

## Vấn đề

Số token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* mỗi USD phụ thuộc bốn lớp. Đó là thế hệ phần cứng (Hopper H100/H200 hay Blackwell B200/GB200), độ chính xác (BF16, FP8, NVFP4), engine (vLLM, SGLang hoặc TRT-LLM) và cách điều phối (thường, tách tầng hoặc Dynamo).

Ví dụ MoE 120B chạy trên Hopper với vLLM tốn khoảng 0,09 USD/triệu token. Dùng Blackwell, TRT-LLM và Dynamo trong phép đo khác của bài tốn khoảng 0,012 USD, chênh khoảng bảy lần. Một phần kết quả đến từ phần cứng, với thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* mỗi GPU Blackwell cao hơn Hopper 11–15 lần ở cấu hình được dẫn. Phần còn lại có trọng số FP4, nháp MTP, tách prefill/decode và all-to-all qua NVLink 5 để chuyển token giữa các expert MoE.

Bài phân tích các phần đóng góp vào lợi ích và đánh đổi khi chuyển sang stack NVIDIA.

## Khái niệm

### Vì sao FP8 vẫn quan trọng cho KV cache

Bản gốc ưu tiên FP8 cho KV cache vì key và value trong attention có dải giá trị rộng. Dùng FP4 quá mạnh có thể làm mất phần đuôi phân phối và giảm chất lượng attention. Dải số mũ của FP8 giúp giữ các giá trị này tốt hơn. Mức suy giảm phụ thuộc cách lượng tử và model, nên cần đo chất lượng theo cấu hình.

NVFP4 dùng cho trọng số và activation. Mỗi block nhỏ có hệ số scale riêng, giúp biểu diễn các dải khác nhau mà tránh dùng một scale cho cả tensor. Activation trong các nhóm nhỏ có thể vừa với FP4.

Cấu hình Blackwell điển hình trong bài:

- Trọng số NVFP4 microscaling 4 bit.
- Activation NVFP4.
- KV cache FP8.
- Tích lũy attention FP32 để ổn định softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)*.

### Primitive TRT-LLM tận dụng trên Blackwell

- **Trọng số FP4 day-0:** nhà phát hành cung cấp trọng số đã ở FP4. TRT-LLM tải trực tiếp, tránh bước AWQ hoặc GPTQ sau huấn luyện cho trường hợp đó.
- **MTP:** dự đoán nhiều token theo hướng nháp rồi kiểm, cùng họ ý tưởng với EAGLE ở bài 05, tích hợp trong bản build TRT-LLM.
- **Phục vụ tách tầng:** prefill và decode ở các pool GPU riêng, chuyển KV qua NVLink hoặc InfiniBand. Xem Dynamo và cách tách ở Phase 17 · 17 (bản gốc dẫn nhầm sang bài 20).
- **Trao đổi all-to-all:** bài dẫn NVLink 5 giảm độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* liên lạc giữa expert MoE khoảng ba lần so với Hopper. MoE kernel được tối ưu cho mẫu truyền đó.
- **Microscaling NVFP4 và MXFP8:** Tensor Core Blackwell tăng tốc xử lý hệ số scale.

### Số liệu cần nhớ

- HGX B200 với TRT-LLM trên GPT-OSS-120B khoảng 0,02 USD/triệu token.
- GB200 NVL72 với Dynamo điều phối TRT-LLM khoảng 0,012 USD/triệu token.
- H100 và vLLM khoảng 0,09 USD/triệu token trên tải được bài xem là tương đương.
- Các bản cập nhật TRT-LLM tăng thông lượng 2,8 lần trong ba tháng theo bài.
- Một số phép đo cho thông lượng mỗi GPU Blackwell cao hơn Hopper 11–15 lần.
- Bài gốc đánh giá Blackwell dẫn trên các tác vụ được nộp ở MLPerf Inference *(chú thích: chạy mô hình đã huấn luyện để dự đoán/sinh kết quả)* v6.0 tháng 4/2026.

Đây là các mốc benchmark của bài. So giá điện, thuê GPU, mức sử dụng, giới hạn chất lượng và phần cứng theo cùng cách đo trước khi dự trù.

### Chi phí chất lượng của FP4

NVFP4 nén mạnh. Trọng số FP4 có thể giảm chất lượng ở suy luận nhiều bước, toán và sinh code với ngữ cảnh dài. Hiệu chuẩn theo block giúp giảm tổn thất. Một số đội giữ trọng số FP8 và dùng activation FP4 khi tổ hợp được hỗ trợ, hoặc dùng H200 với FP8. Luôn đo trên tập eval của tác vụ trước khi đưa trọng số NVFP4 vào sản xuất.

### Phụ thuộc hệ sinh thái NVIDIA

TRT-LLM chạy với C++, CUDA và các kernel NVIDIA, trong đó có thành phần sở hữu riêng. Bản build và phần tối ưu phụ thuộc loại GPU. AMD và Intel không chạy đường CUDA này. CPU host có thể tùy nền tảng và bản phân phối; ví dụ GB200 ghép GPU Blackwell với Grace dùng Arm. Nếu cần phần cứng đa hãng, có thể dùng vLLM ở tầng linh hoạt. Nếu chuyên NVIDIA, hãy đối chiếu phần tiết kiệm thực tế với chi phí chuyển đổi.

### Quy trình thực hành năm 2026

Bài nguyên bản hình dung ngân sách suy luận trên 100 triệu USD/năm, nơi chọn cấu hình phù hợp có thể đem lại chênh lệch bảy đến mười lần trong các ví dụ. Chuyển trước các tải chiếm phần lớn chi phí sang Blackwell, TRT-LLM và Dynamo sau khi benchmark. Dùng H100 với vLLM cho tầng thử nghiệm và lặp model nhanh. Kiểm định chất lượng từng model sau chuyển NVFP4 trước triển khai.

### Lợi ích cộng gộp khi tách tầng

Tách prefill và decode được trình bày ở bài 17 của Phase 17. Trên Blackwell, trọng số FP4, MTP, đặt pool tách tầng và định tuyến nhận biết cache cùng góp phần. Mức chênh bảy lần mà bài nêu giả định toàn bộ stack.

![Các tầng tối ưu trên Blackwell và TensorRT-LLM](assets/07-tensorrt-llm-blackwell.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/tensorrt-llm-blackwell/code/main.py) tính HBM, thông lượng decode khi bị giới hạn bởi băng thông và USD/triệu token cho ba cấu hình, gồm H100/BF16/vLLM, H100/FP8/vLLM và B200/NVFP4–FP8/TRT-LLM. Quan sát lợi ích cộng gộp và phần chênh lệch của từng thay đổi.

## Đưa vào dự án

[`outputs/skill-trtllm-blackwell-advisor.md`](/api/resources/ai-engineering/infrastructure-and-production/tensorrt-llm-blackwell/outputs/skill-trtllm-blackwell-advisor.md) nhận tải, cỡ model và lượng token hàng năm, rồi đánh giá lợi ích của Blackwell với TRT-LLM so với mức phụ thuộc NVIDIA.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/tensorrt-llm-blackwell/code/main.py). Với MoE 120B có 30% tham số hoạt động, tính thông lượng bị giới hạn bởi băng thông cho H100/BF16, H100/FP8 và B200/NVFP4–FP8. Bước nào tạo chênh lớn nhất?
2. Khách hàng chi 2 triệu USD/năm cho H100 và vLLM. Với chênh lệch kinh tế bảy lần của ví dụ, tính số GPU Blackwell có thể đầu tư để hoàn vốn chuyển sang TRT-LLM trong 12 tháng. Nêu giá và giả định chi phí chuyển đổi của bạn.
3. Điểm MATH giảm ba điểm sau khi chuyển trọng số NVFP4. Nêu một cách ưu tiên chất lượng bằng FP8 và một cách ưu tiên chi phí bằng hiệu chuẩn trong miền.
4. Đọc kết quả MLPerf Inference v6.0. Tác vụ nào có chênh lệch Blackwell so với Hopper nhỏ nhất và vì sao?
5. Tính HBM cho model 405B có trọng số NVFP4 và KV FP8 với ngữ cảnh 128K. Tổng dung lượng có vừa trong miền GPU của một hệ GB200 NVL72 không?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| FP8 | Số thực 8 bit | Dùng cho KV và attention nhờ dải động |
| NVFP4 | FP4 microscaling | Định dạng 4 bit NVIDIA cho trọng số và activation trên Blackwell |
| MXFP8 | FP8 microscaling | Biến thể được tăng tốc phần cứng trên Tensor Core Blackwell |
| Day-0 FP4 | Trọng số FP4 khi phát hành | Tải trọng số FP4 có sẵn mà bỏ bước chuyển sau huấn luyện |
| MTP | Dự đoán nhiều token | Cách nháp giải mã suy đoán tích hợp trong TRT-LLM |
| Disaggregated serving | Tách prefill/decode | Pool GPU riêng, trao đổi KV qua NVLink hoặc InfiniBand |
| All-to-all | Truyền giữa các expert MoE | Chuyển token tới GPU chứa expert, bài dẫn cải thiện từ NVLink 5 |
| InferenceX | Benchmark suy luận SemiAnalysis | So chi phí mỗi token theo cấu hình |

## Đọc thêm

- Kết quả MLPerf tháng 4/2026. [NVIDIA — Blackwell Ultra MLPerf Inference v6.0](https://developer.nvidia.com/blog/nvidia-blackwell-ultra-sets-new-inference-records-in-mlperf-debut/)
- NVLink 5 all-to-all và kernel MoE. [NVIDIA — MoE Inference on Blackwell](https://developer.nvidia.com/blog/delivering-massive-performance-leaps-for-mixture-of-experts-inference-on-nvidia-blackwell/)
- Tài liệu engine chính thức. [TensorRT-LLM Overview](https://nvidia.github.io/TensorRT-LLM/overview.html)
- Điều phối tách tầng trên TRT-LLM. [NVIDIA — Introducing Dynamo](https://developer.nvidia.com/blog/introducing-nvidia-dynamo-a-low-latency-distributed-inference-framework-for-scaling-reasoning-ai-models/)
- Bộ benchmark công bố số đo Blackwell. [MLPerf Inference](https://mlcommons.org/benchmarks/inference-datacenter/)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/sglang-radixattention) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/inference-metrics-goodput)
