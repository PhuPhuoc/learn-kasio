---
schema: 1
id: few-shot-cot
legacyId: phase-11-llm-engineering/02-few-shot-cot
title: Few-shot, chuỗi suy luận và cây suy luận
order: 2
numLabel: "02"
durationMin: 45
type: Thực hành xây dựng
language: Python
prereq: Bài 01
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/11-llm-engineering/02-few-shot-cot/docs/en.md
---

**Code và kiểm thử kèm bài.** [advanced_prompting.py](/api/resources/ai-engineering/llm-engineering/few-shot-cot/code/advanced_prompting.py)

> Cùng mô hình, tác vụ và dữ liệu, độ chính xác có thể tăng từ 78% lên 91% nhờ đổi chiến lược giải bài toán.


## Mục tiêu học tập

- Chọn và định dạng các ví dụ few-shot để tăng độ chính xác.
- Dùng Chain-of-Thought (CoT) cho bài nhiều bước như toán có lời văn.
- Tạo prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* Tree-of-Thought (ToT) để khám phá và chọn đường suy luận.
- Đo độ chính xác của zero-shot, few-shot và CoT trên một benchmark chuẩn.

## Bài toán

Bạn xây ứng dụng dạy toán và dùng câu “Giải bài toán sau”. Trên GSM8K, GPT-5 đạt 94% theo ví dụ nguồn, còn CoT có thể thêm 3–4 điểm phần trăm. Với GPT-4o trong bảng phía dưới, thêm “Hãy suy nghĩ từng bước” đưa kết quả 78% lên 91%, và thêm bài giải mẫu đưa lên 95%. Mô hình và temperature giữ nguyên, còn số token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* sinh ra có thể khác.

Với bài nhiều bước, token trung gian trở thành ngữ cảnh cho bước sau, giống như có giấy nháp. Có thể lấy mẫu năm lời giải rồi bỏ phiếu, khám phá cây và cắt nhánh, hoặc xen hành động gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* giữa các bước. Bài này đưa các kỹ thuật đó vào một pipeline để so sánh.

## Khái niệm

### Zero-shot và few-shot

Zero-shot chỉ đưa tác vụ. Few-shot đưa ví dụ trước khi hỏi. Bài dẫn Wei và cộng sự (2022) trên tám benchmark, với chênh lệch khoảng 2% cho tác vụ đơn giản như phân loại cảm xúc, và 10–25% cho số học nhiều bước hoặc suy luận ký hiệu. Ví dụ là chỉ dẫn cô đọng: mô hình thấy định dạng và mẫu suy luận thực tế, nên ít phải đoán từ mô tả trừu tượng.

| Cách thử | Dữ liệu đi kèm | Mốc minh họa của hình nguồn |
|---|---|---:|
| Zero-shot | Câu hỏi hoặc yêu cầu phân loại | 78% GSM8K |
| Few-shot | Ba ví dụ rồi đến yêu cầu mới | 85% GSM8K |

Few-shot hợp trích xuất có cấu trúc, phân loại, biệt ngữ chuyên ngành và tác vụ nhạy định dạng. Zero-shot hợp câu hỏi sự kiện đơn giản, tác vụ sáng tạo dễ bị ví dụ bó hẹp hoặc khi tìm mẫu tốt khó hơn viết chỉ dẫn.

### Chọn ví dụ

Liu và cộng sự (2022) được bài dẫn với mức cải thiện 5–15% khi chọn mẫu gần truy vấn so với lấy ngẫu nhiên trong phân loại.

1. **Gần về nghĩa.** Tìm láng giềng của đầu vào trong không gian embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*.
2. **Đủ nhãn.** Ví dụ nên phủ các nhóm đầu ra.
3. **Cùng độ khó.** Chọn vấn đề có mức phức tạp tương tự.

Bài gợi ý 3–5 mẫu. Ít ví dụ khó lộ quy luật, quá nhiều tốn cửa sổ với lợi ích giảm dần. Khi có nhiều nhãn, thử một mẫu cho mỗi nhãn.

### Chain-of-Thought: tạo bước giải trung gian

Wei và cộng sự (2022, Google Brain) yêu cầu lời giải từng bước trước đáp án. Roger có 5 quả bóng, mua thêm hai hộp, mỗi hộp 3 quả. Tính 2 × 3 = 6 rồi 5 + 6 = 11 giúp người đọc kiểm tra được đáp án.

| Ví dụ Roger | Điều mô hình trả |
|---|---|
| Prompt chuẩn | Đáp án 11 |
| CoT | Tính 2 hộp × 3 quả = 6, cộng với 5 quả ban đầu rồi trả 11 |

Trong transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* tự hồi quy, mỗi token sinh ra đi vào ngữ cảnh bước sau. CoT biểu diễn phép tính trung gian thành token, tăng số bước tính hiệu dụng trước khi kết luận.

| Mô hình trên GSM8K (~8.500 bài) | Zero-shot | Zero-shot CoT | Few-shot CoT |
|---|---:|---:|---:|
| GPT-4o | 78% | 91% | 95% |
| GPT-5 | 94% | 97% | 98% |
| o4-mini | 97% | — | — |
| Claude Opus 4.7 | 93% | 97% | 98% |
| Gemini 3 Pro | 92% | 96% | 98% |
| Llama 4 70B | 80% | 89% | 94% |
| DeepSeek-V3.1 | 89% | 94% | 96% |

Đây là các mốc bài gốc dùng. Với o3, o4-mini hay DeepSeek-R1 có tính toán suy luận nội bộ, nhắc “nghĩ từng bước” có thể thừa hoặc bất lợi.

**Zero-shot CoT** dùng một chỉ dẫn bước giải mà không đưa mẫu. Kojima và cộng sự (2022) ghi nhận lợi ích trên toán, thường thức và suy luận ký hiệu. **Few-shot CoT** đưa ví dụ có bước giải và đáp án, nên còn dạy đúng hình thức cần trả. CoT có thể tốn thêm 50–200 token cho câu hỏi đơn giản, phân loại một bước hoặc hệ thống ưu tiên thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)*.

### Self-consistency: lấy mẫu rồi bỏ phiếu

Wang và cộng sự (2023) lấy N lời giải độc lập với temperature dương rồi đếm đáp án cuối. Trong ví dụ, cửa hàng có 48 quả táo, bán một phần ba thứ Hai và một phần tư số còn lại thứ Ba. Bốn lời giải cho 24, một lời giải nhầm cho 27. Kết quả đa số là 24.

```mermaid
flowchart TD
    Q["48 quả, bán 1/3 rồi 1/4 số còn lại"] --> A["Bốn cách tính ra 24"]
    Q --> B["Một cách tính nhầm ra 27"]
    A --> V{"Bỏ phiếu"}
    B --> V
    V --> R["Chọn 24, tỷ lệ 4/5"]
```

Trên PaLM 540B, CoT một mẫu đạt 56,5% GSM8K và N=40 đạt 74,4%. Bài lấy ví dụ GPT-5 tăng nhẹ từ 97% lên 98% vì điểm nền cao. Kỹ thuật có lợi khi điểm nền khoảng 60–85% và lỗi từng đường đa dạng. Với mô hình đã suy luận nội bộ, mức lợi thêm cần đo thực nghiệm. N lượt có thể tốn N lần token và thời gian xử lý. Bắt đầu ở 3–5 lượt, trên 10 thường giảm lợi ích biên.

### Tree-of-Thought: khám phá có rẽ nhánh

Yao và cộng sự (2023) mở rộng CoT thành tìm kiếm. Tại từng trạng thái, sinh nhiều bước, chấm triển vọng và tiếp tục một số nhánh bằng BFS hoặc DFS. Có thể dùng LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* chấm chính các lời giải một phần.

```mermaid
flowchart TD
    Q["Bài toán"] --> A["Hướng A, điểm 0,8"]
    Q --> B["Hướng B, điểm 0,3"]
    Q --> C["Hướng C, điểm 0,9"]
    B --> X["Cắt nhánh"]
    A --> A2["Mở rộng A, điểm tốt nhất 0,7"]
    C --> C2["Mở rộng C, điểm tốt nhất 0,95"]
    A2 --> V{"So ứng viên"}
    C2 --> V
    V --> F["Chọn lời giải từ C"]
```

Game of 24 cần kết hợp bốn số bằng số học để được 24. Kết quả GPT-4 trong bài là 7,3% với prompt thường, 4% với CoT và 74% với ToT. Cây bậc 3 sâu 3 có tới 39 nút dưới gốc và chi phí gọi cao. Phù hợp bài lập kế hoạch, giải đố và sáng tạo có ràng buộc khi chấm được trạng thái trung gian.

### ReAct: suy luận xen hành động

Yao và cộng sự (2022) xen suy luận, gọi công cụ và quan sát. Để tìm dân số nước có tháp Eiffel, tra vị trí ra Paris, Pháp, rồi tra dân số Pháp năm 2024. Ví dụ trong bài trả 68,4 triệu.

```mermaid
flowchart TD
    Q["Hỏi dân số nước có tháp Eiffel"] --> A["Tra vị trí tháp"]
    A --> O["Quan sát: Paris, Pháp"]
    O --> B["Tra dân số Pháp năm 2024"]
    B --> P["Quan sát: 68,4 triệu"]
    P --> R["Trả số liệu và căn cứ"]
```

Bản gốc nêu 35,1% exact match trên HotpotQA với GPT-4 ReAct và 29,4% với CoT. Quan sát thực tế giúp sửa dự đoán khi đang chạy. LangChain, CrewAI và AutoGen biểu diễn các biến thể của vòng suy nghĩ–hành động–quan sát. Phase 14 đi sâu vào agent.

### Prompt có cấu trúc

- **Thẻ XML.** Chia ngữ cảnh codebase TypeScript/React, nhiệm vụ review, diff và định dạng báo lỗi gồm tệp, dòng, độ nghiêm trọng, mô tả.

```
<context>
You are reviewing a pull request.
The codebase uses TypeScript and React.
</context>

<task>
Review the following diff for bugs, security issues, and style violations.
</task>

<diff>
{diff_content}
</diff>
<output_format>
List each issue with: file, line, severity (critical/warning/info), description.
</output_format>
```

- **Tiêu đề Markdown.** Chia vai trò kỹ sư bảo mật fintech, nhiệm vụ phân tích endpoint, code đầu vào và quy tắc OWASP Top 10, mức nghiêm trọng, cách sửa.

```
## Role
Senior security engineer at a fintech company.
## Task
Analyze this API endpoint for vulnerabilities.

## Input
{api_code}

## Rules
- Focus on OWASP Top 10
- Rate each finding: critical, high, medium, low
- Include remediation steps
```

- **Delimiter.** Đặt văn bản người dùng trong một cặp mốc và chỉ dẫn tóm tắt ba ý trong một cặp khác.

```
---INPUT---
{user_text}
---END INPUT---

---INSTRUCTIONS---
Summarize the above in 3 bullet points.
---END INSTRUCTIONS---
```

### Nối prompt theo chuỗi

Tách bài phức tạp thành trích sự kiện → phân tích → đề xuất. Đầu ra bước trước là đầu vào bước sau. Mỗi bước đơn giản hơn, có thể kiểm tra ở giữa và dùng model khác nhau, ví dụ model rẻ hơn cho trích xuất.

| Prompt | Đầu vào | Đầu ra chuyển tiếp |
|---|---|---|
| Trích xuất | Dữ liệu thô | Sự kiện kiểm tra được |
| Phân tích | Sự kiện đã trích | Nhận định theo yêu cầu |
| Đề xuất | Nhận định | Câu trả lời cuối |

### So sánh hiệu năng

| Kỹ thuật | Khi dùng | Điểm minh họa | Lượt API | Chi phí token thêm | Độ phức tạp |
|---|---|---|---|---|---|
| Zero-shot | Tác vụ đơn giản | 94% GSM8K GPT-5 | 1 | Không | Rất thấp |
| Few-shot | Khớp định dạng | 96% | 1 | 200–500 | Thấp |
| Zero-shot CoT | Tăng suy luận nhanh | 97% | 1 | 50–200 | Rất thấp |
| Few-shot CoT | Tối ưu một lượt | 98% | 1 | 300–600 | Thấp |
| Self-consistency N=5 | Bài cần độ tin cậy | 98,5% | 5 | 5× | Vừa |
| o4-mini | Suy luận nội bộ | 97% | 1 | 2–10× nội bộ | Rất thấp |
| ToT | Tìm kiếm, lập kế hoạch | 74% Game of 24 | 10–40+ | 10–40× | Cao |
| ReAct | Suy luận có bằng chứng | 35,1% HotpotQA | 3–10+ | Thay đổi | Cao |
| Chuỗi prompt | Nhiều công đoạn | 96% theo ví dụ pipeline | 2–5 | 2–5× | Vừa |

Cân nhắc độ chính xác, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* và chi phí. Bài gốc đề xuất few-shot CoT kèm phương án dự phòng self-consistency ba mẫu làm cấu hình xuất phát.

![Ví dụ và bước giải có thể tăng độ chính xác](assets/few-shot-curve.png)

*Ví dụ và bước giải có thể tăng độ chính xác*

## Tự xây dựng

Dựng bộ giải toán dùng few-shot, CoT và bỏ phiếu, thêm ToT cho bài khó. Bản đầy đủ ở `code/advanced_prompting.py`.

### Bước 1. Kho ví dụ few-shot

Mỗi mẫu gồm câu hỏi, bước giải và đáp án. Kho chọn mẫu liên quan đến bài cần giải.

```python
GSM8K_EXAMPLES = [
    {
        "question": "Janet's ducks lay 16 eggs per day. She eats three for breakfast every morning and bakes muffins for her friends every day with four. She sells every egg at the farmers' market for $2. How much does she make every day at the farmers' market?",
        "reasoning": "Janet's ducks lay 16 eggs per day. She eats 3 and bakes 4, using 3 + 4 = 7 eggs. So she has 16 - 7 = 9 eggs left. She sells each for $2, so she makes 9 * 2 = $18 per day.",
        "answer": "18"
    },
    ...
]
```

### Bước 2. Bộ tạo prompt CoT

Ghép system message, mẫu có bước giải và câu hỏi. Dòng `The answer is [number]` cho phép trích và so sánh đáp án.

```python
def build_cot_prompt(question, examples, num_examples=3):
    system = (
        "You are a math problem solver. "
        "For each problem, show your step-by-step reasoning, "
        "then give the final numerical answer on the last line "
        "in the format: 'The answer is [number]'."
    )

    example_text = ""
    for ex in examples[:num_examples]:
        example_text += f"Q: {ex['question']}\n"
        example_text += f"A: {ex['reasoning']} The answer is {ex['answer']}.\n\n"

    user = f"{example_text}Q: {question}\nA:"
    return system, user
```

### Bước 3. Bỏ phiếu self-consistency

Lấy N đường rồi chọn đáp án phổ biến. Temperature 0,7 tạo khác biệt giữa mẫu mà vẫn giữ lời giải đủ ổn định.

```python
def self_consistency_solve(question, examples, client, model, n_samples=5):
    system, user = build_cot_prompt(question, examples)

    answers = []
    reasonings = []
    for _ in range(n_samples):
        response = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": user}
            ],
            temperature=0.7
        )
        text = response.choices[0].message.content
        reasonings.append(text)
        answer = extract_answer(text)
        if answer is not None:
            answers.append(answer)

    vote_counts = Counter(answers)
    best_answer = vote_counts.most_common(1)[0][0] if vote_counts else None
    confidence = vote_counts[best_answer] / len(answers) if best_answer else 0

    return best_answer, confidence, reasonings, vote_counts
```

### Bước 4. Bộ giải ToT

Sinh các hướng tiếp theo và gọi LLM chấm triển vọng mỗi hướng từ 0 đến 1.

```python
def tree_of_thought_solve(question, client, model, breadth=3, depth=3):
    thoughts = generate_initial_thoughts(question, client, model, breadth)
    scored = [(t, evaluate_thought(t, question, client, model)) for t in thoughts]
    scored.sort(key=lambda x: x[1], reverse=True)

    for current_depth in range(1, depth):
        next_thoughts = []
        for thought, score in scored[:2]:
            extensions = extend_thought(thought, question, client, model, breadth)
            for ext in extensions:
                ext_score = evaluate_thought(ext, question, client, model)
                next_thoughts.append((ext, ext_score))
        scored = sorted(next_thoughts, key=lambda x: x[1], reverse=True)

    best_thought = scored[0][0] if scored else ""
    return extract_answer(best_thought), best_thought
```

### Bước 5. Pipeline đầy đủ

Thử CoT đơn ở temperature 0. So đáp án với đa số từ mẫu ngẫu nhiên. Nếu bất đồng hoặc phiếu cho đáp án đa số dưới 0,8, tức dưới 4/5 lượt, nâng lên ToT.

```python
def solve_with_escalation(question, examples, client, model):
    single_answer, _ = few_shot_cot_solve(question, examples, client, model)

    sc_answer, confidence, _, _ = self_consistency_solve(
        question, examples, client, model, n_samples=5
    )

    if confidence >= 0.8 and single_answer == sc_answer:
        return sc_answer, "self_consistency", confidence

    tot_answer, _ = tree_of_thought_solve(question, client, model)
    return tot_answer, "tree_of_thought", None
```

## Đưa vào sử dụng

### Few-shot theo template

LangChain có template và bộ phân tích đầu ra.

```python
from langchain_core.prompts import FewShotPromptTemplate, PromptTemplate
from langchain_openai import ChatOpenAI

example_prompt = PromptTemplate(
    input_variables=["question", "reasoning", "answer"],
    template="Q: {question}\nA: {reasoning} The answer is {answer}."
)

few_shot_prompt = FewShotPromptTemplate(
    examples=examples,
    example_prompt=example_prompt,
    suffix="Q: {input}\nA: Let's think step by step.",
    input_variables=["input"]
)

llm = ChatOpenAI(model="gpt-4o", temperature=0.7)
chain = few_shot_prompt | llm
result = chain.invoke({"input": "If a train travels 120 km in 2 hours..."})
```

`ExampleSelector` chọn ví dụ gần theo ngữ nghĩa.

```python
from langchain_core.example_selectors import SemanticSimilarityExampleSelector
from langchain_openai import OpenAIEmbeddings

selector = SemanticSimilarityExampleSelector.from_examples(
    examples,
    OpenAIEmbeddings(),
    k=3
)
```

### Biên dịch prompt

DSPy cho khai báo signature rồi tối ưu module. `ChainOfThought` thêm bước giải và `dspy.majority` thực hiện bỏ phiếu.

```python
import dspy

dspy.configure(lm=dspy.LM("openai/gpt-4o", temperature=0.7))

class MathSolver(dspy.Module):
    def __init__(self):
        self.solve = dspy.ChainOfThought("question -> answer")

    def forward(self, question):
        return self.solve(question=question)

solver = MathSolver()
result = solver(question="Janet's ducks lay 16 eggs per day...")
```

```python
result = dspy.majority(
    [solver(question=q) for _ in range(5)],
    field="answer"
)
```

### So sánh tự viết và dùng framework

| Tiêu chí | Tự viết | LangChain | DSPy |
|---|---|---|---|
| Kiểm soát định dạng | Toàn phần | Theo mẫu | Tự động |
| Bỏ phiếu | Tự làm | Tự làm | `dspy.majority` |
| Chọn mẫu | Logic riêng | `ExampleSelector` | `dspy.BootstrapFewShot` |
| ToT | Tự tìm kiếm cây | Chuỗi cộng đồng | Chưa tích hợp trong ví dụ |
| Tối ưu prompt | Lặp tay | Lặp tay | Biên dịch tự động |
| Hợp với | Học, pipeline riêng | Workflow chuẩn | Nghiên cứu và tối ưu |

## Đóng gói sản phẩm

`outputs/prompt-reasoning-chain.md` là mẫu few-shot CoT với self-consistency, nhận ví dụ và miền. `outputs/skill-cot-patterns.md` chọn kỹ thuật theo loại bài, yêu cầu chính xác và ngân sách.

**Mẫu thực hành kèm theo**

- [prompt-reasoning-chain.md](/api/resources/ai-engineering/llm-engineering/few-shot-cot/outputs/prompt-reasoning-chain.md) — Thay các cặp bài toán, bước giải và đáp án mẫu bằng dữ liệu của bạn. Giữ định dạng đáp án cuối nhất quán, ví dụ `The answer is [number]`, để chuẩn hóa trước khi bỏ phiếu. Với phân loại và gỡ lỗi, đổi định dạng cuối thành nhãn hoặc mô tả lỗi.
- [skill-cot-patterns.md](/api/resources/ai-engineering/llm-engineering/few-shot-cot/outputs/skill-cot-patterns.md) — Chọn zero-shot cho tác vụ đơn giản, few-shot khi cần neo mẫu, CoT khi có nhiều phép suy luận, self-consistency khi cần nhiều đường độc lập, ToT khi cần tìm kiếm. Giữ temperature dương cho lượt lấy mẫu, kiểm chứng các ví dụ và chỉ chuyển lên cách tốn hơn khi đo thấy cần.

## Bài tập

1. Chọn 10 bài GSM8K. Giải từng bài bằng zero-shot, few-shot, zero-shot CoT và few-shot CoT. Ghi độ chính xác và tìm kỹ thuật tăng mạnh nhất với model đang dùng.
2. Trên cùng 10 bài, so mẫu ngẫu nhiên với mẫu chọn tay theo độ tương tự. Đo khi nào chất lượng ví dụ quan trọng hơn số lượng.
3. Lấy N=1, 3, 5, 7, 10 trên 20 bài GSM8K. Vẽ độ chính xác theo tổng token, tìm điểm gấp của đường chi phí.
4. Thêm máy tính cho vòng ReAct. Khi mô hình sinh biểu thức, tính trong sandbox như bài gốc và đưa kết quả trở lại. Nếu dùng `eval()` như đề gốc, giới hạn đầu vào ở biểu thức số học trong môi trường cô lập. So độ chính xác với CoT thuần.
5. Áp dụng ToT để viết truyện sáu từ vừa hài vừa buồn. Dùng LLM chấm và xem tìm theo nhánh có vượt phương án sinh một lần không.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Few-shot | Cho vài mẫu | Ví dụ vào/ra neo định dạng và hành vi |
| CoT | Giải từng bước | Sinh token suy luận trung gian trước đáp án |
| Self-consistency | Chạy nhiều lần | Lấy N mẫu đa dạng, bỏ phiếu cho đáp án cuối |
| ToT | Khám phá lựa chọn | Tìm kiếm có cấu trúc và chấm lời giải một phần |
| ReAct | Suy luận và công cụ | Chu trình suy nghĩ, hành động và quan sát |
| Prompt chaining | Chia công đoạn | Đầu ra prompt này đi vào prompt kế |
| Zero-shot CoT | Nhắc giải từng bước | Dùng chỉ dẫn kích hoạt mà không có ví dụ |

## Đọc thêm

- [Chain-of-Thought Prompting Elicits Reasoning in Large Language Models](https://arxiv.org/abs/2201.11903) — kết quả nền CoT ở mục 2–3.
- [Self-Consistency Improves Chain of Thought Reasoning in Language Models](https://arxiv.org/abs/2203.11171) — số liệu bỏ phiếu, xem bảng 1.
- [Tree of Thoughts: Deliberate Problem Solving with Large Language Models](https://arxiv.org/abs/2305.10601) — ToT, ví dụ Game of 24 ở mục 4.
- [ReAct: Synergizing Reasoning and Acting in Language Models](https://arxiv.org/abs/2210.03629) — vòng suy nghĩ–hành động–quan sát ở mục 3.
- [Large Language Models are Zero-Shot Reasoners](https://arxiv.org/abs/2205.11916) — chỉ dẫn zero-shot CoT.
- [DSPy: Compiling Declarative Language Model Calls into Self-Improving Pipelines](https://arxiv.org/abs/2310.03714) — biên dịch prompt và pipeline.
- [OpenAI — Reasoning models guide](https://platform.openai.com/docs/guides/reasoning) — cách dùng token suy luận nội bộ được tính phí.
- [Lightman et al., "Let's Verify Step by Step" (2023)](https://arxiv.org/abs/2305.20050) — mô hình thưởng chấm từng bước.
- [Snell et al., "Scaling LLM Test-Time Compute Optimally" (2024)](https://arxiv.org/abs/2408.03314) — đổi độ dài CoT, số mẫu và MCTS khi ưu tiên độ chính xác.

---

[← Bài trước](/topics/ai-engineering/sections/llm-engineering/lessons/prompt-engineering) · [Mục lục Phase 11](/topics/ai-engineering/sections/llm-engineering) · [Bài sau →](/topics/ai-engineering/sections/llm-engineering/lessons/structured-outputs)
