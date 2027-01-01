---
schema: 1
id: q-learning-sarsa
legacyId: phase-09-reinforcement-learning/04-q-learning-sarsa
title: "Sai phân thời gian: Q-learning và SARSA"
order: 4
numLabel: "04"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 09 · Bài 01 (MDP), Bài 02 (Quy hoạch động), Bài 03 (Monte Carlo)
summary: Monte Carlo đợi hết episode. Temporal Difference (TD) cập nhật sau mỗi
  bước bằng giá trị ước lượng của bước kế. Q-learning dùng mục tiêu tham lam
  trong khi vẫn khám phá. SARSA đưa hành động thực tế của chính sách vào mục
  tiêu. Khác biệt nằm trên một dòng code.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/04-q-learning-sarsa/docs/en.md
---

## Bài toán

Monte Carlo cần episode kết thúc và chỉ cập nhật khi có return. Với 1.000 bước, lần cập nhật đầu phải chờ đủ 1.000 bước. Ước lượng thường ít chệch nhưng phương sai cao. DP tính kỳ vọng qua mô hình đã biết. TD chỉ cần một chuyển tiếp $(s,a,r,s')$, lập đích $ r+\gamma V(s')$ rồi dịch $ V(s)$ về phía đích. Giá trị xấp xỉ ở vế phải có thể đưa thiên lệch vào, đổi lại phương sai thấp hơn và học ngay từ bước đầu. DQN, A2C, PPO và SAC đều có thành phần phát triển từ cập nhật này.

## Khái niệm

```mermaid
flowchart TD
    T["Chuyển tiếp s, a, r, s′"] --> Q["Q-learning"]
    T --> S["SARSA"]
    T --> E["Expected SARSA"]
    Q --> M["Dùng Q lớn nhất ở s′"]
    S --> A["Dùng Q của hành động thực tế a′"]
    E --> W["Lấy kỳ vọng theo π ở s′"]
    M --> U["Ghép thưởng và tính sai số TD"]
    A --> U
    W --> U
```

**TD(0) cho $V$.**

$$
V(s) \leftarrow V(s) + \alpha [r + \gamma V(s') - V(s)]
$$

Phần trong ngoặc là sai số TD $\delta=r+\gamma V(s')-V(s)$, tương tự $ G_t-V(s_t)$ trong MC. Ở bài toán bảng, khi mọi trạng thái được ghé vô hạn và bước học thỏa điều kiện Robbins–Monro ($\sum\alpha=\infty $, $\sum\alpha^2<\infty$), TD(0) có điều kiện hội tụ chuẩn.

**Q-learning.** Điều khiển off-policy:

$$
Q(s, a) \leftarrow Q(s, a) + \alpha [r + \gamma \max_{a'} Q(s', a') - Q(s, a)]
$$

`max` phản ánh giả định từ $s'$ sẽ chọn tham lam, dù dữ liệu đến từ ε-greedy. Nhờ tách mục tiêu và chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* hành vi, Q-learning học $ Q^*$ khi đủ khám phá. Mnih và cộng sự (2015) đưa ý tưởng này lên mạng sâu với Atari.

**SARSA.** Điều khiển on-policy:

$$
Q(s, a) \leftarrow Q(s, a) + \alpha [r + \gamma Q(s', a') - Q(s, a)]
$$

Tên viết tắt theo $(s,a,r,s',a')$. SARSA dùng $ a'$ mà chính sách thực sự chọn. Với chính sách cố định, mục tiêu là $ Q^\pi $. Trong điều khiển, lịch khám phá thích hợp tiến tới tham lam cho phép hướng tới $ Q^*$.

**CliffWalking.** Rơi xuống vách bị −100 điểm. Q-learning học đường ngắn dọc mép vách, nên vẫn có thể rơi trong lúc khám phá. SARSA tính cả rủi ro hành động khám phá và thường chọn lùi xa mép. Khi $\epsilon$ tiến về 0 theo lịch thỏa điều kiện hội tụ, hai cách đều có thể tiến tới chính sách tối ưu.

**Expected SARSA.** Dùng kỳ vọng của hành động ở trạng thái kế:

$$
Q(s, a) \leftarrow Q(s, a) + \alpha [r + \gamma \sum_{a'} \pi(a' \mid s') Q(s', a') - Q(s, a)]
$$

Tính kỳ vọng loại bỏ dao động do lấy mẫu $a'$. Khi dùng cùng $\pi$, mục tiêu on-policy vẫn giữ nguyên.

**TD nhiều bước và TD($\lambda $).** Thu $ n $ phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* rồi bootstrap ở bước $ n $. $ n=1 $ là TD đúng một bước. Đi hết episode cho return Monte Carlo. TD($\lambda $) phối hợp các return theo trọng số hình học $(1-\lambda)\lambda^{n-1}$, kể cả hiệu chỉnh ở cuối episode. Deep RL thường dùng đoạn 3–20 bước trong các ví dụ của bài.

![Hai tuyến minh họa trên CliffWalking 4×12. Khi còn khám phá, đích SARSA tính cả rủi ro rơi ở bước sau.](assets/qlearning-gridworld.png)

*Hai tuyến minh họa trên CliffWalking 4×12. Khi còn khám phá, đích SARSA tính cả rủi ro rơi ở bước sau.*

## Tự xây dựng

### Bước 1. SARSA với ε-greedy

```python
def sarsa(env, episodes, alpha=0.1, gamma=0.99, epsilon=0.1):
    Q = defaultdict(lambda: {a: 0.0 for a in ACTIONS})

    def choose(s):
        if random() < epsilon:
            return choice(ACTIONS)
        return max(Q[s], key=Q[s].get)

    for _ in range(episodes):
        s = env.reset()
        a = choose(s)
        while True:
            s_next, r, done = env.step(s, a)
            a_next = choose(s_next) if not done else None
            target = r + (gamma * Q[s_next][a_next] if not done else 0.0)
            Q[s][a] += alpha * (target - Q[s][a])
            if done:
                break
            s, a = s_next, a_next
    return Q
```

Dòng xác định mục tiêu là chỗ cần đối chiếu với Q-learning.

### Bước 2. Q-learning

```python
def q_learning(env, episodes, alpha=0.1, gamma=0.99, epsilon=0.1):
    Q = defaultdict(lambda: {a: 0.0 for a in ACTIONS})
    for _ in range(episodes):
        s = env.reset()
        while True:
            a = choose(s, Q, epsilon)
            s_next, r, done = env.step(s, a)
            target = r + (gamma * max(Q[s_next].values()) if not done else 0.0)
            Q[s][a] += alpha * (target - Q[s][a])
            if done:
                break
            s = s_next
    return Q
```

Dùng `max` để tách giá trị đích khỏi hành động đã lấy mẫu.

### Bước 3. Đường cong học

Theo dõi return trung bình mỗi 100 episode. Q-learning có thể học nhanh hơn ở GridWorld tất định; SARSA dè dặt hơn trong CliffWalking. Với `code/main.py`, bài gốc nêu cả hai gần tối ưu sau khoảng 2.000 episode khi $\alpha=0{,}1,\epsilon=0{,}1$.

### Bước 4. Đối chiếu DP

Dùng $V^*$ từ lặp giá trị Bài 02 để lập $ Q^*$ rồi đo $\max_{s,a}|Q_{\text{learned}}(s,a)-Q^*(s,a)|$. Bài gốc nêu mốc khoảng 0,5 sau 10.000 episode. Khi so SARSA có ε cố định, cũng cần dùng $ Q^\pi$ của chính sách còn khám phá làm đối chứng.

## Những lỗi thường gặp

- **Khởi tạo Q.** $Q=0$ là khởi tạo lạc quan với bài phạt âm. Khởi tạo bi quan có thể khiến chính sách tham lam mắc kẹt.
- **Lịch α.** Bước hằng hữu ích khi môi trường thay đổi. $\alpha_n=1/n$ có ý nghĩa hội tụ; trong thực hành thử `[0.05,0.3]` và xem đường học.
- **Lịch ε.** Có thể giảm từ 1,0 về 0,05 trong thực hành. GLIE yêu cầu vẫn khám phá vô hạn trong lúc $\epsilon\to0$ cho các kết quả hội tụ tương ứng.
- **Thiên lệch phép max.** Max trên các $Q$ nhiễu thiên lên. Double Q-learning dùng hai bộ ước lượng để giảm vấn đề.
- **Cắt episode.** TD có thể học trong quá trình liên tục. Khi dừng chỉ do giới hạn thời gian, thường vẫn bootstrap nếu trạng thái chưa kết thúc tự nhiên.
- **Khóa trạng thái.** Dùng khóa hash được, ví dụ tuple thay list. Với tọa độ thực, dùng biểu diễn rời rạc có kiểm soát.

## Ứng dụng

| Tác vụ | Phương pháp | Lý do |
|---|---|---|
| Môi trường bảng nhỏ | Q-learning | Học giá trị theo chính sách đích tham lam. |
| Cần xét rủi ro khám phá | SARSA/Expected SARSA | Đưa lựa chọn thực của chính sách vào mục tiêu. |
| Trạng thái nhiều chiều | DQN | Q-network, replay buffer và mạng đích. |
| Hành động liên tục | SAC/TD3 | Q-network học TD, actor sinh hành động. |
| RL cho LLM | PPO hoặc GRPO | PPO có thể dùng GAE/TD. GRPO dùng baseline theo nhóm trong cấu hình chuẩn. |
| Offline RL | CQL/IQL | Kiểm soát lệch phân phối khi học ước lượng giá trị từ log. |

## Sản phẩm đầu ra

Lưu mẫu chọn Q-learning, SARSA hoặc Expected SARSA vào `outputs/skill-td-agent.md`.

```markdown
---
name: td-agent
description: Chọn Q-learning, SARSA hoặc Expected SARSA cho RL bảng hoặc ít đặc trưng.
version: 1.0.0
phase: 9
lesson: 4
tags: [rl, td-learning, q-learning, sarsa]
---

Với môi trường bảng hoặc có ít đặc trưng, hãy trả về:
1. Thuật toán. Q-learning, SARSA, Expected SARSA hoặc biến thể nhiều bước. Giải thích theo on-policy, off-policy và phương sai.
2. Siêu tham số. α, γ, ε và lịch giảm.
3. Khởi tạo. Q_0 lạc quan hoặc bằng 0, cùng lý do.
4. Chẩn đoán. Đường học đích, sai số tuyệt đối |Q - Q*| khi tính được DP.
5. Khi đưa vào chạy. Nêu cách khám phá lúc suy luận và có cần sự dè dặt của SARSA không.
Mẫu khuyên chuyển khỏi TD bảng khi không gian vượt 10⁶ trạng thái. Với Q-learning, nêu thiên lệch do max. Nếu giữ ε = 1 suốt quá trình, đánh dấu rằng policy hành vi luôn khám phá.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/04-q-learning-sarsa/outputs/skill-td-agent.md)

## Bài tập

1. **Dễ.** Cài Q-learning và SARSA trên GridWorld 4×4. Vẽ đường trung bình mỗi 100 episode trong 2.000 episode. Cách nào hội tụ nhanh hơn?
2. **Trung bình.** Tạo CliffWalking 4×12, phần vách nhận −100 và quay về điểm đầu. So chính sách cuối. Ghi hình hai tuyến đường và xác định tuyến nào gần vách hơn.
3. **Khó.** Cài Double Q-learning. Thêm nhiễu Gaussian $\sigma=5 $ vào thưởng mỗi bước. Kiểm tra Q-learning có đánh giá $ V^*(0,0)$ cao hơn chuẩn đáng kể và Double Q-learning có giảm độ lệch không.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|---|---|
| Sai số TD | $\delta=r+\gamma V(s')-V(s)$, phần chênh của đích bootstrap. |
| TD(0) | Cập nhật sau từng chuyển tiếp dựa vào giá trị ở bước kế. |
| Q-learning | TD off-policy với max trên hành động kế, nhắm $Q^*$. |
| SARSA | TD on-policy dùng đúng hành động kế được lấy mẫu. |
| Expected SARSA | Thay hành động kế lấy mẫu bằng kỳ vọng theo $\pi$. |
| GLIE | Tiến về tham lam trong giới hạn và vẫn khám phá vô hạn. |
| Bootstrapping | Dùng ước lượng hiện tại làm một phần của mục tiêu. |
| Maximization bias | Max trên ước lượng nhiễu tạo thiên lệch tăng. |

## Đọc thêm

- [Watkins & Dayan (1992). Q-learning](https://link.springer.com/article/10.1007/BF00992698) · Q-learning và chứng minh hội tụ.  
- [Sutton & Barto (2018). Ch. 6 — Temporal-Difference Learning](http://incompleteideas.net/book/RLbook2020.pdf) · TD(0), SARSA, Q-learning và Expected SARSA.  
- [Hasselt (2010). Double Q-learning](https://papers.nips.cc/paper_files/paper/2010/hash/091d584fced301b442654dd8c23b3fc9-Abstract.html) · Double Q-learning giảm thiên lệch max.  
- [Seijen, Hasselt, Whiteson, Wiering (2009). A Theoretical and Empirical Analysis of Expected SARSA](https://ieeexplore.ieee.org/document/4927542) · Phân tích Expected SARSA.  
- [Rummery & Niranjan (1994). On-line Q-learning using connectionist systems](https://www.researchgate.net/publication/2500611_On-Line_Q-Learning_Using_Connectionist_Systems) · Nguồn gốc SARSA dưới tên modified connectionist Q-learning.  
- [Sutton & Barto (2018). Ch. 7 — n-step Bootstrapping](http://incompleteideas.net/book/RLbook2020.pdf) · Từ TD một bước tới nhiều bước, eligibility trace và GAE.

---

[← Bài trước](/topics/ai-engineering/sections/reinforcement-learning/lessons/monte-carlo-methods) · [Mục lục Phase 09](/topics/ai-engineering/sections/reinforcement-learning) · [Bài sau →](/topics/ai-engineering/sections/reinforcement-learning/lessons/dqn)
