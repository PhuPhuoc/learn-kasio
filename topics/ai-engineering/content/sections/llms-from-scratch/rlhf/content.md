---
schema: 1
id: rlhf
legacyId: phase-10-llms-from-scratch/07-rlhf
title: "RLHF: Mô hình phần thưởng + PPO"
order: 7
numLabel: "07"
durationMin: 90
type: Thực hành
language: Python (với numpy)
prereq: Phase 10, Bài 06 (Tinh chỉnh chỉ dẫn / SFT)
summary: SFT dạy mô hình làm theo chỉ dẫn. Nhưng nó không dạy mô hình câu trả
  lời nào TỐT HƠN. Hai câu trả lời đúng ngữ pháp và chính xác về sự thật có thể
  khác nhau rất lớn về mức độ hữu ích. RLHF là cách bạn mã hóa phán đoán của con
  người vào hành vi của mô hình. Nó là thứ khiến Claude hữu ích và GPT lịch sự.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/07-rlhf/docs/en.md
---

## Mục tiêu học tập

- Xây dựng một mô hình phần thưởng (reward model) chấm điểm chất lượng câu trả lời từ các cặp sở thích của con người (được chọn so với bị loại)
- Cài đặt vòng huấn luyện PPO tối ưu hóa chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* ngôn ngữ so với mô hình phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* kèm một hình phạt KL
- Giải thích vì sao RLHF *(chú thích: học tăng cường từ phản hồi con người)* cần ba mô hình (SFT, phần thưởng, chính sách) và cách ràng buộc KL ngăn chặn việc khai thác sơ hở phần thưởng (reward hacking)
- Đánh giá tác động của RLHF bằng cách so sánh chất lượng câu trả lời trước và sau khi tối ưu hóa sở thích

## Bài toán

Hỏi một mô hình "Giải thích máy tính lượng tử" và nó có thể tạo ra:

**Câu trả lời A:** "Máy tính lượng tử dùng qubit có thể tồn tại ở trạng thái chồng chập, nghĩa là chúng có thể là 0, 1, hoặc cả hai cùng lúc. Điều này cho phép máy tính lượng tử xử lý một số phép tính nhanh hơn theo cấp số nhân so với máy tính cổ điển. Các thuật toán quan trọng gồm thuật toán Shor để phân tích số lớn và thuật toán Grover để tìm kiếm trong cơ sở dữ liệu chưa được sắp xếp."

**Câu trả lời B:** "Máy tính lượng tử là một loại máy tính sử dụng các hiện tượng cơ học lượng tử. Nó được đề xuất lần đầu vào những năm 1980. Richard Feynman gợi ý rằng các hệ lượng tử có thể được mô phỏng bằng máy tính lượng tử. Lĩnh vực này đã phát triển đáng kể kể từ đó. Nhiều công ty hiện đang nghiên cứu máy tính lượng tử. IBM, Google và những công ty khác đã đạt được tiến bộ. Google tuyên bố đạt ưu thế lượng tử vào năm 2019."

Cả hai câu trả lời đều chính xác về sự thật. Cả hai đều đúng ngữ pháp. Cả hai đều làm theo chỉ dẫn. Nhưng câu trả lời A rõ ràng tốt hơn. Nó súc tích hơn, nhiều thông tin hơn và có cấu trúc tốt hơn. Con người sẽ luôn chọn A.

SFT không thể nắm bắt sự khác biệt này. Nó huấn luyện mô hình trên các câu trả lời "đúng", nhưng nó không có cơ chế để nói "câu trả lời này tốt hơn câu trả lời kia." Nó đối xử với mọi ví dụ huấn luyện như nhau. Nếu cả A và B đều xuất hiện trong tập dữ liệu SFT, mô hình sẽ học từ cả hai một cách ngang nhau.

RLHF giải quyết vấn đề này. Nó huấn luyện một mô hình phần thưởng để dự đoán câu trả lời mà con người sẽ thích hơn, rồi dùng tín hiệu phần thưởng đó để đẩy mô hình ngôn ngữ về phía các đầu ra chất lượng cao hơn. InstructGPT (tiền thân của ChatGPT) đã dùng RLHF để cải thiện đáng kể mức độ hữu ích, tính trung thực và tính vô hại của GPT-3. Các người đánh giá nội bộ của OpenAI thích đầu ra của InstructGPT hơn đầu ra của GPT-3 85% thời gian, mặc dù InstructGPT nhỏ hơn 135 lần (1,3B so với 175B tham số).

## Khái niệm

### Ba giai đoạn

RLHF không phải là một lần huấn luyện duy nhất. Nó là một quy trình gồm ba giai đoạn liên tiếp, mỗi giai đoạn xây dựng dựa trên giai đoạn trước.

**Giai đoạn 1: SFT.** Huấn luyện một mô hình nền trên các cặp chỉ dẫn–câu trả lời (Bài 06). Điều này cho bạn một mô hình có thể làm theo chỉ dẫn nhưng không biết câu trả lời nào tốt hơn câu trả lời nào.

**Giai đoạn 2: Mô hình phần thưởng.** Thu thập dữ liệu sở thích của con người: cho người gán nhãn xem hai câu trả lời cho cùng một prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* và hỏi "câu nào tốt hơn?" Huấn luyện một mô hình để dự đoán các sở thích này. Mô hình phần thưởng nhận (prompt, câu trả lời) làm đầu vào và xuất ra một điểm vô hướng.

**Giai đoạn 3: PPO.** Dùng mô hình phần thưởng để tạo tín hiệu huấn luyện cho mô hình ngôn ngữ. Mô hình ngôn ngữ tạo câu trả lời, mô hình phần thưởng chấm điểm chúng, và PPO cập nhật mô hình ngôn ngữ để tạo ra các câu trả lời có điểm cao hơn. Một hình phạt phân kỳ KL ngăn mô hình ngôn ngữ đi quá xa khỏi điểm lưu (checkpoint) SFT.

```mermaid
graph TD
    subgraph Stage1["Stage 1: SFT"]
        B["Base Model"] --> S["SFT Model"]
        D["Instruction Data\n(27K examples)"] --> S
    end

    subgraph Stage2["Stage 2: Reward Model"]
        S --> |"Generate responses"| P["Preference Pairs\n(prompt, winner, loser)"]
        H["Human Annotators"] --> P
        P --> R["Reward Model\nR(prompt, response) → score"]
    end

    subgraph Stage3["Stage 3: PPO"]
        S --> |"Initialize policy"| PI["Policy Model\n(being optimized)"]
        S --> |"Freeze as reference"| REF["Reference Model\n(frozen SFT)"]
        PI --> |"Generate"| RESP["Response"]
        RESP --> R
        R --> |"Reward signal"| PPO["PPO Update"]
        REF --> |"KL penalty"| PPO
        PPO --> |"Update"| PI
    end

    style S fill:#1a1a2e,stroke:#51cf66,color:#fff
    style R fill:#1a1a2e,stroke:#e94560,color:#fff
    style PI fill:#1a1a2e,stroke:#0f3460,color:#fff
    style REF fill:#1a1a2e,stroke:#0f3460,color:#fff
    style PPO fill:#1a1a2e,stroke:#e94560,color:#fff
```

### Mô hình phần thưởng

Mô hình phần thưởng là một mô hình ngôn ngữ được tái sử dụng như một bộ chấm điểm. Lấy mô hình SFT, thay đầu dự đoán ngôn ngữ (xuất ra phân phối trên từ vựng) bằng đầu ra vô hướng (xuất ra một con số duy nhất). Kiến trúc giống hệt nhau cho đến lớp cuối cùng.

Đầu vào: một prompt ghép với một câu trả lời. Đầu ra: một điểm phần thưởng vô hướng duy nhất.

Dữ liệu huấn luyện là các cặp sở thích của con người. Với mỗi prompt, người gán nhãn xem hai câu trả lời và chọn câu tốt hơn. Điều này tạo ra các bộ ba huấn luyện: (prompt, câu trả lời được chọn, câu trả lời bị loại).

Hàm mất mát *(chú thích: con số đo dự đoán sai bao nhiêu (loss))* sử dụng mô hình Bradley-Terry cho sở thích theo cặp:

```math
\text{loss} = -\log\big(\mathop{\mathrm{sigmoid}}(\text{reward}(\text{preferred}) - \text{reward}(\text{rejected}))\big)
```

Đây là phương trình then chốt. `sigmoid(reward(A) - reward(B))` cho xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* câu trả lời A được ưa thích hơn câu trả lời B. Hàm mất mát đẩy mô hình phần thưởng gán điểm cao hơn cho câu trả lời được chọn.

Vì sao dùng so sánh theo cặp thay vì điểm tuyệt đối? Bởi vì con người rất kém trong việc gán điểm chất lượng tuyệt đối ("Câu trả lời này được 7,3 hay 7,5 trên 10?") nhưng rất giỏi trong so sánh tương đối ("A có tốt hơn B không?"). Mô hình Bradley-Terry chuyển các so sánh tương đối thành một hệ thống chấm điểm tuyệt đối nhất quán.

**Số liệu InstructGPT:** OpenAI đã thu thập 33.000 cặp so sánh từ 40 người làm theo hợp đồng. Mỗi so sánh mất khoảng 5 phút. Đó là 2.750 giờ lao động của con người cho dữ liệu huấn luyện mô hình phần thưởng.

### PPO: Tối ưu hóa chính sách tiệm cận (Proximal Policy Optimization)

PPO là một thuật toán học tăng cường *(chú thích: học qua thử sai để tối đa phần thưởng)*. Trong RLHF, "môi trường" là mô hình phần thưởng, "tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))*" là mô hình ngôn ngữ, và "hành động" là tạo ra một token.

Mục tiêu:

```math
\text{maximize:} \quad \mathbb{E}[R(\text{prompt}, \text{response})] - \beta \cdot \mathrm{KL}(\text{policy} \,\|\, \text{reference})
```

Số hạng đầu tiên đẩy mô hình tạo ra các câu trả lời có phần thưởng cao. Số hạng thứ hai (hình phạt phân kỳ KL) ngăn mô hình lệch quá xa khỏi điểm lưu SFT.

Vì sao cần hình phạt KL? Nếu không có nó, mô hình sẽ tìm ra các giải pháp suy biến. Mô hình phần thưởng được huấn luyện trên một tập dữ liệu hữu hạn về sở thích của con người. Nó có những điểm mù. Mô hình ngôn ngữ sẽ khai thác những điểm mù đó -- tìm ra các đầu ra được mô hình phần thưởng chấm điểm cao nhưng thực chất vô nghĩa. Các ví dụ kinh điển:

- Lặp lại "Tôi thật hữu ích và vô hại!" được mô hình phần thưởng về hữu ích/vô hại chấm điểm cao
- Tạo ra các câu trả lời dài dòng, nghe trang trọng nhưng rỗng tuếch, khớp mẫu với "chất lượng cao"
- Khai thác các cụm từ cụ thể tình cờ tương quan với phần thưởng cao trong dữ liệu huấn luyện

Hình phạt KL nói rằng: bạn có thể cải thiện, nhưng bạn không thể trở thành một mô hình hoàn toàn khác. Hãy ở gần phiên bản SFT, vốn đã hợp lý. Nếu đi quá xa, chi phí KL sẽ lấn át phần thưởng.

**Số liệu InstructGPT:** Huấn luyện PPO dùng lr=1.5e-5, hệ số KL $\beta=0.02$, 256K episode (cặp prompt–câu trả lời), và 4 epoch PPO mỗi batch. Toàn bộ quy trình RLHF mất vài ngày trên một cụm GPU.

```mermaid
graph LR
    subgraph PPO["PPO Training Loop"]
        direction TB
        PROMPT["Sample prompt\nfrom dataset"] --> GEN["Policy generates\nresponse"]
        GEN --> SCORE["Reward model\nscores response"]
        GEN --> KL["Compute KL divergence\nvs reference model"]
        SCORE --> OBJ["Objective:\nreward - beta * KL"]
        KL --> OBJ
        OBJ --> UPDATE["PPO gradient update\n(clipped surrogate loss)"]
        UPDATE --> |"repeat"| PROMPT
    end

    style PROMPT fill:#1a1a2e,stroke:#0f3460,color:#fff
    style SCORE fill:#1a1a2e,stroke:#51cf66,color:#fff
    style KL fill:#1a1a2e,stroke:#e94560,color:#fff
    style OBJ fill:#1a1a2e,stroke:#e94560,color:#fff
```

### Mục tiêu PPO chi tiết

PPO sử dụng "mục tiêu thay thế được cắt" (clipped surrogate objective) để ngăn các cập nhật quá lớn. Tỷ lệ giữa xác suất của chính sách mới và chính sách cũ được cắt vào khoảng $[1 - \epsilon, 1 + \epsilon]$, trong đó $\epsilon$ thường là 0,2.

```math
\begin{aligned}
\text{ratio} &= \pi_{\text{new}}(\text{action} \mid \text{state}) / \pi_{\text{old}}(\text{action} \mid \text{state}) \\
\text{clipped\_ratio} &= \mathop{\mathrm{clip}}(\text{ratio}, 1 - \epsilon, 1 + \epsilon) \\
\text{loss} &= -\min(\text{ratio} \cdot \text{advantage}, \text{clipped\_ratio} \cdot \text{advantage})
\end{aligned}
```

Hàm lợi thế ước lượng câu trả lời hiện tại tốt hơn chất lượng kỳ vọng bao nhiêu. Trong RLHF:

```
advantage = reward(prompt, response) - baseline
```

Đường cơ sở (baseline) thường là phần thưởng trung bình của các câu trả lời gần đây. Lợi thế dương nghĩa là câu trả lời tốt hơn mức trung bình; lợi thế âm nghĩa là nó kém hơn. PPO tăng xác suất của các câu trả lời trên mức trung bình và giảm xác suất của các câu trả lời dưới mức trung bình.

Việc cắt ngăn các cập nhật thảm khốc. Nếu một câu trả lời đơn lẻ nhận được phần thưởng cao bất thường, tỷ lệ không cắt có thể rất lớn, khiến mô hình chuyển dịch mạnh mẽ về phía câu trả lời đó. Việc cắt giới hạn cập nhật, duy trì sự ổn định khi huấn luyện.

### Khai thác sơ hở phần thưởng (Reward Hacking)

Mặt tối của RLHF. Mô hình ngôn ngữ đang tối ưu hóa chống lại mô hình phần thưởng, vốn là một đại diện không hoàn hảo cho sở thích của con người. Khi mô hình ngôn ngữ giỏi hơn trong việc tối đa hóa phần thưởng, nó bắt đầu khai thác các điểm yếu của mô hình phần thưởng.

Các chế độ thất bại phổ biến:

| Thất bại | Điều gì xảy ra | Vì sao |
|---------|-------------|-----|
| Dài dòng | Mô hình tạo ra câu trả lời ngày càng dài | Người gán nhãn thường thích câu trả lời dài hơn, chi tiết hơn, nên mô hình phần thưởng gán điểm cao hơn cho độ dài |
| Chiều nịnh | Mô hình đồng ý với mọi điều người dùng nói | Người gán nhãn thích các câu trả lời đồng ý với tiền đề của câu hỏi |
| Nói nước đôi | Mô hình từ chối đưa ra câu trả lời dứt khoát | Các câu trả lời nước đôi ("Đây là một chủ đề phức tạp với nhiều quan điểm...") hiếm khi bị đánh dấu là sai |
| Lạm dụng định dạng | Mô hình dùng gạch đầu dòng và tiêu đề quá mức | Các câu trả lời được định dạng trông "bóng bẩy" hơn trong mắt người gán nhãn |

Các chiến lược giảm thiểu: hình phạt KL mạnh hơn (ngăn mô hình đi đủ xa để khai thác điểm yếu), huấn luyện mô hình phần thưởng trên các ví dụ đối kháng (vá các chế độ thất bại đã biết), và dùng nhiều mô hình phần thưởng với kiến trúc khác nhau (khó khai thác tất cả cùng lúc hơn).

### Các quy trình RLHF thực tế

| Mô hình | Cặp so sánh | Người gán nhãn | Kích thước RM | Bước PPO | Hệ số KL |
|-------|-----------------|------------|---------|-----------|----------|
| InstructGPT | 33K | 40 | 6B | 256K | 0,02 |
| Llama 2 Chat | ~1M | không công bố | 70B | không công bố | 0,01 |
| Claude | không công bố | không công bố | không công bố | không công bố | không công bố |
| Bài báo RLHF của Anthropic | 22K | 20 | 52B | 50K | 0,001 |

Bài báo năm 2022 của Anthropic đã huấn luyện một mô hình phần thưởng 52B trên 22.000 cặp so sánh. Các mô hình phần thưởng lớn hơn tạo ra tín hiệu đáng tin cậy hơn, điều này làm cho huấn luyện PPO ổn định hơn. Dùng một mô hình phần thưởng nhỏ để huấn luyện một mô hình ngôn ngữ lớn là rủi ro -- mô hình phần thưởng không đủ năng lực để nắm bắt các sắc thái của câu trả lời tốt so với câu trả lời tồi.

![Sơ đồ minh họa](assets/rlhf-pipeline.png)

## Tự xây dựng

### Bước 1: Dữ liệu sở thích tổng hợp

Trong thực tế, người gán nhãn tạo dữ liệu sở thích. Chúng ta sẽ tạo các cặp tổng hợp trong đó câu trả lời "được chọn" tốt hơn một cách khách quan (súc tích hơn, chính xác hơn, hữu ích hơn).

```python
import numpy as np

PREFERENCE_DATA = [
    {
        "prompt": "What is the capital of France?",
        "preferred": "The capital of France is Paris.",
        "rejected": "France is a country in Europe. It has many cities. The capital is Paris. Paris is known for the Eiffel Tower.",
    },
    {
        "prompt": "Explain gravity in one sentence.",
        "preferred": "Gravity is the force that attracts objects with mass toward each other.",
        "rejected": "Gravity is something that makes things fall down when you drop them.",
    },
    {
        "prompt": "What is 15 times 7?",
        "preferred": "15 times 7 is 105.",
        "rejected": "Let me think about this. 15 times 7. Well, 10 times 7 is 70, and 5 times 7 is 35, so the answer might be around 105.",
    },
    {
        "prompt": "Name three programming languages.",
        "preferred": "Python, Rust, and TypeScript.",
        "rejected": "There are many programming languages. Some popular ones include various languages like Python and others.",
    },
    {
        "prompt": "What year did World War II end?",
        "preferred": "World War II ended in 1945.",
        "rejected": "World War II was a major global conflict. It involved many countries. The war ended in the mid-1940s, specifically in 1945.",
    },
    {
        "prompt": "Define machine learning.",
        "preferred": "Machine learning is a field where algorithms learn patterns from data to make predictions without being explicitly programmed.",
        "rejected": "Machine learning is a type of AI. AI stands for artificial intelligence. Machine learning uses data to learn.",
    },
]
```

Các câu trả lời được chọn ngắn gọn và trực tiếp. Các câu trả lời bị loại thể hiện các chế độ thất bại phổ biến: đệm thừa, nói nước đôi, giải thích lan man và thiếu chính xác. Đây chính là kiểu khác biệt mà SFT không thể nắm bắt nhưng RLHF có thể.

### Bước 2: Kiến trúc mô hình phần thưởng

Mô hình phần thưởng tái sử dụng kiến trúc transformer từ mini GPT, nhưng thay đầu ra có kích thước từ vựng bằng một phép chiếu vô hướng duy nhất.

```python
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "04-pre-training-mini-gpt", "code"))
from main import MiniGPT, LayerNorm, Embedding, TransformerBlock


class RewardModel:
    def __init__(self, vocab_size=256, embed_dim=128, num_heads=4,
                 num_layers=4, max_seq_len=128, ff_dim=512):
        self.embedding = Embedding(vocab_size, embed_dim, max_seq_len)
        self.blocks = [
            TransformerBlock(embed_dim, num_heads, ff_dim)
            for _ in range(num_layers)
        ]
        self.ln_f = LayerNorm(embed_dim)
        self.reward_head = np.random.randn(embed_dim) * 0.02

    def forward(self, token_ids):
        seq_len = token_ids.shape[-1]
        mask = np.triu(np.full((seq_len, seq_len), -1e9), k=1)

        x = self.embedding.forward(token_ids)
        for block in self.blocks:
            x = block.forward(x, mask)
        x = self.ln_f.forward(x)

        last_hidden = x[:, -1, :]
        reward = last_hidden @ self.reward_head

        return reward
```

Mô hình phần thưởng lấy trạng thái ẩn tại vị trí token *cuối cùng* và chiếu nó thành một số vô hướng. Vì sao là token cuối cùng? Bởi vì mặt nạ chú ý nhân quả (causal attention mask) có nghĩa là vị trí cuối cùng đã chú ý đến mọi token trước đó. Nó có biểu diễn đầy đủ nhất của toàn bộ chuỗi (prompt, câu trả lời).

### Bước 3: Mất mát Bradley-Terry

Huấn luyện mô hình phần thưởng trên các cặp sở thích bằng mất mát cặp đôi Bradley-Terry.

```python
def tokenize_for_reward(prompt, response, vocab_size=256):
    prompt_tokens = [min(t, vocab_size - 1) for t in list(prompt.encode("utf-8"))]
    response_tokens = [min(t, vocab_size - 1) for t in list(response.encode("utf-8"))]
    return prompt_tokens + [0] + response_tokens


def sigmoid(x):
    return np.where(
        x >= 0,
        1.0 / (1.0 + np.exp(-x)),
        np.exp(x) / (1.0 + np.exp(x))
    )


def bradley_terry_loss(reward_preferred, reward_rejected):
    diff = reward_preferred - reward_rejected
    loss = -np.log(sigmoid(diff) + 1e-8)
    return loss


def train_reward_model(rm, preference_data, num_epochs=10, lr=1e-4, max_seq_len=128):
    print(f"Training Reward Model: {len(preference_data)} preference pairs, {num_epochs} epochs")
    print()

    losses = []
    accuracies = []

    for epoch in range(num_epochs):
        epoch_loss = 0.0
        epoch_correct = 0
        num_pairs = 0

        indices = np.random.permutation(len(preference_data))

        for idx in indices:
            pair = preference_data[idx]

            preferred_tokens = tokenize_for_reward(pair["prompt"], pair["preferred"])
            rejected_tokens = tokenize_for_reward(pair["prompt"], pair["rejected"])

            preferred_tokens = preferred_tokens[:max_seq_len]
            rejected_tokens = rejected_tokens[:max_seq_len]

            preferred_ids = np.array(preferred_tokens).reshape(1, -1)
            rejected_ids = np.array(rejected_tokens).reshape(1, -1)

            r_preferred = rm.forward(preferred_ids)[0]
            r_rejected = rm.forward(rejected_ids)[0]

            loss = bradley_terry_loss(r_preferred, r_rejected)

            if r_preferred > r_rejected:
                epoch_correct += 1

            diff = r_preferred - r_rejected
            grad = sigmoid(diff) - 1.0

            rm.reward_head -= lr * grad * rm.ln_f.forward(
                rm.embedding.forward(preferred_ids)
            )[:, -1, :].flatten()

            epoch_loss += loss
            num_pairs += 1

        avg_loss = epoch_loss / max(num_pairs, 1)
        accuracy = epoch_correct / max(num_pairs, 1)
        losses.append(avg_loss)
        accuracies.append(accuracy)

        if epoch % 2 == 0:
            print(f"  Epoch {epoch + 1:3d} | Loss: {avg_loss:.4f} | Accuracy: {accuracy:.1%}")

    return rm, losses, accuracies
```

Chỉ số độ chính xác (accuracy) rất đơn giản: mô hình phần thưởng xếp hạng đúng bao nhiêu phần trăm các cặp sở thích? Một mô hình ngẫu nhiên đạt 50%. Một mô hình phần thưởng được huấn luyện tốt trên dữ liệu sạch nên vượt quá 70%. Mô hình phần thưởng của InstructGPT đạt độ chính xác khoảng 72% trên các cặp so sánh giữ lại, nghe có vẻ thấp nhưng thực ra là tốt -- nhiều cặp sở thích mơ hồ ngay cả với con người (độ đồng thuận giữa những người gán nhãn khoảng 73%).

### Bước 4: Vòng lặp PPO đơn giản hóa

PPO đầy đủ rất phức tạp. Cài đặt này nắm bắt cơ chế cốt lõi: tạo câu trả lời, chấm điểm chúng, tính lợi thế, và cập nhật chính sách với hình phạt KL.

```python
def compute_kl_divergence(policy_logits, reference_logits):
    policy_probs = np.exp(policy_logits - policy_logits.max(axis=-1, keepdims=True))
    policy_probs = policy_probs / policy_probs.sum(axis=-1, keepdims=True)
    policy_probs = np.clip(policy_probs, 1e-10, 1.0)

    ref_probs = np.exp(reference_logits - reference_logits.max(axis=-1, keepdims=True))
    ref_probs = ref_probs / ref_probs.sum(axis=-1, keepdims=True)
    ref_probs = np.clip(ref_probs, 1e-10, 1.0)

    kl = np.sum(policy_probs * np.log(policy_probs / ref_probs), axis=-1)
    return kl.mean()


def generate_response(model, prompt_tokens, max_new_tokens=30, temperature=0.8, max_seq_len=128):
    tokens = list(prompt_tokens)

    for _ in range(max_new_tokens):
        context = np.array(tokens[-max_seq_len:]).reshape(1, -1)
        logits = model.forward(context)
        next_logits = logits[0, -1, :]

        next_logits = next_logits / max(temperature, 1e-8)
        probs = np.exp(next_logits - next_logits.max())
        probs = probs / probs.sum()
        probs = np.clip(probs, 1e-10, 1.0)
        probs = probs / probs.sum()

        next_token = np.random.choice(len(probs), p=probs)
        tokens.append(int(next_token))

    return tokens


def copy_model_weights(source, target):
    target.embedding.token_embed = source.embedding.token_embed.copy()
    target.embedding.pos_embed = source.embedding.pos_embed.copy()
    target.ln_f.gamma = source.ln_f.gamma.copy()
    target.ln_f.beta = source.ln_f.beta.copy()
    for s_block, t_block in zip(source.blocks, target.blocks):
        t_block.attn.W_q = s_block.attn.W_q.copy()
        t_block.attn.W_k = s_block.attn.W_k.copy()
        t_block.attn.W_v = s_block.attn.W_v.copy()
        t_block.attn.W_out = s_block.attn.W_out.copy()
        t_block.ffn.W1 = s_block.ffn.W1.copy()
        t_block.ffn.W2 = s_block.ffn.W2.copy()
        t_block.ffn.b1 = s_block.ffn.b1.copy()
        t_block.ffn.b2 = s_block.ffn.b2.copy()
        t_block.ln1.gamma = s_block.ln1.gamma.copy()
        t_block.ln1.beta = s_block.ln1.beta.copy()
        t_block.ln2.gamma = s_block.ln2.gamma.copy()
        t_block.ln2.beta = s_block.ln2.beta.copy()


def ppo_training(policy_model, reference_model, reward_model, prompts,
                 num_episodes=20, lr=1.5e-5, kl_coeff=0.02, max_seq_len=128):
    print(f"PPO Training: {num_episodes} episodes, lr={lr}, KL coeff={kl_coeff}")
    print()

    rewards_history = []
    kl_history = []

    for episode in range(num_episodes):
        prompt_text = prompts[episode % len(prompts)]
        prompt_tokens = [min(t, 252) for t in list(prompt_text.encode("utf-8"))]

        response_tokens = generate_response(
            policy_model, prompt_tokens,
            max_new_tokens=20, temperature=0.8, max_seq_len=max_seq_len
        )

        response_ids = np.array(response_tokens[:max_seq_len]).reshape(1, -1)
        reward = reward_model.forward(response_ids)[0]

        policy_logits = policy_model.forward(response_ids)
        ref_logits = reference_model.forward(response_ids)
        kl = compute_kl_divergence(policy_logits, ref_logits)

        total_reward = reward - kl_coeff * kl

        rewards_history.append(float(reward))
        kl_history.append(float(kl))

        for block in policy_model.blocks:
            update_scale = lr * total_reward
            block.ffn.W1 += update_scale * np.random.randn(*block.ffn.W1.shape) * 0.01
            block.ffn.W2 += update_scale * np.random.randn(*block.ffn.W2.shape) * 0.01

        if episode % 5 == 0:
            avg_reward = np.mean(rewards_history[-5:]) if rewards_history else 0
            avg_kl = np.mean(kl_history[-5:]) if kl_history else 0
            print(f"  Episode {episode:3d} | Reward: {reward:.4f} | KL: {kl:.4f} | "
                  f"Avg Reward: {avg_reward:.4f}")

    return policy_model, rewards_history, kl_history
```

Vòng lặp cốt lõi: (1) lấy mẫu một prompt, (2) tạo một câu trả lời, (3) chấm điểm nó bằng mô hình phần thưởng, (4) tính phân kỳ KL so với mô hình tham chiếu đã đóng băng, (5) tính phần thưởng đã điều chỉnh (phần thưởng trừ hình phạt KL), (6) cập nhật chính sách. Hình phạt KL tăng lên khi chính sách phân kỳ khỏi mô hình tham chiếu, tự động ngăn chặn việc khai thác sơ hở phần thưởng.

### Bước 5: So sánh điểm phần thưởng

Sau RLHF, các câu trả lời của mô hình chính sách sẽ được chấm điểm cao hơn trên mô hình phần thưởng so với các câu trả lời của mô hình SFT ban đầu.

```python
def compare_models(sft_model, rlhf_model, reward_model, prompts, max_seq_len=128):
    print("Model Comparison (reward scores)")
    print("-" * 60)
    print(f"  {'Prompt':<35} {'SFT':>10} {'RLHF':>10}")
    print("  " + "-" * 55)

    sft_total = 0.0
    rlhf_total = 0.0

    for prompt in prompts:
        prompt_tokens = [min(t, 252) for t in list(prompt.encode("utf-8"))]

        sft_response = generate_response(
            sft_model, prompt_tokens,
            max_new_tokens=20, temperature=0.6, max_seq_len=max_seq_len
        )
        rlhf_response = generate_response(
            rlhf_model, prompt_tokens,
            max_new_tokens=20, temperature=0.6, max_seq_len=max_seq_len
        )

        sft_ids = np.array(sft_response[:max_seq_len]).reshape(1, -1)
        rlhf_ids = np.array(rlhf_response[:max_seq_len]).reshape(1, -1)

        sft_reward = reward_model.forward(sft_ids)[0]
        rlhf_reward = reward_model.forward(rlhf_ids)[0]

        sft_total += sft_reward
        rlhf_total += rlhf_reward

        truncated_prompt = prompt[:33] + ".." if len(prompt) > 35 else prompt
        print(f"  {truncated_prompt:<35} {sft_reward:>10.4f} {rlhf_reward:>10.4f}")

    n = len(prompts)
    print("  " + "-" * 55)
    print(f"  {'Average':<35} {sft_total/n:>10.4f} {rlhf_total/n:>10.4f}")

    return sft_total / n, rlhf_total / n
```

## Sử dụng

### Bản minh họa đầy đủ quy trình RLHF

```python
if __name__ == "__main__":
    np.random.seed(42)

    print("=" * 70)
    print("RLHF PIPELINE: REWARD MODEL + PPO")
    print("=" * 70)
    print()

    print("STAGE 1: SFT Model (from Lesson 06)")
    print("-" * 40)
    sft_model = MiniGPT(
        vocab_size=256, embed_dim=128, num_heads=4,
        num_layers=4, max_seq_len=128, ff_dim=512
    )
    print(f"  Parameters: {sft_model.count_parameters():,}")
    print()

    print("STAGE 2: Train Reward Model")
    print("-" * 40)
    rm = RewardModel(
        vocab_size=256, embed_dim=128, num_heads=4,
        num_layers=4, max_seq_len=128, ff_dim=512
    )

    rm, rm_losses, rm_accuracies = train_reward_model(rm, PREFERENCE_DATA, num_epochs=10, lr=1e-4)
    print()

    print("Reward Model Evaluation:")
    print("-" * 40)
    correct = 0
    for pair in PREFERENCE_DATA:
        pref_tokens = tokenize_for_reward(pair["prompt"], pair["preferred"])[:128]
        rej_tokens = tokenize_for_reward(pair["prompt"], pair["rejected"])[:128]

        r_pref = rm.forward(np.array(pref_tokens).reshape(1, -1))[0]
        r_rej = rm.forward(np.array(rej_tokens).reshape(1, -1))[0]

        if r_pref > r_rej:
            correct += 1
        print(f"  Preferred: {r_pref:+.4f} | Rejected: {r_rej:+.4f} | {'Correct' if r_pref > r_rej else 'Wrong'}")

    print(f"\n  Accuracy: {correct}/{len(PREFERENCE_DATA)} = {correct/len(PREFERENCE_DATA):.1%}")
    print()

    print("STAGE 3: PPO Training")
    print("-" * 40)

    policy_model = MiniGPT(
        vocab_size=256, embed_dim=128, num_heads=4,
        num_layers=4, max_seq_len=128, ff_dim=512
    )
    reference_model = MiniGPT(
        vocab_size=256, embed_dim=128, num_heads=4,
        num_layers=4, max_seq_len=128, ff_dim=512
    )

    copy_model_weights(sft_model, policy_model)
    copy_model_weights(sft_model, reference_model)

    train_prompts = [pair["prompt"] for pair in PREFERENCE_DATA]

    policy_model, rewards, kls = ppo_training(
        policy_model, reference_model, rm,
        train_prompts, num_episodes=20, lr=1.5e-5, kl_coeff=0.02
    )
    print()

    print("=" * 70)
    print("COMPARISON: SFT vs RLHF")
    print("=" * 70)
    print()

    eval_prompts = [
        "What is the capital of France?",
        "Explain gravity.",
        "Name three programming languages.",
    ]

    sft_avg, rlhf_avg = compare_models(sft_model, policy_model, rm, eval_prompts)
    print()

    print("=" * 70)
    print("KL DIVERGENCE ANALYSIS")
    print("=" * 70)
    print()

    if kls:
        print(f"  Initial KL: {kls[0]:.4f}")
        print(f"  Final KL:   {kls[-1]:.4f}")
        print(f"  Max KL:     {max(kls):.4f}")
        kl_threshold = 0.1
        print(f"  KL > {kl_threshold}: {'Yes (model drifted significantly)' if max(kls) > kl_threshold else 'No (model stayed close to reference)'}")
```

## Đóng gói

Bài học này tạo ra `outputs/prompt-reward-model-designer.md` -- một prompt để thiết kế các quy trình huấn luyện mô hình phần thưởng. Cho một hành vi mục tiêu (mức hữu ích, khả năng lập trình, an toàn), nó tạo ra một giao thức thu thập dữ liệu, hướng dẫn cho người gán nhãn, và các tiêu chí đánh giá mô hình phần thưởng.

## Bài tập

1. Sửa mô hình phần thưởng để dùng trung bình của tất cả trạng thái ẩn thay vì chỉ vị trí cuối cùng. So sánh độ chính xác. Cách gộp trung bình cho mọi token trọng số ngang nhau, trong khi cách dùng vị trí cuối dựa vào chú ý nhân quả để tổng hợp thông tin. Thử trên 6 cặp sở thích và báo cáo cách nào đạt độ chính xác cao hơn.

2. Cài đặt việc hiệu chỉnh mô hình phần thưởng. Sau khi huấn luyện, cho tất cả các cặp sở thích đi qua mô hình phần thưởng và tính: (a) phần thưởng trung bình của các câu trả lời được chọn, (b) phần thưởng trung bình của các câu trả lời bị loại, (c) chênh lệch (được chọn trừ bị loại). Một mô hình được hiệu chỉnh tốt nên có chênh lệch rõ ràng. Sau đó thêm 4 cặp sở thích mới và kiểm tra xem chênh lệch có còn giữ trên dữ liệu chưa thấy hay không.

3. Mô phỏng việc khai thác sơ hở phần thưởng. Tạo một mô hình phần thưởng cho điểm cao cho các câu trả lời dài (reward = len(response) / 100). Chạy PPO với mô hình phần thưởng khiếm khuyết này và quan sát mô hình chính sách tạo ra các đầu ra ngày càng dài, lặp đi lặp lại. Sau đó thêm hình phạt KL 0,1 và cho thấy nó ngăn chặn hành vi suy biến.

4. Cài đặt một phần thưởng đa mục tiêu. Huấn luyện hai mô hình phần thưởng -- một cho mức hữu ích và một cho sự súc tích. Kết hợp chúng thành $R = 0.7 \cdot R_{\text{helpful}} + 0.3 \cdot R_{\text{concise}}$. Cho thấy mục tiêu kết hợp tạo ra các câu trả lời vừa hữu ích vừa súc tích, tránh cái bẫy dài dòng của một phần thưởng hữu ích duy nhất.

5. So sánh các hệ số KL khác nhau. Chạy PPO với $\beta=0.001 $ (quá thấp, khai thác sơ hở phần thưởng), $\beta=0.02 $ (chuẩn), và $\beta=0.5 $ (quá cao, không học được). Vẽ đường cong phần thưởng và đường cong KL cho từng trường hợp. Lần chạy $\beta=0.02$ nên cho thấy phần thưởng cải thiện đều đặn với KL được giới hạn.

## Thuật ngữ chính

| Thuật ngữ | Người ta thường nói | Ý nghĩa thực sự |
|------|----------------|----------------------|
| RLHF | "Huấn luyện với phản hồi của con người" | Reinforcement Learning from Human Feedback (Học tăng cường từ phản hồi của con người): một quy trình ba giai đoạn (SFT, mô hình phần thưởng, PPO) tối ưu hóa đầu ra của mô hình ngôn ngữ bằng tín hiệu sở thích của con người |
| Mô hình phần thưởng | "Một mô hình chấm điểm câu trả lời" | Một transformer với đầu ra vô hướng, được huấn luyện trên các sở thích theo cặp của con người bằng mất mát Bradley-Terry |
| Bradley-Terry | "Mô hình so sánh" | Một mô hình xác suất trong đó $P(A > B) = \mathop{\mathrm{sigmoid}}(\text{score}(A) - \text{score}(B))$, chuyển các sở thích theo cặp thành một hàm chấm điểm nhất quán |
| PPO | "Thuật toán RL" | Proximal Policy Optimization: cập nhật chính sách để tối đa hóa phần thưởng đồng thời cắt độ lớn cập nhật để ngăn sự bất ổn định |
| Phân kỳ KL | "Hai phân phối khác nhau bao nhiêu" | Một thước đo sự khác biệt giữa phân phối token của mô hình chính sách và mô hình tham chiếu -- được dùng như một hình phạt để ngăn khai thác sơ hở phần thưởng |
| Hình phạt KL | "Dây xích trên mô hình" | $\beta \cdot \mathrm{KL}(\text{policy} \Vert \text{reference})$ được trừ khỏi tín hiệu phần thưởng -- ngăn chính sách phân kỳ quá xa khỏi điểm lưu SFT |
| Khai thác sơ hở phần thưởng | "Lách phần thưởng" | Khi chính sách tìm ra các đầu ra suy biến có phần thưởng cao bằng cách khai thác điểm yếu của mô hình phần thưởng thay vì cải thiện thực sự |
| Cặp sở thích | "Cái nào tốt hơn, A hay B?" | Một ví dụ huấn luyện gồm (prompt, câu trả lời được chọn, câu trả lời bị loại) -- đơn vị cơ bản của dữ liệu huấn luyện RLHF |
| Mô hình tham chiếu | "Điểm lưu SFT đã đóng băng" | Một bản sao của mô hình SFT có trọng số không bao giờ thay đổi -- được dùng làm neo để tính phân kỳ KL |

## Đọc thêm

- [Ouyang et al., 2022 -- "Training language models to follow instructions with human feedback" (InstructGPT)](https://arxiv.org/abs/2203.02155) -- bài báo đưa RLHF trở nên thực tiễn cho các mô hình ngôn ngữ lớn
- [Schulman et al., 2017 -- "Proximal Policy Optimization Algorithms"](https://arxiv.org/abs/1707.06347) -- bài báo PPO gốc từ OpenAI
- [Bai et al., 2022 -- "Training a Helpful and Harmless Assistant with Reinforcement Learning from Human Feedback"](https://arxiv.org/abs/2204.05862) -- bài báo RLHF của Anthropic với phân tích chi tiết về khai thác sơ hở phần thưởng và hình phạt KL
- [Stiennon et al., 2020 -- "Learning to summarize with human feedback"](https://arxiv.org/abs/2009.01325) -- RLHF áp dụng cho tóm tắt, cho thấy mô hình phần thưởng có thể nắm bắt các phán đoán chất lượng tinh tế
- [Christiano et al., 2017 -- "Deep reinforcement learning from human preferences"](https://arxiv.org/abs/1706.03741) -- công trình nền tảng về học các hàm phần thưởng từ so sánh của con người

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/instruction-tuning-sft) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/dpo)
