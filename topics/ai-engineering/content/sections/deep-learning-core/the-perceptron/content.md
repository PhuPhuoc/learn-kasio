---
schema: 1
id: the-perceptron
legacyId: phase-03-deep-learning-core/01-the-perceptron
title: Perceptron
order: 1
numLabel: "01"
durationMin: 60
type: Thực hành
language: Python
prereq: Phase 01, bài Trực giác đại số tuyến tính.
summary: Perceptron là đơn vị cơ bản của mạng nơ-ron. Bên trong nó là các trọng
  số, một độ lệch và một quy tắc ra quyết định.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/03-deep-learning-core/01-the-perceptron/docs/en.md
---

## Mục tiêu học tập

- Tự viết perceptron bằng Python, gồm quy tắc cập nhật trọng số và hàm kích hoạt bậc thang.
- Giải thích vì sao một perceptron chỉ giải được bài toán tách tuyến tính và minh họa thất bại với XOR.
- Ghép các cổng OR, NAND và AND thành mạng perceptron nhiều tầng để giải XOR.
- Huấn luyện mạng hai tầng dùng sigmoid và lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))* để tự học XOR.

## Vấn đề

Bạn đã biết vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)*, tích vô hướng và cách ma trận *(chú thích: bảng số xếp theo hàng và cột)* biến đổi đầu vào thành đầu ra. Vậy máy học cách chọn phép biến đổi đó như thế nào?

Perceptron là mô hình học rất đơn giản. Nó nhân đầu vào với trọng số, cộng độ lệch, đưa ra quyết định nhị phân rồi điều chỉnh các tham số. Mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* nhiều tầng phát triển từ ý tưởng này.
Hiểu perceptron giúp bạn thấy chữ “học” trong code nghĩa là gì. Ta điều chỉnh các con số để đầu ra khớp với dữ liệu.

## Khái niệm

### Một nơ-ron, một quyết định

Perceptron nhận $n$ đầu vào. Nó nhân từng đầu vào với trọng số tương ứng, cộng các tích và độ lệch rồi đưa tổng qua hàm kích hoạt.

```mermaid
flowchart TD
    x1["x₁"] -- "w₁" --> sum["Σ(wᵢxᵢ) + b"]
    x2["x₂"] -- "w₂" --> sum
    x3["x₃"] -- "w₃" --> sum
    bias["Độ lệch"] --> sum
    sum --> step["Hàm bước trên z"]
    step --> out["Đầu ra 0 hoặc 1"]
```

Hàm bậc thang trả 1 nếu tổng có trọng số cộng độ lệch $\ge 0$, và trả 0 nếu nhỏ hơn 0.

$$
\text{step}(z) = \begin{cases} 1 & \text{khi } z \ge 0 \\ 0 & \text{khi } z < 0 \end{cases}
$$

Đây là bộ phân loại tuyến tính. Trọng số và độ lệch xác định đường thẳng, hay siêu phẳng trong nhiều chiều, chia không gian đầu vào thành hai vùng.

### Ranh giới quyết định

Với hai đầu vào, perceptron vẽ một đường thẳng trên mặt phẳng.

Phương trình của đường thẳng là $w_1x_1+w_2x_2+b=0$.

Một phía cho đầu ra 0, phía còn lại cho đầu ra 1. Huấn luyện thay đổi vị trí và hướng của đường để tách hai lớp.

### Quy tắc học

Quy tắc cập nhật của perceptron được viết như sau.

```
For each training example (x, y_true):
    y_pred = predict(x)
    error = y_true - y_pred

    For each weight:
        w_i = w_i + learning_rate * error * x_i
    bias = bias + learning_rate * error
```

Khi dự đoán đúng, sai số bằng 0 nên tham số không đổi. Nếu dự đoán 0 mà nhãn là 1, ta cộng một lượng tỉ lệ với đầu vào vào mỗi trọng số. Nếu dự đoán 1 mà nhãn là 0, ta trừ lượng đó. Tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* điều khiển bước thay đổi. Với cổng logic có đầu vào 0 hoặc 1, trọng số tương ứng tăng hoặc giảm theo dấu sai số.

### Bài toán XOR

Xem các cổng logic dưới đây để thấy giới hạn của mô hình.

| $x_1 $ | $ x_2$ | AND | OR | XOR |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |
| 0 | 1 | 0 | 1 | 1 |
| 1 | 0 | 0 | 1 | 1 |
| 1 | 1 | 1 | 1 | 0 |

AND và OR tách tuyến tính được vì một đường có thể chia các điểm nhãn 0 và 1. Với XOR, không đường thẳng nào tách được [0,1] và [1,0] khỏi [0,0] và [1,1].

![Ở XOR, hai đoạn nối các điểm cùng lớp cắt nhau tại giữa hình vuông. Không một đường thẳng nào phân tách được hai lớp.](assets/perceptron-and-xor.png)

*Ở XOR, hai đoạn nối các điểm cùng lớp cắt nhau tại giữa hình vuông. Không một đường thẳng nào phân tách được hai lớp.*

Đây là giới hạn của kiến trúc một perceptron. Minsky và Papert phân tích giới hạn của perceptron trong công trình năm 1969. Kết quả này ảnh hưởng lớn đến hướng nghiên cứu mạng nơ-ron thời kỳ sau đó.

Cách giải là ghép nhiều perceptron thành tầng. Kết hợp các quyết định tuyến tính ở nhiều tầng có thể cho quyết định chung phi tuyến.

![Ví dụ AND với hai trọng số bằng 1 và độ lệch −1.5. Perceptron trả 1 khi x₁ + x₂ đạt ít nhất 1.5.](assets/perceptron-boundary.png)

*Ví dụ AND với hai trọng số bằng 1 và độ lệch −1.5. Perceptron trả 1 khi x₁ + x₂ đạt ít nhất 1.5.*

## Thực hành

### Bước 1. Xây dựng lớp Perceptron

```python
class Perceptron:
    def __init__(self, n_inputs, learning_rate=0.1):
        self.weights = [0.0] * n_inputs
        self.bias = 0.0
        self.lr = learning_rate

    def predict(self, inputs):
        total = sum(w * x for w, x in zip(self.weights, inputs))
        total += self.bias
        return 1 if total >= 0 else 0

    def train(self, training_data, epochs=100):
        for epoch in range(epochs):
            errors = 0
            for inputs, target in training_data:
                prediction = self.predict(inputs)
                error = target - prediction
                if error != 0:
                    errors += 1
                    for i in range(len(self.weights)):
                        self.weights[i] += self.lr * error * inputs[i]
                    self.bias += self.lr * error
            if errors == 0:
                print(f"Converged at epoch {epoch + 1}")
                return
        print(f"Did not converge after {epochs} epochs")
```

### Bước 2. Huấn luyện trên các cổng logic

```python
and_data = [
    ([0, 0], 0),
    ([0, 1], 0),
    ([1, 0], 0),
    ([1, 1], 1),
]

or_data = [
    ([0, 0], 0),
    ([0, 1], 1),
    ([1, 0], 1),
    ([1, 1], 1),
]

not_data = [
    ([0], 1),
    ([1], 0),
]

print("=== AND Gate ===")
p_and = Perceptron(2)
p_and.train(and_data)
for inputs, _ in and_data:
    print(f"  {inputs} -> {p_and.predict(inputs)}")

print("\n=== OR Gate ===")
p_or = Perceptron(2)
p_or.train(or_data)
for inputs, _ in or_data:
    print(f"  {inputs} -> {p_or.predict(inputs)}")

print("\n=== NOT Gate ===")
p_not = Perceptron(1)
p_not.train(not_data)
for inputs, _ in not_data:
    print(f"  {inputs} -> {p_not.predict(inputs)}")
```

### Bước 3. Quan sát perceptron thất bại với XOR

```python
xor_data = [
    ([0, 0], 0),
    ([0, 1], 1),
    ([1, 0], 1),
    ([1, 1], 0),
]

print("\n=== XOR Gate (single perceptron) ===")
p_xor = Perceptron(2)
p_xor.train(xor_data, epochs=1000)
for inputs, expected in xor_data:
    result = p_xor.predict(inputs)
    status = "OK" if result == expected else "WRONG"
    print(f"  {inputs} -> {result} (expected {expected}) {status}")
```

Một perceptron sẽ không hội tụ về nghiệm phân loại đúng cả bốn điểm XOR. Thí nghiệm minh họa kết quả hình học ở trên.

### Bước 4. Giải XOR bằng hai tầng

Dùng $\text{XOR}=(x_1\text{ OR }x_2)\text{ AND NOT }(x_1\text{ AND }x_2)$. Ta cần phối hợp ba perceptron.

```mermaid
flowchart TD
    x1["x₁"] --> OR["Nơ-ron OR"]
    x1 --> NAND["Nơ-ron NAND"]
    x2["x₂"] --> OR
    x2 --> NAND
    OR --> AND["Nơ-ron AND"]
    NAND --> AND
    AND --> out["Đầu ra XOR"]
```

```python
def xor_network(x1, x2):
    or_neuron = Perceptron(2)
    or_neuron.weights = [1.0, 1.0]
    or_neuron.bias = -0.5

    nand_neuron = Perceptron(2)
    nand_neuron.weights = [-1.0, -1.0]
    nand_neuron.bias = 1.5

    and_neuron = Perceptron(2)
    and_neuron.weights = [1.0, 1.0]
    and_neuron.bias = -1.5

    hidden1 = or_neuron.predict([x1, x2])
    hidden2 = nand_neuron.predict([x1, x2])
    output = and_neuron.predict([hidden1, hidden2])
    return output


print("\n=== XOR Gate (multi-layer network) ===")
for inputs, expected in xor_data:
    result = xor_network(inputs[0], inputs[1])
    print(f"  {inputs} -> {result} (expected {expected})")
```

Mạng phân loại đúng cả bốn trường hợp. Nhiều tầng biểu diễn được ranh giới mà một perceptron riêng lẻ không tạo được.

### Bước 5. Huấn luyện mạng hai tầng

Bước 4 đặt trọng số bằng tay. Cách đó khả thi với XOR nhưng bài toán thật thường chưa biết trọng số phù hợp. Hãy thay hàm bậc thang bằng sigmoid và học trọng số qua lan truyền ngược.

```python
class TwoLayerNetwork:
    def __init__(self, learning_rate=0.5):
        import random
        random.seed(0)
        self.w_hidden = [[random.uniform(-1, 1), random.uniform(-1, 1)] for _ in range(2)]
        self.b_hidden = [random.uniform(-1, 1), random.uniform(-1, 1)]
        self.w_output = [random.uniform(-1, 1), random.uniform(-1, 1)]
        self.b_output = random.uniform(-1, 1)
        self.lr = learning_rate

    def sigmoid(self, x):
        import math
        x = max(-500, min(500, x))
        return 1.0 / (1.0 + math.exp(-x))

    def forward(self, inputs):
        self.inputs = inputs
        self.hidden_outputs = []
        for i in range(2):
            z = sum(w * x for w, x in zip(self.w_hidden[i], inputs)) + self.b_hidden[i]
            self.hidden_outputs.append(self.sigmoid(z))
        z_out = sum(w * h for w, h in zip(self.w_output, self.hidden_outputs)) + self.b_output
        self.output = self.sigmoid(z_out)
        return self.output

    def train(self, training_data, epochs=10000):
        for epoch in range(epochs):
            total_error = 0
            for inputs, target in training_data:
                output = self.forward(inputs)
                error = target - output
                total_error += error ** 2

                d_output = error * output * (1 - output)

                saved_w_output = self.w_output[:]
                hidden_deltas = []
                for i in range(2):
                    h = self.hidden_outputs[i]
                    hd = d_output * saved_w_output[i] * h * (1 - h)
                    hidden_deltas.append(hd)

                for i in range(2):
                    self.w_output[i] += self.lr * d_output * self.hidden_outputs[i]
                self.b_output += self.lr * d_output

                for i in range(2):
                    for j in range(len(inputs)):
                        self.w_hidden[i][j] += self.lr * hidden_deltas[i] * inputs[j]
                    self.b_hidden[i] += self.lr * hidden_deltas[i]
```

```python
net = TwoLayerNetwork(learning_rate=2.0)
net.train(xor_data, epochs=10000)
for inputs, expected in xor_data:
    result = net.forward(inputs)
    predicted = 1 if result >= 0.5 else 0
    print(f"  {inputs} -> {result:.4f} (rounded: {predicted}, expected {expected})")
```

Có hai thay đổi. Sigmoid là hàm trơn nên tính được đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)*. Phương thức `train` truyền tín hiệu lỗi từ tầng ra về tầng ẩn và cập nhật mỗi trọng số theo ảnh hưởng của nó tới lỗi. Ví dụ thể hiện vòng lan truyền ngược chỉ trong vài chục dòng.

Đây là bước nối sang bài 03. Công thức cho `d_output` và `hidden_deltas` đến từ quy tắc dây chuyền trên đồ thị phép tính. Bài 03 sẽ suy ra chúng.

## Áp dụng

Có thể dùng lớp perceptron có sẵn trong scikit-learn.

```python
from sklearn.linear_model import Perceptron as SkPerceptron
import numpy as np

X = np.array([[0,0],[0,1],[1,0],[1,1]])
y = np.array([0, 0, 0, 1])

clf = SkPerceptron(max_iter=100, tol=1e-3)
clf.fit(X, y)
print([clf.predict([x])[0] for x in X])
```

Một vài dòng với sklearn thực hiện cùng ý tưởng như lớp `Perceptron` tự viết. Thư viện thêm kiểm tra hội tụ, hỗ trợ dữ liệu thưa và các tùy chọn của họ mô hình SGD. Vòng cốt lõi vẫn gồm tổng có trọng số, quyết định và cập nhật khi sai.

Khi mở rộng lên các mạng dùng trong thực tế, có những thay đổi sau.
- Hàm bậc thang nhường chỗ cho sigmoid, ReLU hoặc hàm kích hoạt phù hợp khác.
- Lan truyền ngược tính tín hiệu để tự học trọng số (bài 03).
- Mạng có thể sâu tới 3, 10, 100 tầng hoặc hơn.
- Mỗi tầng vẫn tạo đặc trưng mới từ đầu ra của tầng trước.

Một perceptron vẽ được một đường thẳng. Ghép nhiều tầng giúp biểu diễn ranh giới có hình dạng phức tạp hơn.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/skill-perceptron.md` hướng dẫn chọn kiến trúc một tầng hay nhiều tầng.

## Bài tập

1. Huấn luyện một perceptron cho cổng NAND. Mọi mạch logic đều có thể dựng từ NAND. Kiểm tra trọng số và độ lệch có tạo ranh giới hợp lệ không.
2. Sửa lớp Perceptron để theo dõi đường $w_1x_1+w_2x_2+b=0$ sau mỗi epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)*. In sự thay đổi đường trong khi học cổng AND.
3. Dựng perceptron có ba đầu vào, chỉ trả 1 khi ít nhất hai đầu vào bằng 1. Hàm biểu quyết đa số này có tách tuyến tính được không? Vì sao?

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Perceptron | Nơ-ron đơn giản | Bộ phân loại lấy tích vô hướng của đầu vào với trọng số, cộng độ lệch rồi áp dụng hàm bậc thang. |
| Trọng số | Mức ảnh hưởng của đầu vào | Hệ số xác định đóng góp của đầu vào vào quyết định. |
| Độ lệch (bias) | Dời ngưỡng | Hằng số dời ranh giới và có thể cho đầu ra dương ngay cả khi đầu vào bằng 0. |
| Hàm kích hoạt | Biến đổi sau tổng | Hàm bậc thang trong perceptron, hoặc sigmoid và ReLU trong mạng hiện đại. |
| Tách tuyến tính được | Chia bằng một đường | Có một siêu phẳng phân tách hai lớp hoàn hảo. |
| Bài toán XOR | Giới hạn của perceptron | Một ví dụ hàm không tách tuyến tính nên một perceptron không biểu diễn được. |
| Ranh giới quyết định | Nơi đổi nhãn | Siêu phẳng $w\cdot x+b=0$ chia không gian thành hai vùng. |
| Perceptron nhiều tầng | Ghép các tầng nơ-ron | Đầu ra của tầng trước làm đầu vào cho tầng sau. |

## Đọc thêm
- Frank Rosenblatt, "The Perceptron: A Probabilistic Model for Information Storage and Organization in the Brain" (1958) · Bài báo của Frank Rosenblatt năm 1958 về mô hình perceptron và cách nó lưu trữ, tổ chức thông tin.
- Minsky & Papert, "Perceptrons" (1969) · Sách Perceptrons của Minsky và Papert (1969) phân tích các giới hạn hình học của kiến trúc một tầng.
- Michael Nielsen, chương 1. Tài liệu miễn phí giải thích trực quan việc ghép perceptron thành mạng. [Michael Nielsen, "Neural Networks and Deep Learning", Chapter 1](http://neuralnetworksanddeeplearning.com/)

---

[Mục lục Phase 03](/topics/ai-engineering/sections/deep-learning-core) · [Bài sau →](/topics/ai-engineering/sections/deep-learning-core/lessons/multi-layer-networks)
