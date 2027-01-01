---
schema: 1
id: hybrid-retrieval-bm25-dense
legacyId: phase-19-capstone-projects/65-hybrid-retrieval-bm25-dense
title: Truy xuất lai với BM25 và embedding dày đặc
order: 63
numLabel: "65"
durationMin: 90
type: Thực hành
language: Python
prereq: Phase 11 bài 04 (embedding ), 06 (RAG ); nền tảng Phase 19 Track B (bài
  20-29); Phase 19 bài 64 (chiến lược chia đoạn)
summary: Truy xuất từ vựng và truy xuất ngữ nghĩa thất bại trên hai phân bố truy
  vấn trái ngược nhau. Truy xuất lai với hợp nhất thứ hạng nghịch đảo không nội
  suy, nó bỏ phiếu - và lá phiếu thắng trên mọi lớp truy vấn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense/docs/en.md
---

## Mục tiêu học tập
- Tự cài đặt BM25 theo công thức Robertson và Sparck Jones, với trọng số trường, chuẩn hóa độ dài tài liệu, và k1, b có thể điều chỉnh.
- Xây dựng bộ truy xuất *(chú thích: thành phần tìm tài liệu liên quan)* dày đặc trên nền một embedding giả lập tất định để vòng lặp chạy ngoại tuyến.
- Cài đặt hợp nhất thứ hạng nghịch đảo đúng như Cormack, Clarke và Buettcher công bố năm 2009, và giải thích vì sao nó trội hơn nội suy có trọng số điểm.
- Tinh chỉnh hằng số k của RRF và trọng số theo từng phương thức và đọc các đánh đổi trên một tập dữ liệu mẫu nhỏ.

## Vấn đề

Tìm kiếm từ vựng thắng khi truy vấn mang một định danh nguyên văn mà kho tài liệu chứa nguyên văn. Một truy vấn `AbortMultipartOnFail` trả về đúng hàm Go qua BM25 trong vài micro giây. Cùng truy vấn đó, khi được tạo embedding, nằm ở ranh giới ba cụm tương đồng và bộ truy xuất dày đặc xếp sai tệp lên đầu.

Tìm kiếm dày đặc thắng khi truy vấn được diễn đạt lại khác xa các token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* nguyên văn trong kho tài liệu. Người dùng hỏi "làm sao xử lý các tải lên bị hủy" chưa bao giờ gõ từ abort hay multipart. BM25 trả về đoạn tài liệu về "uploading large files" vì trang đó chứa từ uploads. Truy xuất dày đặc tìm ra hàm abort mà phần tóm tắt có nhắc tới việc hủy.

Lựa chọn giữa hai cách không cố định. Phân bố truy vấn mới là biến số. Một hệ thống RAG sản xuất xử lý cả hai lớp từ cùng một endpoint, nên truy xuất phải xử lý cả hai cùng lúc. Đó là truy xuất lai. Bước hợp nhất là phần phải chính xác.

## Khái niệm

```mermaid
flowchart LR
  Query[Query] --> BM25[BM25 Index]
  Query --> Dense[Dense Index]
  BM25 --> RanksA[Ranked List A]
  Dense --> RanksB[Ranked List B]
  RanksA --> RRF[Reciprocal Rank Fusion]
  RanksB --> RRF
  RRF --> Top[Top-k Chunks]
```

### BM25 trong một đoạn văn

BM25 chấm điểm một cặp truy vấn-tài liệu bằng cách cộng, trên các thuật ngữ truy vấn, một hệ số nghịch đảo tần suất tài liệu nhân với một hệ số tần suất thuật ngữ bão hòa có kèm hiệu chỉnh chuẩn hóa độ dài. Hai nút vặn. `k1` điều khiển độ bão hòa tần suất thuật ngữ; mặc định 1.5 là khuyến nghị đã công bố và bạn không nên thay đổi nó nếu không có bộ đánh giá chuẩn *(chú thích: bộ bài kiểm tra cố định để so sánh mô hình)*. `b` điều khiển mức độ quan trọng của độ dài tài liệu; mặc định 0.75 nói rằng tài liệu dài bị phạt, nhưng không phạt tuyến tính.

Công thức IDF dùng định nghĩa Robertson và Sparck Jones đã làm mượt, tức là `log((N - df + 0.5) / (df + 0.5) + 1)`. Số cộng một bên trong log giữ cho IDF dương khi một thuật ngữ xuất hiện trong hơn một nửa kho tài liệu. Điều này quan trọng với stopword, vốn xuất hiện trong hầu hết tài liệu, và với các kho tài liệu nhỏ nơi một thuật ngữ phổ biến có thể vượt mốc nửa kho.

Trọng số trường cho phép bạn báo cho BM25 rằng một khớp trên tên ký hiệu có giá trị hơn một khớp trong thân. Cài đặt là một hệ số nhân trên số lần thuật ngữ xuất hiện khi lập chỉ mục, không phải lúc chấm điểm. Điều đó giữ phép toán giống hệt và tránh một điểm riêng cho từng trường.

### Truy xuất dày đặc trong một đoạn văn

Tạo embedding cho từng đoạn thành một vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* chiều cố định bằng một embedding model. Lúc truy vấn, tạo embedding cho truy vấn, xếp hạng mọi đoạn theo cosine, và trả về top-k. Model là biến quyết định chất lượng. Bản thân thuật toán truy xuất chỉ có hai dòng: tích vô hướng và sắp xếp.

Bài này dùng một embedding dựa trên băm tất định để bạn đọc được phép toán hợp nhất mà không cần gọi mạng. Hàm băm cộng các độ lệch khóa theo token vào một vector 96 chiều rồi chuẩn hóa. Thứ hạng cosine là tất định qua các lần chạy, đó là điều bộ kiểm thử yêu cầu.

### Hợp nhất thứ hạng nghịch đảo, công thức đã công bố

Hai danh sách xếp hạng. Với mỗi ứng viên xuất hiện trong một trong hai danh sách, cộng các đóng góp thứ hạng nghịch đảo của nó. Bài báo năm 2009 dùng `1 / (k + rank)` với k bằng 60 làm mặc định. Sắp xếp theo tổng điểm. Đó là toàn bộ thuật toán.

Hằng số k = 60 đã công bố không tùy tiện. Với k = 60, đóng góp ở hạng 1 là 1 / 61 và đóng góp ở hạng 10 là 1 / 70. Đóng góp giảm chậm nên các ứng viên sâu vẫn bỏ phiếu. k nhỏ khiến các kết quả đầu trội hơn. k lớn làm phẳng đường cong đóng góp.

Hai nút điều chỉnh trong cài đặt của chúng ta. Hằng số `k`. Một cặp trọng số theo từng phương thức để bạn có thể tăng BM25 hoặc dày đặc khi đã có bằng chứng trước rằng một cách tốt hơn trên kho tài liệu của bạn. Nhân đóng góp thứ hạng với trọng số là cách cài đặt nguyên lý đơn giản nhất; nó giữ nguyên dạng suy giảm theo hạng và không phụ thuộc thang đo.

### Vì sao hợp nhất trội hơn nội suy có trọng số điểm

Điểm BM25 không bị chặn và phụ thuộc kho tài liệu. Độ tương đồng cosine bị chặn trong -1 đến 1. Một tổ hợp tuyến tính `alpha * bm25 + (1 - alpha) * cosine` đòi hỏi tinh chỉnh alpha theo từng kho tài liệu và hỏng mỗi lần bạn lập lại chỉ mục. Hợp nhất dựa trên thứ hạng thì không. Hai thứ hạng có thể so sánh được giữa các phương thức. Đường cơ sở RRF đã công bố đánh bại nội suy điểm trên mọi track TREC công khai từ năm 2010.

Đây cũng là lập luận bạn nghe về RankFusion so với RRF trong tài liệu Vespa và Weaviate. Họ đi đến cùng kết luận: hãy giữ dựa trên thứ hạng trừ khi bạn có bằng chứng rất mạnh để nội suy điểm.

![Sơ đồ minh họa](assets/rrf-fusion.png)

## Xây dựng

`code/main.py` cài đặt:

- `tokenize(text)` - một bộ tách token *(chú thích: công cụ chia văn bản thành token (tokenizer))* bằng regex nhanh.
- `BM25Index` - có trọng số trường, với `add` và `search` cùng k1, b điều chỉnh được.
- `mock_embed`, `DenseIndex` - cùng embedding tất định như bài 64 để các đoạn so sánh được.
- `rrf(rankings, k, weights)` - phép hợp nhất đã công bố với trọng số đa phương thức.
- `HybridRetriever` - kết hợp BM25 và dày đặc.
- Một `main()` minh họa nạp một kho tài liệu mẫu nhỏ, chạy ba truy vấn nhắm vào điểm mạnh và điểm yếu của từng bộ truy xuất, và in thứ hạng mà mỗi phương thức tạo ra cùng danh sách đã hợp nhất.

Chạy nó:

```bash
python3 code/main.py
```

Đọc đầu ra minh họa đặt cạnh nhau. Truy vấn định danh nguyên văn rơi vào BM25 hạng 1, dày đặc hạng 4, RRF hạng 1. Truy vấn diễn đạt lại rơi vào BM25 hạng 6, dày đặc hạng 1, RRF hạng 1. Truy vấn mơ hồ rơi vào BM25 hạng 3, dày đặc hạng 3, RRF hạng 1. Phép hợp nhất không phải là yếu tố phá thế hòa; nó là hệ thống thắng trên mọi lớp truy vấn.

## Tinh chỉnh các nút điều chỉnh

| Nút | Mặc định | Tăng lên khi | Giảm xuống khi |
|------|---------|----------------|------------------|
| BM25 k1 | 1.5 | Thuật ngữ lặp lại trong tài liệu và bạn muốn tần suất có ý nghĩa hơn | Tài liệu ngắn và việc lặp thuật ngữ là nhiễu |
| BM25 b | 0.75 | Tài liệu dài thực sự nói ít hơn trên mỗi từ | Độ dài tài liệu không tương quan với chủ đề |
| RRF k | 60 | Các ứng viên sâu nên tiếp tục bỏ phiếu | Top-1 nên trội hơn |
| Trọng số BM25 | 1.0 | Kho tài liệu chứa định danh nguyên văn và truy vấn khớp chúng | Truy vấn của bạn do người dùng diễn đạt lại |
| Trọng số dày đặc | 1.0 | Truy vấn được diễn đạt lại | Truy vấn là nguyên văn |

Tinh chỉnh bằng cách chạy lại khung đánh giá của bài 68 trên tập truy vấn giữ lại của bạn, không phải bằng trực giác.

## Các kiểu lỗi mà bản minh họa sẽ che giấu

**Token ngoài từ vựng.** IDF của BM25 được tính từ kho tài liệu, nên các thuật ngữ chỉ có trong truy vấn đóng góp bằng không. Embedding dày đặc bịa ra một vector cho cùng thuật ngữ đó. Với các định danh ngoài kho tài liệu, phương thức dày đặc trả về các láng giềng trông có lý nhưng sai. Phép hợp nhất hấp thụ điều này vì BM25 trả về không gì và đóng góp thứ hạng biến mất, nhưng chỉ khi bạn khử trùng lặp theo tài liệu, không phải theo đoạn.

**Thống trị bởi stop token.** BM25 với từ "the" tạo ra thứ hạng đồng đều trên toàn kho tài liệu. Lọc stop token trong bộ lập chỉ mục hoặc chấp nhận rằng các thuật ngữ IDF cao vốn tự nhiên chiếm ưu thế.

**Nội dung giống hệt giữa các phương thức.** Nếu kho tài liệu của bạn đủ nhỏ để top-1 của BM25 cũng là top-1 của dày đặc, RRF cho bạn cùng top-1 với cùng các láng giềng. Đó là hành vi đúng, không phải thất bại, nhưng nó khiến phép hợp nhất trông vô hình. Thêm một cặp truy vấn đối kháng trong đánh giá để xác minh phép hợp nhất thực sự hoạt động.

## Sử dụng

Các mẫu trong môi trường sản xuất:

- Lập chỉ mục BM25 trong tiến trình; nút cổ chai là từ điển tần suất thuật ngữ, không phải các vector.
- Lập chỉ mục vector dày đặc trong một kho riêng (trong bài này chúng ta dùng danh sách phẳng; trong sản xuất bạn sẽ dùng HNSW).
- Chạy cả hai truy vấn song song; phép hợp nhất là một phép gộp thời gian hằng trên hợp của chúng.
- Lưu phương thức của từng kết quả truy xuất để bộ xếp hạng lại *(chú thích: xếp lại kết quả tìm kiếm theo độ liên quan)* phía sau có thể thấy phương thức nào đã bỏ phiếu cho nó.

## Phát hành

Bài 66 lấy top-k đã hợp nhất từ bài này và xếp hạng lại bằng một cross-encoder. Bài 68 đánh giá toàn bộ pipeline bằng precision, recall, MRR và nDCG. Bộ truy xuất lai trong bài này là giai đoạn đầu tiên của hệ thống đầu-cuối trong bài 69.

## Bài tập

1. Thay `mock_embed` bằng một model thật từ nhà cung cấp của bạn. Chạy lại bản minh họa và báo cáo thứ hạng chỉ-dày-đặc thay đổi thế nào trên truy vấn diễn đạt lại.
2. Thêm một phương thức thứ ba: tóm tắt đoạn được lập chỉ mục riêng và hợp nhất như danh sách xếp hạng thứ ba. Đo mức tăng.
3. Quét k của RRF qua 10, 30, 60, 100, 200. Vẽ đường cong recall@k từ bài 68. Báo cáo giá trị k nơi đường cong đạt đỉnh trên kho tài liệu của bạn.
4. Cài đặt BM25F đúng nghĩa (chuẩn hóa độ dài theo từng trường thay vì mẹo hệ số nhân) và so sánh trên một kho tài liệu nơi khớp ký hiệu quan trọng nhất.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| BM25 | "Tìm kiếm từ vựng" | Xếp hạng xác suất với idf x tf bão hòa x chuẩn hóa độ dài |
| RRF | "Hợp nhất thứ hạng" | Tổng của 1 / (k + rank) trên các danh sách xếp hạng; mặc định k = 60 |
| k1 | "Bão hòa TF" | Điều khiển mức một thuật ngữ lặp lại thôi cộng thêm điểm nhanh đến đâu |
| b | "Phạt độ dài" | 0 nghĩa là bỏ qua độ dài tài liệu, 1 nghĩa là chuẩn hóa đầy đủ |
| Trọng số trường | "Tăng ký hiệu" | Lặp token khi lập chỉ mục để tăng các khớp trong trường đó |
| Hợp nhất theo hạng so với theo điểm | "Vì sao RRF thắng tuyến tính" | Thứ hạng so sánh được giữa các phương thức; điểm thì không |

## Đọc thêm

- Cormack, Clarke, Buettcher, "Reciprocal Rank Fusion outperforms Condorcet and individual rank learning methods", SIGIR 2009
- Robertson, Walker, Beaulieu, Gatford, Payne, "Okapi at TREC-3" (bài báo BM25 gốc)
- [Vespa: Hybrid Retrieval with BM25 and Embeddings](https://docs.vespa.ai/en/tutorials/hybrid-search.html)
- [Weaviate: Hybrid Search](https://weaviate.io/developers/weaviate/search/hybrid)
- Phase 11 bài 06 - kiến thức cơ bản về RAG
- Phase 19 bài 64 - các bộ chia mà đầu ra của chúng được lập chỉ mục ở đây
- Phase 19 bài 66 - bộ xếp hạng lại cross-encoder tiêu thụ top-k đã hợp nhất

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/chunking-strategies-advanced) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/reranker-cross-encoder)
