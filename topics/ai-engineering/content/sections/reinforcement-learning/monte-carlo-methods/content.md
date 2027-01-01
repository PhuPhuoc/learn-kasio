---
schema: 1
id: monte-carlo-methods
legacyId: phase-09-reinforcement-learning/03-monte-carlo-methods
title: Phương pháp Monte Carlo học từ các episode hoàn chỉnh
order: 3
numLabel: "03"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 09 · Bài 01 (MDP), Bài 02 (Quy hoạch động)
summary: Quy hoạch động cần mô hình chuyển trạng thái. Monte Carlo chạy chính
  sách, đo tổng thưởng qua các episode rồi lấy trung bình. Ý tưởng đơn giản này
  là nền tảng của nhiều phương pháp học từ tương tác.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/03-monte-carlo-methods/docs/en.md
---

## Bài toán

Robot khó tính giải tích phân phối pixel camera sau một lệnh mô-men, thuật toán giá khó tích phân mọi phản ứng của khách và LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* không thể liệt kê mọi phần tiếp theo. Quy hoạch động giả định truy vấn được $P(s'\mid s,a)$ cho mọi cặp. Monte Carlo chỉ cần chạy chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* và thu quỹ đạo `s_0, a_0, r_1, s_1, a_1, r_2, …, s_T`.

Thay mô hình biết trước và Bellman backup tính trực tiếp bằng rollout lấy mẫu và trung bình return. Phương sai tăng, phạm vi ứng dụng rộng hơn. Các bài TD, Q-learning, REINFORCE, PPO và GRPO cũng dùng dữ liệu lấy mẫu, đôi khi kết hợp bootstrap.

## Khái niệm

```mermaid
flowchart TD
    P["Chính sách π"] --> R["Thu rollout hoàn chỉnh"]
    R --> G["Tính return từ cuối về đầu"]
    G --> F["Lượt ghé đầu tiên mỗi trạng thái"]
    G --> A["Mọi lượt ghé trạng thái"]
    F --> V["Cập nhật trung bình V hoặc Q"]
    A --> V
    V --> I["Cải thiện chính sách ε-greedy"]
    I --> P
```

**Ý tưởng chính.** $V^\pi(s)=\mathbb E_\pi[G_t\mid s_t=s]\approx(1/N)\sum_iG^{(i)}(s)$. Mỗi $ G^{(i)}(s)$ là return quan sát sau khi ghé $ s $ dưới $\pi$.

**First-visit và every-visit.** Nếu một episode ghé $s$ nhiều lần, first-visit chỉ dùng return từ lần đầu. Every-visit dùng tất cả. Với episode độc lập, first-visit cho ước lượng không chệch trong thiết lập chuẩn. Every-visit có thể chệch ở mẫu hữu hạn vì số lượt ghé mỗi episode là ngẫu nhiên và có thể tương quan với return. Cả hai nhất quán khi số lượt ghé tăng vô hạn. First-visit dễ phân tích, còn every-visit dùng nhiều dữ liệu mỗi episode hơn.

**Trung bình tăng dần.** Cập nhật trung bình chạy thay vì lưu mọi return:

$$
V_n(s) = V_{n-1}(s) + (1/n) [G_n - V_{n-1}(s)]
$$

Có thể viết $V_{\text{new}}=V_{\text{old}}+\alpha(\text{mục tiêu}-V_{\text{old}})$ với $\alpha=1/n $. Bước hằng $\alpha\in(0,1)$ đặt trọng số lớn hơn lên dữ liệu mới, hữu ích khi chính sách thay đổi. TD tiếp nối đúng dạng cập nhật này.

**Khám phá.** DP duyệt mọi trạng thái. MC chỉ thấy vùng chính sách đi qua. Ba cách tăng độ phủ:
1. **Exploring starts.** Bắt đầu từ cặp $(s,a)$ ngẫu nhiên. Khó áp dụng khi không thể đặt robot vào trạng thái bất kỳ.
2. **ε-greedy.** Chọn hành động tham lam là chủ yếu, chọn ngẫu nhiên với xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* $\epsilon$. Ở môi trường có thể đi tới, cách này hỗ trợ độ phủ mọi cặp.
3. **Off-policy MC.** Thu dữ liệu dưới chính sách hành vi $\mu $, ước lượng chính sách đích $\pi$ qua importance sampling. Có thể phương sai lớn. Đây là bước dẫn tới học từ dữ liệu do chính sách khác sinh ra, kể cả replay buffer.

**Điều khiển Monte Carlo.** Chạy $\pi $, thu một episode, cập nhật $ Q(s,a)$ từ return rồi biến $\pi $ thành ε-greedy theo $ Q $. Lặp lại. Kết luận tiến tới $ Q^*,\pi^*$ cần độ phủ vô hạn, điều kiện bước học Robbins–Monro và chọn chính sách tiến dần về tham lam, chẳng hạn GLIE với $\epsilon\to0$.

![Với bốn hành động và ε = 0,2, lấy ngẫu nhiên mỗi hành động với xác suất 0,05 rồi cộng 0,8 vào hành động tham lam.](assets/epsilon-greedy.png)

*Với bốn hành động và ε = 0,2, lấy ngẫu nhiên mỗi hành động với xác suất 0,05 rồi cộng 0,8 vào hành động tham lam.*

## Tự xây dựng

### Bước 1. Rollout thành danh sách chuyển tiếp

```python
def rollout(env, policy, max_steps=200):
    trajectory = []
    s = env.reset()
    for _ in range(max_steps):
        a = policy(s)
        s_next, r, done = env.step(s, a)
        trajectory.append((s, a, r))
        s = s_next
        if done:
            break
    return trajectory
```

Chỉ cần `env.reset()` và `env.step(s,a)` theo giao diện tối giản kiểu Gym.

### Bước 2. Tính return theo chiều ngược

```python
def returns_from(trajectory, gamma):
    returns = []
    G = 0.0
    for _, _, r in reversed(trajectory):
        G = r + gamma * G
        returns.append(G)
    return list(reversed(returns))
```

Đệ quy $G_t=r_{t+1}+\gamma G_{t+1}$ tính cả chuỗi trong $ O(T)$.

### Bước 3. Đánh giá chính sách first-visit

```python
def mc_policy_evaluation(env, policy, episodes, gamma=0.99):
    V = defaultdict(float)
    counts = defaultdict(int)
    for _ in range(episodes):
        trajectory = rollout(env, policy)
        returns = returns_from(trajectory, gamma)
        seen = set()
        for t, ((s, _, _), G) in enumerate(zip(trajectory, returns)):
            if s in seen:
                continue
            seen.add(s)
            counts[s] += 1
            V[s] += (G - V[s]) / counts[s]
    return V
```

Đánh dấu trạng thái đã gặp, tăng bộ đếm ở lần ghé đầu tiên và cập nhật trung bình.

### Bước 4. Điều khiển ε-greedy on-policy

```python
def mc_control(env, episodes, gamma=0.99, epsilon=0.1):
    Q = defaultdict(lambda: {a: 0.0 for a in ACTIONS})
    counts = defaultdict(lambda: {a: 0 for a in ACTIONS})

    def policy(s):
        if random() < epsilon:
            return choice(ACTIONS)
        return max(Q[s], key=Q[s].get)

    for _ in range(episodes):
        trajectory = rollout(env, policy)
        returns = returns_from(trajectory, gamma)
        seen = set()
        for (s, a, _), G in zip(trajectory, returns):
            if (s, a) in seen:
                continue
            seen.add((s, a))
            counts[s][a] += 1
            Q[s][a] += (G - Q[s][a]) / counts[s][a]
    return Q, policy
```

### Bước 5. So với nghiệm DP

Ước lượng $V^\pi$ tiến tới nghiệm Bài 02 khi số episode tăng. Bài gốc nêu mốc 50.000 episode trên GridWorld 4×4 có thể cho sai số khoảng 0,1. Độ lệch phụ thuộc seed, giới hạn episode và cách tính.

## Những lỗi thường gặp

- **Episode không kết thúc.** Đặt `max_steps` khi cần. Nếu hết thời hạn được tính là thất bại thì phản ánh điều đó trong mục tiêu. Cắt một episode đang tiếp diễn có thể làm return sai lệch.
- **Phương sai.** MC dùng toàn bộ return. Một phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* bất thường cuối episode dài có thể ảnh hưởng các ước lượng sớm. TD giảm phương sai bằng bootstrap.
- **Độ phủ thấp.** Chính sách tham lam trên $Q$ mới dễ chỉ thử một hành động khi hòa. Dùng ε-greedy, exploring starts hoặc UCB.
- **Chính sách thay đổi.** Return cũ đến từ chính sách khác. Bước học α hằng giúp theo dõi những thay đổi gần đây tốt hơn trung bình đều.
- **Importance sampling off-policy.** Tích các tỷ số $\pi(a\mid s)/\mu(a\mid s)$ theo quỹ đạo khiến phương sai tăng theo chân trời. Thử weighted hoặc per-decision IS, hoặc TD.

## Ứng dụng

| Tác vụ | Vai trò của Monte Carlo |
|---|---|
| Blackjack hoặc poker | Episode kết thúc tự nhiên để đo return. |
| Đánh giá chính sách đã ghi log | Lấy trung bình return của quỹ đạo chính sách cần chấm. |
| MCTS | Dùng rollout hoặc giá trị ở lá để dẫn tìm kiếm. |
| Đánh giá RL cho LLM | Lấy trung bình điểm qua các câu trả lời đã lấy mẫu. |
| Baseline cho PPO | $A_t=G_t-V(s_t)$ có thể dùng return Monte Carlo. |
| Dạy RL | Thấy trực tiếp cách rollout tạo tín hiệu giá trị. |

Các phương pháp deep RL có thể dùng $n$-step return hoặc GAE để kết hợp return dài hơn với bootstrap.

## Sản phẩm đầu ra

Lưu mẫu đánh giá Monte Carlo vào `outputs/skill-mc-evaluator.md`.

```markdown
---
name: mc-evaluator
description: Đánh giá chính sách bằng rollout Monte Carlo, báo cáo hội tụ và so DP khi có nghiệm tham chiếu.
version: 1.0.0
phase: 9
lesson: 3
tags: [rl, monte-carlo, evaluation]
---

Với môi trường có episode, giao diện reset/step và một policy, hãy trả về:
1. Phương pháp. First-visit hoặc every-visit MC, kèm lý do.
2. Ngân sách episode. Số lượt, chẩn đoán phương sai và sai số chuẩn dự kiến.
3. Khám phá. Lịch ε nếu cần hoặc exploring starts.
4. Mốc so sánh. V* từ DP nếu là bài toán bảng, hoặc mốc thực nghiệm từ Q-learning/PPO.
5. Kết thúc. Giới hạn bước, thời điểm cắt và cách xử lý quỹ đạo chưa kết thúc.
Khi bài toán liên tục, cần chân trời hữu hạn cho phép đo MC. Mẫu yêu cầu ít nhất 100 episode có ghé mỗi trạng thái trước khi báo V^π ở bài toán bảng. Đánh dấu policy tất định nếu độ phủ có thể thiếu.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/03-monte-carlo-methods/outputs/skill-mc-evaluator.md)

## Bài tập

1. **Dễ.** Cài first-visit MC để đánh giá chính sách đều trên lưới 4×4. Chạy 10.000 episode. Vẽ $V(0,0)$ theo số episode và đánh dấu đáp án DP.
2. **Trung bình.** Cài điều khiển ε-greedy MC với $\epsilon\in\{0{,}01,0{,}1,0{,}3\}$. So trung bình return sau 20.000 episode. Đường cong có dạng gì và cho thấy đánh đổi nào?
3. **Khó.** Cài off-policy MC với importance sampling. Thu dữ liệu dưới chính sách đều $\mu $ để ước lượng $ V^\pi$ cho chính sách tối ưu tất định. So IS thường, per-decision IS và weighted IS theo phương sai.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|---|---|
| Monte Carlo | Lấy trung bình mẫu để ước lượng kỳ vọng. |
| $G_t $ | Tổng thưởng chiết khấu đến hết episode, theo quy ước thưởng ở chuyển tiếp $\sum_{k\ge0}\gamma^k r_{t+k+1}$. |
| First-visit MC | Mỗi trạng thái chỉ đóng góp ở lần ghé đầu trong episode. |
| Every-visit MC | Dùng mọi lần ghé, nhất quán khi cỡ mẫu tăng. |
| ε-greedy | Chọn ngẫu nhiên với xác suất $\epsilon$, còn lại chọn tham lam. |
| Importance sampling | Hiệu chỉnh khác biệt phân phối bằng các tỷ số $\pi/\mu$. |
| On-policy | Chính sách tạo dữ liệu là chính sách cần học, như MC cơ bản, PPO và SARSA. |
| Off-policy | Hai chính sách khác nhau, như MC có IS, Q-learning và DQN. |

## Đọc thêm

- [Sutton & Barto (2018). Ch. 5 — Monte Carlo Methods](http://incompleteideas.net/book/RLbook2020.pdf) · Chương chuyên về Monte Carlo.  
- [Singh & Sutton (1996). Reinforcement Learning with Replacing Eligibility Traces](https://link.springer.com/article/10.1007/BF00114726) · Phân tích first-visit và every-visit.  
- [Precup, Sutton, Singh (2000). Eligibility Traces for Off-Policy Policy Evaluation](http://incompleteideas.net/papers/PSS-00.pdf) · Đánh giá off-policy và kiểm soát phương sai.  
- [Mahmood et al. (2014). Weighted Importance Sampling for Off-Policy Learning](https://arxiv.org/abs/1404.6362) · Bộ ước lượng weighted IS.  
- [Tesauro (1995). TD-Gammon, A Self-Teaching Backgammon Program](https://dl.acm.org/doi/10.1145/203330.203343) · TD-Gammon và self-play ở quy mô lớn.

---

[← Bài trước](/topics/ai-engineering/sections/reinforcement-learning/lessons/dynamic-programming) · [Mục lục Phase 09](/topics/ai-engineering/sections/reinforcement-learning) · [Bài sau →](/topics/ai-engineering/sections/reinforcement-learning/lessons/q-learning-sarsa)
