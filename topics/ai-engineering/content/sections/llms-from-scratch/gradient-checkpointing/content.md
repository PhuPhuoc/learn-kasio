---
schema: 1
id: gradient-checkpointing
legacyId: phase-10-llms-from-scratch/34-gradient-checkpointing
title: Gradient checkpointing và tính lại activation
order: 24
numLabel: "34"
durationMin: 70
type: Thực hành
language: Python với NumPy, tùy chọn PyTorch
prereq: Phase 10 · Bài 04 và 05
summary: Backward cần các giá trị trung gian của forward. Checkpointing giữ một
  phần đầu vào rồi tính lại phần còn thiếu khi backward, đổi FLOP lấy bộ nhớ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/34-gradient-checkpointing/docs/en.md
---

## Bài toán

Backward Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* cần đầu vào attention, Q/K/V, thông tin softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)*, FFN, norm và residual. Mốc đơn giản khoảng $12BLd $ số mỗi tầng với batch *(chú thích: nhóm mẫu xử lý cùng lúc)* $ B $, chuỗi $ L $, hidden $ d $. Tại $ B=1,L=d=8.192$, khoảng 805 triệu số hay 1,6 GB BF16/tầng. 64 tầng khoảng 103 GB trước tensor attention bậc hai, microbatch và các mảnh TP. Ở rất dài, activation có thể lớn hơn bộ trạng thái mô hình và không vừa GPU. Tính lại toàn forward thường thêm khoảng 33% FLOP cho một step đầy đủ. Tính lại chọn lọc có thể giảm overhead, tùy kernel và tensor được giữ.

## Khái niệm
### Backward thực sự cần gì

Nếu `output = layer(input)`, backward cần tính gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* input và tham số. Linear cần input để tính `input.T @ grad_output`; đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)* ReLU/GELU/softmax có thể cần một số đầu ra hoặc giá trị trung gian. Autograd lưu các giá trị phục vụ đạo hàm. `retain_grad()` riêng dùng để giữ gradient ở tensor trung gian, không phải công tắc điều khiển toàn bộ activation lưu.

### Full checkpointing

Chia mạng thành đoạn. Forward chỉ giữ input tại biên các đoạn. Lúc backward dựng lại kết quả từng đoạn, tính gradient rồi giải phóng. Ví dụ 32 tầng và đoạn dài 1, giữ 32 đầu vào thay vì mọi tensor nội tầng. Mỗi tầng tính thêm gần một forward. Chọn đoạn gần căn số tầng giúp cân bằng số biên giữ lại và activation đang hiện thực hóa trong một đoạn.

### Checkpointing chọn lọc

Với attention tường minh, phân phối score/softmax có kích thước $B\times L^2\times\text{heads}$. FFN là cỡ $ BL\times4d$. Korthikanti và cộng sự đề xuất giữ những tensor nhỏ hoặc tốn compute để tái tạo, tính lại các phần attention lớn. Megatron-Core có chế độ chọn lọc. Với FlashAttention, một phần softmax đã được tính lại trong kernel nên nên đo riêng phần còn tiết kiệm được.

### Offload

Chuyển một số activation sang RAM CPU trong khoảng giữa forward và backward. Đổi recompute lấy băng thông PCIe và bộ nhớ host. Có thể phối hợp offload và checkpoint ở các vùng khác nhau. Offload trạng thái optimizer/parameter của FSDP hoặc ZeRO khác với activation offload và cần cấu hình đúng.

### Mô hình FLOP

```
flops_fwd_normal = L * f_layer
flops_bwd_normal = 2 * L * f_layer
flops_total_normal = 3 * L * f_layer

flops_fwd_ckpt = L * f_layer
flops_recompute = L * f_layer  # one extra forward per layer in the segment
flops_bwd_ckpt = 2 * L * f_layer
flops_total_ckpt = 4 * L * f_layer
overhead = 4 / 3 - 1 = 0.33 = 33%
```

33% là tăng của **tổng forward + backward**, với giả định backward gấp đôi forward. Đoạn chọn lọc minh họa:

```
flops_recompute_selective = L * f_attention ~= L * f_layer * 0.15
overhead_selective = (3 + 0.15) / 3 - 1 = 0.05 = 5%
```

Nếu kernel attention chiếm khoảng 15% chi phí giữa các toán tử forward được tính ở đây, phần recompute thêm khoảng 5% tổng mỗi bước.

### Mô hình tiết kiệm bộ nhớ

Không checkpoint có khoảng $L A $ với $ L $ tầng, $ A $ activation nội tầng. Đoạn một tầng giữ input tầng, cỡ $ L $ nhân dung lượng đầu vào nhỏ hơn $ A $. Đoạn $ k $ tầng giữ cỡ $ L/k $ tensor biên cộng activation của một đoạn đang tái tạo. Với chi phí đều và đơn vị dung lượng giản lược, cân bằng hai hạng khi $ k\approx\sqrt L $. FLOP thêm của full recompute vẫn gần tuyến tính theo số tầng, không tự giảm xuống $\sqrt L$.

### Khi không cần tự động bật checkpointing

Xem tensor đã chết ngoài pha backward, các tầng chiếm FLOP lớn nhưng giữ ít activation, hoặc attention kernel đã có rematerialization. Đo đỉnh bộ nhớ thực theo số microbatch đang sống và tổng thời gian step.

### Mẫu triển khai

Dùng `torch.utils.checkpoint.checkpoint(fn, input)` quanh đoạn, chọn đoạn qua wrapper/decorator hoặc viết backward và gọi lại forward thủ công. Đảm bảo RNG của dropout và trạng thái precision đúng trong lần tính lại. Thư viện có lựa chọn reentrant hoặc non-reentrant theo API.

### Kết hợp TP, PP và FP8

TP có thể thêm collective khi dựng lại input đã shard. PP cần tính nhiều microbatch ở các stage đang chạy. FP8 cần tránh cập nhật sai lịch sử amax trong recompute; dùng lại scale của forward nơi phù hợp.

![Mô hình đồng chi phí với 64 tầng: L/k biên cộng k tầng đang tái tạo, tính theo đơn vị minh họa.](assets/activation-recompute.png)

*Mô hình đồng chi phí với 64 tầng: L/k biên cộng k tầng đang tái tạo, tính theo đơn vị minh họa.*

```mermaid
flowchart TD
    X["Đầu vào đoạn"] --> F["Forward"]
    X --> C["Lưu checkpoint ở biên"]
    F --> Y["Dùng đầu ra cho đoạn sau"]
    Y --> G["Gradient tới từ cuối đoạn"]
    C --> R["Tính lại activation nội đoạn"]
    R --> B["Backward của đoạn"]
    G --> B
    B --> Z["Giải phóng activation đã tính lại"]
```

## Tự xây dựng
### Bước 1. Mô hình phân đoạn mẫu

```python
import numpy as np


def linear_forward(x, w, b):
    return x @ w + b


def relu(x):
    return np.maximum(x, 0)


def layer_forward(x, w1, b1, w2, b2):
    h = relu(linear_forward(x, w1, b1))
    return linear_forward(h, w2, b2)


def model_forward(x, params):
    activations = [x]
    h = x
    for w1, b1, w2, b2 in params:
        h = layer_forward(h, w1, b1, w2, b2)
        activations.append(h)
    return h, activations
```

### Bước 2. Backward lưu toàn bộ activation

```python
def model_backward(grad_output, activations, params):
    grads = [None] * len(params)
    g = grad_output
    for i in range(len(params) - 1, -1, -1):
        w1, b1, w2, b2 = params[i]
        x_in = activations[i]
        h_pre = linear_forward(x_in, w1, b1)
        h = relu(h_pre)
        gh = g @ w2.T
        gw2 = h.T @ g
        gb2 = g.sum(axis=0)
        g_pre = gh * (h_pre > 0)
        gx = g_pre @ w1.T
        gw1 = x_in.T @ g_pre
        gb1 = g_pre.sum(axis=0)
        grads[i] = (gw1, gb1, gw2, gb2)
        g = gx
    return g, grads
```

### Bước 3. Giữ checkpoint mỗi k tầng

```python
def model_forward_checkpointed(x, params, k=4):
    saved_inputs = [x]
    h = x
    for i, (w1, b1, w2, b2) in enumerate(params):
        h = layer_forward(h, w1, b1, w2, b2)
        if (i + 1) % k == 0:
            saved_inputs.append(h)
    return h, saved_inputs


def model_backward_checkpointed(grad_output, saved_inputs, params, k=4):
    grads = [None] * len(params)
    g = grad_output
    segments = [(j * k, min((j + 1) * k, len(params))) for j in range(len(saved_inputs))]
    for seg_idx in range(len(saved_inputs) - 1, -1, -1):
        start, end = segments[seg_idx]
        if start >= end:
            continue
        x_in = saved_inputs[seg_idx]
        _, seg_acts = model_forward(x_in, params[start:end])
        g, seg_grads = model_backward(g, seg_acts, params[start:end])
        for j, gr in enumerate(seg_grads):
            grads[start + j] = gr
    return g, grads
```

### Bước 4. Mô hình chi phí

```python
def checkpoint_cost(n_layers, segment_size, flops_per_layer=1.0):
    fwd = n_layers * flops_per_layer
    recompute = n_layers * flops_per_layer
    bwd = 2 * n_layers * flops_per_layer
    return {
        "fwd": fwd,
        "recompute": recompute,
        "bwd": bwd,
        "total": fwd + recompute + bwd,
        "overhead_vs_no_ckpt": (fwd + recompute + bwd) / (fwd + bwd) - 1.0,
    }


def selective_checkpoint_cost(n_layers, attention_fraction=0.15,
                              flops_per_layer=1.0):
    fwd = n_layers * flops_per_layer
    recompute = n_layers * attention_fraction * flops_per_layer
    bwd = 2 * n_layers * flops_per_layer
    return {
        "fwd": fwd,
        "recompute": recompute,
        "bwd": bwd,
        "total": fwd + recompute + bwd,
        "overhead_vs_no_ckpt": (fwd + recompute + bwd) / (fwd + bwd) - 1.0,
    }
```

### Bước 5. Ước tính dung lượng

```python
def activation_memory_mb(n_layers, hidden=8192, seq=8192,
                        batch=1, bytes_per_value=2):
    per_layer = 12 * batch * seq * hidden * bytes_per_value
    return n_layers * per_layer / 1e6


def memory_after_checkpoint(n_layers, segment_size, hidden=8192,
                           seq=8192, batch=1, bytes_per_value=2):
    n_seg = max(1, n_layers // segment_size)
    saved = (n_seg + segment_size) * 1 * batch * seq * hidden * bytes_per_value
    return saved / 1e6
```

### Bước 6. Chọn kích thước đoạn

```python
def optimal_segment(n_layers):
    return int(round(np.sqrt(n_layers)))
```

### Bước 7. Quyết định selective

```python
def should_recompute(layer_type, activation_bytes, recompute_flops_ratio):
    if layer_type == "attention" and activation_bytes > 100 * 1e6:
        return True
    if layer_type == "ffn" and activation_bytes > 500 * 1e6:
        return recompute_flops_ratio < 0.1
    return False
```

## Ứng dụng

- **PyTorch:** wrapper `torch.utils.checkpoint` cho hàm hoặc block.
- **Megatron-Core:** cấu hình selective, full và block tùy granularity/phiên bản.
- **FSDP2:** kiểm offload policy cho trạng thái parameter/gradient. `to_empty` không phải API lưu activation trong RAM; chọn cơ chế activation offload riêng nếu cần.
- **DeepSpeed:** xem cấu hình ZeRO-Offload và activation checkpointing/partitioning theo phiên bản.

## Sản phẩm đầu ra

`outputs/prompt-activation-recompute-policy.md` đề xuất giữ, tính lại chọn lọc, tính lại toàn đoạn hoặc offload theo layers, hidden, sequence, batch và GPU.

```markdown
---
name: checkpointing-planner
description: Chọn giữ, tính lại chọn lọc, full checkpoint hoặc offload theo cấu hình và HBM.
version: 1.0.0
phase: 10
lesson: 34
tags: [gradient-checkpointing, activation-recomputation, selective-checkpoint, fsdp-offload, training-memory]
---

Nhận L, hidden d, chuỗi S, B, dtype, kernel, TP/PP/EP và HBM còn lại sau trọng số/optimizer.
1. Nêu policy cho embedding, attention, FFN, expert, norm và head. Mốc mẫu thử selective khi S trên 4.096, giữ residual/norm, offload FFN nếu PCIe nhanh hơn recompute.
2. Full segmentation thử k khoảng căn L, giảm k nếu đỉnh activation trong đoạn là nút thắt. Tính FLOP qua số tầng thực sự recompute thay vì giả định cứ chia k thì FLOP giảm 1/k.
3. Ghi tên FlashAttention-2/3, xFormers hoặc vanilla và tensor attention đã được tính lại trong kernel.
4. TP: nêu lưu lượng gather/reshard tái tạo. PP: nêu stage checkpoint và ảnh hưởng activation in-flight.
5. Báo MB/rank trước và sau, FLOP thêm trên forward+backward và ít nhất 10% VRAM dự phòng theo mẫu.
Ưu tiên selective khi đủ bộ nhớ, tránh offload nếu truyền chậm hơn tính lại và giữ RNG/FP8 scale/amax khi framework yêu cầu. Ví dụ L=64, d=S=8.192, B=1, BF16, FA3, TP=8, PP=4, EP=8, HBM 32 GB sau trọng số: thử selective bên ngoài kernel, FFN giữ, MoE full k=8, embedding giữ, head offload có đo. Mốc minh họa nguồn 0,3 GB giao tiếp thêm/step, activation từ 38 xuống 11 GB và FLOP +7,5% trên toàn bước. Xác minh bằng profiler.
```

[Mẫu nguồn trong repo](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/34-gradient-checkpointing/outputs/skill-checkpointing-planner.md)

## Bài tập

1. Đối chiếu gradient giữa `model_forward/model_backward` và `model_forward_checkpointed/model_backward_checkpointed`. Dùng dung sai số học phù hợp.
2. Quét $k=1..L$, vẽ chi phí FLOP và bộ nhớ rồi tìm điểm gấp.
3. Chỉ giữ input attention và tính lại tensor trung gian. So overhead với full-layer checkpoint ở 32 tầng, chuỗi 8.192.
4. Mô phỏng buffer CPU cho input đoạn. Ước điểm hòa vốn từ byte và băng thông, ghi rõ phép đo mô phỏng khác PCIe thật.
5. Chạy Transformer PyTorch có/không checkpoint. Đo step time và `torch.cuda.max_memory_allocated` ở cùng batch/precision.

## Thuật ngữ

| Thuật ngữ | Nghĩa |
|---|---|
| Gradient checkpointing | Giữ tensor biên rồi tính lại activation nội đoạn khi backward. |
| Activation recomputation | Tái tạo tensor trung gian thay vì lưu. |
| Segment size k | Số tầng tính lại cùng đoạn. |
| Selective checkpointing | Chọn tensor đắt bộ nhớ để tính lại. |
| Full checkpointing | Tính lại phần trong mọi đoạn được bọc. |
| Block checkpointing | Áp dụng theo nhóm block Transformer. |
| FLOP overhead | FLOP recompute chia FLOP step cơ sở. |
| Activation offload | Chuyển activation sang RAM khác và đưa về lúc cần. |
| Quy tắc căn L | Mốc giải tích khi các tầng tương đương. |
| Attention-softmax volume | Cỡ $B L^2 H$ của trọng số attention tường minh. |

## Đọc thêm

- [Chen et al., 2016 -- "Training Deep Nets with Sublinear Memory Cost"](https://arxiv.org/abs/1604.06174) · Checkpointing dưới tuyến tính theo số tầng.  
- [Korthikanti et al., 2022 -- "Reducing Activation Recomputation in Large Transformer Models"](https://arxiv.org/abs/2205.05198) · Tính lại chọn lọc.  
- [Pudipeddi et al., 2020 -- "Training Large Neural Networks with Constant Memory using a New Execution Algorithm"](https://arxiv.org/abs/2002.05645) · Tái hiện theo reverse mode.  
- [Ren et al., 2021 -- "ZeRO-Offload: Democratizing Billion-Scale Model Training"](https://arxiv.org/abs/2101.06840) · Offload ở quy mô lớn.  
- [PyTorch torch.utils.checkpoint docs](https://pytorch.org/docs/stable/checkpoint.html) · API checkpoint PyTorch.  
- [Megatron Bridge activation recomputation documentation](https://docs.nvidia.com/nemo/megatron-bridge/latest/training/activation-recomputation.html) · Các chế độ recompute Megatron.

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/speculative-decoding) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch)
