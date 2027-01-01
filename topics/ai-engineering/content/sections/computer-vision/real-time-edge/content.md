---
schema: 1
id: real-time-edge
legacyId: phase-04-computer-vision/15-real-time-edge
title: Thị giác thời gian thực — Triển khai trên thiết bị biên
order: 15
numLabel: "15"
durationMin: 75
type: Lý thuyết và thực hành
language: Python
prereq: Phase 04, bài 04 và Phase 10, bài 11
summary: Đưa mô hình đạt 90% accuracy chạy 30 fps trên thiết bị có 2 GB RAM là
  bài toán cân bằng chất lượng và độ trễ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/04-computer-vision/15-real-time-edge/docs/en.md
---

## Mục tiêu học tập

- Đo độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)*, đỉnh bộ nhớ và phân tích số tham số, FLOP cùng thời gian thực.
- Thử lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* INT8 sau huấn luyện và kiểm tra tổn thất accuracy có dưới một điểm phần trăm.
- Xuất ONNX, chạy ONNX Runtime hoặc TensorRT và nhận diện lỗi xuất phổ biến.
- Chọn MobileNetV3, EfficientNet-Lite, ConvNeXt-Tiny hoặc MobileViT theo giới hạn thiết bị.

## Vấn đề

Một mô hình học có thể có 100 triệu tham số, 10 GFLOP mỗi lượt và cần 2 GB VRAM. Điện thoại, camera công nghiệp, hệ thông tin xe và thiết bị bay có ngân sách nhỏ hơn nhiều. Ba đòn bẩy chính là chọn kiến trúc gọn, đổi FP32 sang INT8 và chọn runtime như ONNX Runtime, TensorRT, Core ML hay TFLite. Bắt đầu bằng phép đo trên thiết bị đích để biết chỉnh ở đâu và xác minh tác dụng.

## Khái niệm

### Ba ngân sách

```mermaid
flowchart TD
    M["Chạy mô hình trên thiết bị đích"]
    M --> L["Độ trễ p50, p95, p99"]
    M --> R["Bộ nhớ cực đại"]
    M --> P["Năng lượng mỗi lượt"]
    L & R & P --> D["Đối chiếu ngưỡng triển khai"]
```

Độ trễ đuôi quan trọng với thời gian thực. Đỉnh bộ nhớ quyết định có OOM dù trung bình thấp. Đo mJ mỗi lượt trên thiết bị pin hoặc ước lượng từ mức sử dụng CPU/GPU và thời gian. Lập bảng mô hình, độ trễ, bộ nhớ và accuracy trên phần cứng mục tiêu.

### Kỷ luật đo

1. Warmup 5–10 lượt để tránh cache lạnh và chi phí biên dịch lần đầu.
2. Đồng bộ trước và sau bằng `torch.cuda.synchronize()` để đo thời gian thực thi thay vì chỉ gửi kernel.
3. Cố định đúng kích thước triển khai. Kết quả 224 × 224 không suy trực tiếp ra 512 × 512.

### FLOP làm số đo gián tiếp

FLOP tiện so kiến trúc, còn thời gian thực phụ thuộc kernel, bộ nhớ và compiler. Mạng nhiều hơn 10% FLOP vẫn có thể nhanh gấp đôi nếu phép toán hợp phần cứng. Dùng FLOP để thăm dò và số đo trên thiết bị để quyết định.

### Lượng tử hóa

Đổi trọng số và kích hoạt từ FP32 sang INT8 có thể giảm cỡ và băng thông khoảng bốn lần, tăng tốc 2–4 lần nếu có kernel phù hợp. Bài gốc dùng khoảng mất 0,1–1 điểm accuracy làm mốc PTQ tĩnh. Lượng tử hóa động lưu trọng số INT8 và xử lý thang kích hoạt khi chạy. PTQ tĩnh hiệu chuẩn phạm vi từ tập mẫu. QAT mô phỏng lượng tử hóa trong lúc học để mô hình thích nghi. Thử PTQ tĩnh trước và chuyển QAT nếu suy hao vượt mức cho phép.

### Cắt tỉa và chưng cất

Pruning loại trọng số nhỏ hoặc cả kênh, hữu ích khi mạng còn dư tham số. Distillation huấn luyện mạng học trò theo logits *(chú thích: vector điểm số thô trước khi qua softmax)* mạng giáo viên để lấy lại chất lượng đã mất khi thu nhỏ.

### Runtime suy luận

| Runtime | Vai trò |
| --- | --- |
| PyTorch eager | Baseline phát triển và đo đối chứng |
| TorchScript | Tuyến xuất cũ, so với ONNX hoặc cơ chế biên dịch mới theo mục tiêu |
| ONNX Runtime | Cùng định dạng với provider CPU, CUDA, TensorRT, CoreML, OpenVINO |
| TensorRT | Tối ưu NVIDIA GPU, gồm Jetson |
| Core ML | Apple, định dạng .mlmodel hoặc .mlpackage |
| TFLite | Android/ARM, định dạng .tflite |
| OpenVINO | Intel CPU/VPU, biểu diễn .xml và .bin |

Thường xuất PyTorch sang ONNX rồi chọn runtime đích. Khi xuất lỗi, kiểm tra op không hỗ trợ, dạng đầu vào động và opset có khớp runtime không.

### Chọn kiến trúc biên

| Ngân sách tham khảo trong bài | Mô hình để so | Lý do |
| --- | --- | --- |
| Dưới 3 triệu | MobileNetV3-Small | Mốc gọn, dễ biên dịch |
| 3–10 triệu | EfficientNet-Lite-B0 | Phù hợp TFLite |
| Mốc trung gian | ConvNeXt-Tiny | Có thể chạy tốt trên CPU; bản chuẩn thường khoảng 29 triệu tham số |
| 20–30 triệu | MobileViT-S hoặc EfficientViT tùy cấu hình | Dùng attention trong kiến trúc nhỏ |
| 30–80 triệu | Swin-V2-Tiny và biến thể | Kiểm tra hỗ trợ window attention |

Thử INT8 và đo lại accuracy, bộ nhớ và percentile độ trễ.

![So sánh số tham số với trục log. Phần cứng và runtime quyết định độ trễ thực tế.](assets/cnn-param-count.png)

*So sánh số tham số với trục log. Phần cứng và runtime quyết định độ trễ thực tế.*

## Thực hành

### Bước 1. Đo độ trễ

```python
import time
import torch

def measure_latency(model, input_shape, device="cpu", warmup=10, iters=50):
    model = model.to(device).eval()
    x = torch.randn(input_shape, device=device)
    with torch.no_grad():
        for _ in range(warmup):
            model(x)
        if device == "cuda":
            torch.cuda.synchronize()
        times = []
        for _ in range(iters):
            if device == "cuda":
                torch.cuda.synchronize()
            t0 = time.perf_counter()
            model(x)
            if device == "cuda":
                torch.cuda.synchronize()
            times.append((time.perf_counter() - t0) * 1000)
    times.sort()
    return {
        "p50_ms": times[len(times) // 2],
        "p95_ms": times[int(len(times) * 0.95)],
        "p99_ms": times[int(len(times) * 0.99)],
        "mean_ms": sum(times) / len(times),
    }
```

Warmup, đồng bộ khi cần rồi đo bằng `time.perf_counter()`. Báo percentile.

### Bước 2. Đếm tham số và FLOP

```python
def parameter_count(model):
    return sum(p.numel() for p in model.parameters())

def flops_estimate(model, input_shape):
    """
    Rough FLOP count for a conv/linear-only model. For production use `fvcore` or `ptflops`.
    """
    total = 0
    def conv_hook(m, inp, out):
        nonlocal total
        c_out, c_in, kh, kw = m.weight.shape
        h, w = out.shape[-2:]
        total += 2 * c_in * c_out * kh * kw * h * w
    def linear_hook(m, inp, out):
        nonlocal total
        total += 2 * m.in_features * m.out_features
    hooks = []
    for m in model.modules():
        if isinstance(m, torch.nn.Conv2d):
            hooks.append(m.register_forward_hook(conv_hook))
        elif isinstance(m, torch.nn.Linear):
            hooks.append(m.register_forward_hook(linear_hook))
    model.eval()
    with torch.no_grad():
        model(torch.randn(input_shape))
    for h in hooks:
        h.remove()
    return total
```

Dùng thêm `fvcore.nn.FlopCountAnalysis` hoặc `ptflops` để tính theo module trên dự án thật.

### Bước 3. PTQ tĩnh

```python
def quantise_ptq(model, calibration_loader, backend="x86"):
    import torch.ao.quantization as tq
    model = model.eval().cpu()
    model.qconfig = tq.get_default_qconfig(backend)
    tq.prepare(model, inplace=True)
    with torch.no_grad():
        for x, _ in calibration_loader:
            model(x)
    tq.convert(model, inplace=True)
    return model
```

Hợp nhất Conv–BN–ReLU khi mô hình hỗ trợ. Cấu hình, prepare để chèn bộ quan sát, hiệu chuẩn bằng dữ liệu thật rồi convert. `torch.ao.quantization.fuse_modules` hỗ trợ hợp nhất module tương thích.

### Bước 4. Xuất ONNX

```python
def export_onnx(model, sample_input, path="model.onnx"):
    model = model.eval()
    torch.onnx.export(
        model,
        sample_input,
        path,
        input_names=["input"],
        output_names=["output"],
        dynamic_axes={"input": {0: "batch"}, "output": {0: "batch"}},
        opset_version=17,
    )
    return path
```

Ví dụ dùng opset 17. `dynamic_axes` cho phép batch *(chú thích: nhóm mẫu xử lý cùng lúc)* thay đổi. Kiểm tra runtime mục tiêu nhận các op đã xuất.

### Bước 5. Benchmark nhiều cấu hình

```python
import torch.nn as nn
from torchvision.models import mobilenet_v3_small

def compare_regimes():
    model = mobilenet_v3_small(weights=None, num_classes=10)
    params = parameter_count(model)
    flops = flops_estimate(model, (1, 3, 224, 224))
    lat_fp32 = measure_latency(model, (1, 3, 224, 224), device="cpu")
    print(f"FP32 MobileNetV3-Small: {params:,} params  {flops/1e9:.2f} GFLOPs  "
          f"p50={lat_fp32['p50_ms']:.2f}ms  p95={lat_fp32['p95_ms']:.2f}ms")
```

Chạy cùng hàm cho `resnet50`, `efficientnet_v2_s` và `convnext_tiny` để lập bảng.

## Áp dụng

Web và serverless thường dùng ONNX Runtime CPU/CUDA. Jetson hoặc máy chủ NVIDIA có thể dùng TensorRT. Mobile có Core ML cho iOS và TFLite cho Android, với lượng tử hóa phù hợp đường xuất. Đo theo tầng bằng `torch-tb-profiler`, `nvprof`/`nsys` hoặc Instruments. `benchmark_app` và `trtexec` cho số đo CLI của OpenVINO và TensorRT.

## Đầu ra của bài

- `outputs/prompt-edge-deployment-planner.md` · Chọn backbone, lượng tử hóa và runtime theo thiết bị và SLA.
- `outputs/skill-latency-profiler.md` · Khung benchmark có warmup, đồng bộ, percentile và bộ nhớ.

## Bài tập

1. **Dễ.** Đo p50 CPU ở 224 × 224 cho `resnet18`, `mobilenet_v3_small`, `efficientnet_v2_s`, `convnext_tiny`. Lập bảng và xác định accuracy trên mỗi mili giây tốt nhất.
2. **Vừa.** PTQ tĩnh MobileNetV3-Small. Báo độ trễ FP32/INT8 và phần accuracy mất trên tập giữ lại CIFAR-10 hoặc tập tương tự.
3. **Khó.** Xuất ConvNeXt-Tiny sang ONNX, chạy provider `CPUExecutionProvider` và so với eager. Tìm lớp đầu tiên ONNX Runtime chạy nhanh hơn và giải thích.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Độ trễ | Thời gian đầu vào đến đầu ra, đo nhiều percentile |
| FLOP | Số phép dấu phẩy động cho một lượt |
| INT8 | Biểu diễn 8 bit để giảm bộ nhớ và tăng tốc khi có kernel |
| PTQ | Lượng tử hóa mô hình đã học |
| QAT | Mô phỏng lượng tử hóa lúc huấn luyện |
| ONNX | Định dạng trao đổi mô hình giữa runtime |
| TensorRT | Compiler và runtime tối ưu cho NVIDIA |
| Distillation | Cho mạng nhỏ học phân phối đầu ra của mạng lớn |

## Đọc thêm

[EfficientNet (Tan & Le, 2019)](https://arxiv.org/abs/1905.11946) · Mở rộng phối hợp chiều sâu, độ rộng và độ phân giải.  
[MobileNetV3 (Howard et al., 2019)](https://arxiv.org/abs/1905.02244) · MobileNetV3, h-swish và squeeze-excite.  
[Accelerating Inference Up to 6x Faster in PyTorch with Torch-TensorRT (NVIDIA)](https://developer.nvidia.com/blog/accelerating-inference-up-to-6x-faster-in-pytorch-with-torch-tensorrt/) · Đo thông lượng với Torch-TensorRT.  
[ONNX Runtime docs](https://onnxruntime.ai/docs/) · Lượng tử hóa, tối ưu đồ thị và chọn provider.

---

[← Bài trước](/topics/ai-engineering/sections/computer-vision/lessons/vision-transformers) · [Mục lục Phase 04](/topics/ai-engineering/sections/computer-vision) · [Bài sau →](/topics/ai-engineering/sections/computer-vision/lessons/vision-pipeline-capstone)
