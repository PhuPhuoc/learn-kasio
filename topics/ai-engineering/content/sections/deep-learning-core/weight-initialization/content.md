---
schema: 1
id: weight-initialization
legacyId: phase-03-deep-learning-core/08-weight-initialization
title: Khởi tạo trọng số và ổn định khi huấn luyện
order: 8
numLabel: "08"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 03, bài 04 về hàm kích hoạt và bài 07 về chính quy hóa .
summary: Sai thang khởi tạo có thể làm mạng chưa kịp học đã mất tín hiệu. Chọn
  thang phù hợp giúp huấn luyện nhiều tầng ổn định hơn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/03-deep-learning-core/08-weight-initialization/docs/en.md
---

## Mục tiêu học tập

- Tự viết khởi tạo 0, ngẫu nhiên, Xavier/Glorot và Kaiming/He. Đo tác động lên kích hoạt qua 50 tầng.
- Suy ra vì sao Xavier dùng $\mathrm{Var}(w)=2/(\mathrm{fan\_in}+\mathrm{fan\_out})$ và Kaiming dùng $\mathrm{Var}(w)=2/\mathrm{fan\_in}$ trong các xấp xỉ của bài.
- Minh họa đối xứng khi khởi tạo 0 và giải thích vì sao ngẫu nhiên vẫn phải đúng thang.
- Ghép phương pháp với kích hoạt, chẳng hạn Xavier cho tanh hoặc sigmoid và Kaiming cho ReLU. Với GELU, hãy kiểm tra ảnh hưởng của gain hoặc quy ước kiến trúc.

## Vấn đề

Nếu khởi tạo mọi trọng số bằng 0, các nơ-ron giống nhau có thể tính cùng hàm, nhận tín hiệu giống nhau và tiếp tục cập nhật giống nhau. Tầng ẩn 512 nơ-ron khi đó có thể tiếp tục hành xử như 512 bản sao của một nơ-ron, kể cả sau 10.000 epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)*.

Nếu thang quá lớn, tín hiệu có thể bùng nổ qua nhiều tầng. Bài gốc minh họa tín hiệu có thể đạt $10^{15}$ ở tầng 10 rồi tràn thành vô hạn ở tầng 20 khi thang khởi tạo quá lớn. Gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* truyền ngược cũng có thể bùng nổ.
Lấy trọng số từ phân phối chuẩn tắc có thể hoạt động ở mạng nông, chẳng hạn mạng ba tầng. Khi chồng 50 tầng, thang không phù hợp làm tín hiệu giảm hoặc tăng rất nhanh.
Kiến trúc và bộ tối ưu đều quan trọng, nhưng khởi tạo cũng ảnh hưởng tín hiệu ngay trước bước học đầu tiên.

## Khái niệm

### Bài toán đối xứng

Nơ-ron trong một tầng có cùng cấu trúc. Nếu bắt đầu với cùng trọng số và độ lệch, chúng cho đầu ra giống nhau. Trong thiết lập đối xứng, gradient và cập nhật cũng giống nhau.
Các tham số khi đó dịch chuyển đồng loạt và khó học đặc trưng khác nhau. Khởi tạo ngẫu nhiên làm mỗi nơ-ron bắt đầu ở vị trí khác để phá đối xứng.

Ngoài tính ngẫu nhiên, cần chọn độ lớn đủ phù hợp với tầng và kích hoạt.

### Phương sai truyền qua tầng

Xét một tầng có `fan_in` đầu vào được cộng có trọng số.

$$
z = w_1 x_1 + w_2 x_2 + \cdots + w_n x_n
$$

Giả sử trọng số và đầu vào độc lập, có điều kiện cân bằng thích hợp và phương sai $\mathrm{Var}(w)$, $\mathrm{Var}(x)$. Khi đó phương sai tiền kích hoạt được xấp xỉ như sau.

$$
\mathrm{Var}(z) = \text{fan}_{\text{in}} \cdot \mathrm{Var}(w) \cdot \mathrm{Var}(x)
$$

Với phương sai trọng số 1 và 512 đầu vào, phương sai đầu ra gấp 512 lần đầu vào trong mô hình tuyến tính đơn giản. Sau 10 tầng: $512^{10}\approx1.24\times10^{27}$ lần.

Nếu phương sai trọng số 0.001, hệ số mỗi tầng là $0.001\cdot512=0.512 $. Sau mười tầng, $ 0.512^{10}\approx0.00124$. Tín hiệu yếu đi rõ rệt.

Mục tiêu là chọn phương sai trọng số sao cho phương sai kích hoạt giữ cùng cỡ khi truyền nhiều tầng.

### Khởi tạo Xavier hay Glorot

Glorot và Bengio (2010) cân bằng điều kiện ổn định phương sai theo cả lượt xuôi và lượt ngược.

$$
\mathrm{Var}(w) = \frac{2}{\text{fan}_{\text{in}} + \text{fan}_{\text{out}}}
$$

Có thể lấy mẫu trọng số theo phân phối chuẩn.

$$
w \sim \text{Uniform}(-\text{limit}, \text{limit}) \quad \text{where } \text{limit} = \sqrt{\frac{6}{\text{fan}_{\text{in}} + \text{fan}_{\text{out}}}}
$$

Cũng có thể dùng phân phối đều tương ứng.

$$
w \sim \text{Normal}\left(0, \sqrt{\frac{2}{\text{fan}_{\text{in}} + \text{fan}_{\text{out}}}}\right)
$$

Xấp xỉ dựa vào vùng kích hoạt gần tuyến tính quanh gốc; tanh coi như có độ dốc 1 tại đó. Xavier giúp kiểm soát thang tín hiệu. Sigmoid vẫn cần chú ý bão hòa và đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)* nhỏ hơn.

### Khởi tạo Kaiming hay He

ReLU đặt phần âm về 0. Với đầu vào đối xứng quanh 0, điều đó làm giảm kỳ vọng bình phương của tín hiệu khoảng một nửa.

He và cộng sự (2015) điều chỉnh thang để bù phần suy giảm.

$$
\mathrm{Var}(w) = \frac{2}{\text{fan}_{\text{in}}}
$$

Có thể lấy trọng số từ phân phối chuẩn như sau.

$$
w \sim \text{Normal}\left(0, \sqrt{\frac{2}{\text{fan}_{\text{in}}}}\right)
$$

Hệ số 2 bù phần tín hiệu bị mất theo xấp xỉ ReLU. Nếu mỗi tầng giảm bình phương tín hiệu một nửa, sau 50 tầng hệ số là $0.5^{50}\approx8.9\times10^{-16}$.

### Khởi tạo transformer

GPT-2 điều chỉnh thang của các phép chiếu ở nhánh residual. Mỗi khối cộng đầu ra nhánh con trở lại đầu vào gốc.

$$
x = x + \text{sublayer}(x)
$$

Nếu đóng góp của các nhánh có phương sai tương tự và ít tương quan, tổng qua $N $ tầng có thể tăng phương sai theo $ N $. Hệ số như $ 1/\sqrt{2N}$ ở các phép chiếu residual giúp hạn chế sự tích lũy này.
Với transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* rất sâu, kiểm soát thang dòng residual là quan trọng. Cách đặt thang cụ thể phụ thuộc số khối và kiến trúc; không nên suy ra mọi biến thể Llama dùng đúng hệ số GPT-2.

```mermaid
flowchart TD
    subgraph "Khởi tạo bằng 0"
        Z1["Tầng 1 có trọng số bằng 0"] --> Z2["Nơ-ron cùng tầng có trọng số và đầu ra giống nhau"]
        Z2 --> Z3["Cập nhật giống nhau giữ đối xứng"]
        Z3 --> ZR["Chiều rộng hiệu dụng giảm"]
    end
    subgraph "Khởi tạo Xavier"
        X1["Phương sai 2/(fan_in + fan_out) ở tầng 1"] --> X2["Chọn thang để truyền tín hiệu ổn định hơn"]
        X2 --> X3["Theo dõi thống kê ở tầng 50"]
        X3 --> XR["Dùng cho sigmoid hoặc tanh như điểm xuất phát"]
    end

    subgraph "Khởi tạo Kaiming"
        K1["Phương sai 2/fan_in cho ReLU"] --> K2["Chọn thang theo đặc tính của ReLU"]
        K2 --> K3["Theo dõi thống kê ở tầng 50"]
        K3 --> KR["Điểm xuất phát cho ReLU, có thể thử cho GELU"]
    end
```

### Độ lớn kích hoạt qua 50 tầng

```mermaid
flowchart TD
    subgraph "Độ lớn kích hoạt"
        direction LR
        L1["Tầng 1"] --> L10["Tầng 10"] --> L25["Tầng 25"] --> L50["Tầng 50"]
    end

    subgraph "Các trường hợp minh họa"
        R1["N(0, 1) với tầng rộng dễ khuếch đại tín hiệu"]
        R2["N(0, 0.01) có thể làm độ biến thiên co lại"]
        R3["Xavier + sigmoid có thể giảm suy giảm tín hiệu"]
        R4["Kaiming + ReLU nhằm giữ mômen bậc hai ổn định"]
    end
```

### Chọn cách khởi tạo

```mermaid
flowchart TD
    Start["Dùng hàm kích hoạt nào?"] --> Act{"Kiểu kích hoạt hoặc kiến trúc"}

    Act -->|"Sigmoid hoặc tanh"| Xavier["Xavier, phương sai 2/(fan_in + fan_out)"]
    Act -->|"ReLU hoặc Leaky ReLU"| Kaiming["Kaiming, với ReLU dùng phương sai 2/fan_in"]
    Act -->|"GELU hoặc Swish"| Kaiming2["Thử Kaiming rồi đo lại"]
    Act -->|"Nhánh dư Transformer"| GPT["Một lựa chọn là nhân 1/√(2N), N là số khối"]
    Xavier --> Check["Đo thống kê qua các tầng để phát hiện tín hiệu tăng hoặc giảm mạnh"]
    Kaiming --> Check
    Kaiming2 --> Check
    GPT --> Check
```

![Đường minh họa cho hệ số truyền phương sai cố định. Xavier và Kaiming chọn thang trọng số nhằm giữ hệ số gần 1 dưới các giả thiết của từng kích hoạt.](assets/weight-init-variance.png)

*Đường minh họa cho hệ số truyền phương sai cố định. Xavier và Kaiming chọn thang trọng số nhằm giữ hệ số gần 1 dưới các giả thiết của từng kích hoạt.*

## Thực hành

### Bước 1. Tự viết các phương pháp

Mỗi hàm trả ma trận *(chú thích: bảng số xếp theo hàng và cột)* 2D với `fan_in` cột và `fan_out` hàng, biểu diễn bằng danh sách các danh sách.

```python
import math
import random


def zero_init(fan_in, fan_out):
    return [[0.0 for _ in range(fan_in)] for _ in range(fan_out)]


def random_init(fan_in, fan_out, scale=1.0):
    return [[random.gauss(0, scale) for _ in range(fan_in)] for _ in range(fan_out)]


def xavier_init(fan_in, fan_out):
    std = math.sqrt(2.0 / (fan_in + fan_out))
    return [[random.gauss(0, std) for _ in range(fan_in)] for _ in range(fan_out)]


def kaiming_init(fan_in, fan_out):
    std = math.sqrt(2.0 / fan_in)
    return [[random.gauss(0, std) for _ in range(fan_in)] for _ in range(fan_out)]
```

### Bước 2. Các hàm kích hoạt

Dùng sigmoid, tanh và ReLU để thử các nhóm khởi tạo.

```python
def sigmoid(x):
    x = max(-500, min(500, x))
    return 1.0 / (1.0 + math.exp(-x))


def tanh_act(x):
    return math.tanh(x)


def relu(x):
    return max(0.0, x)
```

### Bước 3. Truyền xuôi qua 50 tầng

Đưa dữ liệu ngẫu nhiên qua mạng sâu và đo độ lớn kích hoạt trung bình tại từng tầng.

```python
def forward_deep(init_fn, activation_fn, n_layers=50, width=64, n_samples=100):
    random.seed(42)
    layer_magnitudes = []

    inputs = [[random.gauss(0, 1) for _ in range(width)] for _ in range(n_samples)]

    for layer_idx in range(n_layers):
        weights = init_fn(width, width)
        biases = [0.0] * width

        new_inputs = []
        for sample in inputs:
            output = []
            for neuron_idx in range(width):
                z = sum(weights[neuron_idx][j] * sample[j] for j in range(width)) + biases[neuron_idx]
                output.append(activation_fn(z))
            new_inputs.append(output)
        inputs = new_inputs

        magnitudes = []
        for sample in inputs:
            magnitudes.append(sum(abs(v) for v in sample) / width)
        mean_mag = sum(magnitudes) / len(magnitudes)
        layer_magnitudes.append(mean_mag)

    return layer_magnitudes
```

### Bước 4. Chạy thí nghiệm

Chạy khởi tạo 0, chuẩn độ lệch chuẩn 1, chuẩn thang nhỏ 0.01, Xavier với sigmoid và tanh, Kaiming với ReLU. In số ở các tầng chọn trước.

```python
def run_experiment():
    configs = [
        ("Zero init + Sigmoid", lambda fi, fo: zero_init(fi, fo), sigmoid),
        ("Random N(0,1) + ReLU", lambda fi, fo: random_init(fi, fo, 1.0), relu),
        ("Random N(0,0.01) + ReLU", lambda fi, fo: random_init(fi, fo, 0.01), relu),
        ("Xavier + Sigmoid", xavier_init, sigmoid),
        ("Xavier + Tanh", xavier_init, tanh_act),
        ("Kaiming + ReLU", kaiming_init, relu),
    ]

    print(f"{'Strategy':<30} {'L1':>10} {'L5':>10} {'L10':>10} {'L25':>10} {'L50':>10}")
    print("-" * 80)

    for name, init_fn, act_fn in configs:
        mags = forward_deep(init_fn, act_fn)
        row = f"{name:<30}"
        for idx in [0, 4, 9, 24, 49]:
            val = mags[idx]
            if val > 1e6:
                row += f" {'EXPLODED':>10}"
            elif val < 1e-6:
                row += f" {'VANISHED':>10}"
            else:
                row += f" {val:>10.4f}"
        print(row)
```

### Bước 5. Minh họa đối xứng

Quan sát khởi tạo 0 làm các nơ-ron cho kết quả giống hệt nhau.

```python
def symmetry_demo():
    random.seed(42)
    weights = zero_init(2, 4)
    biases = [0.0] * 4

    inputs = [0.5, -0.3]
    outputs = []
    for neuron_idx in range(4):
        z = sum(weights[neuron_idx][j] * inputs[j] for j in range(2)) + biases[neuron_idx]
        outputs.append(sigmoid(z))

    print("\nSymmetry Demo (4 neurons, zero init):")
    for i, out in enumerate(outputs):
        print(f"  Neuron {i}: output = {out:.6f}")
    all_same = all(abs(outputs[i] - outputs[0]) < 1e-10 for i in range(len(outputs)))
    print(f"  All identical: {all_same}")
    print(f"  Effective parameters: 1 (not {len(weights) * len(weights[0])})")
```

### Bước 6. Báo cáo độ lớn theo tầng

In biểu đồ cột dạng văn bản cho 50 tầng.

```python
def magnitude_report(name, magnitudes):
    print(f"\n{name}:")
    for i, mag in enumerate(magnitudes):
        if i % 5 == 0 or i == len(magnitudes) - 1:
            if mag > 1e6:
                bar = "X" * 50 + " EXPLODED"
            elif mag < 1e-6:
                bar = "." + " VANISHED"
            else:
                bar_len = min(50, max(1, int(mag * 10)))
                bar = "#" * bar_len
            print(f"  Layer {i+1:3d}: {bar} ({mag:.6f})")
```

## Áp dụng

PyTorch có các hàm khởi tạo dựng sẵn.

```python
import torch
import torch.nn as nn

layer = nn.Linear(512, 256)

nn.init.xavier_uniform_(layer.weight)
nn.init.xavier_normal_(layer.weight)

nn.init.kaiming_uniform_(layer.weight, nonlinearity='relu')
nn.init.kaiming_normal_(layer.weight, nonlinearity='relu')

nn.init.zeros_(layer.bias)
```

`nn.Linear(512, 256)` tự khởi tạo trọng số theo thang đầu vào bằng một dạng Kaiming uniform trong triển khai. Khi thiết kế kiến trúc hoặc hàm kích hoạt khác, hiểu thang mặc định giúp quyết định có nên đặt lại hay không.
Nhiều mô hình Hugging Face có phương thức `_init_weights` và quy tắc riêng cho phép chiếu residual. Khi tự dựng GPT-2, chú ý số nhánh residual trên mỗi tầng để chọn quy mô tương ứng.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/prompt-init-strategy.md` hỗ trợ tìm vấn đề khởi tạo và chọn cách xử lý.

## Bài tập

1. Thêm khởi tạo LeCun với $\mathrm{Var}=1/\mathrm{fan\_in}$, thường đi với SELU. Trong thí nghiệm 50 tầng, so LeCun + tanh với Xavier + tanh.

2. Minh họa residual scaling kiểu GPT-2: nhân đầu ra nhánh với $1/\sqrt{2N}$ trước cộng residual. Chạy 50 tầng có và không có scaling, rồi đo tăng trưởng tín hiệu.
3. Viết bộ kiểm tra nhận kích thước tầng và loại kích hoạt, đề xuất khởi tạo phù hợp và cảnh báo khi cách hiện tại có khả năng mất ổn định.

4. Chạy hai giá trị fan-in, 16 và 1.024. Xavier và Kaiming đổi thang theo kích thước, còn ngẫu nhiên có phương sai cố định thì không. Minh họa vì sao khác biệt về độ ổn định có thể lớn hơn ở tầng rộng.
5. Tự viết khởi tạo trực giao. Sinh một ma trận ngẫu nhiên, tính SVD và lấy ma trận trực giao $U$ như trong đề gốc, hoặc chọn nhân tử có kích thước phù hợp khi trọng số là ma trận chữ nhật. So với Kaiming trên mạng ReLU 50 tầng.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Khởi tạo trọng số | Chọn giá trị ban đầu | Cách đặt tham số trước huấn luyện để kiểm soát đối xứng và thang tín hiệu. |
| Phá đối xứng | Khởi đầu khác nhau | Ngăn nơ-ron cùng tầng sao chép chức năng của nhau. |
| Fan-in | Số đầu vào | Điều khiển lượng phương sai tích lũy trong tổng có trọng số. |
| Fan-out | Số đầu ra | Có vai trò trong truyền phương sai của gradient theo chiều ngược. |
| Xavier/Glorot | Cân fan-in và fan-out | $\mathrm{Var}(w)=2/(\mathrm{fan\_in}+\mathrm{fan\_out})$. |
| Kaiming/He | Đặt thang cho ReLU | $\mathrm{Var}(w)=2/\mathrm{fan\_in}$ theo xấp xỉ dùng trong bài. |
| Lan truyền phương sai | Tín hiệu tăng hoặc giảm giữa tầng | Phân tích sự thay đổi độ trải của kích hoạt và gradient. |
| Residual scaling | Điều chỉnh thang nhánh dư | Ví dụ hệ số $1/\sqrt{2N}$ để hạn chế tích lũy qua $ N$ tầng GPT-2. |
| Mạng không học | Gradient quá yếu | Khởi tạo có thể làm kích hoạt bão hòa hoặc gradient tiến gần 0. |
| Kích hoạt bùng nổ | Giá trị tăng mất kiểm soát | Phương sai trọng số quá lớn làm tín hiệu phình theo tầng. |

## Đọc thêm
- Glorot & Bengio, "Understanding the difficulty of training deep feedforward neural networks" (2010) · Bài báo gốc về Xavier và phân tích phương sai.
- He et al., "Delving Deep into Rectifiers" (2015) · Bài báo của He và cộng sự đưa ra khởi tạo phù hợp với ReLU.
- Radford et al., "Language Models are Unsupervised Multitask Learners" (2019) · Báo cáo GPT-2 có cách đặt thang nhánh residual.
- Mishkin & Matas, "All You Need is a Good Init" (2016) · Bài báo về LSUV, phương pháp chuẩn hóa phương sai lần lượt từng tầng theo đo thực nghiệm.

---

[← Bài trước](/topics/ai-engineering/sections/deep-learning-core/lessons/regularization) · [Mục lục Phase 03](/topics/ai-engineering/sections/deep-learning-core) · [Bài sau →](/topics/ai-engineering/sections/deep-learning-core/lessons/learning-rate-schedules)
