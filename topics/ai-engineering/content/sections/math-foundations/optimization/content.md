---
schema: 1
id: optimization
legacyId: phase-01-math-foundations/08-optimization
title: Tối ưu hóa và họ gradient descent
order: 8
numLabel: "08"
durationMin: 75
type: Thực hành
language: Python, Julia
prereq: Phase 01, bài 04–05
summary: Huấn luyện mô hình có thể hình dung như tìm đáy của một bề mặt loss.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/08-optimization/docs/en.md
---

## Mục tiêu học tập

* Tự viết gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* descent cơ bản, SGD có momentum và Adam.
* So hội tụ trên hàm Rosenbrock và giải thích bước thích nghi theo trọng số của Adam.
* Phân biệt bề mặt lồi và không lồi, hiểu điểm yên ngựa trong nhiều chiều.
* Cấu hình lịch giảm theo bậc, cosine và warmup.

## Vấn đề

Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* đo sai lệch, gradient chỉ hướng làm nó tăng. Cần chọn cách đi xuống.
Gradient descent đi ngược gradient theo một bước do tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* điều khiển. Bước lớn dễ vượt đáy và dao động, bước nhỏ tiến chậm. Nếu bắt đầu đúng tại điểm yên ngựa, gradient có thể bằng 0.
Các bộ tối ưu khác nhau ở cách chọn bước để giảm loss nhanh và ổn định.

## Khái niệm

### Tối ưu hóa nghĩa là gì?

Tìm đầu vào làm hàm nhỏ nhất hoặc lớn nhất. Trong huấn luyện, đầu vào của bài toán tối ưu là trọng số, giá trị cần giảm là loss.

```
minimize L(w) where:
  L = loss function
  w = model weights (could be millions of parameters)
```

### Gradient descent cơ bản

Tính gradient theo từng trọng số rồi đi ngược chiều nó, nhân độ dài bước với tốc độ học.

$$
w = w - \text{lr} \cdot \text{gradient}
$$

Công thức cập nhật trên là toàn bộ bước lặp cơ bản.

```mermaid
graph TD
    A["Điểm đầu (loss cao)"] --> B["Đi ngược gradient"]
    B --> C["Tiến gần cực tiểu"]
    C --> D["Cực tiểu (loss thấp)"]
```

### Tốc độ học

Tốc độ học quyết định cỡ bước và ảnh hưởng mạnh đến hội tụ.
```mermaid
graph TD
    subgraph TooLarge["Quá lớn (lr = 1.0)"]
        A1["Bước 1"] -->|"Vượt quá"| A2["Bước 2"]
        A2 -->|"Vượt quá"| A3["Bước 3"]
        A3 -->|"Đi xa dần"| A4["…"]
    end
    subgraph TooSmall["Quá nhỏ (lr = 0.0001)"]
        B1["Bước 1"] -->|"Bước rất nhỏ"| B2["Bước 2"]
        B2 -->|"Bước rất nhỏ"| B3["Bước 3"]
        B3 -->|10,000 steps later| B4["Cực tiểu"]
    end
    subgraph JustRight["Phù hợp (lr = 0.01)"]
        C1["Điểm đầu"] --> C2["…"] --> C3["Hội tụ sau khoảng 100 bước"]
    end
```
Thử trên dữ liệu để tìm giá trị phù hợp. Ví dụ khởi đầu của bài là 0.001 cho Adam và 0.01 cho SGD có momentum.

### Batch, SGD và mini-batch

Batch *(chú thích: nhóm mẫu xử lý cùng lúc)* gradient descent dùng toàn bộ tập dữ liệu cho mỗi lần cập nhật. Gradient ổn định hơn nhưng mỗi bước tốn nhiều tính toán.

SGD theo nghĩa hẹp lấy một mẫu ngẫu nhiên cho mỗi lần cập nhật. Bước nhanh nhưng ước lượng nhiễu.

Mini-batch lấy một nhóm, chẳng hạn 32, 64, 128 hay 256 mẫu. Đây là cách dùng SGD phổ biến khi huấn luyện.

| Cách | Số mẫu mỗi bước | Gradient | Chi phí bước | Nhiễu |
|---------|-----------|-----------------|---------------|-------|
| Batch GD | Toàn bộ dữ liệu | Chính xác trên tập train | Chậm | Không do lấy mẫu |
| SGD | 1 | Ước lượng nhiễu | Nhanh | Cao |
| Mini-batch | Ví dụ 32–256 | Ước lượng theo nhóm | Trung bình | Vừa |

Nhiễu do lấy mẫu đôi khi giúp thoát khỏi vùng phẳng hoặc cực tiểu nông.

### Momentum

Nếu gradient đổi hướng liên tục trong một thung lũng hẹp, bước cơ bản đi zích zắc. Momentum tích lũy hướng trước vào một vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* vận tốc.

$$
\begin{aligned}
v &= \beta \cdot v + \text{gradient} \\
w &= w - \text{lr} \cdot v
\end{aligned}
$$

Hướng nhất quán được cộng dồn qua các bước. Dao động qua lại ở hướng khác có thể triệt bớt.
```mermaid
graph TD
    subgraph Without["Không momentum (chậm, zigzag)"]
        W1["Điểm đầu"] -->|"Trái"| W2[" "]
        W2 -->|"Phải"| W3[" "]
        W3 -->|"Trái"| W4[" "]
        W4 -->|"Phải"| W5[" "]
        W5 -->|"Trái"| W6[" "]
        W6 --> W7["Cực tiểu"]
    end
    subgraph With["Có momentum (nhanh, ít dao động)"]
        M1["Điểm đầu"] --> M2[" "] --> M3[" "] --> M4["Cực tiểu"]
    end
```
`beta` thường khoảng 0.9. Tăng nó cho nhiều quán tính và đường mượt hơn, đồng thời làm phản ứng với hướng mới chậm đi.

### Adam và bước thích nghi

Trọng số có gradient lớn kéo dài và trọng số hiếm khi có gradient lớn có thể cần cỡ bước khác nhau.

Adam theo dõi hai moment cho từng trọng số.

1. Moment bậc một $m$ là trung bình trượt của gradient.
2. Moment bậc hai $v$ là trung bình trượt của bình phương gradient.
$$
\begin{aligned}
m &= \beta_1 \cdot m + (1 - \beta_1) \cdot \text{gradient} \\
v &= \beta_2 \cdot v + (1 - \beta_2) \cdot \text{gradient}^2 \\[4pt]
\hat{m} &= m / (1 - \beta_1^t) \quad \text{bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)* correction} \\
\hat{v} &= v / (1 - \beta_2^t) \quad \text{bias correction} \\[4pt]
w &= w - \text{lr} \cdot \hat{m} / (\sqrt{\hat{v}} + \epsilon)
\end{aligned}
$$
Mẫu số gồm căn moment bậc hai đã hiệu chỉnh. Gradient có bình phương trung bình lớn thường nhận bước hiệu dụng nhỏ hơn.

Giá trị khởi đầu của bài là `lr=0.001, beta1=0.9, beta2=0.999, epsilon=1e-8`.

### Lịch tốc độ học

Thường muốn đi nhanh ở đầu và tinh chỉnh bằng bước nhỏ ở cuối.

Các lịch thường gặp.

| Lịch | Công thức | Khi dùng |
|----------|---------|----------|
| Giảm theo bậc | Nhân tốc độ học với hệ số sau mỗi $N$ epoch | Điều khiển đơn giản |
| Giảm hàm mũ | $\mathrm{lr}_0\,\mathrm{decay}^t$ | Giảm đều theo tỉ lệ |
| Cosine | $\mathrm{lr}_{min}+\frac12(\mathrm{lr}_{max}-\mathrm{lr}_{min})(1+\cos(\pi t/T))$ | Lịch mượt dùng nhiều trong transformer |
| Warmup rồi giảm | Tăng tuyến tính trước, rồi giảm | Giảm mất ổn định lúc mới huấn luyện mô hình lớn |

### Hàm lồi và không lồi

Với hàm lồi, cực tiểu cục bộ cũng là cực tiểu toàn cục. Gradient descent hội tụ dưới các điều kiện thích hợp về hàm và bước. Hàm $x^2$ là ví dụ lồi có cực tiểu duy nhất.

Loss mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* thường không lồi, với nhiều cực tiểu, điểm yên ngựa và vùng phẳng.
```mermaid
graph TD
    subgraph Convex["Hàm lồi: một vùng trũng"]
        direction TB
        CV1["Loss cao"] --> CV2["Cực tiểu toàn cục"]
    end
    subgraph NonConvex["Hàm không lồi: nhiều vùng trũng"]
        direction TB
        NC1["Điểm đầu"] --> NC2["Cực tiểu cục bộ"]
        NC1 --> NC3["Điểm yên ngựa"]
        NC1 --> NC4["Cực tiểu toàn cục"]
    end
```
Momentum và nhiễu mini-batch có thể giúp rời vùng khó. Tác động còn tùy hình dạng bề mặt và cách khởi tạo.

### Vẽ bề mặt loss

Mô hình một triệu tham số có một triệu chiều đầu vào cho loss. Chọn hai hướng trong không gian trọng số để vẽ mặt cắt hai chiều, với loss là độ cao.
```mermaid
graph TD
    HL["Vùng loss cao"] --> SP["Điểm yên ngựa"]
    HL --> LM["Cực tiểu cục bộ"]
    SP --> LM
    SP --> GM["Cực tiểu toàn cục"]
    LM -.->|"Rào thấp"| GM
```
Trong các quan sát của bài, vùng cực tiểu rộng thường liên hệ với khả năng tổng quát hóa. So sánh SGD và Adam cần kiểm tra trên mô hình và dữ liệu cụ thể.

![Các điểm cập nhật tiến về cực tiểu theo hướng ngược gradient.](assets/gradient-descent.png)

*Các điểm cập nhật tiến về cực tiểu theo hướng ngược gradient.*

## Thực hành

### Bước 1. Chọn hàm kiểm tra

Rosenbrock có cực tiểu tại $(1,1)$ trong một thung lũng hẹp và cong. Nó thử khả năng đi theo lòng thung lũng của thuật toán.

$$
f(x, y) = (1 - x)^2 + 100 \cdot (y - x^2)^2
$$

```python
def rosenbrock(params):
    x, y = params
    return (1 - x) ** 2 + 100 * (y - x ** 2) ** 2

def rosenbrock_gradient(params):
    x, y = params
    df_dx = -2 * (1 - x) + 200 * (y - x ** 2) * (-2 * x)
    df_dy = 200 * (y - x ** 2)
    return [df_dx, df_dy]
```

### Bước 2. Gradient descent cơ bản

```python
class GradientDescent:
    def __init__(self, lr=0.001):
        self.lr = lr

    def step(self, params, grads):
        return [p - self.lr * g for p, g in zip(params, grads)]
```

### Bước 3. SGD có momentum

```python
class SGDMomentum:
    def __init__(self, lr=0.001, momentum=0.9):
        self.lr = lr
        self.momentum = momentum
        self.velocity = None

    def step(self, params, grads):
        if self.velocity is None:
            self.velocity = [0.0] * len(params)
        self.velocity = [
            self.momentum * v + g
            for v, g in zip(self.velocity, grads)
        ]
        return [p - self.lr * v for p, v in zip(params, self.velocity)]
```

### Bước 4. Adam

```python
class Adam:
    def __init__(self, lr=0.001, beta1=0.9, beta2=0.999, epsilon=1e-8):
        self.lr = lr
        self.beta1 = beta1
        self.beta2 = beta2
        self.epsilon = epsilon
        self.m = None
        self.v = None
        self.t = 0

    def step(self, params, grads):
        if self.m is None:
            self.m = [0.0] * len(params)
            self.v = [0.0] * len(params)

        self.t += 1

        self.m = [
            self.beta1 * m + (1 - self.beta1) * g
            for m, g in zip(self.m, grads)
        ]
        self.v = [
            self.beta2 * v + (1 - self.beta2) * g ** 2
            for v, g in zip(self.v, grads)
        ]

        m_hat = [m / (1 - self.beta1 ** self.t) for m in self.m]
        v_hat = [v / (1 - self.beta2 ** self.t) for v in self.v]

        return [
            p - self.lr * mh / (vh ** 0.5 + self.epsilon)
            for p, mh, vh in zip(params, m_hat, v_hat)
        ]
```

### Bước 5. Chạy và so sánh

```python
def optimize(optimizer, func, grad_func, start, steps=5000):
    params = list(start)
    history = [params[:]]
    for _ in range(steps):
        grads = grad_func(params)
        params = optimizer.step(params, grads)
        history.append(params[:])
    return history

start = [-1.0, 1.0]

gd_history = optimize(GradientDescent(lr=0.0005), rosenbrock, rosenbrock_gradient, start)
sgd_history = optimize(SGDMomentum(lr=0.0001, momentum=0.9), rosenbrock, rosenbrock_gradient, start)
adam_history = optimize(Adam(lr=0.01), rosenbrock, rosenbrock_gradient, start)

for name, history in [("GD", gd_history), ("SGD+M", sgd_history), ("Adam", adam_history)]:
    final = history[-1]
    loss = rosenbrock(final)
    print(f"{name:6s} -> x={final[0]:.6f}, y={final[1]:.6f}, loss={loss:.8f}")
```
Với cấu hình ví dụ, Adam giảm nhanh, momentum tạo đường mượt hơn, và gradient descent cơ bản tiến chậm dọc khe hẹp.

## Áp dụng

PyTorch hay JAX hỗ trợ nhóm tham số, weight decay, giới hạn gradient và GPU.

```python
import torch

model = torch.nn.Linear(784, 10)

sgd = torch.optim.SGD(model.parameters(), lr=0.01, momentum=0.9)
adam = torch.optim.Adam(model.parameters(), lr=0.001)
adamw = torch.optim.AdamW(model.parameters(), lr=0.001, weight_decay=0.01)

scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(adam, T_max=100)
```

Một số điểm xuất phát để thử.
* Thử Adam với tốc độ 0.001.
* So với SGD có momentum 0.9 và tốc độ học 0.01 nếu có thể tinh chỉnh thêm.
* AdamW tách weight decay khỏi cập nhật Adam và thường dùng trong transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*.
* Thử lịch tốc độ học khi huấn luyện nhiều epoch.
* Nếu dao động mạnh, thử bước nhỏ hơn. Nếu tiến quá chậm, kiểm tra lại cấu hình và thử bước lớn hơn có kiểm soát.

## Đầu ra của bài

`outputs/prompt-optimizer-guide.md` hỗ trợ chọn bộ tối ưu.

Các lớp optimizer sẽ được dùng lại ở Phase 03 để huấn luyện mạng nơ-ron tự viết.

## Bài tập

1. Thử tốc độ `[0.0001, 0.0005, 0.001, 0.005, 0.01]` cho gradient descent trên Rosenbrock. Sau 5.000 bước, tìm mức lớn nhất vẫn hội tụ.

2. Thử momentum `[0.0, 0.5, 0.9, 0.99]`. Ghi loss từng bước, tìm mức tiến nhanh và mức dễ vượt.
3. Chạy ba bộ tối ưu trên $f(x,y)=x^2-y^2 $ từ $(0.01,0.01)$. Quan sát khả năng rời điểm yên ngựa.

4. Thêm giảm hàm mũ `lr = lr_0 * 0.999 ** step` và so hội tụ khi có hay không có lịch.

### Gợi ý

**Bài 1.** Tạo `GradientDescent(lr=...)` rồi gọi `optimize` với Rosenbrock và gradient. Phân kỳ thường làm loss tăng hoặc thành `nan`. Tối ưu đúng ở $(1,1)$ có loss 0.

**Bài 2.** Dùng `SGDMomentum(momentum=m)` và `find_convergence_step`. Loss lên xuống giúp phát hiện dao động.
**Bài 3.** Gradient là $(2x,-2y)$. In $ y $ mỗi 100 bước và xem $\lvert y\rvert$ của thuật toán nào tăng nhanh.

**Bài 4.** Giữ `lr_0` và bộ đếm. Kiểm tra bước 0 cho tốc độ ban đầu và bước 1000 cho khoảng 37% giá trị ban đầu.

## Thuật ngữ
| Thuật ngữ | Cách hiểu | Ý nghĩa |
|------|----------------|----------------------|
| Gradient descent | Đi xuống | Trừ gradient nhân tốc độ học khỏi tham số. |
| Tốc độ học | Cỡ bước | Điều khiển độ lớn lượt cập nhật. |
| Momentum | Quán tính | Cộng dồn hướng trước để giảm dao động. |
| SGD | Gradient từ mẫu | Ước lượng gradient trên một mẫu hoặc nhóm mẫu. |
| Mini-batch | Nhóm nhỏ | Phần dữ liệu dùng cho một lượt cập nhật. |
| Adam | Bước thích nghi | Dùng moment gradient và bình phương gradient để điều chỉnh từng tham số. |
| Hiệu chỉnh độ chệch | Bù lúc khởi tạo | Chia moment bởi $1-\beta^t$ để bù trạng thái ban đầu bằng 0. |
| Lịch tốc độ học | Quy tắc đổi cỡ bước | Thay tốc độ học theo tiến độ huấn luyện. |
| Hàm lồi | Mỗi cực tiểu cục bộ cũng là toàn cục | Đây là lý do nhiều bài toán lồi dễ phân tích hơn loss mạng nơ-ron. |
| Điểm yên ngựa | Gradient bằng 0, có hướng tăng và hướng giảm | Có thể cản các bước nhỏ. |
| Bề mặt loss | Loss theo không gian trọng số | Thường vẽ mặt cắt theo một hoặc hai hướng. |
| Hội tụ | Tiến đến nghiệm hay trạng thái ổn định | Các bước tiếp theo ít làm giảm loss. |

## Đọc thêm
* [Tổng quan các optimizer](https://ruder.io/optimizing-gradient-descent/).
* [Vì sao momentum hiệu quả](https://distill.pub/2017/momentum/).
* [Bài báo Adam](https://arxiv.org/abs/1412.6980).
* [Minh họa bề mặt loss của mạng nơ-ron](https://arxiv.org/abs/1712.09913).

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/bayes-theorem) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Bài sau →](/topics/ai-engineering/sections/math-foundations/lessons/information-theory)
