---
schema: 1
id: end-to-end-fine-tuning-pipeline
legacyId: phase-19-capstone-projects/07-end-to-end-fine-tuning-pipeline
title: Pipeline tinh chỉnh end-to-end (Từ dữ liệu đến SFT đến DPO đến phục vụ)
order: 7
numLabel: "07"
durationMin: 2100
type: Capstone
language: Python (pipeline), YAML (cấu hình), Bash (script)
prereq: Phase 2 (ML), Phase 3 (học sâu), Phase 7 (transformer ), Phase 10 (LLM
  từ đầu), Phase 11 (kỹ thuật LLM), Phase 17 (hạ tầng), Phase 18 (an toàn)
summary: Một mô hình loại 8B được huấn luyện trên dữ liệu của bạn, căn chỉnh DPO
  trên sở thích của bạn, lượng tử hóa, giải mã suy đoán (speculative decoding),
  và phục vụ với $/1M token đo lường được. Bộ công cụ mở năm 2026 là Axolotl
  v0.8, TRL 0.15, Unsloth để lặp nhanh, GPTQ/AWQ/GGUF để lượng tử hóa, vLLM 0.7
  với EAGLE-3 để phục vụ. Capstone là chạy toàn bộ pipeline một cách tái lập
  được (vào bằng YAML, ra endpoint được phục vụ) và công bố thẻ mô hình theo
  Model Openness Framework 2026.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/07-end-to-end-fine-tuning-pipeline/docs/en.md
---

**Phase liên quan:** P2 · P3 · P7 · P10 · P11 · P17 · P18

## Vấn đề

Mọi nhóm AI nghiêm túc năm 2026 đều có một pipeline tinh chỉnh sẵn sàng dùng. Không phải vì họ phát hành một mô hình nền frontier, mà vì thích ứng xuống dưới — SFT theo miền, DPO theo sở thích có nhãn, bản nháp chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* cho giải mã suy đoán, phục vụ với EAGLE-3 — là nơi có những thắng lợi đo lường được. Axolotl v0.8 xử lý cấu hình SFT đa GPU. TRL 0.15 xử lý DPO và GRPO. Unsloth giúp lặp nhanh trên một GPU. vLLM 0.7 với EAGLE-3 đẩy thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* giải mã lên 2-3x mà không mất chất lượng. Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* đã hoạt động; kỹ thuật nằm ở các file YAML, vệ sinh dữ liệu, và kỷ luật đánh giá.

Bạn sẽ chạy một mô hình nền 8B đến 14B (Llama 3.1 8B, Qwen3 14B, hoặc Gemma 3 12B) qua SFT rồi DPO trên dữ liệu đặc thù nhiệm vụ, lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* để phục vụ, và đo mức tăng so với lm-evaluation-harness, RewardBench-2, MT-Bench-v2, và MMLU-Pro. Bạn sẽ tạo một thẻ mô hình theo Model Openness Framework 2026. Điểm mấu chốt là tính tái lập: một lệnh chạy lại toàn bộ pipeline từ đầu đến cuối.

## Khái niệm

Pipeline có năm giai đoạn. **Dữ liệu**: khử trùng lặp (MinHash / Datatrove), lọc chất lượng (bộ phân loại kiểu Nemotron-CC), làm sạch PII, kiểm tra vệ sinh phân chia so với nhiễm bẩn từ bộ đánh giá chuẩn *(chú thích: bộ bài kiểm tra cố định để so sánh mô hình)* công khai. **SFT**: YAML Axolotl, ZeRO-3 trên 8xH100, lịch cosine, đóng gói chuỗi (packed sequences), 2-3 epoch. **DPO hoặc GRPO**: cấu hình TRL, 1 epoch, các cặp sở thích do người gán nhãn hoặc do mô hình phán xét, tinh chỉnh beta. **Lượng tử hóa**: GPTQ + AWQ + GGUF để linh hoạt triển khai. **Phục vụ**: vLLM 0.7 với các đầu suy đoán EAGLE-3 (hoặc SGLang với SpecForge), triển khai trên K8s, HPA theo độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* hàng đợi.

Các ablation là sản phẩm bàn giao: chỉ-SFT so với SFT+DPO so với SFT+GRPO trên ba bộ đánh giá chuẩn đặc thù nhiệm vụ. Số liệu phục vụ: token/giây ở batch 1 / 8 / 32, tỷ lệ chấp nhận EAGLE-3, $/1M token. Đánh giá an toàn: tỷ lệ vượt qua Llama Guard 4. Thẻ mô hình: đánh giá thiên lệch, hạt giống tái lập, giấy phép dữ liệu.

## Kiến trúc

```
raw data (HF datasets + internal)
    |
    v
Datatrove dedup + Nemotron-CC quality filter + PII scrub
    |
    v
split hygiene (MMLU-Pro contamination check)
    |
    v
Axolotl SFT config (YAML)  ---> 8xH100, ZeRO-3
    |
    v
TRL DPO / GRPO config       ---> 4xH100, 1 epoch
    |
    v
GPTQ + AWQ + GGUF quantize
    |
    v
vLLM 0.7 + EAGLE-3 speculative decoding
    |
    v
K8s deployment, HPA on queue-wait
    |
    v
lm-eval-harness + RewardBench-2 + MT-Bench-v2 + MMLU-Pro
    |
    v
model card (2026 MOF) + safety eval (Llama Guard 4)
```

## Công nghệ

- Dữ liệu: Datatrove để khử trùng lặp, bộ phân loại Nemotron-CC cho chất lượng, Presidio cho PII
- Mô hình nền: Llama 3.1 8B, Qwen3 14B, hoặc Gemma 3 12B
- SFT: Axolotl v0.8 với ZeRO-3, Flash Attention 3, đóng gói chuỗi
- Tinh chỉnh theo sở thích: TRL 0.15 cho DPO hoặc GRPO; Unsloth cho lặp trên một GPU
- Lượng tử hóa: GPTQ (Marlin), AWQ, GGUF qua llama.cpp
- Phục vụ: vLLM 0.7 với giải mã suy đoán EAGLE-3 (hoặc SGLang 0.4 + SpecForge)
- Đánh giá: lm-evaluation-harness, RewardBench-2, MT-Bench-v2, MMLU-Pro
- Đánh giá an toàn: Llama Guard 4, ShieldGemma-2
- Hạ tầng: Kubernetes + NVIDIA device plugin, HPA theo chỉ số độ trễ hàng đợi
- Quan sát: W&B cho huấn luyện, Langfuse cho suy luận

![Sơ đồ minh họa](assets/ce-finetune-stages.png)

## Cách xây dựng

1. **Pipeline dữ liệu.** Chạy khử trùng lặp Datatrove trên kho văn bản thô. Áp dụng bộ phân loại chất lượng kiểu Nemotron-CC. Presidio làm sạch PII. Ghi các phần chia train/val với hạt giống tường minh.

2. **Kiểm tra nhiễm bẩn.** Với mỗi phần chia validation, tính MinHash so với các tập kiểm tra MMLU-Pro, MT-Bench-v2, RewardBench-2. Loại bỏ mọi trùng lặp.

3. **SFT bằng Axolotl.** YAML với ZeRO-3, FA3, đóng gói chuỗi. 2-3 epoch trên 8xH100. Ghi log vào W&B.

4. **DPO / GRPO bằng TRL.** Lấy checkpoint SFT, chạy một epoch DPO trên các cặp sở thích (hoặc GRPO với phần thưởng kiểm chứng được trên toán/code). Quét beta.

5. **Lượng tử hóa.** Tạo ba bản lượng tử: GPTQ-INT4-Marlin, AWQ-INT4, GGUF-Q4_K_M cho llama.cpp. Ghi lại kích thước và thông lượng danh nghĩa.

6. **Phục vụ với giải mã suy đoán.** Cấu hình vLLM 0.7 với các đầu nháp EAGLE-3 huấn luyện qua Red Hat Speculators. Đo tỷ lệ chấp nhận và độ trễ đuôi ở batch 1 / 8 / 32. Báo cáo $/1M token so với Anthropic / OpenAI trên cùng bộ đánh giá.

7. **Ma trận đánh giá.** Chạy lm-eval-harness, RewardBench-2, MT-Bench-v2, MMLU-Pro trên mô hình nền, chỉ-SFT, SFT+DPO, SFT+GRPO. Tạo một bảng.

8. **Đánh giá an toàn.** Tỷ lệ vượt qua Llama Guard 4 trên tập dev. Bộ lọc đầu ra ShieldGemma-2.

9. **Thẻ mô hình.** Mẫu MOF 2026: dữ liệu, huấn luyện, đánh giá, an toàn, giấy phép, phần tái lập với các YAML và commit SHA.

## Cách sử dụng

```
$ ./pipeline.sh config/llama3.3-8b-domainX.yaml
[data]    300k deduped, 12k filtered, 280k accepted (seed=7)
[SFT]     3 epochs, 8xH100, 6h12m, val loss 1.42 -> 1.03
[DPO]     1 epoch, beta=0.08, 4xH100, 1h40m
[quant]   GPTQ-INT4 4.6 GB, AWQ-INT4 4.8 GB, GGUF-Q4_K_M 5.1 GB
[serve]   vLLM 0.7, EAGLE-3 acceptance 0.74, p99 126ms @ bs=8
[eval]    MMLU-Pro +3.2, MT-Bench-v2 +0.41, RewardBench-2 +0.08
[card]    model-card.md generated under 2026 MOF
```

## Bàn giao

`outputs/skill-finetuning-pipeline.md` mô tả sản phẩm bàn giao. Một lệnh duy nhất chạy dữ liệu qua SFT, qua DPO, qua lượng tử hóa, qua phục vụ, qua đánh giá, và xuất ra một thẻ mô hình + endpoint được phục vụ.

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | Chênh lệch đánh giá so với mô hình nền | Mức tăng đo được trên các nhiệm vụ mục tiêu (MMLU-Pro, MT-Bench-v2, đặc thù nhiệm vụ) |
| 20 | Tính tái lập của pipeline | Một lệnh chạy lại từ đầu đến cuối với hạt giống giống hệt |
| 20 | Vệ sinh dữ liệu | Tỷ lệ khử trùng lặp, độ phủ làm sạch PII, kiểm tra nhiễm bẩn xanh |
| 20 | Hiệu quả phục vụ | token/giây ở bs=1/8/32, tỷ lệ chấp nhận EAGLE-3, $/1M token |
| 15 | Thẻ mô hình + đánh giá an toàn | Độ đầy đủ MOF 2026 + tỷ lệ vượt qua Llama Guard 4 |
| **100** | | |

## Bài tập

1. Chạy chỉ-SFT so với SFT+DPO so với SFT+GRPO trên cùng bộ đánh giá chuẩn đặc thù nhiệm vụ. Báo cáo phương pháp sở thích nào thắng và thắng bao nhiêu.

2. Đổi Llama 3.1 8B sang Qwen3 14B. Đo $/1M token ở chất lượng tương đương.

3. Đo tỷ lệ chấp nhận EAGLE-3 trên dữ liệu theo miền so với ShareGPT chung. Báo cáo chênh lệch và ý nghĩa của nó với ngân sách độ trễ.

4. Xuất 1% dữ liệu bị nhiễm bẩn (rò rỉ đáp án MMLU-Pro vào dữ liệu huấn luyện) và chạy lại đánh giá. Quan sát độ chính xác MMLU-Pro tăng một cách phi thực tế. Xây dựng một cổng CI kiểm tra nhiễm bẩn bắt được điều này.

5. Thêm LoRA SFT như một lựa chọn thay cho tinh chỉnh đầy đủ. Đo khoảng cách chất lượng ở mức bộ nhớ thấp hơn 10 lần.

## Thuật ngữ chính

| Thuật ngữ | Mọi người hay nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| Axolotl | "Trình huấn luyện SFT" | Trình huấn luyện thống nhất điều khiển bằng YAML cho SFT, DPO, và chưng cất |
| TRL | "Trình tinh chỉnh sở thích" | Thư viện của Hugging Face cho DPO, GRPO, PPO trên LLM |
| GRPO | "Tối ưu chính sách tương đối theo nhóm" | Công thức RL của DeepSeek R1 với phần thưởng kiểm chứng được |
| EAGLE-3 | "Bản nháp giải mã suy đoán" | Các đầu nháp dự đoán N token phía trước; vLLM xác minh với mô hình đích |
| MOF | "Model Openness Framework" | Chuẩn năm 2026 để chấm điểm các bản phát hành mô hình về dữ liệu, code, giấy phép |
| Kiểm tra nhiễm bẩn | "Vệ sinh phân chia" | Phát hiện rò rỉ tập kiểm tra vào huấn luyện dựa trên MinHash |
| Tỷ lệ chấp nhận | "Chỉ số EAGLE / MTP" | Tỷ lệ token nháp mà mô hình đích chấp nhận |

## Đọc thêm

- [Tài liệu Axolotl](https://axolotl-ai-cloud.github.io/axolotl/) — trình huấn luyện SFT / DPO tham chiếu
- [Tài liệu TRL](https://huggingface.co/docs/trl) — hiện thực tham chiếu cho DPO và GRPO
- [Unsloth](https://github.com/unslothai/unsloth) — tham chiếu lặp nhanh trên một GPU
- [Bài báo DeepSeek R1 (arXiv:2501.12948)](https://arxiv.org/abs/2501.12948) — phương pháp GRPO
- [Tài liệu vLLM + EAGLE-3](https://docs.vllm.ai) — bộ công cụ phục vụ tham chiếu
- [SGLang SpecForge](https://github.com/sgl-project/SpecForge) — trình huấn luyện giải mã suy đoán thay thế
- [Model Openness Framework (arXiv:2403.13784)](https://arxiv.org/abs/2403.13784): chuẩn chấm điểm phát hành mở
- [lm-evaluation-harness](https://github.com/EleutherAI/lm-evaluation-harness) — trình chạy đánh giá chuẩn tắc

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/devops-troubleshooting-agent) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/production-rag-chatbot)
