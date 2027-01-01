---
schema: 1
id: production-quantization
legacyId: phase-17-infrastructure-and-production/09-production-quantization
title: Lượng tử hóa trong sản xuất — AWQ, GPTQ, GGUF K-quant, FP8, MXFP4 và NVFP4
order: 9
numLabel: "09"
durationMin: 75
type: Tìm hiểu
language: Python (thư viện chuẩn, so bộ nhớ và thông lượng theo định dạng)
prereq: Phase 10 · 13 (Nền tảng lượng tử hóa ), Phase 17 · 04 (Bên trong engine
  phục vụ).
summary: Chọn định dạng theo phần cứng, engine và tải. GGUF Q4_K_M hoặc Q5_K_M
  thường dùng cho CPU và thiết bị biên với llama.cpp hoặc Ollama. GPTQ phù hợp
  vLLM khi phục vụ nhiều LoRA trên một model cơ sở. Bài dẫn AWQ với kernel
  Marlin-AWQ khoảng 741 token/giây ở cỡ 7B và Pass@1 cao nhất trong nhóm INT4
  của phép so. FP8 là lựa chọn trung gian, tương thích rộng và thường ít mất
  chất lượng trên Hopper, Ada và Blackwell.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/09-production-quantization/docs/en.md
---

NVFP4 và MXFP4 dùng microscaling và cần kiểm định chất lượng theo cấu hình. Hai bẫy điển hình là hiệu chuẩn lệch miền và quên KV cache độc lập với trọng số. Model đã nén vẫn có thể cần thêm 10–30 GB KV cache ở batch *(chú thích: nhóm mẫu xử lý cùng lúc)* sản xuất.



## Mục tiêu học tập

- Nêu sáu lựa chọn lượng tử hóa và tải phù hợp ở bối cảnh 2026.
- Chọn định dạng theo phần cứng CPU/GPU, Hopper/Blackwell, engine vLLM, TRT-LLM hoặc llama.cpp và tải chat, reasoning hay nhiều LoRA.
- Tính bộ nhớ trọng số tiết kiệm và bộ nhớ KV còn lại khi chọn một định dạng.
- Giải thích vì sao tập hiệu chuẩn lệch miền có thể làm chất lượng sản xuất giảm.

## Vấn đề

Lượng tử hóa giảm dung lượng và băng thông HBM cần cho decode. Trọng số FP16 của model 70B khoảng 140 GB. Trọng số INT4 của AWQ hoặc GPTQ khoảng 35 GB trước phần scale và metadata, có thể vừa H100 còn chỗ cho KV. Với 128 chuỗi và ngữ cảnh 2K, riêng KV trong ví dụ tốn 20–30 GB.

Độ nén cao có thể giảm chất lượng, nhất là ở tác vụ suy luận nhiều bước. Dùng định dạng được engine và phần cứng hỗ trợ, rồi đo trên tải của mình.

## Khái niệm

### Sáu định dạng

| Định dạng | Bit | Tải phù hợp | Engine ví dụ |
| --- | --- | --- | --- |
| GGUF Q4_K_M / Q5_K_M | 4–5 | CPU, thiết bị biên, laptop | llama.cpp, Ollama |
| GPTQ | 4–8 | Nhiều LoRA trên vLLM | vLLM, TGI |
| AWQ | 4 | GPU trung tâm dữ liệu | vLLM (Marlin-AWQ), TGI |
| FP8 | 8 | Hopper, Ada và Blackwell | vLLM, TRT-LLM, SGLang |
| MXFP4 | 4 | Blackwell, nhiều người dùng | TRT-LLM |
| NVFP4 | 4 | Blackwell, nhiều người dùng | TRT-LLM |

### GGUF — CPU và suy luận biên

GGUF là định dạng tệp có thể chứa các biến thể như Q2_K, Q3_K_M, Q4_K_M, Q5_K_M, Q6_K và Q8_0. Q4_K_M và Q5_K_M thường được chọn để giữ chất lượng gần BF16 ở 4–5 bit tùy tác vụ. llama.cpp tối ưu mạnh suy luận CPU trong nhóm so sánh của bài.

Bản gốc dẫn khoảng 93 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*/giây với 7B chạy GGUF trong vLLM chưa tối ưu kernel GPU cho định dạng. Ưu tiên chọn GGUF từ nhu cầu CPU/biên và engine tương thích.

### GPTQ — Nhiều LoRA trong vLLM

GPTQ là thuật toán lượng tử hóa sau huấn luyện với một lượt hiệu chuẩn. Kernel Marlin giúp tăng tốc trên GPU, bài dẫn khoảng 2,6 lần so với GPTQ thiếu Marlin và đạt khoảng 712 token/giây trên 7B.

GPTQ INT4 hỗ trợ LoRA trên phiên bản vLLM được dẫn. Đây là một đường thử cho model cơ sở với 10–50 biến thể tinh chỉnh dạng LoRA. Tình trạng hỗ trợ LoRA với NVFP4 quý đầu 2026 trong bài còn hạn chế. Kiểm tra engine và phiên bản trước khi chọn.

### AWQ — Lựa chọn GPU trung tâm dữ liệu

Activation-aware Weight Quantization dựa trên activation để bảo vệ khoảng 1% trọng số có ảnh hưởng lớn. Kernel Marlin-AWQ nhanh hơn cách triển khai đơn giản khoảng 10,9 lần theo bài. Đạt khoảng 741 token/giây trên 7B và Pass@1 cao nhất trong nhóm INT4 của phép so.

Bài gợi ý AWQ làm ứng viên mặc định cho phục vụ GPU mới, GPTQ khi cần nhiều LoRA và NVFP4 nếu dùng Blackwell, cần nén mạnh và đã kiểm chất lượng.

### FP8 — Lựa chọn trung gian

FP8 là dấu phẩy động 8 bit. Trong nhiều ca, mức mất chất lượng nhỏ. Hopper và Blackwell có Tensor Core hỗ trợ, với các đường FP8 tùy model và engine. Bài gợi ý FP8 khi chất lượng reasoning, y tế và sinh code được ưu tiên. Trọng số FP8 cần khoảng gấp hai bộ nhớ INT4 trước chi phí phụ, thường có rủi ro chất lượng thấp hơn.

### MXFP4 và NVFP4 — Microscaling trên Blackwell

Mỗi block trọng số có hệ số scale riêng. Blackwell tăng tốc microscaling FP4 và lượng byte dữ liệu giá trị có thể bằng nửa FP8, tạo lợi ích kinh tế như bài 07.

Các điểm cần kiểm:

- Hỗ trợ LoRA còn hạn chế ở đầu 2026 theo bài gốc.
- Tác vụ suy luận nhiều bước có thể giảm điểm rõ rệt.
- Đo từng model trên tập eval đại diện.

### Bẫy dữ liệu hiệu chuẩn

AWQ và GPTQ dùng dữ liệu hiệu chuẩn, ví dụ C4 hoặc WikiText. Văn bản web chung có thể cho tín hiệu không phù hợp khi xác định trọng số nào quan trọng cho code, y tế hoặc pháp lý. Bài dẫn Pass@1 HumanEval có thể giảm vài điểm.

Hiệu chuẩn bằng dữ liệu cùng miền. Vài trăm mẫu đại diện thường đủ để bắt đầu. Đo trên tập eval riêng trước khi chạy sản xuất.

### Bẫy KV cache

AWQ nén trọng số xuống 4 bit. KV cache vẫn có định dạng riêng, như FP16 hoặc FP8. Ví dụ model 70B:

- Trọng số INT4 khoảng 35 GB, từ 140 GB.
- KV của 128 chuỗi × ngữ cảnh 2K khoảng 20 GB.
- Activation khoảng 5 GB.
- Tổng khoảng 60 GB trong ví dụ, có thể vừa H100 80 GB.

Chỉ nhìn kích thước trọng số bỏ sót hàng chục GB KV và phần chạy khác. Tính ngân sách HBM tổng thể. Lượng tử KV xuống FP8 hoặc INT8 là lựa chọn độc lập, tác động trực tiếp attention và cần test chất lượng riêng.

### Rủi ro AWQ INT4 với reasoning

Lập luận nhiều bước, toán và sinh code ngữ cảnh dài nhạy với lượng tử mạnh. Bài dẫn AWQ INT4 giảm 3–5 điểm MATH ở cấu hình được so. Với tải reasoning, thử FP8 hoặc BF16 nếu chất lượng quan trọng và tính phần HBM tăng.

### Hướng dẫn chọn năm 2026

- CPU/biên, bắt đầu với GGUF Q4_K_M.
- GPU cho chat thường không cần LoRA, thử AWQ.
- GPU với nhiều LoRA, thử GPTQ cùng Marlin.
- Reasoning, thử FP8 trước.
- Blackwell đã kiểm chất lượng, thử trọng số NVFP4 và KV FP8.
- Khi chưa rõ, chạy eval 1.000 mẫu cho từng ứng viên.

![Chọn lượng tử hóa từ thiết bị và tác vụ](assets/09-production-quantization.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/production-quantization/code/main.py) tính bộ nhớ trọng số, KV và activation cùng thông lượng tương đối cho sáu định dạng trên nhiều model. Quan sát lúc KV chiếm phần lớn, lúc nén trọng số mang lợi ích và lúc FP8 phù hợp.

[Inside an LLM Serving GPU](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?dtype=fp8&users=64) minh họa trên L4. Dùng FP8, trọng số giảm từ 15,28 xuống 8,81 GB, pool KV tăng từ 24.094 lên 142.369 token. Thông lượng đo với 64 người dùng tăng từ 250,85 lên 735,91 token/giây.

## Đưa vào dự án

[`outputs/skill-quantization-picker.md`](/api/resources/ai-engineering/infrastructure-and-production/production-quantization/outputs/skill-quantization-picker.md) nhận phần cứng, cỡ model, tải và mức suy giảm chấp nhận được. Kết quả là định dạng, kế hoạch hiệu chuẩn và kiểm định.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/production-quantization/code/main.py). Với 70B, 128 chuỗi đồng thời và ngữ cảnh 2K, tính tổng HBM từng định dạng. Định dạng nào vừa một H100 80 GB?
2. Chọn định dạng cho model code 7B và giải thích. Nếu giả định về chất lượng sai, bạn quay lại cấu hình nào?
3. Ước lượng cỡ tập hiệu chuẩn AWQ cho model miền y tế. Vì sao thêm dữ liệu có thể thiếu lợi ích hoặc làm tập kém đại diện?
4. Đọc bài báo hoặc ghi chú phát hành Marlin-AWQ. Viết ba câu phân tích so sánh 741 token/giây AWQ trên 7B với khoảng 712 của GPTQ trong bài, nêu rõ kernel và cấu hình đo.
5. Khi nào nên dùng trọng số AWQ với KV cache FP8? Khi nào giữ KV BF16?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| GGUF | Định dạng llama.cpp | Container lưu các biến thể lượng tử, thường dùng CPU/biên |
| Q4_K_M | K-quant 4 bit medium | Một mặc định GGUF phổ biến |
| GPTQ | Lượng tử hóa sau huấn luyện | Có hiệu chuẩn, ví dụ INT4, hỗ trợ LoRA trong cấu hình vLLM phù hợp |
| AWQ | Lượng tử dựa trên activation | Giữ trọng số quan trọng, có Marlin-AWQ trên GPU |
| Marlin | Kernel INT4 nhanh | CUDA kernel tối ưu phép nhân trên GPU tương thích |
| FP8 | Số thực 8 bit | Mức chính xác trung gian trên phần cứng hỗ trợ |
| MXFP4 / NVFP4 | FP4 microscaling | Scale theo block và tăng tốc trên Blackwell |
| Tập hiệu chuẩn | Dữ liệu calibration | Chọn tham số lượng tử, cần đại diện cho miền |
| Lượng tử KV | KV FP8 hoặc INT8 | Giảm dung lượng KV độc lập với trọng số, ảnh hưởng attention |

## Đọc thêm

- Benchmark so sánh các định dạng. [VRLA Tech — LLM Quantization 2026](https://vrlatech.com/llm-quantization-explained-int4-int8-fp8-awq-and-gptq-in-2026/)
- Thông lượng theo định dạng trong vLLM. [Jarvis Labs — vLLM Quantization Complete Guide](https://jarvislabs.ai/blog/vllm-quantization-complete-guide-benchmarks)
- Cách chọn giữa GGUF, AWQ, GPTQ và bitsandbytes. [PremAI — GGUF vs AWQ vs GPTQ vs bitsandbytes 2026](https://blog.premai.io/llm-quantization-guide-gguf-vs-awq-vs-gptq-vs-bitsandbytes-compared-2026/)
- Định dạng cùng cờ cấu hình được hỗ trợ. [vLLM docs — Quantization](https://docs.vllm.ai/en/latest/features/quantization/index.html)
- Phương pháp AWQ gốc. [AWQ paper (arXiv:2306.00978)](https://arxiv.org/abs/2306.00978)
- Phương pháp GPTQ gốc. [GPTQ paper (arXiv:2210.17323)](https://arxiv.org/abs/2210.17323)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/inference-metrics-goodput) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/cold-start-mitigation)
