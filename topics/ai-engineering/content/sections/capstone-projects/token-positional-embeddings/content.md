---
schema: 1
id: token-positional-embeddings
legacyId: phase-19-capstone-projects/32-token-positional-embeddings
title: Embedding token và embedding vị trí
order: 30
numLabel: "32"
durationMin: 90
type: Xây dựng
language: Python
prereq: Các bài ở Phase 04, các bài về transformer ở Phase 07, Bài 30 và 31 của
  phase này
summary: Id là số nguyên. Mô hình muốn vector. Hai bảng tra cứu nằm giữa chúng,
  và lựa chọn cho bảng vị trí định hình những gì mô hình học được.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/32-token-positional-embeddings/docs/en.md
---

## Mục tiêu học tập
- Xây dựng một bảng tra cứu embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* ánh xạ các id trong từ vựng sang vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* đặc.
- Xây dựng một bảng tra cứu embedding vị trí học được, được lập chỉ mục theo vị trí.
- Xây dựng một embedding vị trí sin cố định, được lập chỉ mục theo vị trí và không có tham số.
- Kết hợp embedding token và embedding vị trí thành một đầu vào duy nhất cho một khối transformer.
- So sánh embedding học được và embedding sin về khả năng tổng quát hóa theo độ dài và số lượng tham số.

![Sơ đồ minh họa](assets/cc-embedding-lookup.png)

## Khung hình

Lần tiếp xúc đầu tiên của mô hình với một id token là một phép tra hàng trong ma trận *(chú thích: bảng số xếp theo hàng và cột)* embedding token. Ma trận có một hàng cho mỗi id trong từ vựng và một cột cho mỗi chiều mô hình. Phép tra cứu trả về một vector mà phần còn lại của mô hình coi là ý nghĩa của id đó. Lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))* cập nhật các hàng đã được dùng trong lượt truyền xuôi. Qua quá trình huấn luyện, hình học của các hàng đó học cách mã hóa sự tương đồng theo hướng.

Riêng các id token không có thứ tự. Mô hình cần một tín hiệu thứ hai cho biết vị trí một khác với vị trí mười bảy. Hai lựa chọn thống trị cho tín hiệu đó là embedding vị trí học được (bảng tra cứu thứ hai, một hàng mỗi vị trí) và embedding vị trí sin cố định (một công thức toán không có tham số). Lựa chọn này có hệ quả. Một bảng học được là một tham số và bị giới hạn bởi độ dài ngữ cảnh tối đa mà mô hình được huấn luyện. Một bảng sin về lý thuyết không có tham số và công thức mở rộng tới mọi vị trí, nhưng `SinusoidalPositionalEmbedding` của bài này tính sẵn một bảng cố định tại `max_context_length` và phương thức `forward` của nó sẽ báo lỗi khi vượt quá giới hạn đó; do vậy cả hai module ở đây đều áp đặt một độ dài ngữ cảnh tối đa. Mô hình vẫn có thể gặp khó khăn khi vượt quá độ dài huấn luyện ngay cả khi bảng đủ lớn để lập chỉ mục.

Bài này xây dựng cả hai và kết hợp chúng với embedding token thành một đầu vào duy nhất cho khối attention của bài tiếp theo.

## Giao kèo hình dạng

Đầu vào của giai đoạn embedding là một batch *(chú thích: nhóm mẫu xử lý cùng lúc)* id token có hình dạng `(B, T)`. Đầu ra là một tensor có hình dạng `(B, T, D)` với `D` là chiều mô hình. Mọi phần tử trong batch có cùng độ dài ngữ cảnh `T`. Mọi vị trí có cùng số chiều vector `D`.

```mermaid
flowchart LR
    A["(B, T) token ids"] --> B[token embedding lookup]
    B --> C["(B, T, D) token vectors"]
    A --> D[position broadcast 0..T-1]
    D --> E[positional embedding lookup]
    E --> F["(B, T, D) position vectors"]
    C --> G[elementwise sum]
    F --> G
    G --> H["(B, T, D) input to attention"]
```

Phép kết hợp là phép cộng, không phải phép nối. Phép cộng giữ cho `D` không đổi xuyên suốt mạng và cho phép mô hình tự quyết định theo từng đặc trưng xem ý nghĩa token hay vị trí chiếm ưu thế ở mỗi lớp.

## Ma trận embedding token

Embedding token là một tensor tham số có hình dạng `(V, D)` với `V` là kích thước từ vựng. PyTorch phơi nó ra dưới dạng `nn.Embedding(V, D)`. Lúc khởi tạo, các phần tử được rút từ một phân phối Gauss nhỏ, theo truyền thống có kỳ vọng bằng không và độ lệch chuẩn khoảng `0.02` cho các mô hình quy mô transformer. Cách khởi tạo chính xác ít quan trọng hơn việc nó giữ nhất quán giữa các lượt chạy.

Lượt truyền xuôi là một phép lập chỉ mục duy nhất. PyTorch ánh xạ các id int64 hình dạng `(B, T)` sang các số thực hình dạng `(B, T, D)` bằng cách gom các hàng. Lượt truyền ngược chỉ tích lũy gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* vào các hàng đã bị chạm trong lượt truyền xuôi. Hai hàng không xuất hiện trong batch nhận gradient bằng không ở bước đó.

Một chi tiết tinh tế. Embedding token và phép chiếu đầu ra ở cuối mô hình thường dùng chung trọng số (weight tying). Khi điều đó xảy ra, mọi lượt truyền ngược đều chạm tới mọi hàng của embedding thông qua phía đầu ra. Bài này phơi cả hai ra dưới dạng các module riêng, nhưng cùng một ma trận có thể đóng cả hai vai trò trong một mô hình đầy đủ.

## Embedding vị trí học được

Embedding vị trí học được là một `nn.Embedding` thứ hai có hình dạng `(max_context_length, D)`. Phép tra cứu được đánh khóa theo id vị trí `0, 1, 2, ..., T-1`. Lượt truyền xuôi phát tán vector vị trí đó qua chiều batch.

Nhược điểm của bảng học được là nó không thể được tra tại vị trí `T` nếu mô hình chỉ được huấn luyện tới vị trí `T-1`. Hàng đó không tồn tại. Các mô hình chỉ-giải-mã (decoder-only) trong sản xuất dùng sơ đồ này đóng cứng độ dài ngữ cảnh tối đa vào kiến trúc và từ chối xử lý các đầu vào dài hơn.

## Embedding vị trí sin

Embedding vị trí sin là một hàm từ vị trí sang vector. Vị trí `p` và đặc trưng `i` cho ra

```python
angle = p / (10000 ** (2 * (i // 2) / D))
emb[p, 2k]     = sin(angle)
emb[p, 2k + 1] = cos(angle)
```

Hàm này không có tham số. Mọi vị trí có một vector duy nhất. Bước sóng thay đổi theo cấp số nhân qua các chiều đặc trưng, nên các chiều thấp mã hóa vị trí thô còn các chiều cao mã hóa vị trí mịn.

Tính chất nảy sinh từ việc chọn `sin` và `cos` cùng nhau là vector tại vị trí `p + k` là một hàm tuyến tính của vector tại vị trí `p`. Điều đó cho lớp attention một con đường dễ dàng để học các độ lệch vị trí tương đối. Mô hình không cần một tham số riêng để diễn tả "nhìn lại năm token về trước."

Bài này tính toàn bộ bảng sin một lần lúc khởi tạo và lập chỉ mục vào nó lúc truyền xuôi.

## Phép kết hợp

Đường ống đầu vào làm ba việc theo thứ tự. Đọc các id token. Tra các vector token. Cộng các vector vị trí. Trả về tổng.

```mermaid
sequenceDiagram
    participant Caller
    participant Layer
    participant TokEmb
    participant PosEmb
    Caller->>Layer: forward(ids of shape (B, T))
    Layer->>TokEmb: ids -> (B, T, D)
    Layer->>PosEmb: 0..T-1 -> (T, D)
    Layer->>Layer: tok + pos (broadcast across B)
    Layer->>Caller: (B, T, D)
```

Phép phát tán trong bước cộng sao chép tensor vị trí `(T, D)` dọc theo chiều batch. PyTorch xử lý việc đó tự động vì tensor vị trí có hình dạng `(1, T, D)` sau thao tác unsqueeze.

## Phân tích so sánh

Bài này chạy cả hai biến thể trên cùng các đầu vào và in ra hai chẩn đoán.

Thứ nhất là số lượng tham số. Biến thể học được thêm `max_context_length * D` tham số chồng lên embedding token. Biến thể sin thêm không tham số nào.

Thứ hai là độ tương đồng cosin giữa các embedding tại những vị trí lân cận. Biến thể sin có sự suy giảm mượt mà và dự đoán được vì hàm liên tục. Biến thể học được lúc khởi tạo có độ tương đồng gần như ngẫu nhiên vì các hàng được rút độc lập. Sau khi huấn luyện, biến thể học được thường phát triển một cấu trúc mượt mà tương tự, nhưng nó phải tự khám phá cấu trúc đó từ dữ liệu.

## Những điều bài này không làm

Bài này không xây dựng rotary positional encoding (RoPE) hay AliBi. Đó là những lựa chọn hiện đại trong các transformer sản xuất. Cả hai đều theo cùng giao kèo hình dạng như các embedding ở đây (áp dụng một biến đổi phụ thuộc vị trí lên các vector hình dạng `(B, T, D)`) nhưng chúng được áp dụng ở bước chiếu attention thay vì ở đầu vào. Bài tiếp theo xây dựng khối attention, và một trong các phần mở rộng tùy chọn là gấp rotary vào các phép chiếu query-key ở đó.

Bài này không huấn luyện embedding. Huấn luyện cần một loss, mà loss cần một đầu ra mô hình, mà đầu ra mô hình cần attention và một đầu LM. Đó là bài tiếp theo và bài sau nữa.

## Đọc code như thế nào

`main.py` định nghĩa ba module. `TokenEmbedding` bọc `nn.Embedding(V, D)`. `LearnedPositionalEmbedding` bọc `nn.Embedding(L, D)`. `SinusoidalPositionalEmbedding` tính sẵn bảng và phơi nó ra dưới dạng một buffer. `EmbeddingComposer` nối một embedding token và một embedding vị trí lại với nhau. Phần demo ở cuối in các hình dạng, số lượng tham số và chẩn đoán độ tương đồng giữa các vị trí lân cận. Các kiểm thử trong `code/tests/test_embeddings.py` khóa chặt hình dạng, hành vi phát tán, số lượng tham số và công thức sin.

Chạy bản demo. Sau đó đổi chiều mô hình `D` từ 64 xuống 32 và xem các dải bước sóng sin thay đổi ra sao.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/tokenized-dataset-sliding-window) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/multihead-self-attention)
