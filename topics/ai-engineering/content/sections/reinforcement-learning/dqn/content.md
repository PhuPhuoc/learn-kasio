---
schema: 1
id: dqn
legacyId: phase-09-reinforcement-learning/05-dqn
title: Mạng Q sâu (DQN)
order: 5
numLabel: "05"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 03 · Bài 03 (Lan truyền ngược ), Phase 09 · Bài 04 (Q-learning và SARSA)
summary: Năm 2013, Mnih và cộng sự huấn luyện mạng Q trực tiếp từ pixel trên bảy
  trò Atari. Công trình Nature năm 2015 mở rộng lên 49 trò. Ba kỹ thuật thực
  dụng giúp ổn định xấp xỉ hàm trong DQN.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/05-dqn/docs/en.md
---

## Bài toán

Q-learning bảng cần một giá trị cho mỗi cặp trạng thái–hành động. Cờ vua có cỡ $10^{43}$ thế cờ theo ước tính của bài, còn một khung Atari 210×160×3 có 100.800 đặc trưng. Thay bảng bằng $ Q(s,a;\theta)$ chia sẻ tham số qua các trạng thái. Tuy nhiên, kết hợp xấp xỉ hàm, bootstrap và off-policy có thể gây phân kỳ. Đây là bộ ba gây mất ổn định (deadly triad). DQN giảm rủi ro nhờ:

1. **Experience replay** giảm tương quan giữa các chuyển tiếp.
2. **Mạng đích** giữ mục tiêu bootstrap cố định trong nhiều bước.
3. **Chặn thang phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))*** giảm chênh lệch độ lớn gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*.

DQN dùng một kiến trúc và cấu hình chung cho nhiều trò Atari từ pixel. DDQN, Rainbow, Dueling DQN, phân phối Q, R2D2 và Agent57 phát triển từ nền này.

## Khái niệm

```mermaid
flowchart TD
    E["Môi trường"] --> R["Replay buffer"]
    R --> B["Minibatch chuyển tiếp"]
    B --> O["Mạng online dự đoán Q"]
    B --> T["Mạng đích tính bootstrap"]
    O --> L["Loss TD"]
    T --> L
    L -->|"Gradient"| O
    O -->|"Sao chép định kỳ"| T
    O -->|"Chọn hành động ε-greedy"| E
```

**Mục tiêu.** Tối thiểu hóa loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* TD một bước trên mạng Q:

$$
L(\theta) = \mathbb{E}_{(s,a,r,s') \sim D}[ (r + \gamma \max_{a'} Q(s', a'; \theta^-) - Q(s, a; \theta))^2 ]
$$

$\theta $ là tham số online cập nhật qua gradient descent. $\theta^-$ là bản đích sao chép định kỳ. $ D $ là bộ nhớ chuyển tiếp. Với chuyển tiếp kết thúc, chỉ dùng thưởng $ r$ làm mục tiêu.

**Experience replay.** Bộ đệm vòng có thể chứa khoảng một triệu chuyển tiếp. Mỗi bước học lấy minibatch ngẫu nhiên đều. Lấy lại chuyển tiếp hiếm nhiều lần, giảm tương quan giữa các khung liên tiếp và gradient giữa các bước.

**Mạng đích.** Nếu dùng cùng mạng cho hai vế Bellman, mục tiêu dịch chuyển ngay sau mỗi cập nhật. Giữ bản $\theta^-$ rồi sao chép từ $\theta $ mỗi $ C $ bước. Cập nhật mềm $\theta^-\leftarrow\tau\theta+(1-\tau)\theta^-$ như DDPG/SAC là biến thể mượt hơn.

**Chặn phần thưởng.** Chuyển thưởng Atari thành $\{-1,0,+1\}$ giúp các trò có thang điểm rất khác vẫn dùng thông số huấn luyện gần nhau. Nếu độ lớn thưởng mang ý nghĩa nhiệm vụ, việc chặn có thể làm đổi mục tiêu tối ưu.

**Double DQN.** Hasselt và cộng sự (2016) tách chọn hành động và đánh giá hành động để giảm thiên lệch max:

$$
\text{mục tiêu} = r + \gamma Q(s', \arg\max_{a'} Q(s', a'; \theta); \theta^-)
$$

Online chọn hành động; target đánh giá. Các cải tiến Rainbow gồm prioritized replay, dueling (nhánh $V$ và lợi thế), Noisy Networks, return nhiều bước và mô hình hóa phân phối giá trị như C51 hoặc QR-DQN. Cần làm ablation để biết lợi ích từng thành phần.

![Mỗi thành phần nhắm vào một nguồn bất ổn khác nhau khi dùng mạng nơ-ron để xấp xỉ Q.](assets/f3-dqn-stability.png)

*Mỗi thành phần nhắm vào một nguồn bất ổn khác nhau khi dùng mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* để xấp xỉ Q.*

## Tự xây dựng

Ví dụ dùng thư viện chuẩn, không cần NumPy. MLP một tầng ẩn viết tay chạy trên GridWorld nhỏ. DQN Atari thay bộ đặc trưng và tăng quy mô mà vẫn dùng cấu trúc cập nhật tương tự.

### Bước 1. Replay buffer

```python
class ReplayBuffer:
    def __init__(self, capacity):
        self.buf = []
        self.capacity = capacity
    def push(self, s, a, r, s_next, done):
        if len(self.buf) == self.capacity:
            self.buf.pop(0)
        self.buf.append((s, a, r, s_next, done))
    def sample(self, batch, rng):
        return rng.sample(self.buf, batch)
```

DQN Atari dùng bộ nhớ khoảng một triệu chuyển tiếp và ví dụ bắt đầu học sau 50.000 chuyển tiếp. Môi trường nhỏ trong bài dùng sức chứa 5.000.

### Bước 2. MLP Q-network nhỏ

```python
class QNet:
    def __init__(self, n_in, n_hidden, n_actions, rng):
        self.W1 = [[rng.gauss(0, 0.3) for _ in range(n_in)] for _ in range(n_hidden)]
        self.b1 = [0.0] * n_hidden
        self.W2 = [[rng.gauss(0, 0.3) for _ in range(n_hidden)] for _ in range(n_actions)]
        self.b2 = [0.0] * n_actions
    def forward(self, x):
        h = [max(0.0, sum(w * xi for w, xi in zip(row, x)) + b) for row, b in zip(self.W1, self.b1)]
        q = [sum(w * hi for w, hi in zip(row, h)) + b for row, b in zip(self.W2, self.b2)]
        return q, h
```

Forward gồm tuyến tính, ReLU và tuyến tính.

### Bước 3. Cập nhật DQN

```python
def train_step(online, target, batch, gamma, lr):
    grads = zeros_like(online)
    for s, a, r, s_next, done in batch:
        q, h = online.forward(s)
        if done:
            y = r
        else:
            q_next, _ = target.forward(s_next)
            y = r + gamma * max(q_next)
        td_error = q[a] - y
        accumulate_grads(grads, online, s, h, a, td_error)
    apply_sgd(online, grads, lr / len(batch))
```

So với Q-learning bảng, lan truyền ngược qua mạng online và lấy mục tiêu qua mạng đích.

### Bước 4. Vòng lặp ngoài

Chọn ε-greedy, lưu chuyển tiếp, lấy minibatch, cập nhật gradient và sao chép mạng đích định kỳ.

```python
for episode in range(N):
    s = env.reset()
    while not done:
        a = epsilon_greedy(online, s, epsilon)
        s_next, r, done = env.step(s, a)
        buffer.push(s, a, r, s_next, done)
        if len(buffer) >= batch:
            train_step(online, target, buffer.sample(batch), gamma, lr)
        if steps % sync_every == 0:
            target = copy(online)
        s = s_next
```

Mốc bài gốc là chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* gần tối ưu sau khoảng 500 episode với trạng thái one-hot 16 chiều. Atari cần quy mô khoảng 200 triệu khung và CNN trích đặc trưng.

## Những lỗi thường gặp

- **Bộ ba gây phân kỳ.** Replay và target network giúp giảm rủi ro khi xấp xỉ hàm đi cùng off-policy và bootstrap.
- **Khám phá thiếu.** Bài gốc gợi ý giảm ε từ 1,0 tới 0,01 trong khoảng 10% huấn luyện đầu. Cần theo dõi có gặp đủ trạng thái và thưởng hiếm hay chưa.
- **Đánh giá quá cao.** Dùng Double DQN khi thiên lệch max làm $Q$ phình.
- **Thang phần thưởng.** Chặn hoặc chuẩn hóa khi gradient quá lớn, đồng thời kiểm tra ý nghĩa của tín hiệu.
- **Khởi động replay.** Chờ đủ dữ liệu trước khi học; batch *(chú thích: nhóm mẫu xử lý cùng lúc)* lấy lặp từ vài chục mẫu dễ quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)*.
- **Tần suất đồng bộ.** Đồng bộ dày làm mục tiêu dịch nhanh. Đồng bộ thưa khiến mục tiêu lỗi thời. Bài gốc nêu mốc 10.000 bước môi trường cho Atari.
- **Tiền xử lý quan sát.** DQN Atari ghép bốn khung để nhận vận tốc. Có thể dùng biểu diễn hồi quy nếu cần lịch sử.

## Ứng dụng

| Tác vụ | Phương pháp | Lý do |
|---|---|---|
| Hành động rời rạc kiểu Atari | Rainbow hoặc Muesli | Phát triển từ khung giá trị với thêm cải tiến. |
| Điều khiển liên tục | SAC/TD3 | Actor giúp chọn hành động trong không gian liên tục. |
| On-policy thông lượng cao | PPO | Thu rollout song song rồi cập nhật theo lô. |
| Offline RL | CQL, IQL hoặc Decision Transformer | Xử lý dữ liệu cố định với mục tiêu thích hợp. |
| Nhiều hành động rời rạc | DQN với embedding hành động hoặc IMPALA | Biểu diễn hành động là quyết định quan trọng. |
| RL cho LLM | PPO/GRPO | Mục tiêu theo token hoặc chuỗi được thiết kế cho sinh văn bản. |

Replay và mạng đích còn xuất hiện trong SAC, TD3, DDPG và nhiều phương pháp offline. AlphaZero cũng lưu dữ liệu self-play để huấn luyện. Chuẩn hóa lợi thế trong PPO có cùng động cơ ổn định độ lớn cập nhật.

## Sản phẩm đầu ra

Lưu mẫu cấu hình DQN vào `outputs/skill-dqn-trainer.md`.

```markdown
---
name: dqn-trainer
description: Cấu hình DQN cho hành động rời rạc, gồm replay buffer, mạng đích, ε và thang thưởng.
version: 1.0.0
phase: 9
lesson: 5
tags: [rl, dqn, deep-rl]
---

Với hình dạng quan sát, số hành động, chân trời và cỡ thưởng, hãy trả về:
1. Mạng. Chọn MLP, CNN hoặc Transformer, số chiều đặc trưng và độ sâu.
2. Replay buffer. Sức chứa, kích thước minibatch và số chuyển tiếp cần thu trước khi học.
3. Mạng đích. Sao chép cứng mỗi C bước hoặc cập nhật mềm với τ.
4. Khám phá. Giá trị ε đầu, cuối và thời lượng lịch.
5. Loss. Huber hoặc MSE, mức clip gradient và quy tắc clip thưởng.
6. Double DQN. Bật mặc định theo mẫu, giải thích nếu chọn tắt.
Khi đưa DQN vào chạy, giữ mạng đích, replay buffer và lịch ε cho phép khai thác policy. Hành động liên tục phù hợp SAC hoặc TD3 hơn. Nếu dải thưởng vượt 10 lần mức trung bình mỗi bước, kiểm tra clip hoặc chuẩn hóa thang thưởng.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/05-dqn/outputs/skill-dqn-trainer.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py`, vẽ return theo episode. Cần bao nhiêu episode để trung bình chạy vượt −10?
2. **Trung bình.** Bỏ mạng đích, dùng online ở cả hai vế Bellman. Đo mức dao động hoặc phân kỳ.
3. **Khó.** Thêm Double DQN. Sau 1.000 episode trong GridWorld có thưởng nhiễu, so thiên lệch của `Q(s_0, best_a)` so với $V^*(s_0)$ khi có và khi chưa có Double DQN.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|---|---|
| DQN | Q-learning dùng Q-network, replay buffer và target network. |
| Experience replay | Lấy ngẫu nhiên chuyển tiếp đã lưu để tái sử dụng và giảm tương quan. |
| Target network | Bản sao Q dùng lập đích Bellman và được cập nhật định kỳ. |
| Deadly triad | Tổ hợp xấp xỉ hàm, bootstrap và off-policy có thể mất ổn định. |
| Double DQN | Online chọn hành động, target chấm hành động. |
| Dueling DQN | Tách $Q=V+A-\operatorname{mean}(A)$ thành hai nhánh. |
| Rainbow | Kết hợp Double DQN, replay ưu tiên, dueling, nhiều bước, noisy net và phân phối Q. |
| PER | Replay ưu tiên theo độ lớn sai số TD. |

## Đọc thêm

- [Mnih et al. (2013). Playing Atari with Deep Reinforcement Learning](https://arxiv.org/abs/1312.5602) · Công trình Atari đầu tiên năm 2013.  
- [Mnih et al. (2015). Human-level control through deep reinforcement learning](https://www.nature.com/articles/nature14236) · DQN trên 49 trò Atari.  
- [Hasselt, Guez, Silver (2016). Deep Reinforcement Learning with Double Q-learning](https://arxiv.org/abs/1509.06461) · Double DQN.  
- [Wang et al. (2016). Dueling Network Architectures](https://arxiv.org/abs/1511.06581) · Dueling DQN.  
- [Hessel et al. (2018). Rainbow: Combining Improvements in Deep RL](https://arxiv.org/abs/1710.02298) · Rainbow và các ablation.  
- [Sutton & Barto (2018). Ch. 9 — On-policy Prediction with Approximation](http://incompleteideas.net/book/RLbook2020.pdf) · Xấp xỉ hàm và phân tích bộ ba gây mất ổn định.  
- [CleanRL DQN implementation](https://docs.cleanrl.dev/rl-algorithms/dqn/) · Bản DQN một tệp để diễn giải và đối chiếu.

---

[← Bài trước](/topics/ai-engineering/sections/reinforcement-learning/lessons/q-learning-sarsa) · [Mục lục Phase 09](/topics/ai-engineering/sections/reinforcement-learning) · [Bài sau →](/topics/ai-engineering/sections/reinforcement-learning/lessons/policy-gradients-reinforce)
