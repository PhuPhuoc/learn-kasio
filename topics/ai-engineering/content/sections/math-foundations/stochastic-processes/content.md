---
schema: 1
id: stochastic-processes
legacyId: phase-01-math-foundations/22-stochastic-processes
title: Quá trình ngẫu nhiên
order: 22
numLabel: "22"
durationMin: 75
type: Kiến thức
language: Python
prereq: Phase 1, bài 06-07 (xác suất , Bayes)
summary: Ngẫu nhiên có cấu trúc. Toán học đằng sau bước đi ngẫu nhiên, chuỗi
  Markov và mô hình khuếch tán.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/01-math-foundations/22-stochastic-processes/docs/en.md
---

## Mục tiêu học tập

- Mô phỏng bước đi ngẫu nhiên 1D và 2D và kiểm chứng độ lệch tăng theo $\sqrt{n}$
- Xây dựng bộ mô phỏng chuỗi Markov và tính phân phối dừng của nó bằng phân rã trị riêng
- Cài đặt Metropolis-Hastings MCMC và động lực Langevin để lấy mẫu từ phân phối đích
- Liên hệ quá trình khuếch tán xuôi với chuyển động Brown và giải thích cách quá trình ngược tạo dữ liệu

## Vấn đề

Nhiều hệ thống AI có sự ngẫu nhiên tiến triển theo thời gian. Không phải ngẫu nhiên tĩnh -- mà là ngẫu nhiên có cấu trúc, tuần tự, nơi mỗi bước phụ thuộc vào những gì đã xảy ra trước đó.

Mô hình ngôn ngữ sinh token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* từng cái một. Mỗi token phụ thuộc vào ngữ cảnh trước đó. Mô hình xuất ra một phân phối xác suất, lấy mẫu từ đó, rồi đi tiếp. Đó là một quá trình ngẫu nhiên.

Mô hình khuếch tán thêm nhiễu vào ảnh từng bước cho đến khi nó thành nhiễu tĩnh thuần. Rồi chúng đảo ngược quá trình đó, khử nhiễu từng bước cho đến khi một ảnh mới xuất hiện. Quá trình xuôi là một chuỗi Markov. Quá trình ngược là một chuỗi Markov đã học chạy ngược chiều.

Tác tử học tăng cường *(chú thích: học qua thử sai để tối đa phần thưởng)* thực hiện hành động trong môi trường. Mỗi hành động dẫn tới một trạng thái mới với xác suất nào đó. Tác tử đi theo một chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* ngẫu nhiên trong một thế giới ngẫu nhiên. Toàn bộ là một quá trình quyết định Markov.

Lấy mẫu MCMC -- xương sống của suy luận Bayes -- xây dựng một chuỗi Markov có phân phối dừng là phân phối hậu nghiệm bạn muốn lấy mẫu.

Tất cả những thứ này dựa trên bốn ý tưởng nền tảng:
1. Bước đi ngẫu nhiên -- quá trình ngẫu nhiên đơn giản nhất
2. Chuỗi Markov -- sự ngẫu nhiên có cấu trúc với một ma trận *(chú thích: bảng số xếp theo hàng và cột)* chuyển trạng thái
3. Động lực Langevin -- hạ gradient *(chú thích: lặp chỉnh tham số theo hướng giảm lỗi)* có nhiễu
4. Metropolis-Hastings -- lấy mẫu từ bất kỳ phân phối nào

## Khái niệm

### Bước đi ngẫu nhiên

Bắt đầu ở vị trí 0. Ở mỗi bước, tung một đồng xu cân bằng. Ngửa: sang phải (+1). Sấp: sang trái (-1).

Sau $n $ bước, vị trí của bạn là tổng của $ n $ giá trị $\pm 1 $ ngẫu nhiên. Vị trí kỳ vọng là 0 (bước đi không thiên lệch). Nhưng khoảng cách kỳ vọng tới gốc tăng theo $\sqrt{n}$.

Điều này phản trực giác. Bước đi là công bằng -- không có xu hướng dịch chuyển về bên nào. Nhưng theo thời gian, nó lang thang ngày càng xa vị trí xuất phát. Độ lệch chuẩn sau $n $ bước là $\sqrt{n}$.

```
Step 0:  Position = 0
Step 1:  Position = +1 or -1
Step 2:  Position = +2, 0, or -2
...
Step 100: Expected distance from origin ~ 10 (sqrt(100))
Step 10000: Expected distance from origin ~ 100 (sqrt(10000))
```

**Trong 2D**, bước đi di chuyển lên, xuống, trái hoặc phải với xác suất bằng nhau. Độ lệch chuẩn theo $\sqrt{n}$ tương tự cũng áp dụng cho khoảng cách tới gốc. Đường đi để lại một mẫu hình giống phân dạng (fractal).

**Vì sao là $\sqrt{n}$?** Mỗi bước là +1 hoặc -1 với xác suất bằng nhau. Sau $ n $ bước, vị trí là $ S_n = X_1 + X_2 + \cdots + X_n $, trong đó mỗi $ X_i $ là $\pm 1 $. Phương sai của mỗi bước là 1, và các bước độc lập, nên $\mathop{\mathrm{Var}}(S_n) = n $. Độ lệch chuẩn bằng $\sqrt{n}$. Theo định lý giới hạn trung tâm, $ S_n / \sqrt{n}$ hội tụ về phân phối chuẩn tắc.

Độ lệch theo $\sqrt{n}$ này xuất hiện khắp nơi trong ML. Nhiễu SGD có thang $ 1/\sqrt{\text{batch\_size}}$. Số chiều embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* có thang $\sqrt{d}$. Căn bậc hai là dấu hiệu đặc trưng của các phép cộng ngẫu nhiên độc lập.

**Liên hệ với chuyển động Brown.** Lấy một bước đi ngẫu nhiên với độ dài bước $1/\sqrt{n}$ và $ n $ bước trong một đơn vị thời gian. Khi $ n $ tiến tới vô cùng, bước đi hội tụ về chuyển động Brown $ B(t)$ -- một quá trình thời gian liên tục, trong đó $ B(t)$ có phân phối chuẩn với trung bình 0 và phương sai $ t$.

Chuyển động Brown là nền tảng toán học của khuếch tán. Nó mô hình hóa sự rung lắc ngẫu nhiên của các hạt trong chất lỏng, sự dao động của giá cổ phiếu, và -- quan trọng nhất -- quá trình nhiễu trong mô hình khuếch tán.

**Bài toán người đánh bạc phá sản.** Một người đi bộ ngẫu nhiên bắt đầu tại vị trí $k $, với hai biên hấp thụ tại 0 và $ N $. Xác suất chạm $ N $ trước 0 là bao nhiêu? Với bước đi công bằng: $ P(\text{chạm } N) = k/N$. Điều này đơn giản và tao nhã một cách đáng ngạc nhiên. Nó liên hệ với lý thuyết martingale -- bước đi ngẫu nhiên công bằng là một martingale (giá trị tương lai kỳ vọng = giá trị hiện tại).

### Chuỗi Markov

Một chuỗi Markov là một hệ thống chuyển đổi giữa các trạng thái theo các xác suất cố định. Tính chất then chốt: trạng thái tiếp theo chỉ phụ thuộc trạng thái hiện tại, không phụ thuộc lịch sử.

```math
P(X_{t+1} = j \mid X_t = i, X_{t-1} = \ldots) = P(X_{t+1} = j \mid X_t = i)
```

Đây là tính chất Markov. Nó có nghĩa là bạn có thể mô tả toàn bộ động lực bằng một ma trận chuyển trạng thái $P$:

```math
P[i][j] = \text{probability of going from state } i \text{ to state } j
```

Mỗi hàng của $P$ có tổng bằng 1 (bạn phải đi đâu đó).

**Ví dụ -- Thời tiết:**

```
States: Sunny (0), Rainy (1), Cloudy (2)

P = [[0.7, 0.1, 0.2],    (if sunny: 70% sunny, 10% rainy, 20% cloudy)
     [0.3, 0.4, 0.3],    (if rainy: 30% sunny, 40% rainy, 30% cloudy)
     [0.4, 0.2, 0.4]]    (if cloudy: 40% sunny, 20% rainy, 40% cloudy)
```

Bắt đầu ở bất kỳ trạng thái nào. Sau nhiều lần chuyển, phân phối trạng thái hội tụ về phân phối dừng $\pi $, thỏa $\pi P = \pi $. Đây là vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* riêng bên trái của $ P$ với trị riêng 1.

Với chuỗi thời tiết, phân phối dừng là [0.55, 0.18, 0.27] -- về lâu dài, trời nắng 55% thời gian bất kể trạng thái xuất phát.

```mermaid
graph LR
    S["Sunny"] -->|0.7| S
    S -->|0.1| R["Rainy"]
    S -->|0.2| C["Cloudy"]
    R -->|0.3| S
    R -->|0.4| R
    R -->|0.3| C
    C -->|0.4| S
    C -->|0.2| R
    C -->|0.4| C
```

**Tính phân phối dừng.** Có hai cách tiếp cận:

1. **Phương pháp lũy thừa**: nhân một phân phối ban đầu tùy ý với $P$ lặp lại nhiều lần. Sau đủ các vòng lặp, nó hội tụ.
2. **Phương pháp trị riêng**: tìm vector riêng bên trái của $P $ với trị riêng 1. Đó là vector riêng của $ P^T$ với trị riêng 1.

Cả hai cách tiếp cận đều yêu cầu chuỗi thỏa các điều kiện hội tụ.

**Điều kiện hội tụ.** Một chuỗi Markov hội tụ về một phân phối dừng duy nhất nếu nó:
- **Không khả quy (irreducible)**: mọi trạng thái đều đạt tới được từ mọi trạng thái khác
- **Không tuần hoàn (aperiodic)**: chuỗi không lặp lại theo một chu kỳ cố định

Hầu hết các chuỗi bạn gặp trong ML đều thỏa cả hai điều kiện.

**Trạng thái hấp thụ.** Một trạng thái là hấp thụ nếu khi bạn đã vào đó, bạn không bao giờ rời đi ($P[i][i] = 1$). Chuỗi Markov hấp thụ mô hình hóa các quá trình có trạng thái kết thúc -- một ván chơi kết thúc, một khách hàng rời bỏ dịch vụ, một chuỗi token chạm token kết thúc văn bản.

**Thời gian trộn.** Bao nhiêu bước cho đến khi chuỗi "gần" phân phối dừng? Về mặt hình thức, là số bước cho đến khi khoảng cách biến phân toàn phần tới phân phối dừng giảm xuống dưới một ngưỡng nào đó. Trộn nhanh = cần ít bước. Với một chuỗi thuận nghịch, khoảng cách phổ của $P$ (1 trừ độ lớn trị riêng lớn nhất khác trị riêng 1) chi phối thời gian trộn. Khoảng cách càng lớn = trộn càng nhanh.

### Liên hệ với mô hình ngôn ngữ

Sinh token trong mô hình ngôn ngữ xấp xỉ là một quá trình Markov. Với ngữ cảnh hiện tại, mô hình xuất ra một phân phối trên token tiếp theo. Nhiệt độ điều khiển độ sắc:

```math
P(\text{token}_i) = \frac{\exp(\text{logit}_i / \text{temperature})}{\sum_j \exp(\text{logit}_j / \text{temperature})}
```

- Nhiệt độ = 1.0: phân phối tiêu chuẩn
- Nhiệt độ < 1.0: sắc hơn (tất định hơn)
- Nhiệt độ > 1.0: phẳng hơn (ngẫu nhiên hơn)
- Nhiệt độ $\to 0$: argmax (tham lam)

Lấy mẫu top-k cắt còn $k $ token có xác suất cao nhất. Lấy mẫu top-p (hạt nhân) cắt còn tập token nhỏ nhất có xác suất tích lũy vượt quá $ p$. Cả hai đều sửa đổi xác suất chuyển trạng thái Markov.

### Chuyển động Brown

Giới hạn thời gian liên tục của bước đi ngẫu nhiên. Vị trí $B(t)$ có ba tính chất:
1. $B(0) = 0$
2. $B(t) - B(s)$ có phân phối chuẩn với trung bình 0 và phương sai $ t - s $ (với $ t > s$)
3. Các gia số trên các khoảng không chồng lấn là độc lập

Chuyển động Brown liên tục nhưng không khả vi ở đâu cả -- nó rung lắc ở mọi thang. Đường đi có số chiều fractal bằng 2 trong mặt phẳng.

Trong mô phỏng rời rạc, bạn xấp xỉ chuyển động Brown bằng:

```math
B(t + dt) = B(t) + \sqrt{dt} \, z, \quad \text{where } z \sim \mathcal{N}(0, 1)
```

Độ lệch theo $\sqrt{dt}$ rất quan trọng. Nó đến từ định lý giới hạn trung tâm áp dụng cho bước đi ngẫu nhiên.

### Động lực Langevin

Hạ gradient tìm điểm cực tiểu của một hàm. Động lực Langevin tìm phân phối xác suất tỷ lệ với $\exp(-U(x)/T)$, trong đó $ U $ là hàm năng lượng và $ T$ là nhiệt độ.

```math
x_{t+1} = x_t - dt \, \nabla U(x_t) + \sqrt{2 T \, dt} \, z_t
```

Hai lực tác động lên hạt:
1. **Lực gradient** ($-dt \cdot \nabla U$): đẩy về phía năng lượng thấp (giống hạ gradient)
2. **Lực ngẫu nhiên** ($\sqrt{2T dt} \cdot z$): đẩy theo hướng ngẫu nhiên (khám phá)

Ở nhiệt độ $T = 0$, đây là hạ gradient thuần túy. Ở nhiệt độ cao, nó gần như một bước đi ngẫu nhiên. Ở nhiệt độ phù hợp, hạt khám phá cảnh quan năng lượng và dành nhiều thời gian hơn ở các vùng năng lượng thấp.

**Liên hệ với mô hình khuếch tán.** Quá trình xuôi của mô hình khuếch tán là:

```math
x_t = \sqrt{\alpha_t} \, x_{t-1} + \sqrt{1 - \alpha_t} \cdot \text{noise}
```

Đây là một chuỗi Markov trộn dữ liệu với nhiễu dần dần. Sau đủ nhiều bước, $x_T$ là nhiễu Gaussian thuần.

Quá trình ngược -- đi từ nhiễu trở lại dữ liệu -- cũng là một chuỗi Markov, nhưng xác suất chuyển của nó được một mạng nơ-ron học. Mạng học cách dự đoán phần nhiễu đã được thêm vào ở mỗi bước, rồi trừ nó đi.

```mermaid
graph LR
    subgraph "Forward Process (add noise)"
        X0["x_0 (data)"] -->|"+ noise"| X1["x_1"]
        X1 -->|"+ noise"| X2["x_2"]
        X2 -->|"..."| XT["x_T (pure noise)"]
    end
    subgraph "Reverse Process (denoise)"
        XT2["x_T (noise)"] -->|"neural net"| XR2["x_{T-1}"]
        XR2 -->|"neural net"| XR1["x_{T-2}"]
        XR1 -->|"..."| XR0["x_0 (generated data)"]
    end
```

### MCMC: Chuỗi Markov Monte Carlo

Đôi khi bạn cần lấy mẫu từ một phân phối $p(x)$ mà bạn có thể tính giá trị (sai khác một hằng số) nhưng không thể lấy mẫu trực tiếp. Phân phối hậu nghiệm Bayes là ví dụ kinh điển -- bạn biết xác suất khả năng nhân với tiên nghiệm, nhưng hằng số chuẩn hóa có thể tính toán được.

**Metropolis-Hastings** xây dựng một chuỗi Markov có phân phối dừng là $p(x)$:

1. Bắt đầu tại một vị trí $x$
2. Đề xuất vị trí mới $x'$ từ một phân phối đề xuất $ Q(x' \mid x)$
3. Tính tỷ số chấp nhận: $a = p(x') Q(x \mid x') / (p(x) Q(x' \mid x))$
4. Chấp nhận $x'$ với xác suất $\min(1, a)$. Nếu không thì ở lại $ x$.
5. Lặp lại.

Nếu $Q $ đối xứng (ví dụ $ Q(x' \mid x) = Q(x \mid x') = \mathcal{N}(x, \sigma^2){}$), tỷ số rút gọn thành $ a = p(x') / p(x)$. Bạn chỉ cần tỷ số xác suất -- hằng số chuẩn hóa triệt tiêu.

Chuỗi được bảo đảm hội tụ về $p(x)$ dưới các điều kiện nhẹ. Nhưng hội tụ có thể chậm nếu đề xuất quá nhỏ (bước đi ngẫu nhiên) hoặc quá lớn (từ chối cao). Tinh chỉnh đề xuất là nghệ thuật của MCMC.

**Vì sao nó hoạt động.** Tỷ số chấp nhận bảo đảm cân bằng chi tiết: xác suất đang ở $x $ và chuyển tới $ x'$ bằng xác suất đang ở $ x'$ và chuyển tới $ x $. Cân bằng chi tiết hàm ý $ p(x)$ là phân phối dừng của chuỗi. Vì vậy sau đủ nhiều bước, các mẫu đến từ $ p(x)$.

**Lưu ý thực tế:**
- **Burn-in**: bỏ $N$ mẫu đầu tiên. Chuỗi cần thời gian để đạt phân phối dừng từ điểm xuất phát.
- **Làm thưa**: giữ mỗi mẫu thứ $k$ để giảm tự tương quan.
- **Nhiều chuỗi**: chạy một số chuỗi từ các điểm xuất phát khác nhau. Nếu chúng hội tụ về cùng một phân phối, bạn có bằng chứng về hội tụ.
- **Tỷ lệ chấp nhận**: với đề xuất Gaussian trong $d$ chiều, tỷ lệ chấp nhận tối ưu vào khoảng 23% (Roberts & Rosenthal, 2001). Quá cao nghĩa là chuỗi hầu như không di chuyển. Quá thấp nghĩa là nó từ chối mọi thứ.

### Quá trình ngẫu nhiên trong AI

| Quá trình | Ứng dụng AI |
|---------|---------------|
| Bước đi ngẫu nhiên | Khám phá trong RL, embedding Node2Vec |
| Chuỗi Markov | Sinh văn bản, lấy mẫu MCMC |
| Chuyển động Brown | Mô hình khuếch tán (quá trình xuôi) |
| Động lực Langevin | Mô hình tạo sinh dựa trên score, SGLD |
| Quá trình quyết định Markov | Học tăng cường |
| Metropolis-Hastings | Suy luận Bayes, lấy mẫu hậu nghiệm |

![Bước ngẫu nhiên xuất phát gần nhau rồi dần phân tán.](assets/random-walk-diffusion.png)

*Bước ngẫu nhiên xuất phát gần nhau rồi dần phân tán.*

## Thực hành

### Bước 1: Bộ mô phỏng bước đi ngẫu nhiên

```python
import numpy as np

def random_walk_1d(n_steps, seed=None):
    rng = np.random.RandomState(seed)
    steps = rng.choice([-1, 1], size=n_steps)
    positions = np.concatenate([[0], np.cumsum(steps)])
    return positions


def random_walk_2d(n_steps, seed=None):
    rng = np.random.RandomState(seed)
    directions = rng.choice(4, size=n_steps)
    dx = np.zeros(n_steps)
    dy = np.zeros(n_steps)
    dx[directions == 0] = 1   # right
    dx[directions == 1] = -1  # left
    dy[directions == 2] = 1   # up
    dy[directions == 3] = -1  # down
    x = np.concatenate([[0], np.cumsum(dx)])
    y = np.concatenate([[0], np.cumsum(dy)])
    return x, y
```

Bước đi 1D lưu các tổng tích lũy. Mỗi bước là +1 hoặc -1. Sau $n $ bước, vị trí là tổng. Phương sai tăng tuyến tính theo $ n $, nên độ lệch chuẩn tăng theo $\sqrt{n}$.

### Bước 2: Chuỗi Markov

```python
class MarkovChain:
    def __init__(self, transition_matrix, state_names=None):
        self.P = np.array(transition_matrix, dtype=float)
        self.n_states = len(self.P)
        self.state_names = state_names or [str(i) for i in range(self.n_states)]

    def step(self, current_state, rng=None):
        if rng is None:
            rng = np.random.RandomState()
        probs = self.P[current_state]
        return rng.choice(self.n_states, p=probs)

    def simulate(self, start_state, n_steps, seed=None):
        rng = np.random.RandomState(seed)
        states = [start_state]
        current = start_state
        for _ in range(n_steps):
            current = self.step(current, rng)
            states.append(current)
        return states

    def stationary_distribution(self):
        eigenvalues, eigenvectors = np.linalg.eig(self.P.T)
        idx = np.argmin(np.abs(eigenvalues - 1.0))
        stationary = np.real(eigenvectors[:, idx])
        stationary = stationary / stationary.sum()
        return np.abs(stationary)
```

Phân phối dừng là vector riêng bên trái của $P $ với trị riêng 1. Ta tìm nó bằng cách tính vector riêng của $ P^T$ (chuyển vị biến vector riêng bên trái thành vector riêng bên phải).

### Bước 3: Động lực Langevin

```python
def langevin_dynamics(grad_U, x0, dt, temperature, n_steps, seed=None):
    rng = np.random.RandomState(seed)
    x = np.array(x0, dtype=float)
    trajectory = [x.copy()]
    for _ in range(n_steps):
        noise = rng.randn(*x.shape)
        x = x - dt * grad_U(x) + np.sqrt(2 * temperature * dt) * noise
        trajectory.append(x.copy())
    return np.array(trajectory)
```

Gradient đẩy $x $ về phía năng lượng thấp. Nhiễu ngăn nó bị kẹt. Ở cân bằng, phân phối của các mẫu tỷ lệ với $\exp(-U(x)/\text{temperature})$.

### Bước 4: Metropolis-Hastings

```python
def metropolis_hastings(target_log_prob, proposal_std, x0, n_samples, seed=None):
    rng = np.random.RandomState(seed)
    x = np.array(x0, dtype=float)
    samples = [x.copy()]
    accepted = 0
    for _ in range(n_samples - 1):
        x_proposed = x + rng.randn(*x.shape) * proposal_std
        log_ratio = target_log_prob(x_proposed) - target_log_prob(x)
        if np.log(rng.rand()) < log_ratio:
            x = x_proposed
            accepted += 1
        samples.append(x.copy())
    acceptance_rate = accepted / (n_samples - 1)
    return np.array(samples), acceptance_rate
```

Thuật toán đề xuất một điểm mới, kiểm tra xem nó có xác suất cao hơn không (hoặc chấp nhận với xác suất tỷ lệ với tỷ số), rồi lặp lại. Tỷ lệ chấp nhận nên vào khoảng 23-50% để trộn tốt.

## Áp dụng

Trong thực tế, bạn dùng các thư viện đã được kiểm chứng cho những thuật toán này. Nhưng hiểu cơ chế rất quan trọng để gỡ lỗi và tinh chỉnh.

```python
import numpy as np

rng = np.random.RandomState(42)
walk = np.cumsum(rng.choice([-1, 1], size=10000))
print(f"Final position: {walk[-1]}")
print(f"Expected distance: {np.sqrt(10000):.1f}")
print(f"Actual distance: {abs(walk[-1])}")
```

### NumPy cho ma trận chuyển trạng thái

```python
import numpy as np

P = np.array([[0.7, 0.1, 0.2],
              [0.3, 0.4, 0.3],
              [0.4, 0.2, 0.4]])

distribution = np.array([1.0, 0.0, 0.0])
for _ in range(100):
    distribution = distribution @ P

print(f"Stationary distribution: {np.round(distribution, 4)}")
```

Nhân phân phối ban đầu với $P$ lặp đi lặp lại. Sau đủ nhiều vòng lặp, nó hội tụ về phân phối dừng bất kể bạn bắt đầu ở đâu. Đây là phương pháp lũy thừa để tìm vector riêng bên trái trội.

### Liên hệ với các framework thực tế

- **PyTorch diffusion:** `DDPMScheduler` trong `diffusers` của Hugging Face cài đặt các chuỗi Markov xuôi và ngược
- **NumPyro / PyMC:** dùng MCMC (bộ lấy mẫu NUTS, cải tiến trên Metropolis-Hastings) cho suy luận Bayes
- **Gymnasium (RL):** hàm bước của môi trường định nghĩa một quá trình quyết định Markov

### Kiểm chứng hội tụ chuỗi Markov

```python
import numpy as np

P = np.array([[0.9, 0.1], [0.3, 0.7]])

eigenvalues = np.linalg.eigvals(P)
spectral_gap = 1 - sorted(np.abs(eigenvalues))[-2]
print(f"Eigenvalues: {eigenvalues}")
print(f"Spectral gap: {spectral_gap:.4f}")
print(f"Approximate mixing time: {1/spectral_gap:.1f} steps")
```

Khoảng cách phổ cho bạn biết chuỗi quên trạng thái ban đầu nhanh như thế nào. Khoảng cách 0.2 nghĩa là khoảng 5 bước để trộn. Khoảng cách 0.01 nghĩa là khoảng 100 bước. Luôn kiểm tra điều này trước khi chạy các mô phỏng dài -- một chuỗi trộn chậm lãng phí tính toán.

## Đầu ra của bài

Bài học này tạo ra:
- `outputs/prompt-stochastic-process-advisor.md` -- một prompt giúp xác định khung quá trình ngẫu nhiên nào phù hợp với một bài toán cho trước

## Liên hệ

| Khái niệm | Nơi xuất hiện |
|---------|------------------|
| Bước đi ngẫu nhiên | Embedding đồ thị Node2Vec, khám phá trong RL |
| Chuỗi Markov | Sinh token trong LLM, lấy mẫu MCMC |
| Chuyển động Brown | Quá trình khuếch tán xuôi trong DDPM, mô hình dựa trên SDE |
| Động lực Langevin | Mô hình tạo sinh dựa trên score, động lực Langevin hạ gradient ngẫu nhiên (SGLD) |
| Phân phối dừng | Đích hội tụ của MCMC, PageRank |
| Metropolis-Hastings | Lấy mẫu hậu nghiệm Bayes, simulated annealing |
| Nhiệt độ | Lấy mẫu LLM, khám phá Boltzmann trong RL, simulated annealing |
| Thời gian trộn | Tốc độ hội tụ của MCMC, phân tích khoảng cách phổ |
| Trạng thái hấp thụ | Token kết thúc chuỗi, trạng thái kết thúc trong RL |
| Cân bằng chi tiết | Bảo đảm tính đúng đắn cho bộ lấy mẫu MCMC |

Mô hình khuếch tán đáng được chú ý đặc biệt. DDPM (Ho et al., 2020) định nghĩa một chuỗi Markov xuôi:

```math
q(x_t \mid x_{t-1}) = \mathcal{N}\left(x_t; \sqrt{1-\beta_t} \, x_{t-1}, \beta_t I\right)
```

trong đó $\beta_t $ là lịch nhiễu. Sau $ T $ bước, $ x_T $ xấp xỉ $\mathcal{N}(0, I)$. Quá trình ngược được tham số hóa bởi một mạng nơ-ron dự đoán nhiễu:

```math
p_\theta(x_{t-1} \mid x_t) = \mathcal{N}\left(x_{t-1}; \mu_\theta(x_t, t), \sigma_t^2 I\right)
```

Mỗi bước tạo sinh là một bước trong một chuỗi Markov đã học. Hiểu chuỗi Markov nghĩa là hiểu cách và lý do mô hình khuếch tán tạo dữ liệu.

SGLD (động lực Langevin hạ gradient ngẫu nhiên) kết hợp hạ gradient mini-batch với nhiễu Langevin. Thay vì tính gradient đầy đủ, bạn dùng một ước lượng ngẫu nhiên và thêm nhiễu đã hiệu chỉnh. Khi tốc độ học giảm dần, SGLD chuyển từ tối ưu hóa sang lấy mẫu -- bạn có được các mẫu xấp xỉ hậu nghiệm Bayes miễn phí. Đây là một trong những cách đơn giản nhất để có ước lượng độ không chắc chắn từ mạng nơ-ron.

Ý tưởng chính xuyên suốt tất cả các liên hệ này: quá trình ngẫu nhiên không chỉ là công cụ lý thuyết. Chúng là các cơ chế tính toán bên trong các hệ thống AI hiện đại. Khi bạn tinh chỉnh nhiệt độ của một LLM, bạn đang điều chỉnh một chuỗi Markov. Khi bạn huấn luyện một mô hình khuếch tán, bạn đang học cách đảo ngược một quá trình giống chuyển động Brown. Khi bạn chạy suy luận Bayes, bạn đang xây dựng một chuỗi hội tụ về phân phối hậu nghiệm.

## Bài tập

1. **Mô phỏng 1000 bước đi ngẫu nhiên, mỗi bước đi 10000 bước.** Vẽ phân phối vị trí cuối. Kiểm chứng nó xấp xỉ Gaussian với trung bình 0 và độ lệch chuẩn $\sqrt{10000} = 100$.

2. **Xây dựng bộ sinh văn bản dùng chuỗi Markov.** Huấn luyện trên một tập văn bản nhỏ: với mỗi từ, đếm số lần chuyển sang từ tiếp theo. Xây dựng ma trận chuyển trạng thái. Sinh câu mới bằng cách lấy mẫu từ chuỗi.

3. **Cài đặt simulated annealing** dùng Metropolis-Hastings. Bắt đầu ở nhiệt độ cao (chấp nhận gần như mọi thứ) và nguội dần (chỉ chấp nhận các cải thiện). Dùng nó để tìm cực tiểu của một hàm có nhiều cực tiểu cục bộ.

4. **So sánh động lực Langevin ở các nhiệt độ khác nhau.** Lấy mẫu từ thế năng hai giếng $U(x) = (x^2 - 1)^2$. Ở nhiệt độ thấp, các mẫu tụ thành cụm trong một giếng. Ở nhiệt độ cao, chúng trải trên cả hai giếng. Tìm nhiệt độ tới hạn nơi chuỗi trộn giữa hai giếng.

5. **Cài đặt quá trình khuếch tán xuôi.** Bắt đầu với một tín hiệu 1D (ví dụ sóng sin). Thêm nhiễu dần qua 100 bước với một lịch nhiễu tuyến tính. Cho thấy tín hiệu suy giảm thành nhiễu thuần. Rồi cài đặt một bộ khử nhiễu đơn giản đảo ngược quá trình (kể cả một bộ ngây thơ chỉ trừ phần nhiễu ước lượng).

### Gợi ý

**Bài tập 1.** Gọi `random_walk_1d(10000, seed=i)` với 1000 seed và lưu vị trí cuối của mỗi lần. Kiểm tra trung bình gần 0, độ lệch chuẩn gần 100, và khoảng 68% vị trí cuối nằm giữa -100 và 100.

**Bài tập 2.** Đếm từng cặp từ, rồi chia mỗi hàng cho tổng của hàng để mỗi hàng cộng lại bằng 1. Truyền ma trận vào `MarkovChain(transition_matrix, state_names)` và gọi `simulate`. Kiểm tra mọi cặp từ trong đầu ra cũng xuất hiện trong tập văn bản.

**Bài tập 3.** Chấp nhận một điểm tệ hơn với xác suất $\exp(-\Delta / T)$ và nhân $ T$ với một hệ số như 0.99 sau mỗi bước. Kiểm thử trên một hàm mà bạn biết cực tiểu, và đối chiếu kết quả với tìm kiếm lưới mịn.

**Bài tập 4.** Gradient là $4x(x^2 - 1)$, nên hãy truyền nó vào `langevin_dynamics(grad_U, x0, dt, temperature, n_steps)`. Rào thế tại $x = 0 $ có độ cao 1, nên hãy đếm tần suất dấu của $ x$ đổi với nhiệt độ từ 0.05 đến 1 và tìm nhiệt độ nơi số lần đổi dấu bắt đầu tăng nhanh.

**Bài tập 5.** Gọi `diffusion_forward(signal, 100)` và tính $\bar{\alpha}$ ở bước cuối bằng tích các $(1 - \beta_t)$. Nếu $\bar{\alpha}$ còn xa 0, tín hiệu chưa thành nhiễu thuần, nên tăng `beta_end`. Thử bộ khử nhiễu trước với nhiễu thật: khi đó $(x_t - \sqrt{1 - \bar{\alpha}_t} \epsilon)/\sqrt{\bar{\alpha}_t}$ phải trả lại đúng tín hiệu gốc.

## Thuật ngữ

| Thuật ngữ | Cách nói phổ biến | Ý nghĩa thực sự |
|------|----------------|----------------------|
| Bước đi ngẫu nhiên | "Chuyển động tung đồng xu" | Quá trình mà vị trí thay đổi bởi các gia số ngẫu nhiên ở mỗi bước |
| Tính chất Markov | "Không nhớ" | Tương lai chỉ phụ thuộc trạng thái hiện tại, không phụ thuộc lịch sử |
| Ma trận chuyển trạng thái | "Bảng xác suất" | $P[i][j]$ = xác suất chuyển từ trạng thái $ i $ sang trạng thái $ j$ |
| Phân phối dừng | "Trung bình dài hạn" | Phân phối $\pi $ thỏa $\pi P = \pi$ -- cân bằng của chuỗi |
| Chuyển động Brown | "Rung lắc ngẫu nhiên" | Giới hạn thời gian liên tục của bước đi ngẫu nhiên, $B(t) \sim \mathcal{N}(0, t)$ |
| Động lực Langevin | "Hạ gradient có nhiễu" | Quy tắc cập nhật kết hợp gradient tất định và nhiễu ngẫu nhiên |
| MCMC | "Đi bộ về phía đích" | Xây dựng chuỗi Markov có phân phối dừng là phân phối bạn muốn |
| Metropolis-Hastings | "Đề xuất và chấp nhận/từ chối" | Thuật toán MCMC dùng tỷ số chấp nhận để bảo đảm hội tụ |
| Nhiệt độ | "Nút điều khiển ngẫu nhiên" | Tham số điều khiển sự đánh đổi giữa khám phá và khai thác |
| Quá trình khuếch tán | "Nhiễu vào, nhiễu ra" | Xuôi: thêm nhiễu dần. Ngược: bỏ nhiễu dần. Tạo dữ liệu. |

## Đọc thêm

- **Ho, Jain, Abbeel (2020)** -- "Denoising Diffusion Probabilistic Models." Bài báo DDPM khởi đầu cuộc cách mạng mô hình khuếch tán. Dẫn giải rõ ràng về chuỗi Markov xuôi và ngược.
- **Song & Ermon (2019)** -- "Generative Modeling by Estimating Gradients of the Data Distribution." Cách tiếp cận dựa trên score dùng động lực Langevin để lấy mẫu.
- **Roberts & Rosenthal (2004)** -- "General state space Markov chains and MCMC algorithms." Lý thuyết đằng sau khi nào và vì sao MCMC hoạt động.
- **Norris (1997)** -- "Markov Chains." Sách giáo khoa tiêu chuẩn. Bao gồm hội tụ, phân phối dừng và thời gian chạm.
- **Welling & Teh (2011)** -- "Bayesian Learning via Stochastic Gradient Langevin Dynamics." Kết hợp SGD với động lực Langevin cho suy luận Bayes có khả năng mở rộng.

---

[← Bài 21](/topics/ai-engineering/sections/math-foundations/lessons/graph-theory) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations) · [Phase 02 · Nền tảng ML](https://aiengineeringfromscratch.com/phase/ml-fundamentals)

---

[← Bài trước](/topics/ai-engineering/sections/math-foundations/lessons/graph-theory) · [Mục lục Phase 01](/topics/ai-engineering/sections/math-foundations)
