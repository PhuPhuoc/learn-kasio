---
schema: 1
id: coreference-resolution
legacyId: phase-05-nlp-foundations-to-advanced/24-coreference-resolution
title: Giải quyết đồng tham chiếu
order: 24
numLabel: "24"
durationMin: 60
type: Lý thuyết
language: Python
prereq: Phase 05, bài 06–07
summary: “Cô ấy gọi anh ấy. Anh ấy không nghe máy. Bác sĩ đang ăn trưa.” Hệ đồng
  tham chiếu tìm các cách nói cùng chỉ một người hay vật.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/24-coreference-resolution/docs/en.md
---

## Vấn đề

Một bài về Apple Inc. có thể viết `Apple`, `the company`, `they`, `Cupertino's technology giant` hay `Jobs's firm`. NER bỏ lỡ nhiều cách nhắc gián tiếp. Coreference nối chúng thành cụm. Tóm tắt cần biết CEO là ai; QA hiểu “cô ấy” chỉ ai; đồ thị tri thức cần hợp nhất `PER1` với Jobs nếu cùng người. Có cả đồng tham chiếu giữa nhiều bài về cùng sự kiện.

Với bài báo khoảng 300 từ, các cách gọi như “Cupertino’s technology giant” hay “Jobs’s firm” có thể chỉ cùng công ty. Số lần bỏ sót có thể lớn nếu chỉ đếm tên “Apple”. Đồng tham chiếu nối đầu ra bề mặt của NER và parsing với nghĩa mà hỏi đáp, tóm tắt, trích thông tin và đồ thị tri thức cần. Qua nhiều bài báo về một sự kiện, việc gom các đoạn nhắc là bài toán đồng tham chiếu liên tài liệu.

## Khái niệm

```mermaid
flowchart TD
    D["Tài liệu"] --> M["Phát hiện tên, danh ngữ, đại từ"]
    M --> S["Chấm khả năng quy về cùng thực thể"]
    S --> C["Ghép mỗi cụm một thực thể"]
```

Đầu vào tài liệu, đầu ra là tập các cụm mention. Mention có thể là tên “Tim Cook”, danh ngữ “the CEO”, đại từ “he/she/they/it” hoặc cấu trúc đồng vị “Tim Cook, Apple's CEO”.

1. **Luật Hobbs (1978):** tìm tiền tố phù hợp theo cây cú pháp.
2. **Phân loại cặp:** chấm mỗi cặp mention và ghép theo bắc cầu.
3. **Xếp hạng antecedent:** với từng mention, xếp ứng viên kể cả “không có tiền đề”.
4. **End-to-end theo span:** mô hình Lee và cộng sự (2017) chấm span đến độ dài giới hạn, dự đoán xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* antecedent rồi ghép cụm.
5. **LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* sinh:** trích đại từ và tiền đề bằng prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*. Dễ với câu ngắn, khó với thực thể hiếm và văn bản dài.

**Đánh giá.** MUC, B³, CEAF, BLANC và LEA nhìn các mặt khác nhau của chất lượng cụm. CoNLL F1 trung bình MUC, B³, CEAF-φ4, bài nêu mốc khoảng 83 trên CoNLL-2012.

**Các ca khó:** mô tả xác định cách xa nhiều trang, liên hệ ngầm “bánh xe” của chiếc xe đã nêu, đại từ bị lược trong tiếng Trung/Nhật và tham chiếu tiến như “When she walked in, Mary smiled.” Bridging là liên hệ giữa hai thực thể, cần tách khỏi đồng nhất thực thể.

![“Apple”, “the company” và “it” thuộc một cụm. “its products” và “them” thuộc cụm khác.](assets/coref-links.png)

*“Apple”, “the company” và “it” thuộc một cụm. “its products” và “them” thuộc cụm khác.*

## Thực hành

### Bước 1. Coreference thần kinh tiền huấn luyện

```python
import spacy
nlp = spacy.load("en_coreference_web_trf")   # experimental model
doc = nlp("Apple announced new products. The company said it would ship them soon.")
for cluster in doc._.coref_clusters:
    print(cluster, "->", [m.text for m in cluster])
```

Ví dụ cụm 1 có “Apple”, “The company”, “it”; cụm 2 có “new products”, “them”.

### Bước 2. Bộ giải đại từ theo luật

`code/main.py` tìm cụm viết hoa, đại từ và mô tả “the X”. Với mỗi đại từ, xét $K$ mention trước đó rồi chấm số/giống nếu phù hợp, khoảng cách và vai trò cú pháp, thường ưu tiên chủ ngữ. Ghép ứng viên điểm cao nhất.

### Bước 3. Dùng LLM

```python
prompt = f"""Text: {text}

List every pronoun and noun phrase that refers to a person or company.
Cluster them by what they refer to. Output JSON:
[{{"entity": "Apple", "mentions": ["Apple", "the company", "it"]}}, ...]
"""
```

LLM dễ ghép quá mức hai người khác nhau hoặc bỏ mention trong văn bản dài. Rà offset trong chuỗi nguồn và đối chiếu ID cụm.

### Bước 4. Đánh giá

Script CoNLL tính trung bình MUC, B³ và CEAF-φ4. Với bộ nội bộ, thêm precision/recall phát hiện mention và F1 liên kết.

## Các lỗi thường gặp

Cụm singleton quá nhiều có thể được B³ chấm khoan dung hơn MUC. Văn bản trên 2.000 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* có thể giảm khoảng 15 điểm F1 theo ví dụ. Luật giới cố định dễ sai với người phi nhị nguyên, tổ chức hay động vật. Với hàng chục đoạn, cân nhắc cửa sổ trượt rồi hợp nhất cụm.

## Áp dụng

| Trường hợp | Phương án trong bài |
| --- | --- |
| Một tài liệu tiếng Anh | `en_coreference_web_trf` của spaCy-experimental hoặc neural coref trong AllenNLP |
| Kho nhiều ngôn ngữ | Mô hình span-based/XLM-R đã học trên dữ liệu có nhãn ở các ngôn ngữ cần dùng |
| Nối sự kiện qua tài liệu | Mô hình end-to-end chuyên đồng tham chiếu sự kiện liên tài liệu |
| Baseline LLM để thử nhanh | GPT-4o hoặc Claude với prompt đầu ra có cấu trúc |
| Hội thoại triển khai | Mô hình thần kinh chính, luật dự phòng và kiểm tra tay với slot quan trọng |

Ghép quy trình theo thứ tự NER, coreference, rồi hợp nhất các cụm đề cập được giải vào danh sách thực thể. Tác vụ phía sau nhận một thực thể cho cả cụm.

## Đầu ra của bài

Lưu tại `outputs/skill-coref-picker.md`.

```markdown
---
name: coref-picker
description: Chọn mô hình, tích hợp và đánh giá đồng tham chiếu.
version: 1.0.0
phase: 5
lesson: 24
tags: [nlp, coref, information-extraction]
---

1. Chọn luật, span thần kinh, prompt LLM hay lai theo miền và phạm vi tài liệu.
2. Ghi checkpoint.
3. Tích hợp tokenize → NER → coref → tác vụ đích.
4. Tính CoNLL F1 (MUC, B³, CEAF-φ4), precision/recall mention và rà tay 20 tài liệu.
Với trên 2.000 token, thử cửa sổ trượt và gộp; kiểm tra thiên lệch của luật giới.
```

## Bài tập

1. **Dễ.** Chạy bộ luật của `code/main.py` trên năm đoạn tự viết, đo đúng liên kết so nhãn chuẩn.
2. **Vừa.** Dùng mô hình tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* trên một bài báo, so cụm với nhãn tay và ghi lỗi.
3. **Khó.** Ghép NER với coreference. Đo tăng độ phủ thực thể so NER riêng trên 100 bài.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Mention | Span dùng để chỉ thực thể |
| Antecedent | Cụm được một tham chiếu về sau trỏ tới |
| Cluster | Tập mention của một thực thể |
| Anaphora | Trỏ về mention ở trước |
| Cataphora | Trỏ tới mention ở sau |
| Bridging | Quan hệ ngầm, ví dụ bánh xe của xe đã nhắc |
| CoNLL F1 | Trung bình F1 của MUC, B³ và CEAF-φ4 |

## Đọc thêm

- [Jurafsky & Martin, SLP3 Ch. 26 — Coreference Resolution and Entity Linking](https://web.stanford.edu/~jurafsky/slp3/26.pdf) · Chương đồng tham chiếu và liên kết thực thể.  
- [Lee et al. (2017). End-to-end Neural Coreference Resolution](https://arxiv.org/abs/1707.07045) · Mô hình end-to-end dựa trên span.  
- [Joshi et al. (2020). SpanBERT](https://arxiv.org/abs/1907.10529) · SpanBERT.  
- [Pradhan et al. (2012). CoNLL-2012 Shared Task](https://aclanthology.org/W12-4501/) · CoNLL-2012.  
- [Hobbs (1978). Resolving Pronoun References](https://www.sciencedirect.com/science/article/pii/0024384178900064) · Luật giải đại từ Hobbs.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/chunking-strategies-rag) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/entity-linking)
