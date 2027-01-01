---
schema: 1
id: self-hosted-serving-selection
legacyId: phase-17-infrastructure-and-production/28-self-hosted-serving-selection
title: Chọn engine tự host theo phần cứng và quy mô
order: 28
numLabel: "28"
durationMin: 45
type: Tìm hiểu
language: Python (thư viện chuẩn, đi qua cây quyết định chọn engine)
prereq: Các bài Phase 17 về engine, gồm 04, 06, 07, 09 và 18.
summary: Chọn engine theo phần cứng, quy mô và hệ sinh thái. Bài đặt llama.cpp,
  Ollama, vLLM và SGLang vào bốn nhóm thường gặp năm 2026, còn TGI chuyển sang
  bảo trì. llama.cpp mạnh ở CPU, nhiều model, kiểm soát lượng tử và luồng.
  Ollama tiện cài một lệnh trên laptop. Bài dẫn chậm hơn llama.cpp 15–30% và có
  thể chênh thông lượng ba lần dưới tải gần sản xuất.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/28-self-hosted-serving-selection/docs/en.md
---

**TGI** chuyển bảo trì ngày 11/12/2025, ưu tiên sửa lỗi. Đã từng mạnh về observability và tích hợp Hugging Face, thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* thấp hơn vLLM khoảng 10% trong phép so được dẫn. **vLLM** là lựa chọn sản xuất phổ thông. Bài dẫn v0.15.1 tháng 02/2026 có PyTorch 2.10, NVIDIA RTX Blackwell SM120 và tối ưu H200. **SGLang** hợp tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* nhiều lượt và tiền tố lặp; bài dẫn hơn 400.000 GPU dùng ở xAI, LinkedIn, Cursor, Oracle, GCP, Azure và AWS.

CPU ưu tiên llama.cpp. Với AMD, vLLM là đường hỗ trợ rộng, còn TRT-LLM cần GPU NVIDIA. Pipeline ví dụ phát triển bằng Ollama, staging bằng llama.cpp, sản xuất vLLM hoặc SGLang. Họ llama.cpp dùng GGUF, engine GPU thường dùng trọng số Hugging Face safetensors, nên giữ nguồn trọng số phù hợp từng tầng.



## Mục tiêu học tập

- Chọn engine theo CPU, AMD, NVIDIA Hopper/Blackwell, mức tải 1, 100, 10.000 người và chat/tác nhân/ngữ cảnh dài.
- Nêu mốc TGI vào chế độ bảo trì 11/12/2025 và lý do cân nhắc vLLM hoặc SGLang cho dự án mới.
- Mô tả pipeline dev, staging, prod và chuẩn bị định dạng trọng số.
- Giải thích lý do chọn llama.cpp cho CPU và giới hạn NVIDIA của TRT-LLM.

## Vấn đề

Đội mở dự án LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* tự host. Có người chọn Ollama, vLLM hoặc TGI vì thấy đã chạy được ở dự án trước. Các lựa chọn phục vụ nhu cầu khác nhau. Xét phần cứng trước, quy mô sau, rồi tải. Chế độ bảo trì TGI từ tháng 12/2025 ảnh hưởng mức hỗ trợ dài hạn.

## Khái niệm

### Năm engine được đối chiếu

| Engine | Nổi bật ở đâu | Ghi chú |
| --- | --- | --- |
| **llama.cpp** | CPU, biên, ít dependency, nhiều model | Kiểm soát tham số và hiệu năng CPU tốt |
| **Ollama** | Laptop, một người dùng, dễ cài | Bài dẫn chậm hơn llama.cpp 15–30%, chênh tới ba lần dưới tải lớn |
| **TGI** | Tích hợp Hugging Face và hệ có sẵn | Chế độ bảo trì từ 11/12/2025 |
| **vLLM** | Sản xuất phổ thông, nhiều người dùng | Mặc định cân nhắc trong bài, v0.15.1 tháng 02/2026 |
| **SGLang** | Nhiều lượt và tiền tố lặp | Bài dẫn triển khai hơn 400.000 GPU |

### Xét phần cứng trước

**CPU:** llama.cpp. Ollama cũng chạy được và thường có thêm overhead.

**GPU AMD:** thử vLLM có ROCm hoặc SGLang theo GPU và phiên bản được hỗ trợ. TRT-LLM là đường cho NVIDIA.

**NVIDIA Hopper (H100/H200):** thử vLLM, SGLang và TRT-LLM trên tải đại diện.

**NVIDIA Blackwell (B200/GB200):** bài 07 dẫn TRT-LLM nổi trội về thông lượng trên một số cấu hình, vLLM và SGLang là phương án đối chiếu.

**Apple Silicon:** llama.cpp qua Metal. Ollama bọc đường phục vụ cho máy phát triển.

### Xét quy mô

- **Một người, phát triển cục bộ:** Ollama để bắt đầu nhanh và có token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* sau vài giây ở tải hỗ trợ.
- **10–100 người, đội nhỏ:** thử vLLM một GPU.
- **100–10.000 người, sản xuất:** vLLM production-stack ở bài 18 hoặc SGLang.
- **Trên 10.000 người, doanh nghiệp:** cân nhắc production-stack kết hợp tách prefill/decode (bài 17) và LMCache (bài 18). Định cỡ theo độ đồng thời, cấu trúc model và SLO; số người đăng ký chỉ là đại diện thô.

### Xét loại tải

- **Chat và hỏi đáp:** vLLM là lựa chọn mặc định phổ thông trong bài.
- **Tác nhân nhiều lượt có công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, kế hoạch, bộ nhớ:** thử RadixAttention của SGLang (bài 06).
- **RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* nhiều tiền tố lặp:** thử SGLang.
- **Sinh code:** vLLM phù hợp, SGLang có thể lợi hơn nếu có cache nhiều.
- **Ngữ cảnh 128K trở lên:** vLLM có chunked prefill hoặc SGLang với KV phân tầng tùy bản và cấu hình.

### TGI chuyển sang bảo trì

Hugging Face đưa TGI vào maintenance mode ngày 11/12/2025 theo bài, với trọng tâm sửa lỗi. TGI từng có observability tốt và tích hợp model card, công cụ an toàn trong hệ Hugging Face. Hiệu năng raw được bài đánh giá thấp hơn vLLM nhẹ. Với dự án mới, ưu tiên đánh giá vLLM hoặc SGLang. Với TGI đang chạy, lập tiêu chí và kế hoạch chuyển khi cần vòng cập nhật dài.

### Mẫu pipeline giữa các môi trường

Dev (Ollama) → staging (llama.cpp) → prod (vLLM) là ví dụ. Họ llama.cpp dùng GGUF, engine GPU thường tải safetensors kiểu Hugging Face. Giữ checkpoint chuẩn và tạo định dạng, mức lượng tử phù hợp mỗi môi trường để so chất lượng. Đổi container hoặc giải lượng tử bản GGUF không phục hồi phần chính xác đã mất. Staging cần mô phỏng cấu hình production cho các phép kiểm hiệu năng cuối.

### Giới hạn Ollama khi dùng chung

Ollama thuận tiện cho thử nghiệm của một người. Lớp Go/HTTP và quản lý đồng thời đơn giản hơn có thể tăng phí xử lý khi chia sẻ. Bài ghi khả năng OpenTelemetry kém hơn trong cấu hình so sánh. Đo rõ khi nào cần chuyển sang engine sản xuất.

### Quyết định tự host hay managed

Bài 01 và 02 bàn hyperscaler managed và nền tảng suy luận. Ở đây giả định đã chọn tự host vì điều kiện lưu trú dữ liệu, model tinh chỉnh, tổng chi phí ở quy mô lớn hoặc model chuyên ngành chưa có trên nền tảng managed.

### Số liệu cần nhớ

- TGI vào bảo trì ngày 11/12/2025 theo bài.
- vLLM v0.15.1, mốc tháng 02/2026, PyTorch 2.10 và Blackwell SM120 theo bản gốc.
- SGLang hơn 400.000 GPU sản xuất trong số liệu được dẫn.
- Ollama chậm hơn llama.cpp khoảng 15–30% với tải được so và có ca chênh ba lần ở tải sản xuất.

![Chọn engine tự host từ phần cứng và tải](assets/28-self-hosted-serving-selection.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/self-hosted-serving-selection/code/main.py) đi qua cây quyết định theo phần cứng, quy mô và tải. Kết quả đưa engine và lý do.

## Đưa vào dự án

[`outputs/skill-engine-picker.md`](/api/resources/ai-engineering/infrastructure-and-production/self-hosted-serving-selection/outputs/skill-engine-picker.md) nhận ràng buộc rồi chọn engine và lập kế hoạch di chuyển.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/self-hosted-serving-selection/code/main.py) với phần cứng, quy mô và dạng tải của bạn. Đề xuất engine phù hợp với trực giác không? Đối chiếu lý do.
2. Hạ tầng có 12 H100 và tám AMD MI300X. Chọn engine và giải thích giới hạn của TRT-LLM khi muốn dùng chung hai nhóm.
3. Đội muốn dùng TGI năm 2026 vì quen vận hành. Viết trường hợp nên tiến hành di chuyển.
4. Từ Ollama ở dev sang vLLM ở sản xuất, phần lượng tử, cấu hình và observability đổi thế nào?
5. RAG có tiền tố P99 8K và dùng lại nhiều giữa tenant trong phạm vi được phép. Chọn engine rồi ghép kiến trúc bài 11 và 18.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| llama.cpp | Engine CPU | Mô hình rộng, nhiều tùy chọn và tối ưu CPU |
| Ollama | Engine tiện cho laptop | Cài một lệnh, thuận tiện dev |
| TGI | Engine Hugging Face | Chế độ bảo trì từ cuối 2025 theo bài |
| vLLM | Mặc định phổ thông | Engine GPU cho tải sản xuất rộng |
| SGLang | Engine cho tiền tố lặp | RadixAttention và phối hợp tải nhiều lượt |
| TRT-LLM | Engine CUDA NVIDIA | Tối ưu cho Blackwell và GPU NVIDIA |
| GGUF | Container cho llama.cpp | Chứa các lựa chọn K-quant |
| Production-stack | vLLM trên Kubernetes | Triển khai tham chiếu ở bài 18 |
| Pipeline dev/staging/prod | Ollama → llama.cpp → vLLM | Ví dụ chuyển runtime và định dạng trọng số |

## Đọc thêm

- So sánh bốn engine ở bối cảnh 2026. [AI Made Tools — vLLM vs Ollama vs llama.cpp vs TGI 2026](https://www.aimadetools.com/blog/vllm-vs-ollama-vs-llamacpp-vs-tgi/)
- Đối chiếu llama.cpp với Ollama. [Morph — llama.cpp vs Ollama 2026](https://www.morphllm.com/comparisons/llama-cpp-vs-ollama)
- So vLLM, TGI, TensorRT và SGLang. [n1n.ai — Comprehensive LLM Inference Engine Comparison](https://explore.n1n.ai/blog/llm-inference-engine-comparison-vllm-tgi-tensorrt-sglang-2026-03-13)
- Những lựa chọn thay thế vLLM. [PremAI — 10 Best vLLM Alternatives 2026](https://blog.premai.io/10-best-vllm-alternatives-for-llm-inference-in-production-2026/)
- Thông báo của repo TGI về trạng thái bảo trì. [TGI maintenance announcement](https://github.com/huggingface/text-generation-inference)
- Ghi chú phát hành vLLM theo phiên bản. [vLLM v0.15.1 release notes](https://github.com/vllm-project/vllm/releases)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/finops-llms) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/model-demo-interfaces)
