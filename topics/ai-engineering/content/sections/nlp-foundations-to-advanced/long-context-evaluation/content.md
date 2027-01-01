---
schema: 1
id: long-context-evaluation
legacyId: phase-05-nlp-foundations-to-advanced/28-long-context-evaluation
title: Đánh giá ngữ cảnh dài — NIAH, RULER, LongBench và MRCR
order: 28
numLabel: "28"
durationMin: 60
type: Lý thuyết
language: Python
prereq: Phase 05, bài 13 và 23
summary: Số token nhận được và số token sử dụng hiệu quả phụ thuộc vào tác vụ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/28-long-context-evaluation/docs/en.md
---

## Vấn đề

Một hợp đồng 200 trang có thể nằm trong giới hạn nhập mà mô hình vẫn trả dựa vào bìa thay vì đọc điều khoản ở vị trí 120.000 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*. Bài gốc minh họa bằng một phép đo MRCR tám mục với kết quả 26,3% ở một triệu token và nhắc đến quảng cáo cửa sổ lớn hơn ở một thiết lập khác. Cần kiểm tra đúng mô hình, phiên bản và tác vụ. Truy một dữ kiện bằng từ khóa có thể tốt ở đầu vào dài, trong khi gộp nhiều dữ kiện, suy luận nhiều bước và giữ tham chiếu qua lượt giảm sớm hơn. Bài nêu khoảng 128k làm một mốc suy giảm, không phải ngưỡng cố định.

Một cửa sổ danh nghĩa là điều kiện để nhận đầu vào dài. Bộ đánh giá còn cần tách việc tìm thấy một dữ kiện khỏi việc kết hợp nhiều dữ kiện ở các đoạn khác nhau. Hai khả năng này có thể suy giảm ở các mức độ dài khác nhau và cần hai con số báo cáo.

## Khái niệm

```mermaid
flowchart TD
    X["Đầu vào dài, kiểm soát số token và vị trí"]
    X --> N["NIAH: tìm một dữ kiện"]
    X --> R["RULER: tìm nhiều dữ kiện và tổng hợp"]
    X --> L["LongBench v2: tác vụ tài liệu thực tế"]
    X --> M["MRCR: theo tham chiếu qua lượt"]
```

- **NIAH** (2023): chèn một dữ kiện như từ khóa là “pineapple” vào văn bản đệm, đo theo độ sâu × độ dài.
- **RULER** (2024): 13 loại bài trong truy hồi, lần biến nhiều bước, tổng hợp và QA; có thể tăng từ 4k đến 128k token trở lên. Trong bài báo gốc, khoảng một nửa trong 17 mô hình quảng bá 32k trở lên giữ được chất lượng ở mốc 32k.
- **LongBench v2:** 503 câu trắc nghiệm với ngữ cảnh tài liệu dài, công bố phạm vi khoảng 8.000 đến hai triệu từ. Gồm QA một tài liệu, nhiều tài liệu, ICL dài, hội thoại, kho code và dữ liệu cấu trúc.
- **MRCR:** thử phân giải tham chiếu nhiều lượt với nhiều dữ kiện cần giữ, bài gốc nêu biến thể 8, 24 và 100 mục.
- **NoLiMa:** truy vấn và dữ kiện không trùng từ khóa, cần bước suy nghĩa.
- **HELMET:** thử chọn đúng bằng chứng trong tài liệu ghép.
- **BABILong:** đặt xâu suy luận bAbI vào văn bản nhiễu.

### Các con số cần báo

Ghi cửa sổ quảng bá, độ dài truy hồi còn đạt ngưỡng, độ dài suy luận còn đạt ngưỡng, và đường accuracy theo độ dài cho từng dạng bài. Bài nêu mốc độ dài suy luận hiệu quả có thể khoảng 25–50% cửa sổ quảng bá. Báo hai giá trị thực đo riêng với ngưỡng rõ ràng.

![Ma trận mô phỏng cho thấy kết quả có thể thay đổi theo cả số token và độ sâu chèn thông tin.](assets/gx-niah-decay.png)

*Ma trận *(chú thích: bảng số xếp theo hàng và cột)* mô phỏng cho thấy kết quả có thể thay đổi theo cả số token và độ sâu chèn thông tin.*

## Thực hành

### Bước 1. NIAH theo miền

```python
def build_haystack(filler_text, needle, depth_ratio, total_tokens):
    if not (0.0 <= depth_ratio <= 1.0):
        raise ValueError(f"depth_ratio must be in [0, 1], got {depth_ratio}")
    if total_tokens <= 0:
        raise ValueError(f"total_tokens must be positive, got {total_tokens}")

    filler_tokens = tokenize(filler_text)
    needle_tokens = tokenize(needle)
    if not filler_tokens:
        raise ValueError("filler_text produced no tokens")

    # Repeat filler until long enough to fill the haystack body.
    body_len = max(total_tokens - len(needle_tokens), 0)
    while len(filler_tokens) < body_len:
        filler_tokens = filler_tokens + filler_tokens
    filler_tokens = filler_tokens[:body_len]

    insert_at = min(int(body_len * depth_ratio), body_len)
    haystack = filler_tokens[:insert_at] + needle_tokens + filler_tokens[insert_at:]
    return " ".join(haystack)


def score_niah(model, haystack, question, expected):
    answer = model.complete(f"Context: {haystack}\nQ: {question}\nA:", max_tokens=50)
    return 1 if expected.lower() in answer.lower() else 0
```

Thử `depth_ratio` trong `{0,0.25,0.5,0.75,1.0}` và `total_tokens` trong `{1k,4k,16k,64k}`, vẽ heatmap. Dùng tokenizer *(chú thích: công cụ chia văn bản thành token)* của mô hình để đo số token thật khi áp dụng.

### Bước 2. Nhiều needle

```python
def build_multi_needle(filler, needles, total_tokens):
    depths = [0.1, 0.4, 0.7]
    chunks = [filler[:int(total_tokens * 0.1)]]
    for depth, needle in zip(depths, needles):
        chunks.append(needle)
        next_chunk = filler[int(total_tokens * depth): int(total_tokens * (depth + 0.3))]
        chunks.append(next_chunk)
    return " ".join(chunks)
```

Yêu cầu trả đủ ba từ khóa. Tìm đúng một dữ kiện không dự đoán được tìm đủ ba.

### Bước 3. Theo dõi biến kiểu RULER

```python
haystack = """X1 = 42. ... (filler) ... X2 = X1 + 10. ... (filler) ... X3 = X2 * 2."""
question = "What is X3?"
```

Cần nối ba phép gán để tính kết quả. Bài nêu có cấu hình dài 128k giảm còn 50–70% accuracy.

### Bước 4. LongBench v2

```python
from datasets import load_dataset
longbench = load_dataset("THUDM/LongBench-v2")

def eval_model_on_longbench(model, subset="single-doc-qa"):
    tasks = [x for x in longbench["test"] if x["task"] == subset]
    correct = 0
    for x in tasks:
        answer = model.complete(x["context"] + "\n\nQ: " + x["question"], max_tokens=20)
        if normalize(answer) == normalize(x["answer"]):
            correct += 1
    return correct / len(tasks)
```

Báo accuracy từng nhóm thay vì chỉ trung bình chung.

## Các lỗi thường gặp

NIAH tốt chưa kiểm được suy luận nhiều bước. Đừng chỉ chèn dữ kiện ở giữa: lấy đầu, 25%, 50%, 75% và cuối để thấy thiên lệch vị trí. Dùng câu hỏi kiểu NoLiMa để tránh số liệu chỉ đo trùng từ khóa. Đo thời gian đến token đầu vì prefill chuỗi triệu token có thể rất lâu. Chạy độc lập trên tác vụ của mình thay vì dùng số liệu nhà cung cấp làm phép kiểm cuối.

## Áp dụng

| Nhu cầu | Phép thử |
| --- | --- |
| Kiểm tra nhanh | NIAH 3 độ sâu × 3 độ dài |
| Chọn model | RULER ở độ dài cần dùng |
| Hỏi đáp trên tài liệu thật | LongBench v2 single-doc QA |
| Suy luận nhiều bước | BABILong hoặc bài lần biến riêng |
| Hội thoại nhiều lượt | MRCR 8 mục |
| Hồi quy khi đổi model | Bộ NIAH + RULER cố định |

## Đầu ra của bài

Lưu tại `outputs/skill-long-context-eval.md`.

```markdown
---
name: long-context-eval
description: Thiết kế bài đánh giá ngữ cảnh dài theo tác vụ.
version: 1.0.0
phase: 5
lesson: 28
tags: [nlp, long-context, evaluation]
---

1. Chạy NIAH trên lưới độ sâu × độ dài, RULER và bài đúng miền.
2. Lấy độ sâu 0, 0.25, 0.5, 0.75, 1 ở mỗi độ dài.
3. Đo pass rate truy hồi, pass rate suy luận, thời gian tới token đầu và chi phí.
4. Báo độ dài truy hồi đạt 90% và độ dài suy luận đạt 70%.
5. Giữ bộ đo cố định, chạy lại khi nâng cấp.
Đo độc lập và bổ sung multi-hop khi sản phẩm cần suy luận.
```

## Bài tập

1. **Dễ.** Lập NIAH 3 × 3, độ sâu 0,25, 0,5, 0,75 và độ dài 1k, 4k, 16k. Chạy trên một mô hình, vẽ heatmap pass rate.
2. **Vừa.** Thêm ba needle và so tỉ lệ trả đủ ba với tỉ lệ một needle trên cùng độ dài.
3. **Khó.** Dựng bài theo biến X1 → X2 → X3 với ba bước trong 64k token đệm. Đo trên ba mô hình và quét thêm độ dài để báo ngưỡng suy luận hiệu quả từng mô hình.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| NIAH | Tìm dữ kiện chèn trong văn bản đệm |
| RULER | Benchmark nhiều tác vụ với độ dài thay đổi |
| Ngữ cảnh hiệu quả | Độ dài còn đạt ngưỡng chất lượng |
| Lost in the middle | Giảm kết quả khi bằng chứng ở giữa |
| Multi-needle | Cần giữ và tìm nhiều dữ kiện |
| MRCR | Đo phân giải qua nhiều lượt |
| NoLiMa | Tìm bằng nghĩa thay vì trùng từ khóa |

## Đọc thêm

- [Kamradt (2023). Needle in a Haystack analysis](https://github.com/gkamradt/LLMTest_NeedleInAHaystack) · Bộ NIAH gốc.  
- [Hsieh et al. (2024). RULER: What's the Real Context Size of Your Long-Context LMs?](https://arxiv.org/abs/2404.06654) · RULER đa tác vụ.  
- [Bai et al. (2024). LongBench v2](https://arxiv.org/abs/2412.15204) · LongBench v2.  
- [Modarressi et al. (2024). NoLiMa: Non-lexical needles](https://arxiv.org/abs/2404.06666) · Needle không trùng từ.  
- [Kuratov et al. (2024). BABILong](https://arxiv.org/abs/2406.10149) · Suy luận trên văn bản đệm.  
- [Liu et al. (2024). Lost in the Middle: How Language Models Use Long Contexts](https://arxiv.org/abs/2307.03172) · Ảnh hưởng vị trí bằng chứng.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/llm-evaluation-frameworks) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/dialogue-state-tracking)
