---
schema: 1
id: rl-for-games
legacyId: phase-09-reinforcement-learning/12-rl-for-games
title: RL cho trò chơi, từ AlphaZero và MuZero đến suy luận LLM
order: 12
numLabel: "12"
durationMin: 120
type: Thực hành tổng hợp
language: Python
prereq: Phase 09 · Bài 05 (DQN), Bài 08 (PPO), Bài 09 (RLHF ), Bài 10 (MARL)
summary: TD-Gammon đạt trình độ rất cao ở backgammon đầu những năm 1990. AlphaGo
  thắng Lee Sedol năm 2016. AlphaZero tự học cờ vua, shogi và cờ vây từ luật
  chơi. Đến 2025, DeepSeek-R1 cho thấy có thể huấn luyện suy luận bằng tối ưu
  policy và phần thưởng kiểm chứng được.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/12-rl-for-games/docs/en.md
---

## Bài toán

Trò chơi cho RL phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* thắng/thua rõ, episode có thể reset bằng self-play, simulator chính xác theo luật và không gian hành động rõ ràng. Cấu trúc đối kháng buộc policy làm tốt trước nhiều đối thủ. Các mốc gồm TD-Gammon (1992), Atari-DQN (2013), AlphaGo (2016), AlphaZero (2017), OpenAI Five và AlphaStar (2019), MuZero (2019), AlphaTensor (2022), AlphaDev (2023) và DeepSeek-R1 (2025).

Bài tổng hợp dùng ba kiến trúc AlphaZero, MuZero và GRPO để so cách tương tác, đánh giá và cải thiện policy. AlphaZero/MuZero dùng self-play và tìm kiếm. GRPO cho mô hình ngôn ngữ lấy nhóm câu trả lời cùng prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* rồi dùng verifier chấm.

## Khái niệm

```mermaid
flowchart TD
    P["Policy hiện tại"] --> A["Tự chơi hoặc lấy nhóm lời giải"]
    A --> S{"Nguồn tín hiệu cải thiện"}
    S -->|"AlphaZero"| M["MCTS theo luật đã biết"]
    S -->|"MuZero"| L["MCTS trong latent học được"]
    S -->|"GRPO"| V["Verifier và lợi thế trong nhóm"]
    M --> U["Cập nhật policy"]
    L --> U
    V --> U
    U --> P
```

**Vòng lặp tìm kiếm hỗ trợ cải thiện policy.**

```
while True:
    trajectory = self_play(current_policy, search)     # play game against self
    policy_target = search.improved_policy(trajectory) # search improves raw policy
    policy_net.update(policy_target, value_target)     # supervised on search output
```

**AlphaZero.** Silver và cộng sự, từ 2017. Luật trò chơi được biết trước.

- Mạng policy–value $f_\theta(s)\to(p,v)$ cho prior trên nước hợp lệ và dự đoán kết quả.
- MCTS mở cây ở mỗi nước. Dùng prior và bootstrap từ $(p,v)$. PUCT chọn $ a^*=\arg\max_a[Q(s,a)+c\,p(a\mid s)\sqrt{N(s)}/(1+N(s,a))]$.
- Trong self-play, phân phối lượt thăm $\pi_t $ của MCTS là đích policy cho nước $ t$.
- Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* $L=(v-z)^2-\pi\cdot\log p+c\|\theta\|^2 $, với $ z\in\{-1,0,+1\}$ là kết quả ván.

Quy trình không cần ván người chơi để làm mẫu. Cùng phương pháp học được nhiều trò từ luật và hàng triệu ván tự chơi.

**MuZero.** Schrittwieser và cộng sự, từ 2019. Thay việc dùng luật trong cây tìm kiếm bằng động lực latent học được:
- $h(s)$ mã hóa quan sát thành trạng thái latent.
- $g(s_{\text{latent}},a)$ dự đoán latent và thưởng tiếp theo.
- $f(s_{\text{latent}})$ dự đoán prior và value.

MCTS chạy ở latent. MuZero áp dụng cho cả Atari, cờ vua, shogi và cờ vây. **Stochastic MuZero** (2022) thêm động lực ngẫu nhiên và nút xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)*. **Muesli và Gumbel MuZero** cải thiện hiệu quả mẫu hoặc cách tìm kiếm.

**GRPO (2024–2025).** Trong suy luận, prompt và câu trả lời đang sinh tạo trạng thái, token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* là hành động, verifier kiểm tra đáp số hoặc unit test để chấm kết quả. Với mỗi prompt, lấy $G $ câu trả lời và tính $ A_i=(r_i-\bar r)/\mathrm{std}(r)$, thường thêm hằng số nhỏ tránh chia zero. Trung bình nhóm làm baseline, không cần học critic riêng. Thêm phạt KL tới reference. Dưới đây là dạng rút gọn kiểu REINFORCE theo chuỗi mà bài gốc dùng:

$$
L_{\mathrm{GRPO}}(\theta)
=-\mathbb E_{q,\{o_i\}}\left[\frac1G\sum_i A_i\log\pi_\theta(o_i\mid q)\right]
+\beta\operatorname{KL}(\pi_\theta\Vert\pi_{\mathrm{ref}}).
$$

Mục tiêu GRPO trong DeepSeekMath còn có tỷ số xác suất và clipping ở cấp token. Bài toán có verifier có thể chạy mà không cần MCTS hay RM học riêng. Tiết kiệm đến từ bỏ critic và dùng nhóm mẫu cùng prompt.

**Quy trình DeepSeek-R1.**

- **R1-Zero.** Bắt đầu với DeepSeek-V3 base và áp dụng GRPO trực tiếp, chưa dùng SFT. Dùng thưởng độ đúng từ kiểm chứng đáp án hoặc code, và thưởng định dạng như thẻ `<think>…</think>`. Bài gốc mô tả chiều dài câu trả lời tăng từ cỡ 100 tới cỡ 10.000 token trong quá trình học, và điểm toán tiến gần o1-preview. Đầu ra có thể trộn ngôn ngữ, dài và khó đọc.
- **R1.** Bốn giai đoạn:
  1. **Cold-start SFT.** Tinh chỉnh từ một tập nhỏ ví dụ suy luận dài trình bày mạch lạc.
  2. **GRPO cho suy luận.** Thêm thưởng nhất quán ngôn ngữ vào điểm đúng và định dạng.
  3. **Rejection sampling và SFT lần hai.** Chọn khoảng 600.000 mẫu suy luận đúng và dễ đọc từ checkpoint RL, cộng khoảng 200.000 mẫu viết, hỏi đáp và hiểu vai trò mô hình. Tinh chỉnh lại base.
  4. **RL toàn diện.** Huấn luyện thêm với thưởng dựa trên quy tắc cho suy luận và tín hiệu ưa thích cho hữu ích/an toàn.

Bài báo báo cáo kết quả cạnh tranh với o1 trên AIME và MATH-500. Sáu mô hình chưng cất *(chú thích: huấn luyện mô hình nhỏ bắt chước mô hình lớn)* từ Qwen 1,5B đến Llama 70B học theo mẫu của R1 qua SFT ở phía student. Kết quả thực nghiệm cho thấy chưng cất teacher mạnh có thể hiệu quả hơn RL từ đầu ở kích thước student.

**Vì sao dùng GRPO thay PPO trong suy luận.** DeepSeekMath (02/2024) nhấn mạnh ba điểm: giảm bộ nhớ do bỏ mạng giá trị, baseline nhóm xử lý thưởng thưa ở cuối chuỗi và chuẩn hóa theo prompt giúp so lợi thế qua bài có độ khó khác nhau. Mức tiết kiệm bộ nhớ thực tế tùy cấu hình.

**Cách dùng tìm kiếm.** Trò chơi toàn thông tin có chân trời dài như cờ vây hoặc cờ vua hưởng lợi từ MCTS. Với LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*, GRPO chủ yếu học trên rollout hoàn chỉnh; Best-of-N và PRM là các cách tăng tính toán khi suy luận và đánh giá các bước.

![Ví dụ minh họa AlphaZero: 16, 10 và 6 lượt thăm cho ba nước hợp lệ tạo đích policy 50%, 31,25% và 18,75%.](assets/f3-selfplay-ladder.png)

*Ví dụ minh họa AlphaZero: 16, 10 và 6 lượt thăm cho ba nước hợp lệ tạo đích policy 50%, 31,25% và 18,75%.*

## Tự xây dựng

`code/main.py` dùng bandit nhỏ để quan sát loss và lợi thế nhóm của GRPO. Các prompt và câu trả lời đơn giản nhưng vẫn thể hiện việc lấy mẫu nhiều lần cho một prompt.

### Bước 1. Môi trường verifier nhỏ

```python
QUESTIONS = [
    {"prompt": "q1", "correct": 3},
    {"prompt": "q2", "correct": 1},
]

def verify(prompt_idx, answer_token):
    return 1.0 if answer_token == QUESTIONS[prompt_idx]["correct"] else 0.0
```

Trong tác vụ thật, verifier có thể chạy unit test hoặc kiểm tra đẳng thức toán.

### Bước 2. Policy softmax trên K token câu trả lời

```python
def policy_probs(theta, p_idx):
    return softmax(theta[p_idx])
```

Đây là dạng đơn giản hóa đầu ra cuối của LLM đã điều kiện theo prompt.

### Bước 3. Lấy mẫu theo nhóm và tính lợi thế nhóm

```python
def grpo_step(theta, p_idx, G=8, beta=0.01, lr=0.1, rng=None):
    probs = policy_probs(theta, p_idx)
    samples = [sample(probs, rng) for _ in range(G)]
    rewards = [verify(p_idx, s) for s in samples]
    mean_r = sum(rewards) / G
    std_r = stddev(rewards) + 1e-8
    advs = [(r - mean_r) / std_r for r in rewards]

    for a, A in zip(samples, advs):
        grad = onehot(a) - probs
        for i in range(len(probs)):
            theta[p_idx][i] += lr * A * grad[i]
    # KL penalty: pull theta toward reference
    for i in range(len(probs)):
        theta[p_idx][i] -= beta * (theta[p_idx][i] - reference[p_idx][i])
```

Dùng trung bình nhóm làm baseline và độ lệch chuẩn nhóm để chuẩn hóa. Các nhóm có phần thưởng đồng nhất cần tránh chia cho 0.

### Bước 4. So với REINFORCE không critic

Giữ thiết lập và ngân sách giống nhau. Bài gốc kỳ vọng GRPO tiến nhanh và ổn định hơn trong bandit này. Kiểm tra qua nhiều seed.

### Bước 5. Quan sát entropy và KL

Theo dõi KL tới reference, entropy policy và điểm thưởng theo thời gian. Đối chiếu trên tập đánh giá để xác nhận đã học.

## Những lỗi thường gặp

- **Khai thác verifier.** Tester có lỗ hổng có thể chấm cao đầu ra sai. Dùng nhiều ca kiểm thử, ca biên hoặc chứng minh kiểm tra được.
- **Nhóm quá nhỏ.** Phương sai của baseline trung bình giảm như $1/G $ với mẫu độc lập. Dưới 4 mẫu, tín hiệu dễ nhiễu. Mốc của bài là $ G=8$ đến 64.
- **Thiên lệch độ dài.** Tổng log xác suất phụ thuộc số token. Kiểm tra chuẩn hóa theo độ dài, mục tiêu cấp chuỗi hoặc giới hạn sinh.
- **Chu kỳ self-play.** Trong trò general-sum, quần thể đối thủ đa dạng có thể giảm vòng thống trị.
- **Mạng không theo kịp tìm kiếm.** Nếu policy không biểu diễn được phân phối do MCTS sinh, việc chưng cất có thể chững lại.
- **Chi phí.** AlphaZero/MuZero lớn tốn nhiều giờ GPU cho riêng một ablation. Học cơ chế trên ví dụ nhỏ như trò nối bốn quân.
- **Độ phủ verifier.** Test cho một nghiệm sai qua được có thể củng cố lỗi. Kiểm tra kỹ ca biên.

## Ứng dụng

| Miền | Phương pháp |
|---|---|
| Cờ vua, shogi, cờ vây | AlphaZero, MuZero hoặc KataGo. |
| Poker có thông tin ẩn | CFR cùng deep learning, ví dụ DeepStack, Libratus và Pluribus. |
| Atari hoặc trò từ pixel | Muesli, MuZero hoặc IMPALA. |
| Chiến thuật nhiều người | PPO, self-play và league tùy thiết lập. |
| Toán và code với LLM | GRPO, ví dụ DeepSeek-R1 và các bản tái lập mở. |
| Căn chỉnh theo phản hồi | DPO hoặc RLHF-PPO, có thể dùng chấm ưa thích học được. |
| Robot | PPO với domain randomization. |
| Tối ưu tổ hợp | Biến thể AlphaZero ở AlphaTensor, AlphaDev. |

Self-play, tìm kiếm hỗ trợ cải thiện và chưng cất policy có thể kết hợp tùy cấu trúc bài toán. GRPO khai thác việc so nhiều đầu ra có cùng điều kiện.

## Sản phẩm đầu ra

Lưu mẫu thiết kế RL cho trò chơi và suy luận vào `outputs/skill-game-rl-designer.md`.

```markdown
---
name: game-rl-designer
description: Thiết kế pipeline AlphaZero, MuZero hoặc GRPO cho trò chơi hay suy luận.
version: 1.0.0
phase: 9
lesson: 12
tags: [rl, alphazero, muzero, grpo, self-play]
---

Với trò chơi toàn thông tin, trò thiếu thông tin, Atari, suy luận LLM hoặc bài toán tổ hợp, hãy trả về:
1. Môi trường. Luật đã biết, tính Markov, tính ngẫu nhiên và số tác tử để chọn AlphaZero, MuZero hoặc GRPO.
2. Tìm kiếm. MCTS/PUCT với prior học được, lấy mẫu Gumbel, Best-of-N hoặc bỏ bước tìm kiếm.
3. Thu dữ liệu. Self-play đối xứng, league, dữ liệu offline hoặc mẫu được verifier chấm.
4. Tín hiệu đích. Kết quả trò chơi, thưởng verifier, nhãn ưa thích hoặc mô hình học được. Nêu cách kiểm tra độ vững.
5. Chẩn đoán. Tỷ lệ thắng so với baseline, đường Elo, tỷ lệ qua verifier và KL tới reference.
Với trò thiếu thông tin, cân nhắc CFR. Xác minh verifier trước khi dùng GRPO theo thưởng kiểm chứng. Đánh giá với tập đối thủ đối chứng cố định để hiệu chỉnh Elo self-play.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/12-rl-for-games/outputs/skill-game-rl-designer.md)

## Bài tập

1. **Dễ.** Cài bandit GRPO trong `code/main.py`. Dùng hai prompt, mỗi prompt có bốn token trả lời. Thử hội tụ dưới 1.000 bước với $G=8$.
2. **Trung bình.** Thêm PPO clip và REINFORCE gốc. So hiệu quả mẫu và phương sai return với GRPO trên cùng bandit.
3. **Khó.** Mở rộng thành chuỗi suy luận dài hai token. Verifier chấm cả cặp. Đo quy công của GRPO theo hai bước. Gợi ý: tính advantage theo cả chuỗi rồi áp dụng cho cả hai vị trí.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|---|---|
| MCTS | Tìm kiếm cây Monte Carlo, có thể chọn theo UCB/PUCT với prior và value học được. |
| AlphaZero | Mạng policy–value khớp lượt thăm MCTS và kết quả ván tự chơi. |
| MuZero | Tìm kiếm như AlphaZero trong động lực latent học được. |
| GRPO | Group Relative Policy Optimization; dùng lợi thế chuẩn hóa theo nhóm, với tỷ số, clip và KL trong mục tiêu đầy đủ. |
| PUCT | Tiêu chí $Q+c p\sqrt{N}/(1+N_a)$ cân bằng ước lượng giá trị và prior khám phá. |
| Self-play | Tự đấu với policy hiện tại hoặc quá khứ. |
| League | Tập đối thủ gồm bản hiện tại, bản cũ và exploiter. |
| Verifier reward | Thưởng do hàm kiểm tra đáp số hoặc test tính ra. |
| Process reward | Điểm ở từng bước suy luận. |

## Đọc thêm

- [Silver et al. (2017). Mastering the game of Go without human knowledge (AlphaGo Zero)](https://www.nature.com/articles/nature24270) · AlphaGo Zero.  
- [Silver et al. (2018). A general reinforcement learning algorithm that masters chess, shogi, and Go through self-play (AlphaZero)](https://www.science.org/doi/10.1126/science.aar6404) · AlphaZero trên ba trò chơi.  
- [Schrittwieser et al. (2020). Mastering Atari, Go, chess and shogi by planning with a learned model (MuZero)](https://www.nature.com/articles/s41586-020-03051-4) · Tìm kiếm với mô hình học được.  
- [Vinyals et al. (2019). Grandmaster level in StarCraft II (AlphaStar)](https://www.nature.com/articles/s41586-019-1724-z) · AlphaStar.  
- [DeepSeek-AI (2024). DeepSeekMath: Pushing the Limits of Mathematical Reasoning in Open Language Models (GRPO)](https://arxiv.org/abs/2402.03300) · DeepSeekMath giới thiệu GRPO.  
- [DeepSeek-AI (2025). DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning](https://arxiv.org/abs/2501.12948) · Quy trình R1 và R1-Zero.  
- [Brown et al. (2019). Superhuman AI for multiplayer poker (Pluribus)](https://www.science.org/doi/10.1126/science.aay2400) · CFR và poker nhiều người.  
- [Tesauro (1995). Temporal Difference Learning and TD-Gammon](https://dl.acm.org/doi/10.1145/203330.203343) · TD-Gammon.  
- [Hugging Face TRL — GRPOTrainer](https://huggingface.co/docs/trl/main/en/grpo_trainer) · GRPOTrainer với hàm thưởng tùy chỉnh.  
- [Qwen Team (2024). Qwen2.5-Math — GRPO replication](https://github.com/QwenLM/Qwen2.5-Math) · Tái lập GRPO ở nhiều quy mô.  
- [Sutton & Barto (2018). Ch. 17 — Frontiers of Reinforcement Learning](http://incompleteideas.net/book/RLbook2020.pdf) · Bối cảnh self-play, tìm kiếm và thiết kế phần thưởng.

---

[← Bài trước](/topics/ai-engineering/sections/reinforcement-learning/lessons/sim-to-real-transfer) · [Mục lục Phase 09](/topics/ai-engineering/sections/reinforcement-learning)
