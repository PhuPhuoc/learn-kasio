---
schema: 1
id: multihead-self-attention
legacyId: phase-19-capstone-projects/33-multihead-self-attention
title: Tự chú ý đa đầu
order: 31
numLabel: "33"
durationMin: 90
type: Xây dựng
language: Python
prereq: Các bài ở Phase 04, các bài về transformer ở Phase 07, các Bài 30 đến 32
  của phase này
summary: Một phép chiếu tuyến tính, ba góc nhìn, H đầu song song, một mặt nạ.
  Khối attention đúng như cách mô hình thực sự dùng nó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/33-multihead-self-attention/docs/en.md
---

## Mục tiêu học tập
- Cài đặt một phép chiếu Query/Key/Value theo batch *(chú thích: nhóm mẫu xử lý cùng lúc)* dưới dạng một lớp tuyến tính duy nhất được chia thành H đầu.
- Tính attention tích vô hướng có tỷ lệ (scaled dot-product) với phép chuẩn hóa và xử lý kiểu dữ liệu (dtype) đúng đắn.
- Áp dụng một mặt nạ nhân quả ngăn một vị trí chú ý tới các vị trí tương lai.
- Xem xét trọng số attention theo từng đầu cho một đầu vào cố định và lập luận về việc mỗi đầu đang nhìn vào đâu.
- Huấn luyện một khối attention nhỏ trên một bài toán đồ chơi và xem loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* giảm khi các đầu chuyên môn hóa.

![Sơ đồ minh họa](assets/cap-multihead-attention.png)

## Khung hình

Attention là hàm cho phép biểu diễn của một token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* kéo thông tin từ các token khác trong cùng chuỗi. Tự chú ý (self-attention) nghĩa là query, key và value đều được suy ra từ cùng một đầu vào. Đa đầu (multi-head) nghĩa là phép chiếu được chia thành H bài toán attention song song mà đầu ra của chúng được nối lại và chiếu trở về.

Mẫu cài đặt hiệu quả là một lớp tuyến tính chiếu từ `D` sang `3 * D` rồi được cắt thành ba góc nhìn, sau đó định dạng lại thành H đầu, mỗi đầu có kích thước `D // H`. Phép nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)*, softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* và tổng có trọng số diễn ra dưới dạng các phép toán tensor theo batch nên các đầu chạy song song trên bộ tăng tốc.

Bài này xây dựng khối đó. Nó cũng thêm mặt nạ nhân quả để cùng đoạn code đó hoạt động như lớp attention trong một mô hình ngôn ngữ chỉ-giải-mã. Bài tiếp theo xếp chồng khối này thành một transformer đầy đủ và bài sau nữa huấn luyện nó.

## Giao kèo hình dạng

Đầu vào là `(B, T, D)`. Đầu ra là `(B, T, D)`. Mặt nạ là `(T, T)` hoặc có thể phát tán thành hình đó. Bên trong khối, các tensor trung gian có hình dạng `(B, H, T, d_head)` với `d_head = D // H`. Ràng buộc là `D % H == 0`.

```mermaid
flowchart LR
    A["(B, T, D) input"] --> B[Linear D -> 3D]
    B --> C["split into Q, K, V"]
    C --> D["reshape to (B, H, T, d_head)"]
    D --> E["scores = Q @ K.T / sqrt(d_head)"]
    E --> F[apply causal mask]
    F --> G[softmax over keys]
    G --> H["context = weights @ V"]
    H --> I["reshape to (B, T, D)"]
    I --> J[output Linear D -> D]
    J --> K["(B, T, D) output"]
```

Hai lớp tuyến tính (phép chiếu QKV và phép chiếu đầu ra) là những tham số duy nhất trong khối. Mặt nạ, softmax, các phép nhân ma trận và các phép định dạng lại đều không có tham số.

## Phép chia QKV

Cách cài đặt ngây thơ có ba lớp tuyến tính riêng biệt, mỗi lớp cho Q, K và V. Cách hiệu quả có một lớp duy nhất xuất ra `3 * D` đặc trưng và chia kết quả. Hai cách tương đương về mặt toán học vì ba phép nhân ma trận riêng với các trọng số `(D, D)` đúng bằng một phép nhân ma trận với trọng số `(3D, D)` xếp chồng từ chúng.

Phiên bản hiệu quả chạy nhanh hơn vì bộ tăng tốc khởi chạy một phép nhân ma trận thay vì ba. Nó cũng dễ khởi tạo hơn vì ba ma trận con nằm trong cùng một tensor tham số và có thể được khởi tạo cùng nhau.

## Phép định dạng lại đầu

Sau khi chia, mỗi Q, K, V có hình dạng `(B, T, D)`. Để biến nó thành H bài toán attention song song, chúng ta định dạng lại thành `(B, T, H, d_head)` và chuyển vị thành `(B, H, T, d_head)`. Chiều đầu giờ nằm cạnh chiều batch nên PyTorch coi attention theo từng đầu là một phép toán theo batch trên `B * H` trường hợp độc lập.

Chiều `d_head` nằm ở cuối để phép nhân ma trận tính điểm `Q @ K.transpose(-2, -1)` co lại chiều đó. Kết quả là điểm attention theo từng đầu có hình dạng `(B, H, T, T)`.

## Tỷ lệ

Các điểm được chia cho `sqrt(d_head)` trước softmax. Không có phép tỷ lệ đó, tích vô hướng lớn dần khi `d_head` lớn dần và đẩy softmax vào vùng mà một phần tử chiếm gần hết khối lượng còn các phần tử khác nhỏ đến mức biến mất. Gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* trong vùng đó rất nhỏ và việc học bị đình trệ. Chia cho `sqrt(d_head)` giữ phương sai của các điểm gần như không đổi qua các kích thước đầu.

## Mặt nạ nhân quả

Một mô hình ngôn ngữ chỉ-giải-mã chỉ có thể điều kiện hóa theo quá khứ khi dự đoán token kế tiếp. Mặt nạ thực thi điều đó. Cụ thể, trước softmax, mọi phần tử phía trên đường chéo của ma trận điểm `(T, T)` được thay bằng âm vô cực. Sau softmax, các vị trí đó nhận trọng số bằng không.

```mermaid
sequenceDiagram
    participant Q
    participant K
    participant Scores
    participant Mask
    participant Softmax
    participant V
    Q->>Scores: Q @ K.T (B, H, T, T)
    Scores->>Scores: divide by sqrt(d_head)
    Mask->>Scores: set upper triangle to -inf
    Scores->>Softmax: row-wise softmax over keys
    Softmax->>V: weights @ V -> (B, H, T, d_head)
```

Chúng ta đăng ký mặt nạ như một buffer lúc khởi tạo để nó nằm trên cùng thiết bị với mô hình và không thuộc đồ thị gradient. Mặt nạ bao phủ độ dài ngữ cảnh tối đa mà khối sẽ từng gặp. Lúc truyền xuôi, chúng ta cắt góc trên bên trái kích thước `(T, T)`.

## Phép chiếu đầu ra

Sau các vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* ngữ cảnh theo từng đầu `(B, H, T, d_head)`, chúng ta chuyển vị trở lại `(B, T, H, d_head)`, định dạng lại thành `(B, T, D)`, rồi áp dụng một phép chiếu tuyến tính `(D, D)` cuối cùng. Phép chiếu đầu ra cho phép mô hình trộn các đầu với nhau. Không có nó, H đầu chỉ có thể tái kết hợp thông qua các lớp sau và khối sẽ bị ràng buộc một cách giả tạo.

## Xem xét trọng số attention

Bài này phơi một cờ `return_weights=True` trên lượt truyền xuôi. Khi được bật, khối trả về trọng số attention theo từng đầu có hình dạng `(B, H, T, T)` cùng với đầu ra. Phần demo in ra một bản đồ nhiệt của trọng số một đầu trên một đầu vào ngắn để bạn có thể thấy cấu trúc tam giác nhân quả và tiêu điểm theo từng vị trí.

Trong một mô hình đã huấn luyện, các đầu khác nhau học các mẫu khác nhau. Một số đầu chú ý tới token ngay trước đó. Một số đầu chú ý tới đầu chuỗi. Một số đầu trải attention gần như đều nhau. Móc xem xét là điểm vào cho công việc diễn giải đó.

## Bản demo huấn luyện

Phần demo ở cuối `main.py` nối khối attention với một đầu LM nhỏ và huấn luyện toàn bộ trên một bài toán lặp lại. Mỗi hàng của đầu vào là một id ngẫu nhiên duy nhất được nhân bản khắp độ dài ngữ cảnh. Đầu đích là đầu vào dịch sang phải một vị trí, nên mô hình phải học rằng token kế tiếp giống token trước đó. Loss là cross-entropy. Với H=4, D=32, T=12 và từ vựng 64, loss giảm từ mức ngẫu nhiên (khoảng `log(64) ~ 4.16`) xuống dưới `1.0` qua ba epoch trên CPU.

Mục đích của bản demo không phải huấn luyện một mô hình hữu ích. Mục đích là xác nhận gradient chảy qua mọi mảnh của khối và các đầu học được điều gì đó trên một bài toán mà câu trả lời là hiển nhiên.

## Những điều bài này không làm

Bài này không thêm khối feed-forward. Lớp transformer trong một mô hình thực tế là attention theo sau bởi một MLP hai lớp, với một kết nối dư và chuẩn hóa lớp bao quanh mỗi phần. Bài tiếp theo thêm những thứ đó.

Bài này không cài đặt rotary hay AliBi positional encoding. Cả hai được áp dụng ở bước chiếu QKV trong cùng khối này, nhưng chúng là một bài giảng riêng. Khối được xây dựng ở đây tương thích với cả hai bằng cách biến đổi Q và K trước phép nhân ma trận.

Bài này không cài đặt KV cache cho suy luận. Lưu cache key và value qua các lượt truyền xuôi là tối ưu hóa làm cho việc giải mã tự hồi quy nhanh. Nó thay đổi giao kèo hình dạng trên tensor K và V nhưng không trên Q. Nó thuộc về bài giảng về suy luận.

## Đọc code như thế nào

`main.py` định nghĩa `MultiHeadSelfAttention`. Lớp này giữ hai lớp tuyến tính và một buffer mặt nạ đã đăng ký. Lượt truyền xuôi chiếu, định dạng lại, tính điểm, đặt mặt nạ, softmax, lấy tổng có trọng số, định dạng lại và chiếu lần nữa. Phần demo ở cuối dựng một mô hình nhỏ bọc attention cùng embedding token và embedding vị trí và một đầu LM, huấn luyện nó trên một bài toán sao chép trong ba epoch, rồi in đường cong loss và bản đồ nhiệt attention theo từng đầu. Các kiểm thử trong `code/tests/test_attention.py` khóa chặt giao kèo hình dạng, tính chất nhân quả, tính chất softmax, tính chất chia đầu và luồng gradient.

Chạy bản demo. Sau đó tăng `n_heads` từ 4 lên 8 (giữ `d_model=32`, nên `d_head=4`) và xem bản đồ nhiệt thay đổi ra sao.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/token-positional-embeddings) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/transformer-block)
