---
schema: 1
id: fine-tuning-lora
legacyId: phase-11-llm-engineering/08-fine-tuning-lora
title: Tinh chỉnh mô hình bằng LoRA và QLoRA
order: 8
numLabel: "08"
durationMin: 75
type: Thực hành xây dựng
language: Python
prereq: Phase 10 bài 06 về SFT
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/11-llm-engineering/08-fine-tuning-lora/docs/en.md
---

**Code và kiểm thử kèm bài.** [lora.py](/api/resources/ai-engineering/llm-engineering/fine-tuning-lora/code/lora.py)

> Tinh chỉnh toàn phần mô hình 7B có thể cần khoảng 56 GB VRAM trong cấu hình minh họa. LoRA chỉ học một phần nhỏ tham số. Khi kết hợp với nền lượng tử hóa như QLoRA, một số cấu hình 7B có thể chạy khoảng 6 GB.

**Liên quan:** Phase 10 tự dựng vòng SFT/DPO. Bài này nối sang PEFT, TRL, Unsloth, Axolotl và LLaMA-Factory.

## Mục tiêu học tập

- Chèn hai ma trận *(chú thích: bảng số xếp theo hàng và cột)* hạng thấp A, B vào các lớp attention.
- Tính số tham số huấn luyện $2rd $ thay cho $ d^2$ với lớp vuông.
- Hiểu cách QLoRA giữ nền 4 bit và huấn luyện adapter trong giới hạn GPU phổ thông.
- Gộp adapter vào nền và đo chênh lệch tốc độ suy luận.

## Bài toán

Bạn muốn mô hình Llama 3 8B trả phiếu hỗ trợ theo giọng công ty. SFT phù hợp, nhưng nếu cập nhật đủ 8 tỷ tham số, tải fp16 đã dùng 16 GB. Gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* cần thêm 16 GB, Adam cần các trạng thái moment và phương sai, bài ước lượng thêm 32 GB, chưa tính activation. Bản gốc ghi tổng khoảng 56 GB ở đây, trong khi các thành phần vừa liệt kê đã là 64 GB. Kích thước thực tùy precision, optimizer, activation và cấu hình huấn luyện. Bảng 7B ở phần sau là ví dụ riêng.

Bài lấy giá hai A100 khoảng 3–4 USD/giờ, ba epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* trên 50.000 ví dụ khoảng 6–10 giờ, hay 30–40 USD cho một thử nghiệm. Mười lượt chỉnh siêu tham số có thể gần 400 USD. Với 70B, riêng trọng số fp16 khoảng 140 GB, cần nhiều GPU, mỗi lần thử có thể hơn 100 USD.

Cập nhật mọi trọng số còn có thể làm mất năng lực tổng quát vốn đã học, gọi là catastrophic forgetting. Một adapter nhỏ giảm bộ nhớ huấn luyện và để bảo toàn được bản nền riêng.

## Khái niệm

### LoRA: thích nghi hạng thấp

Hu và cộng sự ở Microsoft (2021) nhận xét cập nhật khi fine-tune có hạng nội tại thấp. Ma trận attention 4.096 × 4.096 có 16.777.216 tham số. Bản cập nhật hữu ích có thể xấp xỉ bằng hạng 16 hoặc 32.

$$
y = Wx
$$

$W $ có dạng $ d_{\text{out}} \times d_{\text{in}}$. LoRA đóng băng W và cộng đường cập nhật.

$$
y = Wx + BAx
$$

$A $ có dạng $ r \times d_{\text{in}}$, $ B $ có dạng $ d_{\text{out}} \times r $, với r thường là 8, 16 hoặc 32. Với r=16 và d=4.096, ta học $ 65.536+65.536=131.072 $ tham số, tức khoảng 0,78% tham số của lớp. Nguồn dùng mức 95–100% chất lượng toàn phần như mốc minh họa cho các tác vụ phù hợp. Khởi tạo A ngẫu nhiên Gaussian, B bằng 0 để $ BA$ ban đầu bằng 0 và đầu ra giữ như nền.

```mermaid
flowchart TD
    X["Đầu vào x"] --> W["W x, trọng số đóng băng"]
    X --> A["A x, giảm xuống r chiều"]
    A --> B["B A x, trở về chiều đầu ra"]
    W --> S["Cộng hai nhánh"]
    B --> S
    S --> Y["Đầu ra y"]
```

### Hệ số alpha

$$
y = Wx + \frac{\alpha}{r} \cdot BAx
$$

$\alpha/r $ điều chỉnh độ lớn đóng góp của adapter. $\alpha=r $ cho hệ số 1, thường ổn định. $\alpha=2r$ cho hệ số 2, một quy ước hay dùng. Tăng alpha có thể tăng tốc hội tụ hoặc gây mất ổn định, nên đo cùng learning rate. Đây là hệ số đường adapter, không trực tiếp gán learning rate của optimizer.

### Chèn LoRA ở đâu?

| Các lớp đích | Tham số học, ví dụ 7B | Chất lượng trong bài |
|---|---:|---|
| `q_proj` | 4,7M | Tốt |
| `q_proj` + `v_proj` | 9,4M | Tốt hơn |
| Query, key, value, output | 18,9M | Mạnh nhất trong nhóm attention |
| Tất cả tuyến tính, cả MLP | 37,7M | Có thể tăng thêm, gấp đôi tham số |

Query và value là mốc cân bằng để chọn thông tin và biểu diễn nội dung được lấy. MLP có thể giúp tác vụ phức tạp như sinh code nhưng lợi ích biên thấp cho bài đơn giản.

### Chọn rank

| Rank | Tham số học trong lớp ví dụ | Mốc dùng |
|---:|---:|---|
| 4 | 32.768 | Phân loại, cảm xúc |
| 8 | 65.536 | Hỏi đáp đơn miền, tóm tắt |
| 16 | 131.072 | Đa miền, bám chỉ dẫn |
| 32 | 262.144 | Suy luận phức tạp, sinh code |
| 64 | 524.288 | Bắt đầu giảm lợi ích ở nhiều tác vụ |
| 128 | 1.048.576 | Ít trường hợp đáng dùng |

Hu và cộng sự cho thấy r=4 đủ bắt phần lớn cập nhật trên bài đơn giản. r=8 hoặc 16 thường là điểm xuất phát. Tăng quá 64 có thể mất lợi thế bộ nhớ mà điểm tăng ít.

### QLoRA: nền 4 bit và adapter

Dettmers và cộng sự (2023) lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* nền đóng băng xuống 4 bit rồi huấn luyện adapter ở precision cao hơn.

| Phương án 7B | Bộ nhớ trọng số | Khi huấn luyện | GPU minh họa |
|---|---:|---:|---|
| Toàn phần fp16 | 14 GB | ~56 GB | A100 80 GB |
| LoRA nền fp16 | 14 GB | ~18 GB | A100 40 GB |
| QLoRA nền 4 bit | 3,5 GB | ~6 GB | RTX 3090 24 GB |

- **NF4.** Dùng 16 mức theo các phân vị chuẩn, phù hợp phân bố trọng số gần chuẩn hơn mức INT4 đều hoặc Float4 thông thường.
- **Lượng tử hóa kép.** Mỗi block 64 trọng số có thể dùng thêm scale fp32. Với 7B khoảng 0,4 GB. Lượng tử hóa các hằng số scale xuống dạng 8 bit giảm về khoảng 0,1 GB trong ví dụ.
- **Paged optimizer.** Unified memory chuyển các trạng thái Adam sang RAM CPU khi VRAM thiếu, rồi nạp lại khi cần. Đổi một phần thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* lấy ít lần OOM ở chuỗi dài.

### Chất lượng khi giảm tham số

| Phương án | MMLU 5-shot | MT-Bench | HumanEval |
|---|---:|---:|---:|
| Toàn phần Llama 2 7B | 48,3 | 6,72 | 14,6 |
| LoRA r=16 | 47,9 | 6,68 | 14,0 |
| QLoRA r=16 NF4 | 47,5 | 6,61 | 13,4 |
| QLoRA r=64 NF4 | 48,1 | 6,70 | 14,2 |

Các mốc tổng hợp của bài cho thấy LoRA r=16 khá gần toàn phần. QLoRA r=16 giảm thêm một phần điểm. r=64 gần toàn phần hơn trong ví dụ nhưng vẫn giảm khoảng 90% bộ nhớ theo phép so của bài.

### Chi phí minh họa

Với Llama 3 8B, 50.000 ví dụ và ba epoch:

| Phương án | GPU | Thời gian | Chi phí |
|---|---|---:|---:|
| Toàn phần | 2 A100 80 GB | 8 giờ | ~32 USD |
| LoRA r=16 | A100 40 GB | 4 giờ | ~8 USD |
| QLoRA r=16 | RTX 4090 24 GB | 6 giờ | ~5 USD |
| QLoRA r=16, Unsloth | RTX 4090 24 GB | 2,5 giờ | ~2 USD |
| QLoRA r=16 | T4 16 GB | 12 giờ | ~4 USD |

Chi phí thấp trên một GPU phổ thông là lý do QLoRA được tích hợp rộng rãi vào hệ sinh thái tinh chỉnh model mở.

### Bộ công cụ PEFT

| Công cụ | Vai trò | Chọn khi |
|---|---|---|
| HF PEFT | LoRA/QLoRA/DoRA/IA3 | Cần kiểm soát và đã dùng `transformers.Trainer` |
| TRL | Trainer SFT, DPO, GRPO, PPO, ORPO trên PEFT | Cần tinh chỉnh ưu tiên hoặc RL sau SFT |
| Unsloth | Kernel Triton cho forward và backward | Muốn tối ưu GPU; bài nêu 2–5× tốc độ với một số model Llama, Mistral, Qwen |
| Axolotl | Cấu hình YAML quanh PEFT, TRL, DeepSpeed, Unsloth | Chạy có phiên bản và dễ tái hiện |
| LLaMA-Factory | GUI, CLI và API | Muốn thử ít code, nhiều họ model |
| torchtune | Công thức PyTorch | Đã chuẩn hóa PyTorch, muốn ít phụ thuộc |

Quy tắc trong bài: thử nghiên cứu với PEFT, chạy lặp production bằng Axolotl và kernel Unsloth, thử nhanh bằng LLaMA-Factory.

### Gộp adapter

Một adapter thường cỡ 10–100 MB. Có thể tải nền một lần rồi đổi adapter theo tác vụ như hỗ trợ, code hoặc dịch. Với một bản triển khai chuyên biệt, gộp vĩnh viễn $W'=W+(\alpha/r)BA$. Kích thước lớp như gốc và đường adapter không còn thêm phép nhân riêng lúc suy luận.

- **TIES-Merging.** Bỏ tham số rất nhỏ, xử lý xung đột dấu rồi gộp.
- **DARE.** Bỏ ngẫu nhiên một phần tham số rồi co giãn phần còn lại.
- **Task arithmetic.** Cộng hoặc trừ cập nhật, chẳng hạn thử ghép adapter code và toán.

### Khi nào nên tinh chỉnh?

Thử prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* rõ hơn, few-shot và CoT trước. Nếu vướng kiến thức công ty hay catalog thay đổi, dùng RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)*. Tinh chỉnh khi cần giọng, định dạng, mẫu hành vi bền hơn, chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* model lớn vào model nhỏ hoặc giảm độ dài lặp của few-shot. Với đầu ra có kiểu, cân nhắc cách giải mã ở bài 03 khi mục tiêu là cưỡng chế schema.

```mermaid
flowchart TD
    P["Thử chỉnh prompt"] --> Q{"Đã đạt yêu cầu?"}
    Q -->|Đạt| S["Kiểm thử rồi phát hành"]
    Q -->|Chưa| K{"Thiếu tri thức bên ngoài?"}
    K -->|Có| R["Thêm RAG"]
    K -->|Cần đổi hành vi| F["Thử LoRA hoặc QLoRA"]
    R -->|Đã đủ| S
    R -->|Còn thiếu hành vi| F
    F --> S
```

![Adapter hạng 16 chỉ học khoảng 0,78% tham số](assets/lora-params.png)

*Adapter hạng 16 chỉ học khoảng 0,78% tham số*

## Tự xây dựng

Dùng PyTorch tự viết lớp, chèn vào mô hình, huấn luyện và gộp.

### Bước 1. Lớp LoRA

```python
import torch
import torch.nn as nn
import math

class LoRALayer(nn.Module):
    def __init__(self, in_features, out_features, rank=8, alpha=16):
        super().__init__()
        self.rank = rank
        self.alpha = alpha
        self.scaling = alpha / rank

        self.A = nn.Parameter(torch.randn(in_features, rank) * (1 / math.sqrt(rank)))
        self.B = nn.Parameter(torch.zeros(rank, out_features))

    def forward(self, x):
        return (x @ self.A @ self.B) * self.scaling
```

A dùng số ngẫu nhiên đã scale, B bằng 0 nên đóng góp ban đầu bằng 0.

### Bước 2. Bọc lớp tuyến tính

```python
class LinearWithLoRA(nn.Module):
    def __init__(self, linear, rank=8, alpha=16):
        super().__init__()
        self.linear = linear
        self.lora = LoRALayer(
            linear.in_features, linear.out_features, rank, alpha
        )

        for param in self.linear.parameters():
            param.requires_grad = False

    def forward(self, x):
        return self.linear(x) + self.lora(x)
```

Đóng băng lớp gốc, chỉ cho A và B nhận cập nhật.

### Bước 3. Chèn LoRA

```python
def inject_lora(model, target_modules, rank=8, alpha=16):
    for param in model.parameters():
        param.requires_grad = False

    lora_layers = {}
    for name, module in model.named_modules():
        if isinstance(module, nn.Linear):
            if any(t in name for t in target_modules):
                parent_name = ".".join(name.split(".")[:-1])
                child_name = name.split(".")[-1]
                parent = dict(model.named_modules())[parent_name]
                lora_linear = LinearWithLoRA(module, rank, alpha)
                setattr(parent, child_name, lora_linear)
                lora_layers[name] = lora_linear
    return lora_layers
```

Đóng băng toàn mô hình, duyệt cây lớp, tìm tên lớp mục tiêu rồi thay bằng wrapper.

### Bước 4. Đếm tham số

```python
def count_parameters(model):
    total = sum(p.numel() for p in model.parameters())
    trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
    frozen = total - trainable
    return {
        "total": total,
        "trainable": trainable,
        "frozen": frozen,
        "trainable_pct": 100 * trainable / total if total > 0 else 0
    }
```

### Bước 5. Gộp trọng số

```python
def merge_lora_weights(model):
    for name, module in model.named_modules():
        if isinstance(module, LinearWithLoRA):
            with torch.no_grad():
                merged = (
                    module.lora.A @ module.lora.B
                ) * module.lora.scaling
                module.linear.weight.data += merged.T
            parent_name = ".".join(name.split(".")[:-1])
            child_name = name.split(".")[-1]
            if parent_name:
                parent = dict(model.named_modules())[parent_name]
            else:
                parent = model
            setattr(parent, child_name, module.linear)
```

Mô hình trở lại kiến trúc gốc với cập nhật đã cộng vào W.

### Bước 6. Mô phỏng lượng tử hóa QLoRA

```python
def quantize_to_nf4(tensor, block_size=64):
    blocks = tensor.reshape(-1, block_size)
    scales = blocks.abs().max(dim=1, keepdim=True).values / 7.0
    scales = torch.clamp(scales, min=1e-8)
    quantized = torch.round(blocks / scales).clamp(-8, 7).to(torch.int8)
    return quantized, scales

def dequantize_from_nf4(quantized, scales, original_shape):
    dequantized = quantized.float() * scales
    return dequantized.reshape(original_shape)
```

Mô phỏng 16 mức theo block 64. NF4 thật trên GPU có thể dùng bitsandbytes.

### Bước 7. Vòng huấn luyện

```python
def train_lora(model, data, epochs=5, lr=1e-3, batch_size=4):
    optimizer = torch.optim.AdamW(
        [p for p in model.parameters() if p.requires_grad], lr=lr
    )
    criterion = nn.MSELoss()

    losses = []
    for epoch in range(epochs):
        epoch_loss = 0.0
        n_batches = 0
        indices = torch.randperm(len(data["inputs"]))

        for i in range(0, len(indices), batch_size):
            batch_idx = indices[i:i + batch_size]
            x = data["inputs"][batch_idx]
            y = data["targets"][batch_idx]

            output = model(x)
            loss = criterion(output, y)

            optimizer.zero_grad()
            loss.backward()
            optimizer.step()

            epoch_loss += loss.item()
            n_batches += 1

        avg_loss = epoch_loss / n_batches
        losses.append(avg_loss)

    return losses
```

### Bước 8. Demo đầy đủ

```python
def demo():
    torch.manual_seed(42)
    d_model = 256
    n_classes = 10

    model = nn.Sequential(
        nn.Linear(d_model, 512),
        nn.ReLU(),
        nn.Linear(512, 512),
        nn.ReLU(),
        nn.Linear(512, n_classes),
    )

    n_samples = 500
    x = torch.randn(n_samples, d_model)
    y = torch.randint(0, n_classes, (n_samples,))
    y_onehot = torch.zeros(n_samples, n_classes).scatter_(1, y.unsqueeze(1), 1.0)

    data = {"inputs": x, "targets": y_onehot}

    params_before = count_parameters(model)

    lora_layers = inject_lora(
        model, target_modules=["0", "2"], rank=8, alpha=16
    )

    params_after = count_parameters(model)

    losses = train_lora(model, data, epochs=20, lr=1e-3)

    merge_lora_weights(model)
    params_merged = count_parameters(model)

    return {
        "params_before": params_before,
        "params_after": params_after,
        "params_merged": params_merged,
        "losses": losses,
    }
```

Demo gắn LoRA vào hai lớp mô hình nhỏ, huấn luyện ít tham số, rồi gộp để trở lại kiến trúc ban đầu.

## Đưa vào sử dụng

LoRA thực tế với Hugging Face.

```python
from transformers import AutoModelForCausalLM, AutoTokenizer
from peft import LoraConfig, get_peft_model, TaskType

model = AutoModelForCausalLM.from_pretrained("meta-llama/Llama-3.1-8B")
tokenizer = AutoTokenizer.from_pretrained("meta-llama/Llama-3.1-8B")

lora_config = LoraConfig(
    task_type=TaskType.CAUSAL_LM,
    r=16,
    lora_alpha=32,
    lora_dropout=0.05,
    target_modules=["q_proj", "v_proj"],
)

model = get_peft_model(model, lora_config)
model.print_trainable_parameters()
```

Thêm lượng tử hóa bitsandbytes cho QLoRA. Pipeline dữ liệu và logic huấn luyện tương tự, nền 4 bit và adapter precision cao hơn.

```python
from transformers import BitsAndBytesConfig

bnb_config = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",
    bnb_4bit_compute_dtype=torch.bfloat16,
    bnb_4bit_use_double_quant=True,
)

model = AutoModelForCausalLM.from_pretrained(
    "meta-llama/Llama-3.1-8B",
    quantization_config=bnb_config,
    device_map="auto",
)

model = get_peft_model(model, lora_config)
```

Ví dụ dùng Trainer. Sau khi lưu adapter nhỏ, có thể chia sẻ trên Hub mà không phát lại mô hình nền.

```python
from transformers import TrainingArguments, Trainer
from datasets import load_dataset

dataset = load_dataset("tatsu-lab/alpaca", split="train[:5000]")

training_args = TrainingArguments(
    output_dir="./lora-llama",
    num_train_epochs=3,
    per_device_train_batch_size=4,
    gradient_accumulation_steps=4,
    learning_rate=2e-4,
    fp16=True,
    logging_steps=10,
    save_strategy="epoch",
    optim="paged_adamw_8bit",
)

trainer = Trainer(
    model=model,
    args=training_args,
    train_dataset=dataset,
)

trainer.train()

model.save_pretrained("./lora-adapter")
```

## Đóng gói sản phẩm

`outputs/prompt-lora-advisor.md` tư vấn rank, module và siêu tham số. `outputs/skill-fine-tuning-guide.md` hướng dẫn cây quyết định khi nào và bằng cách nào nên tinh chỉnh.

**Mẫu thực hành kèm theo**

- [prompt-lora-advisor.md](/api/resources/ai-engineering/llm-engineering/fine-tuning-lora/outputs/prompt-lora-advisor.md) — Đưa model nền, tác vụ, quy mô dữ liệu, GPU và cỡ chuỗi. Trả QLoRA/LoRA, rank, alpha, module, learning rate, batch/gradient accumulation và dropout với lý do. Ước lượng VRAM và lập bộ thử rank cùng kiểm tra trước/sau gộp.
- [skill-fine-tuning-guide.md](/api/resources/ai-engineering/llm-engineering/fine-tuning-lora/outputs/skill-fine-tuning-guide.md) — Xác định cần tri thức hay đổi hành vi trước. Chọn prompt hoặc RAG cho tri thức cập nhật, LoRA/QLoRA cho thích nghi cần huấn luyện. Chốt rank, lớp đích, dữ liệu giữ riêng, đo quên nhiệm vụ cũ, kiểm gộp và lưu adapter với danh tính model nền.

## Bài tập

1. Chạy r=2, 4, 8, 16, 32, 64. Vẽ loss cuối theo rank và tìm nơi tăng rank gấp đôi không còn giảm loss xuống một nửa. Mốc với đặc trưng 256 chiều là r=8–16.
2. Đổi `inject_lora` lần lượt cho lớp “0”, “2”, “4”, rồi cả ba. Huấn luyện mỗi cấu hình 20 epoch. So tốc độ hội tụ và loss cuối.
3. So trọng số trước và sau `quantize_to_nf4` / `dequantize_from_nf4`. Tính MSE, sai số tuyệt đối cực đại, tương quan. Thử block 32, 64, 128, 256.
4. Huấn luyện hai adapter trên phần chỉ số chẵn và lẻ. Lưu cả hai, tải nền một lần rồi đổi adapter. Kiểm tra đầu ra của cùng đầu vào khác nhau.
5. Trên 100 đầu vào, so kết quả trước và sau `merge_lora_weights` trong sai số `1e-5`, rồi đo tốc độ suy luận của hai cách.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| LoRA | Tinh chỉnh hiệu quả | Đóng băng W, học A và B để xấp xỉ cập nhật |
| QLoRA | LoRA lượng tử hóa | Nền NF4 4 bit, adapter học ở precision lớn hơn |
| Rank | Sức biểu đạt | Chiều trong của A và B, đổi giữa sức chứa và số tham số |
| Alpha | Hệ số LoRA | Điều chỉnh tỷ lệ đóng góp $\alpha/r$ |
| NF4 | Normal Float 4 | Lượng tử hóa 16 mức cho phân bố trọng số gần chuẩn |
| Adapter | Phần học nhỏ | Tệp ma trận bổ sung gắn vào đúng nền |
| Target modules | Lớp đích | Lớp tuyến tính được chèn LoRA |
| Merging | Gộp trọng số | Thay W bằng $W+(\alpha/r)BA$ |
| Paged optimizer | Điều tiết bộ nhớ | Chuyển trạng thái tối ưu giữa CPU và GPU |
| Catastrophic forgetting | Quên kỹ năng cũ | Tinh chỉnh làm suy giảm năng lực đã học |

## Đọc thêm

- Hu et al., "LoRA: Low-Rank Adaptation of Large Language Models" (2021) — công bố hạng thấp, có thử nghiệm với GPT-3 175B và rank nhỏ.
- Dettmers et al., "QLoRA: Efficient Finetuning of Quantized Language Models" (2023) — NF4, lượng tử hóa kép và paged optimizer cho 65B trên GPU 48 GB.
- PEFT library documentation (huggingface.co/docs/peft) — thư viện PEFT của Hugging Face.
- Yadav et al., "TIES-Merging: Resolving Interference When Merging Models" (2023) — xử lý nhiễu giữa nhiều adapter khi gộp.
- [Rafailov et al., "Direct Preference Optimization: Your Language Model is Secretly a Reward Model" (NeurIPS 2023)](https://arxiv.org/abs/2305.18290) — DPO như bước tinh chỉnh ưu tiên sau SFT.
- [TRL documentation](https://huggingface.co/docs/trl/) — trainer và tích hợp PEFT/bitsandbytes/Unsloth.
- [Unsloth documentation](https://docs.unsloth.ai/) — kernel hợp nhất, thông lượng và bộ nhớ.
- [Axolotl documentation](https://axolotl-ai-cloud.github.io/axolotl/) — pipeline SFT/DPO/QLoRA theo cấu hình YAML.

---

[← Bài trước](/topics/ai-engineering/sections/llm-engineering/lessons/advanced-rag) · [Mục lục Phase 11](/topics/ai-engineering/sections/llm-engineering) · [Bài sau →](/topics/ai-engineering/sections/llm-engineering/lessons/function-calling)
