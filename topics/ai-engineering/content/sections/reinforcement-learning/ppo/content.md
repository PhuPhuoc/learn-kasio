---
schema: 1
id: ppo
legacyId: phase-09-reinforcement-learning/08-ppo
title: Proximal Policy Optimization (PPO)
order: 8
numLabel: "08"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 09 · Bài 06 (REINFORCE), Bài 07 (Actor–Critic)
summary: A2C thường dùng mỗi rollout một lần. PPO của Schulman và cộng sự (2017)
  đưa tỷ số xác suất vào mục tiêu rồi giới hạn phần lợi ích khi tỷ số dịch quá
  xa. Nhờ vậy có thể cập nhật nhiều epoch trên cùng rollout.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/08-ppo/docs/en.md
---

## Bài toán

Gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* $\mathbb E_{\pi_\theta}[A\nabla\log\pi_\theta]$ cần dữ liệu từ policy hiện tại. Sau một cập nhật, dữ liệu vừa thu đã đến từ policy cũ. Tuy nhiên, thu rollout tốn tài nguyên, ví dụ 8 môi trường Atari × 128 bước cho 1.024 chuyển tiếp. Dùng chỉ một gradient step có thể lãng phí.

TRPO (2015) giới hạn KL giữa chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* cũ và mới thông qua bài toán tối ưu có ràng buộc, cần lời giải gradient liên hợp. PPO (2017) thay bằng mục tiêu clip dễ cài, cho phép nhiều epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* mà vẫn khuyến khích các cập nhật gần policy thu dữ liệu. Clipping không áp đặt ràng buộc KL cứng; cần theo dõi độ lệch.

## Khái niệm

```mermaid
flowchart TD
    P["Chụp policy thu mẫu"] --> R["Rollout song song"]
    R --> G["Tính lợi thế và đích critic"]
    R --> O["Lưu log xác suất cũ"]
    G --> M["Minibatch"]
    O --> M
    M --> L["Tỷ số, clipping, giá trị, entropy"]
    L --> K{"Đủ epoch?"}
    K -->|"Chưa"| M
    K -->|"Rồi"| P
```

**Tỷ số importance.**

$$
r_t(\theta) = \frac{\pi_\theta(a_t \mid s_t)}{\pi_{\theta_{\text{old}}}(a_t \mid s_t)}
$$

$r_t=1 $ nếu xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* giữ nguyên, $ r_t=2 $ nếu policy mới chọn $ a_t $ ở $ s_t$ với xác suất gấp đôi policy thu dữ liệu.

**Mục tiêu thay thế có clip.**

$$
L^{\text{CLIP}}(\theta) = \mathbb{E}_t \left[ \min\left( r_t(\theta) A_t, \mathop{\mathrm{clip}}(r_t(\theta), 1-\epsilon, 1+\epsilon) A_t \right) \right]
$$

- Nếu $A_t>0 $ và $ r_t>1+\epsilon$, hạng lợi ích phẳng. Tăng thêm xác suất hành động tốt không cải thiện hạng đó.
- Nếu $A_t<0 $ và $ r_t<1-\epsilon$, phần lợi ích từ giảm thêm xác suất hành động xấu cũng phẳng.
- Hàm `min` giữ áp lực sửa ở chiều bất lợi, ví dụ xác suất của hành động tốt đã giảm quá mức.

Mốc phổ biến là $\epsilon=0{,}2 $. Đồ thị theo $ r_t$ tuyến tính từng đoạn, với vùng phẳng nằm ở phía có lợi cho từng dấu advantage.

**Toàn bộ mục tiêu cần cực đại hóa.**

$$
L(\theta, \phi) = L^{\text{CLIP}}(\theta) - c_v \cdot (V_\phi(s_t) - V_t^{\text{mục tiêu}})^2 + c_e \cdot H(\pi_\theta(\cdot \mid s_t))
$$

Giống actor–critic với hạng giá trị và entropy. Thử $c_v=0{,}5,c_e=0{,}01,\epsilon=0{,}2$.

**Vòng huấn luyện.**

1. Thu $N\times T $ chuyển tiếp trên $ N$ môi trường.
2. Tính lợi thế bằng GAE rồi giữ cố định.
3. Giữ snapshot $\pi_{\theta_{\text{old}}}$ tương ứng với policy thu rollout.
4. Chạy $K$ epoch. Mỗi minibatch gồm `(s, a, A, V_target, log π_old(a|s))`. Tính $r_t=\exp(\log\pi_\theta-\log\pi_{\mathrm{old}})$, cộng các hạng mục tiêu rồi cập nhật gradient.
5. Bỏ rollout đã dùng và thu lượt mới.

$K=10$ và minibatch 64 là cấu hình tham khảo; nên chỉnh theo độ lệch và đường học.

**Biến thể phạt KL.** Bài báo PPO cũng dùng $L=L^{\mathrm{PG}}-\beta\operatorname{KL}(\pi_\theta\Vert\pi_{\mathrm{old}})$ với $\beta$ thích nghi theo KL quan sát. RLHF *(chú thích: học tăng cường từ phản hồi con người)* có thể có thêm KL tới mô hình tham chiếu cố định. Mô hình tham chiếu và snapshot của rollout có vai trò riêng.

![PPO tối đa hóa min(rA, clip(r)A). Với ε = 0,2, vùng phẳng đổi phía theo dấu của lợi thế A.](assets/ppo-clip.png)

*PPO tối đa hóa min(rA, clip(r)A). Với ε = 0,2, vùng phẳng đổi phía theo dấu của lợi thế A.*

## Tự xây dựng

### Bước 1. Lưu log xác suất cũ khi thu rollout

```python
for step in range(T):
    probs = softmax(logits(theta, state_features(s)))
    a = sample(probs, rng)
    s_next, r, done = env.step(s, a)
    buffer.append({
        "s": s, "a": a, "r": r, "done": done,
        "v_old": value(w, state_features(s)),
        "log_pi_old": log(probs[a] + 1e-12),
    })
    s = s_next
```

Các log xác suất cũ giữ nguyên trong mọi epoch của rollout.

### Bước 2. Tính lợi thế GAE

Dùng cách tính ở Bài 07. Có thể chuẩn hóa advantage trên batch *(chú thích: nhóm mẫu xử lý cùng lúc)*.

### Bước 3. Cập nhật với mục tiêu clip

```python
for _ in range(K_EPOCHS):
    for mb in minibatches(buffer, size=64):
        for rec in mb:
            x = state_features(rec["s"])
            probs = softmax(logits(theta, x))
            logp = log(probs[rec["a"]] + 1e-12)
            ratio = exp(logp - rec["log_pi_old"])
            adv = rec["advantage"]
            surrogate = min(
                ratio * adv,
                clamp(ratio, 1 - EPS, 1 + EPS) * adv,
            )
            # backprop -surrogate, add value loss, subtract entropy
            grad_logpi = onehot(rec["a"]) - probs
            if (adv > 0 and ratio >= 1 + EPS) or (adv < 0 and ratio <= 1 - EPS):
                pg_grad = 0.0  # clipped
            else:
                pg_grad = ratio * adv
            for i in range(N_ACTIONS):
                for j in range(N_FEAT):
                    theta[i][j] += LR * pg_grad * grad_logpi[i] * x[j]
```

Khi tỷ số đi quá biên theo chiều có lợi, hạng clip không còn gradient đẩy thêm về chiều đó.

### Bước 4. Thêm critic và entropy

Thêm MSE so với đích critic và entropy bonus cho actor như A2C.

### Bước 5. Chẩn đoán

- **KL trung bình.** Dùng $\mathbb E[\log\pi_{\mathrm{old}}-\log\pi_\theta]$ trên mẫu cũ để ước lượng KL một chiều. Bài gốc gợi ý mốc gần 0–0,02. Nếu vượt 0,1, thử giảm số epoch hoặc LR.
- **Clip fraction.** Tỷ lệ có $r_t $ ngoài $[1-\epsilon,1+\epsilon]$. Mốc thử khoảng 0,1–0,3. Gần 0 có thể do cập nhật nhỏ; trên 0,5 có thể do policy dịch quá xa.
- **Phương sai giải thích của critic.** $1-\operatorname{Var}(V_{\mathrm{target}}-V_{\mathrm{pred}})/\operatorname{Var}(V_{\mathrm{target}})$. Giá trị gần 1 cho thấy dự đoán tốt. Mẫu có phương sai đích bằng 0 cần được xử lý riêng.

## Những lỗi thường gặp

- **Clip ε quá chặt hoặc quá lỏng.** Bài gốc lấy 0,2 làm mốc. 0,1 giảm bước; từ 0,3 có thể kém ổn định.
- **Quá nhiều epoch.** $K>20$ có thể làm policy trôi xa snapshot. Giới hạn epoch hoặc dừng sớm theo KL.
- **Thang phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))*.** Chuẩn hóa thưởng theo độ lệch chuẩn chạy khi cần. Hệ số clip điều chỉnh tỷ số xác suất, còn thang lợi thế ảnh hưởng độ lớn gradient.
- **Thang lợi thế.** Chuẩn hóa về trung bình 0, độ lệch chuẩn 1 theo batch là lựa chọn thực hành phổ biến.
- **LR không giảm.** Thử giảm tuyến tính LR theo tiến trình rồi so với LR hằng.
- **Tính tỷ số dễ mất ổn định.** Tính `exp(log_new - log_old)` khi đã lưu log xác suất.
- **Sai dấu gradient.** Khi optimizer tối thiểu hóa, dùng $-L^{\mathrm{CLIP}}$ cho actor.

## Ứng dụng

| Tác vụ | Cấu hình hoặc phương pháp liên hệ |
|---|---|
| MuJoCo và robot | PPO Gaussian, thường thử GAE(0,95). |
| Atari hoặc trò rời rạc | PPO categorical, ví dụ rollout 128 bước. |
| RLHF LLM | PPO với KL tới reference và reward model chấm câu trả lời. |
| Tác tử trò chơi quy mô lớn | Rollout phân tán, self-play và tối ưu policy như PPO tùy hệ thống. |
| LLM suy luận | GRPO dùng lợi thế nhóm, xem Bài 12. |
| Chỉ có dữ liệu ưa thích | DPO xuất phát từ mục tiêu điều chuẩn KL và dùng loss theo cặp. |

## Sản phẩm đầu ra

Lưu mẫu huấn luyện PPO vào `outputs/skill-ppo-trainer.md`.

```markdown
---
name: ppo-trainer
description: Cấu hình huấn luyện PPO và kế hoạch chẩn đoán cho môi trường.
version: 1.0.0
phase: 9
lesson: 8
tags: [rl, ppo, policy-gradient]
---

Với môi trường và ngân sách huấn luyện, hãy trả về:
1. Rollout. `N` môi trường nhân `T` bước.
2. Lịch cập nhật. `K` epoch, cỡ minibatch và lịch LR.
3. Mục tiêu thay thế. `ε` clip, `c_v`, `c_e` và chuẩn hóa advantage.
4. Advantage. GAE với `γ` và `λ` được nêu rõ.
5. Chẩn đoán. Ngưỡng cảnh báo KL, clip fraction và phương sai giải thích.
Mẫu giới hạn K không quá 30, ε không quá 0,3 và yêu cầu theo dõi KL cùng clip fraction. Clip fraction duy trì trên 0,4 là dấu hiệu lệch cần kiểm tra.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/08-ppo/outputs/skill-ppo-trainer.md)

## Bài tập

1. **Dễ.** Chạy PPO trên GridWorld 4×4 với $\epsilon=0{,}2 $ và $ K=4$. So hiệu quả mẫu với A2C dùng một epoch, ở cùng số bước môi trường.
2. **Trung bình.** Quét $K\in\{1,4,10,30\}$. Vẽ return theo số bước và ghi KL trung bình sau cập nhật. KL tăng mạnh từ $ K$ nào?
3. **Khó.** Thay clip bằng phạt KL thích nghi. Nhân đôi $\beta$ khi KL cao hơn hai lần mục tiêu, chia đôi khi thấp hơn một nửa. So return cuối, độ ổn định và động học tỉ số khi không có clip.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|---|---|
| Importance ratio | Xác suất mới chia xác suất dưới chính sách thu mẫu. |
| Clipped surrogate | Min giữa mục tiêu trực tiếp và phiên bản giới hạn tỷ số. |
| Trust region | Hạn chế độ dịch chuyển của chính sách trong mỗi lượt. |
| KL penalty | Thay ràng buộc cứng bằng hạng phạt KL, có thể chỉnh $\beta$. |
| Clip fraction | Tỷ lệ tỷ số nằm ngoài biên. |
| Multi-epoch | Cập nhật nhiều epoch trên cùng rollout. |
| Gần on-policy | Thu mẫu bằng policy mới nhất rồi tái sử dụng trong khoảng cập nhật ngắn. |
| PPO-KL | Biến thể phạt KL của PPO. |

## Đọc thêm

- [Schulman et al. (2017). Proximal Policy Optimization Algorithms](https://arxiv.org/abs/1707.06347) · Bài báo PPO.  
- [Schulman et al. (2015). Trust Region Policy Optimization](https://arxiv.org/abs/1502.05477) · TRPO.  
- [Andrychowicz et al. (2021). What Matters In On-Policy RL? A Large-Scale Empirical Study](https://arxiv.org/abs/2006.05990) · Ablation các lựa chọn on-policy.  
- [Ouyang et al. (2022). Training language models to follow instructions with human feedback](https://arxiv.org/abs/2203.02155) · InstructGPT và PPO trong RLHF.  
- [OpenAI Spinning Up — PPO](https://spinningup.openai.com/en/latest/algorithms/ppo.html) · Diễn giải với PyTorch.  
- [CleanRL PPO implementation](https://github.com/vwxyzjn/cleanrl) · Bản PPO một tệp.  
- [Hugging Face TRL — PPOTrainer](https://huggingface.co/docs/trl/main/en/ppo_trainer) · PPOTrainer cho mô hình ngôn ngữ.  
- [Engstrom et al. (2020). Implementation Matters in Deep Policy Gradients](https://arxiv.org/abs/2005.12729) · Vai trò của các chi tiết triển khai.

---

[← Bài trước](/topics/ai-engineering/sections/reinforcement-learning/lessons/actor-critic-a2c-a3c) · [Mục lục Phase 09](/topics/ai-engineering/sections/reinforcement-learning) · [Bài sau →](/topics/ai-engineering/sections/reinforcement-learning/lessons/reward-modeling-rlhf)
