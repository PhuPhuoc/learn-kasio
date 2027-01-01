---
schema: 1
id: caching-cost
legacyId: phase-11-llm-engineering/11-caching-cost
title: Cache, giới hạn tốc độ và tối ưu chi phí
order: 11
numLabel: "11"
durationMin: 45
type: Thực hành xây dựng
language: Python
prereq: Bài 09
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/11-llm-engineering/11-caching-cost/docs/en.md
---

**Code và kiểm thử kèm bài.** [caching_cost.py](/api/resources/ai-engineering/llm-engineering/caching-cost/code/caching_cost.py)

> Một lần gọi GPT-4o có thể chỉ tốn một phần cent. Mười nghìn người gọi mười lần mỗi ngày tạo hóa đơn 250 USD/ngày riêng cho đầu vào trong ví dụ. Hãy đo chi phí như một phần của thiết kế API.

**Liên quan:** Bài này xử lý cache ứng dụng, khóa chính xác, cache ngữ nghĩa và định tuyến. [Bài 15](/topics/ai-engineering/sections/llm-engineering/lessons/prompt-caching) xử lý cache prefix phía nhà cung cấp. Bản gốc nêu phạm vi giảm 50–95% khi kết hợp trong các workload phù hợp.

## Mục tiêu học tập

- Dùng cache ngữ nghĩa để trả truy vấn lặp hoặc diễn đạt khác của cùng ý.
- Tính chi phí mỗi yêu cầu, giới hạn theo token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và đặt cảnh báo.
- Kết hợp nén prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, định tuyến model và cache phản hồi.
- Chọn cache chính xác, cache ngữ nghĩa hay cache prefix cho từng kiểu yêu cầu.

## Bài toán

Chatbot RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* chạy tốt cho đến khi thấy hóa đơn. Bảng giá minh họa theo USD/triệu token vào–ra là GPT-5 1,25/10, Claude Opus 4.7 5/25, Gemini 3.1 Pro 2/12 cho prompt tới 200K, GPT-5-mini 0,25/2, GPT-4o 2,50/10. Đối chiếu bảng giá nhà cung cấp trước khi lập ngân sách thực.

Với 10.000 người dùng hoạt động/ngày, 10 truy vấn/người, 1.000 token vào và 500 token ra mỗi lần:

- Đầu vào: 10.000 × 10 × 1.000 / 1.000.000 × 2,50 = **250 USD/ngày**.
- Đầu ra: 10.000 × 10 × 500 / 1.000.000 × 10 = **500 USD/ngày**.
- Mỗi 30 ngày: **22.500 USD** cho LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*. Khi cộng embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*, vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* DB và hạ tầng, ví dụ tiến tới 30.000 USD/tháng.

Khoảng 40–60% truy vấn của workload minh họa là diễn đạt lại câu cũ. System prompt lặp nguyên văn, và tài liệu RAG cũng lặp với cùng chủ đề. Đây là phần tính toán có thể tái sử dụng.

## Khái niệm

### Chi phí của một lần gọi

```mermaid
flowchart TD
    A["System prompt: 500–2.000"] --> T["Token đầu vào"]
    B["Tài liệu: 500–4.000"] --> T
    C["Tin nhắn: 50–500"] --> T
    T --> M["Model sinh đầu ra"]
    T --> I["Giá đầu vào: 2,50 USD/triệu"]
    M --> O["Giá đầu ra: 10 USD/triệu"]
    I --> X["Tổng tiền mỗi lượt"]
    O --> X
```

Đếm token system prompt, tài liệu truy xuất và thông điệp người dùng ở đầu vào, rồi tính đầu ra theo đơn giá model. Với GPT-4o giá trong bài, prefix 1.500 token gửi ở 100.000 lượt/ngày tốn 375 USD/ngày, hay 11.250 USD/tháng. Mốc tương đương là 3.750 USD/triệu yêu cầu, sửa nhầm đơn vị 3,75 USD/triệu ở bản gốc.

### Cache phía nhà cung cấp

| Nhà cung cấp | Cơ chế | Khi hit | Khối tối thiểu minh họa | Thời hạn |
|---|---|---|---|---|
| Anthropic | `cache_control` | Giảm 90%, ghi đầu phụ phí 25% | 1.024 Sonnet/Opus, 2.048 Haiku | 5 phút, có lựa chọn 1 giờ với giá ghi cao hơn |
| OpenAI | Tự khớp prefix | Giảm 50% | 1.024 | Tối đa khoảng 1 giờ tùy điều kiện |
| Gemini | `CachedContent` | Giảm khoảng 75% phí đọc, còn phí lưu | 4.096 Flash, 32.768 Pro | Tùy TTL đặt lúc tạo |

Anthropic dùng `cache_control: {"type": "ephemeral"}`. Với 2.000 token giá chuẩn 0,005 USD, đọc ở mức 10% cho 0,0005 USD. Phép tính 0,000625 USD trong bản gốc dùng cả hệ số 1,25 vào lượt đọc, nên cho mức tiết kiệm minh họa 437,50 USD/100.000 yêu cầu. Khi lập dự toán, tính riêng ghi đầu, cache hit và cache miss theo bảng giá. OpenAI tự nhận prefix, đơn giản hơn về triển khai và có ít quyền điều khiển hơn.

### Cache ngữ nghĩa

“Chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* trả hàng thế nào?” và “Làm sao trả món hàng?” có thể cùng ý dù khác chuỗi. Embed query, tìm gần bằng cosine, trả phản hồi cũ nếu vượt ngưỡng 0,92–0,95 trong ví dụ.

```mermaid
flowchart TD
    Q["Embed câu hỏi"] --> C{"Đủ gần và đúng phạm vi?"}
    C -->|Hit| H["Lấy phản hồi đã lưu"]
    C -->|Miss| M["Gọi mô hình"]
    M --> S["Lưu kèm vector"]
    S --> R["Trả kết quả"]
    H --> R
```

text-embedding-3-small có giá minh họa 0,02 USD/triệu token. Chi phí kiểm tra thường nhỏ so với một lượt LLM. Khóa hoặc bộ lọc cache phải mang phạm vi người dùng, quyền và phiên bản nguồn khi kết quả phụ thuộc các yếu tố này.

### Cache chính xác

Băm toàn bộ cấu hình ảnh hưởng đầu ra như model, thông điệp, tool schema, temperature, và dùng làm khóa. Phù hợp cho phép tính ổn định hay yêu cầu lặp, chẳng hạn system prompt cố định, function calling cùng schema và xử lý batch *(chú thích: nhóm mẫu xử lý cùng lúc)* lặp tài liệu. Bài dùng temperature 0 làm mốc khi mong kết quả ổn định.

### Giới hạn tốc độ và ngân sách

Token bucket cấp dung lượng N, nạp lại R token/giây, trừ theo yêu cầu. Khi thiếu token, từ chối hoặc xếp hàng theo thiết kế. Có thể cho phép đột biến ngắn đến N mà vẫn giữ tốc độ trung bình. Thêm quota ngày/tháng theo gói.

| Gói | Token/ngày | Yêu cầu/phút | Model |
|---|---:|---:|---|
| Free | 50.000 | 10 | GPT-4o-mini |
| Pro | 500.000 | 60 | GPT-4o, Claude Sonnet |
| Enterprise | 5.000.000 | 300 | Tất cả theo hợp đồng |

### Định tuyến model

Câu hỏi giờ mở cửa có thể trả tốt bằng GPT-4o-mini (mốc 0,60 USD/triệu token ra) hoặc Claude Haiku (1,25). Bộ phân loại chuyển FAQ sang model rẻ, tóm tắt hoặc phân tích vừa sang nhóm trung bình, suy luận và code khó sang nhóm mạnh. Bài nêu mức tiết kiệm 40–70% ở tầng model cho cấu hình đủ tốt.

```mermaid
flowchart TD
    Q["Câu hỏi"] --> C{"Mức phức tạp?"}
    C -->|Đơn giản| S["GPT-4o-mini: FAQ và tra cứu"]
    C -->|Vừa| M["Claude Sonnet: tóm tắt và phân tích"]
    C -->|Khó| L["GPT-4o hoặc Opus: suy luận và code"]
    S --> R["Theo dõi chất lượng và chi phí"]
    M --> R
    L --> R
```

### Đo chi phí

Mỗi lần gọi ghi thời gian, model, token vào/ra, độ trễ, tiền, định danh người dùng phù hợp với chính sách log, trạng thái cache và nhóm yêu cầu. Số liệu cho biết tính năng và loại traffic nào tạo chi phí, cache có tác dụng ở đâu.

### Batch bất đồng bộ

Giá minh họa OpenAI Batch API giảm 50%. Một batch tới 50.000 yêu cầu có cửa sổ hoàn tất 24 giờ. Dùng cho xử lý tài liệu ban đêm, phân loại, eval hoặc làm giàu dữ liệu. Truy vấn tương tác cần luồng độ trễ thấp hơn.

### Cảnh báo và circuit breaker

1. **70%.** Báo cảnh báo ngân sách.
2. **85%.** Giới hạn còn các mô hình rẻ.
3. **95%.** Chỉ phục vụ câu trả lời hợp lệ đã cache và từ chối yêu cầu mới cần sinh.

### Các lớp tối ưu

| Lớp | Kỹ thuật | Mức tiết kiệm minh họa | Công sức |
|---:|---|---|---|
| 1 | Cache phía provider | 30–50% | Thấp |
| 2 | Cache chính xác | 10–20% | Thấp |
| 3 | Cache ngữ nghĩa | 15–30% | Vừa |
| 4 | Định tuyến model | 40–70% | Vừa |
| 5 | Rate limiting | Bảo vệ ngân sách | Thấp |
| 6 | Nén prompt | 10–30% | Vừa |
| 7 | Batch | 50% trên phần phù hợp | Thấp |

Mỗi mức áp dụng lên lưu lượng còn lại, không cộng thẳng phần trăm. Ví dụ RAG áp dụng lớp 1–5 giảm từ 22.500 còn 4.000–6.000 USD/tháng.

### Số liệu trước và sau

| Chỉ số | Trước | Sau | Thay đổi |
|---|---:|---:|---:|
| LLM mỗi tháng | 22.500 USD | 5.200 USD | −77% |
| Chi phí/yêu cầu | 0,0075 USD | 0,0017 USD | −77% |
| Hit rate | 0% | 52% | — |
| Chuyển tới model mini | 0% | 65% | — |
| Độ trễ p95 | 2.800 ms | 900 ms, hit 50 ms | −68% |
| Embedding/tháng | 0 | 180 USD | Chi phí mới |
| Tổng/tháng | 22.500 USD | 5.380 USD | −76% |

Chi phí embedding nhỏ so với mức tiết kiệm. Thời gian hòa vốn tùy tốc độ trúng cache và phần chi phí thực sự tránh được.

![Hai cách hỏi cùng ý có thể dùng một đáp án](assets/semantic-cache.png)

*Hai cách hỏi cùng ý có thể dùng một đáp án*

## Tự xây dựng

### Bước 1. Bộ tính chi phí

```python
import hashlib
import time
import json
import math
from dataclasses import dataclass, field


MODEL_PRICING = {
    "gpt-4o": {"input": 2.50, "output": 10.00, "cached_input": 1.25},
    "gpt-4o-mini": {"input": 0.15, "output": 0.60, "cached_input": 0.075},
    "gpt-4.1": {"input": 2.00, "output": 8.00, "cached_input": 0.50},
    "gpt-4.1-mini": {"input": 0.40, "output": 1.60, "cached_input": 0.10},
    "gpt-4.1-nano": {"input": 0.10, "output": 0.40, "cached_input": 0.025},
    "o3": {"input": 2.00, "output": 8.00, "cached_input": 0.50},
    "o3-mini": {"input": 1.10, "output": 4.40, "cached_input": 0.55},
    "o4-mini": {"input": 1.10, "output": 4.40, "cached_input": 0.275},
    "claude-opus-4": {"input": 15.00, "output": 75.00, "cached_input": 1.50},
    "claude-sonnet-4": {"input": 3.00, "output": 15.00, "cached_input": 0.30},
    "claude-haiku-3.5": {"input": 0.80, "output": 4.00, "cached_input": 0.08},
    "gemini-2.5-pro": {"input": 1.25, "output": 10.00, "cached_input": 0.3125},
    "gemini-2.5-flash": {"input": 0.15, "output": 0.60, "cached_input": 0.0375},
}


def calculate_cost(model, input_tokens, output_tokens, cached_input_tokens=0):
    if model not in MODEL_PRICING:
        return {"error": f"Unknown model: {model}"}
    pricing = MODEL_PRICING[model]
    non_cached = input_tokens - cached_input_tokens
    input_cost = (non_cached / 1_000_000) * pricing["input"]
    cached_cost = (cached_input_tokens / 1_000_000) * pricing["cached_input"]
    output_cost = (output_tokens / 1_000_000) * pricing["output"]
    total = input_cost + cached_cost + output_cost
    return {
        "model": model,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "cached_input_tokens": cached_input_tokens,
        "input_cost": round(input_cost, 6),
        "cached_input_cost": round(cached_cost, 6),
        "output_cost": round(output_cost, 6),
        "total_cost": round(total, 6),
    }
```

### Bước 2. Cache chính xác

```python
class ExactCache:
    def __init__(self, max_size=1000, ttl_seconds=3600):
        self.cache = {}
        self.max_size = max_size
        self.ttl = ttl_seconds
        self.hits = 0
        self.misses = 0

    def _hash(self, model, messages, temperature):
        key_data = json.dumps({"model": model, "messages": messages, "temperature": temperature}, sort_keys=True)
        return hashlib.sha256(key_data.encode()).hexdigest()

    def get(self, model, messages, temperature=0.0):
        if temperature > 0:
            self.misses += 1
            return None
        key = self._hash(model, messages, temperature)
        if key in self.cache:
            entry = self.cache[key]
            if time.time() - entry["timestamp"] < self.ttl:
                self.hits += 1
                entry["access_count"] += 1
                return entry["response"]
            del self.cache[key]
        self.misses += 1
        return None

    def put(self, model, messages, temperature, response):
        if temperature > 0:
            return
        if len(self.cache) >= self.max_size:
            oldest_key = min(self.cache, key=lambda k: self.cache[k]["timestamp"])
            del self.cache[oldest_key]
        key = self._hash(model, messages, temperature)
        self.cache[key] = {
            "response": response,
            "timestamp": time.time(),
            "access_count": 1,
        }

    def stats(self):
        total = self.hits + self.misses
        return {
            "hits": self.hits,
            "misses": self.misses,
            "hit_rate": round(self.hits / total, 4) if total > 0 else 0,
            "cache_size": len(self.cache),
        }
```

### Bước 3. Cache ngữ nghĩa

```python
def simple_embed(text):
    words = text.lower().split()
    vocab = {}
    for w in words:
        vocab[w] = vocab.get(w, 0) + 1
    norm = math.sqrt(sum(v * v for v in vocab.values()))
    if norm == 0:
        return {}
    return {k: v / norm for k, v in vocab.items()}


def cosine_similarity(a, b):
    if not a or not b:
        return 0.0
    all_keys = set(a) | set(b)
    dot = sum(a.get(k, 0) * b.get(k, 0) for k in all_keys)
    return dot


class SemanticCache:
    def __init__(self, similarity_threshold=0.85, max_size=500, ttl_seconds=3600):
        self.entries = []
        self.threshold = similarity_threshold
        self.max_size = max_size
        self.ttl = ttl_seconds
        self.hits = 0
        self.misses = 0

    def get(self, query):
        query_embedding = simple_embed(query)
        now = time.time()
        best_match = None
        best_sim = 0.0
        for entry in self.entries:
            if now - entry["timestamp"] > self.ttl:
                continue
            sim = cosine_similarity(query_embedding, entry["embedding"])
            if sim > best_sim:
                best_sim = sim
                best_match = entry
        if best_match and best_sim >= self.threshold:
            self.hits += 1
            best_match["access_count"] += 1
            return {"response": best_match["response"], "similarity": round(best_sim, 4), "original_query": best_match["query"]}
        self.misses += 1
        return None

    def put(self, query, response):
        if len(self.entries) >= self.max_size:
            self.entries.sort(key=lambda e: e["timestamp"])
            self.entries.pop(0)
        self.entries.append({
            "query": query,
            "embedding": simple_embed(query),
            "response": response,
            "timestamp": time.time(),
            "access_count": 1,
        })

    def stats(self):
        total = self.hits + self.misses
        return {
            "hits": self.hits,
            "misses": self.misses,
            "hit_rate": round(self.hits / total, 4) if total > 0 else 0,
            "cache_size": len(self.entries),
        }
```

### Bước 4. Rate limiter

```python
class TokenBucketRateLimiter:
    def __init__(self):
        self.buckets = {}
        self.tiers = {
            "free": {"capacity": 50_000, "refill_rate": 500, "max_requests_per_min": 10},
            "pro": {"capacity": 500_000, "refill_rate": 5_000, "max_requests_per_min": 60},
            "enterprise": {"capacity": 5_000_000, "refill_rate": 50_000, "max_requests_per_min": 300},
        }

    def _get_bucket(self, user_id, tier="free"):
        if user_id not in self.buckets:
            tier_config = self.tiers.get(tier, self.tiers["free"])
            self.buckets[user_id] = {
                "tokens": tier_config["capacity"],
                "capacity": tier_config["capacity"],
                "refill_rate": tier_config["refill_rate"],
                "last_refill": time.time(),
                "request_timestamps": [],
                "max_rpm": tier_config["max_requests_per_min"],
                "tier": tier,
                "total_tokens_used": 0,
            }
        return self.buckets[user_id]

    def _refill(self, bucket):
        now = time.time()
        elapsed = now - bucket["last_refill"]
        refill = int(elapsed * bucket["refill_rate"])
        if refill > 0:
            bucket["tokens"] = min(bucket["capacity"], bucket["tokens"] + refill)
            bucket["last_refill"] = now

    def check(self, user_id, tokens_needed, tier="free"):
        bucket = self._get_bucket(user_id, tier)
        self._refill(bucket)
        now = time.time()
        bucket["request_timestamps"] = [t for t in bucket["request_timestamps"] if now - t < 60]
        if len(bucket["request_timestamps"]) >= bucket["max_rpm"]:
            return {"allowed": False, "reason": "rate_limit", "retry_after_seconds": 60 - (now - bucket["request_timestamps"][0])}
        if bucket["tokens"] < tokens_needed:
            deficit = tokens_needed - bucket["tokens"]
            wait = deficit / bucket["refill_rate"]
            return {"allowed": False, "reason": "token_limit", "tokens_available": bucket["tokens"], "retry_after_seconds": round(wait, 1)}
        return {"allowed": True, "tokens_available": bucket["tokens"]}

    def consume(self, user_id, tokens_used, tier="free"):
        bucket = self._get_bucket(user_id, tier)
        bucket["tokens"] -= tokens_used
        bucket["request_timestamps"].append(time.time())
        bucket["total_tokens_used"] += tokens_used

    def get_usage(self, user_id):
        if user_id not in self.buckets:
            return {"error": "User not found"}
        b = self.buckets[user_id]
        return {
            "user_id": user_id,
            "tier": b["tier"],
            "tokens_remaining": b["tokens"],
            "capacity": b["capacity"],
            "total_tokens_used": b["total_tokens_used"],
            "utilization": round(b["total_tokens_used"] / b["capacity"], 4) if b["capacity"] else 0,
        }
```

### Bước 5. Theo dõi chi phí

```python
class CostTracker:
    def __init__(self, monthly_budget=1000.0):
        self.logs = []
        self.monthly_budget = monthly_budget
        self.alerts = []

    def log_call(self, model, input_tokens, output_tokens, cached_input_tokens=0, latency_ms=0, user_id="anonymous", cache_status="miss"):
        cost = calculate_cost(model, input_tokens, output_tokens, cached_input_tokens)
        entry = {
            "timestamp": time.time(),
            "model": model,
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
            "cached_input_tokens": cached_input_tokens,
            "latency_ms": latency_ms,
            "cost": cost["total_cost"],
            "user_id": user_id,
            "cache_status": cache_status,
        }
        self.logs.append(entry)
        self._check_budget()
        return entry

    def _check_budget(self):
        total = self.total_cost()
        pct = total / self.monthly_budget if self.monthly_budget > 0 else 0
        if pct >= 0.95 and not any(a["level"] == "stop" for a in self.alerts):
            self.alerts.append({"level": "stop", "message": f"Budget 95% consumed: ${total:.2f}/${self.monthly_budget:.2f}", "timestamp": time.time()})
        elif pct >= 0.85 and not any(a["level"] == "throttle" for a in self.alerts):
            self.alerts.append({"level": "throttle", "message": f"Budget 85% consumed: ${total:.2f}/${self.monthly_budget:.2f}", "timestamp": time.time()})
        elif pct >= 0.70 and not any(a["level"] == "warning" for a in self.alerts):
            self.alerts.append({"level": "warning", "message": f"Budget 70% consumed: ${total:.2f}/${self.monthly_budget:.2f}", "timestamp": time.time()})

    def total_cost(self):
        return round(sum(e["cost"] for e in self.logs), 6)

    def cost_by_model(self):
        by_model = {}
        for e in self.logs:
            m = e["model"]
            if m not in by_model:
                by_model[m] = {"calls": 0, "cost": 0, "input_tokens": 0, "output_tokens": 0}
            by_model[m]["calls"] += 1
            by_model[m]["cost"] = round(by_model[m]["cost"] + e["cost"], 6)
            by_model[m]["input_tokens"] += e["input_tokens"]
            by_model[m]["output_tokens"] += e["output_tokens"]
        return by_model

    def cache_savings(self):
        cache_hits = [e for e in self.logs if e["cache_status"] == "hit"]
        if not cache_hits:
            return {"saved": 0, "cache_hits": 0}
        saved = 0
        for e in cache_hits:
            full_cost = calculate_cost(e["model"], e["input_tokens"], e["output_tokens"])
            saved += full_cost["total_cost"]
        return {"saved": round(saved, 4), "cache_hits": len(cache_hits)}

    def summary(self):
        if not self.logs:
            return {"total_calls": 0, "total_cost": 0}
        total_latency = sum(e["latency_ms"] for e in self.logs)
        cache_hits = sum(1 for e in self.logs if e["cache_status"] == "hit")
        return {
            "total_calls": len(self.logs),
            "total_cost": self.total_cost(),
            "avg_cost_per_call": round(self.total_cost() / len(self.logs), 6),
            "avg_latency_ms": round(total_latency / len(self.logs), 1),
            "cache_hit_rate": round(cache_hits / len(self.logs), 4),
            "cost_by_model": self.cost_by_model(),
            "cache_savings": self.cache_savings(),
            "budget_remaining": round(self.monthly_budget - self.total_cost(), 2),
            "budget_utilization": round(self.total_cost() / self.monthly_budget, 4) if self.monthly_budget > 0 else 0,
            "alerts": self.alerts,
        }
```

### Bước 6. Định tuyến mô hình

```python
SIMPLE_KEYWORDS = ["what time", "hours", "address", "phone", "price", "return policy", "hello", "hi", "thanks", "yes", "no"]
COMPLEX_KEYWORDS = ["analyze", "compare", "explain why", "write code", "debug", "architect", "design", "trade-off", "evaluate"]


def classify_complexity(query):
    q = query.lower()
    if len(q.split()) <= 5 or any(kw in q for kw in SIMPLE_KEYWORDS):
        return "simple"
    if any(kw in q for kw in COMPLEX_KEYWORDS):
        return "complex"
    return "medium"


def route_model(query, tier="pro"):
    complexity = classify_complexity(query)
    routing_table = {
        "simple": {"free": "gpt-4.1-nano", "pro": "gpt-4o-mini", "enterprise": "gpt-4o-mini"},
        "medium": {"free": "gpt-4o-mini", "pro": "claude-sonnet-4", "enterprise": "claude-sonnet-4"},
        "complex": {"free": "gpt-4o-mini", "pro": "gpt-4o", "enterprise": "claude-opus-4"},
    }
    model = routing_table[complexity].get(tier, "gpt-4o-mini")
    return {"query": query, "complexity": complexity, "model": model, "tier": tier}
```

### Bước 7. Chạy demo

```python
def simulate_llm_call(model, query):
    input_tokens = len(query.split()) * 4 + 500
    output_tokens = 150 + (len(query.split()) * 2)
    latency = 200 + (output_tokens * 2)
    return {
        "model": model,
        "response": f"[Simulated {model} response to: {query[:50]}...]",
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "latency_ms": latency,
    }


def run_demo():
    print("=" * 60)
    print("  Caching, Rate Limiting & Cost Optimization Demo")
    print("=" * 60)

    print("\n--- Model Pricing ---")
    for model, pricing in list(MODEL_PRICING.items())[:6]:
        cost_1k = calculate_cost(model, 1000, 500)
        print(f"  {model}: ${cost_1k['total_cost']:.6f} per 1K in + 500 out")

    print("\n--- Cost Comparison: 100K Requests ---")
    for model in ["gpt-4o", "gpt-4o-mini", "claude-sonnet-4", "claude-haiku-3.5"]:
        cost = calculate_cost(model, 1000 * 100_000, 500 * 100_000)
        print(f"  {model}: ${cost['total_cost']:.2f}")

    print("\n--- Anthropic Cache Savings ---")
    no_cache = calculate_cost("claude-sonnet-4", 2000, 500, 0)
    with_cache = calculate_cost("claude-sonnet-4", 2000, 500, 1500)
    saving = no_cache["total_cost"] - with_cache["total_cost"]
    print(f"  Without cache: ${no_cache['total_cost']:.6f}")
    print(f"  With 1500 cached tokens: ${with_cache['total_cost']:.6f}")
    print(f"  Savings per call: ${saving:.6f} ({saving/no_cache['total_cost']*100:.1f}%)")

    exact_cache = ExactCache(max_size=100, ttl_seconds=300)
    semantic_cache = SemanticCache(similarity_threshold=0.75, max_size=100)
    rate_limiter = TokenBucketRateLimiter()
    tracker = CostTracker(monthly_budget=100.0)

    print("\n--- Exact Cache ---")
    messages_1 = [{"role": "user", "content": "What is the return policy?"}]
    result = exact_cache.get("gpt-4o-mini", messages_1, 0.0)
    print(f"  First lookup: {'HIT' if result else 'MISS'}")
    exact_cache.put("gpt-4o-mini", messages_1, 0.0, "You can return items within 30 days.")
    result = exact_cache.get("gpt-4o-mini", messages_1, 0.0)
    print(f"  Second lookup: {'HIT' if result else 'MISS'} -> {result}")
    result = exact_cache.get("gpt-4o-mini", messages_1, 0.7)
    print(f"  With temp=0.7: {'HIT' if result else 'MISS (non-deterministic, skip cache)'}")
    print(f"  Stats: {exact_cache.stats()}")

    print("\n--- Semantic Cache ---")
    test_queries = [
        ("What is the return policy?", "Items can be returned within 30 days with receipt."),
        ("How do I return an item?", None),
        ("What are your store hours?", "We are open 9am-9pm Monday through Saturday."),
        ("When does the store open?", None),
        ("Tell me about quantum computing", "Quantum computers use qubits..."),
        ("Explain quantum mechanics", None),
    ]
    for query, response in test_queries:
        cached = semantic_cache.get(query)
        if cached:
            print(f"  '{query[:40]}' -> CACHE HIT (sim={cached['similarity']}, original='{cached['original_query'][:40]}')")
        elif response:
            semantic_cache.put(query, response)
            print(f"  '{query[:40]}' -> MISS (stored)")
        else:
            print(f"  '{query[:40]}' -> MISS (no match)")
    print(f"  Stats: {semantic_cache.stats()}")

    print("\n--- Rate Limiting ---")
    for i in range(12):
        check = rate_limiter.check("user_1", 1000, "free")
        if check["allowed"]:
            rate_limiter.consume("user_1", 1000, "free")
        status = "OK" if check["allowed"] else f"BLOCKED ({check['reason']})"
        if i < 5 or not check["allowed"]:
            print(f"  Request {i+1}: {status}")
    print(f"  Usage: {rate_limiter.get_usage('user_1')}")

    print("\n--- Model Routing ---")
    routing_queries = [
        "What time do you close?",
        "Summarize this quarterly earnings report",
        "Analyze the trade-offs between microservices and monoliths",
        "Hello",
        "Write code for a binary search tree with deletion",
    ]
    for q in routing_queries:
        route = route_model(q, "pro")
        print(f"  '{q[:50]}' -> {route['model']} ({route['complexity']})")

    print("\n--- Full Pipeline: Before vs After Optimization ---")
    queries = [
        "What is the return policy?",
        "How do I return something?",
        "What are your hours?",
        "When do you open?",
        "Explain the difference between TCP and UDP",
        "Compare TCP vs UDP protocols",
        "Hello",
        "What is your phone number?",
        "Write a Python function to sort a list",
        "Analyze the pros and cons of serverless architecture",
    ]

    print("\n  [Before: no caching, single model (gpt-4o)]")
    tracker_before = CostTracker(monthly_budget=1000.0)
    for q in queries:
        result = simulate_llm_call("gpt-4o", q)
        tracker_before.log_call("gpt-4o", result["input_tokens"], result["output_tokens"], latency_ms=result["latency_ms"], cache_status="miss")
    before = tracker_before.summary()
    print(f"  Total cost: ${before['total_cost']:.6f}")
    print(f"  Avg cost/call: ${before['avg_cost_per_call']:.6f}")
    print(f"  Avg latency: {before['avg_latency_ms']}ms")

    print("\n  [After: caching + routing + rate limiting]")
    exact_c = ExactCache()
    semantic_c = SemanticCache(similarity_threshold=0.75)
    tracker_after = CostTracker(monthly_budget=1000.0)

    for q in queries:
        messages = [{"role": "user", "content": q}]
        cached = exact_c.get("gpt-4o", messages, 0.0)
        if cached:
            tracker_after.log_call("gpt-4o-mini", 0, 0, latency_ms=5, cache_status="hit")
            continue
        sem_cached = semantic_c.get(q)
        if sem_cached:
            tracker_after.log_call("gpt-4o-mini", 0, 0, latency_ms=15, cache_status="hit")
            continue
        route = route_model(q)
        result = simulate_llm_call(route["model"], q)
        tracker_after.log_call(route["model"], result["input_tokens"], result["output_tokens"], latency_ms=result["latency_ms"], cache_status="miss")
        exact_c.put(route["model"], messages, 0.0, result["response"])
        semantic_c.put(q, result["response"])

    after = tracker_after.summary()
    print(f"  Total cost: ${after['total_cost']:.6f}")
    print(f"  Avg cost/call: ${after['avg_cost_per_call']:.6f}")
    print(f"  Avg latency: {after['avg_latency_ms']}ms")
    print(f"  Cache hit rate: {after['cache_hit_rate']:.0%}")

    if before["total_cost"] > 0:
        savings_pct = (1 - after["total_cost"] / before["total_cost"]) * 100
        print(f"\n  SAVINGS: {savings_pct:.1f}% cost reduction")
        print(f"  Latency improvement: {(1 - after['avg_latency_ms'] / before['avg_latency_ms']) * 100:.1f}% faster")

    print("\n--- Budget Alerts Demo ---")
    alert_tracker = CostTracker(monthly_budget=0.01)
    for i in range(5):
        alert_tracker.log_call("gpt-4o", 5000, 2000, latency_ms=500)
    print(f"  Total spent: ${alert_tracker.total_cost():.6f} / ${alert_tracker.monthly_budget}")
    for alert in alert_tracker.alerts:
        print(f"  ALERT [{alert['level'].upper()}]: {alert['message']}")

    print("\n--- Cost Breakdown by Model ---")
    multi_tracker = CostTracker(monthly_budget=500.0)
    for _ in range(50):
        multi_tracker.log_call("gpt-4o-mini", 800, 200, latency_ms=150)
    for _ in range(30):
        multi_tracker.log_call("claude-sonnet-4", 1500, 500, latency_ms=400)
    for _ in range(10):
        multi_tracker.log_call("gpt-4o", 2000, 800, latency_ms=600)
    for _ in range(10):
        multi_tracker.log_call("claude-opus-4", 3000, 1000, latency_ms=1200)
    breakdown = multi_tracker.cost_by_model()
    for model, data in sorted(breakdown.items(), key=lambda x: x[1]["cost"], reverse=True):
        print(f"  {model}: {data['calls']} calls, ${data['cost']:.6f}, {data['input_tokens']:,} in / {data['output_tokens']:,} out")
    print(f"  Total: ${multi_tracker.total_cost():.6f}")

    print("\n" + "=" * 60)
    print("  Demo complete.")
    print("=" * 60)


if __name__ == "__main__":
    run_demo()
```

## Đưa vào sử dụng

### Anthropic prompt caching

```python
# import anthropic
#
# client = anthropic.Anthropic()
#
# response = client.messages.create(
#     model="claude-sonnet-5",
#     max_tokens=1024,
#     system=[
#         {
#             "type": "text",
#             "text": "You are a helpful customer support agent for Acme Corp...",
#             "cache_control": {"type": "ephemeral"},
#         }
#     ],
#     messages=[{"role": "user", "content": "What is the return policy?"}],
# )
#
# print(f"Input tokens: {response.usage.input_tokens}")
# print(f"Cache creation tokens: {response.usage.cache_creation_input_tokens}")
# print(f"Cache read tokens: {response.usage.cache_read_input_tokens}")
```

Lượt đầu ghi, ví dụ phụ phí 25%. Lượt sau cùng prefix đọc rẻ hơn 90% trong TTL mặc định 5 phút. Bài mô tả thời hạn được làm mới khi hit.

### OpenAI cache tự động

```python
# from openai import OpenAI
#
# client = OpenAI()
#
# response = client.chat.completions.create(
#     model="gpt-4o",
#     messages=[
#         {"role": "system", "content": "You are a helpful customer support agent..."},
#         {"role": "user", "content": "What is the return policy?"},
#     ],
# )
#
# print(f"Prompt tokens: {response.usage.prompt_tokens}")
# print(f"Cached tokens: {response.usage.prompt_tokens_details.cached_tokens}")
# print(f"Completion tokens: {response.usage.completion_tokens}")
```

Ví dụ dùng prefix ít nhất 1.024 token. Đọc `prompt_tokens_details.cached_tokens` để xác minh.

### OpenAI Batch API

```python
# import json
# from openai import OpenAI
#
# client = OpenAI()
#
# requests = []
# for i, query in enumerate(queries):
#     requests.append({
#         "custom_id": f"request-{i}",
#         "method": "POST",
#         "url": "/v1/chat/completions",
#         "body": {
#             "model": "gpt-4o-mini",
#             "messages": [{"role": "user", "content": query}],
#         },
#     })
#
# with open("batch_input.jsonl", "w") as f:
#     for r in requests:
#         f.write(json.dumps(r) + "\n")
#
# batch_file = client.files.create(file=open("batch_input.jsonl", "rb"), purpose="batch")
# batch = client.batches.create(input_file_id=batch_file.id, endpoint="/v1/chat/completions", completion_window="24h")
# print(f"Batch ID: {batch.id}, Status: {batch.status}")
```

Dùng cho eval, gán nhãn và tóm tắt số lượng lớn, nhận phản hồi bất đồng bộ trong cửa sổ của batch.

### Cache ngữ nghĩa production bằng Redis

```python
# import redis
# import numpy as np
# from openai import OpenAI
#
# r = redis.Redis()
# client = OpenAI()
#
# def get_embedding(text):
#     response = client.embeddings.create(model="text-embedding-3-small", input=text)
#     return response.data[0].embedding
#
# def semantic_cache_lookup(query, threshold=0.95):
#     query_emb = np.array(get_embedding(query))
#     keys = r.keys("cache:emb:*")
#     best_sim, best_key = 0, None
#     for key in keys:
#         stored_emb = np.frombuffer(r.get(key), dtype=np.float32)
#         sim = np.dot(query_emb, stored_emb) / (np.linalg.norm(query_emb) * np.linalg.norm(stored_emb))
#         if sim > best_sim:
#             best_sim, best_key = sim, key
#     if best_sim >= threshold and best_key:
#         response_key = best_key.decode().replace("cache:emb:", "cache:resp:")
#         return r.get(response_key).decode()
#     return None
```

Quét tuyến tính đủ cho ít hơn khoảng 1.000 mục theo bài. Có thể chuyển sang Redis Vector Search, Pinecone hoặc pgvector với ANN để không phải so từng mục.

## Đóng gói sản phẩm

`outputs/prompt-cost-optimizer.md` phân tích hóa đơn và dự phóng tiết kiệm cho từng biện pháp. `outputs/skill-cost-patterns.md` giúp chọn cache, quota và định tuyến.

**Mẫu thực hành kèm theo**

- [prompt-cost-optimizer.md](/api/resources/ai-engineering/llm-engineering/caching-cost/outputs/prompt-cost-optimizer.md) — Đưa chi phí tháng, lưu lượng, token, model, p95 và tỷ lệ lặp. Tính baseline, lần lượt ước lượng cache provider, exact/semantic cache, router, nén và batch trên phần lưu lượng còn lại. Đưa tổng tiết kiệm, công sức và thứ tự triển khai.
- [skill-cost-patterns.md](/api/resources/ai-engineering/llm-engineering/caching-cost/outputs/skill-cost-patterns.md) — Chọn cache theo mức giống nhau, TTL và độ mới; bao gồm phiên bản dữ liệu và quyền trong khóa. Thử router theo từ khóa, embedding hay model phân loại; đo chất lượng. Đặt token bucket, quota, ngưỡng 70/85/95 và dashboard theo model, user, tính năng.

## Bài tập

1. Thay bỏ mục cũ nhất bằng LRU. Theo dõi thời gian truy cập cuối và so hit rate trên 100 truy vấn.
2. Dự phóng tháng từ trung bình bảy ngày của `CostTracker`, tính khác biệt ngày làm việc/cuối tuần, báo nếu vượt ngân sách dự báo trên 20%.
3. Thử hai ngưỡng 0,98 và 0,90. Trả ngay với độ tương tự cao. Với mức trung bình, ghi rõ “Dựa trên một câu hỏi tương tự trước đó…” như đề bài. Theo dõi tầng hit và độ hài lòng.
4. Gán nhãn 50 truy vấn đơn giản/vừa/khó. Embed rồi chọn nhãn láng giềng gần nhất. Đo trên 20 truy vấn khác.
5. Cài ba mốc 70%, 85%, 95% tương ứng cảnh báo, chuyển gpt-4o-mini và chỉ dùng cache. Mô phỏng 1.000 lượt với 1 USD rồi kiểm tra mốc kích hoạt.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Prompt caching | Cache prefix | Tái sử dụng phần đầu giống nhau phía provider |
| Semantic caching | Cache theo nghĩa | Tìm truy vấn gần bằng embedding và trả kết quả đã lưu |
| Exact caching | Cache theo khóa băm | Tái sử dụng khi cấu hình và prompt trùng |
| Token bucket | Giới hạn lưu lượng | Nạp R token/giây vào dung lượng N |
| Model routing | Chọn model theo tác vụ | Model rẻ cho ca đơn giản, model mạnh cho ca khó |
| Cost tracking | Đo tiêu thụ | Ghi model, token, độ trễ, tiền và người dùng |
| Circuit breaker | Ngắt theo ngưỡng | Hạ cấp dịch vụ hoặc dừng gọi khi gần cạn ngân sách |
| Batch API | Xử lý lô | Gửi yêu cầu bất đồng bộ để giảm chi phí |
| Prompt compression | Nén prompt | Dùng ít token hơn và giữ ý cần thiết |
| Cache hit rate | Tỷ lệ trúng | Phần yêu cầu phục vụ từ cache, mốc 40–60% ở workload minh họa |

## Đọc thêm

- [Anthropic Prompt Caching Guide](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching) — đánh dấu, TTL và giá Anthropic.
- [OpenAI Prompt Caching](https://platform.openai.com/docs/guides/prompt-caching) — prefix tối thiểu và trường usage của OpenAI.
- [OpenAI Batch API](https://platform.openai.com/docs/guides/batch) — JSONL, giảm giá, cửa sổ 24 giờ và giới hạn batch.
- [GPTCache](https://github.com/zilliztech/GPTCache) — cache ngữ nghĩa mở.
- [Martian Model Router](https://docs.withmartian.com) — chọn model phù hợp với chi phí.
- [Not Diamond](https://www.notdiamond.ai) — tối ưu định tuyến theo dữ liệu truy cập.
- [Helicone](https://www.helicone.ai) — proxy quan sát, cache, giới hạn và cảnh báo.
- [Dean & Barroso, "The Tail at Scale" (CACM 2013)](https://research.google/pubs/the-tail-at-scale/) — độ trễ đuôi, percentile và hedged request.
- [Kwon et al., "Efficient Memory Management for Large Language Model Serving with PagedAttention" (SOSP 2023)](https://arxiv.org/abs/2309.06180) — quản lý KV theo trang và continuous batching.
- [Dao et al., "FlashAttention-2: Faster Attention with Better Parallelism and Work Partitioning" (ICLR 2024)](https://arxiv.org/abs/2307.08691) — kernel attention, hướng tối ưu bổ sung bên cạnh cache, GQA và speculative decoding.

---

[← Bài trước](/topics/ai-engineering/sections/llm-engineering/lessons/evaluation) · [Mục lục Phase 11](/topics/ai-engineering/sections/llm-engineering) · [Bài sau →](/topics/ai-engineering/sections/llm-engineering/lessons/guardrails)
