---
schema: 1
id: context-engineering
legacyId: phase-11-llm-engineering/05-context-engineering
title: "Thiết kế ngữ cảnh: cửa sổ, ngân sách, bộ nhớ và truy xuất"
order: 5
numLabel: "05"
durationMin: 90
type: Thực hành xây dựng
language: Python
prereq: Phase 10 và Bài 01–02
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/11-llm-engineering/05-context-engineering/docs/en.md
---

**Code và kiểm thử kèm bài.** [main.py](/api/resources/ai-engineering/llm-engineering/context-engineering/code/main.py) · [main.ts](/api/resources/ai-engineering/llm-engineering/context-engineering/code/main.ts)

> Prompt là phần chỉ dẫn bạn viết. Ngữ cảnh gồm cả system prompt, tài liệu truy xuất, định nghĩa công cụ, lịch sử và ví dụ. Thiết kế ngữ cảnh quyết định nội dung nào vào cửa sổ và theo thứ tự nào.

**Liên quan:** [Bài 15](/topics/ai-engineering/sections/llm-engineering/lessons/prompt-caching) về bố cục thuận cache và Phase 05 bài 28 về NIAH/RULER.

## Mục tiêu học tập

- Tính ngân sách token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* cho chỉ dẫn, công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, lịch sử, tài liệu và đầu ra.
- Quản lý lịch sử bằng cắt, tóm tắt và cửa sổ trượt.
- Ưu tiên và sắp xếp để thông tin quan trọng dễ được dùng.
- Xây bộ lắp ráp phân bổ token theo loại truy vấn và chỗ trống.

## Bài toán

Bài gốc nêu cửa sổ Claude Opus 4.7 200K (beta 1M), GPT-5 400K, Gemini 3 Pro 2M và Llama 4 có cấu hình công bố 10M. Một trợ lý code dùng 500 token hệ thống, 8.000 cho 50 công cụ, 4.000 tài liệu, 6.000 lịch sử mười lượt, 200 câu hỏi và dành 4.000 cho đáp án. Tổng 22.700, khoảng 18% cửa sổ 128K.

Attention đầy đủ của transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* chuẩn có chi phí $O(n^2)$ theo chiều dài. Mô hình thực tế có những biến thể hiệu quả hơn, nhưng kéo dài ngữ cảnh còn có thể giảm độ chính xác khi tìm thông tin. Các thử nghiệm Needle in a Haystack và Liu và cộng sự (2023) cho thấy bằng chứng đặt khoảng 40–70% chiều dài có thể khó lấy hơn ở đầu hoặc cuối, với mức giảm 10–20 điểm tùy thiết lập.

Một ngữ cảnh 10K có chọn lọc có thể vượt 100K dồn mọi thứ vào. Mỗi định nghĩa công cụ không dùng tới, lượt cũ hoặc đoạn không trả lời câu hỏi vừa chiếm ngân sách vừa thêm nhiễu.

## Khái niệm

### Cửa sổ là tài nguyên hữu hạn

Cửa sổ giống RAM đang làm việc: tiếp cận trực tiếp nhưng sức chứa hữu hạn. Chọn dung lượng cho từng phần. Thêm công cụ chiếm chỗ lịch sử, thêm tài liệu chiếm chỗ few-shot.

| Thành phần cửa sổ | Ngân sách minh họa |
|---|---:|
| System prompt | Khoảng 500 token |
| Định nghĩa công cụ | 2K–8K |
| Tài liệu truy xuất | 2K–10K |
| Lịch sử hội thoại | 2K–20K |
| Few-shot | 1K–3K |
| Câu hỏi hiện tại | 100–500 |
| Dành cho đầu ra | 2K–8K |

### Hiện tượng bỏ sót phần giữa

Trong thử nghiệm chèn tài liệu liên quan giữa khoảng 20 tài liệu, bài gốc nêu 85–90% khi ở đầu/cuối và 60–70% khi gần giữa. Mức cụ thể thay đổi theo model và tác vụ.

- Đưa chỉ dẫn hệ thống và ràng buộc quan trọng lên đầu.
- Để câu hỏi hiện tại và bằng chứng liên quan ở cuối, tận dụng độ gần về vị trí.
- Xếp thông tin ít quan trọng vào giữa.
- Nếu một thông tin buộc ở giữa, nhắc lại điểm then chốt ở cuối.

| Vị trí tương đối | Khả năng được dùng trong minh họa | Đặt gì |
|---|---|---|
| 0–20% | Cao | Chỉ dẫn và điều kiện chính |
| 20–40% | Trung bình | Nội dung hỗ trợ |
| 40–70% | Thấp | Nội dung ít ưu tiên |
| 70–90% | Trung bình | Bằng chứng hỗ trợ |
| 90–100% | Cao | Bằng chứng trọng yếu và câu hỏi |

### Các thành phần ngữ cảnh

| Phần | Nội dung và ngân sách minh họa |
|---|---|
| System prompt | Persona, giới hạn và hành vi. Ổn định giữa các lượt. Bài ước lượng Claude Code khoảng 6.000 token nếu tính cả định nghĩa công cụ; giữ gọn vì gửi lại mọi lượt |
| Công cụ | Tên, mô tả, schema, 50–200 token/công cụ. 50 công cụ × 150 là 7.500. Chọn động theo ý định có thể giảm 60–80% |
| Tài liệu truy xuất | Kết quả tìm kiếm, tệp hoặc vector DB. Truy xuất sai chiếm cửa sổ và có thể dẫn mô hình sai |
| Lịch sử | Tăng theo số lượt. 50 lượt × 200 token là 10.000. Nhiều lượt cũ ít liên quan |
| Ví dụ few-shot | Hai hoặc ba mẫu tốt có thể chuyển tải hành vi hiệu quả hơn chỉ dẫn rất dài, nhưng vẫn dùng token |
| Dung lượng sinh | Phần dành cho đáp án. Bài lấy mốc 2.000–4.000, tùy tác vụ và API |

### Các cách nén

- **Tóm tắt lịch sử.** Khi vượt ngưỡng như 5.000 token, thay các lượt cũ bằng các sự kiện, quyết định và nhu cầu còn hiệu lực. Tóm tắt 100 token có thể thay 10 lượt 2.000 token.
- **Lọc liên quan.** Chấm từng tài liệu theo câu hỏi. Nếu 3 trong 10 đoạn hữu ích thì bỏ 7 đoạn còn lại.
- **Giảm công cụ.** Phân loại ý định. Câu hỏi code không cần lịch, lên lịch không cần duyệt hệ thống tệp. Ví dụ giảm schema từ 8.000 còn 1.000 token.
- **Tóm tắt đệ quy.** Tóm từng mục rồi tóm các bản tóm tắt. Ví dụ nén báo cáo 50 trang thành 500 token chứa ý chính.

### Các tầng bộ nhớ

- **Ngắn hạn.** Hội thoại ngay trong cửa sổ. Tăng mỗi lượt, điều tiết bằng cắt và tóm tắt.
- **Dài hạn.** Sự kiện hoặc ưu tiên qua nhiều phiên như dự án dùng PostgreSQL hoặc người dùng thích TypeScript. Lưu bên ngoài và nạp khi liên quan. Ví dụ `CLAUDE.md` hay ChatGPT Memory.
- **Theo tình tiết.** Tương tác quá khứ như lần tìm lỗi module auth thứ Ba. Lưu dưới dạng embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* và truy xuất khi câu hỏi gần một sự kiện cũ.

```mermaid
flowchart TD
    Q["Yêu cầu hiện tại"] --> S["Ngắn hạn: lượt gần đây"]
    Q --> L["Dài hạn: ưu tiên và sự kiện"]
    Q --> E["Tình tiết: sự kiện tương tự"]
    S --> C["Cửa sổ ngữ cảnh"]
    L --> C
    E --> C
```

### Lắp ráp động

1. Phân loại ý định.
2. Chọn công cụ liên quan.
3. Truy xuất tài liệu phù hợp với câu hỏi.
4. Lấy các lượt lịch sử hữu ích.
5. Thêm few-shot đúng loại tác vụ.
6. Đặt trọng yếu ở đầu, bằng chứng quan trọng ở cuối và phần tùy chọn vào giữa.

Với cùng model, chất lượng có thể thay đổi nhờ chọn và sắp xếp ngữ cảnh theo từng yêu cầu.

![Vị trí bằng chứng ảnh hưởng đến khả năng trả đúng](assets/lost-in-the-middle.png)

*Vị trí bằng chứng ảnh hưởng đến khả năng trả đúng*

## Tự xây dựng

### Bước 1. Bộ đếm token

Đo bằng xấp xỉ theo khoảng trắng để làm rõ thuật toán. Khi cần đúng số token, dùng tokenizer *(chú thích: công cụ chia văn bản thành token)* của mô hình.

```python
import json
import numpy as np
from collections import OrderedDict

def count_tokens(text):
    if not text:
        return 0
    return int(len(text.split()) * 1.3)

def count_tokens_json(obj):
    return count_tokens(json.dumps(obj))
```

### Bước 2. Bộ quản lý ngân sách

Theo dõi mức tiêu thụ và áp giới hạn từng thành phần.

```python
class ContextBudget:
    def __init__(self, max_tokens=128000, generation_reserve=4000):
        self.max_tokens = max_tokens
        self.generation_reserve = generation_reserve
        self.available = max_tokens - generation_reserve
        self.allocations = OrderedDict()

    def allocate(self, component, content, max_tokens=None):
        tokens = count_tokens(content)
        if max_tokens and tokens > max_tokens:
            words = content.split()
            target_words = int(max_tokens / 1.3)
            content = " ".join(words[:target_words])
            tokens = count_tokens(content)

        used = sum(self.allocations.values())
        if used + tokens > self.available:
            allowed = self.available - used
            if allowed <= 0:
                return None, 0
            words = content.split()
            target_words = int(allowed / 1.3)
            content = " ".join(words[:target_words])
            tokens = count_tokens(content)

        self.allocations[component] = tokens
        return content, tokens

    def remaining(self):
        used = sum(self.allocations.values())
        return self.available - used

    def utilization(self):
        used = sum(self.allocations.values())
        return used / self.max_tokens

    def report(self):
        total_used = sum(self.allocations.values())
        lines = []
        lines.append(f"Context Budget Report ({self.max_tokens:,} token window)")
        lines.append("-" * 50)
        for component, tokens in self.allocations.items():
            pct = tokens / self.max_tokens * 100
            bar = "#" * int(pct / 2)
            lines.append(f"  {component:<25} {tokens:>6} tokens ({pct:>5.1f}%) {bar}")
        lines.append("-" * 50)
        lines.append(f"  {'Used':<25} {total_used:>6} tokens ({total_used/self.max_tokens*100:.1f}%)")
        lines.append(f"  {'Generation reserve':<25} {self.generation_reserve:>6} tokens")
        lines.append(f"  {'Remaining':<25} {self.remaining():>6} tokens")
        return "\n".join(lines)
```

### Bước 3. Sắp xếp tránh bỏ sót phần giữa

Đặt mục quan trọng ở hai đầu, ít quan trọng ở giữa.

```python
def reorder_lost_in_middle(items, scores):
    paired = sorted(zip(scores, items), reverse=True)
    sorted_items = [item for _, item in paired]

    if len(sorted_items) <= 2:
        return sorted_items

    first_half = sorted_items[::2]
    second_half = sorted_items[1::2]
    second_half.reverse()

    return first_half + second_half

def score_relevance(query, documents):
    query_words = set(query.lower().split())
    scores = []
    for doc in documents:
        doc_words = set(doc.lower().split())
        if not query_words:
            scores.append(0.0)
            continue
        overlap = len(query_words & doc_words) / len(query_words)
        scores.append(round(overlap, 3))
    return scores
```

### Bước 4. Nén lịch sử

Tóm tắt các lượt cũ để thu hồi token.

```python
class ConversationManager:
    def __init__(self, max_history_tokens=5000):
        self.turns = []
        self.summaries = []
        self.max_history_tokens = max_history_tokens

    def add_turn(self, role, content):
        self.turns.append({"role": role, "content": content})
        self._compress_if_needed()

    def _compress_if_needed(self):
        total = sum(count_tokens(t["content"]) for t in self.turns)
        if total <= self.max_history_tokens:
            return

        while total > self.max_history_tokens and len(self.turns) > 4:
            old_turns = self.turns[:2]
            summary = self._summarize_turns(old_turns)
            self.summaries.append(summary)
            self.turns = self.turns[2:]
            total = sum(count_tokens(t["content"]) for t in self.turns)

    def _summarize_turns(self, turns):
        parts = []
        for t in turns:
            content = t["content"]
            if len(content) > 100:
                content = content[:100] + "..."
            parts.append(f"{t['role']}: {content}")
        return "Previous: " + " | ".join(parts)

    def get_context(self):
        parts = []
        if self.summaries:
            parts.append("[Conversation Summary]")
            for s in self.summaries:
                parts.append(s)
        parts.append("[Recent Conversation]")
        for t in self.turns:
            parts.append(f"{t['role']}: {t['content']}")
        return "\n".join(parts)

    def token_count(self):
        return count_tokens(self.get_context())
```

### Bước 5. Chọn công cụ động

Phân loại ý định rồi lọc registry.

```python
TOOL_REGISTRY = {
    "read_file": {
        "description": "Read contents of a file",
        "tokens": 120,
        "categories": ["code", "files"],
    },
    "write_file": {
        "description": "Write content to a file",
        "tokens": 150,
        "categories": ["code", "files"],
    },
    "search_code": {
        "description": "Search for patterns in codebase",
        "tokens": 130,
        "categories": ["code"],
    },
    "run_command": {
        "description": "Execute a shell command",
        "tokens": 140,
        "categories": ["code", "system"],
    },
    "create_calendar_event": {
        "description": "Create a new calendar event",
        "tokens": 180,
        "categories": ["calendar"],
    },
    "list_emails": {
        "description": "List recent emails",
        "tokens": 160,
        "categories": ["email"],
    },
    "send_email": {
        "description": "Send an email message",
        "tokens": 200,
        "categories": ["email"],
    },
    "web_search": {
        "description": "Search the web for information",
        "tokens": 140,
        "categories": ["research"],
    },
    "query_database": {
        "description": "Run a SQL query on the database",
        "tokens": 170,
        "categories": ["code", "data"],
    },
    "generate_chart": {
        "description": "Generate a chart from data",
        "tokens": 190,
        "categories": ["data", "visualization"],
    },
}

def classify_intent(query):
    query_lower = query.lower()

    intent_keywords = {
        "code": ["code", "function", "bug", "error", "file", "implement", "refactor", "debug", "test"],
        "calendar": ["meeting", "schedule", "calendar", "appointment", "event"],
        "email": ["email", "mail", "send", "inbox", "message"],
        "research": ["search", "find", "what is", "how does", "explain", "look up"],
        "data": ["data", "query", "database", "chart", "graph", "analytics", "sql"],
    }

    scores = {}
    for intent, keywords in intent_keywords.items():
        score = sum(1 for kw in keywords if kw in query_lower)
        if score > 0:
            scores[intent] = score

    if not scores:
        return ["code"]

    max_score = max(scores.values())
    return [intent for intent, score in scores.items() if score >= max_score * 0.5]

def select_tools(query, token_budget=2000):
    intents = classify_intent(query)
    relevant = {}
    total_tokens = 0

    for name, tool in TOOL_REGISTRY.items():
        if any(cat in intents for cat in tool["categories"]):
            if total_tokens + tool["tokens"] <= token_budget:
                relevant[name] = tool
                total_tokens += tool["tokens"]

    return relevant, total_tokens
```

### Bước 6. Ghép pipeline

Từ truy vấn, phân bổ và lắp toàn bộ ngữ cảnh.

```python
class ContextEngine:
    def __init__(self, max_tokens=128000, generation_reserve=4000):
        self.budget = ContextBudget(max_tokens, generation_reserve)
        self.conversation = ConversationManager(max_history_tokens=5000)
        self.system_prompt = (
            "You are a helpful AI assistant. You have access to tools for "
            "code editing, file management, web search, and data analysis. "
            "Use the appropriate tools for each task. Be concise and accurate."
        )
        self.knowledge_base = [
            "Python 3.12 introduced type parameter syntax for generic classes using bracket notation.",
            "The project uses PostgreSQL 16 with pgvector for embedding storage.",
            "Authentication is handled by Supabase Auth with JWT tokens.",
            "The frontend is built with Next.js 15 using the App Router.",
            "API rate limits are set to 100 requests per minute per user.",
            "The deployment pipeline uses GitHub Actions with Docker multi-stage builds.",
            "Test coverage must be above 80% for all new modules.",
            "The codebase follows the repository pattern for data access.",
        ]

    def assemble(self, query):
        self.budget = ContextBudget(self.budget.max_tokens, self.budget.generation_reserve)

        system_content, _ = self.budget.allocate("system_prompt", self.system_prompt, max_tokens=1000)

        tools, tool_tokens = select_tools(query, token_budget=2000)
        tool_text = json.dumps(list(tools.keys()))
        tool_content, _ = self.budget.allocate("tools", tool_text, max_tokens=2000)

        relevance = score_relevance(query, self.knowledge_base)
        threshold = 0.1
        relevant_docs = [
            doc for doc, score in zip(self.knowledge_base, relevance)
            if score >= threshold
        ]

        if relevant_docs:
            doc_scores = [s for s in relevance if s >= threshold]
            reordered = reorder_lost_in_middle(relevant_docs, doc_scores)
            doc_text = "\n".join(reordered)
            doc_content, _ = self.budget.allocate("retrieved_context", doc_text, max_tokens=3000)

        history_text = self.conversation.get_context()
        if history_text.strip():
            history_content, _ = self.budget.allocate("conversation_history", history_text, max_tokens=5000)

        query_content, _ = self.budget.allocate("user_query", query, max_tokens=500)

        return self.budget

    def chat(self, query):
        self.conversation.add_turn("user", query)
        budget = self.assemble(query)
        response = f"[Response to: {query[:50]}...]"
        self.conversation.add_turn("assistant", response)
        return budget


def run_demo():
    print("=" * 60)
    print("  Context Engineering Pipeline Demo")
    print("=" * 60)

    engine = ContextEngine(max_tokens=128000, generation_reserve=4000)

    print("\n--- Query 1: Code task ---")
    budget = engine.chat("Fix the bug in the authentication module where JWT tokens expire too early")
    print(budget.report())

    print("\n--- Query 2: Research task ---")
    budget = engine.chat("What is the best approach for implementing vector search in PostgreSQL?")
    print(budget.report())

    print("\n--- Query 3: After conversation history builds up ---")
    for i in range(8):
        engine.conversation.add_turn("user", f"Follow-up question number {i+1} about the implementation details of the system")
        engine.conversation.add_turn("assistant", f"Here is the response to follow-up {i+1} with technical details about the architecture")

    budget = engine.chat("Now implement the changes we discussed")
    print(budget.report())

    print("\n--- Tool Selection Examples ---")
    test_queries = [
        "Fix the bug in auth.py",
        "Schedule a meeting with the team for Tuesday",
        "Show me the database query performance stats",
        "Search for best practices on error handling",
    ]

    for q in test_queries:
        tools, tokens = select_tools(q)
        intents = classify_intent(q)
        print(f"\n  Query: {q}")
        print(f"  Intents: {intents}")
        print(f"  Tools: {list(tools.keys())} ({tokens} tokens)")

    print("\n--- Lost-in-the-Middle Reordering ---")
    docs = ["Doc A (most relevant)", "Doc B (somewhat relevant)", "Doc C (least relevant)",
            "Doc D (relevant)", "Doc E (moderately relevant)"]
    scores = [0.95, 0.60, 0.20, 0.80, 0.50]
    reordered = reorder_lost_in_middle(docs, scores)
    print(f"  Original order: {docs}")
    print(f"  Scores:         {scores}")
    print(f"  Reordered:      {reordered}")
    print(f"  (Most relevant at start and end, least relevant in middle)")
```

## Đưa vào sử dụng

### Ngữ cảnh do bộ điều phối quản lý

Claude Code minh họa cách chia lớp: chỉ dẫn và công cụ khoảng 6K token theo ước lượng của bài, đưa nội dung tệp đã mở và kết quả tìm kiếm vào theo nhu cầu, tóm tắt lượt cũ, và giữ thông tin nhiều phiên trong `CLAUDE.md`. Chỉ nạp tệp liên quan trong kho code.

### Nạp theo truy vấn

Cursor lập chỉ mục embedding của codebase. Khi nhập câu hỏi, nó tìm tệp và đoạn code tương tự rồi chỉ đưa phần liên quan vào cửa sổ. Kho 500.000 dòng có thể chỉ cần 5–10 đoạn phù hợp.

### Bộ nhớ dài hạn của trợ lý

ChatGPT Memory có thể nạp sự kiện hoặc ưu tiên đã lưu. Một câu ngắn “Người dùng thích Python” giúp giảm nhiều lượt nhắc lại qua các hội thoại.

### RAG như thiết kế ngữ cảnh

RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* tách, embed, truy xuất và xếp hạng lại để đưa đúng thông tin vào cửa sổ tại thời điểm hỏi. Nội dung cần cập nhật được lấy từ tài liệu liên quan thay vì phải huấn luyện lại hay đưa hết vào system prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* cố định.

## Đóng gói sản phẩm

`outputs/prompt-context-optimizer.md` nhận system prompt, số công cụ, lịch sử trung bình và cách truy xuất, rồi tìm token lãng phí và đề xuất tối ưu. `outputs/skill-context-engineering.md` hướng dẫn chọn pipeline theo tác vụ, cửa sổ và ngân sách độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*.

**Mẫu thực hành kèm theo**

- [prompt-context-optimizer.md](/api/resources/ai-engineering/llm-engineering/context-engineering/outputs/prompt-context-optimizer.md) — Đưa trần cửa sổ, system prompt, số công cụ, lịch sử và cấu hình truy xuất. Báo token từng phần, phát hiện vùng vượt ngân sách, phần tĩnh, lịch cũ, đoạn yếu hoặc trùng. Đề xuất thay đổi có thứ tự và tính số token tiết kiệm cùng cách kiểm chứng.
- [skill-context-engineering.md](/api/resources/ai-engineering/llm-engineering/context-engineering/outputs/skill-context-engineering.md) — Chọn ngân sách đầu vào và đầu ra trước, giữ nguyên văn vài lượt gần, nén lượt cũ và nạp bộ nhớ dài hạn hoặc tình tiết theo nhu cầu. Gắn lọc công cụ theo ý định, lọc trùng tài liệu, đặt chỉ dẫn ở đầu và bằng chứng sát câu hỏi.

## Bài tập

1. Thêm bộ phát hiện lãng phí vào `ContextBudget`. Gắn cờ thành phần dùng trên 30% và đề xuất cách nén tương ứng như tóm tắt, lọc công cụ, xếp hạng lại tài liệu.
2. Khử trùng lặp theo nghĩa. Hai tài liệu tương tự trên 80% theo độ giao từ hoặc cosine thì giữ bản có điểm cao. Đo token thu hồi.
3. Phát lại transcript qua `ContextEngine`. Vẽ token từng thành phần theo lượt và tìm lượt bắt đầu nén.
4. Chấm độ liên quan công cụ, xếp giảm dần rồi thêm cho đến hết ngân sách. So kết quả khi có 5, 10, 20 và 50 công cụ.
5. Trên 20 tài liệu, so cắt, tóm tắt và trích câu quan trọng. Đo tỷ lệ nén và xem bản nén có còn đủ dữ liệu trả lời không.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Cửa sổ ngữ cảnh | Lượng mô hình đọc được | Giới hạn đầu vào và đầu ra theo mô hình, chẳng hạn 400K, 200K hoặc 2M trong ví dụ |
| Context engineering | Thiết kế ngữ cảnh | Chọn, nén, ưu tiên, sắp thứ tự, quản lý công cụ và bộ nhớ |
| Lost-in-the-middle | Bỏ sót phần giữa | Bằng chứng giữa ngữ cảnh dài thường được truy xuất kém hơn |
| Token budget | Ngân sách token | Chia dung lượng cho từng thành phần và đầu ra |
| Dynamic context | Nạp theo nhu cầu | Lắp ngữ cảnh khác nhau theo ý định và kết quả truy xuất |
| History summarization | Tóm tắt hội thoại | Thay các lượt nguyên văn bằng tóm tắt ý chính |
| Tool pruning | Lọc công cụ | Chỉ đưa định nghĩa công cụ phù hợp với truy vấn |
| Long-term memory | Nhớ qua phiên | Sự kiện và ưu tiên lưu bên ngoài |
| Episodic memory | Nhớ tương tác cụ thể | Lưu embedding của tương tác và lấy khi liên quan |
| Generation budget | Chỗ để trả lời | Dung lượng dành cho token đầu ra |

## Đọc thêm

- [Liu et al., 2023 -- "Lost in the Middle: How Language Models Use Long Contexts"](https://arxiv.org/abs/2307.03172) — nghiên cứu độ nhạy theo vị trí bằng chứng.
- [Anthropic's Contextual Retrieval blog post](https://www.anthropic.com/news/contextual-retrieval) — truy xuất có ngữ cảnh, mức giảm lỗi 49% trong thử nghiệm được dẫn.
- [Simon Willison's "Context Engineering"](https://simonwillison.net/2025/Jun/27/context-engineering/) — phân biệt thiết kế prompt và thiết kế ngữ cảnh.
- [LangChain documentation on RAG](https://python.langchain.com/docs/tutorials/rag/) — RAG thực hành.
- [Greg Kamradt's Needle in a Haystack test](https://github.com/gkamradt/LLMTest_NeedleInAHaystack) — benchmark kim trong đống cỏ.
- [Pope et al., "Efficiently Scaling Transformer Inference" (2022)](https://arxiv.org/abs/2211.05102) — ảnh hưởng chiều dài lên bộ nhớ, KV cache, MQA và GQA.
- [Agrawal et al., "SARATHI: Efficient LLM Inference by Piggybacking Decodes with Chunked Prefills" (2023)](https://arxiv.org/abs/2308.16369) — prefill, decode và quan hệ giữa TTFT với TPOT.
- [Ainslie et al., "GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints" (EMNLP 2023)](https://arxiv.org/abs/2305.13245) — GQA giảm bộ nhớ KV, ví dụ 8× theo cấu hình bài báo.

---

[← Bài trước](/topics/ai-engineering/sections/llm-engineering/lessons/embeddings) · [Mục lục Phase 11](/topics/ai-engineering/sections/llm-engineering) · [Bài sau →](/topics/ai-engineering/sections/llm-engineering/lessons/rag)
