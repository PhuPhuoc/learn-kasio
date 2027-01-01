---
schema: 1
id: speculative-decoding-server
legacyId: phase-19-capstone-projects/14-speculative-decoding-server
title: Server suy luận giải mã suy đoán (Speculative Decoding)
order: 14
numLabel: "14"
durationMin: 1800
type: Capstone
language: Python (phục vụ), C++ / CUDA (kiểm tra kernel), YAML (cấu hình)
prereq: Phase 3 (học sâu), Phase 7 (transformer ), Phase 10 (LLM từ đầu), Phase
  17 (hạ tầng)
summary: Giải mã suy đoán — một mô hình nháp (draft) rẻ tiền đề xuất token, mô
  hình đích (target) xác minh chúng trong một lượt — giờ đã là một tối ưu sẵn
  sàng cho sản xuất, không còn là một mẹo nghiên cứu. EAGLE-3 trong vLLM 0.7 đạt
  thông lượng gấp 2,5-3 lần trên lưu lượng thực. P-EAGLE (AWS 2026) đẩy suy đoán
  song song đi xa hơn nữa. SpecForge của SGLang huấn luyện các draft head ở quy
  mô lớn. Trung tâm Speculators của Red Hat công bố các draft đã căn chỉnh cho
  các mô hình mở phổ biến. TensorRT-LLM biến giải mã suy đoán thành tính năng
  hạng nhất trên NVIDIA. Ngăn xếp phục vụ sản xuất năm 2026 là vLLM hoặc SGLang
  với draft họ EAGLE, lượng tử hóa FP8 hoặc INT4, và HPA dựa trên queue-wait.
  Capstone này yêu cầu phục vụ hai mô hình mở đạt thông lượng gấp 2,5 lần cơ sở
  trở lên kèm báo cáo độ trễ đuôi đầy đủ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/14-speculative-decoding-server/docs/en.md
---

**Phase liên quan:** P3 · P7 · P10 · P17

## Vấn đề

Giải mã suy đoán trở thành hàng hóa đại chúng vào năm 2026. Các draft head EAGLE-3 được huấn luyện trên trạng thái ẩn của mô hình đích và dự đoán trước N token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*; mô hình đích xác minh trong một lượt duy nhất. Tỷ lệ chấp nhận 60-80% dịch thành thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* đầu-cuối gấp 2-3 lần. vLLM 0.7 tích hợp điều này một cách gốc. SGLang + SpecForge cho bạn quy trình huấn luyện. Speculators của Red Hat công bố các draft đã căn chỉnh cho Llama 3.3 70B, Qwen3-Coder-30B MoE, GPT-OSS-120B.

Kỹ nghệ nằm ở vận hành phục vụ, không phải ở mô hình. Tỷ lệ chấp nhận trôi theo phân phối lưu lượng (ShareGPT so với mã so với dữ liệu chuyên ngành). Độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* đuôi khi bị từ chối tệ hơn so với không suy đoán — bạn phải báo cáo p99 ở nhiều kích thước batch *(chú thích: nhóm mẫu xử lý cùng lúc)*, không chỉ token/giây ở trạng thái ổn định. Chi phí trên 1M token so với API của Anthropic / OpenAI là đòn bẩy tạo độ tin cậy.

## Khái niệm

Giải mã suy đoán có hai lớp. Một mô hình **nháp** (draft) (draft head EAGLE-3, ngram, hoặc mô hình nhỏ hơn được căn chỉnh với mô hình đích) đề xuất k token ứng viên mỗi bước. Mô hình **đích** (target) xác minh toàn bộ k token trong một lượt; bất kỳ tiền tố nào được chấp nhận sẽ thay thế đường tham lam. Tỷ lệ chấp nhận phụ thuộc vào sự căn chỉnh giữa draft và target cùng phân phối đầu vào.

EAGLE-3 vượt qua draft ngram trên hầu hết lưu lượng. P-EAGLE chạy suy đoán song song cho những cây draft sâu hơn. Đánh đổi: độ trễ P99 khi bị từ chối cao hơn vì lượt xác minh lớn hơn. Cấu hình phục vụ phải báo cáo độ trễ chia theo khoảng kích thước batch để làm lộ điều này.

Việc triển khai dùng Kubernetes. vLLM 0.7 chạy một bản sao cho mỗi GPU hoặc mỗi mảnh song song tensor. HPA tự co giãn theo queue-wait thay vì CPU. Lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* FP8 (Marlin) và INT4 (AWQ) giữ bộ nhớ GPU trong giới hạn H100 / H200. Báo cáo đầu-cuối gồm thông lượng, tỷ lệ chấp nhận, p50/p99 ở batch 1/8/32, và $/1M token.

## Kiến trúc

```
request ingress
    |
    v
vLLM server (0.7) or SGLang (0.4)
    |
    +-- draft: EAGLE-3 heads | P-EAGLE parallel | ngram fallback
    +-- target: Llama 3.3 70B | Qwen3-Coder-30B | GPT-OSS-120B
    |     quantized FP8-Marlin or INT4-AWQ
    |
    v
verify pass: batch k draft tokens through target
    |
    v (accept prefix; resample for rejected suffix)
    v
token stream back to client
    |
    v
Prometheus metrics: throughput, acceptance rate, queue wait, latency p50/p99
    |
    v
HPA on queue-wait metric
```

## Ngăn xếp

- Phục vụ: vLLM 0.7 hoặc SGLang 0.4
- Phương pháp suy đoán: draft head EAGLE-3, suy đoán song song P-EAGLE, dự phòng ngram
- Huấn luyện draft: SpecForge (SGLang) hoặc Red Hat Speculators
- Mô hình đích: Llama 3.3 70B, Qwen3-Coder-30B MoE, GPT-OSS-120B
- Lượng tử hóa: FP8 (Marlin), INT4 AWQ
- Triển khai: Kubernetes + NVIDIA device plugin; HPA trên chỉ số queue-wait
- Đánh giá: ShareGPT, MT-Bench-v2, GSM8K, HumanEval để đo tỷ lệ chấp nhận theo độ trải rộng miền
- Tham chiếu: giải mã suy đoán của TensorRT-LLM làm đường cơ sở của nhà cung cấp

![Sơ đồ minh họa](assets/cf-spec-decode.png)

## Xây dựng nó

1. **Chuẩn bị mô hình đích.** Chọn Llama 3.3 70B. Lượng tử hóa sang FP8 qua Marlin. Triển khai dưới vLLM 0.7 trên 1xH100 (hoặc 2x song song tensor).

2. **Nguồn draft.** Lấy một draft head EAGLE-3 đã căn chỉnh từ Red Hat Speculators (hoặc huấn luyện một cái qua SpecForge). Nạp vào cấu hình giải mã suy đoán của vLLM.

3. **Số liệu cơ sở.** Trước khi suy đoán: token/s ở batch 1/8/32, độ trễ p50/p99, mức sử dụng GPU. Công bố.

4. **Bật EAGLE-3.** Đổi cấu hình; chạy lại cùng bộ đánh giá. Báo cáo mức tăng tốc, tỷ lệ chấp nhận, độ lệch độ trễ đuôi p99.

5. **P-EAGLE.** Bật suy đoán song song; đo cây draft sâu hơn so với EAGLE-3 tuần tự. Báo cáo điểm uốn nơi P-EAGLE giúp ích so với gây hại.

6. **Lưu lượng theo miền.** Chạy ShareGPT so với HumanEval so với lưu lượng chuyên ngành qua cùng server. Đo tỷ lệ chấp nhận theo từng phân phối. Xác định khi nào draft bị trôi.

7. **Mô hình đích thứ hai.** Chạy cùng quy trình trên Qwen3-Coder-30B MoE. Draft khó hơn (nhiễu định tuyến MoE). Báo cáo.

8. **K8s HPA.** Triển khai dưới K8s với HPA theo dõi `queue_wait_ms`. Chứng minh khả năng mở rộng khi tải tăng gấp ba lần.

9. **So sánh chi phí.** Tính $/1M token so với Anthropic Claude Sonnet 4.7 và OpenAI GPT-5.4 trên cùng bộ đánh giá. Công bố.

## Sử dụng nó

```
$ curl https://infer.example.com/v1/chat/completions -d '{"messages":[...]}'
[serve]     vLLM 0.7, Llama 3.3 70B FP8, EAGLE-3 active
[decode]    bs=8, accepted_tokens_per_step=3.2, acceptance_rate=0.76
[latency]   first-token 42ms, full-response 980ms (620 tokens)
[cost]      $0.34 per 1M output tokens at sustained throughput
```

## Giao nộp nó

`outputs/skill-inference-server.md` mô tả sản phẩm bàn giao. Một ngăn xếp phục vụ đã đo đạc với giải mã suy đoán, một báo cáo đánh giá đầy đủ, và một triển khai K8s.

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | Mức tăng tốc đo được so với cơ sở | Thông lượng gấp 2,5 lần trở lên ở chất lượng tương đương trên hai mô hình |
| 20 | Tỷ lệ chấp nhận trên lưu lượng thực tế | Báo cáo tỷ lệ chấp nhận theo từng phân phối |
| 20 | Kỷ luật độ trễ đuôi P99 | p99 ở batch 1/8/32 có và không có suy đoán |
| 20 | Vận hành | Triển khai K8s, HPA theo queue-wait, rollout êm |
| 15 | Báo cáo và phương pháp luận | Giải thích rõ ràng điều gì đã thay đổi và vì sao |
| **100** | | |

## Bài tập

1. Đo sự suy giảm tỷ lệ chấp nhận khi draft lệch một phiên bản so với target (ví dụ trôi Llama 3.3 -> 3.4). Xây dựng một cảnh báo giám sát.

2. Cài đặt ngram-fallback: nếu tỷ lệ chấp nhận EAGLE-3 giảm dưới một ngưỡng, chuyển sang draft ngram. Báo cáo cải thiện độ tin cậy.

3. Chạy một thực nghiệm MoE có đối chứng: cùng Qwen3-Coder-30B với nhiễu định tuyến được tiêm vào so với không có. Đo độ nhạy của tỷ lệ chấp nhận draft.

4. Mở rộng sang H200 (141 GB). Báo cáo khoảng dư kích thước mô hình trên mỗi bản sao đạt được và liệu bạn có thể phục vụ Llama 3.3 70B không lượng tử hóa hay không.

5. Đánh giá chuẩn giải mã suy đoán của TensorRT-LLM trên cùng phần cứng H100. Báo cáo nơi nó thắng so với vLLM.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| Mô hình draft | "Speculator" | Mô hình nhỏ đề xuất N token để target xác minh |
| EAGLE-3 | "Kiến trúc draft 2026" | Draft head huấn luyện trên trạng thái ẩn của target; ~75% chấp nhận |
| P-EAGLE | "Suy đoán song song" | Cây các nhánh draft được xác minh trong một lượt của target |
| Tỷ lệ chấp nhận | "Tỷ lệ trúng" | Phần token draft được chấp nhận mà không cần lấy mẫu lại |
| Lượng tử hóa | "FP8 / INT4" | Trọng số độ chính xác thấp hơn để chứa nhiều mô hình hơn trong bộ nhớ GPU |
| Queue wait | "Chỉ số HPA" | Thời gian một request chờ trong hàng đợi trước khi suy luận bắt đầu |
| Trung tâm Speculators | "Draft đã căn chỉnh" | Trung tâm của Red Hat Neural Magic chứa các draft EAGLE cho các mô hình mở phổ biến |

## Đọc thêm

- [Tài liệu EAGLE và P-EAGLE của vLLM](https://docs.vllm.ai) — ngăn xếp phục vụ tham chiếu
- [P-EAGLE (AWS 2026)](https://aws.amazon.com/blogs/machine-learning/p-eagle-faster-llm-inference-with-parallel-speculative-decoding-in-vllm/) — bài báo và tích hợp giải mã suy đoán song song
- [SGLang SpecForge](https://github.com/sgl-project/SpecForge) — quy trình huấn luyện draft head
- [Red Hat Speculators](https://github.com/neuralmagic/speculators) — trung tâm draft đã căn chỉnh
- [Giải mã suy đoán của TensorRT-LLM](https://nvidia.github.io/TensorRT-LLM/) — giải pháp thay thế của nhà cung cấp
- [Kiến trúc phục vụ của Fireworks.ai](https://fireworks.ai/blog) — tham chiếu thương mại
- [Bài báo EAGLE-3 (arXiv:2503.01840)](https://arxiv.org/abs/2503.01840) — bài báo phương pháp
- [Kho mã vLLM](https://github.com/vllm-project/vllm) — mã nguồn và các bộ đánh giá

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/mcp-server-with-registry) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/constitutional-safety-harness)
