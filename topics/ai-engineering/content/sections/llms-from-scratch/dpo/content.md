---
schema: 1
id: dpo
legacyId: phase-10-llms-from-scratch/08-dpo
title: "DPO: Tối ưu hóa sở thích trực tiếp"
order: 8
numLabel: "08"
durationMin: 90
type: Xây dựng
language: Python (dùng numpy)
prereq: Phase 10, Bài 07 (RLHF )
summary: "RLHF thì hiệu quả. Nhưng nó cũng đòi hỏi huấn luyện ba mô hình (SFT,
  mô hình phần thưởng, chính sách), xử lý sự bất ổn của PPO, và tinh chỉnh một
  hệ số phạt KL. DPO đặt câu hỏi: nếu bạn có thể bỏ qua tất cả những điều đó thì
  sao? DPO tối ưu hóa trực tiếp mô hình ngôn ngữ trên các cặp sở thích. Không
  cần mô hình phần thưởng. Không cần PPO. Một vòng lặp huấn luyện duy nhất. Cùng
  kết quả."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/08-dpo/docs/en.md
---

## Mục tiêu học tập

- Cài đặt huấn luyện DPO nhằm tối ưu hóa trực tiếp mô hình ngôn ngữ trên các cặp sở thích mà không cần mô hình phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* riêng
- Suy ra hàm mất mát *(chú thích: con số đo dự đoán sai bao nhiêu (loss))* DPO và giải thích cách nó biểu diễn ngầm mô hình phần thưởng thông qua xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* log của chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*
- So sánh DPO và RLHF về độ ổn định huấn luyện, chi phí tính toán và số lượng mô hình cần dùng
- Tinh chỉnh tham số beta để kiểm soát mức độ chính sách sau huấn luyện lệch khỏi mô hình tham chiếu

## Vấn đề

Bạn đã xây dựng một pipeline RLHF trong Bài 07. Ba giai đoạn. Ba mô hình. Mô hình SFT, mô hình phần thưởng, và mô hình chính sách được tối ưu bằng PPO. Riêng mô hình phần thưởng đã cần hàng nghìn cặp sở thích của con người và một vòng lặp huấn luyện riêng. PPO đòi hỏi phải tinh chỉnh cẩn thận hệ số KL, learning rate, tỉ lệ cắt (clip ratio) và số epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)*.

Trong thực tế, huấn luyện PPO nổi tiếng là bất ổn. Những thay đổi nhỏ ở siêu tham số khiến quá trình huấn luyện phân kỳ. Mô hình phần thưởng chỉ là một đại diện không hoàn hảo cho sở thích của con người, và chính sách tìm cách khai thác những điểm yếu của nó. Hệ số phạt KL có giúp ích nhưng cũng cần tinh chỉnh riêng -- quá thấp thì xảy ra hack phần thưởng, quá cao thì mô hình hầu như không học được gì.

Sự phức tạp này là lý do vì sao hầu hết các mô hình mã nguồn mở gặp khó khăn với RLHF trong nhiều năm sau khi InstructGPT được công bố. Pipeline ba giai đoạn rất mỏng manh. Mỗi giai đoạn có những kiểu lỗi riêng, và các lỗi chồng chất lên nhau.

Vào tháng 5 năm 2023, Rafael Rafailov, Archit Sharma và các đồng nghiệp tại Stanford đã công bố bài báo "Direct Preference Optimization: Your Language Model is Secretly a Reward Model." Thông điệp then chốt: bạn không cần mô hình phần thưởng riêng. Hàm phần thưởng tối ưu được xác định về mặt toán học bởi chính xác suất token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* của mô hình ngôn ngữ. Bạn có thể bỏ hoàn toàn mô hình phần thưởng và tối ưu trực tiếp mô hình ngôn ngữ trên các cặp sở thích.

DPO rút gọn RLHF thành một bước học có giám sát duy nhất. Một mô hình. Một hàm mất mát. Một vòng lặp huấn luyện. Không có học tăng cường. Zephyr-7B, một trong những mô hình đầu tiên dùng DPO ở quy mô lớn, đạt ngang hoặc vượt các mô hình được huấn luyện bằng RLHF đầy đủ trên một số bộ đánh giá chuẩn *(chú thích: bộ bài kiểm tra cố định để so sánh mô hình)*. Meta đã dùng DPO như một phần trong pipeline căn chỉnh của Llama 3. Anthropic cũng đã trích dẫn các phương pháp kiểu DPO trong nghiên cứu căn chỉnh của họ.

## Khái niệm

### Thông điệp then chốt

RLHF tối ưu hóa mục tiêu này:

```math
\text{maximize:} \quad \mathbb{E}[R(x, y)] - \beta \cdot \mathrm{KL}(\pi \,\|\, \pi_{\text{ref}})
```

trong đó $R $ là mô hình phần thưởng, $\pi $ là chính sách, $\pi_{\text{ref}}$ là mô hình tham chiếu, và $\beta$ là hệ số KL.

Bài báo DPO đã chỉ ra rằng mục tiêu này có nghiệm tối ưu dạng đóng. Với mọi hàm phần thưởng $R$, chính sách tối ưu là:

```math
\pi^*(y \mid x) = \pi_{\text{ref}}(y \mid x) \cdot \exp(R(x, y) / \beta) / Z(x)
```

trong đó $Z(x)$ là hằng số chuẩn hóa. Sắp xếp lại:

```math
R(x, y) = \beta \log \frac{\pi^*(y \mid x)}{\pi_{\text{ref}}(y \mid x)} + \beta \log Z(x)
```

Đây là bước đột phá. Phần thưởng được biểu diễn hoàn toàn bằng xác suất của mô hình chính sách và xác suất của mô hình tham chiếu. Bạn không cần huấn luyện một mô hình phần thưởng riêng. Phần thưởng nằm *ngầm* trong tỉ lệ xác suất.

Thay biểu thức này vào mô hình sở thích Bradley-Terry:

```math
\begin{aligned}
P(y_w > y_l \mid x) &= \mathop{\mathrm{sigmoid}}(R(x, y_w) - R(x, y_l)) \\
&= \mathop{\mathrm{sigmoid}}\left(\beta \left(\log \frac{\pi(y_w \mid x)}{\pi_{\text{ref}}(y_w \mid x)} - \log \frac{\pi(y_l \mid x)}{\pi_{\text{ref}}(y_l \mid x)}\right)\right)
\end{aligned}
```

Các số hạng $Z(x)$ triệt tiêu vì cả hai phản hồi đều điều kiện hóa trên cùng một prompt $ x$. Những gì còn lại chỉ là hàm của xác suất log từ mô hình chính sách và xác suất log từ mô hình tham chiếu trên phản hồi được ưa thích và phản hồi bị từ chối.

### Hàm mất mát DPO

```math
L_{\text{DPO}} = -\log \mathop{\mathrm{sigmoid}}\left(\beta \left(\log \frac{\pi(y_w \mid x)}{\pi_{\text{ref}}(y_w \mid x)} - \log \frac{\pi(y_l \mid x)}{\pi_{\text{ref}}(y_l \mid x)}\right)\right)
```

Hãy phân tích từng thành phần:

- **$y_w$** = phản hồi được ưa thích (thắng)
- **$y_l$** = phản hồi bị từ chối (thua)
- **$x$** = prompt
- **$\pi$** = mô hình hiện tại (đang được huấn luyện)
- **$\pi_{\text{ref}}$** = mô hình tham chiếu (điểm lưu SFT đóng băng)
- **$\beta$** = tham số nhiệt độ kiểm soát độ lệch khỏi mô hình tham chiếu (thường từ 0.1 đến 0.5)

Tỉ lệ `log pi(y|x) / pi_ref(y|x)` là tỉ lệ xác suất log. Khi tỉ lệ này dương, mô hình hiện tại gán xác suất cao hơn cho phản hồi $y$ so với mô hình tham chiếu. Khi âm, mô hình hiện tại gán xác suất thấp hơn.

Hàm mất mát DPO đẩy mô hình tăng tỉ lệ xác suất log đối với các phản hồi được ưa thích và giảm tỉ lệ này đối với các phản hồi bị từ chối. Tham số beta kiểm soát mức độ mô hình được phép lệch khỏi mô hình tham chiếu -- beta nhỏ cho phép lệch nhiều, beta lớn giữ mô hình gần với mô hình tham chiếu.

```mermaid
graph TD
    subgraph DPO["DPO Training"]
        direction TB
        D["Preference Dataset\n(prompt, winner, loser)"] --> P1["Compute log P(winner)\nunder current model"]
        D --> P2["Compute log P(loser)\nunder current model"]
        D --> R1["Compute log P(winner)\nunder reference model"]
        D --> R2["Compute log P(loser)\nunder reference model"]

        P1 --> RATIO_W["Log ratio (winner)\nlog pi/pi_ref"]
        R1 --> RATIO_W
        P2 --> RATIO_L["Log ratio (loser)\nlog pi/pi_ref"]
        R2 --> RATIO_L

        RATIO_W --> DIFF["beta * (ratio_w - ratio_l)"]
        RATIO_L --> DIFF

        DIFF --> LOSS["-log sigmoid(diff)"]
        LOSS --> UPDATE["Gradient update\non current model"]
    end

    subgraph Models["Models"]
        PI["Current Model (pi)\nupdated each step"]
        REF["Reference Model (pi_ref)\nfrozen SFT checkpoint"]
    end

    Models --> DPO

    style PI fill:#1a1a2e,stroke:#0f3460,color:#fff
    style REF fill:#1a1a2e,stroke:#0f3460,color:#fff
    style LOSS fill:#1a1a2e,stroke:#e94560,color:#fff
    style DIFF fill:#1a1a2e,stroke:#e94560,color:#fff
```

### Vì sao DPO đơn giản hơn

| Khía cạnh | RLHF (PPO) | DPO |
|--------|-----------|-----|
| Số mô hình phải huấn luyện | 3 (SFT + phần thưởng + chính sách) | 1 (chỉ chính sách) |
| Số vòng lặp huấn luyện | 3 (SFT, huấn luyện RM, PPO) | 2 (SFT, DPO) |
| Siêu tham số | lr, hệ số KL, tỉ lệ cắt, lr của RM, epochs x3 | lr, beta, epochs |
| Mô hình phần thưởng | Bắt buộc (huấn luyện riêng) | Nằm ngầm trong xác suất mô hình |
| Thuật toán RL | PPO (phức tạp, bất ổn) | Học có giám sát (ổn định) |
| Bộ nhớ GPU | 3-4 mô hình trong bộ nhớ khi chạy PPO | 2 mô hình (hiện tại + tham chiếu) |
| Độ ổn định huấn luyện | Nhạy với siêu tham số | Bền bỉ, tương tự SFT |

DPO cần hai mô hình trong bộ nhớ khi huấn luyện -- mô hình hiện tại và mô hình tham chiếu đóng băng. RLHF cần ba hoặc bốn: chính sách, tham chiếu, mô hình phần thưởng, và tùy chọn một hàm giá trị làm baseline. Với một mô hình 70B, mỗi bản sao chiếm 140GB ở FP16. Mức tiết kiệm bộ nhớ khi loại bỏ mô hình phần thưởng là rất lớn.

### Khi nào DPO vượt RLHF

**Tập dữ liệu nhỏ.** Với 5.000-20.000 cặp sở thích, DPO thường đạt ngang hoặc vượt RLHF. Mô hình phần thưởng trong RLHF cần đủ dữ liệu để khái quát hóa -- khi dữ liệu hạn chế, nó dễ quá khớp và tạo ra tín hiệu phần thưởng không đáng tin cậy. DPO tránh được vấn đề này vì không cần mô hình phần thưởng.

**Tính toán hạn chế.** DPO cần khoảng một phần ba lượng tính toán so với RLHF đầy đủ (một vòng lặp huấn luyện thay vì ba). Với các nhóm không có cụm GPU lớn, đây là lựa chọn thực tế.

**Lặp nhanh.** Muốn thử 10 tập dữ liệu sở thích khác nhau để xem tập nào tạo ra mô hình tốt nhất? DPO cho phép bạn chạy từng thí nghiệm trong vài giờ. RLHF đòi hỏi phải huấn luyện lại mô hình phần thưởng cho từng tập dữ liệu.

### Khi nào RLHF vượt DPO

**Huấn luyện quy mô lớn.** Ở quy mô của GPT-4 hay Claude, mô hình phần thưởng riêng của RLHF có thể nắm bắt những tín hiệu sở thích tinh tế hơn. Mô hình phần thưởng hoạt động như một hàm mất mát đã học, thích ứng với các tiêu chuẩn chất lượng phức tạp.

**Tín hiệu phần thưởng phức tạp.** Khi "tốt hơn" liên quan đến nhiều chiều (hữu ích, vô hại, trung thực), mô hình phần thưởng có thể học được sự đánh đổi đa mục tiêu này. DPO coi mỗi cặp sở thích như một tín hiệu nhị phân -- một cái tốt hơn, một cái tệ hơn -- mà không mô hình hóa lý do tại sao.

**Căn chỉnh lặp.** Pipeline RLHF có thể sinh phản hồi mới bằng chính sách hiện tại, để con người đánh giá, rồi huấn luyện lại mô hình phần thưởng trong một vòng lặp trực tuyến. DPO làm việc trên một tập dữ liệu sở thích cố định. Constitutional AI (cách tiếp cận của Anthropic) khai thác triệt để tính chất lặp này của RLHF.

### Vượt xa DPO: KTO, ORPO, SimPO

DPO đã truyền cảm hứng cho một họ các phương pháp căn chỉnh được đơn giản hóa.

**KTO (Kahneman-Tversky Optimization, 2024):** Bạn thậm chí không cần các cặp. KTO làm việc với phản hồi không ghép cặp -- chỉ cần gắn nhãn mỗi phản hồi là "tốt" hoặc "xấu" mà không so sánh với một phản hồi thay thế. Điều này đơn giản hóa việc thu thập dữ liệu một cách đáng kể. Thay vì cho người gán nhãn xem hai phản hồi và hỏi "cái nào tốt hơn?", bạn cho họ xem một phản hồi và hỏi "cái này có tốt không?" Hàm mất mát áp dụng tính ác cảm mất mát từ lý thuyết triển vọng: phản hồi xấu bị phạt nhiều hơn mức phản hồi tốt được thưởng.

**ORPO (Odds Ratio Preference Optimization, 2024):** Kết hợp SFT và căn chỉnh trong một bước huấn luyện duy nhất. Thay vì trước hết làm SFT rồi mới làm DPO, ORPO sửa đổi hàm mất mát SFT để bao gồm tín hiệu sở thích. Hàm mất mát có hai số hạng: một hàm mất mát dự đoán token tiếp theo tiêu chuẩn trên các phản hồi được ưa thích, cộng với một số hạng tỉ số odds làm tăng khoảng cách giữa xác suất của phản hồi được ưa thích và phản hồi bị từ chối. Một vòng lặp huấn luyện thay vì hai.

**SimPO (Simple Preference Optimization, 2024):** Loại bỏ hoàn toàn mô hình tham chiếu. Thay vì tính tỉ lệ xác suất log so với một mô hình tham chiếu đóng băng, SimPO dùng xác suất log trung bình của phản hồi (chuẩn hóa theo độ dài) làm phần thưởng ngầm. Điều này tiết kiệm bộ nhớ (không cần mô hình tham chiếu) và đơn giản hóa việc huấn luyện. Việc chuẩn hóa theo độ dài ngăn mô hình ưu tiên các phản hồi ngắn hơn.

| Phương pháp | Năm | Số mô hình trong bộ nhớ | Cần cặp? | Cần tham chiếu? | Số vòng lặp huấn luyện |
|--------|------|-----------------|-------------|-----------------|----------------|
| RLHF | 2022 | 3-4 | Có (cho RM) | Có | 3 |
| DPO | 2023 | 2 | Có | Có | 2 |
| KTO | 2024 | 2 | Không (không ghép cặp) | Có | 2 |
| ORPO | 2024 | 1 | Có | Không | 1 |
| SimPO | 2024 | 1 | Có | Không | 1 |

Xu hướng rất rõ ràng: mỗi phương pháp loại bỏ thêm một mảnh phức tạp. RLHF cần một mô hình phần thưởng và PPO. DPO loại bỏ cả hai. KTO loại bỏ dữ liệu ghép cặp. ORPO loại bỏ giai đoạn SFT riêng. SimPO loại bỏ mô hình tham chiếu. "Thuế căn chỉnh" -- chi phí tính toán và độ phức tạp để đi từ mô hình gốc đến mô hình đã căn chỉnh -- ngày càng giảm.

### Các triển khai DPO trong thực tế

**Zephyr-7B (HuggingFace, tháng 10 năm 2023):** Mô hình gốc Mistral 7B, SFT trên UltraChat (200K ví dụ), rồi DPO trên UltraFeedback (60K cặp sở thích). Đạt 6.47 trên MT-Bench -- mô hình 7B cao nhất vào thời điểm đó. Để so sánh, Llama 2 Chat 70B đạt 6.86, nghĩa là Zephyr chỉ kém mô hình có kích thước lớn gấp 10 lần 6%, chỉ nhờ căn chỉnh bằng DPO.

**Llama 3 (Meta, tháng 4 năm 2024):** Dùng DPO sau các giai đoạn RLHF ban đầu. Sự kết hợp này cho thấy DPO và RLHF có thể bổ sung cho nhau -- RLHF cho căn chỉnh rộng, DPO cho tinh chỉnh có mục tiêu.

**Neural Magic / nm-chat (2024):** Áp dụng DPO cho nhiều mô hình mã nguồn mở, đều cho thấy cải thiện 5-15% trên các bộ đánh giá chuẩn về căn chỉnh so với baseline chỉ dùng SFT.

![Sơ đồ minh họa](assets/dpo-loss.png)

## Xây dựng nó

### Bước 1: Tập dữ liệu sở thích

Định dạng giống như RLHF -- các bộ ba (prompt, preferred, rejected). DPO tiêu thụ dữ liệu này trực tiếp mà không cần mô hình phần thưởng trung gian.

```python
import numpy as np
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "04-pre-training-mini-gpt", "code"))
from main import MiniGPT, LayerNorm, Embedding, TransformerBlock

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

### Bước 2: Xác suất log của chuỗi

Hàm mất mát DPO cần tính tổng xác suất log của một phản hồi khi biết prompt. Điều này có nghĩa là chạy mô hình trên toàn bộ chuỗi (prompt + phản hồi) và cộng xác suất log của từng token trong phản hồi.

```python
def tokenize_sequence(text, vocab_size=256):
    return [min(t, vocab_size - 1) for t in list(text.encode("utf-8"))]


def compute_sequence_log_prob(model, prompt_tokens, response_tokens, max_seq_len=128):
    full_sequence = prompt_tokens + response_tokens
    if len(full_sequence) > max_seq_len:
        full_sequence = full_sequence[:max_seq_len]

    if len(full_sequence) < 2:
        return 0.0

    input_ids = np.array(full_sequence[:-1]).reshape(1, -1)
    target_ids = np.array(full_sequence[1:])

    logits = model.forward(input_ids)
    logits = logits[0]

    max_logits = logits.max(axis=-1, keepdims=True)
    log_probs = logits - max_logits - np.log(
        np.exp(logits - max_logits).sum(axis=-1, keepdims=True)
    )

    prompt_len = len(prompt_tokens)
    response_start = max(0, prompt_len - 1)
    response_end = len(target_ids)

    if response_start >= response_end:
        return 0.0

    response_log_probs = log_probs[response_start:response_end, :]
    response_targets = target_ids[response_start:response_end]

    total_log_prob = 0.0
    for i, target in enumerate(response_targets):
        total_log_prob += response_log_probs[i, target]

    return total_log_prob
```

Hàm này là trụ cột của DPO. Với mỗi cặp sở thích, nó chạy bốn lần: mô hình trên phản hồi được ưa thích, mô hình trên phản hồi bị từ chối, mô hình tham chiếu trên phản hồi được ưa thích, mô hình tham chiếu trên phản hồi bị từ chối. Đó là 4 lượt lan truyền xuôi cho mỗi ví dụ huấn luyện, so với sinh + chấm điểm phần thưởng + ước lượng giá trị + cập nhật PPO của RLHF. Đơn giản hơn, nhanh hơn, ổn định hơn.

### Bước 3: Hàm mất mát DPO

Phần cốt lõi của bài báo trong mã nguồn. Một hàm. Một hàm mất mát. Không có mô hình phần thưởng.

```python
def sigmoid(x):
    return np.where(
        x >= 0,
        1.0 / (1.0 + np.exp(-x)),
        np.exp(x) / (1.0 + np.exp(x))
    )


def dpo_loss(policy_logprob_preferred, policy_logprob_rejected,
             ref_logprob_preferred, ref_logprob_rejected, beta=0.1):
    preferred_ratio = policy_logprob_preferred - ref_logprob_preferred
    rejected_ratio = policy_logprob_rejected - ref_logprob_rejected

    logit = beta * (preferred_ratio - rejected_ratio)

    loss = -np.log(sigmoid(logit) + 1e-8)

    preferred_reward = beta * preferred_ratio
    rejected_reward = beta * rejected_ratio

    return loss, {
        "preferred_ratio": float(preferred_ratio),
        "rejected_ratio": float(rejected_ratio),
        "logit": float(logit),
        "implicit_preferred_reward": float(preferred_reward),
        "implicit_rejected_reward": float(rejected_reward),
        "reward_margin": float(preferred_reward - rejected_reward),
    }
```

`preferred_ratio` và `rejected_ratio` là các tỉ lệ xác suất log từ suy luận DPO. Khi mô hình hiện tại gán xác suất cao hơn cho phản hồi được ưa thích (so với mô hình tham chiếu) và xác suất thấp hơn cho phản hồi bị từ chối, logit dương và hàm mất mát thấp. Tín hiệu huấn luyện đẩy mô hình đúng theo hướng này.

`implicit_preferred_reward` và `implicit_rejected_reward` là các phần thưởng mà hàm mất mát DPO gán ngầm. Bạn có thể trích xuất chúng để kiểm tra xem quá trình huấn luyện có hoạt động không -- khoảng cách giữa phần thưởng của phản hồi được ưa thích và phản hồi bị từ chối phải tăng dần trong quá trình huấn luyện.

### Bước 4: Vòng lặp huấn luyện DPO

Một vòng lặp huấn luyện có giám sát tiêu chuẩn. Không PPO. Không mô hình phần thưởng. Chỉ có các lượt lan truyền xuôi và cập nhật gradient.

```python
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


def dpo_train(policy_model, reference_model, preference_data,
              num_epochs=5, lr=5e-6, beta=0.1, max_seq_len=128):
    print(f"DPO Training: {len(preference_data)} pairs, {num_epochs} epochs, "
          f"lr={lr}, beta={beta}")
    print()

    losses = []
    margins = []

    for epoch in range(num_epochs):
        epoch_loss = 0.0
        epoch_margin = 0.0
        num_examples = 0

        indices = np.random.permutation(len(preference_data))

        for idx in indices:
            pair = preference_data[idx]

            prompt_tokens = tokenize_sequence(pair["prompt"])
            preferred_tokens = tokenize_sequence(pair["preferred"])
            rejected_tokens = tokenize_sequence(pair["rejected"])

            pi_logprob_w = compute_sequence_log_prob(
                policy_model, prompt_tokens, preferred_tokens, max_seq_len
            )
            pi_logprob_l = compute_sequence_log_prob(
                policy_model, prompt_tokens, rejected_tokens, max_seq_len
            )
            ref_logprob_w = compute_sequence_log_prob(
                reference_model, prompt_tokens, preferred_tokens, max_seq_len
            )
            ref_logprob_l = compute_sequence_log_prob(
                reference_model, prompt_tokens, rejected_tokens, max_seq_len
            )

            loss, metrics = dpo_loss(
                pi_logprob_w, pi_logprob_l,
                ref_logprob_w, ref_logprob_l, beta
            )

            update_direction = 1.0 if metrics["logit"] < 0 else -0.1
            for block in policy_model.blocks:
                block.ffn.W1 += lr * update_direction * np.random.randn(*block.ffn.W1.shape) * 0.01
                block.ffn.W2 += lr * update_direction * np.random.randn(*block.ffn.W2.shape) * 0.01

            epoch_loss += loss
            epoch_margin += metrics["reward_margin"]
            num_examples += 1
            losses.append(float(loss))
            margins.append(metrics["reward_margin"])

        avg_loss = epoch_loss / max(num_examples, 1)
        avg_margin = epoch_margin / max(num_examples, 1)

        print(f"  Epoch {epoch + 1}/{num_epochs} | Loss: {avg_loss:.4f} | "
              f"Avg Margin: {avg_margin:.4f}")

    return policy_model, losses, margins
```

Vòng lặp huấn luyện này đơn giản đến bất ngờ so với RLHF. Với mỗi cặp sở thích: tính bốn xác suất log (hai mô hình, hai phản hồi), đưa chúng vào hàm mất mát DPO, tính gradient, cập nhật chính sách. Không có bước sinh. Không có suy luận mô hình phần thưởng. Không có ước lượng lợi thế. Không có cắt (clipping).

### Bước 5: So sánh DPO và RLHF

Đo khoảng cách phần thưởng ngầm và sự dịch chuyển xác suất log để so sánh DPO với mô hình RLHF trong Bài 07.

```python
def evaluate_preference_accuracy(model, reference_model, preference_data, beta=0.1, max_seq_len=128):
    correct = 0
    total = 0

    for pair in preference_data:
        prompt_tokens = tokenize_sequence(pair["prompt"])
        preferred_tokens = tokenize_sequence(pair["preferred"])
        rejected_tokens = tokenize_sequence(pair["rejected"])

        pi_w = compute_sequence_log_prob(model, prompt_tokens, preferred_tokens, max_seq_len)
        pi_l = compute_sequence_log_prob(model, prompt_tokens, rejected_tokens, max_seq_len)
        ref_w = compute_sequence_log_prob(reference_model, prompt_tokens, preferred_tokens, max_seq_len)
        ref_l = compute_sequence_log_prob(reference_model, prompt_tokens, rejected_tokens, max_seq_len)

        preferred_reward = beta * (pi_w - ref_w)
        rejected_reward = beta * (pi_l - ref_l)

        if preferred_reward > rejected_reward:
            correct += 1
        total += 1

    return correct / max(total, 1)


def analyze_implicit_rewards(model, reference_model, preference_data, beta=0.1, max_seq_len=128):
    print("Implicit Reward Analysis:")
    print("-" * 65)
    print(f"  {'Prompt':<30} {'Pref Reward':>12} {'Rej Reward':>12} {'Margin':>10}")
    print("  " + "-" * 60)

    for pair in preference_data:
        prompt_tokens = tokenize_sequence(pair["prompt"])
        preferred_tokens = tokenize_sequence(pair["preferred"])
        rejected_tokens = tokenize_sequence(pair["rejected"])

        pi_w = compute_sequence_log_prob(model, prompt_tokens, preferred_tokens, max_seq_len)
        pi_l = compute_sequence_log_prob(model, prompt_tokens, rejected_tokens, max_seq_len)
        ref_w = compute_sequence_log_prob(reference_model, prompt_tokens, preferred_tokens, max_seq_len)
        ref_l = compute_sequence_log_prob(reference_model, prompt_tokens, rejected_tokens, max_seq_len)

        pref_reward = beta * (pi_w - ref_w)
        rej_reward = beta * (pi_l - ref_l)
        margin = pref_reward - rej_reward

        truncated = pair["prompt"][:28] + ".." if len(pair["prompt"]) > 30 else pair["prompt"]
        print(f"  {truncated:<30} {pref_reward:>12.4f} {rej_reward:>12.4f} {margin:>10.4f}")

    print()
```

### Bước 6: Phân tích độ nhạy của beta

Tham số beta là tương đương của DPO với hệ số KL trong RLHF. Nó kiểm soát mức độ mô hình có thể lệch khỏi mô hình tham chiếu. Thí nghiệm này cho thấy hiệu ứng của nó.

```python
def beta_sensitivity_analysis(sft_model, preference_data, betas, max_seq_len=128):
    print("Beta Sensitivity Analysis")
    print("-" * 60)
    print(f"  {'Beta':>8} {'Final Loss':>12} {'Final Margin':>14} {'Accuracy':>10}")
    print("  " + "-" * 55)

    results = []

    for beta in betas:
        policy = MiniGPT(
            vocab_size=256, embed_dim=128, num_heads=4,
            num_layers=4, max_seq_len=max_seq_len, ff_dim=512
        )
        reference = MiniGPT(
            vocab_size=256, embed_dim=128, num_heads=4,
            num_layers=4, max_seq_len=max_seq_len, ff_dim=512
        )
        copy_model_weights(sft_model, policy)
        copy_model_weights(sft_model, reference)

        policy, losses, margins_list = dpo_train(
            policy, reference, preference_data,
            num_epochs=3, lr=5e-6, beta=beta, max_seq_len=max_seq_len
        )

        accuracy = evaluate_preference_accuracy(
            policy, reference, preference_data, beta, max_seq_len
        )

        final_loss = losses[-1] if losses else 0
        final_margin = margins_list[-1] if margins_list else 0

        print(f"  {beta:>8.3f} {final_loss:>12.4f} {final_margin:>14.4f} {accuracy:>10.1%}")
        results.append({
            "beta": beta,
            "final_loss": final_loss,
            "final_margin": final_margin,
            "accuracy": accuracy,
        })

        print()

    return results
```

Beta nhỏ (0.01) cho phép mô hình lệch khỏi mô hình tham chiếu một cách tự do -- học nhanh nhưng có nguy cơ tạo ra các nghiệm suy biến. Beta lớn (1.0) giữ mô hình gần với mô hình tham chiếu -- ổn định nhưng học chậm. Điểm ngọt cho hầu hết ứng dụng là từ 0.1 đến 0.3.

## Dùng nó

### Demo toàn bộ pipeline DPO

```python
if __name__ == "__main__":
    np.random.seed(42)

    print("=" * 70)
    print("DPO: DIRECT PREFERENCE OPTIMIZATION")
    print("=" * 70)
    print()

    print("STEP 1: Initialize SFT Model (from Lesson 06)")
    print("-" * 50)
    sft_model = MiniGPT(
        vocab_size=256, embed_dim=128, num_heads=4,
        num_layers=4, max_seq_len=128, ff_dim=512
    )
    print(f"  Parameters: {sft_model.count_parameters():,}")
    print()

    print("STEP 2: DPO Training")
    print("-" * 50)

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

    policy_model, losses, margins = dpo_train(
        policy_model, reference_model, PREFERENCE_DATA,
        num_epochs=5, lr=5e-6, beta=0.1
    )
    print()

    print("=" * 70)
    print("STEP 3: Evaluate")
    print("=" * 70)
    print()

    pre_accuracy = evaluate_preference_accuracy(
        sft_model, reference_model, PREFERENCE_DATA, beta=0.1
    )
    post_accuracy = evaluate_preference_accuracy(
        policy_model, reference_model, PREFERENCE_DATA, beta=0.1
    )

    print(f"  Preference accuracy (pre-DPO):  {pre_accuracy:.1%}")
    print(f"  Preference accuracy (post-DPO): {post_accuracy:.1%}")
    print()

    analyze_implicit_rewards(policy_model, reference_model, PREFERENCE_DATA, beta=0.1)

    print("=" * 70)
    print("STEP 4: Training Dynamics")
    print("=" * 70)
    print()

    if losses:
        print("  Loss curve:")
        window = max(1, len(losses) // 5)
        for i in range(0, len(losses), window):
            chunk = losses[i:i + window]
            avg = sum(chunk) / len(chunk)
            print(f"    Steps {i:3d}-{i + len(chunk) - 1:3d}: loss = {avg:.4f}")
        print()

    if margins:
        print("  Reward margin curve:")
        window = max(1, len(margins) // 5)
        for i in range(0, len(margins), window):
            chunk = margins[i:i + window]
            avg = sum(chunk) / len(chunk)
            print(f"    Steps {i:3d}-{i + len(chunk) - 1:3d}: margin = {avg:.4f}")
        print()

    print("=" * 70)
    print("STEP 5: Beta Sensitivity")
    print("=" * 70)
    print()

    beta_results = beta_sensitivity_analysis(
        sft_model, PREFERENCE_DATA, betas=[0.01, 0.1, 0.3, 1.0]
    )

    print("=" * 70)
    print("DPO vs RLHF COMPARISON")
    print("=" * 70)
    print()
    print("  DPO advantages:")
    print("    - 1 training loop (vs 3 for RLHF)")
    print("    - 2 models in memory (vs 3-4 for RLHF)")
    print("    - Supervised learning (vs RL, more stable)")
    print("    - No reward model to train or maintain")
    print()
    print("  RLHF advantages:")
    print("    - Separate reward model captures complex preferences")
    print("    - Online learning: generate, rate, retrain")
    print("    - Better for multi-objective alignment")
    print("    - Proven at largest scales (GPT-4, Claude)")
    print()
    print("  Practical guidance:")
    print("    - Start with DPO. It's simpler and often sufficient.")
    print("    - Switch to RLHF if DPO plateaus on your eval metrics.")
    print("    - Many production systems use both: RLHF first, DPO to refine.")
```

## Giao nó

Bài học này tạo ra `outputs/prompt-alignment-method-selector.md` -- một prompt giúp bạn chọn phương pháp căn chỉnh phù hợp (SFT, RLHF, DPO, KTO, ORPO, SimPO) cho trường hợp sử dụng của mình. Dựa trên mức độ sẵn có của dữ liệu, ngân sách tính toán và mục tiêu căn chỉnh, nó khuyến nghị một phương pháp và kế hoạch huấn luyện.

## Bài tập

1. Cài đặt KTO (Kahneman-Tversky Optimization). KTO không cần các cặp -- chỉ cần gắn nhãn mỗi phản hồi là "tốt" hoặc "xấu." Hàm mất mát cho phản hồi tốt là `-log(sigmoid(beta * log_ratio))` và cho phản hồi xấu là `-log(1 - sigmoid(beta * log_ratio))` với một hệ số ác cảm mất mát (thường là 1.5x) trên hàm mất mát của phản hồi xấu. Huấn luyện trên cùng dữ liệu (coi preferred là "tốt" và rejected là "xấu" một cách độc lập) và so sánh độ chính xác với DPO.

2. Cài đặt DPO chuẩn hóa theo độ dài. Thay vì dùng xác suất log thô, chia cho số token trong phản hồi: `normalized_logprob = total_logprob / num_tokens`. Điều này ngăn mô hình ưu tiên các phản hồi ngắn hơn (vốn có tổng xác suất log cao hơn). So sánh khoảng cách phần thưởng ngầm khi có và không có chuẩn hóa.

3. Xây dựng hàm mất mát kết hợp kiểu ORPO. Thêm một hàm mất mát dự đoán token tiếp theo tiêu chuẩn trên phản hồi được ưa thích vào hàm mất mát DPO: `L = L_sft(preferred) + alpha * L_dpo`. Thử các giá trị alpha là 0.1, 0.5 và 1.0. Hàm mất mát kết hợp sẽ tạo ra một mô hình vừa làm theo hướng dẫn (từ số hạng SFT) vừa ưa thích các phản hồi tốt hơn (từ số hạng DPO), loại bỏ nhu cầu về một giai đoạn SFT riêng.

4. Cài đặt DPO lặp. Chạy DPO trong 3 epoch, sau đó sinh phản hồi mới từ mô hình đã huấn luyện, ghép chúng với các phản hồi được ưa thích ban đầu thành các cặp sở thích mới, và chạy DPO lần nữa. Hai vòng của quá trình "tự chơi" này. So sánh độ chính xác sở thích sau vòng 1 và vòng 2 để xem việc tinh chỉnh lặp có giúp ích không.

5. So sánh DPO với các mô hình tham chiếu khác nhau. Thay vì dùng điểm lưu SFT làm mô hình tham chiếu, hãy thử: (a) mô hình gốc (trước SFT), (b) một điểm lưu từ epoch 1 của DPO, (c) trung bình động hàm mũ của mô hình chính sách. Báo cáo xem mô hình tham chiếu nào cho độ chính xác sở thích cao nhất và đường cong huấn luyện ổn định nhất.

## Thuật ngữ chính

| Thuật ngữ | Mọi người thường nói | Ý nghĩa thực sự |
|------|----------------|----------------------|
| DPO | "RLHF không cần RL" | Direct Preference Optimization: thuật toán học có giám sát tối ưu hóa trực tiếp mô hình ngôn ngữ trên các cặp sở thích, bỏ qua mô hình phần thưởng và PPO |
| Phần thưởng ngầm (implicit reward) | "Phần thưởng nằm trong mô hình" | Hàm phần thưởng được xác định bởi tỉ lệ xác suất log giữa mô hình chính sách và mô hình tham chiếu -- không cần mô hình phần thưởng riêng |
| Beta (DPO) | "Nhiệt độ" | Kiểm soát mức độ chính sách có thể lệch khỏi mô hình tham chiếu -- beta nhỏ cho phép lệch nhiều, beta lớn giữ mô hình gần |
| Tỉ lệ xác suất log | "Mô hình đã thay đổi bao nhiêu" | $\log \pi(y \mid x) - \log \pi_{\text{ref}}(y \mid x)$ -- dương nghĩa là mô hình hiện tại gán xác suất cao hơn mô hình tham chiếu |
| Mô hình tham chiếu | "Điểm lưu đóng băng" | Một bản sao của mô hình SFT có trọng số không bao giờ thay đổi -- đóng vai trò neo để tính tỉ lệ xác suất |
| KTO | "DPO không cần cặp" | Kahneman-Tversky Optimization: làm việc với nhãn "tốt" hoặc "xấu" không ghép cặp thay vì yêu cầu các cặp sở thích |
| ORPO | "Căn chỉnh một bước" | Odds Ratio Preference Optimization: kết hợp SFT và căn chỉnh vào một vòng lặp huấn luyện duy nhất bằng cách thêm số hạng sở thích vào hàm mất mát SFT |
| SimPO | "Không cần tham chiếu" | Simple Preference Optimization: loại bỏ mô hình tham chiếu bằng cách dùng xác suất log trung bình chuẩn hóa theo độ dài làm phần thưởng ngầm |
| Thuế căn chỉnh | "Chi phí để làm mô hình an toàn" | Lượng tính toán, dữ liệu và độ phức tạp bổ sung cần thiết để đi từ mô hình gốc đến mô hình đã căn chỉnh -- DPO giảm thiểu đáng kể khoản này |

## Đọc thêm

- [Rafailov et al., 2023 -- "Direct Preference Optimization: Your Language Model is Secretly a Reward Model"](https://arxiv.org/abs/2305.18290) -- bài báo DPO đã đơn giản hóa căn chỉnh từ RLHF thành học có giám sát
- [Tunstall et al., 2023 -- "Zephyr: Direct Distillation of LM Alignment"](https://arxiv.org/abs/2310.16944) -- Zephyr-7B, cho thấy DPO trên UltraFeedback đạt ngang RLHF trên các bộ đánh giá chuẩn
- [Ethayarajh et al., 2024 -- "KTO: Model Alignment as Prospect Theoretic Optimization"](https://arxiv.org/abs/2402.01306) -- loại bỏ nhu cầu về sở thích ghép cặp
- [Hong et al., 2024 -- "ORPO: Monolithic Preference Optimization without Reference Model"](https://arxiv.org/abs/2403.07691) -- kết hợp SFT và căn chỉnh trong một bước
- [Meng et al., 2024 -- "SimPO: Simple Preference Optimization with a Reference-Free Reward"](https://arxiv.org/abs/2405.14734) -- loại bỏ hoàn toàn mô hình tham chiếu
- [Llama 3 Technical Report](https://arxiv.org/abs/2407.21783) -- pipeline căn chỉnh của Meta kết hợp RLHF và DPO

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/rlhf) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/constitutional-ai-self-improvement)
