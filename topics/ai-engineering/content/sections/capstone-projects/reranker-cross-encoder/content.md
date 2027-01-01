---
schema: 1
id: reranker-cross-encoder
legacyId: phase-19-capstone-projects/66-reranker-cross-encoder
title: Bộ xếp hạng lại Cross-Encoder
order: 64
numLabel: "66"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 11 bài 06 (RAG ), Phase 11 bài 07 (RAG nâng cao); nền tảng Phase
  19 Track B (bài 20-29); Phase 19 bài 65 (truy xuất lai cung cấp đầu vào cho
  giai đoạn này)
summary: Một bi-encoder tạo embedding cho truy vấn và tài liệu một cách độc lập.
  Một cross-encoder nối chúng lại và đọc cả hai cùng lúc. Cross-encoder là người
  đọc thông minh nhất và chậm nhất. Khi được dùng làm giai đoạn thứ hai trên
  top-k của bi-encoder, nó bù lại chi phí của mình.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/66-reranker-cross-encoder/docs/en.md
---

## Mục tiêu học tập
- Phân biệt bộ truy xuất *(chú thích: thành phần tìm tài liệu liên quan)* bi-encoder với bộ xếp hạng lại *(chú thích: xếp lại kết quả tìm kiếm theo độ liên quan)* cross-encoder theo dạng đầu vào, số tham số, và chi phí mỗi truy vấn.
- Tự cài đặt một cross-encoder nhỏ như một khối transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* tiếp nhận một chuỗi (truy vấn, tài liệu) được đóng gói và xuất ra một vô hướng độ liên quan.
- Nối một pipeline hai giai đoạn truy xuất-rồi-xếp-hạng-lại: truy xuất top-N bằng một bộ truy xuất rẻ, xếp hạng lại N thành top-K bằng cross-encoder, trả về K.
- Đo đánh đổi độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* so với chất lượng trên một tập dữ liệu mẫu nhỏ và chọn N đúng cho một ngân sách độ trễ cho trước.

## Vấn đề

Một bi-encoder ánh xạ truy vấn và tài liệu vào cùng một không gian vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* và xếp hạng bằng cosine. Hai phép mã hóa không bao giờ thấy nhau. Model phải nén mọi thứ hữu ích về một tài liệu vào một vector duy nhất, mù đối với truy vấn. Điều này nhanh - một embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* cho mỗi tài liệu lúc lập chỉ mục và một cho mỗi truy vấn lúc truy vấn - và đó là cách duy nhất để xếp hạng ở quy mô kho tài liệu.

Cái giá là độ chính xác. Hai tài liệu có cùng chủ đề tổng thể có thể có embedding gần như giống hệt nhau ngay cả khi một trong hai trả lời được truy vấn còn cái kia thì không. Bi-encoder không phân biệt được chúng.

Cross-encoder giải quyết điều này bằng cách đọc truy vấn và tài liệu cùng nhau. Model nhận `[query] [SEP] [document]` như một chuỗi duy nhất, chạy cơ chế chú ý *(chú thích: cách mô hình cân nhắc phần đầu vào liên quan (attention))* đầy đủ xuyên qua chỗ nối, và tạo ra một vô hướng độ liên quan. Mỗi token của tài liệu có thể chú ý đến mỗi token của truy vấn. Model quyết định điểm với toàn bộ ngữ cảnh.

Cái giá là thông lượng. Trong khi bi-encoder tạo embedding một lần rồi truy vấn mãi mãi, cross-encoder chạy một lần cho mỗi cặp (truy vấn, tài liệu). Với một kho tài liệu 10 triệu tài liệu, đó là 10 triệu lượt lan truyền xuôi mỗi truy vấn. Không thể chạy trong ngân sách một yêu cầu.

Giải pháp là chia giai đoạn. Dùng bi-encoder để lấy top-N. Dùng cross-encoder để xếp hạng lại N thành top-K. N nhỏ (50 đến 200) và mức tăng chất lượng của cross-encoder tập trung đúng chỗ quan trọng. Tổng độ trễ vẫn nằm trong ngân sách yêu cầu. Tổng chất lượng là chất lượng của cross-encoder, bị chặn trên bởi recall của bi-encoder tại N.

## Khái niệm

```mermaid
flowchart LR
  Query[Query] --> Bi[Bi-Encoder Retriever]
  Corpus[Corpus] --> Bi
  Bi --> TopN[Top-N Candidates]
  TopN --> Cross[Cross-Encoder]
  Query --> Cross
  Cross --> TopK[Top-K Reranked]
```

### Dạng đầu vào của cross-encoder

Cách đóng gói chuẩn là `[CLS] query_tokens [SEP] document_tokens [SEP]`. Đầu ra tại vị trí CLS được đưa vào một đầu ra tuyến tính duy nhất để xuất ra vô hướng độ liên quan. Một số cài đặt dùng mean-pooling thay vì CLS; khác biệt nhỏ. Điểm mấu chốt là model tạo ra một con số cho mỗi cặp.

Một cross-encoder 22 triệu tham số (lớp trọng số `ms-marco-MiniLM-L-6-v2` đã công bố) là điểm sản xuất điển hình. Các model nhỏ hơn mất chất lượng nhanh hơn mức chúng tiết kiệm độ trễ. Các model lớn hơn (ví dụ `bge-reranker-v2-m3` với 568 triệu tham số) được dành cho xếp hạng lại ngoại tuyến hoặc cho xếp hạng lại trang đầu khi K nhỏ.

### Vì sao bài này huấn luyện một model tí hon

Một cross-encoder thật là một encoder transformer được tinh chỉnh. Trong sản xuất bạn nạp một điểm lưu (checkpoint) và chạy nó. Trong bài này mục tiêu là cho bạn thấy dạng của model và dạng của đường cong độ trễ-chất lượng, không phải huấn luyện một bộ xếp hạng đạt trình độ hiện đại nhất. Vì vậy chúng ta xây một `nn.Module` nhỏ với một khối transformer, cơ chế chú ý đa đầu (mặc định 4 đầu), và một đầu hồi quy. Nó được khởi tạo tất định từ một seed để bản minh họa tái lập được mà không cần trọng số trên đĩa.

Model đồ chơi học được dạng đúng từ tập dữ liệu mẫu: các cặp truy vấn-tài liệu liên quan có điểm dự đoán cao hơn các cặp không liên quan. Pipeline đầu-cuối xếp hạng lại đầu ra của bi-encoder và top-k của lần xếp hạng lại tương quan với nhãn vàng.

### Độ trễ so với chất lượng

Pipeline hai giai đoạn có một tham số điều chỉnh: N. Quét N từ 5 đến 100 trên một tập truy vấn giữ lại và bạn có đường cong.

| N | Recall@1 của giai đoạn 2 | Lượt lan truyền xuôi cross-encoder mỗi truy vấn | Độ trễ |
|---|--------------------|---------------------------------------|---------|
| 5 | 0.62 | 5 | thấp |
| 20 | 0.81 | 20 | trung bình |
| 50 | 0.86 | 50 | cao |
| 100 | 0.86 | 100 | rất cao |

Các con số trên minh họa cho dạng đường cong, không phải đo đạc từ tập mẫu này. Dạng đường cong là thật. Luôn có một điểm gấp khúc khoảng 20 đến 50 ứng viên nơi mức tăng của xếp hạng lại bão hòa. Quá điểm gấp khúc đó bạn đang trả giá mà không được gì.

Chọn N từ đường cong đánh giá cộng ngân sách độ trễ. Cross-encoder không thể nâng recall cao hơn recall của bi-encoder tại N, nên N thấp chặn chất lượng, không chỉ chặn độ trễ.

![Sơ đồ minh họa](assets/rerank-funnel.png)

## Xây dựng

`code/main.py` cài đặt:

- `CrossEncoder` - một `torch.nn.Module` nhỏ: embedding token, một khối transformer với cơ chế chú ý đa đầu và feedforward, đầu mean-pooling tạo ra một vô hướng.
- `tokenize_pair(query, document)` - đóng gói hai chuỗi thành một chuỗi id duy nhất với type id đánh dấu ranh giới, tất định và chỉ dùng thư viện chuẩn.
- `train_tiny(pairs)` - một lượt huấn luyện có giám sát trên một danh sách bộ ba (truy vấn, tài liệu, độ liên quan) được dán nhãn thủ công, để model tạo ra điểm hợp lý trên tập mẫu.
- `rerank(query, candidates, top_k)` - giao diện sản xuất.
- `pipeline(query, retriever, top_n, top_k)` - luồng hai giai đoạn.
- Một `main()` minh họa nạp kho tài liệu theo mẫu của bài 65, truy xuất top-N, xếp hạng lại thành top-K, in cả hai danh sách cạnh nhau, và báo cáo độ trễ của từng giai đoạn.

Chạy nó:

```bash
python3 code/main.py
```

Đầu ra cho thấy top-N của bi-encoder, top-K của cross-encoder, và một bản tóm tắt thời gian. Cross-encoder mất lâu hơn mỗi lần gọi nhưng không chạy trên toàn kho tài liệu. Tổng hai giai đoạn vẫn nằm trong ngân sách yêu cầu trong khi chọn ra câu trả lời mà bi-encoder xếp hạng thứ hai hoặc thứ ba.

## Các kiểu lỗi mà bản minh họa sẽ che giấu

**Cross-encoder không đối xứng.** `rerank(q, d)` và `rerank(d, q)` là hai điểm khác nhau. Luôn đưa truy vấn vào trước. Nếu bạn vô tình đảo, recall sụp đổ.

**N quá thấp để lộ lỗi.** Nếu bạn đặt N = K, cross-encoder có thể sắp xếp lại K ứng viên nhưng không thể mang ứng viên mới vào top K. Recall tại K không thể thay đổi, nên mức tăng trông bằng không. Hãy chọn N ít nhất gấp ba lần K.

**Dữ liệu huấn luyện rò rỉ vào đánh giá.** Nếu các cặp huấn luyện dán nhãn thủ công có chứa các truy vấn đánh giá, việc xếp hạng lại trông như phép màu. Tách nghiêm ngặt huấn luyện và đánh giá, ngay cả trên một tập mẫu.

**Trọng số sản xuất dày đặc.** Một cross-encoder 22 triệu tham số nặng 88MB ở float32. Lên kế hoạch bộ nhớ của máy chủ model trước khi hứa p95 dưới 100ms.

**Gom lô quan trọng.** Một cross-encoder thật chạy N ứng viên trong một lô. Bài này làm điều đó trong `_batch_encode`, hàm xây các tensor id và type-id theo lô với `torch.tensor(...)` và chạy một lượt lan truyền xuôi. Bỏ gom lô thì độ trễ nhân lên N lần.

## Sử dụng

Các mẫu trong môi trường sản xuất:

- Ghim bi-encoder, cross-encoder, và N cùng nhau. Thay đổi bất kỳ cái nào làm mất hiệu lực đánh giá.
- Lưu cache đầu ra của bộ xếp hạng lại theo băm (truy vấn, document_id). Cùng truy vấn trên một kho tài liệu ổn định xếp hạng lại ra cùng thứ tự; cache trúng giúp bạn cắt độ trễ miễn phí.
- Ghi log điểm cross-encoder của hạng 1. Một truy vấn có điểm top-1 dưới một ngưỡng riêng của kho tài liệu là một kết quả ngoài miền; báo nó cho LLM là "tôi không chắc".

## Phát hành

Bài 68 đánh giá pipeline hai giai đoạn này đầu-cuối. Bài 69 nối bộ xếp hạng lại này phía sau bộ truy xuất lai từ bài 65 và phía trước bộ tạo câu trả lời. Bộ xếp hạng lại là giai đoạn thứ hai của hệ thống đầu-cuối.

## Bài tập

1. Quét N từ 5 đến 50 và vẽ recall@1 của đầu ra đã xếp hạng lại. Tìm điểm gấp khúc trên tập mẫu này.
2. Huấn luyện cross-encoder mười epoch thay vì một. Đo biên điểm giữa các cặp dương và âm ở mỗi epoch.
3. Thay mean-pooling bằng đầu token CLS. So sánh hội tụ trên tập mẫu này.
4. Thêm một đầu cross-encoder thứ hai dự đoán nhãn nhị phân "câu trả lời này có trong tài liệu không". Dùng cả hai đầu khi suy luận; một để xếp hạng, một để đặt ngưỡng.
5. Thay bi-encoder giả lập tất định bằng cái từ bài 65 và nối hai giai đoạn lại. Đo thay đổi ở top-K so với chỉ bi-encoder.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| Bi-encoder | "Bộ truy xuất vector" | Mã hóa truy vấn và tài liệu độc lập; cosine xếp hạng chúng |
| Cross-encoder | "Bộ xếp hạng lại" | Mã hóa (truy vấn, tài liệu) cùng nhau; xuất ra một vô hướng độ liên quan |
| Pipeline hai giai đoạn | "Truy xuất rồi xếp hạng lại" | Bộ truy xuất rẻ trả về N, bộ xếp hạng lại đắt giữ K |
| N (ngân sách ứng viên) | "Nhóm xếp hạng lại" | Số ứng viên mà cross-encoder chấm điểm mỗi truy vấn |
| Đầu mean-pooling | "Trung bình lớp ẩn cuối" | Lấy trung bình đầu ra lớp cuối của encoder thành một vector |

## Đọc thêm

- Nogueira, Cho, "Passage Re-ranking with BERT", 2019 - bài báo chuẩn về bộ xếp hạng cross-encoder
- Reimers, Gurevych, "Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks", 2019 - về bi-encoder so với cross-encoder
- [SentenceTransformers Cross-Encoders documentation](https://www.sbert.net/examples/applications/cross-encoder/README.html)
- [BGE Reranker v2 model card](https://huggingface.co/BAAI/bge-reranker-v2-m3)
- Phase 19 bài 65 - bộ truy xuất lai cung cấp đầu vào cho giai đoạn xếp hạng lại này
- Phase 19 bài 68 - đánh giá đo mức tăng mà việc xếp hạng lại này mang lại

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/hybrid-retrieval-bm25-dense) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/query-rewriting-hyde)
