---
schema: 1
id: loss-functions
legacyId: phase-03-deep-learning-core/05-loss-functions
title: Hàm mất mát
order: 5
numLabel: "05"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 03, bài 04 về hàm kích hoạt.
summary: Hàm mất mát biến chênh lệch giữa dự đoán và đáp án thành một con số để
  tối ưu. Khi chọn hàm, hãy xem mô hình sẽ được khuyến khích dự đoán theo cách
  nào.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/03-deep-learning-core/05-loss-functions/docs/en.md
---

## Mục tiêu học tập

- Tự viết MSE, binary cross-entropy, categorical cross-entropy và loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* đối chiếu InfoNCE cùng các gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*.
- Minh họa mốc dự đoán 0.5 cho mọi mẫu và giải thích vì sao MSE kết hợp sigmoid có thể học chậm khi dùng để phân loại.
- Áp dụng làm trơn nhãn lên cross-entropy để giảm dự đoán quá tự tin.
- Chọn loss cho hồi quy, phân loại nhị phân, phân loại nhiều lớp và học embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*.

## Vấn đề

Với hai lớp cân bằng, một mô hình chỉ được phép trả hằng số sẽ tối thiểu hóa MSE bằng 0.5. Kết quả này giúp minh họa vì sao loss thấp hơn chưa nói hết khả năng tách lớp.
Bộ tối ưu dùng gradient của hàm mất mát *(chú thích: con số đo dự đoán sai bao nhiêu (loss))* để điều chỉnh trọng số. Accuracy, F1 và các chỉ số báo cáo có thể đo những điều khác. Nếu loss không phù hợp, mô hình có thể tối ưu một cách không giải quyết nhu cầu thực tế.
Với nhãn 0 và 1 cân bằng, luôn dự đoán 0.5 cho MSE trung bình là 0.25. Đây là mức tốt nhất trong các dự đoán hằng nhưng không phân biệt được hai lớp. Nếu dữ liệu có tín hiệu và mô hình học được tín hiệu đó, MSE có thể giảm thêm.
Cross-entropy cho thấy mức phạt dựa trên xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* đúng. Với lớp dương, $-\log(0.5)\approx0.693 $, còn $-\log(0.99)\approx0.01$. Gradient khi kết hợp với logit là một lý do phương pháp này thường hữu ích cho phân loại.
Trong học tự giám sát, không nhất thiết có nhãn lớp do người đánh. Loss đối chiếu tự định nghĩa mẫu nào nên gần và mẫu nào nên xa. Nếu mục tiêu chỉ kéo mọi cặp lại gần mà thiếu cơ chế chống suy biến, mô hình có thể đưa mọi đầu vào về cùng một embedding. Với một mục tiêu suy biến chỉ kéo các mẫu lại gần nhau, nghiệm này có thể cho loss bằng 0 dù embedding mất khả năng phân biệt.

## Khái niệm

### Sai số bình phương trung bình (MSE)

Một lựa chọn phổ biến cho hồi quy. Bình phương chênh giữa dự đoán và đích rồi lấy trung bình theo mẫu.

$$
\text{MSE} = \frac{1}{n} \sum (y_{\text{pred}} - y_{\text{true}})^2
$$

Bình phương phạt lỗi theo cấp hai. Lỗi 2 bị phạt gấp bốn lỗi 1, và lỗi 10 gấp một trăm. Bởi vậy giá trị ngoại lệ có thể chi phối.
Ví dụ, mô hình giá nhà sai 10.000 USD với đa số căn và sai 200.000 USD với một biệt thự. Lỗi ở biệt thự tạo ảnh hưởng rất lớn lên MSE, có thể làm giảm chất lượng ở 99 căn còn lại.

Đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)* MSE theo dự đoán có dạng dưới đây.

$$
\frac{\partial \text{MSE}}{\partial y_{\text{pred}}} = \frac{2}{n} (y_{\text{pred}} - y_{\text{true}})
$$

Gradient tỉ lệ với lỗi. Điều này hữu ích khi hồi quy cần sửa lỗi lớn mạnh hơn. Với sigmoid trong phân loại, phải xét thêm độ bão hòa khiến gradient theo logit có thể rất nhỏ.

### Hàm mất mát cross-entropy

Loss phân loại xuất phát từ lý thuyết thông tin. Nó đo chi phí gán cho phân phối thật khi dùng phân phối dự đoán. Cross-entropy bằng entropy của phân phối thật cộng độ phân kỳ KL.

**Cross-entropy nhị phân (BCE)**

$$
\text{BCE} = -\left(y \log(p) + (1 - y) \log(1 - p)\right)
$$

$y $ là nhãn 0 hoặc 1, $ p$ là xác suất dự đoán lớp 1.
Với $y=1 $, dự đoán $ p=0.99 $ cho loss khoảng 0.01, còn $ p=0.01$ cho loss khoảng 4.6. Chênh gần 460 lần cho thấy dự đoán sai mà tự tin bị phạt mạnh.

Đạo hàm theo xác suất có dạng sau.

$$
\frac{\partial \text{BCE}}{\partial p} = -\frac{y}{p} + \frac{1-y}{1-p}
$$

Khi $y=1 $ và $ p $ tiến tới 0, đạo hàm theo $ p $ là $-1/p $ và tiến về âm vô hạn. Khi $ p $ gần 1, loss đã rất nhỏ. Lưu ý gradient theo logit khi ghép sigmoid là $ p-y$, nên tiến về 0 khi dự đoán đúng và chắc chắn.

**Cross-entropy đa lớp**

Dùng cho phân loại nhiều lớp với nhãn one-hot.

$$
\text{CCE} = -\sum_i y_i \log(p_i)
$$

Chỉ lớp thật đóng góp vào mất mát vì mọi $y_i$ khác đều bằng 0. Với mười lớp, gán 0.1 cho lớp đúng cho loss khoảng 2.3, còn gán 0.9 cho loss khoảng 0.105.

### Vì sao MSE có thể bất lợi trong phân loại?

```mermaid
flowchart TD
    subgraph "MSE cho phân loại"
        P1["Dự đoán p = 0.5 cho lớp đúng, MSE = 0.25"]
        P2["Dự đoán p = 0.9 cho lớp đúng, MSE = 0.01"]
        P3["Dự đoán p = 0.1 cho lớp đúng, MSE = 0.81"]
    end
    subgraph "Cross-entropy cho phân loại"
        C1["Dự đoán p = 0.5, CE = 0.693"]
        C2["Dự đoán p = 0.9, CE = 0.105"]
        C3["Dự đoán p = 0.1, CE = 2.303"]
    end
    P3 -->|"Với sigmoid, đạo hàm theo logit nhỏ khi bão hòa"| Slow["Sửa chậm"]
    C3 -->|"Với sigmoid, đạo hàm theo logit p − y còn lớn khi dự đoán rất sai"| Fast["Tín hiệu sửa mạnh hơn"]
```

Khi sigmoid bão hòa gần 0 hoặc 1, đạo hàm MSE theo logit bị nhân thêm thừa số sigmoid nhỏ. Với BCE và sigmoid, quy tắc dây chuyền rút gọn thành $p-y$. Nhờ vậy một dự đoán tự tin nhưng sai vẫn nhận được tín hiệu sửa lớn hơn.

### Làm trơn nhãn

Nhãn one-hot đặt 100% cho lớp đúng và 0% cho lớp còn lại. Làm trơn thay đích cứng bằng phân phối mềm.

$$
\text{smooth\_label} = (1 - \alpha) \cdot \text{one\_hot} + \frac{\alpha}{\text{num\_classes}}
$$

Với $\alpha=0.1$ và mười lớp, [0,0,1,0,...] thành [0.01,0.01,0.91,0.01,...]. Mục tiêu của lớp đúng giảm từ 1 xuống 0.91.
Softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* chỉ tiến tới đúng 1 khi chênh lệch logits *(chú thích: vector điểm số thô trước khi qua softmax)* tiến tới vô hạn. Làm trơn có thể hạn chế quá tự tin, giữ logits ở khoảng hợp lý hơn và giúp khái quát hóa. Trong công thức đang dùng, xác suất lớp đúng là $1-\alpha+\alpha/K$, tức 0.91 trong ví dụ.

### Hàm mất mát đối chiếu

Thay vì nhãn lớp do người gán, ta xét các cặp đầu vào giống và khác nhau.

**Loss đối chiếu kiểu SimCLR (NT-Xent hay InfoNCE)**

Tạo hai bản biến đổi từ cùng ảnh bằng cắt, xoay hoặc thay màu. Hai bản là cặp dương và cần embedding gần nhau. Bản từ ảnh khác có thể tạo cặp âm.

$$
L = -\log \frac{\exp(\text{sim}(z_i, z_j) / \tau)}{\sum_k \exp(\text{sim}(z_i, z_k) / \tau)}
$$

$\text{sim}()$ là độ tương tự cosine, $ z_i,z_j $ tạo cặp dương, và $\tau$ là nhiệt độ làm phân phối điểm nhọn hay phẳng. Mẫu số chứa các ứng viên của điểm neo, gồm cặp dương và các cặp âm. Nhiệt độ thấp làm tăng tương phản giữa các điểm số.
Ví dụ, một bài toán có 256 ứng viên gồm một dương và 255 âm. Với nhiệt độ nhỏ như $\tau=0.07$, loss giống cross-entropy trên softmax độ tương tự, yêu cầu cặp dương có độ tương tự cao nhất. Số âm thực tế tùy cách dựng batch.

**Triplet loss**

Nhận điểm neo, điểm dương cùng lớp và điểm âm khác lớp.

$$
L = \max\left(0, d(\text{anchor}, \text{positive}) - d(\text{anchor}, \text{negative}) + \text{margin}\right)
$$

Biên (thường 0.2–1.0) đặt chênh lệch tối thiểu giữa khoảng cách âm và dương. Khi âm đã đủ xa thì loss bằng 0. Vì thế cần chọn bộ ba phù hợp, chẳng hạn điểm âm khó nằm khá gần điểm neo.

### Focal loss

Dùng khi có rất nhiều mẫu dễ hoặc lớp mất cân bằng. Focal loss giảm trọng số của các ví dụ có xác suất lớp đúng đã cao.

$$
\text{FL} = -\alpha (1 - p_t)^\gamma \log(p_t)
$$

$p_t $ là xác suất của lớp thật và $\gamma $ điều khiển mức tập trung. Nếu $\gamma=0 $, ta trở về cross-entropy thường. Với $\gamma=2$, có các mức sau.
- Mẫu dễ với $p_t=0.9 $ có hệ số $(0.1)^2=0.01$.
- Mẫu khó với $p_t=0.1 $ có hệ số $(0.9)^2=0.81$.

Lin và cộng sự giới thiệu focal loss cho phát hiện vật thể. Khi gần như mọi vùng đề xuất là nền dễ nhận ra, giảm trọng số của chúng để mạng tập trung hơn vào các vùng khó và ít gặp.

### Sơ đồ chọn hàm mất mát

```mermaid
flowchart TD
    Start["Bạn đang làm bài toán gì?"] --> Reg{"Hồi quy"}
    Start --> Cls{"Phân loại"}
    Start --> Emb{"Học embedding"}

    Reg -->|"So sánh"| Outliers{"Độ nhạy với ngoại lệ?"}
    Outliers -->|"Muốn phạt mạnh ngoại lệ"| MSE["Dùng MSE"]
    Outliers -->|"Muốn bền trước ngoại lệ"| MAE["Dùng MAE hoặc Huber"]
    Cls -->|"Nhị phân"| BCE["Dùng BCE"]
    Cls -->|"Nhiều lớp"| CCE["Dùng cross-entropy nhiều lớp"]
    Cls -->|"Mất cân bằng"| FL["Cân nhắc focal loss"]
    CCE -->|"Mô hình quá tự tin"| LS["Thử làm mềm nhãn"]

    Emb -->|"Dữ liệu theo cặp"| CL["Dùng contrastive loss"]
    Emb -->|"Dữ liệu theo bộ ba"| TL["Dùng triplet loss"]
    Emb -->|"Tự giám sát với batch lớn"| NCE["Cân nhắc InfoNCE"]
```

### Hình dạng bề mặt mất mát

```mermaid
flowchart TD
    subgraph "Đặc tính của hàm mất mát"
        MSE_S["MSE phạt sai số lớn theo bình phương"]
        CE_S["Cross-entropy phạt mạnh khi xác suất của lớp đúng gần 0"]
        CL_S["Contrastive phụ thuộc vào mẫu trong batch và nhiệt độ"]
    end
    MSE_S -->|"Thường dùng cho"| Reg2["Hồi quy"]
    CE_S -->|"Thường dùng cho"| Cls2["Phân loại"]
    CL_S -->|"Thường dùng cho"| Emb2["Học biểu diễn"]
```

![Với nhãn đúng bằng 1 và logit rất âm, BCE + sigmoid vẫn có gradient lớn theo logit, còn MSE + sigmoid bị giảm bởi đạo hàm sigmoid.](assets/cross-entropy-loss.png)

*Với nhãn đúng bằng 1 và logit rất âm, BCE + sigmoid vẫn có gradient lớn theo logit, còn MSE + sigmoid bị giảm bởi đạo hàm sigmoid.*

## Thực hành

### Bước 1. MSE và gradient

```python
def mse(predictions, targets):
    n = len(predictions)
    total = 0.0
    for p, t in zip(predictions, targets):
        total += (p - t) ** 2
    return total / n

def mse_gradient(predictions, targets):
    n = len(predictions)
    grads = []
    for p, t in zip(predictions, targets):
        grads.append(2.0 * (p - t) / n)
    return grads
```

### Bước 2. Cross-entropy nhị phân

$\log(0)=-\infty$. Nếu mô hình trả 0 cho mẫu dương, phép tính trực tiếp gây mất ổn định. Mã minh họa chặn xác suất tránh hai biên.

```python
import math

def binary_cross_entropy(predictions, targets, eps=1e-15):
    n = len(predictions)
    total = 0.0
    for p, t in zip(predictions, targets):
        p_clipped = max(eps, min(1 - eps, p))
        total += -(t * math.log(p_clipped) + (1 - t) * math.log(1 - p_clipped))
    return total / n

def bce_gradient(predictions, targets, eps=1e-15):
    grads = []
    for p, t in zip(predictions, targets):
        p_clipped = max(eps, min(1 - eps, p))
        grads.append(-(t / p_clipped) + (1 - t) / (1 - p_clipped))
    return grads
```

### Bước 3. Cross-entropy đa lớp với softmax

Chuyển logits thành xác suất bằng softmax rồi tính cross-entropy theo nhãn one-hot.

```python
def softmax(logits):
    max_val = max(logits)
    exps = [math.exp(x - max_val) for x in logits]
    total = sum(exps)
    return [e / total for e in exps]

def categorical_cross_entropy(logits, target_index, eps=1e-15):
    probs = softmax(logits)
    p = max(eps, probs[target_index])
    return -math.log(p)

def cce_gradient(logits, target_index):
    probs = softmax(logits)
    grads = list(probs)
    grads[target_index] -= 1.0
    return grads
```

Gradient theo mỗi logit là xác suất dự đoán trừ thành phần nhãn. Với lớp thật trừ 1, với các lớp khác trừ 0. Dạng đơn giản này là một lý do hai phép thường đi cùng nhau.

### Bước 4. Làm trơn nhãn

```python
def label_smoothed_cce(logits, target_index, num_classes, alpha=0.1, eps=1e-15):
    probs = softmax(logits)
    loss = 0.0
    for i in range(num_classes):
        if i == target_index:
            smooth_target = 1.0 - alpha + alpha / num_classes
        else:
            smooth_target = alpha / num_classes
        p = max(eps, probs[i])
        loss += -smooth_target * math.log(p)
    return loss
```

### Bước 5. Tự viết loss đối chiếu dạng InfoNCE đơn giản

```python
def cosine_similarity(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(x * x for x in b))
    if norm_a < 1e-10 or norm_b < 1e-10:
        return 0.0
    return dot / (norm_a * norm_b)

def contrastive_loss(anchor, positive, negatives, temperature=0.07):
    sim_pos = cosine_similarity(anchor, positive) / temperature
    sim_negs = [cosine_similarity(anchor, neg) / temperature for neg in negatives]

    max_sim = max(sim_pos, max(sim_negs)) if sim_negs else sim_pos
    exp_pos = math.exp(sim_pos - max_sim)
    exp_negs = [math.exp(s - max_sim) for s in sim_negs]
    total_exp = exp_pos + sum(exp_negs)

    return -math.log(max(1e-15, exp_pos / total_exp))
```

### Bước 6. So MSE và cross-entropy cho phân loại

Giữ cùng mạng và tập hình tròn của bài 04. Huấn luyện với hai loss rồi quan sát tốc độ hội tụ.

```python
import random

def sigmoid(x):
    x = max(-500, min(500, x))
    return 1.0 / (1.0 + math.exp(-x))

def make_circle_data(n=200, seed=42):
    random.seed(seed)
    data = []
    for _ in range(n):
        x = random.uniform(-2, 2)
        y = random.uniform(-2, 2)
        label = 1.0 if x * x + y * y < 1.5 else 0.0
        data.append(([x, y], label))
    return data


class LossComparisonNetwork:
    def __init__(self, loss_type="bce", hidden_size=8, lr=0.1):
        random.seed(0)
        self.loss_type = loss_type
        self.lr = lr
        self.hidden_size = hidden_size

        self.w1 = [[random.gauss(0, 0.5) for _ in range(2)] for _ in range(hidden_size)]
        self.b1 = [0.0] * hidden_size
        self.w2 = [random.gauss(0, 0.5) for _ in range(hidden_size)]
        self.b2 = 0.0

    def forward(self, x):
        self.x = x
        self.z1 = []
        self.h = []
        for i in range(self.hidden_size):
            z = self.w1[i][0] * x[0] + self.w1[i][1] * x[1] + self.b1[i]
            self.z1.append(z)
            self.h.append(max(0.0, z))

        self.z2 = sum(self.w2[i] * self.h[i] for i in range(self.hidden_size)) + self.b2
        self.out = sigmoid(self.z2)
        return self.out

    def backward(self, target):
        if self.loss_type == "mse":
            d_loss = 2.0 * (self.out - target)
        else:
            eps = 1e-15
            p = max(eps, min(1 - eps, self.out))
            d_loss = -(target / p) + (1 - target) / (1 - p)

        d_sigmoid = self.out * (1 - self.out)
        d_out = d_loss * d_sigmoid

        for i in range(self.hidden_size):
            d_relu = 1.0 if self.z1[i] > 0 else 0.0
            d_h = d_out * self.w2[i] * d_relu
            self.w2[i] -= self.lr * d_out * self.h[i]
            for j in range(2):
                self.w1[i][j] -= self.lr * d_h * self.x[j]
            self.b1[i] -= self.lr * d_h
        self.b2 -= self.lr * d_out

    def compute_loss(self, pred, target):
        if self.loss_type == "mse":
            return (pred - target) ** 2
        else:
            eps = 1e-15
            p = max(eps, min(1 - eps, pred))
            return -(target * math.log(p) + (1 - target) * math.log(1 - p))

    def train(self, data, epochs=200):
        losses = []
        for epoch in range(epochs):
            total_loss = 0.0
            correct = 0
            for x, y in data:
                pred = self.forward(x)
                self.backward(y)
                total_loss += self.compute_loss(pred, y)
                if (pred >= 0.5) == (y >= 0.5):
                    correct += 1
            avg_loss = total_loss / len(data)
            accuracy = correct / len(data) * 100
            losses.append((avg_loss, accuracy))
            if epoch % 50 == 0 or epoch == epochs - 1:
                print(f"    Epoch {epoch:3d}: loss={avg_loss:.4f}, accuracy={accuracy:.1f}%")
        return losses
```

## Áp dụng

PyTorch có các loss chuẩn với phép tính ổn định số.

```python
import torch
import torch.nn as nn
import torch.nn.functional as F

predictions = torch.tensor([0.9, 0.1, 0.7], requires_grad=True)
targets = torch.tensor([1.0, 0.0, 1.0])

mse_loss = F.mse_loss(predictions, targets)
bce_loss = F.binary_cross_entropy(predictions, targets)

logits = torch.randn(4, 10)
labels = torch.tensor([3, 7, 1, 9])
ce_loss = F.cross_entropy(logits, labels)
ce_smooth = F.cross_entropy(logits, labels, label_smoothing=0.1)
```

`F.cross_entropy` nhận logits và kết hợp log-softmax với negative log likelihood. Nếu tính softmax rồi lấy log riêng, giá trị cực nhỏ có thể bị làm tròn về 0. `F.nll_loss` phù hợp khi đầu vào đã là log xác suất.
Học đối chiếu có thể dùng mã tự viết hoặc thư viện như `lightly` và `pytorch-metric-learning`. Cốt lõi vẫn là tính độ tương tự từng cặp, tạo softmax và chạy lan truyền ngược.

## Đầu ra của bài

Đầu ra của bài này gồm
- `outputs/prompt-loss-function-selector.md` giúp chọn loss.
- `outputs/prompt-loss-debugger.md` giúp chẩn đoán đường loss bất thường.

## Bài tập

1. Viết Huber loss, cùng họ với smooth L1, có vùng bậc hai khi sai số nhỏ và vùng tuyến tính khi sai số lớn. Thêm nhiễu ngẫu nhiên vào 5% giá trị đích huấn luyện để tạo điểm ngoại lệ, rồi huấn luyện mạng hồi quy $y=\sin(x)$ bằng MSE và bằng Huber. So sánh sai số kiểm thử cuối cùng.

2. Thêm focal loss cho phân loại nhị phân 90% lớp 0 và 10% lớp 1. So recall lớp thiểu số của BCE và focal loss với $\gamma=2$ sau 200 epoch.
3. Viết triplet loss dùng mẫu âm semi-hard. Sinh embedding 2D cho năm lớp. Với mỗi neo, tìm âm khó nhất vẫn xa hơn dương và so hội tụ với cách rút bộ ba ngẫu nhiên.

4. Lặp lại thí nghiệm MSE và cross-entropy, đồng thời theo dõi độ lớn gradient của từng tầng. Vẽ chuẩn gradient trung bình theo epoch. Kiểm tra xem cross-entropy có cho gradient lớn hơn trong các epoch đầu, khi dự đoán của mô hình còn bất định nhất, hay không.
5. Tự viết KL divergence. Với nhãn one-hot, kiểm tra xem tối thiểu hóa $\mathrm{KL}(\text{true}\Vert\text{predicted})$ có cho cùng gradient như cross-entropy hay không. Sau đó thử đích mềm lấy từ softmax của mô hình giáo viên trong chưng cất tri thức.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Hàm mất mát | Đo mức sai | Ánh xạ dự đoán và đích thành số vô hướng mà bộ tối ưu giảm. |
| MSE | Trung bình lỗi bình phương | Phạt lỗi lớn theo cấp hai. |
| Cross-entropy | So xác suất dự đoán với đích | Lấy kỳ vọng của $-\log(p)$ theo phân phối đích. |
| BCE | Cross-entropy nhị phân | $-(y\log(p)+(1-y)\log(1-p))$. |
| Làm trơn nhãn | Dùng đích mềm | Phân một phần xác suất cho các lớp khác để giảm quá tự tin. |
| Loss đối chiếu | Kéo gần và đẩy xa | Học embedding sao cho cặp tương tự gần nhau hơn cặp khác. |
| InfoNCE | Phân loại trên độ tương tự | Cross-entropy trên các điểm tương tự sau khi chia nhiệt độ. |
| Focal loss | Giảm ảnh hưởng mẫu dễ | Nhân cross-entropy với $(1-p_t)^\gamma$. |
| Triplet loss | Neo, dương, âm | Yêu cầu khoảng cách từ neo đến âm lớn hơn đến dương ít nhất một biên. |
| Nhiệt độ | Chỉnh độ nhọn | Số chia logits hay độ tương tự trước softmax. Giá trị nhỏ tạo phân phối nhọn hơn. |

## Đọc thêm
- Lin et al., "Focal Loss for Dense Object Detection" (2017) · Bài báo RetinaNet giới thiệu focal loss cho phát hiện vật thể mất cân bằng.
- Chen et al., "A Simple Framework for Contrastive Learning of Visual Representations" (SimCLR, 2020) · Bài báo SimCLR trình bày học đối chiếu với NT-Xent.
- Szegedy et al., "Rethinking the Inception Architecture" (2016) · Bài báo về Inception giới thiệu làm trơn nhãn như một kỹ thuật chính quy hóa.
- Hinton et al., "Distilling the Knowledge in a Neural Network" (2015) · Bài báo về chưng cất tri thức qua xác suất mềm của mô hình giáo viên.

---

[← Bài trước](/topics/ai-engineering/sections/deep-learning-core/lessons/activation-functions) · [Mục lục Phase 03](/topics/ai-engineering/sections/deep-learning-core) · [Bài sau →](/topics/ai-engineering/sections/deep-learning-core/lessons/optimizers)
