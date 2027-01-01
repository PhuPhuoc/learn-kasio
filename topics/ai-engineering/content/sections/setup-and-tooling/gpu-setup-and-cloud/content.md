---
schema: 1
id: gpu-setup-and-cloud
legacyId: phase-00-setup-and-tooling/03-gpu-setup-and-cloud
title: Thiết lập GPU và dùng GPU đám mây
order: 3
numLabel: "03"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 00, bài 01
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/00-setup-and-tooling/03-gpu-setup-and-cloud/docs/en.md
---

CPU đủ để học và chạy ví dụ nhỏ. GPU giúp rút ngắn thời gian ở các tác vụ huấn luyện lớn.





## Mục tiêu học tập

- Kiểm tra GPU trên máy bằng `nvidia-smi` và API CUDA của PyTorch.
- Bật GPU T4 trong Google Colab, nếu loại GPU này được cấp cho phiên làm việc.
- Đo thời gian nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)* trên CPU và GPU rồi tính mức tăng tốc.
- Ước lượng cỡ mô hình có thể nạp vào VRAM theo quy tắc bộ nhớ của fp16.

## Vấn đề

Các bài Phase 1–3 phần lớn chạy ổn trên CPU. Khi bắt đầu huấn luyện CNN, transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* hoặc LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* ở Phase 4 trở đi, GPU giúp làm nhiều phép tính ma trận song song. Bài lấy ví dụ một lượt huấn luyện giảm từ nhiều giờ xuống vài phút. Tỉ lệ thực tế tùy phép toán và phần cứng.

Ba lựa chọn trong bài là GPU của máy bạn, GPU đám mây và phiên GPU miễn phí của Google Colab.

## Khái niệm

| Lựa chọn | Chi phí trong ví dụ của khóa | Chuẩn bị | Phù hợp |
|---|---|---|---|
| GPU NVIDIA trên máy | Không mất tiền thuê nếu đã có GPU | Driver và bộ thư viện CUDA tương thích | Dùng thường xuyên, cần truy cập dữ liệu cục bộ |
| Google Colab | Có phiên miễn phí tùy tài nguyên và tài khoản | Chọn phiên có GPU | Thử nhanh khi máy cá nhân không có GPU |
| GPU đám mây | Bài gốc minh họa khoảng 0,20–2 USD/giờ, tùy máy và nhà cung cấp | Kết nối SSH, cài môi trường | Huấn luyện nặng hoặc cần mô hình lớn |

## Thực hành

### Cách 1. GPU NVIDIA trên máy

Kiểm tra hệ thống đã nhìn thấy GPU NVIDIA chưa.

```bash
nvidia-smi
```

Cài bản PyTorch có CUDA. Bài gốc dùng bản cài mặc định trên Linux và bộ chọn lệnh tương ứng trên [trang PyTorch](https://pytorch.org/get-started/locally/) cho Windows.

```bash
pip install torch torchvision torchaudio
```

Sau đó kiểm tra PyTorch có thấy thiết bị GPU hay chưa.

```python
import torch

print(f"CUDA available: {torch.cuda.is_available()}")
print(f"CUDA version: {torch.version.cuda}")
if torch.cuda.is_available():
    print(f"GPU: {torch.cuda.get_device_name(0)}")
    print(f"Memory: {torch.cuda.get_device_properties(0).total_memory / 1e9:.1f} GB")
```

### Cách 2. Google Colab

1. Mở [Google Colab](https://colab.research.google.com/).
2. Chọn **Runtime → Change runtime type → T4 GPU** nếu có.
3. Chạy `!nvidia-smi` trong một ô notebook để kiểm tra.

Bạn có thể tải notebook của khóa lên Colab và chạy trong phiên vừa tạo.

### Cách 3. GPU đám mây

Với Lambda Labs, RunPod hoặc Vast.ai, sau khi đã có máy, khóa minh họa cách kết nối và thiết lập như sau.

```bash
ssh user@your-gpu-instance

pip install torch torchvision torchaudio
python -c "import torch; print(torch.cuda.get_device_name(0))"
```

### Dùng CPU khi chưa có GPU

Phần lớn bài chạy được bằng CPU. Bài nào cần GPU sẽ ghi yêu cầu và cung cấp liên kết Colab.

```python
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
print(f"Using: {device}")
```

## Thực hành đo tốc độ CPU và GPU

```python
import torch
import time

size = 5000

a_cpu = torch.randn(size, size)
b_cpu = torch.randn(size, size)

start = time.time()
c_cpu = a_cpu @ b_cpu
cpu_time = time.time() - start
print(f"CPU: {cpu_time:.3f}s")

if torch.cuda.is_available():
    a_gpu = a_cpu.to("cuda")
    b_gpu = b_cpu.to("cuda")

    torch.cuda.synchronize()
    start = time.time()
    c_gpu = a_gpu @ b_gpu
    torch.cuda.synchronize()
    gpu_time = time.time() - start
    print(f"GPU: {gpu_time:.3f}s")
    print(f"Speedup: {cpu_time / gpu_time:.0f}x")
```

## Bài tập

1. Chạy phép đo phía trên và so thời gian CPU với GPU.
2. Nếu chưa có GPU trên máy, chạy trên Google Colab để so sánh.
3. Xem dung lượng VRAM rồi ước lượng mô hình lớn nhất có thể nạp. Với trọng số fp16, lấy khoảng 2 byte cho mỗi tham số.

### Gợi ý

**Bài 1.** Chạy nguyên đoạn đo, ghi thời gian CPU, GPU và tỉ lệ tăng tốc. Chạy lại lần nữa. Lần đầu phía GPU có thể tốn thêm thời gian khởi tạo, nên xem cả lần hai khi so sánh.

**Bài 2.** Trong Colab, chọn phiên có GPU, chạy `!nvidia-smi` ở một ô rồi chạy phép đo ở ô khác. Kiểm tra lệnh đầu in tên GPU trước khi đọc số đo.

**Bài 3.** Xem `torch.cuda.get_device_properties(0).total_memory / 1e9` như trong `code/gpu_check.py` để biết dung lượng GB. Chia dung lượng tính bằng byte cho 2 để ước lượng số trọng số fp16 trên lý thuyết. Chừa bộ nhớ cho các giá trị trung gian và ngữ cảnh CUDA.

## Thuật ngữ

| Thuật ngữ | Cách gọi dễ hiểu | Ý nghĩa |
|---|---|---|
| CUDA | Tính toán trên GPU NVIDIA | Nền tảng của NVIDIA để thực thi phép tính song song trên GPU. |
| VRAM | Bộ nhớ GPU | Bộ nhớ riêng của GPU. Nó giới hạn lượng trọng số và dữ liệu có thể giữ trên GPU. |
| fp16 | Số thực 16 bit | Biểu diễn số dùng nửa bộ nhớ của fp32, với độ chính xác thấp hơn. |
| Tensor Core | Khối xử lý ma trận | Phần cứng chuyên dụng hỗ trợ tính toán ma trận nhanh trên GPU tương thích. |

---

[← Bài trước](/topics/ai-engineering/sections/setup-and-tooling/lessons/git-and-collaboration) · [Mục lục Phase 00](/topics/ai-engineering/sections/setup-and-tooling) · [Bài sau →](/topics/ai-engineering/sections/setup-and-tooling/lessons/apis-and-keys)
