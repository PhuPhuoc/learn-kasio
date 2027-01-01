---
schema: 1
id: policy-gradients-reinforce
legacyId: phase-09-reinforcement-learning/06-policy-gradients-reinforce
title: Policy Gradient và REINFORCE từ đầu
order: 6
numLabel: "06"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 03 · Bài 03 (Lan truyền ngược ), Phase 09 · Bài 03 (Monte Carlo),
  Bài 04 (TD)
summary: Tham số hóa chính sách trực tiếp rồi đi theo gradient tăng tổng thưởng
  kỳ vọng. REINFORCE của Williams (1992) đưa ra cách ước lượng gradient từ
  rollout. Đây là nền của nhiều thuật toán như PPO và GRPO.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/06-policy-gradients-reinforce/docs/en.md
---

## Bài toán

Q-learning và DQN học giá trị rồi chọn `argmax Q`. Với mô-men 10 chiều liên tục, tìm max trực tiếp rất khó. Khi muốn chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* ngẫu nhiên, `argmax` cũng không tự cho phân phối. Policy gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* thay bằng $\pi_\theta(a\mid s)$, thường là mạng xuất phân phối để lấy mẫu. Tối ưu $ J(\theta)=\mathbb E_{\pi_\theta}[G]$ bằng gradient ascent. REINFORCE thu episode, tính return rồi dùng return nhân gradient log xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* hành động trên các bước. Các bài PPO/RLHF *(chú thích: học tăng cường từ phản hồi con người)* và GRPO tiếp tục dùng ý tưởng này. DPO có liên hệ qua mục tiêu thưởng và policy nhưng trực tiếp khớp dữ liệu ưa thích, không cần rollout trong lúc tối ưu.

## Khái niệm

```mermaid
flowchart TD
    S["Đặc trưng trạng thái"] --> P["Logit và phân phối chính sách"]
    P --> A["Lấy mẫu hành động"]
    A --> R["Rollout và phần thưởng"]
    R --> G["Return từ mỗi bước"]
    V["Baseline theo trạng thái"] --> W["Tính lợi thế"]
    G --> W
    P --> L["Gradient log xác suất"]
    W --> U["Cập nhật policy có trọng số"]
    L --> U
```

**Định lý policy gradient.** Bản gốc viết:

$$
\nabla J(\theta) = \mathbb{E}_{\tau \sim \pi_\theta}[ \sum_{t=0}^{T} G_t \cdot \nabla_\theta \log \pi_\theta(a_t \mid s_t) ]
$$

$G_t=\sum_{k=t}^T\gamma^{k-t}r_{k+1}$. Kỳ vọng trên các quỹ đạo $\tau $ lấy dưới $\pi_\theta $. Nếu mục tiêu được định nghĩa chặt là $\mathbb E[G_0]$ có chiết khấu tính từ đầu episode, ước lượng trực tiếp theo thời gian có thêm $\gamma^t $ trước mỗi hạng. Hai cách trùng khi $\gamma=1$.

**Chứng minh.** Vi phân $J(\theta)=\sum_\tau P(\tau;\theta)G(\tau)$. Dùng $\nabla P=P\nabla\log P $. Trong log xác suất quỹ đạo, các số hạng môi trường độc lập với $\theta $ biến mất khi lấy đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)*, chỉ còn $\sum_t\log\pi_\theta(a_t\mid s_t)$. Phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* quá khứ không đóng góp kỳ vọng khi nhân với score của hành động hiện tại.

**Giảm phương sai.**
1. **Trừ baseline.** Thay $G_t $ bằng $ G_t-b(s_t)$. Nếu baseline độc lập với $ a_t $, kỳ vọng của $ b(s_t)\nabla\log\pi(a_t\mid s_t)$ bằng 0. Có thể học $ b(s_t)=\hat V(s_t)$ bằng critic ở Bài 07.
2. **Reward-to-go.** Với từng hành động dùng phần thưởng từ thời điểm đó trở đi. Dùng return cả episode cho mọi bước đưa thêm nhiễu trung bình bằng 0 từ quá khứ.

Gộp lại thành ước lượng REINFORCE có baseline:

$$
\nabla J \approx (1/N) \sum_{i=1}^{N} \sum_{t=0}^{T_i} [ G_t^{(i)} - \hat{V}(s_t^{(i)}) ] \cdot \nabla_\theta \log \pi_\theta(a_t^{(i)} \mid s_t^{(i)})
$$

Đây là tiền thân trực tiếp của A2C và PPO.

**Softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* cho hành động rời rạc.**

$$
\pi_\theta(a \mid s) = \exp(f_\theta(s, a)) / \sum_{a'} \exp(f_\theta(s, a'))
$$

$f_\theta$ xuất một điểm cho mỗi hành động. Gradient là:

$$
\nabla_\theta \log \pi_\theta(a \mid s) = \nabla_\theta f_\theta(s, a) - \sum_{a'} \pi_\theta(a' \mid s) \nabla_\theta f_\theta(s, a')
$$

Nó lấy gradient của logit đã chọn trừ trung bình gradient logit theo phân phối chính sách.

**Gaussian cho hành động liên tục.** $\pi_\theta(a\mid s)=\mathcal N(\mu_\theta(s),\sigma_\theta(s))$ cho phép tính đạo hàm log mật độ. SAC dùng ý tưởng liên quan, cùng các thành phần như reparameterization và xử lý biến đổi giới hạn hành động.

![Bandit hai hành động với thưởng 1 hoặc 0. Nếu logit của hành động tốt là θ, J(θ) = sigmoid(θ).](assets/policy-gradient-landscape.png)

*Bandit hai hành động với thưởng 1 hoặc 0. Nếu logit của hành động tốt là θ, J(θ) = sigmoid(θ).*

## Tự xây dựng

### Bước 1. Mạng chính sách softmax

```python
def policy_logits(theta, state_features):
    return [dot(theta[a], state_features) for a in range(N_ACTIONS)]

def softmax(logits):
    m = max(logits)
    exps = [exp(l - m) for l in logits]
    Z = sum(exps)
    return [e / Z for e in exps]
```

Với bài toán bảng, dùng policy tuyến tính có một vectơ trọng số mỗi hành động. Khi chuyển sang Atari, thay phần đặc trưng bằng CNN và giữ đầu softmax.

### Bước 2. Lấy mẫu và log xác suất

```python
def sample_action(probs, rng):
    x = rng.random()
    cum = 0
    for a, p in enumerate(probs):
        cum += p
        if x <= cum:
            return a
    return len(probs) - 1

def log_prob(probs, a):
    return log(probs[a] + 1e-12)
```

### Bước 3. Rollout lưu log xác suất

```python
def rollout(theta, env, rng, gamma):
    trajectory = []
    s = env.reset()
    while not done:
        logits = policy_logits(theta, s)
        probs = softmax(logits)
        a = sample_action(probs, rng)
        s_next, r, done = env.step(s, a)
        trajectory.append((s, a, r, probs))
        s = s_next
    return trajectory
```

### Bước 4. Cập nhật REINFORCE

```python
def reinforce_step(theta, trajectory, gamma, lr, baseline=0.0):
    returns = compute_returns(trajectory, gamma)
    for (s, a, _, probs), G in zip(trajectory, returns):
        advantage = G - baseline
        grad_log_pi_a = [-p for p in probs]
        grad_log_pi_a[a] += 1.0
        for i in range(N_ACTIONS):
            for j in range(len(s)):
                theta[i][j] += lr * advantage * grad_log_pi_a[i] * s[j]
```

Gradient theo vector logit là $e_a-\pi(\cdot\mid s)$, tức one-hot hành động đã chọn trừ xác suất của từng hành động.

### Bước 5. Thêm baseline

Trung bình chạy của return gần đây có thể giúp GridWorld 4×4 học nhanh hơn. Mốc trong bài là khoảng 500 episode. Dùng $\hat V(s)$ học theo trạng thái để đi tới actor-critic.

## Những lỗi thường gặp

- **Gradient quá lớn.** Return lớn làm nhân tử cập nhật lớn. Có thể chuẩn hóa return hoặc advantage trong batch, rồi theo dõi tác động lên mục tiêu.
- **Entropy sụp sớm.** Chính sách gần tất định quá sớm dễ ngừng khám phá. Thêm entropy bonus $\beta H(\pi(\cdot\mid s))$.
- **Phương sai cao.** REINFORCE thường cần nhiều episode. Thêm critic để giảm phương sai, hoặc giới hạn độ lớn cập nhật chính sách như TRPO/PPO.
- **Hiệu quả mẫu thấp.** On-policy dùng chủ yếu rollout gần đây. Importance sampling giúp tái sử dụng ở mức có kiểm soát nhưng có thể tăng phương sai. PPO dùng tỷ số được clip.
- **Gradient lỗi thời.** Rollout từ 100 episode trước có thể thuộc policy rất khác. Cập nhật từ dữ liệu gần phiên bản chính sách hiện tại.
- **Quy công.** Reward-to-go bỏ đi nhiễu từ thưởng đã nhận trước hành động.

## Ứng dụng

| Tác vụ | Phương pháp |
|---|---|
| Điều khiển liên tục | PPO hoặc SAC với policy Gaussian. |
| RLHF cho LLM | PPO có KL penalty trên chính sách token. |
| Suy luận LLM | GRPO dùng so sánh về thưởng trong nhóm thay critic riêng. |
| Học đa tác tử | Critic tập trung như COMA; MADDPG dùng gradient chính sách tất định. |
| Robot có hành động rời rạc | A2C, A3C hoặc PPO. |
| Chỉ có dữ liệu ưa thích | DPO tối ưu likelihood theo cặp. |

`loss = -advantage * log_prob` là dạng tối thiểu hóa tương ứng với bước ascent có baseline. RLOO và GRPO dùng các biến thể baseline để kiểm soát phương sai.

## Sản phẩm đầu ra

Lưu cấu hình chọn và huấn luyện policy gradient vào `outputs/skill-policy-gradient-trainer.md`.

```markdown
---
name: policy-gradient-trainer
description: Cấu hình REINFORCE, actor–critic hoặc PPO và chẩn đoán phương sai.
version: 1.0.0
phase: 9
lesson: 6
tags: [rl, policy-gradient, reinforce]
---

Với hành động rời rạc hay liên tục, chân trời và thống kê thưởng, hãy trả về:
1. Đầu policy. Softmax cho rời rạc hoặc Gaussian cho liên tục, nêu số tham số.
2. Baseline. Không dùng, trung bình chạy, học `V̂(s)` hoặc critic kiểu A2C.
3. Giảm phương sai. Bật reward-to-go, chọn chuẩn hóa return và mức clip gradient.
4. Entropy bonus. Hệ số β và lịch giảm.
5. Kích thước batch. Số episode mỗi lần cập nhật và độ mới yêu cầu của dữ liệu on-policy.
Mẫu yêu cầu baseline nếu REINFORCE chạy quá 500 bước mỗi episode. Dùng đầu phân phối phù hợp với hành động liên tục. Cảnh báo entropy sụp nếu β = 0 và entropy quan sát dưới 0,1.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/06-policy-gradients-reinforce/outputs/skill-policy-gradient-trainer.md)

## Bài tập

1. **Dễ.** Cài REINFORCE với linear softmax trong GridWorld 4×4. Chạy 1.000 episode khi chưa có baseline. Vẽ đường học và báo độ lệch chuẩn của return.
2. **Trung bình.** Thêm baseline trung bình chạy rồi huấn luyện lại. So hiệu quả mẫu và phương sai. Baseline giảm bao nhiêu bước cần để hội tụ?
3. **Khó.** Thêm entropy bonus $\beta H(\pi)$. Quét $\beta\in\{0,0{,}01,0{,}1,1{,}0\}$. Vẽ return cuối và entropy. Giá trị nào cân bằng tốt nhất?

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|---|---|
| Policy gradient | Gradient của return kỳ vọng theo tham số chính sách. |
| REINFORCE | Ước lượng Monte Carlo bằng return nhân gradient log-policy. |
| Log-derivative trick | $\nabla P=P\nabla\log P$, cho phép vi phân kỳ vọng theo quỹ đạo lấy mẫu. |
| Baseline | Trừ $b(s)$ độc lập với hành động để giảm phương sai. |
| Reward-to-go | Return từ hành động hiện tại trở đi. |
| Entropy bonus | $+\beta H(\pi)$ khuyến khích duy trì phân phối đa dạng. |
| On-policy | Kỳ vọng gradient lấy dưới chính sách đang tối ưu. |
| Advantage | $Q^\pi(s,a)-V^\pi(s)$, có thể ước lượng bằng $ G_t-V(s_t)$. |

## Đọc thêm

- [Williams (1992). Simple Statistical Gradient-Following Algorithms for Connectionist Reinforcement Learning](https://link.springer.com/article/10.1007/BF00992696) · REINFORCE nguyên bản.  
- [Sutton et al. (2000). Policy Gradient Methods for Reinforcement Learning with Function Approximation](https://papers.nips.cc/paper_files/paper/1999/hash/464d828b85b0bed98e80ade0a5c43b0f-Abstract.html) · Định lý policy gradient với xấp xỉ hàm.  
- [Sutton & Barto (2018). Ch. 13 — Policy Gradient Methods](http://incompleteideas.net/book/RLbook2020.pdf) · Trình bày trong giáo trình.  
- [OpenAI Spinning Up — VPG / REINFORCE](https://spinningup.openai.com/en/latest/algorithms/vpg.html) · Giải thích và ví dụ PyTorch.  
- [Peters & Schaal (2008). Reinforcement Learning of Motor Skills with Policy Gradients](https://homes.cs.washington.edu/~todorov/courses/amath579/reading/PolicyGradient.pdf) · Giảm phương sai và hướng natural gradient dẫn tới TRPO/PPO.

---

[← Bài trước](/topics/ai-engineering/sections/reinforcement-learning/lessons/dqn) · [Mục lục Phase 09](/topics/ai-engineering/sections/reinforcement-learning) · [Bài sau →](/topics/ai-engineering/sections/reinforcement-learning/lessons/actor-critic-a2c-a3c)
