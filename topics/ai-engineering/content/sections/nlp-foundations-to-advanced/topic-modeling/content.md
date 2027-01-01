---
schema: 1
id: topic-modeling
legacyId: phase-05-nlp-foundations-to-advanced/15-topic-modeling
title: Mô hình chủ đề — LDA và BERTopic
order: 15
numLabel: "15"
durationMin: 45
type: Lý thuyết
language: Python
prereq: Phase 05, bài 02–03
summary: LDA biểu diễn tài liệu bằng hỗn hợp chủ đề. BERTopic tìm cụm tài liệu
  trong không gian embedding.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/15-topic-modeling/docs/en.md
---

## Vấn đề

Cần biết hàng nghìn ticket, bài báo hay tweet đang bàn chuyện gì dù chưa có nhãn hoặc số lớp. LDA (2003) suy diễn phân phối chủ đề ở mỗi tài liệu, từng chủ đề có phân phối từ. BERTopic gom cụm văn bản theo ngữ nghĩa, rút từ đại diện bằng c-TF-IDF và thường cho một nhãn mỗi tài liệu. Chọn theo độ dài, hỗn hợp chủ đề và ngân sách.

Ví dụ là 10.000 ticket hỗ trợ, 50.000 bài báo hoặc 200.000 tweet. Ta cần biết chủ đề xuất hiện trong cả kho mà không phải đọc từng mục và cũng chưa biết có bao nhiêu nhóm. LDA suy diễn Bayes và hữu ích khi cần hỗn hợp nhiều chủ đề trong tài liệu. BERTopic (2020) dùng embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*, giảm chiều và phân cụm, phù hợp với văn bản ngắn cần nhận ra nghĩa gần nhau dù ít từ trùng. Việc gán một nhãn cho tài liệu có thể làm mất các chủ đề xen nhau trong văn bản dài.

## Khái niệm

```mermaid
flowchart TD
    C["Kho chưa gán nhãn"]
    C --> A["LDA: đếm từ rồi suy hỗn hợp chủ đề"]
    C --> B["BERTopic: embedding → UMAP → HDBSCAN"]
    A --> X["Phân phối chủ đề và từ"]
    B --> Y["Cụm và từ đại diện c-TF-IDF"]
```

**LDA.** Giả sử sinh mỗi từ bằng cách lấy một chủ đề từ hỗn hợp của tài liệu rồi lấy từ từ phân phối của chủ đề. Dựa vào quan sát từ để suy ngược bằng collapsed Gibbs hoặc variational Bayes. `doc_topic` có cỡ `(n_docs,n_topics)`, `topic_word` có cỡ `(n_topics,vocab_size)`. Mỗi hàng cộng thành 1 khi chuẩn hóa.

**BERTopic.** MiniLM-L6-v2 tạo embedding 384 chiều, UMAP giảm về khoảng 5 chiều, HDBSCAN tạo cụm mật độ và nhãn nhiễu −1. Gộp từ theo cụm rồi dùng c-TF-IDF tìm từ đặc trưng. Có thể bật xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* thành viên mềm tùy cấu hình.

![Trong ví dụ tổng hợp, tỷ trọng chủ đề C tăng từ 19% lên 50% qua năm giai đoạn.](assets/topic-drift.png)

*Trong ví dụ tổng hợp, tỷ trọng chủ đề C tăng từ 19% lên 50% qua năm giai đoạn.*

## Thực hành

### Bước 1. LDA qua scikit-learn

```python
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.decomposition import LatentDirichletAllocation
import numpy as np


def fit_lda(documents, n_topics=5, max_features=1000):
    cv = CountVectorizer(
        max_features=max_features,
        stop_words="english",
        min_df=2,
        max_df=0.9,
    )
    X = cv.fit_transform(documents)
    lda = LatentDirichletAllocation(
        n_components=n_topics,
        random_state=42,
        max_iter=50,
        learning_method="online",
    )
    doc_topic = lda.fit_transform(X)
    feature_names = cv.get_feature_names_out()
    return lda, cv, doc_topic, feature_names


def print_top_words(lda, feature_names, n_top=10):
    for idx, topic in enumerate(lda.components_):
        top_idx = np.argsort(-topic)[:n_top]
        words = [feature_names[i] for i in top_idx]
        print(f"topic {idx}: {' '.join(words)}")
```

Bỏ stopword và lọc từ rất hiếm hoặc quá thường bằng min_df, max_df. LDA dùng số đếm nên dùng CountVectorizer.

### Bước 2. BERTopic

```python
from bertopic import BERTopic

topic_model = BERTopic(
    embedding_model="sentence-transformers/all-MiniLM-L6-v2",
    min_topic_size=15,
    verbose=True,
)

topics, probs = topic_model.fit_transform(documents)
info = topic_model.get_topic_info()
print(info.head(20))
valid_topics = info[info["Topic"] != -1]["Topic"].tolist()
for topic_id in valid_topics[:5]:
    print(f"topic {topic_id}: {topic_model.get_topic(topic_id)[:10]}")
```

Lọc `Topic != -1` để bỏ nhóm nhiễu. `min_topic_size` mặc định 10 trong mô tả của bài. Ví dụ đặt 15, với kho trên 10.000 có thể thử 50–100.

### Bước 3. Đánh giá chủ đề

**c_v coherence** dùng NPMI của cặp từ đầu trên cửa sổ chạy rồi tính cosine trên vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* ngữ cảnh. Dùng `gensim.models.CoherenceModel(coherence="c_v")`. **Đa dạng** đo tỉ lệ từ đứng đầu duy nhất. **Đọc tay** xem mỗi cụm từ có biểu hiện một chủ đề nhất quán không.

Trong coherence, NPMI là thông tin tương hỗ điểm đã chuẩn hóa. Tính từ những lần cặp từ cùng rơi trong cửa sổ rồi gộp các điểm thành vector ngữ cảnh để so cosine. Đa dạng chủ đề lấy số từ khác nhau chia cho tổng số vị trí trong các danh sách top từ. Sau cùng, đọc danh sách để xem người dùng có thể đặt tên nhất quán cho từng nhóm không.

## Chọn theo tình huống

| Tình huống | Lựa chọn |
| --- | --- |
| Tweet, tiêu đề, review ngắn; ưu tiên liên hệ nghĩa | BERTopic |
| Tài liệu dài hoặc cần phân phối nhiều chủ đề | LDA |
| Thiếu compute/GPU, triển khai nhỏ | LDA hoặc NMF |
| Muốn LLM đặt tên chủ đề | BERTopic hoặc phân cụm rồi gọi LLM |

Embedding có giới hạn số token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*. Với tài liệu dài, chia và tổng hợp trước khi gom cụm hoặc dùng LDA.

## Áp dụng

BERTopic phù hợp văn bản ngắn. Gensim LdaModel và sklearn LDA là các cách cổ điển. NMF phân rã không âm nhanh. Top2Vec có quy trình embedding tương tự, FASTopic là lựa chọn để benchmark khi kho rất lớn. Có thể hỏi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* đặt tên dựa trên từ đầu và ví dụ cụm.

## Đầu ra của bài

Lưu tại `outputs/skill-topic-picker.md`.

```markdown
---
name: topic-picker
description: Chọn LDA, NMF, BERTopic, Top2Vec hay FASTopic theo kho.
version: 1.0.0
phase: 5
lesson: 15
tags: [nlp, topic-modeling]
---

1. Chọn thuật toán và nêu lý do.
2. Mốc thử n_topics = max(5, round(sqrt(n_docs))). Thử giới hạn 200 nếu kho dưới 40.000 văn bản, đo thêm chi phí nếu vượt. Ghi min_df, max_df và encoder.
3. Đo c_v qua Gensim, đa dạng, đọc tay 20 mẫu.
4. Tìm chủ đề rác chứa stopword ở LDA và cụm -1 quá lớn ở BERTopic.
Chia tài liệu vượt cửa sổ encoder. Với văn bản dưới 10 token hoặc chủ đề chạy dưới 5/trên 200 trên kho nhỏ, đo độ mạch lạc và mức tách quá chi tiết trước khi chọn.
```

## Bài tập

1. **Dễ.** Chạy LDA 5 chủ đề trên 20 Newsgroups. In 10 từ đầu, đặt tên bằng tay, so với lớp thật.
2. **Vừa.** Chạy BERTopic cùng tập con. So số chủ đề, từ đại diện và độ mạch lạc với LDA.
3. **Khó.** Đo c_v cho hai phương pháp với 5, 10, 20, 50 chủ đề, vẽ đường và nhận xét cách ổn định hơn. Với BERTopic, ghi cách giảm hoặc gom cụm tới số đích.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Chủ đề | Phân phối từ hoặc cụm tài liệu |
| Mixed membership | Một tài liệu thuộc nhiều chủ đề theo tỉ lệ |
| UMAP | Giảm chiều và cố giữ cấu trúc lân cận |
| HDBSCAN | Phân cụm mật độ có nhãn nhiễu −1 |
| c_v | Độ mạch lạc của nhóm từ đầu |

## Đọc thêm

- [Blei, Ng, Jordan (2003). Latent Dirichlet Allocation](https://www.jmlr.org/papers/volume3/blei03a/blei03a.pdf) · LDA gốc.  
- [Grootendorst (2022). BERTopic: Neural topic modeling with a class-based TF-IDF procedure](https://arxiv.org/abs/2203.05794) · BERTopic và c-TF-IDF.  
- [Röder, Both, Hinneburg (2015). Exploring the Space of Topic Coherence Measures](https://svn.aksw.org/papers/2015/WSDM_Topic_Evaluation/public.pdf) · Các thước đo coherence.  
- [BERTopic documentation](https://maartengr.github.io/BERTopic/) · Cấu hình và ví dụ BERTopic.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/information-retrieval-search) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/text-generation-pre-transformer)
