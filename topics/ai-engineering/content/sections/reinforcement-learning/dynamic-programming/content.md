---
schema: 1
id: dynamic-programming
legacyId: phase-09-reinforcement-learning/02-dynamic-programming
title: "Quy hoạch động: lặp chính sách và lặp giá trị"
order: 2
numLabel: "02"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 09 · Bài 01 (MDP)
summary: Khi đã biết hàm chuyển và hàm thưởng, có thể lặp Bellman cho tới khi $V
  $ hoặc $\pi$ ổn định. Nghiệm quy hoạch động là mốc để đối chiếu phương pháp
  học từ mẫu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/02-dynamic-programming/docs/en.md
---

## Bài toán

Giả sử có thể truy vấn $P(s'\mid s,a)$ và $ R(s,a,s')$ cho mọi cặp. Ví dụ người quản lý tồn kho biết phân phối nhu cầu, luật cờ mô tả nước đi và GridWorld có thể viết bằng vài dòng Python. Khi chỉ có khả năng lấy mẫu, ta dùng Q-learning, PPO hoặc REINFORCE. Khi có mô hình, quy hoạch động (DP) giải trực tiếp từ phương trình Bellman đã có từ năm 1957.

DP cho nghiệm tham chiếu ở GridWorld, FrozenLake và CliffWalking. Chênh lệch lớn giữa $V^*(s_0)$ học từ mẫu và giá trị DP là dấu hiệu cần rà triển khai hoặc độ hội tụ. Hoạch định, MCTS, tìm kiếm của AlphaZero và một số dạng offline/model-based RL cũng truyền giá trị từ trạng thái sau về trước.

## Khái niệm

```mermaid
flowchart TD
    M["Mô hình chuyển và thưởng"] --> P["Khởi tạo chính sách"]
    P --> E["Đánh giá V theo π"]
    E --> I["Lấy hành động tham lam"]
    I --> Q{"Chính sách ổn định?"}
    Q -->|"Chưa"| E
    M --> V["Khởi tạo V"]
    V --> B["Cập nhật Bellman tối ưu"]
    B --> C{"Sai khác dưới ngưỡng?"}
    C -->|"Chưa"| B
    C -->|"Có"| I2["Trích chính sách tham lam"]
```

**Lặp chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*.** Xen kẽ:
1. **Đánh giá.** Với $\pi $ cố định, lặp $ V(s)\leftarrow\sum_a\pi(a\mid s)\sum_{s',r}P(s',r\mid s,a)[r+\gamma V(s')]$ đến hội tụ.
2. **Cải thiện.** Chọn $\pi(s)\leftarrow\arg\max_a\sum_{s',r}P(s',r\mid s,a)[r+\gamma V(s')]$.

Ở MDP hữu hạn chiết khấu với quy tắc xử lý hòa ổn định, mỗi lượt cải thiện giữ nguyên giá trị hoặc tăng ở ít nhất một trạng thái. Chỉ có hữu hạn chính sách tất định. Bài gốc nêu mốc khoảng 5–20 vòng ngoài ở nhiều thiết lập.

**Lặp giá trị.** Gộp đánh giá và cải thiện vào một lượt áp dụng Bellman tối ưu:

$$
V(s) \leftarrow \max_a \sum_{s',r} P(s',r \mid s,a) [r + \gamma V(s')]
$$

Lặp đến khi $\max_s|V_{\text{new}}(s)-V(s)|<\epsilon$. Cuối cùng, chọn hành động tham lam. Mỗi lượt rẻ hơn vì không có vòng đánh giá bên trong, nhưng có thể cần nhiều lượt.

**Lặp chính sách tổng quát (GPI).** Giá trị và chính sách liên tục cải thiện lẫn nhau. Lặp giá trị bất đồng bộ, lặp chính sách biến đổi, Q-learning, actor-critic và PPO đều có cách diễn giải theo nguyên lý này.

**Vì sao $\gamma<1 $ quan trọng.** Toán tử Bellman co theo chuẩn cực đại, $\|TV-TV'\|_\infty\le\gamma\|V-V'\|_\infty $. Do đó có một điểm bất động duy nhất và hội tụ hình học. Với $\gamma=1$, cần các điều kiện khác như chân trời hữu hạn hoặc một bài toán kết thúc đúng cách.

![Giá trị tối ưu của cùng một GridWorld không trượt. Đích có giá trị 0, mỗi bước trên đường đi nhận −1.](assets/value-iteration-gamma.png)

*Giá trị tối ưu của cùng một GridWorld không trượt. Đích có giá trị 0, mỗi bước trên đường đi nhận −1.*

## Tự xây dựng

### Bước 1. Mô hình GridWorld

Dùng lưới 4×4 từ Bài 01. Thêm khả năng trượt sang một hướng vuông góc chọn ngẫu nhiên với xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* `0.1`.

```python
SLIP = 0.1

def transitions(state, action):
    if state == TERMINAL:
        return [(state, 0.0, 1.0)]
    outcomes = []
    for direction, prob in action_probs(action):
        outcomes.append((apply_move(state, direction), -1.0, prob))
    return outcomes
```

`transitions(s,a)` trả danh sách `(s', r, p)`. Đây là mô hình của môi trường.

### Bước 2. Đánh giá chính sách

Với `π(s) = {action: prob}`, lặp Bellman cho tới khi $V$ ổn định.

```python
def policy_evaluation(policy, gamma=0.99, tol=1e-6):
    V = {s: 0.0 for s in states()}
    while True:
        delta = 0.0
        for s in states():
            v = sum(pi_a * sum(p * (r + gamma * V[s_prime])
                              for s_prime, r, p in transitions(s, a))
                   for a, pi_a in policy(s).items())
            delta = max(delta, abs(v - V[s]))
            V[s] = v
        if delta < tol:
            return V
```

### Bước 3. Cải thiện chính sách

Đặt $\pi $ tham lam theo $ V$. Nếu chính sách giữ nguyên sau đánh giá đầy đủ, kết thúc.

```python
def policy_improvement(V, gamma=0.99):
    new_policy = {}
    for s in states():
        best_a = max(
            ACTIONS,
            key=lambda a: sum(p * (r + gamma * V[s_prime])
                              for s_prime, r, p in transitions(s, a)),
        )
        new_policy[s] = best_a
    return new_policy
```

### Bước 4. Ghép các bước

```python
def policy_iteration(gamma=0.99):
    policy = {s: "up" for s in states()}   # arbitrary start
    for _ in range(100):
        V = policy_evaluation(lambda s: {policy[s]: 1.0}, gamma)
        new_policy = policy_improvement(V, gamma)
        if new_policy == policy:
            return V, policy
        policy = new_policy
```

Mốc điển hình trong bài là 4–6 vòng ngoài trên lưới 4×4. Giá trị xuất phát xấp xỉ −6 trong thiết lập phù hợp, với chính sách hướng tới đích. Chiết khấu và trượt làm con số cụ thể thay đổi.

### Bước 5. Lặp giá trị trong một vòng

```python
def value_iteration(gamma=0.99, tol=1e-6):
    V = {s: 0.0 for s in states()}
    while True:
        delta = 0.0
        for s in states():
            v = max(sum(p * (r + gamma * V[s_prime])
                       for s_prime, r, p in transitions(s, a))
                   for a in ACTIONS)
            delta = max(delta, abs(v - V[s]))
            V[s] = v
        if delta < tol:
            break
    policy = policy_improvement(V, gamma)
    return V, policy
```

Thu được cùng điểm bất động với cấu trúc triển khai ngắn hơn.

## Những lỗi thường gặp

- **Trạng thái kết thúc.** Đặt `V[terminal] = 0` nếu phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* đã được trả ở chuyển tiếp vào đích.
- **Dùng sai chuẩn hội tụ.** Kiểm tra `max |V_new - V|`. Bảo đảm co áp dụng cho chuẩn cực đại.
- **Cập nhật tại chỗ và đồng bộ.** Gauss–Seidel dùng ngay giá trị vừa cập nhật. Jacobi dùng bản $V$ cũ trong cả lượt. Cập nhật tại chỗ thường nhanh hơn.
- **Hòa giữa các hành động.** Dùng thứ tự cố định khi `argmax` để chính sách không dao động giữa hai lựa chọn có cùng điểm.
- **Bùng nổ không gian trạng thái.** Nếu chuyển tiếp thưa với số trạng thái kế nhỏ, chi phí mỗi lượt gần $O(|S||A|)$. Tính cả số trạng thái kế nếu chuyển tiếp dày. Với không gian lớn, cần xấp xỉ hàm như từ Bài 05.

## Ứng dụng

| Tác vụ | Phương pháp |
|---|---|
| Giải MDP bảng nhỏ | Lặp giá trị đơn giản hoặc lặp chính sách có ít vòng ngoài |
| Kiểm thử Q-learning/PPO | So với $V^*$ từ DP trên môi trường nhỏ |
| RL dựa mô hình | Bellman backup trên mô hình chuyển trạng thái học được |
| Hoạch định AlphaZero/MuZero | Truyền giá trị dọc cây tìm kiếm MCTS |
| Offline RL, CQL/IQL | Cập nhật bảo thủ để giảm vấn đề hành động ngoài phân phối |

$V^*$ hoặc $ Q^*$ trong bài báo thường chỉ nghiệm điểm bất động của toán tử Bellman tối ưu.

## Sản phẩm đầu ra

Lưu mẫu chọn và triển khai phương pháp DP vào `outputs/skill-dp-solver.md`.

```markdown
---
name: dp-solver
description: Giải MDP bảng nhỏ bằng lặp chính sách hoặc lặp giá trị và báo tình trạng hội tụ.
version: 1.0.0
phase: 9
lesson: 2
tags: [rl, dynamic-programming, bellman]
---

Khi mô hình MDP đã biết, hãy trả về:
1. Lựa chọn. Lặp chính sách hoặc lặp giá trị, giải thích theo |S|, |A| và γ.
2. Khởi tạo. V_0, chính sách ban đầu và độ nhạy hội tụ với khởi tạo.
3. Điều kiện dừng. Sai số ε theo chuẩn cực đại và số lượt dự kiến.
4. Kiểm chứng. V* tại s_0 với dung sai đã nêu, cùng policy tham lam.
5. Cách dùng. Dùng mốc chuẩn để kiểm thử và đánh giá các phương pháp lấy mẫu.
Theo tiêu chí của mẫu, ưu tiên xấp xỉ hàm nếu không gian vượt 10⁷ trạng thái. Chỉ tuyên bố hội tụ sau khi kiểm tra chuẩn cực đại. Đánh dấu γ ≥ 1 ở bài toán chân trời vô hạn vì mất điều kiện co tiêu chuẩn.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/02-dynamic-programming/outputs/skill-dp-solver.md)

## Bài tập

1. **Dễ.** Chạy lặp giá trị trên GridWorld 4×4 với $\gamma\in\{0{,}9,0{,}99\}$. Đếm lượt đến khi $\max|\Delta V|<10^{-6}$ và in $ V^*$ dạng lưới.
2. **Trung bình.** So lặp chính sách với lặp giá trị trên GridWorld ngẫu nhiên có xác suất trượt `0.1`. Đo số lượt, thời gian thực và $V^*(0,0)$. Phương pháp nào nhanh hơn theo từng phép đo?
3. **Khó.** Cài lặp chính sách biến đổi. Mỗi lần đánh giá chỉ chạy $k $ lượt. Vẽ sai số $ V^*(0,0)$ theo $ k\in\{1,2,5,10,50\}$. Diễn giải đánh đổi giữa đánh giá và cải thiện.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|---|---|
| Policy iteration | Xen kẽ đánh giá $V^\pi $ và cải thiện $\pi$ tham lam đến khi ổn định. |
| Value iteration | Lặp Bellman tối ưu để tiến đến $V^*$. |
| Bellman operator | $(TV)(s)=\max_a\sum P(r+\gamma V(s'))$, co với hệ số $\gamma$ theo chuẩn cực đại. |
| Contraction | Toán tử làm co khoảng cách, bảo đảm điểm bất động duy nhất trong không gian đầy đủ. |
| GPI | Đưa giá trị và chính sách về trạng thái nhất quán thông qua cải thiện qua lại. |
| Cập nhật đồng bộ | Kiểu Jacobi, $V$ cũ cố định trong cả lượt. |
| Cập nhật tại chỗ | Kiểu Gauss–Seidel, dùng trực tiếp các giá trị đã cập nhật. |

## Đọc thêm

- [Sutton & Barto (2018). Ch. 4 — Dynamic Programming](http://incompleteideas.net/book/RLbook2020.pdf) · Trình bày kinh điển về lặp chính sách và lặp giá trị.  
- [Bertsekas (2019). Reinforcement Learning and Optimal Control](http://www.athenasc.com/rlbook_athena.html) · Phân tích chặt chẽ bằng ánh xạ co.  
- [Puterman (2005). Markov Decision Processes](https://onlinelibrary.wiley.com/doi/book/10.1002/9780470316887) · Lặp chính sách biến đổi và hội tụ.  
- [Howard (1960). Dynamic Programming and Markov Processes](https://mitpress.mit.edu/9780262582300/dynamic-programming-and-markov-processes/) · Công trình lặp chính sách ban đầu.  
- [Bertsekas & Tsitsiklis (1996). Neuro-Dynamic Programming](http://www.athenasc.com/ndpbook.html) · Từ DP đến xấp xỉ DP và deep RL.

---

[← Bài trước](/topics/ai-engineering/sections/reinforcement-learning/lessons/mdps-states-actions-rewards) · [Mục lục Phase 09](/topics/ai-engineering/sections/reinforcement-learning) · [Bài sau →](/topics/ai-engineering/sections/reinforcement-learning/lessons/monte-carlo-methods)
