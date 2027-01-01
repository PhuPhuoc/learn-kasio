---
schema: 1
id: llm-evaluation-frameworks
legacyId: phase-05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks
title: Đánh giá LLM — RAGAS, DeepEval và G-Eval
order: 27
numLabel: "27"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 05, bài 13–14
summary: Exact Match bỏ qua các cách nói tương đương. Giám khảo LLM giúp chấm
  quy mô lớn khi đã hiệu chuẩn với người.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks/docs/en.md
---

## Vấn đề

“June 29th, 2007” và “June 29, 2007” cùng nghĩa nhưng EM có thể bằng 0 và F1 chỉ một phần. Khi có 10.000 ca kiểm thử và đổi retriever, cách chia, prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* hay model liên tục, cần phép đo hiểu nghĩa, có chi phí chấp nhận được và phát hiện hồi quy. RAGAS có các chỉ số RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)*, DeepEval tích hợp pytest và nhiều metric, G-Eval cho tiêu chí tự định nghĩa.

Sự khác biệt giữa “June 29th, 2007” và “June 29, 2007” làm EM bằng 0 trong ví dụ. Điểm F1 phụ thuộc bộ chuẩn hóa còn người đọc có thể coi là cùng đáp án. Với 10.000 ca kiểm tra chạy lại sau mỗi thay đổi retriever, cách chia đoạn, prompt hay mô hình, phép đo cần hiểu tương đồng nghĩa, chạy được ở quy mô lớn và giúp điều tra hồi quy.

## Khái niệm

```mermaid
flowchart TD
    D["Câu hỏi, context và câu trả lời"] --> J["Giám khảo theo rubric"]
    J --> F["Bám nguồn"]
    J --> A["Đúng trọng tâm"]
    J --> P["Precision truy hồi"]
    J --> R["Recall truy hồi"]
    F & A & P & R --> C["Hiệu chuẩn với nhãn người"]
```

**LLM-as-judge** nhận $(q,c,a)$ và chấm, ví dụ 0–1 theo rubric faithfulness. Bài dùng mức chi phí minh họa khoảng 0,003 USD mỗi ca để nói rằng 1.000 ca có thể tốn dưới 5 USD theo cấu hình đó.

**Các lỗi âm thầm:** giám khảo có thể ưu ái câu dài, văn phong hoặc họ mô hình của nó; JSON lỗi thành NaN rồi bị bỏ khỏi trung bình; đổi phiên bản giám khảo làm đứt so sánh lịch sử. Ghi lỗi parse riêng và ghim phiên bản.

| Metric | Câu hỏi và cách đo |
| --- | --- |
| Faithfulness | Từng claim có căn cứ trong context, kiểm theo entailment |
| Answer relevance | Sinh câu hỏi giả định từ đáp án rồi so câu hỏi thật |
| Context precision | Các đoạn liên quan có đứng cao, ít đưa đoạn nhiễu hay không |
| Context recall | Bao nhiêu dữ kiện cần thiết trong tham chiếu được các đoạn hỗ trợ |

**G-Eval** dùng tiêu chí như dẫn đúng nguồn, chuyển thành các bước chấm và cho điểm chuẩn hóa. **Hiệu chuẩn:** chấm tay khoảng 100 ca, vẽ điểm người và máy, tính Spearman $\rho$. Nếu dưới 0,7 ở tác vụ đích, sửa rubric hoặc đổi judge.

![Tương quan xếp hạng và mức độ khớp tuyệt đối là hai phép kiểm khác nhau khi dùng LLM chấm điểm.](assets/n5-judge-gauge.png)

*Tương quan xếp hạng và mức độ khớp tuyệt đối là hai phép kiểm khác nhau khi dùng LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* chấm điểm.*

## Thực hành

### Bước 1. Faithfulness dựa trên NLI

```python
from typing import Callable
from transformers import pipeline

nli = pipeline("text-classification",
               model="MoritzLaurer/DeBERTa-v3-large-mnli-fever-anli-ling-wanli",
               top_k=None)

# `llm` is any callable: prompt str -> generated str.
# Example: llm = lambda p: client.messages.create(model="claude-haiku-4-5", ...).content[0].text
LLM = Callable[[str], str]


def atomic_claims(answer: str, llm: LLM) -> list[str]:
    prompt = f"""Break this answer into simple factual claims (one per line):
{answer}
"""
    return llm(prompt).splitlines()


def faithfulness(answer: str, context: str, llm: LLM) -> float:
    claims = atomic_claims(answer, llm)
    if not claims:
        return 0.0
    supported = 0
    for claim in claims:
        result = nli({"text": context, "text_pair": claim})[0]
        entail = next((s for s in result if s["label"] == "entailment"), None)
        if entail and entail["score"] > 0.5:
            supported += 1
    return supported / len(claims)
```

Tách claim nguyên tử, đối chiếu NLI với context, tính tỉ lệ được hỗ trợ.

### Bước 2. Mức liên quan câu trả lời

```python
import numpy as np
from sentence_transformers import SentenceTransformer

# encoder: any model implementing .encode(texts, normalize_embeddings=True) -> ndarray
# e.g., encoder = SentenceTransformer("BAAI/bge-small-en-v1.5")

def answer_relevance(question: str, answer: str, encoder, llm: LLM, n: int = 3) -> float:
    prompt = f"Write {n} questions this answer could be the answer to:\n{answer}"
    generated = [line for line in llm(prompt).splitlines() if line.strip()][:n]
    if not generated:
        return 0.0
    q_emb = np.asarray(encoder.encode([question], normalize_embeddings=True)[0])
    g_embs = np.asarray(encoder.encode(generated, normalize_embeddings=True))
    sims = [float(q_emb @ g_emb) for g_emb in g_embs]
    return sum(sims) / len(sims)
```

Điểm giảm nếu các câu hỏi suy ngược từ câu trả lời khác ý với câu hỏi thật.

### Bước 3. Metric tùy chỉnh bằng G-Eval

```python
from deepeval.metrics import GEval
from deepeval.test_case import LLMTestCaseParams, LLMTestCase

metric = GEval(
    name="Correctness",
    criteria="The answer should be factually accurate and match the expected output.",
    evaluation_steps=[
        "Read the expected output.",
        "Read the actual output.",
        "List factual claims in the actual output.",
        "For each claim, mark supported or unsupported by the expected output.",
        "Return score = fraction supported.",
    ],
    evaluation_params=[LLMTestCaseParams.INPUT, LLMTestCaseParams.ACTUAL_OUTPUT, LLMTestCaseParams.EXPECTED_OUTPUT],
)

test = LLMTestCase(input="When was the first iPhone released?",
                   actual_output="June 29th, 2007.",
                   expected_output="June 29, 2007.")
metric.measure(test)
print(metric.score, metric.reason)
```

Nêu các tiêu chí và quy tắc chấm rõ để ổn định hơn một lời yêu cầu chung chung về điểm 0–1.

### Bước 4. Cổng CI

```python
import deepeval
from deepeval.metrics import FaithfulnessMetric, ContextualRelevancyMetric


def test_rag_system():
    cases = load_regression_cases()
    faith = FaithfulnessMetric(threshold=0.85)
    rel = ContextualRelevancyMetric(threshold=0.7)
    for case in cases:
        faith.measure(case)
        assert faith.score >= 0.85, f"faithfulness regression on {case.id}"
        rel.measure(case)
        assert rel.score >= 0.7, f"relevancy regression on {case.id}"
```

Đưa vào pytest và chạy theo thay đổi. Với ngưỡng hợp lý, pipeline báo lỗi khi chất lượng giảm.

### Bước 5. Bản đồ chơi

`code/main.py` ước lượng faithfulness bằng từ chung giữa claim và context, relevance bằng từ chung giữa đáp án và câu hỏi. Dùng để hiểu hình dạng dữ liệu đánh giá.

## Các lỗi thường gặp

Tương quan 0,3 với nhãn người là tín hiệu yếu. Để judge khác họ giảm tự thiên vị; bài nêu mức tăng giả 10–20% trong một số thiết lập tự chấm. Khi chấm cặp, đảo thứ tự lựa chọn và chạy hai thứ tự. Báo nhóm cuối vì điểm trung bình 0,85 có thể che 5% lỗi nghiêm trọng. Ghim phiên bản bộ chuẩn và dùng judge rẻ nhất còn đạt độ tin cậy cần thiết.

Đặt điều kiện hiệu chuẩn trước khi dùng điểm giám khảo làm cổng phát hành. Chọn mô hình chấm khác họ sinh khi có thể, đảo thứ tự ở đánh giá cặp và đọc thủ công các ví dụ thuộc nhóm điểm thấp nhất. Các ví dụ giám khảo nhỏ mà bài nêu gồm GPT-4o-mini, Claude Haiku và Mistral-small. Chọn dựa trên hiệu chuẩn thực tế và phiên bản bộ chuẩn có thể tái tạo.

## Áp dụng

RAGAS cho theo dõi bốn chiều RAG và có metric phù hợp trường hợp không tham chiếu. DeepEval + pytest cho CI. G-Eval cho tiêu chí miền riêng. LangSmith và Phoenix có giao diện gán nhãn người. Promptfoo và DeepEval hỗ trợ đánh giá an toàn và ca đối kháng. So các chỉ số khi chúng bất đồng.

## Đầu ra của bài

Lưu tại `outputs/skill-eval-architect.md`.

```markdown
---
name: eval-architect
description: Lập kế hoạch đánh giá LLM, hiệu chuẩn và cổng CI.
version: 1.0.0
phase: 5
lesson: 27
tags: [nlp, evaluation, rag]
---

1. Chọn bốn metric RAG hoặc tiêu chí G-Eval phù hợp.
2. Ghim tên và phiên bản judge theo chi phí/chất lượng.
3. Hiệu chuẩn ít nhất 50 mẫu có nhãn người, thử Spearman rho > 0,7.
4. Ghim phiên bản bộ dữ liệu, ghi thay đổi và chia nhóm.
5. Đặt ngưỡng hồi quy theo metric, báo nhóm 10% cuối.
Tránh dùng cùng model sinh và chấm. Khi đổi judge, chạy đối chứng song song trước.
```

## Bài tập

1. **Dễ.** Chạy RAGAS trên 10 ca có ảo giác đã biết, kiểm tra faithfulness có phát hiện từng ca không.
2. **Vừa.** Gán tay mức đúng 0–1 cho 50 đáp án, chạy G-Eval và đo Spearman $\rho$ với người.
3. **Khó.** Dựng cổng pytest bằng DeepEval, cố ý làm retriever kém đi và xác minh cổng báo lỗi. Thêm ngưỡng cảnh báo cho 10% điểm thấp nhất.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| LLM-as-judge | Chấm bằng mô hình theo rubric |
| RAGAS | Framework đánh giá truy hồi–sinh |
| Faithfulness | Tỉ lệ claim có căn cứ từ đoạn truy hồi |
| Context precision | Mức hữu ích và thứ hạng đoạn trả về |
| Context recall | Độ bao phủ dữ kiện cần trong tham chiếu |
| G-Eval | Dùng rubric tùy chỉnh với điểm chuẩn hóa |
| Hiệu chuẩn | So giám khảo với nhãn người, ví dụ Spearman |

## Đọc thêm

- [Es et al. (2023). RAGAS: Automated Evaluation of Retrieval Augmented Generation](https://arxiv.org/abs/2309.15217) · RAGAS gốc.  
- [Liu et al. (2023). G-Eval: NLG Evaluation using GPT-4 with Better Human Alignment](https://arxiv.org/abs/2303.16634) · G-Eval.  
- [DeepEval docs](https://deepeval.com/docs/metrics-introduction) · Metric của DeepEval.  
- [Zheng et al. (2023). Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena](https://arxiv.org/abs/2306.05685) · Thiên vị và giới hạn của giám khảo.  
- [MLflow GenAI Scorer](https://mlflow.org/blog/third-party-scorers) · Tích hợp metric qua MLflow.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/relation-extraction-kg) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/long-context-evaluation)
