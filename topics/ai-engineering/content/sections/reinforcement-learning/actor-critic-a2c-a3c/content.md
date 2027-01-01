---
schema: 1
id: actor-critic-a2c-a3c
legacyId: phase-09-reinforcement-learning/07-actor-critic-a2c-a3c
title: Actor–Critic với A2C và A3C
order: 7
numLabel: "07"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 09 · Bài 04 (TD), Bài 06 (REINFORCE)
summary: Return Monte Carlo trong REINFORCE có phương sai cao. Thêm critic học
  $\hat V(s)$ rồi lấy return trừ baseline đó để ước lượng lợi thế. A2C thu và
  cập nhật đồng bộ, còn A3C để các worker cập nhật bất đồng bộ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/docs/en.md
---

## Bài toán

Return Monte Carlo $G_t $ có thể chênh một bậc độ lớn giữa các episode. Khi nhân với $\nabla\log\pi $, ước lượng gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* dễ nhiễu, khiến REINFORCE cần hàng nghìn episode để tạo thay đổi đáng kể. Trừ một baseline chỉ phụ thuộc trạng thái giữ nguyên kỳ vọng gradient. Baseline ước lượng giá trị $\hat V(s_t)$ giúp giảm phương sai. Tín hiệu nhân với gradient log-policy là lợi thế:

$$
A(s, a) = G - \hat{V}(s)
$$

Nếu $G>\hat V(s)$, hành động cho kết quả vượt mức kỳ vọng từ trạng thái. Trong actor–critic, critic cung cấp tín hiệu này cho actor. Các kiến trúc A2C, A3C, PPO, SAC và IMPALA phát triển những biến thể riêng.

## Khái niệm

```mermaid
flowchart TD
    S["Trạng thái"] --> A["Actor tạo phân phối"]
    S --> C["Critic ước lượng V"]
    A --> E["Lấy hành động và bước môi trường"]
    E --> R["Thưởng và trạng thái kế"]
    C --> D["Lập lợi thế và đích giá trị"]
    R --> D
    D -->|"Lợi thế"| A
    D -->|"Loss dự đoán giá trị"| C
```

**Hai vai trò trong cùng mục tiêu.**

- **Actor** $\pi_\theta(a\mid s)$ lấy mẫu hành động và học bằng policy gradient.
- **Critic** $V_\phi(s)$ ước lượng return kỳ vọng, học hồi quy bình phương giữa dự đoán và đích.

**Ước lượng lợi thế.** MC dùng $A_t=G_t-V_\phi(s_t)$, thường nhiễu hơn. TD dùng $ A_t=r_{t+1}+\gamma V_\phi(s_{t+1})-V_\phi(s_t)$, còn gọi là TD residual $\delta_t$. Bootstrap giảm phương sai nhưng có thể chệch do critic xấp xỉ.

**Lợi thế $n $ bước.** Dùng phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* thật trong $ n$ bước rồi bootstrap:

$$
A_t^{(n)} = r_{t+1} + \gamma r_{t+2} + \ldots + \gamma^{n-1} r_{t+n} + \gamma^n V_\phi(s_{t+n}) - V_\phi(s_t)
$$

$n=1$ là TD một bước. Đi hết episode với giá trị cuối bằng 0 cho return MC. Bài gốc nêu các ví dụ rollout 5 bước cho Atari và 2.048 bước đối với một số cấu hình PPO MuJoCo. Chân trời rollout và chân trời dùng để lập đích có thể khác nhau.

**Generalized Advantage Estimation (GAE).** Schulman và cộng sự (2016) dùng trung bình có trọng số hàm mũ của lợi thế nhiều bước:

$$
A_t^{\text{GAE}} = \sum_{l=0}^{\infty} (\gamma \lambda)^l \delta_{t+l}
$$

$\lambda=0 $ tương ứng TD. $\lambda=1 $ với episode hoàn chỉnh cho return MC trừ baseline. Khi cắt rollout trước điểm kết thúc, vẫn có bootstrap cuối đoạn. Thử $\lambda=0{,}95$ làm mốc rồi điều chỉnh đánh đổi thiên lệch và phương sai.

**A2C đồng bộ.** Thu $T $ bước trên $ N$ môi trường song song, tính advantage từng bước, gộp batch *(chú thích: nhóm mẫu xử lý cùng lúc)* rồi cập nhật hai mạng.

**A3C bất đồng bộ.** Mỗi worker chạy một môi trường, tính gradient cục bộ rồi đẩy lên tham số dùng chung. Quỹ đạo khác nhau làm gradient bớt tương quan mà không cần replay. A3C chạy được trên nhiều CPU. Batch đồng bộ của A2C dễ tận dụng GPU.

**Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* kết hợp.**

$$
L(\theta, \phi) = -\mathbb{E}[ A_t \cdot \log \pi_\theta(a_t \mid s_t) ] + c_v \cdot \mathbb{E}[(V_\phi(s_t) - G_t)^2] - c_e \cdot \mathbb{E}[H(\pi_\theta(\cdot \mid s_t))]
$$

Ba thành phần là loss chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*, hồi quy giá trị và thưởng entropy. Có thể bắt đầu ở `c_v ≈ 0.5` và `c_e ≈ 0.01`.

![Ví dụ trên một chuyển tiếp: r = 1, γ = 0,9, V(s) = 2 và V(s′) = 3, nên δ = 1 + 0,9 × 3 − 2 = 1,7.](assets/actor-critic.png)

*Ví dụ trên một chuyển tiếp: r = 1, γ = 0,9, V(s) = 2 và V(s′) = 3, nên δ = 1 + 0,9 × 3 − 2 = 1,7.*

## Tự xây dựng

### Bước 1. Critic

Dùng $V_\phi(s)=w\cdot\mathrm{features}(s)$ với MSE:

```python
def critic_update(w, x, target, lr):
    v_hat = dot(w, x)
    err = target - v_hat
    for j in range(len(w)):
        w[j] += lr * err * x[j]
    return v_hat
```

Critic tuyến tính có thể hội tụ sau vài trăm episode trong môi trường nhỏ. Với Atari, dùng CNN chung rồi tách đầu giá trị.

### Bước 2. Lợi thế nhiều bước

Cho rollout dài $T $ và giá trị bootstrap cuối $ V(s_T)$:

```python
def compute_advantages(rewards, values, gamma=0.99, lam=0.95, last_value=0.0):
    advantages = [0.0] * len(rewards)
    gae = 0.0
    for t in reversed(range(len(rewards))):
        next_v = values[t + 1] if t + 1 < len(values) else last_value
        delta = rewards[t] + gamma * next_v - values[t]
        gae = delta + gamma * lam * gae
        advantages[t] = gae
    returns = [a + v for a, v in zip(advantages, values)]
    return advantages, returns
```

`returns` là mục tiêu critic, còn `advantages` nhân với $\nabla\log\pi$.

### Bước 3. Cập nhật kết hợp

```python
for step_i, (x, a, _r, probs) in enumerate(traj):
    adv = advantages[step_i]
    target_v = returns[step_i]

    # critic
    critic_update(w, x, target_v, lr_v)

    # actor
    for i in range(N_ACTIONS):
        grad_logpi = (1.0 if i == a else 0.0) - probs[i]
        for j in range(N_FEAT):
            theta[i][j] += lr_a * adv * grad_logpi * x[j]
```

Dùng mỗi rollout cho một cập nhật on-policy, với learning rate riêng cho hai vai trò.

### Bước 4. Song song hóa A3C và A2C

- **A3C.** Chạy $N$ worker, từng worker có môi trường, lượt forward và bản sao tham số cục bộ. Đẩy gradient định kỳ về mô hình chung. Triển khai gốc dùng cập nhật không khóa; độ lệch phiên bản tham số có thể ảnh hưởng kết quả.
- **A2C.** Gom quan sát $N$ môi trường thành `[N, obs_dim]` rồi forward/backward theo lô. Tận dụng GPU và dễ theo dõi thứ tự cập nhật.

Ví dụ của bài dùng một luồng để dễ đọc. Khi mở rộng, ghép quan sát các môi trường trước khi đưa vào mạng.

## Những lỗi thường gặp

- **Critic lúc đầu thiếu chính xác.** Thử làm nóng critic hoặc hạ learning rate của actor, nhất là khi lợi thế bootstrap nhiễu.
- **Thang lợi thế.** Chuẩn hóa trung bình 0 và độ lệch chuẩn 1 theo batch nếu cần độ lớn cập nhật ổn định.
- **Trích đặc trưng ảnh.** Dùng thân mạng chung và hai đầu tách biệt để cả hai loss huấn luyện phần đặc trưng.
- **Dùng rollout quá nhiều lần.** A2C thường dùng một lượt. Cập nhật thêm làm policy lệch khỏi bản đã thu mẫu. PPO đưa tỷ số xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* vào mục tiêu.
- **Entropy giảm sớm.** Có thể tăng $c_e$ để duy trì khám phá.
- **Thang phần thưởng.** Đổi thang thưởng đổi thang advantage. Có thể chuẩn hóa bằng độ lệch chuẩn chạy.

## Ứng dụng

| Phương pháp | Liên hệ với A2C |
|---|---|
| PPO | Actor–critic với tỷ số giới hạn để cập nhật nhiều epoch. |
| IMPALA | Tách actor và learner, dùng V-trace hiệu chỉnh off-policy. |
| SAC | Actor–critic off-policy có mục tiêu entropy và soft value. |
| GRPO | Lợi thế tương đối theo nhóm, thường không cần critic riêng. |
| DPO | Tối ưu dữ liệu ưa thích theo cặp, liên hệ qua mục tiêu policy điều chuẩn. |
| AlphaStar/OpenAI Five | Ví dụ đại quy mô kết hợp policy RL với league, self-play hoặc huấn luyện bắt chước tùy hệ thống. |

## Sản phẩm đầu ra

Lưu mẫu huấn luyện actor–critic vào `outputs/skill-actor-critic-trainer.md`.

```markdown
---
name: actor-critic-trainer
description: Đặc tả A2C, A3C hoặc GAE theo môi trường, cách ước lượng lợi thế và trọng số loss.
version: 1.0.0
phase: 9
lesson: 7
tags: [rl, actor-critic, gae]
---

Với môi trường và ngân sách tính toán, hãy trả về:
1. Song song. A2C batch GPU hoặc A3C bất đồng bộ CPU, kèm số worker.
2. Độ dài rollout T. Số bước mỗi môi trường cho mỗi cập nhật.
3. Ước lượng lợi thế. Chọn n-step hoặc GAE và nêu λ.
4. Trọng số loss. `c_v` cho giá trị, `c_e` cho entropy và mức clip gradient.
5. Learning rate. Nêu cho actor và critic, tách riêng nếu phù hợp.
Mẫu khuyên nhiều worker khi chân trời vượt 1.000 bước, và chuẩn hóa lợi thế trước khi đưa vào dùng. Đánh dấu entropy sụp nếu `c_e = 0` và entropy quan sát dưới 0,1.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/07-actor-critic-a2c-a3c/outputs/skill-actor-critic-trainer.md)

## Bài tập

1. **Dễ.** Huấn luyện actor–critic với lợi thế MC $G_t-V(s_t)$ trong GridWorld 4×4. So hiệu quả mẫu với REINFORCE có baseline trung bình chạy ở Bài 06.
2. **Trung bình.** Dùng lợi thế TD $r+\gamma V(s')-V(s)$. Đo phương sai của từng batch advantage. Mức giảm là bao nhiêu?
3. **Khó.** Cài GAE($\lambda $) và quét $\{0,0{,}5,0{,}9,0{,}95,1\}$. Vẽ return cuối so với hiệu quả mẫu và tìm điểm cân bằng thiên lệch–phương sai.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|---|---|
| Actor | Mạng chính sách $\pi_\theta$, cập nhật bằng policy gradient. |
| Critic | Mạng giá trị $V_\phi$ học từ return hoặc đích TD. |
| Advantage | $Q(s,a)-V(s)$ hoặc một ước lượng của nó. |
| TD residual | $\delta_t=r+\gamma V(s')-V(s)$. |
| GAE | Trung bình theo trọng số mũ của lợi thế nhiều bước. |
| A2C | Gom dữ liệu đồng bộ từ nhiều môi trường. |
| A3C | Worker gửi gradient bất đồng bộ về tham số chung. |
| Bootstrap | Dùng $\gamma^n V(s_{t+n})$ để đóng tổng ở điểm cắt. |

## Đọc thêm

- [Mnih et al. (2016). Asynchronous Methods for Deep Reinforcement Learning](https://arxiv.org/abs/1602.01783) · A3C bất đồng bộ.  
- [Schulman et al. (2016). High-Dimensional Continuous Control Using Generalized Advantage Estimation](https://arxiv.org/abs/1506.02438) · GAE.  
- [Sutton & Barto (2018). Ch. 13 — Actor-Critic Methods](http://incompleteideas.net/book/RLbook2020.pdf) · Nền tảng actor–critic và xấp xỉ hàm ở Chương 9.  
- [Espeholt et al. (2018). IMPALA](https://arxiv.org/abs/1802.01561) · IMPALA phân tán với V-trace.  
- [OpenAI Baselines / Stable-Baselines3](https://stable-baselines3.readthedocs.io/) · Các hiện thực A2C/PPO dùng thực tế.  
- [Konda & Tsitsiklis (2000). Actor-Critic Algorithms](https://papers.nips.cc/paper/1786-actor-critic-algorithms) · Kết quả hội tụ actor–critic hai thang thời gian.

---

[← Bài trước](/topics/ai-engineering/sections/reinforcement-learning/lessons/policy-gradients-reinforce) · [Mục lục Phase 09](/topics/ai-engineering/sections/reinforcement-learning) · [Bài sau →](/topics/ai-engineering/sections/reinforcement-learning/lessons/ppo)
