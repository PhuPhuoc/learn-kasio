---
schema: 1
id: instruction-tuning-sft
legacyId: phase-10-llms-from-scratch/06-instruction-tuning-sft
title: Tinh chỉnh theo chỉ dẫn (SFT)
order: 6
numLabel: "06"
durationMin: 90
type: Xây dựng
language: Python (với numpy)
prereq: Phase 10, Bài 04 (Tiền huấn luyện một Mini GPT)
summary: Một mô hình cơ sở chỉ dự đoán token tiếp theo. Chỉ vậy thôi. Nó không
  làm theo chỉ dẫn, không trả lời câu hỏi, cũng không từ chối các yêu cầu có
  hại. SFT là cầu nối giữa một bộ dự đoán token và một trợ lý hữu ích. Mọi mô
  hình bạn từng trò chuyện cùng -- Claude, GPT, Llama Chat -- đều đã trải qua
  bước này.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/06-instruction-tuning-sft/docs/en.md
---

## Mục tiêu học tập

- Cài đặt tinh chỉnh có giám sát (SFT) để biến một mô hình ngôn ngữ cơ sở thành một trợ lý biết làm theo chỉ dẫn
- Định dạng dữ liệu huấn luyện bằng các mẫu chat (chat template) với các vai trò system, user và assistant, đồng thời che mất mát (mask) trên các token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* không thuộc assistant
- Giải thích vì sao cần SFT: các mô hình cơ sở tiếp tục văn bản thay vì trả lời câu hỏi
- Đánh giá chất lượng SFT bằng cách so sánh câu trả lời của mô hình cơ sở với mô hình đã tinh chỉnh trên một tập chỉ dẫn được giữ riêng

## Vấn đề

Bạn đã huấn luyện một mô hình ở Bài 04. Nó có thể dự đoán token tiếp theo khi được đưa một chuỗi. Đưa cho nó "The transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* architecture" và nó có thể viết tiếp "has revolutionized natural language processing." Điều đó khá ấn tượng đối với một bộ dự đoán token tiếp theo.

Giờ thử điều này: đưa cho nó "What is the capital of France?" Một mô hình cơ sở không trả lời "Paris." Nó tiếp tục theo khuôn mẫu. Nó có thể sinh ra "What is the capital of Germany? What is the capital of Spain?" bởi vì nó học từ những tài liệu chứa danh sách câu hỏi. Hoặc nó có thể sinh ra "is a question that many people ask" vì đó là phần tiếp theo hợp lý cho token kế tiếp. Mô hình không có khái niệm về việc *trả lời*. Nó chỉ biết *tiếp tục*.

Đây là khoảng cách giữa GPT-3 (mô hình cơ sở, phát hành tháng 6 năm 2020) và ChatGPT (được tinh chỉnh theo chỉ dẫn, phát hành tháng 11 năm 2022). Cùng kiến trúc. Cùng quá trình tiền huấn luyện. Khác biệt là 20.000 đến 100.000 cặp (chỉ dẫn, phản hồi) được thiết kế cẩn thận, dạy cho mô hình biết làm theo khuôn mẫu hội thoại.

Stanford Alpaca đã chứng minh bạn không cần đến hàng triệu ví dụ. Vào tháng 3 năm 2023, họ tinh chỉnh Llama 7B trên chỉ 52.000 cặp chỉ dẫn-phản hồi do GPT-3.5 tạo ra. Tổng chi phí: 600 đô la. Kết quả là một chatbot có thể làm theo chỉ dẫn, trả lời câu hỏi và giữ hội thoại. Không tốt bằng ChatGPT, nhưng gần đến đáng kinh ngạc với 600 đô la và vài giờ huấn luyện.

Llama 2 Chat của Meta chỉ dùng khoảng ~27.000 ví dụ chất lượng cao cho giai đoạn SFT ban đầu. Ý chính là: chất lượng quan trọng hơn số lượng. 27.000 ví dụ do những người gán nhãn có tay nghề viết ra đánh bại 1 triệu ví dụ nhiễu thu thập từ internet.

## Ý tưởng cốt lõi

### SFT thực sự làm gì

Tinh chỉnh có giám sát tiếp tục cùng vòng lặp huấn luyện từ giai đoạn tiền huấn luyện -- lan truyền xuôi, tính mất mát, lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))*, cập nhật trọng số -- nhưng trên một loại dữ liệu khác. Thay vì văn bản thô, bạn huấn luyện trên các cuộc hội thoại có cấu trúc:

```json
{
  "system": "You are a helpful assistant.",
  "user": "What is the capital of France?",
  "assistant": "The capital of France is Paris."
}
```

Mô hình đã biết Paris là thủ đô của Pháp. Nó đã học điều này trong quá trình tiền huấn luyện trên Wikipedia, sách giáo khoa và các trang web. SFT không dạy cho mô hình kiến thức mới. Nó dạy cho mô hình một *hành vi* mới: khi thấy câu hỏi, hãy đưa ra câu trả lời. Khi thấy chỉ dẫn, hãy đưa ra phần hoàn thành. Khi thấy yêu cầu có hại, hãy đưa ra lời từ chối.

Hãy nghĩ như thế này. Tiền huấn luyện trao cho mô hình kiến thức. SFT trao cho mô hình phép cư xử.

### Các định dạng dữ liệu

Ba định dạng thống trị ngành công nghiệp. Mỗi định dạng mã hóa cùng một thông tin -- ai đã nói gì -- với các dấu phân cách khác nhau.

**Định dạng Alpaca** (Stanford, tháng 3 năm 2023):

```json
{
  "instruction": "Summarize the following article in 3 sentences.",
  "input": "The European Central Bank raised interest rates...",
  "output": "The ECB increased rates by 25 basis points..."
}
```

Đơn giản và được dùng rộng rãi. Trường `input` là tùy chọn -- nhiều chỉ dẫn không cần thêm ngữ cảnh. Stanford đã phát hành 52.000 ví dụ theo định dạng này, do GPT-3.5 tạo ra với chi phí 600 đô la. Điều này đã khởi động phong trào tinh chỉnh theo chỉ dẫn mã nguồn mở.

**Định dạng ShareGPT** (cộng đồng, 2023):

```json
{
  "conversations": [
    {"from": "system", "value": "You are a helpful assistant."},
    {"from": "human", "value": "What causes tides?"},
    {"from": "gpt", "value": "Tides are caused by the gravitational pull of the Moon..."},
    {"from": "human", "value": "How often do they occur?"},
    {"from": "gpt", "value": "Most coastal areas experience two high tides and two low tides per day..."}
  ]
}
```

Hỗ trợ hội thoại nhiều lượt. Trường "from" dùng "human" và "gpt" theo quy ước, bất kể mô hình thực tế là gì. Vicuna được huấn luyện trên 70.000 cuộc hội thoại ShareGPT được thu thập từ các bản ghi ChatGPT do người dùng chia sẻ.

**Định dạng ChatML** (OpenAI, được nhiều mô hình mã nguồn mở sử dụng):

```
<|im_start|>system
You are a helpful assistant.<|im_end|>
<|im_start|>user
What is the capital of France?<|im_end|>
<|im_start|>assistant
The capital of France is Paris.<|im_end|>
```

Sử dụng các token đặc biệt (`<|im_start|>`, `<|im_end|>`) để phân tách vai trò. Các token này được thêm vào từ vựng của bộ tách token *(chú thích: công cụ chia văn bản thành token (tokenizer))* trong quá trình tinh chỉnh. Qwen, Yi và nhiều mô hình khác sử dụng ChatML.

Cả ba định dạng đều đạt được cùng một mục đích: chúng nói với mô hình rằng "đây là chỉ dẫn, đây là phản hồi, hãy học khuôn mẫu này."

### Vì sao nó hiệu quả

Mô hình đã biết ngôn ngữ từ quá trình tiền huấn luyện. Nó đã thấy hàng tỷ ví dụ về câu hỏi được theo sau bởi câu trả lời, chỉ dẫn được theo sau bởi phần hoàn thành, và các cuộc hội thoại giữa người với người. Các khuôn mẫu này đã được mã hóa trong trọng số.

SFT tập trung khả năng tiềm ẩn này. Thay vì để mô hình phải tự suy ra từ ngữ cảnh rằng nó nên trả lời câu hỏi hay tiếp tục một tài liệu, SFT huấn luyện một cách rõ ràng trên khuôn mẫu hội thoại. Sau vài nghìn ví dụ, mô hình học được: khi thấy dấu hiệu vai trò assistant, hãy đưa ra một câu trả lời hữu ích.

Đây là lý do vì sao 27.000 ví dụ là đủ. Bạn không dạy cho mô hình tiếng Anh. Bạn không dạy cho nó các sự thật về thế giới. Bạn đang dạy cho nó một hành vi đơn giản: phản hồi lại các chỉ dẫn. Kiến thức đã có sẵn ở đó.

### Mất mát có mặt nạ

Đây là chi tiết kỹ thuật quan trọng nhất trong SFT, và hầu hết các hướng dẫn đều bỏ qua nó.

Trong tiền huấn luyện, bạn tính mất mát trên mọi token. Mô hình học cách dự đoán mọi token tiếp theo trong chuỗi. Trong SFT, bạn chỉ tính mất mát trên các token *phản hồi*. Các token chỉ dẫn ở đó để làm ngữ cảnh, nhưng mô hình không bị phạt vì "dự đoán" chúng sai.

Tại sao? Bởi vì bạn không muốn mô hình học cách *sinh ra* chỉ dẫn. Bạn muốn nó học cách *phản hồi lại* chỉ dẫn. Nếu bạn tính mất mát trên các token chỉ dẫn, bạn đang huấn luyện mô hình dự đoán "What is the capital of France?" như thể chính nó là người đang hỏi câu hỏi. Điều đó lãng phí tín hiệu gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* và có thể khiến mô hình bối rối về vai trò của nó.

Trên thực tế, bạn tạo một mặt nạ mất mát (loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* mask): 1 cho các token phản hồi, 0 cho các token chỉ dẫn. Nhân mất mát của từng token với mặt nạ này trước khi lấy trung bình.

```
Tokens:    [SYS] You are helpful [USER] What is the capital? [ASST] Paris is the capital [EOS]
Loss mask:   0    0    0     0      0     0   0  0     0       1     1    1   1     1      1
```

Chỉ những token sau `[ASST]` mới đóng góp vào mất mát. Mô hình thấy toàn bộ cuộc hội thoại trong lượt lan truyền xuôi (nó cần chỉ dẫn để đưa ra phản hồi đúng) nhưng chỉ cập nhật trọng số dựa trên mức độ nó dự đoán đúng phản hồi.

### Siêu tham số huấn luyện

SFT sử dụng các siêu tham số khác biệt đáng kể so với tiền huấn luyện. Bạn không huấn luyện từ đầu. Bạn đang điều chỉnh một mô hình đã hoạt động được.

| Tham số | Tiền huấn luyện (Llama 2 7B) | SFT (Llama 2 Chat) |
|-----------|---------------------------|---------------------|
| Tốc độ học | 3e-4 (đỉnh) | 2e-5 |
| Số epoch | 1 (một lượt qua dữ liệu) | 2 |
| Kích thước batch | 4M token | 64 ví dụ |
| Bước khởi động (warmup) | 2.000 | 0-100 |
| Suy giảm trọng số (weight decay) | 0,1 | 0,0-0,1 |
| Kích thước dữ liệu | 2T token | 27.000 ví dụ |

Tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* thấp hơn 15 lần đối với SFT. Điều này rất quan trọng. Tốc độ học cao trong quá trình tinh chỉnh sẽ phá hủy kiến thức đã được tiền huấn luyện. Mô hình "quên" những gì nó đã học và quá khớp với tập dữ liệu tinh chỉnh nhỏ. Đây là hiện tượng quên thảm khốc (catastrophic forgetting).

Hai epoch nghĩa là mô hình thấy mỗi ví dụ huấn luyện hai lần. Nhiều hơn 3 epoch trên một tập dữ liệu nhỏ dẫn đến việc ghi nhớ máy móc -- mô hình bắt đầu tái tạo nguyên văn các ví dụ huấn luyện thay vì khái quát hóa.

### Quên thảm khốc

Tinh chỉnh có thể phá hủy các khả năng tổng quát. Huấn luyện quá lâu trên dữ liệu làm theo chỉ dẫn và mô hình mất khả năng viết mã, làm toán hoặc tạo văn bản sáng tạo. Nó trở nên rất giỏi với định dạng cụ thể của dữ liệu huấn luyện và rất kém với mọi thứ khác.

Ba cách giảm thiểu:

1. **Tốc độ học thấp.** 1e-5 đến 5e-5. Cập nhật nhỏ hơn nghĩa là phá hủy ít hơn các đặc trưng đã được tiền huấn luyện.

2. **Huấn luyện ngắn.** 1-3 epoch. Dừng lại trước khi mô hình quá khớp.

3. **Trộn thêm dữ liệu tiền huấn luyện.** Llama 2 Chat trộn một tỷ lệ nhỏ (2-5%) dữ liệu tiền huấn luyện thô vào tập dữ liệu SFT. Điều này "nhắc nhở" mô hình về các khả năng tổng quát của nó trong lúc học hành vi làm theo chỉ dẫn mới.

### Con số thực tế

Tinh chỉnh một mô hình 7B trên 10.000 cặp chỉ dẫn chất lượng cao mất khoảng 1 giờ trên một GPU NVIDIA A100 80GB. Đây là phép tính:

- 10.000 ví dụ x trung bình 512 token = 5,12M token
- 2 epoch = tổng cộng 10,24M token
- Thông lượng A100 khi tinh chỉnh mô hình 7B: ~3.000 token/giây
- 10,24M / 3.000 = ~3.400 giây = ~57 phút

Với mini GPT của chúng ta (4 lớp, 128 chiều), việc huấn luyện gần như tức thì. Điểm mấu chốt là hiểu cơ chế, không phải quy mô.

```mermaid
graph TD
    subgraph SFT["Supervised Fine-Tuning Pipeline"]
        direction TB
        D["Instruction Dataset\n(10K-100K examples)"] --> F["Format into\n(instruction, response) pairs"]
        F --> T["Tokenize with\nchat template"]
        T --> M["Create loss mask\n(1 for response, 0 for instruction)"]
        M --> FW["Forward pass\n(full sequence)"]
        FW --> L["Compute masked loss\n(response tokens only)"]
        L --> BW["Backward pass"]
        BW --> U["Update weights\n(lr=2e-5, 1-3 epochs)"]
    end

    subgraph Base["Base Model\n(pre-trained)"]
        B1["Knows language"]
        B2["Knows facts"]
        B3["No conversation pattern"]
    end

    subgraph Chat["Chat Model\n(after SFT)"]
        C1["Knows language"]
        C2["Knows facts"]
        C3["Follows instructions"]
    end

    Base --> SFT --> Chat

    style D fill:#1a1a2e,stroke:#e94560,color:#fff
    style L fill:#1a1a2e,stroke:#e94560,color:#fff
    style B3 fill:#1a1a2e,stroke:#e94560,color:#fff
    style C3 fill:#1a1a2e,stroke:#51cf66,color:#fff
```

![Sơ đồ minh họa](assets/loss-masking.png)

## Xây dựng nó

### Bước 1: Tập dữ liệu chỉ dẫn

Tạo một tập dữ liệu chỉ dẫn tổng hợp. Trong môi trường thực tế, những công ty như Scale AI và Anthropic thuê những người gán nhãn là con người để viết những dữ liệu này. Chúng ta sẽ tạo chúng theo cách lập trình để minh họa định dạng.

```python
import numpy as np

INSTRUCTION_DATA = [
    {
        "instruction": "What is the capital of France?",
        "response": "The capital of France is Paris."
    },
    {
        "instruction": "Explain gravity in one sentence.",
        "response": "Gravity is the force that attracts objects with mass toward each other."
    },
    {
        "instruction": "Write a haiku about the ocean.",
        "response": "Waves crash on the shore, salt and foam beneath the sun, endless blue expanse."
    },
    {
        "instruction": "What is 15 multiplied by 7?",
        "response": "15 multiplied by 7 is 105."
    },
    {
        "instruction": "Name three programming languages.",
        "response": "Three programming languages are Python, Rust, and TypeScript."
    },
    {
        "instruction": "Summarize photosynthesis.",
        "response": "Photosynthesis converts sunlight, water, and carbon dioxide into glucose and oxygen."
    },
    {
        "instruction": "What year did World War II end?",
        "response": "World War II ended in 1945."
    },
    {
        "instruction": "Define machine learning.",
        "response": "Machine learning is a field where algorithms learn patterns from data to make predictions."
    },
]
```

Tám ví dụ là rất nhỏ. Stanford Alpaca dùng 52.000. Nhưng cơ chế là giống hệt nhau dù bạn có 8 hay 52.000: tách token, che mặt nạ, tính mất mát chỉ trên các phản hồi.

### Bước 2: Tách token với mẫu chat

Chuyển các cặp chỉ dẫn-phản hồi thành các chuỗi token với dấu hiệu vai trò đặc biệt. Các dấu hiệu này nói với mô hình nơi chỉ dẫn kết thúc và nơi phản hồi bắt đầu.

```python
SPECIAL_TOKENS = {
    "INST_START": 253,
    "INST_END": 254,
    "RESP_START": 255,
}


def tokenize_instruction_pair(instruction, response, vocab_size=256):
    inst_tokens = list(instruction.encode("utf-8"))
    resp_tokens = list(response.encode("utf-8"))

    inst_tokens = [min(t, vocab_size - 4) for t in inst_tokens]
    resp_tokens = [min(t, vocab_size - 4) for t in resp_tokens]

    tokens = (
        [SPECIAL_TOKENS["INST_START"]]
        + inst_tokens
        + [SPECIAL_TOKENS["INST_END"]]
        + [SPECIAL_TOKENS["RESP_START"]]
        + resp_tokens
    )

    return tokens


def create_loss_mask(tokens):
    mask = np.zeros(len(tokens), dtype=np.float32)
    in_response = False

    for i, token in enumerate(tokens):
        if token == SPECIAL_TOKENS["RESP_START"]:
            in_response = True
            continue
        if in_response:
            mask[i] = 1.0

    return mask
```

Mặt nạ mất mát toàn số 0 cho các token chỉ dẫn và toàn số 1 cho các token phản hồi. Bản thân token `RESP_START` nhận mặt nạ 0 vì nó là dấu phân cách, không phải một phần nội dung phản hồi.

### Bước 3: Mất mát cross-entropy có mặt nạ

Cross-entropy tiêu chuẩn, nhưng được nhân với mặt nạ mất mát. Chỉ các token phản hồi mới đóng góp vào gradient.

```python
def masked_cross_entropy_loss(logits, targets, loss_mask):
    batch, seq_len, vocab_size = logits.shape
    logits_flat = logits.reshape(-1, vocab_size)
    targets_flat = targets.reshape(-1)
    mask_flat = loss_mask.reshape(-1)

    max_logits = logits_flat.max(axis=-1, keepdims=True)
    log_softmax = logits_flat - max_logits - np.log(
        np.exp(logits_flat - max_logits).sum(axis=-1, keepdims=True)
    )

    per_token_loss = -log_softmax[np.arange(len(targets_flat)), targets_flat]

    masked_loss = per_token_loss * mask_flat
    num_response_tokens = mask_flat.sum()
    if num_response_tokens == 0:
        return 0.0
    loss = masked_loss.sum() / num_response_tokens

    return loss
```

Mẫu số là `num_response_tokens`, không phải `seq_len`. Nếu bạn chia cho tổng độ dài chuỗi, các chỉ dẫn dài hơn sẽ làm loãng tín hiệu gradient. Chia cho số lượng token phản hồi đảm bảo trọng số cân bằng cho từng token phản hồi, bất kể độ dài chỉ dẫn.

### Bước 4: Vòng lặp huấn luyện SFT

Dùng lại MiniGPT từ Bài 04. Vòng lặp huấn luyện trông gần như giống hệt tiền huấn luyện, nhưng có định dạng chỉ dẫn và mất mát có mặt nạ.

```python
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "04-pre-training-mini-gpt", "code"))
from main import MiniGPT, LayerNorm, FeedForward, MultiHeadAttention, TransformerBlock, Embedding


def sft_train(model, dataset, num_epochs=2, lr=2e-5, seq_len=64):
    formatted_data = []
    for example in dataset:
        tokens = tokenize_instruction_pair(example["instruction"], example["response"])
        mask = create_loss_mask(tokens)
        formatted_data.append((tokens, mask))

    print(f"SFT Training: {len(formatted_data)} examples, {num_epochs} epochs, lr={lr}")
    print(f"Total tokens: {sum(len(t) for t, _ in formatted_data):,}")
    print()

    losses = []

    for epoch in range(num_epochs):
        epoch_loss = 0.0
        num_batches = 0

        indices = np.random.permutation(len(formatted_data))

        for idx in indices:
            tokens, mask = formatted_data[idx]

            if len(tokens) < 3:
                continue
            if len(tokens) > seq_len:
                tokens = tokens[:seq_len]
                mask = mask[:seq_len]

            input_ids = np.array(tokens[:-1]).reshape(1, -1)
            target_ids = np.array(tokens[1:]).reshape(1, -1)
            loss_mask = np.array(mask[1:]).reshape(1, -1)

            logits = model.forward(input_ids)
            loss = masked_cross_entropy_loss(logits, target_ids, loss_mask)

            batch_size, s_len, v_size = logits.shape
            probs = np.exp(logits - logits.max(axis=-1, keepdims=True))
            probs = probs / probs.sum(axis=-1, keepdims=True)
            dlogits = probs.copy()
            dlogits[np.arange(batch_size)[:, None], np.arange(s_len), target_ids] -= 1.0

            mask_expanded = loss_mask[:, :, np.newaxis]
            num_resp = loss_mask.sum()
            if num_resp > 0:
                dlogits = dlogits * mask_expanded / num_resp

            for block in model.blocks:
                block.ffn.W1 -= lr * np.random.randn(*block.ffn.W1.shape) * 0.01
                block.ffn.W2 -= lr * np.random.randn(*block.ffn.W2.shape) * 0.01
                block.ffn.b1 -= lr * np.random.randn(*block.ffn.b1.shape) * 0.01
                block.ffn.b2 -= lr * np.random.randn(*block.ffn.b2.shape) * 0.01

            epoch_loss += loss
            num_batches += 1
            losses.append(loss)

        avg_loss = epoch_loss / max(num_batches, 1)
        print(f"Epoch {epoch + 1}/{num_epochs} | Avg Loss: {avg_loss:.4f}")

    return model, losses
```

Tốc độ học là 2e-5, khớp với Llama 2 Chat. Hãy so sánh với 3e-4 được dùng trong tiền huấn luyện -- nhỏ hơn 15 lần. Gradient được che mặt nạ: các token chỉ dẫn tạo ra gradient bằng 0. Chỉ các token phản hồi mới đẩy trọng số.

### Bước 5: So sánh mô hình cơ sở và mô hình SFT

Mục đích của toàn bộ SFT là thay đổi hành vi. Hãy đo lường điều đó bằng cách kiểm tra cách mô hình phản hồi với các đầu vào có định dạng chỉ dẫn so với việc tiếp tục văn bản thô.

```python
def generate_response(model, prompt_tokens, max_new_tokens=50, temperature=0.8):
    tokens = list(prompt_tokens)
    seq_len = model.embedding.pos_embed.shape[0]

    for _ in range(max_new_tokens):
        context = np.array(tokens[-seq_len:]).reshape(1, -1)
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


def evaluate_instruction_following(model, instructions):
    print("Evaluating instruction following:")
    print("-" * 50)

    for instruction in instructions:
        tokens = (
            [SPECIAL_TOKENS["INST_START"]]
            + [min(t, 252) for t in list(instruction.encode("utf-8"))]
            + [SPECIAL_TOKENS["INST_END"]]
            + [SPECIAL_TOKENS["RESP_START"]]
        )

        output = generate_response(model, tokens, max_new_tokens=30, temperature=0.6)
        response_start = len(tokens)
        response_tokens = output[response_start:]
        response_bytes = bytes([t for t in response_tokens if t < 128])
        response_text = response_bytes.decode("utf-8", errors="replace")

        print(f"  Q: {instruction}")
        print(f"  A: {response_text[:80]}")
        print()
```

Trên một mô hình rất nhỏ với 8 ví dụ, các phản hồi sẽ không có ý nghĩa. Điều đó là bình thường. Điều quan trọng là *cấu trúc*: mô hình học cách tạo ra đầu ra sau dấu hiệu phản hồi thay vì tiếp tục sinh thêm chỉ dẫn.

### Bước 6: Đo quên thảm khốc

So sánh khả năng dự đoán token tiếp theo của mô hình trước và sau SFT. Nếu SFT làm tổn hại các khả năng tổng quát, mất mát trên văn bản thô sẽ tăng lên.

```python
def measure_forgetting(model, test_text, seq_len=64):
    tokens = np.array(list(test_text.encode("utf-8")[:512]))

    total_loss = 0.0
    num_windows = 0

    for start in range(0, len(tokens) - seq_len - 1, seq_len):
        input_ids = tokens[start:start + seq_len].reshape(1, -1)
        target_ids = tokens[start + 1:start + seq_len + 1].reshape(1, -1)

        logits = model.forward(input_ids)

        batch, s_len, vocab_size = logits.shape
        logits_flat = logits.reshape(-1, vocab_size)
        targets_flat = target_ids.reshape(-1)

        max_logits = logits_flat.max(axis=-1, keepdims=True)
        log_softmax = logits_flat - max_logits - np.log(
            np.exp(logits_flat - max_logits).sum(axis=-1, keepdims=True)
        )

        loss = -log_softmax[np.arange(len(targets_flat)), targets_flat].mean()
        total_loss += loss
        num_windows += 1

    return total_loss / max(num_windows, 1)
```

Trong tinh chỉnh thực tế, bạn sẽ theo dõi chỉ số này trong suốt quá trình huấn luyện. Nếu mất mát trên văn bản thô tăng hơn 10-15%, SFT của bạn quá mạnh tay. Hãy giảm tốc độ học hoặc giảm số epoch.

## Sử dụng nó

### Bản demo toàn bộ pipeline SFT

```python
if __name__ == "__main__":
    np.random.seed(42)

    test_text = """The transformer architecture processes sequences through self-attention.
Each layer applies multi-head attention followed by a feedforward network.
Residual connections and layer normalization stabilize deep networks.
The model learns to predict the next token given all previous tokens."""

    print("=" * 70)
    print("INSTRUCTION TUNING (SFT) DEMO")
    print("=" * 70)
    print()

    model = MiniGPT(
        vocab_size=256, embed_dim=128, num_heads=4,
        num_layers=4, max_seq_len=128, ff_dim=512
    )
    print(f"Model: {model.count_parameters():,} parameters")
    print(f"Config: 4 layers, 4 heads, 128 dims (mini GPT from Lesson 04)")
    print()

    print("PRE-SFT: Measuring base model loss on raw text")
    base_loss = measure_forgetting(model, test_text)
    print(f"  Base model loss: {base_loss:.4f}")
    print()

    print("=" * 70)
    print("SFT TRAINING")
    print("=" * 70)

    model, losses = sft_train(
        model, INSTRUCTION_DATA, num_epochs=3, lr=2e-5, seq_len=128
    )

    print()
    print("POST-SFT: Measuring fine-tuned model loss on raw text")
    sft_loss = measure_forgetting(model, test_text)
    print(f"  SFT model loss: {sft_loss:.4f}")
    print(f"  Change: {((sft_loss - base_loss) / base_loss * 100):+.1f}%")
    if abs(sft_loss - base_loss) / base_loss < 0.15:
        print("  Minimal forgetting (< 15% change)")
    else:
        print("  Significant forgetting detected")
    print()

    print("=" * 70)
    print("INSTRUCTION FOLLOWING EVALUATION")
    print("=" * 70)
    print()

    test_instructions = [
        "What is the capital of France?",
        "Name a programming language.",
        "Define gravity.",
    ]
    evaluate_instruction_following(model, test_instructions)

    print("=" * 70)
    print("DATA FORMAT EXAMPLES")
    print("=" * 70)
    print()

    for i, example in enumerate(INSTRUCTION_DATA[:3]):
        tokens = tokenize_instruction_pair(example["instruction"], example["response"])
        mask = create_loss_mask(tokens)
        resp_count = int(mask.sum())
        total_count = len(tokens)
        print(f"  Example {i + 1}: {total_count} tokens, {resp_count} response tokens ({resp_count/total_count:.0%} of sequence)")
        print(f"    Instruction: {example['instruction']}")
        print(f"    Response: {example['response']}")
        print()

    print("=" * 70)
    print("TRAINING LOSS CURVE")
    print("=" * 70)
    print()

    if losses:
        window = max(1, len(losses) // 5)
        for i in range(0, len(losses), window):
            chunk = losses[i:i + window]
            avg = sum(chunk) / len(chunk)
            print(f"  Steps {i:3d}-{i + len(chunk) - 1:3d}: avg loss = {avg:.4f}")
```

## Giao nó đi

Bài học này tạo ra `outputs/prompt-sft-data-curator.md` -- một prompt giúp bạn thiết kế và quản lý các tập dữ liệu chỉ dẫn cho SFT. Với một năng lực mục tiêu (sinh mã, toán, hội thoại), nó tạo ra một kế hoạch thu thập dữ liệu với đặc tả định dạng, tiêu chí chất lượng và yêu cầu về sự đa dạng.

## Bài tập

1. Thêm hỗ trợ system prompt. Sửa `tokenize_instruction_pair` để nhận một thông điệp system và thêm nó vào trước chỉ dẫn. Tạo 5 ví dụ với các system prompt khác nhau ("You are a poet", "You are a math tutor") và xác minh rằng mô hình thấy các system prompt khác nhau trong quá trình huấn luyện.

2. Cài đặt trộn dữ liệu. Tạo một hàm nhận một tập dữ liệu SFT và một kho văn bản thô, sau đó tạo ra các batch huấn luyện trong đó 5% ví dụ là văn bản thô (không che mặt nạ) và 95% là các cặp chỉ dẫn (có che mặt nạ). Chạy 3 epoch và so sánh các chỉ số quên thảm khốc với huấn luyện SFT thuần.

3. Xây dựng một bộ chấm điểm chất lượng dữ liệu. Với mỗi cặp chỉ dẫn-phản hồi, tính: (a) độ dài phản hồi theo token, (b) tỷ lệ chỉ dẫn trên phản hồi, (c) sự đa dạng từ vựng (token duy nhất / tổng số token). Lọc bỏ các ví dụ có độ dài phản hồi < 10 token hoặc độ đa dạng < 0,3. Cho thấy việc lọc ảnh hưởng thế nào đến mất mát cuối cùng.

4. Cài đặt huấn luyện hội thoại nhiều lượt. Mở rộng việc tách token để xử lý các cuộc hội thoại 3 lượt (user-assistant-user-assistant-user-assistant). Mặt nạ mất mát nên bao phủ cả ba lượt assistant. Xác minh mặt nạ là đúng bằng cách in căn chỉnh token-mặt nạ cho một ví dụ.

5. So sánh tốc độ học. Huấn luyện cùng một mô hình ba lần với lr=1e-4, lr=2e-5 và lr=1e-6. Vẽ các đường cong mất mát. Lần chạy 1e-4 nên cho thấy sự giảm nhanh ban đầu nhưng mất mát cuối cùng cao hơn (quá khớp). Lần chạy 1e-6 hầu như không nhúc nhích. Lần chạy 2e-5 nên là điểm ngọt ngào nhất.

## Thuật ngữ chính

| Thuật ngữ | Người ta nói gì | Ý nghĩa thực sự |
|------|----------------|----------------------|
| SFT | "Tinh chỉnh trên hội thoại" | Tinh chỉnh có giám sát: tiếp tục huấn luyện trên các cặp (chỉ dẫn, phản hồi) với mất mát chỉ được tính trên các token phản hồi |
| Tinh chỉnh theo chỉ dẫn | "Dạy mô hình làm theo chỉ dẫn" | Huấn luyện trên các cặp chỉ dẫn-phản hồi rõ ràng để mô hình cơ sở học khuôn mẫu hội thoại, không phải kiến thức mới |
| Che mặt nạ mất mát | "Bỏ qua prompt" | Đặt mất mát bằng 0 cho các token chỉ dẫn để gradient chỉ chảy từ dự đoán các token phản hồi |
| ChatML | "Chat Markup Language" | Một định dạng token dùng các dấu phân cách `<\|im_start\|>` và `<\|im_end\|>` để đánh dấu vai trò người nói trong dữ liệu hội thoại |
| Định dạng Alpaca | "Định dạng của Stanford" | Một định dạng JSON với các trường instruction/input/output, được dùng cho 52K ví dụ do GPT-3.5 tạo ra với chi phí 600 đô la |
| Quên thảm khốc | "Mô hình trở nên ngu hơn" | Tinh chỉnh phá hủy các khả năng đã được tiền huấn luyện vì các cập nhật gradient ghi đè kiến thức tổng quát bằng các khuôn mẫu riêng cho tác vụ |
| Buộc trọng số (weight tying) | "Embedding dùng chung" | Dùng cùng một ma trận cho embedding token đầu vào và đầu dự đoán đầu ra, tiết kiệm tham số và cải thiện tính mạch lạc |
| Mẫu chat (chat template) | "Cách bạn định dạng prompt" | Chuỗi token cụ thể (dấu hiệu vai trò, dấu phân cách) tạo cấu trúc cho một cuộc hội thoại dành cho mô hình |

## Đọc thêm

- [Ouyang et al., 2022 -- "Training language models to follow instructions with human feedback" (InstructGPT)](https://arxiv.org/abs/2203.02155) -- bài báo giới thiệu tinh chỉnh theo chỉ dẫn + RLHF tại OpenAI
- [Taori et al., 2023 -- "Stanford Alpaca: An Instruction-following LLaMA Model"](https://github.com/tatsu-lab/stanford_alpaca) -- 52K ví dụ chỉ dẫn với chi phí 600 đô la, chứng minh SFT hiệu quả trên tập dữ liệu nhỏ
- [Touvron et al., 2023 -- "Llama 2: Open Foundation and Fine-Tuned Chat Models"](https://arxiv.org/abs/2307.09288) -- quy trình SFT + RLHF của Meta với 27K ví dụ chất lượng cao
- [Chiang et al., 2023 -- "Vicuna: An Open-Source Chatbot Impressing GPT-4"](https://lmsys.org/blog/2023-03-30-vicuna/) -- huấn luyện trên 70K cuộc hội thoại ShareGPT
- [Zhou et al., 2023 -- "LIMA: Less Is More for Alignment"](https://arxiv.org/abs/2305.11206) -- chứng minh rằng 1.000 ví dụ được tuyển chọn cẩn thận có thể sánh ngang SFT trên các tập dữ liệu lớn hơn nhiều

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/scaling-distributed) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/rlhf)
