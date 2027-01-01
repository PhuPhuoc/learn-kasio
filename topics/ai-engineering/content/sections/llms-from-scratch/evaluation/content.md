---
schema: 1
id: evaluation
legacyId: phase-10-llms-from-scratch/10-evaluation
title: "Đánh giá: Benchmark, Eval, LM Harness"
order: 10
numLabel: "10"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 10, Bài 01-05 (LLMs from Scratch)
summary: 'Định luật Goodhart: khi một phép đo trở thành mục tiêu, nó không còn
  là phép đo tốt nữa. Mọi phòng thí nghiệm tiên phong đều "chơi" theo benchmark.
  Điểm MMLU tăng lên trong khi các mô hình vẫn không đếm một cách đáng tin cậy
  số chữ R trong từ "strawberry". Phép đánh giá duy nhất thực sự quan trọng là
  đánh giá CỦA BẠN -- trên tác vụ CỦA BẠN, với dữ liệu CỦA BẠN.'
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/10-evaluation/docs/en.md
---

## Mục tiêu học tập

- Xây một harness đánh giá tùy chỉnh chạy các bộ đánh giá chuẩn *(chú thích: bộ bài kiểm tra cố định để so sánh mô hình)* trắc nghiệm và đáp án mở đối với một mô hình ngôn ngữ
- Giải thích vì sao các bộ đánh giá chuẩn (MMLU, HumanEval) bão hòa và thất bại trong việc phân biệt các mô hình tiên phong
- Cài đặt đánh giá riêng cho từng tác vụ với các chỉ số phù hợp: exact match, F1, BLEU và chấm điểm bằng LLM-as-judge
- Thiết kế một bộ đánh giá tùy chỉnh nhắm vào trường hợp sử dụng cụ thể của bạn thay vì chỉ dựa vào bảng xếp hạng công khai

## Bài toán

MMLU được công bố năm 2020 với 15.908 câu hỏi trải qua 57 môn học. Trong vòng ba năm, các mô hình tiên phong đã bão hòa nó. GPT-4 đạt 86,4%. Claude 3 Opus đạt 86,8%. Llama 3 405B đạt 88,6%. Bảng xếp hạng co lại vào một khoảng 3 điểm, nơi khác biệt chỉ là nhiễu thống kê, không phải khoảng cách năng lực thực sự.

Trong khi đó, chính những mô hình ấy thất bại ở những tác vụ mà một đứa trẻ 10 tuổi xử lý không cần suy nghĩ. Claude 3.5 Sonnet, đạt 88,7% trên MMLU, ban đầu không thể đếm các chữ cái trong từ "strawberry" -- một tác vụ không cần chút kiến thức thế giới nào và không cần chút suy luận nào, chỉ cần duyệt ký tự. HumanEval kiểm tra sinh mã với 164 bài toán. Các mô hình đạt 90%+ trên đó trong khi vẫn sinh ra mã bị crash ở các trường hợp biên mà bất kỳ lập trình viên tập sự nào cũng nhận ra.

Khoảng cách giữa hiệu suất trên benchmark và độ tin cậy trong thực tế là vấn đề trung tâm của việc đánh giá LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*. Benchmark cho bạn biết mô hình hoạt động thế nào trên chính benchmark đó. Chúng gần như không nói cho bạn biết mô hình sẽ hoạt động thế nào trên tác vụ cụ thể của bạn, với dữ liệu cụ thể của bạn, dưới các chế độ thất bại cụ thể của bạn. Nếu bạn đang xây một bot hỗ trợ khách hàng, MMLU là không liên quan. Nếu bạn đang xây một trợ lý mã, HumanEval chỉ bao phủ việc sinh mã ở mức hàm -- nó không nói gì về gỡ lỗi, tái cấu trúc, hay giải thích mã xuyên nhiều tệp.

Bạn cần các eval tùy chỉnh. Không phải vì benchmark vô dụng -- chúng hữu ích cho việc chọn mô hình thô -- mà vì phép đánh giá cuối cùng phải khớp chính xác với điều kiện triển khai của bạn.

## Khái niệm

### Bức tranh đánh giá

Có ba loại hình đánh giá, mỗi loại có chi phí và chất lượng tín hiệu khác nhau.

**Benchmark** là các bộ đề kiểm tra được chuẩn hóa. MMLU, HumanEval, SWE-bench, MATH, ARC, HellaSwag. Bạn chạy một mô hình đối với benchmark và nhận về một điểm số. Ưu điểm: mọi người dùng cùng một bài kiểm tra, nên bạn có thể so sánh các mô hình. Nhược điểm: mô hình và dữ liệu huấn luyện ngày càng làm nhiễm bẩn các benchmark này. Các phòng thí nghiệm huấn luyện trên dữ liệu có chứa câu hỏi benchmark. Điểm tăng lên. Năng lực có thể không tăng.

**Eval tùy chỉnh** là các bộ đề kiểm tra bạn xây cho trường hợp sử dụng cụ thể của mình. Bạn định nghĩa đầu vào, đầu ra mong đợi và hàm chấm điểm. Một bộ tóm tắt văn bản pháp lý được đánh giá trên văn bản pháp lý. Một bộ sinh SQL được đánh giá trên schema cơ sở dữ liệu của bạn. Những thứ này tốn công tạo nhưng là phép đánh giá duy nhất dự báo được hiệu suất trong sản xuất.

**Eval do con người** dùng những người gán nhãn được trả phí để chấm đầu ra của mô hình theo các tiêu chí như hữu ích, đúng đắn, trôi chảy và an toàn. Đây là tiêu chuẩn vàng cho các tác vụ đáp án mở nơi chấm điểm tự động thất bại. Chatbot Arena đã thu thập hơn 2 triệu phiếu sở thích của con người trên hơn 100 mô hình. Nhược điểm: chi phí (0,10-2,00 USD mỗi lượt chấm) và tốc độ (từ vài giờ đến vài ngày).

```mermaid
graph TD
    subgraph Eval["Evaluation Landscape"]
        direction LR
        B["Benchmarks\n(MMLU, HumanEval)\nCheap, standardized\nGameable, stale"]
        C["Custom Evals\nYour task, your data\nHighest signal\nExpensive to build"]
        H["Human Evals\n(Chatbot Arena)\nGold standard\nSlow, costly"]
    end

    B -->|"rough model selection"| C
    C -->|"ambiguous cases"| H

    style B fill:#1a1a2e,stroke:#ffa500,color:#fff
    style C fill:#1a1a2e,stroke:#51cf66,color:#fff
    style H fill:#1a1a2e,stroke:#e94560,color:#fff
```

### Vì sao benchmark vỡ vụn

Ba cơ chế khiến điểm benchmark không còn phản ánh năng lực thực sự.

**Nhiễm bẩn dữ liệu.** Kho ngữ liệu huấn luyện thu thập dữ liệu từ internet. Câu hỏi benchmark nằm trên internet. Mô hình nhìn thấy đáp án trong lúc huấn luyện. Đây không phải gian lận theo nghĩa truyền thống -- các phòng thí nghiệm không cố ý đưa dữ liệu benchmark vào. Nhưng việc thu thập dữ liệu ở quy mô web khiến việc loại trừ gần như bất khả thi.

**Dạy theo đề.** Các phòng thí nghiệm tối ưu hỗn hợp huấn luyện cho hiệu suất benchmark. Nếu 5% hỗn hợp huấn luyện là trắc nghiệm kiểu MMLU, mô hình học được định dạng và phân phối đáp án. MMLU là trắc nghiệm 4 lựa chọn. Mô hình học rằng phân phối đáp án gần như đều trên A/B/C/D, điều này giúp ích ngay cả khi mô hình không biết đáp án.

**Bão hòa.** Khi mọi mô hình tiên phong đều đạt 85-90% trên một benchmark, benchmark đó không còn phân biệt được nữa. 10-15% câu hỏi còn lại có thể mơ hồ, dán nhãn sai, hoặc đòi hỏi kiến thức chuyên sâu tối nghĩa. Tăng từ 87% lên 89% trên MMLU có thể có nghĩa là mô hình đã ghi nhớ thêm hai câu tối nghĩa, chứ không phải nó thông minh hơn.

### Perplexity: Một phép kiểm tra sức khỏe nhanh

Perplexity đo mức mô hình bất ngờ trước một chuỗi token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*. Về hình thức, nó là trung bình log-likelihood âm được lũy thừa:

```math
\text{PPL} = \exp\left(-\frac{1}{N} \sum_i \log P(\text{token}_i \mid \text{context})\right)
```

Perplexity bằng 10 nghĩa là mô hình, trung bình, bất định ngang với việc chọn đều trong 10 lựa chọn tại mỗi vị trí token. Càng thấp càng tốt. GPT-2 đạt perplexity ~30 trên WikiText-103. GPT-3 đạt ~20. Llama 3 8B đạt ~7.

Perplexity hữu ích để so sánh các mô hình trên cùng một tập kiểm tra, nhưng nó có điểm mù. Một mô hình có thể có perplexity thấp nhờ giỏi dự đoán các mẫu phổ biến trong khi lại rất tệ với các mẫu hiếm nhưng quan trọng. Nó cũng không nói gì về khả năng làm theo chỉ dẫn, suy luận hay độ chính xác sự thật. Hãy dùng nó như một phép kiểm tra sức khỏe, không phải phán quyết cuối cùng.

### LLM-as-Judge

Dùng một mô hình mạnh để đánh giá đầu ra của một mô hình yếu hơn. Ý tưởng rất đơn giản: nhờ GPT-4o hoặc Claude Sonnet chấm một câu trả lời theo thang 1-5 về tính đúng đắn, tính hữu ích và tính an toàn. Chi phí khoảng 0,01 USD mỗi lượt chấm với GPT-4o-mini và tương quan đáng ngạc nhiên với phán đoán của con người -- khoảng 80% đồng thuận trên hầu hết các tác vụ.

Prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* chấm điểm quan trọng hơn cả mô hình. Một prompt mơ hồ ("Chấm điểm câu trả lời này") cho ra điểm số nhiễu. Một prompt có cấu trúc với rubric ("Cho 5 điểm nếu câu trả lời đúng về sự thật và có dẫn nguồn, 4 điểm nếu đúng nhưng không có nguồn, 3 điểm nếu đúng một phần...") cho ra điểm số nhất quán, có thể tái lập.

Các chế độ thất bại: mô hình giám khảo thể hiện thiên vị vị trí (ưu tiên câu trả lời đầu tiên trong so sánh cặp), thiên vị độ dài (ưu tiên câu trả lời dài hơn), và tự ưu tiên (GPT-4 chấm đầu ra GPT-4 cao hơn đầu ra Claude tương đương). Cách giảm thiểu: ngẫu nhiên hóa thứ tự, chuẩn hóa theo độ dài, dùng một giám khảo khác với mô hình đang được đánh giá.

### Xếp hạng ELO từ so sánh theo cặp

Đây là cách tiếp cận của Chatbot Arena. Đưa hai câu trả lời cho cùng một prompt từ các mô hình khác nhau. Một người (hoặc một giám khảo LLM) chọn câu tốt hơn. Từ hàng nghìn phép so sánh này, tính điểm ELO cho từng mô hình -- chính hệ thống được dùng trong cờ vua.

Ưu điểm của ELO: xếp hạng tương đối đáng tin cậy hơn chấm điểm tuyệt đối, xử lý hòa khéo léo, và hội tụ với ít phép so sánh hơn so với chấm điểm từng đầu ra độc lập. Tính đến đầu năm 2026, bảng xếp hạng Chatbot Arena cho thấy GPT-4o, Claude 3.5 Sonnet và Gemini 1.5 Pro nằm trong khoảng 20 điểm ELO của nhau ở vị trí dẫn đầu.

```mermaid
graph LR
    subgraph ELO["ELO Rating Pipeline"]
        direction TB
        P["Prompt"] --> MA["Model A Output"]
        P --> MB["Model B Output"]
        MA --> J["Judge\n(Human or LLM)"]
        MB --> J
        J --> W["A Wins / B Wins / Tie"]
        W --> E["ELO Update\nK=32"]
    end

    style P fill:#1a1a2e,stroke:#0f3460,color:#fff
    style J fill:#1a1a2e,stroke:#e94560,color:#fff
    style E fill:#1a1a2e,stroke:#51cf66,color:#fff
```

### Các framework đánh giá

**lm-evaluation-harness** (EleutherAI): framework đánh giá mã nguồn mở tiêu chuẩn. Hỗ trợ 200+ benchmark. Chạy bất kỳ mô hình Hugging Face nào đối với MMLU, HellaSwag, ARC, v.v. chỉ với một lệnh. Được Open LLM Leaderboard sử dụng.

**RAGAS**: framework đánh giá dành riêng cho các pipeline RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)*. Đo faithfulness (câu trả lời có khớp với ngữ cảnh đã truy xuất không?), relevance (ngữ cảnh đã truy xuất có liên quan đến câu hỏi không?), và answer correctness (tính đúng đắn của câu trả lời).

**promptfoo**: đánh giá điều khiển bằng cấu hình cho kỹ thuật prompt. Định nghĩa các ca kiểm thử trong YAML, chạy đối với nhiều mô hình, nhận báo cáo đạt/trượt. Hữu ích cho kiểm thử hồi quy prompt -- đảm bảo một thay đổi prompt không làm vỡ các ca kiểm thử hiện có.

### Xây dựng eval tùy chỉnh

Phép đánh giá duy nhất quan trọng cho sản xuất. Quy trình:

1. **Định nghĩa tác vụ.** Chính xác thì mô hình phải làm gì? Hãy cụ thể. "Trả lời câu hỏi" quá mơ hồ. "Cho một email khiếu nại của khách hàng, trích xuất tên sản phẩm, loại vấn đề và cảm xúc" là một tác vụ bạn có thể đánh giá được.

2. **Tạo các ca kiểm thử.** Tối thiểu 50 cho một eval nguyên mẫu, 200+ cho sản xuất. Mỗi ca kiểm thử là một cặp (input, expected_output). Bao gồm các trường hợp biên: đầu vào rỗng, đầu vào đối kháng, đầu vào mơ hồ, đầu vào bằng ngôn ngữ khác.

3. **Định nghĩa cách chấm điểm.** Exact match cho đầu ra có cấu trúc. BLEU/ROUGE cho độ tương đồng văn bản. LLM-as-judge cho chất lượng đáp án mở. F1 cho tác vụ trích xuất. Kết hợp nhiều chỉ số với trọng số.

4. **Tự động hóa.** Mọi eval chạy bằng một lệnh. Không có bước thủ công. Lưu kết quả ở định dạng cho phép so sánh theo thời gian.

5. **Theo dõi theo thời gian.** Một điểm eval là vô nghĩa khi đứng riêng lẻ. Bạn cần đường xu hướng. Điểm có cải thiện sau lần thay đổi prompt gần nhất không? Nó có suy giảm sau khi đổi mô hình không? Hãy quản lý phiên bản eval của bạn song song với prompt.

| Loại eval | Chi phí mỗi lượt chấm | Đồng thuận với con người | Phù hợp nhất cho |
|-----------|------------------|----------------------|----------|
| Exact match | ~0 USD | 100% (khi áp dụng được) | Đầu ra có cấu trúc, phân loại |
| BLEU/ROUGE | ~0 USD | ~60% | Dịch, tóm tắt |
| LLM-as-judge | ~0,01 USD | ~80% | Sinh văn bản mở |
| Eval do con người | 0,10-2,00 USD | N/A (là chuẩn vàng) | Tác vụ mơ hồ, rủi ro cao |

![Sơ đồ minh họa](assets/perplexity-loss.png)

## Tự xây dựng

### Bước 1: Một framework eval tối giản

Định nghĩa các trừu tượng cốt lõi. Một ca eval có một đầu vào, một đầu ra mong đợi, và một dict metadata tùy chọn. Một scorer nhận một dự đoán và một tham chiếu rồi trả về một điểm giữa 0 và 1.

```python
import json
from collections import Counter

class EvalCase:
    def __init__(self, input_text, expected, metadata=None):
        self.input_text = input_text
        self.expected = expected
        self.metadata = metadata or {}

class EvalSuite:
    def __init__(self, name, cases, scorers):
        self.name = name
        self.cases = cases
        self.scorers = scorers

    def run(self, model_fn):
        results = []
        for case in self.cases:
            prediction = model_fn(case.input_text)
            scores = {}
            for scorer_name, scorer_fn in self.scorers.items():
                scores[scorer_name] = scorer_fn(prediction, case.expected)
            results.append({
                "input": case.input_text,
                "expected": case.expected,
                "prediction": prediction,
                "scores": scores,
            })
        return results
```

### Bước 2: Các hàm chấm điểm

Xây exact match, token F1 và một scorer LLM-as-judge mô phỏng.

```python
def exact_match(prediction, expected):
    return 1.0 if prediction.strip().lower() == expected.strip().lower() else 0.0

def token_f1(prediction, expected):
    pred_tokens = set(prediction.lower().split())
    exp_tokens = set(expected.lower().split())
    if not pred_tokens or not exp_tokens:
        return 0.0
    common = pred_tokens & exp_tokens
    precision = len(common) / len(pred_tokens)
    recall = len(common) / len(exp_tokens)
    if precision + recall == 0:
        return 0.0
    return 2 * (precision * recall) / (precision + recall)

def llm_judge_simulated(prediction, expected):
    pred_words = set(prediction.lower().split())
    exp_words = set(expected.lower().split())
    if not exp_words:
        return 0.0
    overlap = len(pred_words & exp_words) / len(exp_words)
    length_penalty = min(1.0, len(prediction) / max(len(expected), 1))
    return round(overlap * 0.7 + length_penalty * 0.3, 3)
```

### Bước 3: Hệ thống xếp hạng ELO

Cài đặt so sánh theo cặp với cập nhật ELO. Đây chính xác là hệ thống Chatbot Arena dùng để xếp hạng các mô hình.

```python
class ELOTracker:
    def __init__(self, k=32, initial_rating=1500):
        self.ratings = {}
        self.k = k
        self.initial_rating = initial_rating
        self.history = []

    def _ensure_player(self, name):
        if name not in self.ratings:
            self.ratings[name] = self.initial_rating

    def expected_score(self, rating_a, rating_b):
        return 1 / (1 + 10 ** ((rating_b - rating_a) / 400))

    def record_match(self, player_a, player_b, outcome):
        self._ensure_player(player_a)
        self._ensure_player(player_b)

        ea = self.expected_score(self.ratings[player_a], self.ratings[player_b])
        eb = 1 - ea

        if outcome == "a":
            sa, sb = 1.0, 0.0
        elif outcome == "b":
            sa, sb = 0.0, 1.0
        else:
            sa, sb = 0.5, 0.5

        self.ratings[player_a] += self.k * (sa - ea)
        self.ratings[player_b] += self.k * (sb - eb)

        self.history.append({
            "a": player_a, "b": player_b,
            "outcome": outcome,
            "rating_a": round(self.ratings[player_a], 1),
            "rating_b": round(self.ratings[player_b], 1),
        })

    def leaderboard(self):
        return sorted(self.ratings.items(), key=lambda x: -x[1])
```

### Bước 4: Tính perplexity

Tính perplexity bằng xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* token. Trong thực tế bạn sẽ lấy chúng từ logits *(chú thích: vector điểm số thô trước khi qua softmax)* của mô hình. Ở đây ta mô phỏng bằng một phân phối xác suất.

```python
import numpy as np

def perplexity(log_probs):
    if not log_probs:
        return float("inf")
    avg_neg_log_prob = -np.mean(log_probs)
    return float(np.exp(avg_neg_log_prob))

def token_log_probs_simulated(text, model_quality=0.8):
    np.random.seed(hash(text) % 2**31)
    tokens = text.split()
    log_probs = []
    for i, token in enumerate(tokens):
        base_prob = model_quality
        if len(token) > 8:
            base_prob *= 0.6
        if i == 0:
            base_prob *= 0.7
        prob = np.clip(base_prob + np.random.normal(0, 0.1), 0.01, 0.99)
        log_probs.append(float(np.log(prob)))
    return log_probs
```

### Bước 5: Tổng hợp kết quả

Tính các thống kê tóm tắt qua một lần chạy eval: trung bình, trung vị, tỷ lệ đạt tại một ngưỡng, và phân tích theo từng chỉ số.

```python
def summarize_results(results, threshold=0.8):
    all_scores = {}
    for r in results:
        for metric, score in r["scores"].items():
            all_scores.setdefault(metric, []).append(score)

    summary = {}
    for metric, scores in all_scores.items():
        arr = np.array(scores)
        summary[metric] = {
            "mean": round(float(np.mean(arr)), 3),
            "median": round(float(np.median(arr)), 3),
            "std": round(float(np.std(arr)), 3),
            "min": round(float(np.min(arr)), 3),
            "max": round(float(np.max(arr)), 3),
            "pass_rate": round(float(np.mean(arr >= threshold)), 3),
            "n": len(scores),
        }
    return summary

def print_summary(summary, suite_name="Eval"):
    print(f"\n{'=' * 60}")
    print(f"  {suite_name} Summary")
    print(f"{'=' * 60}")
    for metric, stats in summary.items():
        print(f"\n  {metric}:")
        print(f"    Mean:      {stats['mean']:.3f}")
        print(f"    Median:    {stats['median']:.3f}")
        print(f"    Std:       {stats['std']:.3f}")
        print(f"    Range:     [{stats['min']:.3f}, {stats['max']:.3f}]")
        print(f"    Pass rate: {stats['pass_rate']:.1%} (threshold >= 0.8)")
        print(f"    N:         {stats['n']}")
```

### Bước 6: Chạy toàn bộ pipeline

Nối mọi thứ lại với nhau. Định nghĩa một tác vụ, tạo các ca kiểm thử, mô phỏng hai mô hình, chạy eval, tính ELO từ các so sánh theo cặp, và in bảng xếp hạng.

```python
def demo_model_good(prompt):
    responses = {
        "What is the capital of France?": "Paris",
        "What is 2 + 2?": "4",
        "Who wrote Hamlet?": "William Shakespeare",
        "What language is PyTorch written in?": "Python and C++",
        "What is the boiling point of water?": "100 degrees Celsius",
    }
    return responses.get(prompt, "I don't know")

def demo_model_bad(prompt):
    responses = {
        "What is the capital of France?": "Paris is the capital city of France",
        "What is 2 + 2?": "The answer is four",
        "Who wrote Hamlet?": "Shakespeare",
        "What language is PyTorch written in?": "Python",
        "What is the boiling point of water?": "212 Fahrenheit",
    }
    return responses.get(prompt, "Unknown")

cases = [
    EvalCase("What is the capital of France?", "Paris"),
    EvalCase("What is 2 + 2?", "4"),
    EvalCase("Who wrote Hamlet?", "William Shakespeare"),
    EvalCase("What language is PyTorch written in?", "Python and C++"),
    EvalCase("What is the boiling point of water?", "100 degrees Celsius"),
]

suite = EvalSuite(
    name="General Knowledge",
    cases=cases,
    scorers={
        "exact_match": exact_match,
        "token_f1": token_f1,
        "llm_judge": llm_judge_simulated,
    },
)

results_good = suite.run(demo_model_good)
results_bad = suite.run(demo_model_bad)

print_summary(summarize_results(results_good), "Model A (concise)")
print_summary(summarize_results(results_bad), "Model B (verbose)")
```

Mô hình "tốt" đưa ra các câu trả lời chính xác. Mô hình "tệ" đưa ra các cách diễn đạt dài dòng. Exact match trừng phạt mô hình dài dòng rất nặng. Token F1 và LLM-as-judge thì khoan dung hơn. Điều này minh họa vì sao lựa chọn chỉ số lại quan trọng: cùng một mô hình trông rất tốt hoặc rất tệ tùy vào cách bạn chấm điểm nó.

### Bước 7: Giải đấu ELO

Chạy các so sánh theo cặp giữa các mô hình qua nhiều vòng.

```python
elo = ELOTracker(k=32)

for case in cases:
    pred_a = demo_model_good(case.input_text)
    pred_b = demo_model_bad(case.input_text)

    score_a = token_f1(pred_a, case.expected)
    score_b = token_f1(pred_b, case.expected)

    if score_a > score_b:
        outcome = "a"
    elif score_b > score_a:
        outcome = "b"
    else:
        outcome = "tie"

    elo.record_match("model_a_concise", "model_b_verbose", outcome)

print("\nELO Leaderboard:")
for name, rating in elo.leaderboard():
    print(f"  {name}: {rating:.0f}")
```

### Bước 8: So sánh perplexity

So sánh perplexity giữa các "mô hình" có mức chất lượng khác nhau.

```python
test_text = "The quick brown fox jumps over the lazy dog in the garden"

for quality, label in [(0.9, "Strong model"), (0.7, "Medium model"), (0.4, "Weak model")]:
    log_probs = token_log_probs_simulated(test_text, model_quality=quality)
    ppl = perplexity(log_probs)
    print(f"  {label} (quality={quality}): perplexity = {ppl:.2f}")
```

## Sử dụng

### lm-evaluation-harness (EleutherAI)

Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* tiêu chuẩn để chạy benchmark trên bất kỳ mô hình nào.

```python
# pip install lm-eval
# Command line:
# lm_eval --model hf --model_args pretrained=meta-llama/Llama-3.1-8B --tasks mmlu --batch_size 8

# Python API:
# import lm_eval
# results = lm_eval.simple_evaluate(
#     model="hf",
#     model_args="pretrained=meta-llama/Llama-3.1-8B",
#     tasks=["mmlu", "hellaswag", "arc_easy"],
#     batch_size=8,
# )
# print(results["results"])
```

### promptfoo

Đánh giá điều khiển bằng cấu hình cho kỹ thuật prompt. Định nghĩa các bài kiểm thử trong YAML và chạy đối với nhiều nhà cung cấp.

```yaml
# promptfoo.yaml
providers:
  - openai:gpt-4o-mini
  - anthropic:claude-3-haiku

prompts:
  - "Answer in one word: {{question}}"

tests:
  - vars:
      question: "What is the capital of France?"
    assert:
      - type: contains
        value: "Paris"
  - vars:
      question: "What is 2 + 2?"
    assert:
      - type: equals
        value: "4"
```

### RAGAS cho đánh giá RAG

```python
# pip install ragas
# from ragas import evaluate
# from ragas.metrics import faithfulness, answer_relevancy, context_precision
#
# result = evaluate(
#     dataset,
#     metrics=[faithfulness, answer_relevancy, context_precision],
# )
# print(result)
```

RAGAS đo những gì eval tổng quát bỏ lỡ: liệu câu trả lời của mô hình có được neo vào ngữ cảnh đã truy xuất hay không, chứ không chỉ liệu câu trả lời có "đúng" theo nghĩa trừu tượng hay không.

## Xuất bản

Bài học này tạo ra `outputs/prompt-eval-designer.md` -- một prompt có thể tái sử dụng giúp thiết kế các bộ eval tùy chỉnh cho bất kỳ tác vụ nào. Đưa nó một mô tả tác vụ và nó sẽ sinh ra các ca kiểm thử, hàm chấm điểm và khuyến nghị ngưỡng đạt/trượt.

Nó cũng tạo ra `outputs/skill-llm-evaluation.md` -- một khung quyết định để chọn đúng chiến lược đánh giá dựa trên loại tác vụ, ngân sách và yêu cầu độ trễ của bạn.

## Bài tập

1. Thêm một scorer "consistency" chạy cùng một đầu vào qua mô hình 5 lần và đo tần suất các đầu ra khớp nhau. Câu trả lời không nhất quán trên đầu vào tất định cho thấy prompt mong manh hoặc cài đặt temperature cao.

2. Mở rộng trình theo dõi ELO để hỗ trợ nhiều hàm giám khảo (exact match, F1, LLM-as-judge) và gán trọng số cho chúng. So sánh bảng xếp hạng thay đổi thế nào khi bạn cho trọng số nặng vào exact match so với cho trọng số nặng vào F1.

3. Xây một bộ eval cho một tác vụ cụ thể: phân loại email vào 5 nhóm. Tạo 100 ca kiểm thử với nhiều ví dụ đa dạng, bao gồm các trường hợp biên (email có thể thuộc nhiều nhóm, email rỗng, email bằng ngôn ngữ khác). Đo hiệu suất của các "mô hình" khác nhau (dựa trên luật, khớp từ khóa, LLM mô phỏng).

4. Cài đặt phát hiện nhiễm bẩn: cho một tập câu hỏi eval và một kho ngữ liệu huấn luyện, kiểm tra bao nhiêu phần trăm câu hỏi eval (hoặc các diễn đạt lại gần giống) xuất hiện trong dữ liệu huấn luyện. Đây là cách các nhà nghiên cứu kiểm toán tính hợp lệ của benchmark.

5. Xây một công cụ "model diff". Cho kết quả eval từ hai phiên bản mô hình, hãy làm nổi bật các ca kiểm thử cụ thể nào cải thiện, ca nào suy giảm và ca nào giữ nguyên. Đây là phiên bản eval của code diff -- thiết yếu để hiểu liệu một thay đổi có giúp ích hay gây hại.

## Thuật ngữ chính

| Thuật ngữ | Mọi người hay nói | Ý nghĩa thực sự |
|------|----------------|----------------------|
| MMLU | "Cái benchmark đó" | Massive Multitask Language Understanding -- 15.908 câu hỏi trắc nghiệm trải qua 57 môn học, bị bão hòa trên 88% vào năm 2025 |
| HumanEval | "Eval mã" | 164 bài toán hoàn thành hàm Python từ OpenAI, chỉ kiểm tra việc sinh hàm đơn lẻ |
| SWE-bench | "Eval lập trình thật" | 2.294 issue GitHub từ 12 repo Python, đo việc sửa lỗi end-to-end bao gồm sinh test |
| Perplexity | "Mức mô hình bối rối" | $\exp(-\mathop{\mathrm{avg}}(\log P(\text{token}_i \text{ given context})))$ -- càng thấp thì mô hình càng gán xác suất cao cho các token thực tế |
| Xếp hạng ELO | "Xếp hạng cờ vua cho mô hình" | Điểm kỹ năng tương đối tính từ hồ sơ thắng/thua theo cặp, được Chatbot Arena dùng để xếp hạng 100+ mô hình |
| LLM-as-judge | "Dùng AI chấm điểm AI" | Một mô hình mạnh chấm đầu ra của mô hình yếu hơn theo rubric, ~80% đồng thuận với giám khảo con người ở mức ~0,01 USD/lượt |
| Nhiễm bẩn dữ liệu | "Mô hình đã thấy đề" | Dữ liệu huấn luyện chứa câu hỏi benchmark, thổi phồng điểm số mà không cải thiện năng lực thực sự |
| Bộ eval | "Một đống bài kiểm tra" | Tập hợp có quản lý phiên bản gồm các bộ ba (input, expected_output, scorer) đo một năng lực cụ thể |
| Tỷ lệ đạt | "Bao nhiêu phần trăm đúng" | Tỷ lệ các ca eval đạt điểm trên một ngưỡng -- hữu ích cho hành động hơn điểm trung bình vì nó đo độ tin cậy |
| Chatbot Arena | "Trang web xếp hạng mô hình" | Nền tảng của LMSYS với 2 triệu+ phiếu sở thích của con người, tạo ra bảng xếp hạng LLM đáng tin cậy nhất qua xếp hạng ELO |

## Đọc thêm

- [Hendrycks et al., 2021 -- "Measuring Massive Multitask Language Understanding"](https://arxiv.org/abs/2009.03300) -- bài báo MMLU, vẫn là benchmark LLM được trích dẫn nhiều nhất bất chấp sự bão hòa của nó
- [Chen et al., 2021 -- "Evaluating Large Language Models Trained on Code"](https://arxiv.org/abs/2107.03374) -- bài báo HumanEval từ OpenAI, thiết lập phương pháp luận đánh giá sinh mã
- [Zheng et al., 2023 -- "Judging LLM-as-a-Judge"](https://arxiv.org/abs/2306.05685) -- phân tích có hệ thống về việc dùng LLM để đánh giá LLM, bao gồm các phát hiện về thiên vị vị trí và thiên vị độ dài
- [Arena (trước đây là LMSYS Chatbot Arena)](https://arena.ai/leaderboard) -- nền tảng so sánh mô hình cộng đồng với 2 triệu+ phiếu bầu, bảng xếp hạng LLM thực tế đáng tin cậy nhất

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/constitutional-ai-self-improvement) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/quantization)
