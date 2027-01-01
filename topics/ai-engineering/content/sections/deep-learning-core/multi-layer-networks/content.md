---
schema: 1
id: multi-layer-networks
legacyId: phase-03-deep-learning-core/02-multi-layer-networks
title: Mạng nhiều tầng và lượt truyền xuôi
order: 2
numLabel: "02"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 01 (Nền tảng toán học) và Phase 03, bài 01 (Perceptron).
summary: Một nơ-ron chỉ đặt được một đường chia. Ghép nơ-ron thành tầng giúp tạo
  ranh giới phức tạp hơn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/03-deep-learning-core/02-multi-layer-networks/docs/en.md
---

## Mục tiêu học tập

- Tự xây mạng nhiều tầng bằng lớp Layer và Network để thực hiện trọn lượt truyền xuôi.
- Theo dõi kích thước ma trận *(chú thích: bảng số xếp theo hàng và cột)* qua các tầng và nhận biết kích thước không khớp.
- Giải thích cách ghép nhiều phép kích hoạt phi tuyến giúp biểu diễn ranh giới cong.
- Giải XOR bằng kiến trúc 2–2–1 với trọng số sigmoid đặt bằng tay.

## Vấn đề

Một nơ-ron đơn có thể đặt một đường thẳng để chia dữ liệu. Các bài toán như nhận diện ảnh, hiểu ngôn ngữ hoặc chơi cờ vây cần cách biểu diễn phức tạp hơn. Xếp nơ-ron theo tầng là một cách xây các ranh giới phi tuyến.
Minsky và Papert chỉ ra giới hạn này vào năm 1969. Mạng chỉ có một perceptron không thể biểu diễn XOR. Hai điểm [0,1] và [1,0] cùng lớp, còn [0,0] và [1,1] ở lớp kia. Không có đường thẳng nào tách chúng.
Kết quả này từng làm nghiên cứu perceptron chững lại. Cách khắc phục là dùng nhiều tầng. Tầng đầu biến đổi dữ liệu thành đặc trưng mới, tầng sau kết hợp các đặc trưng đó để ra quyết định.
Mạng nhiều tầng là nền tảng của học sâu. Trước khi học trọng số, ta cần làm được lượt truyền xuôi, tức đưa dữ liệu từ đầu vào qua tầng ẩn tới đầu ra.

## Khái niệm

### Tầng đầu vào, tầng ẩn và tầng đầu ra

Mạng nhiều tầng có ba vai trò tầng sau.

**Tầng đầu vào** giữ dữ liệu thô. Hai đặc trưng nghĩa là có hai nút nhận dữ liệu. Tại đây chưa thực hiện phép tính.

**Tầng ẩn** thực hiện biến đổi. Mỗi nơ-ron nhận đầu ra của tầng trước, nhân trọng số, cộng độ lệch và áp dụng hàm kích hoạt. Ta gọi nó là ẩn vì các giá trị này không được quan sát trực tiếp trong dữ liệu huấn luyện.
**Tầng đầu ra** cho kết quả. Phân loại nhị phân thường dùng một nơ-ron có sigmoid. Phân loại nhiều lớp thường có một đầu ra cho mỗi lớp.

```mermaid
flowchart TD
    subgraph Input["Tầng đầu vào"]
        x1["x₁"]
        x2["x₂"]
    end
    subgraph Hidden["Tầng ẩn có 3 nơ-ron"]
        h1["h₁"]
        h2["h₂"]
        h3["h₃"]
    end
    subgraph Output["Tầng đầu ra"]
        y["y"]
    end
    x1 --> h1
    x1 --> h2
    x1 --> h3
    x2 --> h1
    x2 --> h2
    x2 --> h3
    h1 --> y
    h2 --> y
    h3 --> y
```

Ví dụ 2–3–1 có hai đầu vào, ba nơ-ron ẩn và một nơ-ron ra. Mỗi kết nối có trọng số và mỗi nơ-ron tính toán có một độ lệch.

Mỗi tầng tạo vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* trạng thái ẩn. Với văn bản, biểu diễn có thể mở rộng một từ thành 768 số để mang thông tin ngữ nghĩa. Với ảnh, biểu diễn có thể nén nhiều pixel thành vector dễ xử lý. Trạng thái ẩn mang các đặc trưng do mạng học.

### Nơ-ron và hàm kích hoạt

Mỗi nơ-ron thực hiện ba bước.

1. Nhân từng đầu vào với trọng số tương ứng.
2. Cộng các tích rồi cộng độ lệch.
3. Đưa tổng qua hàm kích hoạt.

Trong ví dụ này, ta dùng sigmoid.

$$
\text{sigmoid}(z) = \frac{1}{1 + e^{-z}}
$$

Sigmoid đưa mọi số thực vào khoảng $(0,1)$. Đầu vào dương lớn cho kết quả gần 1, âm lớn cho kết quả gần 0, và 0 cho 0.5. Khác hàm bậc thang, sigmoid là hàm trơn nên cho phép tính đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)*.

### Dữ liệu đi qua lượt truyền xuôi như thế nào?

Lượt truyền xuôi đưa dữ liệu qua từng tầng mà không cập nhật tham số. Các phép nhân, cộng và kích hoạt được lặp cho tới đầu ra.

```mermaid
flowchart TD
    X["Vector cột x có 2 phần tử"] --> WH["Nhân W₁ kích thước 3 × 2 với x"]
    WH --> BH["Cộng vector độ lệch b₁ có 3 phần tử"]
    BH --> AH["Áp dụng sigmoid theo phần tử"]
    AH --> H["Vector cột h có 3 phần tử"]
    H --> WO["Nhân W₂ kích thước 1 × 3 với h"]
    WO --> BO["Cộng độ lệch b₂"]
    BO --> AO["Áp dụng sigmoid"]
    AO --> Y["Đầu ra y"]
```

Mỗi tầng thực hiện ba phép theo thứ tự dưới đây.

$$
\begin{aligned}
z &= W \cdot \text{input} + b \quad \text{(linear transformation)} \\
a &= \text{sigmoid}(z) \quad \text{(activation)}
\end{aligned}
$$

Đầu ra của tầng này trở thành đầu vào của tầng tiếp theo. Đó là cơ chế truyền xuôi.

### Kích thước của ma trận

Theo dõi kích thước giúp tìm lỗi nhanh. Xét mạng 2–3–1.

| Bước | Phép toán | Kích thước tham số | Kích thước đầu ra |
|------|-----------|------------|-------------|
| Đầu vào | $x$ | — | (2,) |
| Tuyến tính ở tầng ẩn | $W_1x+b_1 $ | $ W_1 $: (3, 2), $ b_1$: (3,) | (3,) |
| Kích hoạt ở tầng ẩn | $\text{sigmoid}(z_1)$ | — | (3,) |
| Tuyến tính ở tầng ra | $W_2h+b_2 $ | $ W_2 $: (1, 3), $ b_2$: (1,) | (1,) |
| Kích hoạt ở tầng ra | $\text{sigmoid}(z_2)$ | — | (1,) |

Ma trận $W $ ở tầng $ k $ có số hàng bằng số nơ-ron của tầng $ k $, số cột bằng số đầu ra của tầng $ k-1$. Nếu hai kích thước cần nhân không trùng nhau, hãy kiểm tra cách ghép tầng hoặc cách lưu trọng số.

### Định lý xấp xỉ phổ quát

Năm 1989, George Cybenko chứng minh mạng có một tầng ẩn dùng hàm sigmoid phù hợp và đủ nơ-ron có thể xấp xỉ hàm liên tục trên miền compact với sai số nhỏ tùy ý.

Định lý nói về khả năng biểu diễn, không bảo đảm một tầng là lựa chọn hiệu quả nhất. Một số hàm có thể được biểu diễn bằng mạng sâu với ít tham số hơn nhiều so với mạng nông rất rộng.
Có thể hình dung mỗi nơ-ron góp một dạng đặc trưng. Ghép đủ đặc trưng ở đúng chỗ giúp xấp xỉ đường cong. Số nơ-ron cần thiết tùy hàm và độ chính xác mong muốn.

```mermaid
flowchart TD
    subgraph FewNeurons["4 nơ-ron ẩn"]
        A["Xấp xỉ thô"]
    end
    subgraph MoreNeurons["16 nơ-ron ẩn"]
        B["Xấp xỉ gần hơn"]
    end
    subgraph ManyNeurons["64 nơ-ron ẩn"]
        C["Khớp sát trong ví dụ"]
    end
    FewNeurons --> MoreNeurons --> ManyNeurons
```

### Ghép các mạng thành hệ lớn

Có thể nối mạng tuần tự hoặc chạy song song. Whisper dùng encoder xử lý âm thanh và decoder sinh chữ. Nhiều LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* sinh văn bản dùng decoder-only. BERT dùng encoder-only, còn T5 có encoder và decoder. Lựa chọn kiến trúc tác động tới cách hệ thống xử lý dữ liệu.

![Dùng quy ước vector cột. Mỗi tầng nhân W với vector từ tầng trước, cộng b và áp dụng sigmoid theo phần tử.](assets/mlp-forward.png)

*Dùng quy ước vector cột. Mỗi tầng nhân W với vector từ tầng trước, cộng b và áp dụng sigmoid theo phần tử.*

## Thực hành

Bản thực hành dùng Python thuần và tự viết các phép toán ma trận.

### Bước 1. Hàm kích hoạt sigmoid

```python
import math

def sigmoid(x):
    x = max(-500.0, min(500.0, x))
    return 1.0 / (1.0 + math.exp(-x))
```

Chặn đầu vào vào đoạn [-500, 500] để tránh tràn số. `math.exp(500)` hữu hạn, trong khi `math.exp(1000)` có thể ném `OverflowError` trong Python.

### Bước 2. Lớp Layer

Phép nhân ma trận chiếm phần lớn phép tính trong nhiều tầng mạng và cơ chế attention. Một tầng tuyến tính nhân vector đầu vào với ma trận trọng số rồi cộng vector độ lệch, $y=Wx+b$.

Mỗi tầng giữ một ma trận trọng số và một vector độ lệch. Phương thức forward nhận vector rồi trả đầu ra sau kích hoạt.

```python
class Layer:
    def __init__(self, n_inputs, n_neurons, weights=None, biases=None):
        if weights is not None:
            self.weights = weights
        else:
            import random
            self.weights = [
                [random.uniform(-1, 1) for _ in range(n_inputs)]
                for _ in range(n_neurons)
            ]
        if biases is not None:
            self.biases = biases
        else:
            self.biases = [0.0] * n_neurons

    def forward(self, inputs):
        self.last_input = inputs
        self.last_output = []
        for neuron_idx in range(len(self.weights)):
            z = sum(
                w * x for w, x in zip(self.weights[neuron_idx], inputs)
            )
            z += self.biases[neuron_idx]
            self.last_output.append(sigmoid(z))
        return self.last_output
```

Ma trận có dạng `(n_neurons, n_inputs)`. Mỗi hàng giữ trọng số của một nơ-ron trên mọi đầu vào. Forward lặp qua từng hàng để tính tổng có trọng số, cộng độ lệch, chạy sigmoid và thu các kết quả.

### Bước 3. Lớp Network

Mạng chứa danh sách các tầng. Lượt truyền xuôi đưa đầu ra tầng $k $ vào tầng $ k+1$.

```python
class Network:
    def __init__(self, layers):
        self.layers = layers

    def forward(self, inputs):
        current = inputs
        for layer in self.layers:
            current = layer.forward(current)
        return current
```

Chỉ cần vài dòng nối tầng. Dữ liệu đi qua từng tầng rồi trở thành đầu ra của mạng.

### Bước 4. Đặt trọng số để giải XOR

Bài 01 ghép OR, NAND và AND để giải XOR. Hãy dựng lại với `Layer` và `Network` theo kiến trúc 2–2–1, gồm hai đầu vào, hai nơ-ron ẩn và một đầu ra.

```python
hidden = Layer(
    n_inputs=2,
    n_neurons=2,
    weights=[[20.0, 20.0], [-20.0, -20.0]],
    biases=[-10.0, 30.0],
)

output = Layer(
    n_inputs=2,
    n_neurons=1,
    weights=[[20.0, 20.0]],
    biases=[-30.0],
)

xor_net = Network([hidden, output])

xor_data = [
    ([0, 0], 0),
    ([0, 1], 1),
    ([1, 0], 1),
    ([1, 1], 0),
]

for inputs, expected in xor_data:
    result = xor_net.forward(inputs)
    predicted = 1 if result[0] >= 0.5 else 0
    print(f"  {inputs} -> {result[0]:.6f} (rounded: {predicted}, expected: {expected})")
```

Các trọng số lớn như 20 và −20 làm sigmoid gần giống hàm bậc thang. Nơ-ron ẩn đầu mô phỏng OR, nơ-ron thứ hai mô phỏng NAND và nơ-ron đầu ra ghép hai kết quả theo AND.

### Bước 5. Phân loại điểm trong và ngoài đường tròn

Xét các điểm 2D so với đường tròn bán kính 0.5 tâm ở gốc tọa độ. Ranh giới cong này vượt quá khả năng của một perceptron.

```python
import random
import math

random.seed(42)

data = []
for _ in range(200):
    x = random.uniform(-1, 1)
    y = random.uniform(-1, 1)
    label = 1 if (x * x + y * y) < 0.25 else 0
    data.append(([x, y], label))

circle_net = Network([
    Layer(n_inputs=2, n_neurons=8),
    Layer(n_inputs=8, n_neurons=1),
])
```

Khi trọng số ngẫu nhiên, mô hình có thể phân loại kém dù lượt truyền xuôi vẫn chạy đúng. Bài 03 dùng lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))* để học trọng số.

```python
correct = 0
for inputs, expected in data:
    result = circle_net.forward(inputs)
    predicted = 1 if result[0] >= 0.5 else 0
    if predicted == expected:
        correct += 1

print(f"Accuracy with random weights: {correct}/{len(data)} ({100*correct/len(data):.1f}%)")
```

Kết quả ngẫu nhiên đôi khi còn kém mốc luôn đoán lớp đa số. Khi được huấn luyện, mạng có tám nơ-ron ẩn có thể xấp xỉ biên dùng để phân biệt hai vùng.

## Áp dụng

Trong PyTorch, có thể xây mạng trên bằng vài dòng.

```python
import torch
import torch.nn as nn

model = nn.Sequential(
    nn.Linear(2, 8),
    nn.Sigmoid(),
    nn.Linear(8, 1),
    nn.Sigmoid(),
)

x = torch.tensor([[0.0, 0.0], [0.0, 1.0], [1.0, 0.0], [1.0, 1.0]])
output = model(x)
print(output)
```

`nn.Linear(2, 8)` tương ứng tầng có trọng số dạng (8, 2) và độ lệch dạng (8,). `nn.Sigmoid()` áp dụng sigmoid theo phần tử. `nn.Sequential` gọi các tầng lần lượt như lớp Network tự viết.

PyTorch cung cấp GPU, xử lý theo batch *(chú thích: nhóm mẫu xử lý cùng lúc)* và vi phân tự động để tính gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*. Quy luật truyền xuôi qua các tầng vẫn giống bản tự viết.

## Đầu ra của bài

Bài tạo một prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* tái sử dụng để thiết kế kiến trúc mạng.

- `outputs/prompt-network-architect.md`

Có thể dùng để cân nhắc số tầng, số nơ-ron mỗi tầng và hàm kích hoạt theo bài toán.

## Bài tập

1. Dựng mạng 2–4–2–1 với hai tầng ẩn. Chạy truyền xuôi trên XOR với trọng số ngẫu nhiên. In đầu ra trung gian để nhìn cách biểu diễn biến đổi qua từng tầng.

2. Đổi số nơ-ron ẩn của bộ phân loại đường tròn từ 8 thành 2, rồi 32. Chạy với trọng số ngẫu nhiên mỗi lần. Khoảng giá trị hoặc phân phối của đầu ra thay đổi thế nào? Vì sao?
3. Viết `count_parameters` của lớp Network để đếm mọi trọng số và độ lệch có thể học. Thử trên mạng 784–256–128–10 cho MNIST và ghi tổng số.

4. Dựng lượt truyền xuôi cho mạng 3–4–4–2. Đưa vào ba giá trị màu RGB đã đưa về [0,1] rồi quan sát hai đầu ra. Đây là ví dụ kiến trúc phân loại màu thành hai lớp.
5. Thay sigmoid bằng hàm “bậc thang rò” trả `0.01 * z` khi `z < 0`, còn lại trả `1.0`. Dùng lại trọng số XOR ở bước 4 để thử. Mạng còn phân loại đúng không? Vì sao thường chọn sigmoid trơn thay vì ngưỡng cứng khi học bằng gradient?

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Truyền xuôi | Chạy mô hình | Liên tiếp nhân trọng số, cộng độ lệch và kích hoạt để tạo đầu ra. |
| Tầng ẩn | Phần giữa | Tầng có giá trị trung gian không được quan sát trực tiếp trong dữ liệu. |
| Mạng nhiều tầng | Nơ-ron theo tầng | Đầu ra một tầng là đầu vào của tầng kế. |
| Hàm kích hoạt | Đưa tính phi tuyến vào | Áp dụng sau phép tuyến tính để có thể biểu diễn ranh giới cong. |
| Sigmoid | Đường chữ S | $\sigma(z)=1/(1+e^{-z})$ đưa số thực vào $(0,1)$ và khả vi khắp nơi. |
| Ma trận trọng số | Tham số kết nối | Ma trận $W$ có số hàng theo tầng hiện tại và số cột theo tầng trước. |
| Vector độ lệch | Thành phần dịch | Vector cộng sau phép nhân ma trận, có thể cho đầu ra khác 0 ngay khi đầu vào bằng 0. |
| Xấp xỉ phổ quát | Khả năng biểu diễn | Mạng một tầng ẩn đủ rộng có thể xấp xỉ hàm liên tục trong điều kiện của định lý. Độ rộng cần thiết có thể rất lớn. |
| Phép biến đổi tuyến tính trong tầng | Bước nhân ma trận và cộng độ lệch | $z=Wx+b $ tạo biểu diễn mới trước kích hoạt. Khi $ b$ khác 0, đây là phép affine. |
| Ranh giới quyết định | Nơi mô hình đổi lớp | Bề mặt đầu vào tại đó đầu ra vừa vượt ngưỡng phân loại. |

## Đọc thêm
- Michael Nielsen, chương 1–2, giải thích cấu trúc mạng và truyền xuôi có trực quan tương tác. [Michael Nielsen, "Neural Networks and Deep Learning", Chapter 1-2](http://neuralnetworksanddeeplearning.com/)
- Cybenko, "Approximation by Superpositions of a Sigmoidal Function" (1989) · Bài báo gốc của Cybenko (1989) về xấp xỉ bằng tổ hợp hàm sigmoid.
- Video 3Blue1Brown minh họa tầng, trọng số và đường đi của giá trị. [3Blue1Brown, "But what is a neural network?"](https://www.youtube.com/watch?v=aircAruvnKk)
- Giáo trình Deep Learning, chương 6, trình bày mạng truyền xuôi nhiều tầng. [Goodfellow, Bengio, Courville, "Deep Learning", Chapter 6](https://www.deeplearningbook.org/)

---

[← Bài trước](/topics/ai-engineering/sections/deep-learning-core/lessons/the-perceptron) · [Mục lục Phase 03](/topics/ai-engineering/sections/deep-learning-core) · [Bài sau →](/topics/ai-engineering/sections/deep-learning-core/lessons/backpropagation)
