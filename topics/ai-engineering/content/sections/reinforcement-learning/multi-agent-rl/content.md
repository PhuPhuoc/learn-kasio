---
schema: 1
id: multi-agent-rl
legacyId: phase-09-reinforcement-learning/10-multi-agent-rl
title: Học tăng cường đa tác tử
order: 10
numLabel: "10"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 09 · Bài 04 (Q-learning), Bài 06 (REINFORCE), Bài 07 (Actor–Critic)
summary: Trong RL đơn tác tử, động lực của môi trường thường được giả định dừng.
  Khi nhiều tác tử cùng học, chính sách của mỗi tác tử là một phần động lực mà
  các tác tử khác trải nghiệm. MARL tổ chức huấn luyện để xử lý chính sự thay
  đổi đó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/10-multi-agent-rl/docs/en.md
---

## Bài toán

Một robot tự điều hướng phòng là bài toán đơn tác tử. Đội bóng, đối thủ của AlphaStar, thị trường có nhiều bên đặt giá và hai xe ở giao lộ có tương tác nhiều bên. Nhìn từ một tác tử, hành động những bên kia thay đổi theo chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* họ đang học. Động lực ước lượng từ quan sát cục bộ có thể vừa không dừng vừa thiếu thông tin. Trò chơi ở cấp trạng thái toàn cục và hành động chung vẫn có thể thỏa tính Markov.

Chứng minh hội tụ Q-learning bảng dựa trên động lực dừng. Deep RL độc lập cũng có thể rơi vào vòng mỗi tác tử đuổi theo thay đổi của tác tử kia. Các hướng chuyên biệt gồm huấn luyện tập trung và thực thi phân tán, baseline phản thực, self-play và league. Ứng dụng gồm đội robot, giao thông, mô phỏng thị trường, trò chơi và hệ LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* nhiều tác tử ở Phase 16.

## Khái niệm

```mermaid
flowchart TD
    O1["Quan sát cục bộ của tác tử 1"] --> P1["Chính sách 1"]
    O2["Quan sát cục bộ của tác tử 2"] --> P2["Chính sách 2"]
    P1 --> A["Hành động chung"]
    P2 --> A
    A --> E["Môi trường"]
    E --> S["Trạng thái toàn cục và thưởng"]
    S --> C["Critic dùng khi huấn luyện"]
    A --> C
    C -->|"Tín hiệu cập nhật"| P1
    C -->|"Tín hiệu cập nhật"| P2
```

**Trò chơi Markov.** Tổng quát MDP thành $S $, hành động chung $ a=(a_1,\ldots,a_n)$, chuyển trạng thái $ P(s'\mid s,a)$ và thưởng riêng $ R_i(s,a,s')$. Tác tử $ i $ tối đa hóa return của mình dưới $\pi_i$. Thưởng giống nhau cho bài toán hợp tác hoàn toàn. Tổng thưởng bằng 0 mô tả đối kháng zero-sum. Các dạng hỗn hợp thuộc general-sum.

**Các khó khăn chính.**

- **Không dừng.** Từ góc nhìn $i $, $ P(s'\mid s,a_i)$ phụ thuộc $\pi_{-i}$ đang thay đổi.
- **Quy công.** Với thưởng chung, khó biết ai đóng góp bao nhiêu.
- **Phối hợp khám phá.** Các tác tử cần thử chiến lược bổ trợ, tránh lặp cùng kiểu khám phá.
- **Quy mô.** Số tổ hợp hành động chung tăng theo hàm mũ với số tác tử khi tập hành động mỗi tác tử cố định.
- **Quan sát một phần.** Từng policy có thể chỉ thấy quan sát cục bộ.

**1. Independent Q-learning và independent PPO (IQL, IPPO).** Mỗi tác tử học Q hoặc policy riêng, xem bên còn lại như môi trường. Đơn giản và có thể đủ cho tác vụ ghép lỏng. Replay đôi khi làm trơn dữ liệu, nhưng cũng mang theo quỹ đạo từ policy cũ. Không có bảo đảm hội tụ tổng quát.

**2. Centralized training, decentralized execution (CTDE).** Khi chạy, $\pi_i $ chỉ nhận $ o_i $. Lúc huấn luyện, critic $ Q(s,a_1,\ldots,a_n)$ có thể dùng trạng thái và hành động chung.

- **MADDPG (Lowe và cộng sự, 2017).** Mỗi agent có critic tập trung, triển khai actor phân tán.
- **COMA (Foerster và cộng sự, 2017).** Baseline phản thực lấy kỳ vọng khi thay hành động của một tác tử và giữ nguyên các hành động còn lại.
- **MAPPO và IPPO (Yu và cộng sự, 2022).** MAPPO dùng hàm giá trị có thông tin toàn cục. IPPO cho baseline huấn luyện riêng theo tác tử.
- **QMIX (Rashid và cộng sự, 2018).** Trộn đơn điệu các $Q_i $ thành $ Q_{\mathrm{tot}}$ để lựa chọn tham lam cục bộ nhất quán với giá trị chung.

**3. Self-play.** Các bản sao cùng policy hoặc snapshot của policy đấu nhau. AlphaGo, AlphaZero, MuZero và OpenAI Five khai thác tín hiệu đối xứng trong môi trường thi đấu.

**4. League play.** Lưu quần thể policy hiện tại và quá khứ, lấy đối thủ từ quần thể. Thêm exploiter chuyên tìm điểm yếu ở đối thủ mục tiêu. AlphaStar dùng giải đấu để đối phó chu kỳ chiến lược kiểu kéo–búa–bao.

**Giao tiếp.** Tác tử có thể truyền thông điệp học được $m_i$. Foerster và cộng sự (2016) cho thấy có thể học kênh khả vi đầu-cuối. Hệ LLM nhiều tác tử thường truyền ngôn ngữ tự nhiên.

![Cùng chọn A có điểm 6, cùng chọn B được 4. Hai tác tử chọn khác nhau nhận 0. Giá trị minh họa, không lấy từ bài chạy.](assets/f3-marl-orbit.png)

*Cùng chọn A có điểm 6, cùng chọn B được 4. Hai tác tử chọn khác nhau nhận 0. Giá trị minh họa, không lấy từ bài chạy.*

## Tự xây dựng

`code/main.py` dùng lưới 6×6 và hai tác tử hợp tác, xuất phát từ hai góc đối diện. Cả hai phải tới cùng đích. Thưởng chung −1 mỗi bước khi vẫn còn di chuyển và +10 khi cả hai đến.

### Bước 1. Môi trường đa tác tử

```python
class CoopGridWorld:
    def __init__(self):
        self.size = 6
        self.goal = (5, 5)

    def reset(self):
        return ((0, 0), (5, 0))  # two agents

    def step(self, state, actions):
        a1, a2 = state
        new1 = move(a1, actions[0])
        new2 = move(a2, actions[1])
        done = (new1 == self.goal) and (new2 == self.goal)
        reward = 10.0 if done else -1.0
        return (new1, new2), reward, done
```

Không gian hành động chung có $|A|^2=16$ phần tử. Trạng thái toàn cục gồm hai vị trí.

### Bước 2. Q-learning độc lập

Mỗi tác tử chọn ε-greedy theo bảng riêng được lập chỉ mục bằng trạng thái chung. Cả hai nhận chung thưởng rồi tự cập nhật Q.

```python
def independent_q(env, episodes, alpha, gamma, epsilon):
    Q1, Q2 = defaultdict(default_q), defaultdict(default_q)
    for _ in range(episodes):
        s = env.reset()
        done = False
        while not done:
            a1 = epsilon_greedy(Q1, s, epsilon)
            a2 = epsilon_greedy(Q2, s, epsilon)
            s_next, r, done = env.step(s, (a1, a2))
            if done:
                Q1[s][a1] += alpha * (r - Q1[s][a1])
                Q2[s][a2] += alpha * (r - Q2[s][a2])
                break
            target1 = r + gamma * max(Q1[s_next].values())
            target2 = r + gamma * max(Q2[s_next].values())
            Q1[s][a1] += alpha * (target1 - Q1[s][a1])
            Q2[s][a2] += alpha * (target2 - Q2[s][a2])
            s = s_next
```

Thưởng dày và mục tiêu thống nhất giúp học được trong ví dụ. Việc phải chờ đúng lượt của bên kia làm bài toán phối hợp khó hơn.

### Bước 3. Q tập trung và tách lựa chọn

Học $Q(s,a_1,a_2)$ từ thưởng chung. Bản gốc đề xuất chọn $\pi_i(s)=\arg\max_{a_i}\max_{a_{-i}}Q(s,a_1,a_2)$. Cách này cần trạng thái chung, và khi nhiều hành động đồng hạng phải phối hợp quy tắc chọn để lấy đúng một cặp tối ưu. Nếu chính sách chỉ thấy quan sát cục bộ, cần giả định bổ sung hoặc cấu trúc phân rã như QMIX.

### Bước 4. Self-play đối kháng hai tác tử

Dùng cùng cấu trúc agent cho hai vai. Huấn luyện A với B, rồi cứ $K$ episode chép trọng số từ A sang B để làm đối thủ. Đây là mô hình nhỏ minh họa việc cập nhật đối thủ, trước khi bổ sung MCTS như AlphaZero.

## Những lỗi thường gặp

- **Replay không dừng.** Log cũ do các đối thủ đã thay đổi sinh ra. Thử đánh lại nhãn hoặc lấy mẫu ưu tiên dữ liệu gần đây.
- **Khó quy công.** Một thưởng chung cuối episode khó chia đóng góp. Dùng baseline phản thực hoặc tín hiệu bổ trợ theo agent.
- **Policy đuổi nhau.** Dùng critic tập trung, bước học nhỏ hoặc giữ cố định một policy trong lúc cập nhật policy khác.
- **Phối hợp để khai thác thưởng.** Tác tử đấu giá có thể tìm ra quy ước đặt giá 0. Rà mục tiêu và thêm ràng buộc hành vi phù hợp.
- **Khám phá trùng lặp.** Dùng entropy theo agent hoặc đặt điều kiện vai trò.
- **Vòng thống trị khi self-play.** Đa dạng hóa quần thể đối thủ.
- **Bùng nổ số mẫu.** Dùng xấp xỉ hàm và cấu trúc hành động phân rã, ví dụ một đầu ra mỗi tác tử.

## Ứng dụng

| Miền | Phương pháp | Ghi chú |
|---|---|---|
| Điều hướng hoặc thao tác hợp tác | MAPPO/QMIX | CTDE với actor phân tán. |
| Cờ vua và cờ vây | Self-play với MCTS | Phù hợp trò zero-sum toàn thông tin. |
| Poker | Self-play hoặc tìm cân bằng chuyên biệt | Cần xử lý thông tin ẩn. |
| Dota và StarCraft | Self-play, league và bắt chước tùy hệ thống | OpenAI Five, AlphaStar. |
| Đội xe tự hành | CTDE MAPPO hoặc PPO với attention | Quan sát một phần, số thành viên có thể thay đổi. |
| Đấu giá | Cân bằng trò chơi và RL | Mean-field RL khi số tác tử rất lớn. |
| LLM đa tác tử | Trao đổi tự nhiên và phân vai | Có thể đánh giá cả quỹ đạo phối hợp, xem Phase 16. |

## Sản phẩm đầu ra

Lưu mẫu kiến trúc MARL vào `outputs/skill-marl-architect.md`.

```markdown
---
name: marl-architect
description: Chọn IPPO, CTDE, self-play hoặc league theo tác vụ đa tác tử.
version: 1.0.0
phase: 9
lesson: 10
tags: [rl, multi-agent, marl, self-play]
---

Với tác vụ có `n` tác tử, hãy trả về:
1. Phân loại. Hợp tác, đối kháng hay general-sum, cùng lý do.
2. Thuật toán. IPPO, MAPPO, QMIX, self-play hoặc league theo độ phụ thuộc lẫn nhau và cấu trúc thưởng.
3. Thông tin được dùng. Critic tập trung nhận thông tin toàn cục nào, policy thực thi có phân tán không?
4. Quy công. Baseline phản thực, phân rã giá trị hoặc tạo hình phần thưởng.
5. Khám phá. Entropy theo tác tử, huấn luyện quần thể hoặc league.
Nếu tác vụ hợp tác cần phối hợp chặt, thử CTDE trước Q-learning độc lập. Với game general-sum có chu kỳ, bổ sung đối thủ đa dạng. Chốt tập đối thủ cố định để đánh giá và tránh số liệu self-play chọn lọc.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/10-multi-agent-rl/outputs/skill-marl-architect.md)

## Bài tập

1. **Dễ.** Huấn luyện Q-learning độc lập trên lưới hợp tác hai tác tử. Cần bao nhiêu episode trước khi return trung bình lớn hơn 0? Vẽ đường học chung.
2. **Trung bình.** Đích chỉ tính nếu cả hai bước vào cùng lượt. Kiểm tra independent Q còn hội tụ không và xác định yếu tố làm khó phối hợp.
3. **Khó.** Cài critic tập trung kiểu MAPPO. So tốc độ hội tụ với independent PPO trên tác vụ phối hợp.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|---|---|
| Markov game | MDP có hành động chung và thưởng riêng từng tác tử. |
| CTDE | Dùng thông tin trung tâm khi học, quan sát cục bộ khi chạy. |
| IPPO | Mỗi tác tử chạy PPO riêng. |
| MAPPO | PPO đa tác tử với giá trị tập trung. |
| QMIX | Trộn giá trị đơn điệu để có lựa chọn tham lam phân tán. |
| COMA | Lợi thế phản thực khi thay riêng hành động của một tác tử. |
| Self-play | Đấu với bản sao hiện tại hoặc snapshot của chính policy. |
| League play | Lấy đối thủ từ quần thể để tránh lệ thuộc một đối thủ. |

## Đọc thêm

- [Lowe et al. (2017). Multi-Agent Actor-Critic for Mixed Cooperative-Competitive Environments (MADDPG)](https://arxiv.org/abs/1706.02275) · MADDPG và CTDE.  
- [Foerster et al. (2017). Counterfactual Multi-Agent Policy Gradients (COMA)](https://arxiv.org/abs/1705.08926) · Baseline phản thực COMA.  
- [Rashid et al. (2018). QMIX: Monotonic Value Function Factorisation](https://arxiv.org/abs/1803.11485) · Phân rã đơn điệu trong QMIX.  
- [Yu et al. (2022). The Surprising Effectiveness of PPO in Cooperative Multi-Agent Games (MAPPO)](https://arxiv.org/abs/2103.01955) · Hiệu quả của PPO trong MARL hợp tác.  
- [Vinyals et al. (2019). Grandmaster level in StarCraft II using multi-agent reinforcement learning (AlphaStar)](https://www.nature.com/articles/s41586-019-1724-z) · AlphaStar và league quy mô lớn.  
- [Silver et al. (2017). Mastering the game of Go without human knowledge (AlphaGo Zero)](https://www.nature.com/articles/nature24270) · Self-play trong trò zero-sum.  
- [Sutton & Barto (2018). Ch. 15 — Neuroscience & Ch. 17 — Frontiers](http://incompleteideas.net/book/RLbook2020.pdf) · Bối cảnh về nhiều tác tử và động lực không dừng.  
- [Zhang, Yang & Başar (2021). Multi-Agent Reinforcement Learning: A Selective Overview](https://arxiv.org/abs/1911.10635) · Tổng quan MARL hợp tác, cạnh tranh và hỗn hợp.

---

[← Bài trước](/topics/ai-engineering/sections/reinforcement-learning/lessons/reward-modeling-rlhf) · [Mục lục Phase 09](/topics/ai-engineering/sections/reinforcement-learning) · [Bài sau →](/topics/ai-engineering/sections/reinforcement-learning/lessons/sim-to-real-transfer)
