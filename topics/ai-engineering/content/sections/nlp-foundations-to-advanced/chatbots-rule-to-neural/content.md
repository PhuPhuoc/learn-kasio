---
schema: 1
id: chatbots-rule-to-neural
legacyId: phase-05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural
title: Chatbot — Từ luật đến mô hình thần kinh và tác tử LLM
order: 17
numLabel: "17"
durationMin: 75
type: Lý thuyết
language: Python
prereq: Phase 05, bài 13–14
summary: ELIZA ghép mẫu, Dialogflow định tuyến ý định, mô hình sinh trả lời từ
  tham số, còn tác tử có công cụ và kiểm tra kết quả.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/17-chatbots-rule-to-neural/docs/en.md
---

## Vấn đề

Khi khách muốn đổi chuyến bay rồi chuyển sang hỏi hủy, hệ thống phải nhận ra ý định mới, biết thông tin còn thiếu, bảo toàn trạng thái liên quan và chỉ thực hiện hành động được yêu cầu. Hội thoại vừa mở về đầu vào vừa đòi hỏi nhất quán qua nhiều lượt. Hành động như đặt chỗ hay thanh toán phải kiểm soát và xác minh được. Bài đi qua bốn họ kiến trúc đang được kết hợp trong hệ thực tế.

Hệ thống phải xác định yêu cầu chính, hỏi thông tin còn thiếu và giữ trạng thái khi khách chuyển từ đổi chuyến sang cân nhắc hủy. Đầu vào hội thoại mở, đầu ra phải nhất quán qua nhiều lượt và việc đổi chuyến hoặc tính tiền có thể tạo tác động bên ngoài. Bài đi theo bốn họ kiến trúc và xem vì sao hệ thống thực tế có thể kết hợp nhiều họ.

## Khái niệm

```mermaid
flowchart TD
    R["Mẫu và trạng thái viết tay"] --> F["Truy hồi câu trả lời"]
    F --> N["Mạng sinh hội thoại"]
    N --> A["Tác tử lập kế hoạch, gọi công cụ, xác minh"]
```

### Giai đoạn kịch bản, 1950–2001

Suốt nửa thế kỷ, lõi của hệ kịch bản vẫn là khớp đầu vào, phát phản hồi soạn trước và trong một số hệ cập nhật ít trạng thái. Tiến trình sau cho thấy vì sao tăng số luật nâng độ phủ nhưng chưa giải quyết được hội thoại tổng quát.

- **1950:** Turing đề xuất đánh giá qua cuộc hỏi đáp bằng chữ để thay câu hỏi triết học máy có suy nghĩ hay không.
- **1956:** Hội thảo Dartmouth đặt tên trí tuệ nhân tạo. Đề xuất xem các khả năng trí tuệ như thứ có thể mô tả đủ chính xác để mô phỏng và kỳ vọng tiến bộ trong mùa hè.
- **1966:** ELIZA tách phần nhập theo mẫu rồi lắp vào câu hỏi. Khoảng 200 mẫu và không có trạng thái lâu dài vẫn khiến người dùng tâm sự, điều khiến Weizenbaum quan ngại.
- **1972:** PARRY ở Stanford dùng biến sợ hãi, giận dữ và nghi ngờ để điều khiển đáp lời. Cùng đầu vào có thể cho câu khác do trạng thái đổi. Một đánh giá mù trên transcript khó phân biệt hệ với bệnh nhân. Điều này có thể xem như một hình thức điều kiện hóa nhân vật bằng ba biến số. Cùng năm, hai bot đối thoại qua ARPANET, với ELIZA trong vai một kịch bản trị liệu và PARRY trong vai hệ mô phỏng trạng thái hoang tưởng.
- **1995:** ALICE mở rộng mẫu–đáp bằng XML AIML, khoảng 40.000 luật biên soạn tay và ba lần đoạt Loebner Prize. Độ phủ tăng đi kèm công bảo trì.
- **2001:** SmarterChild đưa bot tới khoảng 30 triệu người dùng nhắn tin và tra thời tiết, cổ phiếu, lịch phim rồi chèn kết quả vào mẫu. Cách làm đã có các bước nhận mục đích, gọi dịch vụ và trả lời.

Số lượng quy tắc cần bảo trì tăng theo phạm vi nghiệp vụ, trong khi người dùng có thể đề cập bất kỳ chủ đề nào. Giới hạn đó tạo động lực cho truy hồi câu trả lời, mô hình sinh và vòng lặp tác tử.

![Dòng thời gian nối các ví dụ khớp mẫu, truy hồi kho phản hồi, seq2seq và chatbot dựa trên LLM.](assets/chatbot-lineage.png)

*Dòng thời gian nối các ví dụ khớp mẫu, truy hồi kho phản hồi, seq2seq và chatbot dựa trên LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*.*

**Dựa trên luật (ELIZA, AIML, Dialogflow).** Mẫu viết tay khớp đầu vào rồi đưa ra phản hồi. Bộ nhận biết ý định đưa người dùng vào luồng định trước. State machine điền slot để lấy dữ liệu còn thiếu. Phù hợp với việc có phạm vi hẹp và cần phản hồi nhất quán như xác thực hoặc đặt chỗ.

**Dựa trên truy hồi.** Mã hóa các cặp lời hỏi–đáp. Khi chạy thật, mã hóa lời người dùng và chọn câu đã lưu gần nhất, chẳng hạn mục bài viết tương tự của một hệ hỗ trợ. Truy hồi ngữ nghĩa chịu được nhiều cách diễn đạt và giữ nguyên nội dung đã duyệt, nhưng vẫn có thể lấy nhầm mục.

**Mạng sinh seq2seq.** Encoder–decoder học từ nhật ký hội thoại và sinh câu mới. Phản hồi có thể trôi chảy nhưng dễ quay về câu chung chung như “I don't know” hoặc lạc khỏi dữ kiện, như bài ghi nhận ở các hệ giai đoạn 2016–2019.

**Tác tử LLM.** Mô hình chạy trong vòng lặp lập kế hoạch, gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, đọc kết quả và quyết định bước sau. Truy hồi tài liệu giúp bám dữ kiện, công cụ thực thi được một tác vụ. Có thể điều phối luật cho xác thực, truy hồi cho FAQ, sinh cho cách diễn đạt và tác tử cho tình huống mở trong cùng một hệ thống.

## Thực hành

### Bước 1. Ghép mẫu

```python
import re


class RulePattern:
    def __init__(self, pattern, response_template):
        self.regex = re.compile(pattern, re.IGNORECASE)
        self.template = response_template


PATTERNS = [
    RulePattern(r"my name is (\w+)", "Nice to meet you, {0}."),
    RulePattern(r"i (need|want) (.+)", "Why do you {0} {1}?"),
    RulePattern(r"i feel (.+)", "Why do you feel {0}?"),
    RulePattern(r"(.*)", "Tell me more about that."),
]


def rule_based_respond(user_input):
    for pattern in PATTERNS:
        m = pattern.regex.match(user_input.strip())
        if m:
            return pattern.template.format(*m.groups())
    return "I don't understand."
```

Mẫu phản chiếu của ELIZA đổi `I feel sad` thành câu hỏi về cảm giác của người dùng.

### Bước 2. Truy hồi FAQ

```python
from sentence_transformers import SentenceTransformer
import numpy as np


FAQ = [
    ("how do i reset my password", "Go to Settings > Security > Reset Password."),
    ("how do i cancel my order", "Go to Orders, find the order, click Cancel."),
    ("what is your return policy", "30-day returns on unused items, original packaging."),
]


encoder = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")
faq_questions = [q for q, _ in FAQ]
faq_embeddings = encoder.encode(faq_questions, normalize_embeddings=True)


def faq_respond(user_input, threshold=0.5):
    q_emb = encoder.encode([user_input], normalize_embeddings=True)[0]
    sims = faq_embeddings @ q_emb
    best = int(np.argmax(sims))
    if sims[best] < threshold:
        return None
    return FAQ[best][1]
```

Đoạn minh họa cần sentence-transformers và PyTorch. Script `code/main.py` dùng Jaccard thư viện chuẩn để chạy độc lập. Nếu điểm cao nhất dưới ngưỡng, trả `None` và chuyển luồng.

### Bước 3. Baseline sinh thần kinh

```python
from transformers import pipeline

chatbot = pipeline("text2text-generation", model="google/flan-t5-small")

response = chatbot("Respond politely to: Hi there!", max_new_tokens=40)
print(response[0]["generated_text"])
```

FLAN-T5 cho ví dụ text-to-text. Mô hình như DialoGPT cần dấu phân tách lượt và EOS. Hệ lai có thể dùng sinh câu tự nhiên quanh dữ kiện đã xác nhận.

### Bước 4. Vòng lặp tác tử

```python
def agent_loop(user_message, tools, llm, max_steps=5):
    history = [{"role": "user", "content": user_message}]
    for _ in range(max_steps):
        response = llm(history, tools=tools)
        tool_call = response.get("tool_call")
        if tool_call:
            tool_name = tool_call.get("name")
            args = tool_call.get("arguments")
            if not isinstance(tool_name, str) or tool_name not in tools:
                history.append({"role": "assistant", "tool_call": tool_call})
                history.append({"role": "tool", "name": str(tool_name), "content": f"error: unknown tool {tool_name!r}"})
                continue
            if not isinstance(args, dict):
                history.append({"role": "assistant", "tool_call": tool_call})
                history.append({"role": "tool", "name": tool_name, "content": f"error: arguments must be a dict, got {type(args).__name__}"})
                continue
            fn = tools[tool_name]
            result = fn(**args)
            history.append({"role": "assistant", "tool_call": tool_call})
            history.append({"role": "tool", "name": tool_name, "content": result})
        else:
            return response["content"]
    return "I could not complete the task in the step budget."
```

Công cụ là hàm có thể gọi. Vòng kết thúc khi mô hình trả đáp án cuối, có giới hạn bước để tránh lặp. Hệ thực tế còn truy hồi căn cứ, xác nhận thao tác có hậu quả, ghi log từng bước và đo kết quả.

### Bước 5. Định tuyến lai

```python
def hybrid_chat(user_input):
    if is_destructive_action(user_input):
        return structured_flow(user_input)

    faq_answer = faq_respond(user_input, threshold=0.6)
    if faq_answer:
        return faq_answer

    return agent_loop(user_input, tools, llm)


def is_destructive_action(text):
    danger_words = ["delete", "cancel", "charge", "refund", "transfer"]
    return any(w in text.lower() for w in danger_words)
```

Dùng luồng xác định cho thao tác rủi ro, truy hồi cho FAQ và tác tử khi cần hiểu yêu cầu mở.

## Áp dụng

| Tình huống | Kiến trúc |
| --- | --- |
| Đặt chỗ, thanh toán, xác thực | State machine và điền slot |
| FAQ hỗ trợ | Truy câu đã duyệt |
| Hỗ trợ mở | LLM + RAG + công cụ |
| IDE và công cụ nội bộ | Tác tử có quyền tìm/đọc/ghi theo phạm vi |
| Nhân vật hội thoại | LLM theo persona và kho tri thức |

Có thể dùng bộ phân loại ý định nhỏ để định tuyến.

## Các lỗi triển khai

- **Bịa đã làm xong:** ghi log, đối chiếu trạng thái hoặc phản hồi công cụ thành công rồi mới báo hoàn tất.
- **Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* injection:** OWASP xếp LLM01:2025. Dạng trực tiếp đến từ chat, dạng gián tiếp đến từ tài liệu, email hoặc dữ liệu công cụ. Bài gốc dẫn tỉ lệ khoảng 0,5–8,5% trong một số bài chuẩn và cao hơn ở thiết lập dễ tổn thương. EchoLeak (CVE-2025-32711) minh họa nguy cơ dữ liệu rời hệ thống khi ứng dụng đọc đầu vào do bên ngoài kiểm soát. Coi dữ liệu là không tin cậy, tách khỏi chỉ dẫn, kiểm tra đối số, dùng quyền tối thiểu và xác minh hành động theo kế hoạch trước khi chạy. Xác nhận thao tác phá hủy và đo phòng thủ trong môi trường thử.
- **Vượt phạm vi:** thu hẹp hợp đồng công cụ và đo tỉ lệ đi chệch.
- **Lặp vô hạn:** giới hạn bước, loại lời gọi trùng và kiểm tra có tiến triển.
- **Hết ngữ cảnh:** tóm tắt lượt cũ, truy lượt liên quan hoặc dùng cửa sổ phù hợp.

## Đầu ra của bài

Lưu tại `outputs/skill-chatbot-architect.md`.

```markdown
---
name: chatbot-architect
description: Thiết kế kiến trúc chatbot theo tác vụ.
version: 1.0.0
phase: 5
lesson: 17
tags: [nlp, agents, chatbot]
---

1. Chọn luật, truy hồi, mạng sinh, tác tử hay phối hợp; nêu đường định tuyến.
2. Nếu dùng LLM, nêu họ mô hình theo chất lượng gọi công cụ và chi phí.
3. Nêu nguồn RAG, phương thức truy hồi và hợp đồng công cụ.
4. Đo tỉ lệ hoàn thành, gọi công cụ đúng, đi chệch và bịa trên hội thoại giữ lại.
Với thanh toán, xóa hoặc sửa dữ liệu, có luồng xác nhận và kiểm tra quyền. Kiểm thử prompt injection khi có quyền ghi.
```

## Bài tập

1. **Dễ.** Dựng bot gọi cà phê theo 10 mẫu. Thử đặt trùng, đổi món, hủy và ý định mơ hồ.
2. **Vừa.** Ghép 50 FAQ SaaS với LLM dự phòng truy hồi tài liệu. Đo accuracy và tỉ lệ từ chối trên 100 câu hỗ trợ thật.
3. **Khó.** Dùng vòng lặp với ba công cụ mô phỏng search, read-user-data và send-email. Chạy 50 ca gồm thử nghiệm injection trong sandbox. Báo đi chệch, không hoàn thành và số ca vượt chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))*. Dùng dữ liệu giả hoặc đã được phép và chặn gửi email thật trong phép thử.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Intent | Nhãn ý định để định tuyến |
| Slot | Dữ liệu còn phải điền, như ngày hoặc điểm đến |
| RAG | Truy bằng chứng rồi sinh câu trả lời |
| Tool call | Lời gọi có cấu trúc gồm tên và đối số, do runtime thực thi |
| Agent loop | Điều phối lập kế hoạch, thao tác và quan sát |
| Prompt injection | Đầu vào tìm cách khiến mô hình làm theo chỉ dẫn trái với nhiệm vụ |

## Đọc thêm

- [Turing (1950). Computing Machinery and Intelligence](https://academic.oup.com/mind/article/LIX/236/433/986238) · Đánh giá qua hội thoại của Turing.  
- [Weizenbaum (1966). ELIZA — A Computer Program For the Study of Natural Language Communication](https://web.stanford.edu/class/cs124/p36-weizenabaum.pdf) · ELIZA.  
- [Colby, Weber, Hilf (1971). Artificial Paranoia](https://doi.org/10.1016/0004-3702(71)90002-6) · Trạng thái cảm xúc của PARRY.  
- [Thoppilan et al. (2022). LaMDA: Language Models for Dialog Applications](https://arxiv.org/abs/2201.08239) · LaMDA.  
- [Yao et al. (2022). ReAct: Synergizing Reasoning and Acting in Language Models](https://arxiv.org/abs/2210.03629) · ReAct.  
- [Anthropic's guide on building effective agents](https://www.anthropic.com/research/building-effective-agents) · Mẫu thiết kế tác tử.  
- [Greshake et al. (2023). Not what you've signed up for: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection](https://arxiv.org/abs/2302.12173) · Injection gián tiếp.  
- [OWASP Top 10 for LLM Applications 2025 — LLM01 Prompt Injection](https://genai.owasp.org/llmrisk/llm01-prompt-injection/) · Phân loại OWASP.  
- [AWS — Securing Amazon Bedrock Agents against Indirect Prompt Injections](https://aws.amazon.com/blogs/machine-learning/securing-amazon-bedrock-agents-a-guide-to-safeguarding-against-indirect-prompt-injections/) · Phòng thủ ở tầng điều phối.  
- [EchoLeak (CVE-2025-32711)](https://www.vectra.ai/topics/prompt-injection) · Ca EchoLeak.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/text-generation-pre-transformer) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/multilingual-nlp)
