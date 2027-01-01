---
schema: 1
id: mdps-states-actions-rewards
legacyId: phase-09-reinforcement-learning/01-mdps-states-actions-rewards
title: MDP, trạng thái, hành động và phần thưởng
order: 1
numLabel: "01"
durationMin: 45
type: Lý thuyết và thực hành
language: Python
prereq: Phase 01 · Bài 06 (Xác suất và phân phối), Phase 02 · Bài 01 (Phân loại ML)
summary: "Một quá trình quyết định Markov có năm thành phần: trạng thái, hành
  động, quy luật chuyển trạng thái, phần thưởng và hệ số chiết khấu. Đây là
  khung chung để hiểu Q-learning, PPO và các bước tối ưu chính sách trong RLHF
  hay GRPO."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/01-mdps-states-actions-rewards/docs/en.md
---

## Bài toán

Bot chơi cờ, hệ thống quản lý tồn kho, tác tử giao dịch và vòng lặp PPO cho mô hình suy luận đều có thể dùng cùng một đối tượng toán học. Trong học có giám sát *(chú thích: học từ dữ liệu có nhãn đáp án)*, ta khớp hàm từ các cặp `(x, y)`. Trong học tăng cường *(chú thích: học qua thử sai để tối đa phần thưởng)*, tác tử quan sát chuỗi trạng thái, thực hiện hành động rồi nhận phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* vô hướng. Nước cờ có giúp thắng, quyết định nhập hàng có tiết kiệm chi phí hay token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* vừa sinh có làm câu trả lời được chấm cao hơn?

MDP chính thức hóa bốn câu hỏi: đã quan sát gì, đã làm gì, điều gì xảy ra tiếp theo và kết quả tốt đến đâu. Vòng tối ưu chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* trong các bài sau dùng khung này.

## Khái niệm

```mermaid
flowchart TD
    S["Trạng thái hiện tại"] --> P["Chính sách π"]
    P --> A["Hành động"]
    A --> E["Môi trường chuyển trạng thái"]
    E --> N["Trạng thái kế tiếp"]
    E --> R["Phần thưởng"]
    N --> S
    R --> G["Tổng thưởng có chiết khấu"]
```

- **Trạng thái $S$.** Thông tin đủ để tác tử ra quyết định. Ví dụ ô GridWorld, bàn cờ kèm lịch sử cần thiết, hoặc cửa sổ ngữ cảnh *(chú thích: giới hạn token mô hình nhìn thấy mỗi lượt)* và bộ nhớ của LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*.
- **Hành động $A$.** Các lựa chọn như đi lên, xuống, trái, phải; đánh một nước cờ; hoặc phát một token.
- **Chuyển trạng thái $P(s'\mid s,a)$.** Phân phối trạng thái tiếp theo khi làm $ a $ ở $ s$. Luật cờ cho chuyển trạng thái tất định; nhu cầu tồn kho có thể ngẫu nhiên. Với LLM, nối một token đã chọn vào ngữ cảnh là tất định.
- **Phần thưởng $R(s,a,s')$.** Tín hiệu vô hướng như thắng +1, thua −1, hoặc doanh thu trừ chi phí. Trong GRPO cho suy luận, ví dụ là điểm của bộ kiểm chứng; tỷ số xác suất thuộc mục tiêu tối ưu.
- **Hệ số chiết khấu $\gamma\in[0,1)$.** Điều chỉnh sức nặng của thưởng tương lai. $\gamma=0{,}99 $ tương ứng chân trời hiệu dụng khoảng 100 bước, còn $ 0{,}9$ khoảng 10 bước.

**Tính Markov.** $P(s_{t+1}\mid s_t,a_t)=P(s_{t+1}\mid s_0,a_0,\ldots,s_t,a_t)$. Nếu lịch sử còn ảnh hưởng đến phân phối bước kế dù đã biết trạng thái và hành động, biểu diễn trạng thái có thể thiếu thông tin.

**Chính sách và tổng thưởng.** Chính sách $\pi(a\mid s)$ ánh xạ trạng thái sang phân phối hành động. Tổng thưởng $ G_t=r_t+\gamma r_{t+1}+\gamma^2r_{t+2}+\cdots $ là tổng thưởng có chiết khấu từ bước hiện tại. Giá trị $ V^\pi(s)=\mathbb E[G_t\mid s_t=s]$ là tổng thưởng kỳ vọng khi bắt đầu ở $ s $ rồi theo $\pi $. $ Q^\pi(s,a)=\mathbb E[G_t\mid s_t=s,a_t=a]$ thêm điều kiện hành động đầu tiên là $ a $. Nhiều thuật toán ước lượng $ V $ hoặc $ Q $ rồi dùng chúng để cải thiện $\pi$.

**Phương trình Bellman.** Các phương trình điểm bất động:

$$
\begin{aligned}
V^\pi(s) &= \sum_a \pi(a \mid s) \sum_{s', r} P(s', r \mid s, a) [r + \gamma V^\pi(s')] \\
Q^\pi(s, a) &= \sum_{s', r} P(s', r \mid s, a) [r + \gamma \sum_{a'} \pi(a' \mid s') Q^\pi(s', a')]
\end{aligned}
$$

Chúng tách giá trị kỳ vọng thành phần thưởng tức thời và giá trị đã chiết khấu của bước sau. Quy hoạch động lặp phương trình tới hội tụ, Monte Carlo lấy mẫu tổng thưởng, còn TD dùng giá trị ước lượng ở bước sau để lập mục tiêu (bootstrap).

![Trọng số của thưởng ở sau k bước là γᵏ. Hệ số chiết khấu lớn giữ ảnh hưởng của phần thưởng xa lâu hơn.](assets/discount-horizon.png)

*Trọng số của thưởng ở sau k bước là γᵏ. Hệ số chiết khấu lớn giữ ảnh hưởng của phần thưởng xa lâu hơn.*

## Tự xây dựng

### Bước 1. MDP tất định nhỏ

GridWorld 4×4 có điểm xuất phát ở góc trên bên trái, đích ở góc dưới bên phải, phạt −1 mỗi bước và bốn hành động. Xem `code/main.py`.

```python
GRID = 4
TERMINAL = (3, 3)
ACTIONS = {"up": (-1, 0), "down": (1, 0), "left": (0, -1), "right": (0, 1)}

def step(state, action):
    if state == TERMINAL:
        return state, 0.0, True
    dr, dc = ACTIONS[action]
    r, c = state
    nr = min(max(r + dr, 0), GRID - 1)
    nc = min(max(c + dc, 0), GRID - 1)
    return (nr, nc), -1.0, (nr, nc) == TERMINAL
```

Môi trường có chuyển trạng thái tất định, phạt theo bước cố định và trạng thái đích hấp thụ.

### Bước 2. Chạy một chính sách

Chính sách đơn giản nhất chọn ngẫu nhiên đều trong các hành động.

```python
def uniform_policy(state):
    return {a: 0.25 for a in ACTIONS}

def rollout(policy, max_steps=200):
    s, total, steps = (0, 0), 0.0, 0
    for _ in range(max_steps):
        a = sample(policy(s))
        s, r, done = step(s, a)
        total += r
        steps += 1
        if done:
            break
    return total, steps
```

Chạy 1.000 lượt với chính sách ngẫu nhiên. Bài gốc nêu khoảng −60 đến −80 tùy cách ghi tổng thưởng. Đường ngắn nhất cần 6 bước, cho tổng chưa chiết khấu là −6. Khi so sánh hai chính sách, dùng cùng $\gamma$ và cách đếm thưởng.

### Bước 3. Tính giá trị bằng Bellman

MDP nhỏ cho một hệ phương trình tuyến tính. Liệt kê trạng thái, tính kỳ vọng rồi lặp đến khi giá trị hầu như không đổi.

```python
def policy_evaluation(policy, gamma=0.99, tol=1e-6):
    V = {s: 0.0 for s in all_states()}
    while True:
        delta = 0.0
        for s in all_states():
            if s == TERMINAL:
                continue
            v = 0.0
            for a, pi_a in policy(s).items():
                s_next, r, _ = step(s, a)
                v += pi_a * (r + gamma * V[s_next])
            delta = max(delta, abs(v - V[s]))
            V[s] = v
        if delta < tol:
            return V
```

Đây là đánh giá chính sách lặp và là nền tảng của các thuật toán sau.

### Bước 4. Ý nghĩa của gamma

Chân trời hiệu dụng xấp xỉ $1/(1-\gamma)$. Với $\gamma $ là 0,9, 0,99, 0,999 thì được khoảng 10, 100, 1.000 bước. Quá thấp khiến tác tử thiên về kết quả trước mắt. Quá cao làm quy công cho hành động xa phần thưởng khó hơn. RLHF cho LLM thường lấy $\gamma=1$ với episode hữu hạn. Điều khiển thường dùng 0,95–0,99 và trò chơi chiến lược dài có thể dùng 0,999.

## Những lỗi thường gặp

- **Trạng thái thiếu thông tin Markov.** Nếu cần ba quan sát trước, ghép nhiều khung như DQN Atari hoặc biểu diễn lịch sử bằng LSTM/GRU.
- **Phần thưởng thưa.** Chỉ thưởng lúc thắng làm tín hiệu học hiếm. Thử tín hiệu trung gian hoặc khởi tạo bằng bắt chước.
- **Khai thác lỗ hổng phần thưởng.** Tác tử đua thuyền có thể quay vòng nhặt vật phẩm mãi vì proxy thưởng cao. Định nghĩa phần thưởng theo kết quả đích.
- **Chọn sai chiết khấu.** $\gamma=1 $ với quá trình vô hạn có thể làm tổng không hội tụ. Giới hạn thời lượng hoặc chọn $\gamma<1$.
- **Thang thưởng.** Nhân thưởng với hằng số dương giữ thứ tự các chính sách tối ưu trong thiết lập chuẩn nhưng đổi độ lớn gradient. Thử chuẩn hóa về cỡ `[-1,1]` khi dùng PPO hoặc DQN.

## Ứng dụng

| Tác vụ | Trạng thái | Hành động | Phần thưởng | $\gamma$ |
|---|---|---|---|---|
| Điều khiển robot | Góc và vận tốc khớp | Mô-men liên tục | Phụ thuộc nhiệm vụ | 0,99 |
| Cờ hoặc poker | Bàn chơi và lịch sử | Nước hợp lệ | Thắng +1, thua −1 | 1, hữu hạn |
| Tồn kho hoặc định giá | Lượng hàng và nhu cầu | Lượng đặt | Doanh thu trừ chi phí | 0,95 |
| RLHF cho LLM | Token ngữ cảnh | Token tiếp theo | Điểm mô hình thưởng ở cuối | 1, episode khoảng 200 token |
| GRPO cho suy luận | Prompt và phần đã sinh | Token tiếp theo | Bộ kiểm chứng 0/1 ở cuối | 1 |

Viết rõ năm thành phần trước khi lập trình vòng huấn luyện. Nhiều lỗi học bắt đầu từ cách đặt bài toán.

## Sản phẩm đầu ra

Lưu mẫu mô hình hóa MDP vào `outputs/skill-mdp-modeler.md`.

```markdown
---
name: mdp-modeler
description: Đặc tả MDP cho tác vụ và xác định rủi ro mô hình hóa trước khi huấn luyện.
version: 1.0.0
phase: 9
lesson: 1
tags: [rl, mdp, modeling]
---

Với một tác vụ điều khiển, trò chơi, gợi ý hoặc tinh chỉnh LLM, hãy trả về:
1. Trạng thái. Nêu chính xác vectơ đặc trưng hoặc kích thước tensor. Giải thích tính Markov.
2. Hành động. Nêu tập rời rạc hoặc khoảng liên tục và số chiều.
3. Chuyển trạng thái. Xác định tất định, ngẫu nhiên có mô hình đã biết hoặc chỉ lấy mẫu.
4. Phần thưởng. Nêu hàm, nguồn, mức thưa hay có tạo hình và thời điểm trả thưởng.
5. Chiết khấu. Chọn hệ số và giải thích chân trời tương ứng.
Nếu biểu diễn thiếu tính Markov, nêu cách ghép khung hoặc trạng thái hồi quy trước khi đưa vào chạy. Xác định thưởng từ mục tiêu thật. Đánh dấu γ ≥ 1 trên chân trời vô hạn hoặc dải thưởng hơn 100 lần thưởng điển hình vì có nguy cơ gradient bùng nổ.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/01-mdps-states-actions-rewards/outputs/skill-mdp-modeler.md)

## Bài tập

1. **Dễ.** Cài GridWorld 4×4 và rollout theo chính sách ngẫu nhiên trong `code/main.py`. Chạy 10.000 episode, báo cáo trung bình và độ lệch chuẩn của tổng thưởng. So với mức tối ưu −6 khi không chiết khấu.
2. **Trung bình.** Chạy `policy_evaluation` cho chính sách ngẫu nhiên đều với $\gamma\in\{0{,}5,0{,}9,0{,}99\}$. In mỗi $ V $ thành lưới 4×4. Giải thích các giá trị gần đích thay đổi ra sao khi tăng $\gamma $. Với phạt −1, giá trị thường âm hơn khi tăng $\gamma$.
3. **Khó.** Biến GridWorld thành ngẫu nhiên: mỗi hành động trượt sang hướng kề với xác suất $p=0{,}1$. Đánh giá lại chính sách đều và xem `V[start]` tăng, giảm hay giữ nguyên. Xét xem phân phối hướng thực tế có còn đều không.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|---|---|
| MDP | Bộ $(S,A,P,R,\gamma)$ thỏa tính Markov. |
| Trạng thái | Thông tin đủ cho động lực tương lai của môi trường. |
| Chính sách | Phân phối $\pi(a\mid s)$ hoặc ánh xạ tất định từ trạng thái sang hành động. |
| Return | Tổng thưởng chiết khấu tính từ bước hiện tại. |
| Value | Return kỳ vọng từ trạng thái dưới $\pi$. |
| Q-value | Return kỳ vọng theo $\pi$ khi cố định thêm hành động đầu. |
| Bellman | Phân rã giá trị thành thưởng một bước và giá trị kế đã chiết khấu. |
| Discount | Trọng số hình học cho thưởng tương lai, chân trời khoảng $1/(1-\gamma)$. |

## Đọc thêm

- [Sutton & Barto (2018). Reinforcement Learning: An Introduction, 2nd ed.](http://incompleteideas.net/book/RLbook2020.pdf) · Chương 3 về MDP và Bellman, Chương 1 về giả thuyết phần thưởng.  
- [Bellman (1957). Dynamic Programming](https://press.princeton.edu/books/paperback/9780691146683/dynamic-programming) · Nguồn gốc phương trình Bellman.  
- [OpenAI Spinning Up — Part 1: Key Concepts](https://spinningup.openai.com/en/latest/spinningup/rl_intro.html) · Tổng quan MDP từ góc nhìn deep RL.  
- [Puterman (2005). Markov Decision Processes](https://onlinelibrary.wiley.com/doi/book/10.1002/9780470316887) · Tài liệu vận trù học về MDP và nghiệm chính xác.  
- [Littman (1996). Algorithms for Sequential Decision Making (PhD thesis)](https://cs.brown.edu/media/filer_public/d1/a6/d1a6f66a-289a-4b81-9596-417114843489/littman.pdf) · Diễn giải MDP như một trường hợp quy hoạch động.

---

[Mục lục Phase 09](/topics/ai-engineering/sections/reinforcement-learning) · [Bài sau →](/topics/ai-engineering/sections/reinforcement-learning/lessons/dynamic-programming)
