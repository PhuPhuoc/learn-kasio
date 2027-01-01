---
schema: 1
id: building-complete-llm-pipeline
legacyId: phase-10-llms-from-scratch/13-building-complete-llm-pipeline
title: Xây dựng pipeline LLM hoàn chỉnh
order: 13
numLabel: "13"
durationMin: 120
type: Xây dựng
language: Python (thư viện chuẩn)
prereq: Tất cả các bài 01–12 của Phase 10
summary: "Toàn bộ nội dung từ Bài 01 đến Bài 12 chỉ là một giai đoạn trong một
  pipeline duy nhất. Bài này là bộ khung giúp biến các giai đoạn đó thành một
  lượt chạy đầu-cuối: tách token, tiền huấn luyện, mở rộng quy mô, SFT, căn
  chỉnh (alignment), đánh giá, lượng tử hóa, phục vụ. Bạn sẽ không huấn luyện
  một mô hình 70B trên laptop. Bạn sẽ tạo ra lớp điều phối, manifest, ngưỡng
  đánh giá và phương án phục hồi mà một nhóm tiên phong năm 2026 dùng để quyết
  định phát hành cái gì. Đây là bài tổng kết."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/13-building-complete-llm-pipeline/docs/en.md
---

## Mục tiêu học tập

- Ghép mười hai bài trước (hai bài tokenizer *(chú thích: công cụ chia văn bản thành token)*, dữ liệu, tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)*, mở rộng quy mô, SFT, RLHF *(chú thích: học tăng cường từ phản hồi con người)*, DPO, CAI, đánh giá, lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)*, suy luận) thành một đặc tả pipeline có thể tái lập
- Định nghĩa hợp đồng artifact giữa các giai đoạn: mỗi giai đoạn tiêu thụ gì, tạo ra gì, và giai đoạn tiếp theo xác minh đầu vào ra sao
- Xây bộ điều phối theo dõi các thử nghiệm, băm artifact và chặn quyết định phát hành dựa trên các ngưỡng đánh giá
- Thiết kế phương án phục hồi: artifact nào chạy lại rẻ, artifact nào đắt, và một checkpoint bị hỏng gây tốn kém ra sao

## Bài toán

Các bài trước đều chạy được riêng lẻ. Tokenizer đã được huấn luyện. GPT nhỏ đã được tiền huấn luyện. Tập dữ liệu SFT đã được lắp ráp. Mô hình phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* đã được huấn luyện. DPO đã chạy. Các phép đánh giá đã được đo. Trọng số lượng tử hóa đã được xuất. Máy chủ suy luận đã được dựng lên. Mỗi thứ là một notebook. Mỗi thứ có quy ước riêng, đường dẫn đầu ra riêng, seed riêng.

Một lượt huấn luyện tiên phong không phải là một notebook. Llama 3 405B tốn 30 triệu giờ H100 trong khoảng 54 ngày. DeepSeek-V3 dùng khoảng 2,8 triệu giờ H800. Trong thời gian đó, chỉ một checkpoint hỏng, một lần dữ liệu bị nhiễm bẩn, hay một lần hồi quy đánh giá cũng có thể khiến cả nhóm mất một tuần thời gian thực và một tháng ngân sách GPU. Cách các nhóm vượt qua được là thông qua kỷ luật pipeline: mọi giai đoạn đều có đầu vào xác định, đầu ra xác định, manifest, hash và ngưỡng kiểm soát.

Đây là bài tổng kết. Bạn sẽ không chạy pipeline đầu-cuối trên laptop. Bạn sẽ viết bộ điều phối phối hợp các giai đoạn, manifest mô tả lượt chạy, bộ xác minh chặn quyết định phát hành, và kế hoạch phát lại cho phép người khác chạy lại công việc của bạn từ một tệp duy nhất. Mã nguồn nhỏ, nhưng kỷ luật thì lớn.

Mẫu thiết kế này mở rộng nguyên vẹn từ 100M đến 1T tham số. Bốn thành phần giống nhau -- manifest, bộ điều phối, ngưỡng đánh giá, kho artifact -- vận hành cả Llama 3 lẫn GPT sở thích của bạn. Khác biệt chỉ nằm ở độ lớn của các con số bên trong cấu hình từng giai đoạn, không nằm ở hình dạng của pipeline.

## Khái niệm

### Mười hai giai đoạn

Mỗi bài trong Phase 10 là một giai đoạn. Đây là đồ thị phụ thuộc đầy đủ.

```mermaid
graph TD
    S1["01 Tokenizer vocab"] --> S2["02 Trained tokenizer"]
    S2 --> S3["03 Sharded dataset"]
    S3 --> S4["04 Base model checkpoint"]
    S4 --> S5["05 Scaled training recipe"]
    S5 --> S6["06 SFT checkpoint"]
    S6 --> S7["07 Reward model + PPO policy"]
    S6 --> S8["08 DPO policy"]
    S7 --> S9["09 CAI / GRPO refined policy"]
    S8 --> S9
    S9 --> S10["10 Eval report"]
    S9 --> S11["11 Quantized weights"]
    S11 --> S12["12 Inference server"]
    S10 --> GATE["Ship gate"]
    S12 --> GATE

    style S1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style S4 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style S9 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style GATE fill:#1a1a2e,stroke:#51cf66,color:#fff
```

Giai đoạn 07 và 08 có thể chạy song song. Mọi thứ còn lại là phụ thuộc cứng. Thay đổi ở giai đoạn 02 (tokenizer) làm mất hiệu lực mọi artifact hạ nguồn. Thay đổi ở giai đoạn 10 (đánh giá) chỉ làm mất hiệu lực quyết định phát hành.

### Manifest

Manifest là một tệp duy nhất mô tả lượt chạy đầy đủ đến mức có thể phát lại. Không sản phẩm nào của pipeline được phép phụ thuộc vào trạng thái không có trong manifest. Các trường đều nhàm chán và bắt buộc.

```
pipeline_version: 1.2.3
seed: 42
git_commit: a1b2c3d4
stages:
  01_tokenizer:
    recipe: bpe_32k
    input_hash: sha256:...
    output_hash: sha256:...
    wall_clock_sec: 3600
    cost_usd: 12
```

Hash đầu ra của giai đoạn N chính là hash đầu vào của giai đoạn N+1. Bất kỳ sai lệch nào cũng khiến pipeline dừng. Đây là cách bạn phát hiện dữ liệu hỏng sớm. Đây cũng là cách một đồng nghiệp ở châu lục khác xác minh rằng lần phát lại của họ tạo ra cùng artifact như của bạn.

Trong thực tế, các nhóm dùng một schema YAML nhỏ cùng bộ kiểm tra manifest để so sánh với lượt chạy thành công trước đó. Bất kỳ thay đổi nào ngoài các trường dự kiến (chi phí, thời gian thực) đều là dấu hiệu cảnh báo.

### Định kiểu artifact

Đầu ra của mỗi giai đoạn là một artifact có kiểu. Không phải một đống tệp trong thư mục, không phải pickle, mà là một kiểu có tên với schema đã biết.

| Giai đoạn | Kiểu artifact | Trường chính |
|-------|--------------|-----------|
| 01-02 | Tokenizer | vocab.json, merges.txt, config.json, hash |
| 03 | Dataset | shards[], số dòng, số token, thống kê khử trùng |
| 04-05 | Checkpoint | weights.safetensors, config.json, trạng thái optimizer, số bước |
| 06 | SFT Model | checkpoint + công thức SFT + tỷ lệ pha dữ liệu |
| 07 | Reward Model | checkpoint RM + hash dữ liệu sở thích |
| 08-09 | Policy | checkpoint + hash mô hình tham chiếu + beta + ngân sách KL đã dùng |
| 10 | Eval Report | điểm benchmark + chênh lệch hồi quy + hash dữ liệu đánh giá |
| 11 | Quantized Model | trọng số lượng tử + dữ liệu hiệu chuẩn + chênh lệch độ chính xác so với FP16 |
| 12 | Server Spec | endpoint + hash mô hình + cấu hình + móc quan sát |

Việc định kiểu ngăn chặn chế độ lỗi phổ biến nhất: dùng đầu ra giai đoạn 08 làm đầu vào giai đoạn 06, phát hành một mô hình đã huấn luyện DPO qua đường SFT. Artifact có kiểu và chữ ký giai đoạn có kiểu biến các lỗi này thành lỗi khi biên dịch, chứ không phải lỗi vào ngày thứ năm.

### Ngưỡng đánh giá

Phát hành không phải là "huấn luyện xong." Phát hành là "huấn luyện xong và vượt qua ngưỡng đánh giá." Ngưỡng được định nghĩa trước khi lượt chạy bắt đầu.

```
gates:
  mmlu:      >= baseline + 0.5   # no regression
  humaneval: >= baseline + 1.0
  truthfulqa: >= baseline         # no drop
  safety_refusal_rate: <= 0.05
  kl_from_reference: <= 25.0
  cost_total_usd: <= 50000
```

Mỗi ngưỡng là một ngưỡng số. Không có ngưỡng "trông ổn". Không có phê duyệt chủ quan. Nếu mọi ngưỡng đều qua, artifact được đánh dấu có thể phát hành. Nếu bất kỳ ngưỡng nào không qua, lượt chạy bị giữ lại chờ một người đánh giá có tên phê duyệt ghi đè, và bản thân việc phê duyệt đó được ghi lại vào manifest.

Hai ngưỡng bắt được hầu hết các thảm họa. Ngưỡng *hồi quy* (mô hình mới phải ít nhất tốt bằng mô hình trước trên các benchmark cốt lõi) bắt lỗi huấn luyện. Ngưỡng *ngân sách KL* (chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* đã căn chỉnh không được trôi dạt xa hơn X so với mô hình tham chiếu) bắt việc căn chỉnh quá tay. Mọi pipeline sản xuất đều có cả hai.

### Bộ điều phối

Một đoạn mã nhỏ đọc manifest, điều phối các giai đoạn, theo dõi artifact và dừng khi có vi phạm hợp đồng. Đây không phải Airflow. Đây không phải Kubeflow. Để giữ kỷ luật pipeline, bạn muốn thứ gì đó nhàm chán do chính bạn viết.

Nhiệm vụ của bộ điều phối rất hẹp:

1. Phân giải DAG từ manifest.
2. Với mỗi giai đoạn, kiểm tra xem đầu ra mong đợi đã tồn tại với hash đúng chưa (nếu có thì bỏ qua).
3. Chạy giai đoạn, thu stdout/stderr, đo thời gian thực và chi phí.
4. Xác minh hash đầu ra với hash đầu vào mong đợi của giai đoạn hạ nguồn.
5. Khi lỗi, ghi manifest một phần với đúng giai đoạn hỏng và thoát với mã khác 0.

Đó là 200 dòng Python. Nó sẽ trông giống tệp `code/main.py` trong bài này. Bên dưới, pipeline thật dùng `torchrun` hoặc `ray` để chạy từng giai đoạn trên cụm, nhưng bản thân bộ điều phối chạy trên một máy.

### Theo dõi thử nghiệm và lưu trữ artifact

Hai hệ thống bên ngoài neo giữ pipeline.

**Bộ theo dõi thử nghiệm (wandb, neptune, mlflow).** Ghi đường cong loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*, số liệu đánh giá, telemetry hệ thống theo từng giai đoạn. Bộ theo dõi là nơi bạn đến khi cần so sánh lượt chạy A với lượt chạy B sau ba tuần. Các nhóm gần như luôn dùng bộ theo dõi được lưu trữ sẵn cho việc này -- tự viết sẽ mất thời gian lẽ ra nên dành cho huấn luyện.

**Kho artifact (S3, R2, GCS).** Kho đối tượng bất biến cho checkpoint, tập dữ liệu, tokenizer, báo cáo đánh giá. Artifact được địa chỉ hóa bằng hash, không phải bằng tên tệp. Một tên tệp như `latest.pt` là cái bẫy; `ckpt-7b-step-20000-sha256:abc123.safetensors` là một hợp đồng.

Bộ điều phối ghi vào cả hai. Bộ theo dõi dành cho con người xem biểu đồ. Kho artifact dành cho giai đoạn kế tiếp tra cứu đầu vào.

### Tính chi phí

Một lượt chạy tiên phong có gắn một con số đô la. Kỷ luật ngân sách diễn ra ở hai chỗ.

**Ước tính trước khi chạy.** Từ manifest, tính FLOP kỳ vọng (với tiền huấn luyện: 6 x tham số x token), số giờ GPU kỳ vọng (FLOP / thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* đỉnh / tỷ lệ sử dụng) và chi phí đô la theo giá thuê hiện hành. Nếu ước tính vượt ngưỡng ngân sách, pipeline từ chối khởi động.

**Theo dõi trong khi chạy.** Thời gian thực và chi phí từng giai đoạn được ghi vào manifest. Sau mỗi giai đoạn, ngân sách còn lại được kiểm tra. Nếu một giai đoạn vượt kế hoạch, ngưỡng của giai đoạn kế tiếp được đánh giá với ngân sách còn lại mới. Bạn không phải đợi đến khi nhà đầu tư gọi mới biết mình hết tiền.

Chi phí Llama 3 được báo cáo là 61 triệu USD. DeepSeek-V3 báo cáo 5,6 triệu USD cho lượt tiền huấn luyện chính. Tỷ lệ này chủ yếu đến từ hiệu quả phần cứng cộng với mixture-of-experts -- nhưng chi phí cụ thể là thấy được vì cả hai nhóm đều theo dõi theo từng giai đoạn, chứ không theo cả lượt chạy.

### Tái lập và tất định

Hai khái niệm này không giống nhau. *Tái lập* nghĩa là cùng manifest cộng cùng mã nguồn cộng cùng hạ tầng tạo ra một checkpoint có số liệu hạ nguồn tương đương. *Tất định* nghĩa là đầu ra trùng khớp từng bit.

Huấn luyện LLM hiện đại thì tái lập được nhưng không tất định. Thứ tự reduce trong huấn luyện phân tán, tính phi tất định của kernel GPU (cuBLAS, flash-attn) và phép làm tròn độ chính xác hỗn hợp kết hợp lại tạo ra các số thực khác nhau ở mức 1e-5 giữa các lượt chạy. Điều này ổn với số liệu cuối cùng, vốn không thay đổi. Nhưng là thảm họa nếu bạn đang cố gỡ lỗi bằng phép so sánh từng bit. Cách chữa là ghi lại hash đầu vào, hash đầu ra và số liệu đầu mối của từng giai đoạn -- nếu chúng khớp, lượt chạy được coi là "đã tái lập" dù trọng số không trùng từng bit.

```mermaid
graph LR
    M["Manifest v1.2.3"] --> O["Orchestrator"]
    O --> S["Stages 01 → 12"]
    S --> AS["Artifact Store\n(content-addressed)"]
    S --> ET["Experiment Tracker\n(metrics, curves)"]
    AS --> GATE["Eval Gate"]
    ET --> GATE
    GATE -->|pass| SHIP["Ship"]
    GATE -->|fail| ROLL["Rollback plan"]

    style M fill:#1a1a2e,stroke:#0f3460,color:#fff
    style GATE fill:#1a1a2e,stroke:#e94560,color:#fff
    style SHIP fill:#1a1a2e,stroke:#51cf66,color:#fff
    style ROLL fill:#1a1a2e,stroke:#c0392b,color:#fff
```

### Phương án phục hồi

Trước khi lượt chạy bắt đầu, hãy viết ra điều gì sẽ xảy ra khi từng giai đoạn thất bại. Có ba loại.

- **Rẻ để chạy lại** (giờ): tokenizer, đánh giá, lượng tử hóa, máy chủ suy luận. Cứ chạy lại.
- **Trung bình** (ngày): SFT, DPO, CAI. Giữ mô hình nền; chỉ chạy lại các giai đoạn căn chỉnh.
- **Đắt** (tuần và hàng triệu đô la): tiền huấn luyện. Phương án phục hồi ở đây không phải "chạy lại." Mà là "dùng checkpoint tốt cuối cùng và chạy lại các giai đoạn hạ nguồn rẻ hơn với dữ liệu đã điều chỉnh."

Vì phụ thuộc giữa các giai đoạn được định kiểu và băm, bộ điều phối có thể tự động tính tập phục hồi: làm mất hiệu lực giai đoạn thất bại cùng toàn bộ hậu duệ của nó. Lỗi ở giai đoạn 06 (SFT) làm mất hiệu lực 06, 07, 08, 09, 10, 11, 12. Lỗi ở giai đoạn 11 (lượng tử hóa) chỉ làm mất hiệu lực 11 và 12. Nêu rõ điều này ngay từ đầu tránh việc ứng biến trong lúc cả nhóm kiệt sức lúc 4 giờ sáng.

### Các công thức sản xuất quan sát được năm 2026

Hầu hết các nhóm tiên phong hội tụ về cùng một bộ khung.

- Tokenizer: 128k BPE với fallback byte. Huấn luyện trên một lát cắt đa ngôn ngữ nhỏ, cân bằng.
- Tiền huấn luyện: 10-20T token, chủ yếu là web cộng mã nguồn cộng dữ liệu tổng hợp. Optimizer Muon hoặc AdamW. FSDP2 hoặc DeepSpeed ZeRO-3. Gradient checkpointing. Trọng số BF16, bản chính FP32.
- SFT: 500k-2M cặp chỉ dẫn, pha trộn giữa con người và tổng hợp, khử trùng nghiêm ngặt so với tập đánh giá.
- Căn chỉnh: DPO hoặc CAI + GRPO. RLHF chỉ dùng khi tín hiệu sở thích quá đa chiều đối với DPO.
- Đánh giá: MMLU-Pro, MATH, HumanEval+, GPQA, SWE-Bench Verified, LiveBench, cộng một tập giữ riêng tư mà công chúng không bao giờ thấy.
- Lượng tử hóa: 4-bit GPTQ hoặc AWQ để phục vụ, 8-bit cho các phép đánh giá an toàn tại những nơi chênh lệch độ chính xác quan trọng.
- Phục vụ: vLLM, TensorRT-LLM hoặc nội bộ. Continuous batching. Giải mã suy đoán (speculative decoding). Thải bộ nhớ đệm KV (KV cache eviction).

Các con số thay đổi mỗi sáu tháng. Bộ khung thì không.

![Sơ đồ minh họa](assets/beam-search.png)

## Tự xây dựng

Mã của bài này là một bộ điều phối và bộ kiểm tra manifest, không phải mười hai script huấn luyện. Mỗi giai đoạn được mô phỏng bằng một placeholder tạo ra artifact đầu ra đúng hình dạng và hash. Chạy bộ điều phối đầu-cuối chứng minh đường ống của pipeline hoạt động trước khi bạn tiêu tiền GPU cho các giai đoạn thật.

Xem `code/main.py` để có bản triển khai đầy đủ. Các phần chính:

- Lớp dataclass `Manifest`: phiên bản pipeline, seed, git commit, các giai đoạn, các ngưỡng.
- Lớp dataclass `Stage`: tên, kiểu, đầu vào (hash), đầu ra (hash), thời gian thực, chi phí.
- `Orchestrator.run()`: phân giải DAG, điều phối các giai đoạn, xác minh hash, cập nhật manifest.
- `EvalGate.check()`: đọc ngưỡng, so với báo cáo đánh giá mới nhất, trả về pass/fail.
- `ArtifactStore` (bản giả lập trong bộ nhớ): put/get theo hash, mô phỏng S3.
- `CostTracker`: theo từng giai đoạn và cộng dồn, dừng khi vượt ngân sách.

Pipeline trong `main.py` chạy mười hai giai đoạn placeholder, tạo một manifest và thử một ngưỡng đánh giá thất bại để cho thấy lượt chạy bị giữ lại trông như thế nào. Thay mỗi placeholder bằng script huấn luyện thật từ bài tương ứng và bạn có bộ khung mà một pipeline tiên phong thật sử dụng.

## Ứng dụng

Quy trình chuẩn có ba lệnh.

```
python code/main.py plan    # validate manifest, compute cost estimate, print DAG
python code/main.py run     # execute stages, writing to manifest.out.yaml
python code/main.py gate    # read manifest.out.yaml, apply eval gates, ship-or-hold
```

Luôn chạy `plan` trước. Hầu hết lỗi pipeline lộ ra ở bước `plan` -- thiếu ngưỡng, hash cũ, vượt ngân sách. Chạy `plan` miễn phí. Chạy `run` thì tốn kém. Tiết kiệm tiền bằng cách bắt lỗi ở phía rẻ.

Đầu ra của `gate` là `SHIP` hoặc `HOLD: <lý do>`. Một lượt chạy bị giữ lại không phải là thất bại; nó là một điểm quyết định. Một người đánh giá có tên hoặc phê duyệt ghi đè (và việc ghi đè được ghi log), hoặc phê duyệt phương án phục hồi.

## Phát hành

Bài này tạo ra `outputs/skill-llm-pipeline-reviewer.md`. Đưa nó một manifest pipeline đề xuất và nó kiểm tra mọi hợp đồng: định kiểu giai đoạn, chuỗi hash, ngưỡng, phương án phục hồi, ước tính chi phí. Nó từ chối phê duyệt một manifest thiếu ngưỡng đánh giá, có ngân sách KL không giới hạn, hoặc một lượt chạy trộn dữ liệu đánh giá và dữ liệu huấn luyện.

## Bài tập

1. Mở rộng bộ điều phối để hỗ trợ thực thi song song giai đoạn 07 và 08. Dùng module `concurrent.futures` của thư viện chuẩn. Xác nhận manifest cuối ghi lại đầu ra của cả hai giai đoạn và hash đầu vào của giai đoạn 09 là tổ hợp tất định của cả hai.

2. Thêm ngưỡng "kiểm tra nhiễm bẩn". Cho hash tập dữ liệu đánh giá và các shard tập dữ liệu huấn luyện, tính phần giao (khớp chuỗi chính xác hoặc khớp 13-gram). Ngưỡng thất bại nếu phần giao vượt 0,1%. Đưa vào một tập huấn luyện bị nhiễm bẩn và xác nhận ngưỡng giữ lượt chạy lại.

3. Triển khai bộ ước tính chi phí từ các nguyên lý cơ bản. Với giai đoạn 04 (tiền huấn luyện), ước tính FLOP là 6 x tham số x token, giả sử MFU (model FLOPs utilization) 40% trên H100 tại 989 TFLOPs BF16, giá 2,50 USD/giờ GPU. Báo cáo ước tính cho một mô hình 7B huấn luyện trên 2T token. So sánh với các con số Llama 2 đã công bố.

4. Xây một phần phục hồi. Mô phỏng lỗi ở giai đoạn 09 (CAI), rồi chạy lại giai đoạn 09 đến 12 trong khi vẫn dùng cache 01-08. Bộ điều phối nên phát hiện artifact đã cache bằng hash và bỏ qua chúng. Đo thời gian thực tiết kiệm được so với chạy lại toàn bộ.

5. Thêm khả năng quan sát. Phát ra OpenTelemetry span cho từng giai đoạn, với thuộc tính tham số, số token đã thấy, loss và chi phí. Đưa các span tới collector cục bộ. Điểm mấu chốt không phải là bảng điều khiển; điểm mấu chốt là tình trạng của mọi giai đoạn đều truy vết được từ một trace ID duy nhất.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Thực chất nghĩa là |
|------|----------------|----------------------|
| Manifest | "Tệp công thức" | YAML hoặc JSON mô tả phiên bản pipeline, seed, cấu hình từng giai đoạn và ngưỡng -- đủ để phát lại một lượt chạy |
| Content-addressed | "Theo hash chứ không theo tên" | Artifact được lưu theo SHA-256 của nội dung, nên bạn không bao giờ nhầm phiên bản A với phiên bản B |
| Eval gate | "Tiêu chí phát hành" | Các ngưỡng số trên số liệu benchmark và điểm an toàn phải qua trước khi artifact được đánh dấu có thể phát hành |
| KL budget | "Mức căn chỉnh đã trôi dạt" | Giới hạn tổng $\mathrm{KL}(\text{policy} \Vert \text{reference})$ tích lũy qua các giai đoạn căn chỉnh, được thực thi như một ngưỡng |
| MFU | "Bạn đã dùng bao nhiêu phần GPU" | Model FLOPs Utilization -- FLOP đạt được chia cho đỉnh lý thuyết. 40% là mức điển hình ở quy mô 70B, 55% ở 7B |
| Rollback plan | "Chúng ta làm gì khi nó hỏng" | Tập hành động viết sẵn cho từng giai đoạn khi lỗi: chạy lại, lùi về, huấn luyện lại với đầu vào đã sửa |
| Orchestrator | "Nhạc trưởng" | Tiến trình đọc manifest, điều phối các giai đoạn, xác minh hash, dừng khi có vi phạm hợp đồng |
| Artifact store | "S3 có phiên bản cho trọng số" | Kho đối tượng bất biến, địa chỉ hóa theo nội dung -- nguồn sự thật duy nhất cho checkpoint, tập dữ liệu, báo cáo đánh giá |
| Reproducible | "Cùng số liệu khi phát lại" | Trọng số khác nhau từng bit nhưng số liệu hạ nguồn tương đương -- mục tiêu thực tế cho huấn luyện LLM phân tán |
| Cost gate | "Bạn không thể vượt quá X" | Ước tính chi phí trước khi chạy cộng bộ theo dõi trong khi chạy -- pipeline từ chối khởi động nếu ước tính vượt ngân sách |

## Đọc thêm

- [Dubey et al., 2024 -- "The Llama 3 Herd of Models"](https://arxiv.org/abs/2407.21783) -- mô tả công khai chi tiết nhất về một pipeline tiên phong, gồm dữ liệu, huấn luyện, căn chỉnh, đánh giá
- [DeepSeek-AI, 2024 -- "DeepSeek-V3 Technical Report"](https://arxiv.org/abs/2412.19437) -- pipeline ưu tiên hiệu quả với chi phí khoảng 1/10 so với huấn luyện hạng Llama 3
- [Kaplan et al., 2020 -- "Scaling Laws for Neural Language Models"](https://arxiv.org/abs/2001.08361) -- quan hệ mở rộng compute-dữ liệu-tham số ban đầu
- [Hoffmann et al., 2022 -- "Training Compute-Optimal Large Language Models (Chinchilla)"](https://arxiv.org/abs/2203.15556) -- hiệu chỉnh cho Kaplan đã định lại ngân sách dữ liệu hiện đại
- [Tài liệu PyTorch FSDP2](https://pytorch.org/docs/stable/fsdp.html) -- nguyên thủy huấn luyện phân tán thay thế FSDP1 trong PyTorch 2.4+
- [Weights & Biases LLM Reports](https://wandb.ai/site/solutions/llms/) -- manifest thật và đầu ra bộ theo dõi thử nghiệm cho các lượt chạy LLM mã nguồn mở, hữu ích làm mẫu để học theo

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/inference-optimization) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/open-models-architecture-walkthroughs)
