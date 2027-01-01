---
schema: 1
id: edge-inference
legacyId: phase-17-infrastructure-and-production/12-edge-inference
title: Suy luận ở biên — Apple Neural Engine, Qualcomm Hexagon, WebGPU/WebLLM và
  Jetson
order: 12
numLabel: "12"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng trần decode theo băng thông)
prereq: Phase 17 · 04 (Bên trong engine phục vụ), Phase 17 · 09 (Lượng tử hóa
  trong sản xuất).
summary: Băng thông bộ nhớ là giới hạn chủ đạo ở decode trên thiết bị biên. DRAM
  di động khoảng 50–90 GB/giây, HBM3 trung tâm dữ liệu khoảng 2–3 TB/giây, chênh
  30–50 lần. Bài chia bức tranh năm 2026 thành bốn hướng. Apple M4/A18 Neural
  Engine đạt tới 38 TOPS với bộ nhớ hợp nhất. Qualcomm Hexagon trên Snapdragon X
  Elite và 8 Gen 4 đạt 45 TOPS trong mốc được dẫn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/12-edge-inference/docs/en.md
---

WebGPU và WebLLM chạy Llama 3.1 8B Q4 khoảng 41 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*/giây trên M3 Max, cỡ 70–80% chạy native, với 17,6 nghìn sao GitHub, API tương thích OpenAI và độ phủ di động ước tính 70–75%. Jetson Orin Nano Super 8 GB vừa Llama 3.2 3B/Phi-3. AGX Orin chạy gpt-oss-20b qua vLLM khoảng 40 token/giây, còn Jetson T4000 với JetPack 7.1 đạt gấp hai AGX Orin trong ví dụ. Bản gốc dẫn TensorRT Edge-LLM hỗ trợ EAGLE-3, NVFP4 và chunked prefill, được Bosch, ThunderSoft và MediaTek trình diễn ở CES 2026.



## Mục tiêu học tập

- Giải thích vai trò của băng thông bộ nhớ trong suy luận LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* di động và giới hạn của số TOPS khi decode bị nghẽn đọc trọng số.
- Ghép bốn đích Apple ANE, Qualcomm Hexagon, WebGPU/WebLLM và NVIDIA Jetson với tình huống phù hợp.
- Nêu chênh lệch độ phủ WebGPU năm 2026, gồm khoảng trống Firefox Android và việc hỗ trợ Safari iOS 26 trong bối cảnh bài.
- Chọn lượng tử theo từng đích, như Core ML INT4/FP16 cho ANE, QNN INT8/INT4 cho Hexagon, WebGPU Q4 cho browser, NVFP4 cho Jetson Thor.

## Vấn đề

Khách cần chatbot thoại, riêng tư mặc định, chạy offline. Llama 3.1 8B Q4 trên MacBook M3 Max khoảng 55 token/giây theo ví dụ, nhưng iPhone 16 Pro khoảng ba token/giây. Android tầm trung với Snapdragon 8 Gen 3 khoảng bảy token/giây. Chrome Android v121 trở lên có WebGPU đạt khoảng 4–8 token/giây tùy máy.

Chênh lệch phụ thuộc băng thông, kiểu lượng tử và đường runtime có truy cập được NPU hay không. Mỗi nhóm thiết bị có giải pháp khác nhau.

## Khái niệm

### Băng thông đặt trần

Decode đọc trọng số cho mỗi token trong xấp xỉ batch *(chú thích: nhóm mẫu xử lý cùng lúc)* một của bài. Một 7B Q4 có khoảng 3,5 GB trọng số. Đọc ở 50 GB/giây mất 70 ms, trần lý thuyết khoảng 14 token/giây. Ở 90 GB/giây, trần khoảng 25 token/giây. Tăng compute riêng khi đã nghẽn đọc bộ nhớ ít giúp.

HBM3 với 3 TB/giây đọc 3,5 GB trong khoảng 1,2 ms, tương đương gần 830 token/giây ở cận lý thuyết. Trọng số giống nhau, hệ thống bộ nhớ khác nhau.

### Apple Neural Engine trên M4 và A18

- Bài dẫn tới 38 TOPS và bộ nhớ hợp nhất, để CPU và accelerator dùng cùng pool.
- Core ML có thể chạy model biên dịch từ `.mlmodel` trên ANE khi được hỗ trợ. Metal Performance Shaders và PyTorch MPS là đường GPU Apple.
- Backend Metal của llama.cpp chạy trên GPU. Muốn dùng ANE, dùng đường chuyển đổi Core ML và kiểm operator nào được đặt trên ANE.
- Bài gợi ý Core ML với trọng số INT4 và activation FP16 cho app iOS.

### Qualcomm Hexagon trên Snapdragon X Elite và 8 Gen 4

- Bài dẫn tới 45 TOPS trên cấu hình Snapdragon được so. Hexagon, CPU và GPU cùng SoC, với bố trí bộ nhớ và accelerator dưới runtime.
- QNN SDK và Qualcomm AI Hub hỗ trợ chuyển từ PyTorch hoặc ONNX.
- AI Hub có sẵn chat template, Llama 3.2 và Phi-3 theo ví dụ.

### NPU Intel và AMD trên Lunar Lake, Ryzen AI 300

- Khoảng 40–50 TOPS theo cấu hình. Bài đánh giá công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* phần mềm còn sau Apple/Qualcomm, với OpenVINO đang cải thiện.
- Dùng cho ứng dụng Copilot trên Windows chạy cục bộ và máy bàn AMD/Intel. Kiểm runtime và kiến trúc CPU cụ thể vì Lunar Lake và Ryzen AI 300 là x86, còn Windows on Arm là nhóm phần cứng khác.

### WebGPU và WebLLM

- Chạy mô hình trong trình duyệt qua compute shader WebGPU mà người dùng không cần cài engine riêng.
- Llama 3.1 8B Q4 trên M3 Max khoảng 41 token/giây, cỡ 70–80% native trong phép so được dẫn.
- WebLLM khoảng 17,6 nghìn sao GitHub tại thời điểm bài, API JavaScript tương thích OpenAI và giấy phép Apache 2.0.
- Theo bối cảnh 2026 của bài, Chrome Android v121 trở lên và Safari iOS 26 có hỗ trợ, Firefox Android còn hạn chế. Độ phủ di động ước tính 70–75%. Kiểm tra WebGPU theo phiên bản, thiết bị và khả năng thực thi thực tế.

### Dòng NVIDIA Jetson

- **Orin Nano Super (8 GB):** vừa Llama 3.2 3B và Phi-3.
- **AGX Orin:** gpt-oss-20b qua vLLM khoảng 40 token/giây trong ví dụ.
- **Thor/T4000 (JetPack 7.1):** bài dẫn hiệu năng gấp hai AGX Orin và hỗ trợ EAGLE-3, NVFP4 ở cấu hình tương ứng.
- **TensorRT Edge-LLM (2026):** mang speculative decoding EAGLE-3, trọng số NVFP4 và chunked prefill sang thiết bị biên có hỗ trợ.

### Chọn lượng tử theo đích

| Đích | Định dạng | Ghi chú |
| --- | --- | --- |
| Apple ANE | Trọng số INT4, activation FP16 | Chuyển bằng Core ML |
| Qualcomm Hexagon | QNN INT8/INT4 | Bộ chuyển đổi AI Hub |
| WebGPU/WebLLM | Q4 MLC (`q4f16_1`) | `mlc_llm convert_weight` và `.wasm` biên dịch; đường này dùng định dạng MLC |
| Jetson Orin Nano | Q4 GGUF hoặc TRT-LLM INT4 | Chịu giới hạn bộ nhớ |
| Jetson AGX/Thor | NVFP4 + KV FP8 ở cấu hình hỗ trợ | Xác nhận thế hệ phần cứng; NVFP4 chuyên biệt Blackwell, chẳng hạn Thor |

### Bẫy ngữ cảnh dài ở biên

Ngữ cảnh 128K của Llama 3.1 khó giữ trên điện thoại. Máy 8 GB có thể cần 4 GB trọng số, 2 GB KV cho 32K token và phần bộ nhớ hệ điều hành, dễ hết RAM. Triển khai biên thường giữ 4K–8K hoặc cần lượng tử KV mạnh hơn, chẳng hạn Q4, sau khi kiểm chất lượng.

### Thoại là trường hợp điển hình

Tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* thoại nhạy với độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* token đầu, ví dụ mục tiêu dưới 500 ms. Suy luận cục bộ bỏ độ trễ gửi tới máy chủ. Ghép với nhận dạng giọng nói như một biến thể Whisper Turbo chạy biên để dựng vòng tương tác thoại.

### Số liệu cần nhớ

- Apple M4/A18 ANE tới 38 TOPS theo bài.
- Qualcomm Hexagon Snapdragon X Elite tới 45 TOPS theo bài.
- WebLLM M3 Max khoảng 41 token/giây với Llama 3.1 8B Q4 trong phép đo dẫn.
- AGX Orin khoảng 40 token/giây với gpt-oss-20b qua vLLM trong ví dụ.
- Băng thông bộ nhớ trung tâm dữ liệu cao hơn biên khoảng 30–50 lần trong ví dụ.
- WebGPU phủ khoảng 70–75% di động theo ước lượng của bài, với khoảng trống Firefox Android.

![Bốn đích suy luận biên](assets/12-edge-inference.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/edge-inference/code/main.py) tính trần thông lượng decode từ băng thông cho các nền tảng biên. So với số đo để tìm chỗ bộ nhớ trở thành nút thắt và phần runtime còn có thể cải thiện.

## Đưa vào dự án

[`outputs/skill-edge-target-picker.md`](/api/resources/ai-engineering/infrastructure-and-production/edge-inference/outputs/skill-edge-target-picker.md) nhận nền tảng iOS, Android, browser hoặc Jetson, model và ngân sách RAM/độ trễ, rồi chọn định dạng và đường chuyển đổi.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/edge-inference/code/main.py). Tính trần decode của 7B Q4 trên Snapdragon 8 Gen 3 băng thông khoảng 77 GB/giây. So với 6–8 token/giây thực tế trong ví dụ, đánh giá runtime dùng được bao nhiêu phần trần.
2. Thiết kế đường dự phòng cho browser Android cũ thiếu WebGPU. Dùng xử lý phía máy chủ qua cùng API tương thích OpenAI.
3. App iOS cần stream với ngữ cảnh 4K. Chọn model và định dạng để giữ bộ nhớ hoạt động dưới 4 GB trên iPhone 16.
4. Jetson AGX Orin chạy gpt-oss-20b 40 token/giây theo bài, còn Nano vừa model cỡ 3B. Thiết kế stack suy luận thống nhất cho cả hai nhóm.
5. Đánh giá WebLLM đã đủ dùng sản xuất năm 2026 chưa. Dẫn độ phủ, hiệu năng và khoảng trống Firefox Android tại mốc được phân tích.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| ANE | Apple Neural Engine | NPU trên thiết bị dòng M và A, bộ nhớ hợp nhất |
| Hexagon | NPU Qualcomm | Accelerator Snapdragon, truy cập qua QNN SDK |
| WebGPU | GPU trình duyệt | API chuẩn hóa để thực thi GPU trong trình duyệt tương thích |
| WebLLM | Runtime LLM trình duyệt | Dự án MLC-LLM, Apache 2.0 và API JS tương thích OpenAI |
| Jetson | NVIDIA ở biên | Họ Orin Nano, AGX, Thor và T4000 |
| TRT Edge-LLM | TensorRT cho biên | Engine biên với EAGLE-3 và NVFP4 ở đích hỗ trợ |
| Unified memory | Pool bộ nhớ chung | Các bộ xử lý chia sẻ vùng RAM theo hệ thống |
| Bandwidth-bound | Giới hạn bởi băng thông | Decode phụ thuộc số byte đọc mỗi giây |
| Core ML | Đường model Apple | Framework triển khai model trên CPU, GPU hoặc ANE |
| QNN | Stack Qualcomm | Qualcomm Neural Network SDK |

## Đọc thêm

- Tổng quan và benchmark LLM trên thiết bị. [On-Device LLMs State of the Union 2026](https://v-chandra.github.io/on-device-llms/)
- Họ Orin, AGX và Thor. [NVIDIA Jetson Edge AI](https://developer.nvidia.com/blog/getting-started-with-edge-ai-on-nvidia-jetson-llms-vlms-and-foundation-models-for-robotics/)
- Công bố đường TensorRT Edge-LLM cho biên. [NVIDIA TensorRT Edge-LLM](https://developer.nvidia.com/blog/accelerating-llm-and-vlm-inference-for-automotive-and-robotics-with-nvidia-tensorrt-edge-llm/)
- Thiết kế và benchmark WebLLM. [WebLLM (arXiv:2412.15803)](https://arxiv.org/html/2412.15803v2)
- Tài liệu Core ML. [Apple Core ML](https://developer.apple.com/documentation/coreml)
- Model đã chuyển đổi cho Hexagon. [Qualcomm AI Hub](https://aihub.qualcomm.com/)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/multi-region-kv-locality) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/llm-observability)
