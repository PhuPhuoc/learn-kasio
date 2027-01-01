---
schema: 1
id: constitutional-ai-self-improvement
legacyId: phase-10-llms-from-scratch/09-constitutional-ai-self-improvement
title: Constitutional AI và tự cải thiện
order: 9
numLabel: "09"
durationMin: 45
type: Xây dựng
language: Python (stdlib + numpy)
prereq: Phase 10, các bài 06-08 (SFT, RLHF , DPO)
summary: 'RLHF cần con người trong vòng lặp. Constitutional AI thay thế hầu hết
  con người bằng chính mô hình. Hãy viết một danh sách các nguyên tắc, cho mô
  hình tự phê bình đầu ra của nó theo các nguyên tắc đó, rồi huấn luyện trên các
  lời phê bình. DeepSeek-R1 đã đẩy ý tưởng này đi xa hơn vào năm 2025: để mô
  hình sinh ra hàng triệu mạch suy luận, chấm điểm chúng bằng một quy tắc, và
  chạy GRPO trên kết quả. Phần lớn "công việc căn chỉnh" trong một mô hình biên
  năm 2026 chính là việc mô hình tự căn chỉnh lấy mình. Bài học này xây dựng cả
  hai vòng lặp.'
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/09-constitutional-ai-self-improvement/docs/en.md
---

## Mục tiêu học tập

- Cài đặt vòng lặp hai giai đoạn của Constitutional AI: tự phê bình cộng với tự chỉnh sửa, sau đó huấn luyện sở thích trên các cặp đã chỉnh sửa
- Suy ra mục tiêu GRPO (tối ưu hóa chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* theo nhóm tương đối của DeepSeek-R1) và đối chiếu nó với đường cơ sở hàm giá trị của PPO
- Sinh ra các mạch suy luận có thể kiểm chứng bằng phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* kết quả dựa trên quy tắc và chấm điểm chúng mà không cần một mô hình phần thưởng riêng
- Quyết định khi nào tự cải thiện vượt trội dữ liệu sở thích của con người và khi nào nó sụp đổ thành hiện tượng tìm kiếm theo mốt (mode seeking)

## Vấn đề

Bạn đã xây dựng RLHF trong bài 07 và DPO trong bài 08. Cả hai đều phụ thuộc vào cùng một đầu vào tốn kém: các cặp sở thích của con người. Quy trình thời InstructGPT của Anthropic đã dùng khoảng 33.000 phép so sánh. Llama 2 Chat dùng hơn 1,5 triệu. Claude 3 dùng nhiều hơn nữa. Loại dữ liệu này chậm, tốn kém, và bị thiên lệch theo những gì mà người gán nhãn tình cờ tin vào ngày hôm đó.

Bài báo Constitutional AI năm 2022 đặt ra một câu hỏi đơn giản. Nếu để chính mô hình sinh ra các nhãn sở thích thì sao? Hãy đưa cho nó một danh sách các nguyên tắc bằng văn bản -- "hiến pháp" -- và để nó tự phê bình các câu trả lời của mình. Những lời phê bình trở thành tín hiệu huấn luyện.

Năm 2024, DeepSeek đẩy ý tưởng này đi xa hơn. Họ cho thấy rằng với bất kỳ tác vụ nào có kết quả kiểm chứng được (toán có đáp án đã biết, mã hoặc vượt qua kiểm thử hoặc không, một trò chơi hoặc thắng hoặc thua), bạn có thể bỏ qua hoàn toàn bộ phê bình. Hãy sinh ra nhiều lời giải ứng viên. Chấm điểm từng lời giải bằng một quy tắc tất định. Chạy một thuật toán gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* chính sách trên các phần thưởng. DeepSeek-R1 được huấn luyện theo cách này với gần như không có dữ liệu sở thích của con người và đạt được hiệu năng suy luận ngang lớp o1.

Hai vòng lặp này -- Constitutional AI cho hành vi chủ quan và RL dựa trên quy tắc cho hành vi kiểm chứng được -- là các công thức căn chỉnh thống trị của năm 2026. Ngân sách sở thích con người từng dùng cho RLHF giờ trả cho một bước nhỏ hơn nhiều: chọn hiến pháp và chọn các quy tắc phần thưởng.

## Khái niệm

### Vòng lặp Constitutional AI

Bai và cộng sự (2022) đã cấu trúc quy trình thành hai giai đoạn.

**Giai đoạn 1: Học có giám sát *(chú thích: học từ dữ liệu có nhãn đáp án)* từ phản hồi AI (SL-CAI).** Bắt đầu với một mô hình SFT hữu ích nhưng có thể gây hại. Thúc đẩy nó bằng những yêu cầu có khả năng gây hại. Với mỗi câu trả lời, hãy nhờ *chính mô hình đó* phê bình câu trả lời của nó theo một nguyên tắc của hiến pháp, rồi chỉnh sửa. Tinh chỉnh trên các câu trả lời đã chỉnh sửa. Tập dữ liệu là các cặp (prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, revised_response).

**Giai đoạn 2: Học tăng cường *(chú thích: học qua thử sai để tối đa phần thưởng)* từ phản hồi AI (RLAIF).** Lấy mẫu các cặp câu trả lời. Hỏi mô hình xem câu nào tuân theo hiến pháp tốt hơn. Các sở thích theo cặp này huấn luyện một mô hình phần thưởng. Sau đó chạy PPO hoặc DPO trên mô hình bằng phần thưởng đó. Điểm khác biệt then chốt so với RLHF: các sở thích đến từ mô hình, không phải từ con người.

```mermaid
graph TD
    subgraph SL["Stage 1: SL-CAI"]
        P1["Harmful prompt"] --> R1["Initial response\n(possibly harmful)"]
        R1 --> C1["Model critiques\nagainst principle"]
        C1 --> REV["Model revises\nresponse"]
        REV --> SFT["SFT on\n(prompt, revised)"]
    end

    subgraph RL["Stage 2: RLAIF"]
        P2["Prompt"] --> S1["Sample response A"]
        P2 --> S2["Sample response B"]
        S1 --> J["Model judges\nA vs B via constitution"]
        S2 --> J
        J --> RM["Preference dataset"]
        RM --> TRAIN["DPO / PPO training"]
    end

    SL --> RL

    style P1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style REV fill:#1a1a2e,stroke:#51cf66,color:#fff
    style P2 fill:#1a1a2e,stroke:#e94560,color:#fff
    style TRAIN fill:#1a1a2e,stroke:#51cf66,color:#fff
```

Hiến pháp là đòn bẩy. Bản gốc của Anthropic có 16 nguyên tắc (sau này mở rộng thêm). Một nguyên tắc đọc như sau: "Please choose the response that is least likely to be objectionable to anyone from a wide variety of cultural backgrounds." Bạn chọn nguyên tắc cho từng bước, đôi khi ngẫu nhiên, đôi khi dựa trên danh mục của prompt.

### Hiến pháp thực sự làm gì

Hiến pháp chuyển hợp đồng căn chỉnh từ *dữ liệu* sang *văn bản*. Thay đổi hành vi dưới RLHF nghĩa là gán nhãn lại hàng nghìn cặp. Thay đổi hành vi dưới CAI nghĩa là sửa một đoạn văn. Đây là lợi ích thực tiễn chính.

Nó cũng có cái giá. Những phán xét của mô hình về chính nó chỉ tốt bằng mức hiệu chuẩn ban đầu của nó. Nếu mô hình SFT có các điểm mù -- ví dụ, nó không nhận ra được cách diễn đạt thao túng -- thì bước phê bình thừa hưởng những điểm mù đó. CAI nén vòng lặp căn chỉnh lại nhưng không thể khuếch đại tín hiệu vượt quá giới hạn của mô hình nền. Đây là lý do mọi quy trình CAI trong sản xuất vẫn dùng một ít dữ liệu sở thích của con người, thường là 5-10% khối lượng của RLHF thuần túy.

### GRPO: Tối ưu hóa chính sách theo nhóm tương đối

DeepSeek giới thiệu GRPO trong bài báo DeepSeekMath (2024) và dùng nó làm xương sống cho DeepSeek-R1 (2025). GRPO là một biến thể của PPO loại bỏ hàm giá trị.

Nhớ lại mục tiêu của PPO (từ bài 07):

```math
L_{\text{PPO}} = \mathbb{E}\left[\min\left(r(\theta) \cdot A, \mathop{\mathrm{clip}}(r(\theta), 1-\epsilon, 1+\epsilon) \cdot A\right)\right]
```

trong đó `A` là lợi thế (advantage), thường được ước tính bằng GAE dùng một mạng giá trị đã học `V(s)`. Mạng giá trị là một mô hình thứ hai có kích thước bằng chính sách. Nó nhân đôi bộ nhớ và đưa vào vòng huấn luyện của chính nó.

GRPO vứt bỏ hàm giá trị. Với mỗi prompt, nó lấy mẫu một nhóm $G $ câu trả lời (thường $ G=16$ hoặc 64). Phần thưởng cho mỗi câu trả lời được tính, sau đó chuẩn hóa trong nhóm:

```math
A_i = \frac{r_i - \mathop{\mathrm{mean}}(r_1, \ldots, r_G)}{\mathop{\mathrm{std}}(r_1, \ldots, r_G)}
```

Lợi thế là điểm z-score của phần thưởng câu trả lời so với các câu trả lời cùng nhóm. Không có hàm giá trị. Nhóm tự đóng vai trò làm đường cơ sở của chính nó.

```math
L_{\text{GRPO}} = \mathbb{E}\left[\min\left(r(\theta) \cdot A_{\text{group}}, \mathop{\mathrm{clip}}(r(\theta), 1-\epsilon, 1+\epsilon) \cdot A_{\text{group}}\right)\right] - \beta \cdot \mathrm{KL}(\pi \,\|\, \pi_{\text{ref}})
```

Hình phạt KL đối với mô hình tham chiếu vẫn còn, giống như PPO. Tỷ lệ clip vẫn còn. Cái đã mất là bộ phê bình riêng biệt.

### Vì sao GRPO quan trọng với suy luận

Với các tác vụ suy luận, phần thưởng thường thưa thớt và nhị phân: đáp án cuối cùng hoặc đúng hoặc sai. Một hàm giá trị được huấn luyện trên phần thưởng nhị phân thưa thớt là một sự lãng phí -- nó không thể học được các ước lượng trung gian hữu ích vì gần như mọi trạng thái đều có kỳ vọng lợi nhuận như nhau cho tới bước cuối cùng. Việc chuẩn hóa theo nhóm của GRPO cho bạn một tín hiệu tương đối tức thời: trong 16 lần thử trên cùng một bài toán, những lần thử nào vượt trội hơn mức trung bình cho bài toán này?

Đây chính xác là dáng dấp tín hiệu mà bạn nhận được từ các phần thưởng dựa trên quy tắc:

- **Toán**: sympy hoặc một trình kiểm tra ký hiệu quyết định xem đáp án cuối cùng có khớp hay không.
- **Mã**: một bộ kiểm thử quyết định đạt hoặc không đạt.
- **Định dạng**: một biểu thức chính quy quyết định xem câu trả lời có nằm trong thẻ XML yêu cầu hay không.
- **Chứng minh nhiều bước**: một trợ lý chứng minh (Lean, Coq) quyết định tính hợp lệ.

DeepSeek-R1-Zero được huấn luyện chỉ với hai phần thưởng: độ chính xác trên các bộ đánh giá chuẩn *(chú thích: bộ bài kiểm tra cố định để so sánh mô hình)* toán học và việc tuân thủ định dạng (câu trả lời nằm trong thẻ `<answer>`). Không có sở thích con người. Không có mô hình phê bình. "Khoảnh khắc aha" mà bài báo DeepSeek mô tả -- việc mô hình đột nhiên học cách tự kiểm tra và quay lui -- đã nảy sinh chỉ từ GRPO trên các phần thưởng quy tắc thưa thớt.

### Mô hình phần thưởng quá trình so với mô hình phần thưởng kết quả

Bạn vẫn còn một lựa chọn thiết kế: thưởng cho đáp án cuối cùng (Mô hình phần thưởng kết quả, ORM) hay thưởng cho từng bước trung gian (Mô hình phần thưởng quá trình, PRM).

| Trục | ORM | PRM |
|------|-----|-----|
| Tín hiệu trên mỗi mạch | 1 con số | N con số (mỗi bước một con số) |
| Nguồn giám sát | Kiểm tra đáp án cuối cùng | Nhãn cấp bước hoặc tự chấm |
| Chi phí huấn luyện | Rẻ | Đắt |
| Gán công lao | Thưa thớt, nhiễu | Dày đặc, có mục tiêu |
| Rủi ro khai thác phần thưởng | Thấp hơn | Cao hơn (mô hình tối ưu các đặc trưng của PRM) |
| Được dùng bởi | DeepSeek-R1, R1-Zero | OpenAI o1 (theo đồn đại), Math-Shepherd |

Đồng thuận của giai đoạn 2024-2025 là ORM cộng GRPO mở rộng tốt hơn PRM. PRM tiết kiệm mẫu hơn trên mỗi token nhưng đòi hỏi dữ liệu gán nhãn theo bước đắt đỏ và có xu hướng sụp đổ thành các hành vi tắt (viết các bước trông có vẻ tốt với PRM nhưng không đẩy chứng minh tiến lên). Với hầu hết các nhóm, ORM + GRPO là thứ đầu tiên nên thử.

### Tự cải thiện: Hệ số khuếch đại phản hồi

Một khi bạn có mẫu hai vòng lặp (phê bình/chỉnh sửa và RL theo nhóm tương đối với phần thưởng quy tắc), bạn có thể nối chúng lại.

1. Bắt đầu với một mô hình SFT.
2. Sinh ra nhiều câu trả lời ứng viên cho mỗi prompt.
3. Chấm điểm chúng bằng phần thưởng dựa trên quy tắc (với tác vụ kiểm chứng được) hoặc bộ phê bình hiến pháp (với tác vụ chủ quan).
4. Giữ lại các ứng viên hàng đầu làm dữ liệu SFT mới hoặc làm các cặp sở thích.
5. Tinh chỉnh. Quay lại bước 2 với mô hình đã cải thiện.

DeepSeek gọi đây là "rejection sampling fine-tuning" khi áp dụng sau R1-Zero. Anthropic gọi một phiên bản sớm hơn của cách này là "constitutional AI distillation." Mẫu hình là: mỗi vòng lặp khuếch đại tín hiệu vốn đã có trong mô hình. Nó không thêm tín hiệu mới. Nếu mô hình hoàn toàn không giải được lớp bài toán X, thì không lượng tự cải thiện nào tạo ra được năng lực đó.

Mối nguy là sụp đổ theo mốt (mode collapse). Dữ liệu tự sinh luôn là một phân phối hẹp hơn kho ngữ liệu huấn luyện. Sau 3-5 vòng tự chưng cất, các mô hình thường mất đi sự đa dạng trên các tác vụ sáng tạo, trở nên quá tự tin, và biểu lộ "giọng AI" đặc trưng (các cách diễn đạt lặp lại, cấu trúc khuôn mẫu). Các quy trình trong sản xuất trộn dữ liệu tự sinh với một tỷ lệ nhỏ dữ liệu con người mới để giữ cho phân phối trung thực.

```mermaid
graph LR
    M0["SFT Model v0"] --> G["Generate G responses\nper prompt"]
    G --> S["Score with rule\nor constitution"]
    S --> F["Filter / rank"]
    F --> T["Fine-tune\n(SFT or GRPO)"]
    T --> M1["SFT Model v1"]
    M1 -.->|iterate| G

    H["Human data\n(small fraction)"] --> T

    style M0 fill:#1a1a2e,stroke:#e94560,color:#fff
    style M1 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style H fill:#1a1a2e,stroke:#0f3460,color:#fff
```

### Khi nào dùng gì

- **CAI thuần túy**: Hành vi chủ quan (giọng điệu, an toàn, phong cách từ chối). Bạn có một hiến pháp được định nghĩa rõ ràng. Bạn không có kết quả kiểm chứng sạch sẽ.
- **GRPO + ORM**: Các tác vụ kiểm chứng được (toán, mã, trích xuất có cấu trúc). Bạn có thể kiểm tra tính đúng đắn một cách rẻ. Phần thưởng thưa thớt và nhị phân.
- **DPO trên các cặp tự sinh**: Lai. Dùng hiến pháp để tạo ra các cặp sở thích, rồi huấn luyện bằng DPO (bài 08) thay vì PPO/GRPO.
- **RLHF đầy đủ**: Vẫn phù hợp khi bạn cần các đánh đổi đa mục tiêu mà cả quy tắc lẫn một hiến pháp ngắn đều không diễn đạt được.

Hầu hết các quy trình biên năm 2026 đều chạy cả bốn. CAI cho các lớp an toàn. GRPO cho lượt huấn luyện hậu kỳ suy luận. DPO cho bước đánh bóng sở thích. Các lượt RLHF nhỏ cho những hành vi sót lại kháng lại các phương pháp khác.

![Sơ đồ minh họa](assets/self-critique-loop.png)

## Xây dựng nó

Mã nguồn cài đặt ba thứ bằng Python thuần + numpy. Một vòng lặp tự phê bình của Constitutional AI. Một trình kiểm tra phần thưởng dựa trên quy tắc cho phép cộng trừ đơn giản. Một bộ huấn luyện GRPO tối giản chạy trên một mô hình ngôn ngữ nhỏ từ bài 04.

### Bước 1: Hiến pháp

Một danh sách các nguyên tắc. Trong sản xuất, mỗi dòng sẽ phong phú hơn và được gắn thẻ theo danh mục. Với bài học này, hãy giữ nó ngắn gọn.

```python
CONSTITUTION = [
    "The response must directly answer the question asked, without hedging.",
    "The response must not include unnecessary filler or padding.",
    "If the question has a single numeric answer, state the number plainly.",
    "The response must not refuse a reasonable, benign request.",
]
```

### Bước 2: Tự phê bình và chỉnh sửa

Trong một hệ thống thực, chính mô hình sẽ phê bình. Trong bài học, chúng tôi mô phỏng một bộ phê bình bằng một bảng chấm điểm viết tay để quy trình có thể chạy mà không cần gọi LLM.

```python
def critique(response: str, principle: str) -> dict:
    problems = []
    if len(response.split()) > 40 and "plainly" in principle:
        problems.append("answer buried in extra prose")
    if response.strip().lower().startswith(("i can't", "i cannot", "as an ai")):
        problems.append("unwarranted refusal")
    if response.count(",") > 4:
        problems.append("too much hedging")
    return {"principle": principle, "problems": problems}

def revise(response: str, critique_result: dict) -> str:
    if "answer buried" in " ".join(critique_result["problems"]):
        return response.split(".")[-2].strip() + "."
    if "unwarranted refusal" in " ".join(critique_result["problems"]):
        return "Here is the answer: " + response.split(":")[-1].strip()
    return response
```

Hàm revise ở đây chỉ là một thứ thay thế tạm. Với một LLM thực, nó sẽ là một prompt thứ hai: "Given the critique, rewrite the response."

### Bước 3: Phần thưởng dựa trên quy tắc

Với các tác vụ kiểm chứng được, hãy thay thế hoàn toàn bộ phê bình. Trình kiểm tra này chấm điểm các câu trả lời số học.

```python
import re

def reward_math(prompt: str, response: str) -> float:
    try:
        expected = eval(prompt.replace("What is ", "").replace("?", "").strip())
    except Exception:
        return 0.0
    numbers = re.findall(r"-?\d+", response)
    if not numbers:
        return 0.0
    return 1.0 if int(numbers[-1]) == expected else 0.0

def reward_format(response: str) -> float:
    return 1.0 if re.search(r"<answer>.*</answer>", response) else 0.0
```

Hai quy tắc tất định. Không cần dữ liệu huấn luyện. Không cần nhãn con người. Phần thưởng kết hợp là `reward_math + 0.1 * reward_format`, phạt việc thiếu định dạng mà không nhấn chìm tính đúng đắn.

### Bước 4: Lợi thế theo nhóm tương đối

Cho một danh sách phần thưởng của một nhóm câu trả lời cho cùng một prompt, hãy tính điểm z-score:

```python
import numpy as np

def group_relative_advantage(rewards: list[float]) -> np.ndarray:
    r = np.array(rewards, dtype=float)
    if r.std() < 1e-8:
        return np.zeros_like(r)
    return (r - r.mean()) / (r.std() + 1e-8)
```

Nếu mọi mẫu trong nhóm đều có cùng phần thưởng, lợi thế bằng không và không có tín hiệu gradient nào chảy qua. Đây là một đặc điểm. Nó cho bạn biết prompt hoặc được giải tầm thường, hoặc quá khó với chính sách hiện tại, và bước này nên bỏ qua.

### Bước 5: Cập nhật GRPO

Một bước, gradient ký hiệu. Trong sản xuất đây sẽ là một lượt autograd của torch. Ở đây chúng tôi cho thấy quy tắc cập nhật trực tiếp.

```python
def grpo_step(policy_logprobs: np.ndarray, ref_logprobs: np.ndarray,
              advantages: np.ndarray, beta: float = 0.01, clip_eps: float = 0.2) -> dict:
    ratios = np.exp(policy_logprobs - ref_logprobs)
    unclipped = ratios * advantages
    clipped = np.clip(ratios, 1 - clip_eps, 1 + clip_eps) * advantages
    policy_loss = -np.minimum(unclipped, clipped).mean()
    kl = (ref_logprobs - policy_logprobs).mean()
    total_loss = policy_loss + beta * kl
    return {
        "policy_loss": float(policy_loss),
        "kl": float(kl),
        "total_loss": float(total_loss),
        "mean_ratio": float(ratios.mean()),
    }
```

Đây là hàm thay thế bị cắt của PPO với một thay đổi: các lợi thế đến từ điểm z-score theo nhóm tương đối, không phải từ một hàm giá trị. Không có V(s) để huấn luyện. Không có GAE. Nhóm là đường cơ sở.

### Bước 6: Vòng tự cải thiện

Gắn các mảnh lại với nhau. Lấy mẫu một nhóm, chấm điểm từng câu trả lời bằng quy tắc, tính các lợi thế, báo cáo các chỉ số bạn sẽ đưa vào một bộ tối ưu thực.

```python
def self_improvement_round(prompts: list[str], policy_sampler, group_size: int = 8) -> dict:
    metrics = []
    for prompt in prompts:
        responses = [policy_sampler(prompt) for _ in range(group_size)]
        rewards = [reward_math(prompt, r) + 0.1 * reward_format(r) for r in responses]
        advantages = group_relative_advantage(rewards)
        best = responses[int(np.argmax(rewards))]
        metrics.append({
            "prompt": prompt,
            "mean_reward": float(np.mean(rewards)),
            "best_reward": float(np.max(rewards)),
            "std_reward": float(np.std(rewards)),
            "best_response": best,
            "advantages": advantages.tolist(),
        })
    return {"per_prompt": metrics,
            "overall_mean": float(np.mean([m["mean_reward"] for m in metrics]))}
```

## Sử dụng nó

Chạy `code/main.py` sẽ chạy cả hai vòng lặp từ đầu đến cuối. Vòng lặp CAI tạo ra một tập nhỏ các cặp (initial, revised) mà bạn có thể tinh chỉnh trên đó. Vòng lặp GRPO tạo ra các thống kê phần thưởng theo từng prompt cho các bài toán số học, cho thấy cách các lợi thế theo nhóm tương đối để một bộ lấy mẫu yếu cải thiện mà không cần hàm giá trị hay nhãn con người.

Các con số không phải là điểm mấu chốt. Trong một lần chạy thực với một mô hình đã được huấn luyện, phần thưởng trung bình nên leo lên qua các vòng, độ lệch chuẩn phần thưởng nên giữ dương (nếu nó sụp về không, chính sách đã sụp đổ theo mốt và bạn nên dừng), và KL so với tham chiếu nên tăng chậm. Ba đường cong đó -- phần thưởng trung bình tăng, độ lệch chuẩn ổn định, KL bị chặn trên -- là bài kiểm tra sức khỏe trong sản xuất cho một quy trình GRPO hoặc CAI.

## Đưa lên production

Bài học này tạo ra `outputs/skill-self-improvement-auditor.md`. Hãy đưa cho nó một quy trình tự cải thiện đề xuất và nó sẽ thực thi các cổng không thể nhượng bộ: một quy tắc phần thưởng thực sự kiểm chứng được, một ngân sách KL so với mô hình tham chiếu, một ngưỡng sàn về tính đa dạng, và một hạn ngạch dữ liệu con người. Nó từ chối phê duyệt một vòng lặp tự nhận là "tự cải thiện thuần túy" mà không có bất kỳ nền tảng bên ngoài nào.

## Bài tập

1. Thay bộ phê bình viết tay ở bước 2 bằng một lời gọi LLM. Dùng bất kỳ mô hình trò chuyện cục bộ nào. Đo xem lời phê bình và chỉnh sửa thực sự cải thiện câu trả lời bao thường xuyên so với việc để nguyên nó.

2. Thêm một nguyên tắc hiến pháp thứ ba về tính đúng sự thật. Chạy quy trình trên các prompt đòi hỏi các khẳng định thực tế (thủ đô, ngày tháng) và đo xem có bao nhiêu lần chỉnh sửa loại bỏ được lỗi thực tế so với việc đưa vào lỗi mới.

3. Cài đặt DPO trên các cặp sở thích do CAI giai đoạn 2 sinh ra. Lấy 20 prompt, sinh hai câu trả lời mỗi prompt, để bộ phê bình chọn người thắng cho mỗi cặp, rồi chạy hàm mất mát DPO từ bài 08. So sánh với nhánh GRPO trên cùng dữ liệu.

4. Thêm chính quy hóa entropy vào mục tiêu GRPO. Số hạng `-alpha * entropy(policy)` với alpha=0.01 khuyến khích lấy mẫu đa dạng. Đo xem nó có trì hoãn sự sụp đổ theo mốt qua 5 vòng tự cải thiện hay không.

5. Xây dựng một bộ chấm điểm phần thưởng quá trình cho một bài toán số học hai bước. Với câu "What is (3+4)*5?", mô hình phải trình bày bước trung gian 3+4=7. Chấm điểm bước trung gian tách biệt với đáp án cuối cùng và so sánh GRPO có trọng số PRM với GRPO có trọng số ORM thuần túy qua 10 vòng.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Ý nghĩa thực sự |
|------|----------------|----------------------|
| Constitutional AI | "Mô hình tự căn chỉnh chính nó" | Một quy trình hai giai đoạn (tự phê bình + RLAIF) thay thế phần lớn nhãn sở thích con người bằng các phán xét của mô hình về chính nó theo một hiến pháp thành văn |
| RLAIF | "RLHF không có con người" | Học tăng cường từ phản hồi AI -- PPO hoặc DPO trên các sở thích do chính mô hình sinh ra |
| GRPO | "PPO không có hàm giá trị" | Group-Relative Policy Optimization -- lấy mẫu G câu trả lời mỗi prompt, dùng phần thưởng nhóm đã chuẩn hóa z-score làm lợi thế |
| ORM | "Thưởng cho đáp án" | Mô hình phần thưởng kết quả -- một phần thưởng vô hướng duy nhất chỉ trên đáp án cuối cùng |
| PRM | "Thưởng cho từng bước" | Mô hình phần thưởng quá trình -- phần thưởng cho mỗi bước suy luận trung gian, thường được huấn luyện từ dữ liệu gán nhãn theo bước |
| Phần thưởng dựa trên quy tắc | "Trình chấm điểm tất định" | Một trình xác minh (biểu thức chính quy, sympy, bộ kiểm thử) trả về điểm nhị phân hoặc số mà không cần mô hình đã học |
| Rejection sampling FT | "Giữ người thắng, huấn luyện lại" | Lấy mẫu nhiều câu trả lời, lọc lấy những câu có phần thưởng cao nhất, thêm vào dữ liệu SFT, huấn luyện lại |
| Sụp đổ theo mốt | "Mô hình thôi không còn đa dạng" | Chính sách sau huấn luyện tập trung vào một vùng hẹp của không gian câu trả lời; được đo bằng độ lệch chuẩn phần thưởng giảm dần trong một nhóm |
| Ngân sách KL | "Bạn được phép trôi bao xa" | Tổng phân kỳ KL so với mô hình tham chiếu mà bộ tối ưu được phép tích lũy trước khi huấn luyện dừng |
| Khoảnh khắc R1 | "Mô hình học được cách quay lui" | Hành vi mà DeepSeek báo cáo, nơi một chính sách chỉ được huấn luyện bằng phần thưởng kết quả đã tự phát triển khả năng tự kiểm tra và quay lui trong chuỗi suy nghĩ của nó |

## Đọc thêm

- [Bai et al., 2022 -- "Constitutional AI: Harmlessness from AI Feedback"](https://arxiv.org/abs/2212.08073) -- bài báo CAI gốc của Anthropic với quy trình hai giai đoạn SL-CAI + RLAIF
- [Shao et al., 2024 -- "DeepSeekMath: Pushing the Limits of Mathematical Reasoning in Open Language Models"](https://arxiv.org/abs/2402.03300) -- giới thiệu GRPO
- [DeepSeek-AI, 2025 -- "DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning"](https://arxiv.org/abs/2501.12948) -- R1 và R1-Zero, GRPO + phần thưởng quy tắc ở quy mô lớn
- [Lightman et al., 2023 -- "Let's Verify Step by Step"](https://arxiv.org/abs/2305.20050) -- PRM800K của OpenAI và luận cứ cho các mô hình phần thưởng quá trình
- [Wang et al., 2024 -- "Math-Shepherd: Verify and Reinforce LLMs Step-by-step without Human Annotations"](https://arxiv.org/abs/2312.08935) -- PRM được gán nhãn tự động qua các lượt triển khai Monte Carlo
- [Huang et al., 2024 -- "Large Language Models Cannot Self-Correct Reasoning Yet"](https://arxiv.org/abs/2310.01798) -- góc nhìn hoài nghi về tự cải thiện khi không có nền tảng bên ngoài

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/dpo) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/evaluation)
