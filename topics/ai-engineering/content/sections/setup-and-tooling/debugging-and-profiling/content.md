---
schema: 1
id: debugging-and-profiling
legacyId: phase-00-setup-and-tooling/12-debugging-and-profiling
title: Gỡ lỗi và đo hiệu năng
order: 12
numLabel: "12"
durationMin: 60
type: Thực hành
language: Python
prereq: Bài 01 và kiến thức PyTorch cơ bản
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md
---

Một chương trình AI có thể chạy hết mà vẫn học từ dữ liệu sai. Vì vậy, bạn cần kiểm tra cả kết quả bên trong, ngoài việc xem chương trình có báo lỗi hay không.





## Mục tiêu học tập

- Dùng `breakpoint()` có điều kiện và `debug_print` để xem kích thước, kiểu và giá trị NaN trong tensor khi huấn luyện.
- Đo vòng lặp huấn luyện bằng `cProfile`, `line_profiler` và `tracemalloc` để tìm điểm tốn tài nguyên.
- Nhận biết lệch kích thước, loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* NaN, rò rỉ dữ liệu và tensor đặt sai thiết bị.
- Dùng TensorBoard xem đường loss, phân bố trọng số và gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*.

## Vấn đề

Ứng dụng web hỏng có thể in dấu vết lỗi ngay. Một vòng huấn luyện cấu hình sai có thể chạy nhiều giờ và tốn chi phí GPU, rồi cho mô hình gần như chỉ dự đoán giá trị trung bình. Lỗi có thể là tensor ở sai thiết bị, một chỗ thiếu `.detach()` hoặc nhãn vô tình đi vào đầu vào.

Hãy đặt điểm kiểm tra đủ sớm để phát hiện lỗi kể cả khi chương trình vẫn chạy.

## Khái niệm

Gỡ lỗi AI thường diễn ra ở ba tầng.

![Ba tầng kiểm tra từ Python đến phép toán tensor và quá trình huấn luyện](assets/12-ba-tang-go-loi.png)

<details>
<summary>Xem sơ đồ dưới dạng Mermaid</summary>

```mermaid
flowchart TD
    A["Python · Breakpoint, log, thời gian và bộ nhớ"]
    B["Tensor · Kích thước, kiểu, thiết bị và NaN"]
    C["Huấn luyện · Loss, gradient và giá trị kích hoạt"]
    A -->|"Kiểm tra tiếp"| B
    B -->|"Kiểm tra tiếp"| C
```

</details>

Khóa bắt đầu từ Python thông thường và thao tác tensor. Sau khi xác nhận hai tầng này đúng, các đồ thị huấn luyện mới dễ phân tích.

## Thực hành

### Phần 1. In thông tin để gỡ lỗi

Một dòng in có chủ đích giúp bạn nhìn cùng lúc kích thước, kiểu dữ liệu và khoảng giá trị của tensor. Cách này nhanh khi đã khoanh được bước đáng nghi.

```python
def debug_print(name, tensor):
    print(f"{name}: shape={tensor.shape}, dtype={tensor.dtype}, "
          f"device={tensor.device}, "
          f"min={tensor.min().item():.4f}, max={tensor.max().item():.4f}, "
          f"mean={tensor.mean().item():.4f}, "
          f"has_nan={tensor.isnan().any().item()}")
```

Gọi hàm ngay sau thao tác bạn đang kiểm tra. Khi tìm được lỗi, bỏ các dòng in tạm để kết quả dễ đọc.

### Phần 2. Trình gỡ lỗi Python và breakpoint

Đặt `breakpoint()` ở vòng huấn luyện để tạm dừng và kiểm tra trực tiếp giá trị của tensor.

```python
def training_step(model, batch, criterion, optimizer):
    inputs, labels = batch
    outputs = model(inputs)
    loss = criterion(outputs, labels)

    if loss.item() > 100 or torch.isnan(loss):
        breakpoint()

    loss.backward()
    optimizer.step()
```

Trong trình gỡ lỗi, bạn có thể gõ những lệnh sau.

- `p outputs.shape` xem kích thước.
- `p loss.item()` xem giá trị loss.
- `p torch.isnan(outputs).sum()` đếm giá trị NaN.
- `p model.fc1.weight.grad` xem gradient của trọng số ví dụ.
- Gõ `c` để tiếp tục, `q` để thoát.

Khi dùng điều kiện, chương trình chỉ dừng ở bước có dấu hiệu bất thường. Với 10.000 bước, bạn có thể kiểm tra trường hợp hỏng mà vẫn để các bước bình thường chạy qua.

### Phần 3. Ghi log Python

Chuyển từ in tạm sang logging nếu cần giữ kết quả lâu dài.

```python
import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.FileHandler("training.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

logger.info("Starting training: lr=%.4f, batch_size=%d", lr, batch_size)
logger.warning("Loss spike detected: %.4f at step %d", loss.item(), step)
logger.error("NaN loss at step %d, stopping", step)
```

Logging thêm thời điểm, mức độ và đích ghi ra tệp. Khi phiên chạy qua đêm lỗi, bạn có thể mở log để truy lại bước đã xảy ra.

### Phần 4. Đo thời gian từng đoạn

Đo thời gian để biết phần nào đáng tối ưu trước.

```python
import time

class Timer:
    def __init__(self, name=""):
        self.name = name

    def __enter__(self):
        self.start = time.perf_counter()
        return self

    def __exit__(self, *args):
        elapsed = time.perf_counter() - self.start
        print(f"[{self.name}] {elapsed:.4f}s")

with Timer("data loading"):
    batch = next(dataloader_iter)

with Timer("forward pass"):
    outputs = model(batch)

with Timer("backward pass"):
    loss.backward()
```

Ví dụ, nếu nạp dữ liệu chiếm phần lớn thời gian, thử chỉnh `num_workers` của DataLoader rồi đo lại. GPU nhanh hơn chỉ giúp phần thực sự chạy trên GPU.

### Phần 5. cProfile và line_profiler

Dùng profiler khi bộ đếm thủ công chưa cho đủ chi tiết.

```bash
python -m cProfile -s cumtime train.py
```

Lệnh trên sắp theo thời gian tích lũy của mỗi hàm. Để xem thời gian theo từng dòng, dùng cách sau.

```bash
pip install line_profiler
```

```python
@profile
def train_step(model, data, target):
    output = model(data)
    loss = F.cross_entropy(output, target)
    loss.backward()
    return loss

# Run with: kernprof -l -v train.py
```

### Phần 6. Đo bộ nhớ

#### Bộ nhớ CPU với tracemalloc

```python
import tracemalloc

tracemalloc.start()

# your code here
model = build_model()
data = load_dataset()

snapshot = tracemalloc.take_snapshot()
top_stats = snapshot.statistics("lineno")
for stat in top_stats[:10]:
    print(stat)
```

#### Bộ nhớ CPU với memory_profiler

```bash
pip install memory_profiler
```

```python
from memory_profiler import profile

@profile
def load_data():
    raw = read_csv("data.csv")       # watch memory jump here
    processed = preprocess(raw)       # and here
    return processed
```

Chạy `python -m memory_profiler your_script.py` để xem số đo theo từng dòng đã gắn bộ đo.

#### Bộ nhớ GPU với PyTorch

```python
import torch

if torch.cuda.is_available():
    print(torch.cuda.memory_summary())

    print(f"Allocated: {torch.cuda.memory_allocated() / 1e9:.2f} GB")
    print(f"Cached: {torch.cuda.memory_reserved() / 1e9:.2f} GB")
```

Khi gặp lỗi OOM, tức hết bộ nhớ, hãy thử các bước sau.

1. Giảm batch *(chú thích: nhóm mẫu xử lý cùng lúc)* size để xử lý ít mẫu mỗi lượt.
2. Dùng `torch.cuda.empty_cache()` để trả phần cache không còn dùng. Tensor còn được tham chiếu vẫn chiếm bộ nhớ.
3. Bỏ tham chiếu tới tensor trung gian lớn bằng `del tensor` khi không cần nữa, rồi cân nhắc xóa cache.
4. Thử mixed precision để giảm bộ nhớ của các phép tính và tensor phù hợp.
5. Dùng gradient checkpointing nếu mô hình sâu. Cách này đánh đổi thêm tính toán khi truyền ngược để giữ ít kết quả trung gian.

### Phần 7. Các lỗi AI thường gặp

#### Kích thước tensor không khớp

Ví dụ, bạn có tensor `[batch, features]` gồm hai chiều, trong khi mô hình nhận `[batch, channels, height, width]` gồm bốn chiều.

```python
def check_shapes(model, sample_input):
    print(f"Input: {sample_input.shape}")
    hooks = []

    def make_hook(name):
        def hook(module, inp, out):
            in_shape = inp[0].shape if isinstance(inp, tuple) else inp.shape
            out_shape = out.shape if hasattr(out, "shape") else type(out)
            print(f"  {name}: {in_shape} -> {out_shape}")
        return hook

    for name, module in model.named_modules():
        hooks.append(module.register_forward_hook(make_hook(name)))

    with torch.no_grad():
        model(sample_input)

    for h in hooks:
        h.remove()
```

Chạy một batch mẫu để xem kích thước đầu vào và đầu ra qua các tầng.

#### Loss trở thành NaN

NaN là giá trị “không phải số” phát sinh khi phép tính không cho một số hợp lệ. Vài nguyên nhân thường gặp.

- Tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* quá cao.
- Chia cho 0 trong hàm loss tự viết.
- Lấy log của 0 hoặc số âm.
- Gradient tăng quá lớn trong RNN.

```python
def detect_nan(model, loss, step):
    if torch.isnan(loss):
        print(f"NaN loss at step {step}")
        for name, param in model.named_parameters():
            if param.grad is not None:
                if torch.isnan(param.grad).any():
                    print(f"  NaN gradient in {name}")
                if torch.isinf(param.grad).any():
                    print(f"  Inf gradient in {name}")
        return True
    return False
```

#### Rò rỉ dữ liệu

Độ chính xác 99% trên test là lý do để xem cách chia và chuẩn bị dữ liệu. Ví dụ, nếu dùng cả tập test để tính thống kê chuẩn hóa lúc huấn luyện, bạn đã dùng thông tin về phần đáng lẽ giữ riêng.

```python
def check_data_leakage(train_set, test_set, id_column="id"):
    train_ids = set(train_set[id_column].tolist())
    test_ids = set(test_set[id_column].tolist())
    overlap = train_ids & test_ids
    if overlap:
        print(f"DATA LEAKAGE: {len(overlap)} samples in both train and test")
        return True
    return False
```

Kiểm tra cả rò rỉ theo thời gian. Khi dự đoán dữ liệu tương lai, sắp theo thời điểm rồi chia để phần huấn luyện chỉ dùng thông tin đã biết vào lúc đó.

#### Tensor sai thiết bị

Đưa CPU và GPU tensor vào cùng phép toán có thể làm PyTorch báo lỗi. Trong trường hợp một bước riêng vẫn chạy trên CPU, bạn có thể chỉ thấy huấn luyện chậm. Xem thuộc tính `.device` tại nơi nghi ngờ.

```python
def check_devices(model, *tensors):
    model_device = next(model.parameters()).device
    print(f"Model device: {model_device}")
    for i, t in enumerate(tensors):
        if t.device != model_device:
            print(f"  WARNING: tensor {i} on {t.device}, model on {model_device}")
```

### Phần 8. Cơ bản về TensorBoard

TensorBoard hiển thị các số đo và phân bố bạn ghi lại qua từng bước huấn luyện.

```bash
pip install tensorboard
```

```python
from torch.utils.tensorboard import SummaryWriter

writer = SummaryWriter("runs/experiment_1")

for step in range(num_steps):
    loss = train_step(model, batch)

    writer.add_scalar("loss/train", loss.item(), step)
    writer.add_scalar("lr", optimizer.param_groups[0]["lr"], step)

    if step % 100 == 0:
        for name, param in model.named_parameters():
            writer.add_histogram(f"weights/{name}", param, step)
            if param.grad is not None:
                writer.add_histogram(f"grads/{name}", param.grad, step)

writer.close()
```

Mở TensorBoard.

```bash
tensorboard --logdir=runs
```

Các dấu hiệu cần đọc cùng với cấu hình và log.

- Loss không giảm có thể liên quan tốc độ học quá thấp hoặc cấu trúc mô hình.
- Loss dao động mạnh có thể liên quan tốc độ học quá cao.
- Loss thành NaN cho thấy cần kiểm tra độ ổn định số học như phần trên.
- Loss train giảm trong khi loss validation tăng là dấu hiệu quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)*.
- Nếu cập nhật trọng số rất nhỏ, kiểm tra thêm histogram gradient để tìm gradient tiêu biến.
- Nếu gradient tăng mạnh, xem chuẩn gradient và cân nhắc gradient clipping, tức giới hạn độ lớn gradient.

### Phần 9. Trình gỡ lỗi của VS Code

Cấu hình `launch.json` để gỡ lỗi tương tác trong VS Code.

```json
{
    "version": "0.2.0",
    "configurations": [
        {
            "name": "Debug Training",
            "type": "debugpy",
            "request": "launch",
            "program": "${file}",
            "console": "integratedTerminal",
            "justMyCode": false
        }
    ]
}
```

Bấm vào lề trái của dòng để đặt breakpoint. Dùng khung **Variables** xem thuộc tính tensor. **Debug Console** chạy biểu thức Python ở trạng thái đang tạm dừng.

Cách này hữu ích khi đi từng bước qua quy trình tiền xử lý để xem dữ liệu đổi hình dạng hoặc nội dung ở đâu.

## Áp dụng

Quy trình kiểm tra mô hình theo các bước của khóa.

1. **Trước huấn luyện.** Chạy `check_shapes` với một batch mẫu để kiểm tra kích thước đầu vào và đầu ra.
2. **Trong 10 bước đầu.** Dùng `debug_print` kiểm tra loss, đầu ra và gradient. Xem có NaN và các giá trị có ở khoảng hợp lý không.
3. **Trong huấn luyện.** Ghi loss, tốc độ học và chuẩn gradient. Dùng TensorBoard để xem các đường và phân bố.
4. **Khi có lỗi.** Đặt `breakpoint()` ở chỗ bất thường và trực tiếp xem tensor.
5. **Khi chạy chậm.** Đo riêng tải dữ liệu, truyền xuôi và truyền ngược. Đo bộ nhớ khi gần chạm giới hạn.

## Đầu ra của bài

Chạy script công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* gỡ lỗi.

```bash
python phases/00-setup-and-tooling/12-debugging-and-profiling/code/debug_tools.py
```

Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* trong `outputs/prompt-debug-ai-code.md` hỗ trợ chẩn đoán lỗi đặc thù AI.

## Bài tập

1. Chạy `debug_tools.py` và đọc kết quả từng phần. Sửa mô hình mẫu để tạo NaN trong lượt truyền xuôi rồi xem bộ phát hiện báo gì.
2. Đo vòng huấn luyện bằng `cProfile` và tìm hàm chậm nhất.
3. Dùng `tracemalloc` để tìm dòng cấp phát nhiều bộ nhớ nhất khi nạp dữ liệu.
4. Ghi số đo cho một đợt huấn luyện ngắn, mở TensorBoard và nhận ra dấu hiệu quá khớp nếu có.
5. Đặt `breakpoint()` trong vòng lặp để xem kích thước, thiết bị và gradient.

### Gợi ý

**Bài 1.** Chạy `python3 phases/00-setup-and-tooling/12-debugging-and-profiling/code/debug_tools.py`. Trong `demo_nan_detection`, tạo một phép tính tensor như `0.0 / 0.0` trên hai tensor 0 để sinh NaN. Chạy lại và tìm cảnh báo NaN cùng số bước từ `detect_nan`.

**Bài 2.** Chạy `python -m cProfile -s cumtime your_script.py` hoặc dùng `cProfile.Profile()`. Đọc các hàng trên cùng của cột `cumtime` để tìm hàm thuộc mã của bạn có thời gian tích lũy lớn nhất.

**Bài 3.** Gọi `tracemalloc.start()` trước khi tải dữ liệu và `tracemalloc.take_snapshot()` sau khi tải, như `demo_memory_tracking`. In `snapshot.statistics("lineno")[:5]` để xem tên tệp và dòng có cấp phát nhiều nhất tại thời điểm chụp.

**Bài 4.** Sau mỗi epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)*, ghi loss train và validation vào `SummaryWriter`, rồi chạy `tensorboard --logdir=runs`. Nếu loss train tiếp tục giảm còn validation tăng lên, đó là dấu hiệu quá khớp.

**Bài 5.** Đặt `breakpoint()` sau `loss.backward()`. Ở lời nhắc `(Pdb)`, xem `x.shape`, `x.device` và `next(model.parameters()).grad`, rồi gõ `c`.

---

[← Bài trước](/topics/ai-engineering/sections/setup-and-tooling/lessons/linux-for-ai) · [Mục lục Phase 00](/topics/ai-engineering/sections/setup-and-tooling) · [Bài sau →](/topics/ai-engineering/sections/setup-and-tooling/lessons/python-for-ai-engineering)
