---
schema: 1
id: reward-modeling-rlhf
legacyId: phase-09-reinforcement-learning/09-reward-modeling-rlhf
title: Mô hình phần thưởng và RLHF
order: 9
numLabel: "09"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 05 · Bài 05 (Cảm xúc), Phase 09 · Bài 08 (PPO)
summary: Con người dễ so hai câu trả lời hơn là viết công thức đo độ hữu ích.
  Học mô hình thưởng từ các lựa chọn rồi dùng RL tối ưu LLM theo điểm đó. Công
  trình của Christiano (2017) và InstructGPT (2022) là các mốc quan trọng. DPO
  tiếp nối góc nhìn về dữ liệu ưa thích qua mục tiêu trực tiếp.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/09-reward-modeling-rlhf/docs/en.md
---

## Bài toán

Huấn luyện dự đoán token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* kế giúp mô hình viết đúng ngữ pháp. Câu trả lời vẫn có thể sai, dài dòng hoặc không từ chối đúng lúc. Khó viết công thức vô hướng đo câu trả lời A tốt hơn B cho chỉ dẫn X, nhưng người gán nhãn có thể chọn trực tiếp. RLHF *(chú thích: học tăng cường từ phản hồi con người)* biến các lựa chọn đó thành mô hình thưởng (RM), sau đó dùng PPO tối ưu policy. Quy trình cổ điển gồm SFT, RM và PPO. DPO có thể dùng thay chuỗi RM–PPO trong một số bài toán căn chỉnh. Best-of-N, reward có thể kiểm chứng và process reward model cũng dựa vào ý tưởng chấm đầu ra, với nguồn điểm khác nhau.

## Khái niệm

```mermaid
flowchart TD
    B["Mô hình tiền huấn luyện"] --> S["SFT trên mẫu trả lời"]
    S --> P["Policy có thể cập nhật"]
    S --> F["Mô hình tham chiếu cố định"]
    H["Cặp trả lời có nhãn ưa thích"] --> M["Huấn luyện reward model"]
    P --> Y["Lấy mẫu câu trả lời"]
    Y --> M2["Tính điểm thưởng"]
    M --> M2
    F --> K["Phạt lệch KL"]
    P --> K
    M2 --> U["Cập nhật PPO"]
    K --> U
    U --> P
```

**Giai đoạn 1. Tinh chỉnh có giám sát (SFT).** Bắt đầu từ base đã tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)*, tinh chỉnh bằng câu trả lời mẫu của con người. Chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* $\pi_{\text{SFT}}$ có xu hướng làm theo chỉ dẫn, nhưng vẫn có thể sinh nhiều câu trả lời ngoài dữ liệu.

**Giai đoạn 2. Huấn luyện reward model.** Với prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* $x $, thu cặp $(y_+,y_-)$ và nhãn ưu tiên $ y_+$. Huấn luyện $ R_\phi(x,y)$ cho $ y_+$ điểm cao hơn bằng logistic theo cặp Bradley–Terry:

$$
L(\phi)=-\mathbb E[\log\sigma(R_\phi(x,y_+)-R_\phi(x,y_-))].
$$

$\sigma$ là sigmoid. Chênh lệch điểm là log-odds của lựa chọn. RM thường khởi tạo từ backbone SFT rồi thêm đầu ra vô hướng.

**Giai đoạn 3. PPO với RM và phạt KL.** Khởi tạo $\pi_\theta $ từ SFT và giữ bản tham chiếu $\pi_{\text{ref}}=\pi_{\text{SFT}}$ cố định. Mục tiêu gộp điểm ở cấp câu trả lời và phạt độ lệch:

$$
r_{\mathrm{total}}(x,y)=R_\phi(x,y)-\beta\operatorname{KL}(\pi_\theta(\cdot\mid x)\Vert\pi_{\text{ref}}(\cdot\mid x)).
$$

Trong lấy mẫu, có thể ước lượng KL bằng tổng hiệu log xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* trên các token đã sinh. Dùng PPO ở Bài 08 để tối ưu. Lợi thế tính trên quỹ đạo token, trong khi RM thường chấm toàn câu. Bài gốc lấy $\beta$ khoảng 0,01–0,05 làm mốc.

**Vai trò KL.** RM được khớp từ mẫu hữu hạn. Policy có thể tìm câu trả lời ngoài phân phối mà RM chấm cao dù người thật chấm thấp. Hạng KL giữ policy gần vùng mà dữ liệu thưởng có độ phủ.

**Các hướng tiếp theo trong bài gốc.**

- **DPO (Rafailov, 2023).** Suy ra loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* có giám sát trực tiếp từ dữ liệu ưa thích, tránh cần bước huấn luyện RM riêng và PPO. Xem Phase 10 · Bài 08.
- **GRPO (DeepSeek, 2024–2025).** Xây lợi thế tương đối theo nhóm mẫu. Tác vụ suy luận thường dùng bộ kiểm chứng như chạy test code hoặc khớp đáp số. Xem Bài 12.
- **PRM.** Chấm các bước trung gian của lời giải, dùng trong các pipeline thiên về suy luận.
- **Constitutional AI và RLAIF.** Dùng mô hình khác tạo nhãn theo nguyên tắc, giúp tăng quy mô dữ liệu ưa thích.

![Chênh điểm 0 nghĩa là xác suất ưu tiên 0,5. Khi điểm của câu A cao hơn, mô hình ưu tiên A.](assets/reward-model.png)

*Chênh điểm 0 nghĩa là xác suất ưu tiên 0,5. Khi điểm của câu A cao hơn, mô hình ưu tiên A.*

## Tự xây dựng

`code/main.py` dùng prompt và câu trả lời tổng hợp ngắn. RM chấm bằng bộ đếm token tuyến tính để thấy cấu trúc pipeline mà không cần LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* thật.

### Bước 1. Dữ liệu ưa thích tổng hợp

```python
PROMPTS = ["help me", "answer me", "explain this"]
GOOD_WORDS = {"clear", "specific", "kind", "thorough"}
BAD_WORDS = {"vague", "rude", "wrong", "short"}

def make_pair(rng):
    x = rng.choice(PROMPTS)
    y_good = rng.choice(list(GOOD_WORDS)) + " " + rng.choice(list(GOOD_WORDS))
    y_bad = rng.choice(list(BAD_WORDS)) + " " + rng.choice(list(BAD_WORDS))
    return (x, y_good, y_bad)
```

Dữ liệu thật dùng người gán nhãn, cùng dạng `(prompt, preferred_response, rejected_response)`.

### Bước 2. RM Bradley–Terry

Dùng `R(x,y) = w · bag(y)`, tối thiểu hóa log-loss theo cặp:

```python
def rm_train_step(w, x, y_pos, y_neg, lr):
    r_pos = dot(w, bag(y_pos))
    r_neg = dot(w, bag(y_neg))
    p = sigmoid(r_pos - r_neg)
    for tok, cnt in bag(y_pos).items():
        w[tok] += lr * (1 - p) * cnt
    for tok, cnt in bag(y_neg).items():
        w[tok] -= lr * (1 - p) * cnt
```

Sau vài trăm cập nhật, trọng số dương gắn với token được ưu tiên, trọng số âm gắn với token ít được chọn.

### Bước 3. Policy kiểu PPO trên RM

Policy nhỏ sinh một token, nhận điểm RM và phạt so với reference. Đoạn dưới minh họa cập nhật có điều chuẩn. Đọc kỹ phần ghi chú trong code để phân biệt xấp xỉ một bước và phiên bản PPO có nhiều epoch.

```python
def rlhf_step(theta, ref, w, prompt, rng, eps=0.2, beta=0.1, lr=0.05):
    logits_theta = policy_logits(theta, prompt)
    probs = softmax(logits_theta)
    token = sample(probs, rng)
    logits_ref = policy_logits(ref, prompt)
    probs_ref = softmax(logits_ref)
    reward = dot(w, bag([token])) - beta * kl(probs, probs_ref)
    # ppo-style update on theta, treating reward as the return
    ...
```

### Bước 4. Theo dõi KL

Bài gốc gợi ý theo dõi KL theo câu trả lời sau mỗi cập nhật. Mốc 5–10 nat theo tổng token chỉ có ý nghĩa khi giữ cách tính và độ dài tương đương. KL tăng nhanh có thể cho thấy $\beta$ quá nhỏ, phân phối khác dữ liệu của RM hoặc policy đang học cách khai thác RM.

### Bước 5. Ví dụ triển khai TRL

Bài gốc dùng `RewardTrainer` cho giai đoạn 2 và `PPOTrainer` cho giai đoạn 3. Các đoạn dưới theo API của bản nguồn. Đối chiếu phiên bản TRL trước khi chạy.

```python
# Stage 2: reward model from pairwise preferences
from trl import RewardTrainer, RewardConfig
from transformers import AutoModelForSequenceClassification, AutoTokenizer

tok = AutoTokenizer.from_pretrained("meta-llama/Llama-3.1-8B-Instruct")
rm = AutoModelForSequenceClassification.from_pretrained(
    "meta-llama/Llama-3.1-8B-Instruct", num_labels=1
)

# dataset rows: {"prompt", "chosen", "rejected"} — Bradley-Terry format
trainer = RewardTrainer(
    model=rm,
    tokenizer=tok,
    train_dataset=preference_data,
    args=RewardConfig(output_dir="./rm", num_train_epochs=1, learning_rate=1e-5),
)
trainer.train()
```

```python
# Stage 3: PPO against the RM with KL penalty to the SFT reference
from trl import PPOTrainer, PPOConfig, AutoModelForCausalLMWithValueHead

policy = AutoModelForCausalLMWithValueHead.from_pretrained("./sft-checkpoint")
ref    = AutoModelForCausalLMWithValueHead.from_pretrained("./sft-checkpoint")  # frozen

ppo = PPOTrainer(
    config=PPOConfig(learning_rate=1.41e-5, batch_size=64, init_kl_coef=0.05,
                     target_kl=6.0, adap_kl_ctrl=True),
    model=policy, ref_model=ref, tokenizer=tok,
)

for batch in dataloader:
    responses = ppo.generate(batch["query_ids"], max_new_tokens=128)
    rewards   = rm(torch.cat([batch["query_ids"], responses], dim=-1)).logits[:, 0]
    stats     = ppo.step(batch["query_ids"], responses, rewards)
    # stats includes: mean_kl, clip_frac, value_loss — the three PPO diagnostics
```

Ý tưởng trong ví dụ là điều chỉnh $\beta$ khi KL lệch mục tiêu, giữ reference không cập nhật và dùng một đầu giá trị vô hướng cùng backbone với policy. Bài gốc nhắc `adap_kl_ctrl=True`, `target_kl` và các log `policy/kl`, `value/loss`. Công thức điều chỉnh và tên trường phụ thuộc phiên bản.

## Những lỗi thường gặp

- **Tối ưu quá mức điểm RM.** Nếu reward tăng mà đánh giá của người thật đứng yên hoặc giảm, thử dừng sớm, tăng $\beta$ hoặc mở rộng tập RM.
- **Khai thác độ dài.** Nếu RM thiên về câu dài, policy có thể thêm chữ thừa. Kiểm tra điểm theo độ dài, thử dữ liệu cân bằng hoặc RM có nhận thức độ dài.
- **RM thiếu năng lực.** Chọn cỡ RM theo độ chính xác và khả năng tổng quát trên đầu ra của policy. Bài gốc đề xuất RM có năng lực tương đương policy như mốc thiết kế.
- **Chỉnh KL.** $\beta $ nhỏ có thể dẫn tới trôi policy. $\beta$ lớn có thể làm cập nhật quá yếu. Dùng mục tiêu KL thích nghi phù hợp.
- **Nhãn ưa thích nhiễu.** Bài gốc lấy khoảng 30% là mốc minh họa cho nhãn mơ hồ hoặc thiếu đồng thuận. Thử lọc theo độ đồng thuận và hiệu chỉnh nhiệt độ logistic.
- **Dữ liệu cũ sau epoch đầu.** Theo dõi clip fraction như Bài 08.

## Ứng dụng

| Mục tiêu | Phương pháp |
|---|---|
| Làm theo chỉ dẫn, hữu ích và giảm hại | DPO hoặc RLHF-PPO theo dữ liệu và ngân sách. |
| Đúng lời giải toán và code | GRPO với phần thưởng từ bộ kiểm chứng. |
| Nhiệm vụ nhiều bước | PPO/GRPO với điểm theo bước khi có tín hiệu phù hợp. |
| Hành vi an toàn hoặc từ chối | RLHF với RM chuyên biệt hoặc Constitutional AI. |
| Best-of-N lúc suy luận | Sinh nhiều câu rồi xếp theo RM. |
| Chưng cất thưởng | Học đầu chấm nhỏ trên một LM cố định. |

## Sản phẩm đầu ra

Lưu mẫu thiết kế pipeline RLHF/DPO/GRPO vào `outputs/skill-rlhf-architect.md`.

```markdown
---
name: rlhf-architect
description: Thiết kế pipeline RLHF, DPO hoặc GRPO cho LLM với mô hình thưởng, KL và kế hoạch dữ liệu.
version: 1.0.0
phase: 9
lesson: 9
tags: [rl, rlhf, alignment, llm]
---

Với base LM, hành vi đích (căn chỉnh, suy luận, từ chối hoặc tác tử), ngân sách chọn cặp hoặc verifier, hãy trả về:
1. Giai đoạn. Chọn SFT, RM, DPO hoặc GRPO và giải thích.
2. Nguồn điểm. Người chấm, phản hồi AI, quy tắc, unit test hoặc chưng cất điểm thưởng.
3. KL. β cố định, β thích nghi hoặc KL ngầm trong DPO.
4. Chẩn đoán. KL trung bình, độ ổn định reward và tập người chấm giữ riêng để phát hiện tối ưu quá mức.
5. Tiêu chí an toàn. Bộ red-team, tỷ lệ từ chối và RM an toàn riêng nếu cần.
Theo mẫu, theo dõi KL khi dùng RLHF-PPO, kiểm tra năng lực RM đủ so với policy và tránh dùng độ dài làm phần thưởng duy nhất. Giữ tập đánh giá ẩn danh do con người chấm ngoài dữ liệu huấn luyện.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/09-reinforcement-learning/09-reward-modeling-rlhf/outputs/skill-rlhf-architect.md)

## Bài tập

1. **Dễ.** Huấn luyện Bradley–Terry trên 500 cặp tổng hợp trong `code/main.py`. Đo độ chính xác theo cặp trên 100 cặp giữ riêng. Mốc bài gốc là trên 90%.
2. **Trung bình.** Chạy PPO-RLHF nhỏ với $\beta\in\{0,0{,}1,1\}$. Vẽ điểm RM và KL tới reference trong quá trình học. Lượt nào có dấu hiệu khai thác kẽ hở phần thưởng?
3. **Khó.** Cài DPO bằng loss xác suất ưu tiên trên cùng dữ liệu. So compute và điểm RM cuối với RLHF-PPO.

## Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|---|---|
| RLHF | Học từ phản hồi của người thật, với pipeline cổ điển SFT, RM và PPO. |
| Reward model | Hàm vô hướng học từ nhãn ưa thích. |
| Bradley–Terry | $P(y_+\succ y_-)=\sigma(R(y_+)-R(y_-))$. |
| KL penalty | Hạng $\beta\operatorname{KL}(\pi_\theta\Vert\pi_{\text{ref}})$ hạn chế trôi chính sách. |
| Reward hacking | Khai thác sai lệch của RM để tăng điểm trong khi chất lượng thực không tăng. |
| RLAIF | Dùng mô hình AI để tạo phản hồi hoặc nhãn ưa thích. |
| PRM | Mô hình thưởng chấm các bước suy luận trung gian. |
| Constitutional AI | Phản hồi AI được dẫn bởi tập nguyên tắc. |

## Đọc thêm

- [Christiano et al. (2017). Deep Reinforcement Learning from Human Preferences](https://arxiv.org/abs/1706.03741) · Nghiên cứu nền tảng về RL từ ưa thích.  
- [Ouyang et al. (2022). InstructGPT — Training language models to follow instructions with human feedback](https://arxiv.org/abs/2203.02155) · InstructGPT.  
- [Stiennon et al. (2020). Learning to summarize with human feedback](https://arxiv.org/abs/2009.01325) · RLHF cho tóm tắt.  
- [Rafailov et al. (2023). Direct Preference Optimization](https://arxiv.org/abs/2305.18290) · DPO.  
- [Bai et al. (2022). Constitutional AI: Harmlessness from AI Feedback](https://arxiv.org/abs/2212.08073) · RLAIF và vòng tự phê bình.  
- [Anthropic RLHF paper (Bai et al. 2022). Training a Helpful and Harmless Assistant](https://arxiv.org/abs/2204.05862) · Huấn luyện trợ lý hữu ích và ít gây hại.  
- [Hugging Face TRL library](https://huggingface.co/docs/trl) · API và mã của RewardTrainer/PPOTrainer.  
- [Hugging Face — Illustrating Reinforcement Learning from Human Feedback](https://huggingface.co/blog/rlhf) by Lambert, Castricato, von Werra, Havrilla — the canonical walk-through of the three-stage pipeline with diagrams · Diễn giải pipeline ba giai đoạn.  
- [von Werra et al. (2020). TRL: Transformer Reinforcement Learning](https://github.com/huggingface/trl) · Repo TRL và ví dụ huấn luyện.  
- [Sutton & Barto (2018). Ch. 17.4 — Designing Reward Signals](http://incompleteideas.net/book/RLbook2020.pdf) · Thiết kế tín hiệu thưởng.

---

[← Bài trước](/topics/ai-engineering/sections/reinforcement-learning/lessons/ppo) · [Mục lục Phase 09](/topics/ai-engineering/sections/reinforcement-learning) · [Bài sau →](/topics/ai-engineering/sections/reinforcement-learning/lessons/multi-agent-rl)
