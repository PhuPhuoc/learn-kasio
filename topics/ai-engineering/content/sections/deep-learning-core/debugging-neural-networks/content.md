---
schema: 1
id: debugging-neural-networks
legacyId: phase-03-deep-learning-core/13-debugging-neural-networks
title: Gỡ lỗi quá trình huấn luyện mạng nơ-ron
order: 13
numLabel: "13"
durationMin: 90
type: Thực hành
language: Python, PyTorch
prereq: Phase 03, bài 01–10, đặc biệt lan truyền ngược , loss và bộ tối ưu.
summary: Mạng chạy hết và trả về một con số, nhưng con số đó sai mà không có
  thông báo lỗi. Đây là kiểu lỗi âm thầm hay gặp khi huấn luyện mạng nơ-ron.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md
---

## Mục tiêu học tập
- Chẩn đoán NaN, loss đứng yên, quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)* và dao động bằng quy trình có hệ thống.
- Dùng phép thử cố khớp một batch *(chú thích: nhóm mẫu xử lý cùng lúc)* để kiểm tra kiến trúc và vòng huấn luyện.
- Xem độ lớn gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*, phân phối kích hoạt và chuẩn trọng số để tìm gradient tiêu biến hoặc bùng nổ.
- Dựng checklist kiểm tra pipeline dữ liệu, kiến trúc, loss, bộ tối ưu và tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)*.

## Vấn đề

Trong phần mềm truyền thống, lỗi con trỏ hoặc sai kiểu thường phát sinh ngoại lệ hay lỗi biên dịch. Một số sai lệch chỉ số cho đầu ra sai dễ nhận ra.

Với mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)*, việc chạy xong chưa cho biết mô hình học đúng.
Mạng có thể in loss giảm và tạo dự đoán có vẻ hợp lý dù học đường tắt, ghi nhớ nhiễu hoặc tối ưu sai mục tiêu. Bài gốc nhấn mạnh lỗi âm thầm có thể chiếm phần lớn thời gian gỡ lỗi ML.
Một dòng thiếu `zero_grad()`, một trục bị chuyển vị hay tốc độ học lệch mười lần có thể làm kết quả đổi hẳn. Bài “Recipe for Training Neural Networks” nêu lỗi không làm chương trình dừng là một vấn đề phổ biến.

Bài này tổ chức các phép thử để khoanh vùng chúng.

## Khái niệm

### Cách tiếp cận gỡ lỗi

Việc in ngẫu nhiên vài giá trị rồi thử lại tốn thời gian vì mỗi lượt học có thể mất từ vài phút đến vài giờ. Một đường loss xấu cũng có nhiều nguyên nhân. Hãy bắt đầu bằng cấu hình đơn giản, thêm từng thành phần một và kiểm tra riêng từng phần. Với mỗi giả thuyết, chọn phép đo có thể kiểm chứng nó.

**Bắt đầu bằng thiết lập đơn giản, thêm mỗi lần một thành phần và kiểm tra riêng phần mới.**

```mermaid
flowchart TD
    A["Loss không giảm"] --> B{"Kiểm tra tốc độ học"}
    B -->|"Quá cao"| C["Loss dao động hoặc bùng nổ"]
    B -->|"Quá thấp"| D["Loss hầu như đứng yên"]
    B -->|"Hợp lý"| E{"Kiểm tra gradient"}
    E -->|"Toàn số 0"| F["ReLU chết hoặc gradient tiêu biến"]
    E -->|"NaN hoặc Inf"| G["Kiểm tra gradient bùng nổ"]
    E -->|"Bình thường"| H{"Kiểm tra đường ống dữ liệu"}
    H -->|"Nhãn lệch sau khi xáo"| I["Độ chính xác như đoán ngẫu nhiên"]
    H -->|"Lỗi tiền xử lý"| J["Mô hình học nhiễu"]
    H -->|"Dữ liệu ổn"| K{"Kiểm tra kiến trúc"}
    K -->|"Quá nhỏ"| L["Thiếu khớp"]
    K -->|"Quá sâu"| M["Khó tối ưu"]
```

### Triệu chứng 1. Loss không giảm

Vòng lặp vẫn chạy qua các epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* nhưng loss đứng yên hoặc dao động mạnh.

**Sai tốc độ học.** Quá cao dễ gây dao động hoặc NaN. Quá thấp khiến loss giảm chậm tới mức tưởng như phẳng. Mốc thử là $10^{-3}$ cho Adam, $ 10^{-1}$ hoặc $ 10^{-2}$ cho SGD. Trước khi kết luận, thử các mức cách nhau khoảng mười lần như $ 10^{-2},10^{-3},10^{-4}$.
**ReLU bị chết.** Nếu tiền kích hoạt luôn âm trên dữ liệu, đơn vị cho đầu ra và đạo hàm bằng 0. Đo tỷ lệ đầu ra bằng 0 và theo dõi đơn vị nào luôn bằng 0 qua nhiều mẫu. Một kích hoạt bằng 0 tại một mẫu chưa đủ để kết luận. Nếu nhiều đơn vị chết, thử giảm tốc độ học hoặc Leaky ReLU.
**Gradient tiêu biến.** Mạng sigmoid hoặc tanh sâu có thể nhận gradient gần 0 ở tầng đầu. Thử ReLU hoặc GELU, đường nối residual, hay chuẩn hóa phù hợp.
**Gradient bùng nổ.** Gradient có thể tăng qua nhiều tầng, thường gặp ở RNN và một số mạng sâu. Loss có thể thành NaN. Thử hạ tốc độ học, thêm chuẩn hóa hoặc dùng `torch.nn.utils.clip_grad_norm_`.

### Triệu chứng 2. Loss giảm nhưng dự đoán kém

Ví dụ accuracy huấn luyện đạt 99% còn kiểm thử 55%, hoặc mô hình tạo đầu ra vô lý trên dữ liệu thực.

**Quá khớp.** Khoảng cách giữa huấn luyện và xác thực tăng. Hãy kiểm tra thêm dữ liệu, dropout, weight decay, dừng sớm hoặc tăng cường dữ liệu.
**Rò rỉ dữ liệu.** Điểm có thể cao bất thường nếu tiền xử lý dùng thống kê toàn bộ dữ liệu, mẫu trùng giữa các tập hoặc xáo sai dữ liệu thời gian. Chia theo đơn vị hoặc thời gian phù hợp, học tiền xử lý từ tập huấn luyện và rà mẫu trùng.
**Nhãn sai.** Northcutt và cộng sự ước tính trung bình ít nhất 3.3% nhãn sai trên mười bộ kiểm thử khảo sát. Dùng công cụ như confident learning để ưu tiên rà nhãn hoặc thử cắt bớt loss của mẫu rất cao, rồi kiểm tra lại để tránh bỏ mẫu khó nhưng đúng. [Bài báo của Northcutt và cộng sự](https://arxiv.org/abs/2103.14749)

### Triệu chứng 3. Loss thành NaN hoặc Inf

Khi loss thành `nan` hoặc `inf`, tìm phép đầu tiên tạo giá trị không hữu hạn trước khi tiếp tục.

**Tốc độ học quá cao.** Bước nhảy làm trọng số tăng mất kiểm soát. Thử hạ một bậc, ví dụ chia tốc độ học cho mười.

**Log của 0 hoặc số âm.** Mã tự viết cross-entropy dùng `log(p)` cần xác suất hợp lệ. Nếu tính từ xác suất, có thể chặn trong `[eps, 1-eps]` với `eps=1e-7`. Nếu có logits, dùng loss kết hợp ổn định số.
**Chia cho 0.** Nếu mọi giá trị giống nhau thì phương sai bằng 0. Trong BatchNorm tự viết, thêm epsilon vào phương sai trước khi lấy căn như công thức ổn định.

**Tràn số.** Kích hoạt quá lớn đưa vào `exp()` có thể thành Inf. Khi tính softmax, trừ logit lớn nhất trước khi lấy mũ hoặc dùng log-sum-exp.

### Kỹ thuật 1. Kiểm tra gradient

Đối chiếu gradient giải tích của backward với xấp xỉ sai phân hữu hạn. Chênh lệch lớn gợi ý lỗi hoặc điểm không khả vi và cần kiểm tra lại.

Đạo hàm số theo tham số `w` được xấp xỉ như sau.

$$
\text{grad\_numerical} = \frac{\text{loss}(w + \text{eps}) - \text{loss}(w - \text{eps})}{2 \cdot \text{eps}}
$$

Dùng sai khác tương đối để so hai kết quả.

$$
\text{rel\_diff} = \frac{\lvert \text{grad\_analytical} - \text{grad\_numerical} \rvert}{\max(\lvert \text{grad\_analytical} \rvert, \lvert \text{grad\_numerical} \rvert, 10^{-8})}
$$

Các ngưỡng minh họa: `rel_diff < 1e-5` là khớp tốt, còn `rel_diff > 1e-3` thì cần kiểm tra. Dtype, kích thước bước, phép lấy mẫu và vị trí gần góc ReLU có thể ảnh hưởng.

```mermaid
flowchart TD
    A["Tham số w"] --> B["w + ε"]
    A --> C["w − ε"]
    B --> D["Truyền xuôi"]
    C --> E["Truyền xuôi"]
    D --> F["L₊"]
    E --> G["L₋"]
    F --> H["(L₊ − L₋) / (2ε)"]
    G --> H
    H --> I["So với gradient từ backprop"]
```

### Kỹ thuật 2. Thống kê kích hoạt

Theo dõi trung bình và độ lệch chuẩn sau mỗi tầng. Với kích hoạt đã chuẩn hóa, giá trị quanh 0 và độ lệch chuẩn quanh 1 có thể là mốc. Các tầng chưa chuẩn hóa cần được so theo kiến trúc và xu hướng qua thời gian.

| Dấu hiệu | Trung bình | Độ lệch chuẩn | Diễn giải |
|-----------------|------|-----|-----------|
| Có vẻ ổn sau chuẩn hóa | Gần 0 | Gần 1 | Thang kích hoạt phù hợp với mốc dự kiến |
| Bão hòa | Gần biên kích hoạt hoặc tiền kích hoạt rất lớn | Gần 0 ở đầu ra | Nhiều mẫu kẹt ở vùng phẳng |
| Đầu ra toàn 0 | 0 | 0 | Kiểm tra đơn vị tắt, mặt nạ hoặc dữ liệu vào |
| Bùng nổ | Độ lớn rất cao | Rất cao | Tín hiệu phình qua các tầng hoặc các bước |

### Kỹ thuật 3. Vẽ độ lớn gradient qua tầng

Vẽ độ lớn gradient trung bình ở từng tầng. Không cần chúng giống hệt nhau, nhưng tầng đầu nhỏ hơn tầng cuối hàng nghìn lần và ít đổi trọng số là dấu hiệu tiêu biến đáng kiểm tra.

```mermaid
flowchart TD
    subgraph "Gradient truyền ổn định"
        L1["Tầng 1, chuẩn 0.05"] --- L2["Tầng 2, chuẩn 0.04"] --- L3["Tầng 3, chuẩn 0.06"] --- L4["Tầng 4, chuẩn 0.05"]
    end
```

```mermaid
flowchart TD
    subgraph "Gradient tiêu biến dần"
        V1["Tầng 1, chuẩn 0.0001"] --- V2["Tầng 2, chuẩn 0.003"] --- V3["Tầng 3, chuẩn 0.02"] --- V4["Tầng 4, chuẩn 0.08"]
    end
```

### Kỹ thuật 4. Thử cố khớp một batch

Đây là phép thử nhanh để xác nhận mô hình có thể học trước khi chạy toàn tập.

Chọn batch nhỏ 8–32 mẫu, lặp huấn luyện trên chính batch đó ít nhất 100 bước. Với kiến trúc đủ sức, nhãn nhất quán và chính quy hóa tạm giảm, loss có thể gần 0 và accuracy đạt 100%. Nếu không, khoanh nguyên nhân trước khi chạy lớn.
Phép thử có thể phát hiện
- Hàm mất mát sai.
- Lượt ngược sai.
- Kiến trúc không đủ sức biểu diễn tập nhỏ.
- Bộ tối ưu không cập nhật tham số của mô hình.
- Các mẫu và nhãn bị ghép lệch.

Phép thử nhỏ có thể chạy nhanh và tiết kiệm nhiều lượt huấn luyện đầy đủ.

### Kỹ thuật 5. Dò tốc độ học

Leslie Smith đề xuất tăng LR từ rất nhỏ tới rất lớn qua một lượt ngắn, ví dụ $10^{-7}$ tới 10, rồi vẽ loss theo LR. Chọn mức trong vùng giảm ổn định và đủ xa đoạn loss tăng; bài đưa mốc thử thấp hơn khoảng mười lần so với vùng giảm dốc nhất.

```mermaid
flowchart TD
    subgraph "Dò tốc độ học"
        direction LR
        A["1e-7, loss = 2.3"] --> B["1e-5, loss = 2.3"]
        B --> C["1e-3, loss = 1.8"]
        C --> D["1e-2, loss = 0.9, vùng giảm dốc"]
        D --> E["1e-1, loss = 0.5"]
        E --> F["1.0, loss = NaN, quá cao"]
    end
```

Trong ví dụ, mức thử khoảng $10^{-3}$, thấp hơn khoảng một bậc so với vùng giảm nhanh nhất.

### Lỗi thường gặp trong PyTorch

Bảng dưới đây ghép lỗi, triệu chứng và phép sửa.

| Lỗi | Triệu chứng | Cách xử lý |
|-----|---------|-----|
| Quên `optimizer.zero_grad()` | Gradient cộng qua batch và bước học có thể dao động | Xóa gradient trước `loss.backward()` nếu không chủ ý tích lũy |
| Quên `model.eval()` | Dropout và BatchNorm chạy kiểu huấn luyện | Dùng `model.eval()`, rồi thêm `torch.no_grad()` khi không cần đạo hàm |
| Sai shape | Broadcasting có thể chạy nhưng cho kết quả sai | In hoặc kiểm tra kích thước sau phép toán |
| Lệch CPU/GPU | Lỗi thiết bị khác nhau | Chuyển cả mô hình, dữ liệu và tensor phụ đúng thiết bị |
| Giữ tensor cùng đồ thị | Bộ nhớ tăng dần | Khi chỉ lưu để log, dùng `detach()` hoặc chuyển sang giá trị vô hướng |
| Sửa tại chỗ giá trị autograd cần | RuntimeError khi backward | Thử thay `x += 1` bằng `x = x + 1` |
| Đầu vào chênh thang | Loss có thể kẹt ở gần mốc đoán ngẫu nhiên | Kiểm tra thang và học chuẩn hóa từ tập huấn luyện |
| Sai dtype của nhãn | Nhãn dạng chỉ số của CrossEntropyLoss cần Long | Dùng `labels.long()` cho chỉ số lớp. Nhãn dạng phân phối hợp lệ dùng số thực |

### Bảng chẩn đoán tổng hợp

| Triệu chứng | Khả năng | Việc thử trước |
|---------|-------------|-------------------|
| Loss quanh $-\log(1/\text{num\_classes})$ | Mô hình gần phân phối đều | Xem pipeline và đối chiếu nhãn với đầu vào |
| NaN sau vài bước | Cập nhật quá lớn | Giảm tốc độ học khoảng mười lần rồi đo chuẩn gradient |
| NaN ngay | Log không hợp lệ hoặc chia 0 | Kiểm tra miền đầu vào, epsilon và phép toán đầu tiên lỗi |
| Loss dao động mạnh | LR cao hoặc batch nhỏ | Thử hạ LR hoặc tăng cỡ batch nếu bộ nhớ cho phép |
| Loss giảm rồi chững | Có thể cần bước nhỏ hơn | Thử lịch cosine hoặc giảm theo bậc |
| Accuracy học cao, kiểm thử thấp | Quá khớp hoặc thay đổi phân phối | Thử chính quy hóa, thêm mẫu và kiểm tra cách chia |
| Điểm học và đánh giá ngang đoán ngẫu nhiên | Mạng chưa học | Chạy phép thử cố khớp một batch |
| Cả hai điểm thấp và gần nhau | Có thể thiếu khớp | Thử kiến trúc phù hợp hơn hoặc thêm đặc trưng |
| Gradient toàn 0 | ReLU chết, đồ thị bị ngắt hoặc tham số không theo dõi | Xem kích hoạt, `requires_grad` và cách nối đồ thị |
| Thiếu bộ nhớ khi học | Batch lớn hoặc vô tình giữ đồ thị | Hạ batch, bỏ đồ thị khỏi dữ liệu log và dùng `no_grad()` khi đánh giá |

![Thiếu khớp: cả hai loss còn cao. Khớp tốt: chúng cùng giảm. Quá khớp: loss học giảm nhưng loss xác thực tăng lại.](assets/learning-curves.png)

*Thiếu khớp: cả hai loss còn cao. Khớp tốt: chúng cùng giảm. Quá khớp: loss học giảm nhưng loss xác thực tăng lại.*

## Thực hành

Bài xây bộ chẩn đoán đo kích hoạt, gradient và loss. Bạn cố ý làm mạng lỗi rồi dùng tín hiệu để tìm.

### Bước 1. Lớp NetworkDebugger

Gắn hook vào mô hình PyTorch để ghi thống kê kích hoạt và gradient theo tầng.

```python
import torch
import torch.nn as nn
import math


class NetworkDebugger:
    def __init__(self, model):
        self.model = model
        self.activation_stats = {}
        self.gradient_stats = {}
        self.loss_history = []
        self.lr_losses = []
        self.hooks = []
        self._register_hooks()

    def _register_hooks(self):
        for name, module in self.model.named_modules():
            if isinstance(module, (nn.Linear, nn.Conv2d, nn.ReLU, nn.LeakyReLU)):
                hook = module.register_forward_hook(self._make_activation_hook(name))
                self.hooks.append(hook)
                hook = module.register_full_backward_hook(self._make_gradient_hook(name))
                self.hooks.append(hook)

    def _make_activation_hook(self, name):
        def hook(module, input, output):
            with torch.no_grad():
                out = output.detach().float()
                self.activation_stats[name] = {
                    "mean": out.mean().item(),
                    "std": out.std().item(),
                    "fraction_zero": (out == 0).float().mean().item(),
                    "min": out.min().item(),
                    "max": out.max().item(),
                }
        return hook

    def _make_gradient_hook(self, name):
        def hook(module, grad_input, grad_output):
            if grad_output[0] is not None:
                with torch.no_grad():
                    grad = grad_output[0].detach().float()
                    self.gradient_stats[name] = {
                        "mean": grad.mean().item(),
                        "std": grad.std().item(),
                        "abs_mean": grad.abs().mean().item(),
                        "max": grad.abs().max().item(),
                    }
        return hook

    def record_loss(self, loss_value):
        self.loss_history.append(loss_value)

    def check_loss_health(self):
        if len(self.loss_history) < 2:
            return "NOT_ENOUGH_DATA"
        recent = self.loss_history[-10:]
        if any(math.isnan(v) or math.isinf(v) for v in recent):
            return "NAN_OR_INF"
        if len(self.loss_history) >= 20:
            first_half = sum(self.loss_history[:10]) / 10
            second_half = sum(self.loss_history[-10:]) / 10
            if second_half >= first_half * 0.99:
                return "NOT_DECREASING"
        if len(recent) >= 5:
            diffs = [recent[i+1] - recent[i] for i in range(len(recent)-1)]
            if max(diffs) - min(diffs) > 2 * abs(sum(diffs) / len(diffs)):
                return "OSCILLATING"
        return "HEALTHY"

    def check_activations(self):
        issues = []
        for name, stats in self.activation_stats.items():
            if stats["fraction_zero"] > 0.5:
                issues.append(f"DEAD_NEURONS: {name} has {stats['fraction_zero']:.0%} zero activations")
            if abs(stats["mean"]) > 10:
                issues.append(f"EXPLODING_ACTIVATIONS: {name} mean={stats['mean']:.2f}")
            if stats["std"] < 1e-6:
                issues.append(f"COLLAPSED_ACTIVATIONS: {name} std={stats['std']:.2e}")
        return issues if issues else ["HEALTHY"]

    def check_gradients(self):
        issues = []
        grad_magnitudes = []
        for name, stats in self.gradient_stats.items():
            grad_magnitudes.append((name, stats["abs_mean"]))
            if stats["abs_mean"] < 1e-7:
                issues.append(f"VANISHING_GRADIENT: {name} abs_mean={stats['abs_mean']:.2e}")
            if stats["abs_mean"] > 100:
                issues.append(f"EXPLODING_GRADIENT: {name} abs_mean={stats['abs_mean']:.2e}")
        if len(grad_magnitudes) >= 2:
            first_mag = grad_magnitudes[0][1]
            last_mag = grad_magnitudes[-1][1]
            if last_mag > 0 and first_mag / last_mag > 100:
                issues.append(f"GRADIENT_RATIO: first/last = {first_mag/last_mag:.0f}x (vanishing)")
        return issues if issues else ["HEALTHY"]

    def print_report(self):
        print("\n=== NETWORK DEBUGGER REPORT ===")
        print(f"\nLoss health: {self.check_loss_health()}")
        if self.loss_history:
            print(f"  Last 5 losses: {[f'{v:.4f}' for v in self.loss_history[-5:]]}")
        print("\nActivation diagnostics:")
        for item in self.check_activations():
            print(f"  {item}")
        print("\nGradient diagnostics:")
        for item in self.check_gradients():
            print(f"  {item}")
        print("\nPer-layer activation stats:")
        for name, stats in self.activation_stats.items():
            print(f"  {name}: mean={stats['mean']:.4f} std={stats['std']:.4f} zero={stats['fraction_zero']:.1%}")
        print("\nPer-layer gradient stats:")
        for name, stats in self.gradient_stats.items():
            print(f"  {name}: abs_mean={stats['abs_mean']:.2e} max={stats['max']:.2e}")

    def remove_hooks(self):
        for hook in self.hooks:
            hook.remove()
        self.hooks.clear()
```

### Bước 2. Phép thử cố khớp một batch

```python
def overfit_one_batch(model, x_batch, y_batch, criterion, lr=0.01, steps=200):
    optimizer = torch.optim.Adam(model.parameters(), lr=lr)
    model.train()
    print("\n=== OVERFIT ONE BATCH TEST ===")
    print(f"Batch size: {x_batch.shape[0]}, Steps: {steps}")

    for step in range(steps):
        optimizer.zero_grad()
        output = model(x_batch)
        loss = criterion(output, y_batch)
        loss.backward()
        optimizer.step()

        if step % 50 == 0 or step == steps - 1:
            with torch.no_grad():
                preds = (output > 0).float() if output.shape[-1] == 1 else output.argmax(dim=1)
                targets = y_batch if y_batch.dim() == 1 else y_batch.squeeze()
                acc = (preds.squeeze() == targets).float().mean().item()
            print(f"  Step {step:3d} | Loss: {loss.item():.6f} | Accuracy: {acc:.1%}")

    final_loss = loss.item()
    if final_loss > 0.1:
        print(f"\n  FAIL: Loss did not converge ({final_loss:.4f}). Model or training loop is broken.")
        return False
    print(f"\n  PASS: Loss converged to {final_loss:.6f}")
    return True
```

### Bước 3. Tìm khoảng tốc độ học

```python
def find_learning_rate(model, x_data, y_data, criterion, start_lr=1e-7, end_lr=10, steps=100):
    import copy
    original_state = copy.deepcopy(model.state_dict())
    optimizer = torch.optim.SGD(model.parameters(), lr=start_lr)
    lr_mult = (end_lr / start_lr) ** (1 / steps)

    model.train()
    results = []
    best_loss = float("inf")
    current_lr = start_lr

    print("\n=== LEARNING RATE FINDER ===")

    for step in range(steps):
        optimizer.zero_grad()
        output = model(x_data)
        loss = criterion(output, y_data)

        if math.isnan(loss.item()) or loss.item() > best_loss * 10:
            break

        best_loss = min(best_loss, loss.item())
        results.append((current_lr, loss.item()))

        loss.backward()
        optimizer.step()

        current_lr *= lr_mult
        for param_group in optimizer.param_groups:
            param_group["lr"] = current_lr

    model.load_state_dict(original_state)

    if len(results) < 10:
        print("  Could not complete LR sweep -- loss diverged too quickly")
        return results

    min_loss_idx = min(range(len(results)), key=lambda i: results[i][1])
    suggested_lr = results[max(0, min_loss_idx - 10)][0]

    print(f"  Swept {len(results)} steps from {start_lr:.0e} to {results[-1][0]:.0e}")
    print(f"  Minimum loss {results[min_loss_idx][1]:.4f} at lr={results[min_loss_idx][0]:.2e}")
    print(f"  Suggested learning rate: {suggested_lr:.2e}")

    return results
```

### Bước 4. Kiểm tra gradient

```python
def _flat_to_multi_index(flat_idx, shape):
    multi_idx = []
    remaining = flat_idx
    for dim in reversed(shape):
        multi_idx.insert(0, remaining % dim)
        remaining //= dim
    return tuple(multi_idx)


def gradient_check(model, x, y, criterion, eps=1e-4):
    model.train()
    x_double = x.double()
    y_double = y.double()
    model_double = model.double()

    print("\n=== GRADIENT CHECK ===")
    overall_max_diff = 0
    checked = 0

    for name, param in model_double.named_parameters():
        if not param.requires_grad:
            continue

        layer_max_diff = 0

        model_double.zero_grad()
        output = model_double(x_double)
        loss = criterion(output, y_double)
        loss.backward()
        analytical_grad = param.grad.clone()

        num_checks = min(5, param.numel())
        for i in range(num_checks):
            idx = _flat_to_multi_index(i, param.shape)
            original = param.data[idx].item()

            param.data[idx] = original + eps
            with torch.no_grad():
                loss_plus = criterion(model_double(x_double), y_double).item()

            param.data[idx] = original - eps
            with torch.no_grad():
                loss_minus = criterion(model_double(x_double), y_double).item()

            param.data[idx] = original

            numerical = (loss_plus - loss_minus) / (2 * eps)
            analytical = analytical_grad[idx].item()

            denom = max(abs(numerical), abs(analytical), 1e-8)
            rel_diff = abs(numerical - analytical) / denom

            layer_max_diff = max(layer_max_diff, rel_diff)
            checked += 1

        overall_max_diff = max(overall_max_diff, layer_max_diff)
        status = "OK" if layer_max_diff < 1e-5 else "MISMATCH"
        print(f"  {name}: max_rel_diff={layer_max_diff:.2e} [{status}]")

    model.float()

    print(f"\n  Checked {checked} parameters")
    if overall_max_diff < 1e-5:
        print("  PASS: Gradients match (rel_diff < 1e-5)")
    elif overall_max_diff < 1e-3:
        print("  WARN: Small differences (1e-5 < rel_diff < 1e-3)")
    else:
        print("  FAIL: Gradient mismatch detected (rel_diff > 1e-3)")
    return overall_max_diff
```

### Bước 5. Chủ động đưa lỗi vào mạng

Dùng cùng bộ công cụ để chẩn đoán từng mạng lỗi.

```python
def demo_broken_networks():
    torch.manual_seed(42)
    x = torch.randn(64, 10)
    y = (x[:, 0] > 0).long()

    print("\n" + "=" * 60)
    print("BUG 1: Learning rate too high (lr=10)")
    print("=" * 60)
    model1 = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 2))
    debugger1 = NetworkDebugger(model1)
    optimizer1 = torch.optim.SGD(model1.parameters(), lr=10.0)
    criterion = nn.CrossEntropyLoss()
    for step in range(20):
        optimizer1.zero_grad()
        out = model1(x)
        loss = criterion(out, y)
        debugger1.record_loss(loss.item())
        loss.backward()
        optimizer1.step()
    debugger1.print_report()
    debugger1.remove_hooks()

    print("\n" + "=" * 60)
    print("BUG 2: Dead ReLUs from bad initialization")
    print("=" * 60)
    model2 = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 32), nn.ReLU(), nn.Linear(32, 2))
    with torch.no_grad():
        for m in model2.modules():
            if isinstance(m, nn.Linear):
                m.weight.fill_(-1.0)
                m.bias.fill_(-5.0)
    debugger2 = NetworkDebugger(model2)
    optimizer2 = torch.optim.Adam(model2.parameters(), lr=1e-3)
    for step in range(50):
        optimizer2.zero_grad()
        out = model2(x)
        loss = criterion(out, y)
        debugger2.record_loss(loss.item())
        loss.backward()
        optimizer2.step()
    debugger2.print_report()
    debugger2.remove_hooks()

    print("\n" + "=" * 60)
    print("BUG 3: Missing zero_grad (gradients accumulate)")
    print("=" * 60)
    model3 = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 2))
    debugger3 = NetworkDebugger(model3)
    optimizer3 = torch.optim.SGD(model3.parameters(), lr=0.01)
    for step in range(50):
        out = model3(x)
        loss = criterion(out, y)
        debugger3.record_loss(loss.item())
        loss.backward()
        optimizer3.step()
    debugger3.print_report()
    debugger3.remove_hooks()

    print("\n" + "=" * 60)
    print("HEALTHY NETWORK: Correct setup for comparison")
    print("=" * 60)
    model_good = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 2))
    debugger_good = NetworkDebugger(model_good)
    optimizer_good = torch.optim.Adam(model_good.parameters(), lr=1e-3)
    for step in range(50):
        optimizer_good.zero_grad()
        out = model_good(x)
        loss = criterion(out, y)
        debugger_good.record_loss(loss.item())
        loss.backward()
        optimizer_good.step()
    debugger_good.print_report()
    debugger_good.remove_hooks()

    print("\n" + "=" * 60)
    print("OVERFIT-ONE-BATCH TEST (healthy model)")
    print("=" * 60)
    model_test = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 2))
    overfit_one_batch(model_test, x[:8], y[:8], criterion)

    print("\n" + "=" * 60)
    print("LEARNING RATE FINDER")
    print("=" * 60)
    model_lr = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 2))
    find_learning_rate(model_lr, x, y, criterion)

    print("\n" + "=" * 60)
    print("GRADIENT CHECK")
    print("=" * 60)
    model_grad = nn.Sequential(nn.Linear(10, 8), nn.ReLU(), nn.Linear(8, 2))
    gradient_check(model_grad, x[:4], y[:4], criterion)
```

## Áp dụng

### Công cụ chẩn đoán có sẵn trong PyTorch

```python
import torch
import torch.nn as nn

model = nn.Sequential(
    nn.Linear(768, 256),
    nn.ReLU(),
    nn.Linear(256, 10),
)

with torch.autograd.detect_anomaly():
    output = model(input_tensor)
    loss = criterion(output, target)
    loss.backward()

for name, param in model.named_parameters():
    if param.grad is not None:
        print(f"{name}: grad_mean={param.grad.abs().mean():.2e}")
```

### Tích hợp Weights & Biases

```python
import wandb

wandb.init(project="debug-training")

for epoch in range(100):
    loss = train_one_epoch()
    wandb.log({
        "loss": loss,
        "lr": optimizer.param_groups[0]["lr"],
        "grad_norm": torch.nn.utils.clip_grad_norm_(model.parameters(), float("inf")),
    })

    for name, param in model.named_parameters():
        if param.grad is not None:
            wandb.log({f"grad/{name}": wandb.Histogram(param.grad.cpu().numpy())})
```

### TensorBoard

```python
from torch.utils.tensorboard import SummaryWriter

writer = SummaryWriter("runs/debug_experiment")

for epoch in range(100):
    loss = train_one_epoch()
    writer.add_scalar("Loss/train", loss, epoch)

    for name, param in model.named_parameters():
        writer.add_histogram(f"weights/{name}", param, epoch)
        if param.grad is not None:
            writer.add_histogram(f"gradients/{name}", param.grad, epoch)
```

### Checklist trước khi chạy huấn luyện đầy đủ

1. Chạy phép thử cố khớp một batch. Nếu không đạt, khoanh lỗi trước.
2. In tóm tắt mạng rồi kiểm tra tổng tham số có hợp lý không.
3. Chạy một lượt xuôi với dữ liệu ngẫu nhiên để kiểm shape đầu ra.
4. Huấn luyện năm epoch và kiểm tra loss có giảm không.
5. Kiểm tra kích hoạt xem tầng nào chết, bão hòa hoặc bùng nổ.
6. Kiểm tra gradient xem có tiêu biến hoặc bùng nổ không.
7. In năm mẫu ngẫu nhiên kèm nhãn để đối chiếu pipeline.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/prompt-nn-debugger.md` hỗ trợ chẩn đoán lỗi khi học mạng.
- `outputs/skill-debug-checklist.md` chứa lưu đồ kiểm tra.
Khi đưa việc giám sát vào script huấn luyện, có thể áp dụng các bước sau.
- Thêm hook đo tín hiệu cần thiết.
- Cứ mỗi $N$ bước, ghi thống kê gradient và kích hoạt vào W&B hoặc TensorBoard.
- Cài cảnh báo cho NaN, tỷ lệ kích hoạt bằng 0 kéo dài tăng cao, hoặc gradient bùng nổ. Đặt ngưỡng theo mạng thay vì suy ra mọi giá trị 0 là nơ-ron chết.
- Chạy lại phép thử cố khớp một batch khi đổi kiến trúc hoặc đường dữ liệu.

## Bài tập

1. **Cảnh báo gradient bùng nổ.** Sửa `NetworkDebugger` để báo khi gradient vượt ngưỡng và đề xuất mức clipping. Thử mạng 20 tầng không chuẩn hóa.

2. **Khôi phục nơ-ron chết.** Tìm những đơn vị ReLU luôn trả 0 trên các mẫu thử. Khởi tạo lại trọng số đầu vào bằng Kaiming. Thử mạng có trên 70% đơn vị chết và đo khả năng phục hồi.
3. **Vẽ phép dò LR.** Mở rộng `find_learning_rate` để lưu CSV. Viết script đọc CSV và vẽ loss theo LR bằng matplotlib. Dùng đường cong để xác định tốc độ học tối ưu theo phép dò cho ResNet-18 trên CIFAR-10.
4. **Kiểm tra pipeline.** Viết hàm phát hiện mẫu trùng giữa tập huấn luyện và kiểm thử, tỷ lệ mất cân bằng nhãn vượt 10:1, đầu vào có trung bình xa 0 hoặc độ lệch chuẩn xa 1, và các giá trị NaN/Inf. Thử với tập dữ liệu cố ý bị hỏng.
5. **Tìm một lỗi thật trong mã tự viết.** Tạo lỗi tinh vi ở framework bài 10 như chuyển vị ma trận nhầm trong backward. Dùng kiểm tra gradient để định vị tham số sai và ghi quá trình tìm lỗi.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Lỗi âm thầm | Chạy được nhưng dự đoán sai | Chương trình không báo lỗi, song chất lượng mô hình suy giảm. |
| ReLU chết | Nơ-ron luôn tắt | Đầu vào luôn nằm ở vùng âm, đầu ra và gradient đều bằng 0. |
| Gradient tiêu biến | Tầng đầu hầu như không học | Tín hiệu ngược nhỏ dần qua nhiều tầng. |
| Gradient bùng nổ | Bước cập nhật mất ổn định | Gradient quá lớn gây tràn hoặc dữ liệu không hữu hạn. |
| Kiểm tra gradient | Xác minh backward | So gradient giải tích với sai phân hữu hạn. |
| Thử cố khớp một batch | Đo khả năng học tối thiểu | Huấn luyện trên một batch nhỏ để phát hiện lỗi trước khi chạy đầy đủ. |
| Dò LR | Quét bước học | Tăng dần LR và tìm vùng loss giảm ổn định. |
| Rò rỉ dữ liệu | Lấy thông tin ngoài tập học | Điểm đánh giá cao giả vì dữ liệu giữ riêng hoặc thông tin tương lai ảnh hưởng huấn luyện. |
| Thống kê kích hoạt | Theo dõi đầu ra tầng | Đo trung bình, độ lệch chuẩn và tỷ lệ 0 để tìm tầng chết, bão hòa hoặc bùng nổ. |
| Cắt gradient | Giới hạn chuẩn | Giảm độ lớn vector gradient khi vượt ngưỡng. |

## Đọc thêm
- Smith, "Cyclical Learning Rates for Training Neural Networks" (2017) · Bài báo của Leslie Smith giới thiệu LR range test.
- Northcutt et al., "Pervasive Label Errors in Test Sets Destabilize Machine Learning Benchmarks" (2021) · Bài báo kiểm tra nhãn sai ở các benchmark phổ biến, trong đó có ImageNet và CIFAR-10.
- Zhang et al., "Understanding Deep Learning Requires Rethinking Generalization" (2017) · Nghiên cứu về khả năng ghi nhớ nhãn ngẫu nhiên của mạng sâu, liên quan trực giác của phép thử cố khớp batch.
- Tham khảo `torch.autograd.detect_anomaly` và `torch.autograd.set_detect_anomaly` để khoanh phép toán gây lỗi trong backward. [Tài liệu autograd](https://docs.pytorch.org/docs/stable/autograd.html)

---

[← Bài 12](/topics/ai-engineering/sections/deep-learning-core/lessons/intro-to-jax) · [Mục lục Phase 03](/topics/ai-engineering/sections/deep-learning-core) · [Phase 04 →](https://aiengineeringfromscratch.com/phase/computer-vision)

---

[← Bài trước](/topics/ai-engineering/sections/deep-learning-core/lessons/intro-to-jax) · [Mục lục Phase 03](/topics/ai-engineering/sections/deep-learning-core)
