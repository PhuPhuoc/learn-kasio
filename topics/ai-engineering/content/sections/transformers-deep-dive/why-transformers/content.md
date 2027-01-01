---
schema: 1
id: why-transformers
legacyId: phase-07-transformers-deep-dive/01-why-transformers
title: Vì sao dùng Transformer — Những hạn chế của RNN
order: 1
numLabel: "01"
durationMin: 45
type: Lý thuyết
language: Python
prereq: Phase 03 (Deep Learning Core), Phase 05, bài 09 (Seq2Seq) và bài 10 (Attention)
summary: RNN nối các bước tính theo thứ tự token. Transformer có thể tính
  attention cho các vị trí của chuỗi cùng lúc khi huấn luyện. Lựa chọn kiến trúc
  này làm thay đổi cách mở rộng nhiều hệ học sâu sau năm 2017.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/01-why-transformers/docs/en.md
---

## Vấn đề

Trước năm 2017, RNN, LSTM và GRU là họ kiến trúc chủ lực cho mô hình ngôn ngữ, dịch và tiếng nói. Các biến thể này dẫn đầu nhiều benchmark dịch trong nhiều năm. Chúng có ba hạn chế lớn.

- **Tính tuần tự.** Token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* `t+1` cần trạng thái ẩn của token `t`. Chuỗi 1.024 token tạo thành 1.024 bước phụ thuộc nhau theo trục thời gian, dù GPU có thể làm nhiều phép tính độc lập trong một chu kỳ. Thời gian huấn luyện vì vậy khó hưởng trọn khả năng tính song song của phần cứng.
- **Gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* tiêu biến.** Tín hiệu từ token cách 50 bước đi qua nhiều phép biến đổi hồi quy và phi tuyến. Cổng của LSTM và GRU giảm vấn đề nhưng thông tin ở xa vẫn thường khó giữ, như quan hệ giữa “the book” và “was” trong câu dài về chuyến đi Kyoto.
- **Nút thắt vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* cố định.** Encoder–decoder RNN đời đầu ép toàn bộ nguồn vào một vector trước khi decoder thấy nó. Nguồn dài 5 hay 500 token đều đi qua nút thắt cùng kích thước.

Năm 2017, *Attention Is All You Need* đề xuất bỏ hồi quy trong kiến trúc và cho các vị trí tính quan hệ bằng attention. Thay vì một chuỗi dài phép tính phụ thuộc, ta lập ma trận *(chú thích: bảng số xếp theo hàng và cột)* tương tác có thể tính theo lô. Attention kiểu Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* về sau xuất hiện trong ngôn ngữ (GPT, Claude, Llama), thị giác (ViT, DINOv2, SAM), âm thanh (Whisper), mô hình cấu trúc sinh học (AlphaFold 3) và robot (RT-2), với cách chuẩn bị đầu vào khác nhau.

## Khái niệm

```mermaid
flowchart TD
    X["Chuỗi đầu vào"] --> R["RNN: đọc x₁ rồi tính h₁"]
    R --> H["Dùng h₁ để tính h₂"]
    H --> HN["Tiếp tục đến hₙ"]
    X --> P["Attention: chiếu Q, K, V cùng lúc"]
    P --> S["Tính điểm giữa mọi cặp vị trí"]
    S --> Y["Gộp value cho tất cả vị trí"]
```

**Hồi quy là nút thắt về độ sâu.** RNN tính $h_t=f(h_{t-1},x_t)$. $ h_5 $ phải đợi $ h_4$. Mỗi bước vẫn có phép nhân ma trận song song, nhưng cả chuỗi trạng thái không thể tính độc lập cùng lúc.

**Attention tính điểm theo cặp.** Mỗi vị trí $i $ tạo đầu ra $\sum_j a_{ij}v_j $. Ma trận điểm $ N\times N$ có thể tạo bằng phép nhân ma trận theo lô. Ở một tầng, các vị trí đầu ra dùng chung đầu vào và không chờ đầu ra của nhau.

**Tăng tốc phụ thuộc cấu hình.** Chiều sâu theo vị trí của hồi quy tăng tuyến tính. Với attention, có thể tổ chức các phép gộp độc lập theo hàng; phép giảm trong từng hàng vẫn có chi phí. Bài nêu mốc 5–10 lần mỗi epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* ở $N=512$ trong một thiết lập tương đương, với giới hạn của phần cứng và bộ nhớ khi chuỗi dài hơn. Bài 12 trình bày cách FlashAttention giảm vật liệu trung gian.

**Chi phí của Transformer.** Attention đặc có công việc theo cặp tăng bậc hai. Nếu lưu ma trận điểm, bộ nhớ cũng theo $O(N^2)$. Với ngữ cảnh cỡ 128K, các phương án gồm cửa sổ trượt, attention thưa hoặc tuyến tính và chia tile với FlashAttention. RoPE ngoại suy xử lý biểu diễn vị trí ở độ dài lớn; nó không tự bỏ chi phí tính giữa các cặp. RNN thường giữ trạng thái cố định khi suy luận và lưu trạng thái theo thời gian khi huấn luyện bằng BPTT.

**Thiên kiến quy nạp.** Hồi quy ưu tiên đường truyền tuần tự và thông tin gần. Attention đặc xét được mọi cặp vị trí hợp lệ, nên có ít ràng buộc địa phương hơn. Nghiên cứu Chinchilla được bài nhắc đến để nhấn mạnh vai trò của lượng token khi mở rộng. Các so sánh giữa Transformer và RNN còn phụ thuộc kiến trúc, ngân sách và dữ liệu.

![Độ sâu phụ thuộc theo vị trí là bốn bước với RNN trong ví dụ. Bốn hàng attention có thể tính đồng thời.](assets/rnn-vs-parallel.png)

*Độ sâu phụ thuộc theo vị trí là bốn bước với RNN trong ví dụ. Bốn hàng attention có thể tính đồng thời.*

## Thực hành

Bài dùng phép cộng để mô phỏng đường phụ thuộc. Không cần huấn luyện mạng nơ-ron *(chú thích: mô hình nhiều tầng phép tính có tham số)* để quan sát khác biệt trên laptop.

### Bước 1. Đo độ sâu tuần tự

Trong `code/main.py`, một hàm cộng dồn theo chuỗi như RNN, hàm kia dùng phép gộp để minh họa kiểu tính theo lô. Hai hàm cho cùng tổng. Đồ thị phụ thuộc của các triển khai song song có thể khác nhau.

```python
def rnn_style(xs):
    h = 0.0
    for x in xs:
        h = 0.9 * h + x   # can't parallelize: h depends on previous h
    return h

def attention_style(xs):
    return sum(xs) / len(xs)  # every x is independent
```

Đo với dãy tới 100.000 phần tử. Phiên bản cộng dồn Python là $O(N)$ và có overhead diễn giải mỗi bước. `sum()` thường nhanh hơn kể từ khoảng 1.000 phần tử nhờ vòng lặp được cài bằng C. Phép đo CPU này so các triển khai, còn lợi ích song song trên GPU cần phép đo riêng.

### Bước 2. Đếm số phép tính lý thuyết

Hai cách cộng khoảng $N $ phép. Chênh lệch khi gộp song song là **độ sâu phụ thuộc**: chuỗi cộng có độ sâu $ N $, cây giảm cân bằng có độ sâu $ O(\log N)$. Giải phóng phụ thuộc giữa các vị trí cho phép phần cứng thực hiện nhiều phép cùng lúc. Tổng công việc và độ sâu cần được báo riêng.

### Bước 3. Đo khi chuỗi dài

In bảng thời gian ở nhiều độ dài. Độ dài dưới 1.000 có thể quá nhanh để đo ổn định trên laptop, còn ở 100.000 dễ quan sát xu hướng tuyến tính của quét CPU. Có thể đối chiếu với tình huống chuỗi 16.384 token và 12 tầng hồi quy để hình dung vì sao thời gian huấn luyện từng là trở ngại.

## Áp dụng

| Tình huống | Phương án nên thử trong bài |
| --- | --- |
| Streaming từng token với trạng thái cố định | RNN hoặc mô hình không gian trạng thái, như Mamba và RWKV. |
| Chuỗi trên một triệu token | Attention tuyến tính, Mamba 2, Hyena hoặc kiến trúc phù hợp ngân sách. |
| Thiết bị biên thiếu bộ gia tốc ma trận | Mạng hồi quy nhỏ tối ưu cho FLOPs/watt trong thiết lập cụ thể. |
| Huấn luyện và suy luận theo lô, ngữ cảnh đến khoảng 128K | Transformer với kiểu attention và runtime phù hợp. |

SSM như Mamba dùng tham số có cấu trúc để quét tuần tự khi suy luận và huấn luyện theo selective scan song song. Thời gian và dữ liệu trung gian có thể tăng tuyến tính theo chuỗi trong kiểu quét thích hợp. Bản gốc nêu kết quả chất lượng gần Transformer ở một số thiết lập và các ví dụ phối hợp SSM với attention như Jamba, Samba.

## Đầu ra của bài

Lưu tại `outputs/skill-architecture-picker.md`. Mẫu chọn kiến trúc theo độ dài, thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* và ngân sách học, đồng thời yêu cầu nêu rõ đánh đổi nếu dùng RNN thuần trên lượt học hơn một tỉ token.

```markdown
---
name: sequence-architecture-picker
description: Chọn RNN, Transformer, SSM hoặc kiến trúc lai dựa trên độ dài, thông lượng và ngân sách huấn luyện.
version: 1.0.0
phase: 7
lesson: 1
tags: [transformers, architecture, rnn, ssm]
---

Với độ dài tối đa, hình dạng batch, số token học, độ trễ suy luận và thiết bị, hãy trả về:
1. Kiến trúc chính. Transformer, SSM (Mamba/RWKV), SSM kết hợp attention hoặc RNN. Giải thích một câu theo ràng buộc quan trọng nhất.
2. Chiến lược ngữ cảnh. Nếu là Transformer, giới hạn full attention, kích thước cửa sổ trượt và scaling RoPE. Nếu là SSM, độ dài khúc quét. Nếu là RNN, chiều trạng thái ẩn.
3. FLOP huấn luyện. Ước tính FLOP mỗi token theo kiến trúc và ngữ cảnh, rồi đối chiếu ngân sách.
4. Bộ nhớ suy luận. KV cache của Transformer, kích thước trạng thái SSM hoặc bộ nhớ theo token của RNN. Kiểm thiết bị đích có chạy được batch một chuỗi.
5. Rủi ro cụ thể. Chọn một lỗi đã biết ở quy mô đề xuất, như OOM với full attention 64K trên GPU 24 GB nếu kernel lưu ma trận điểm.
Nếu xét RNN thuần cho huấn luyện trên một tỉ token, nêu chi phí đường truyền gradient và khả năng song song. Với attention đầy đủ trên 64K, báo chi phí bậc hai khi tạo ma trận. Với kiến trúc mới công bố chưa đầy một năm, chỉ đề xuất sản xuất khi có phương án dự phòng cụ thể.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/01-why-transformers/outputs/skill-architecture-picker.md)

## Bài tập

1. **Dễ.** Thay trạng thái vô hướng của `rnn_style` trong `code/main.py` bằng vector 64 chiều. Đo lại mức overhead theo chiều trạng thái.
2. **Vừa.** Viết prefix-sum song song kiểu Hillis–Steele bằng Python. So toàn bộ kết quả với bản quét tuần tự trên 1.024 phần tử và đếm độ sâu.
3. **Khó.** Chuyển phép gộp sang PyTorch trên GPU. Đo hai cách ở độ dài 64 đến 65.536 rồi vẽ và giải thích đường thời gian đo.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Recurrence | Hồi quy theo bước | Bước $t $ dùng kết quả của bước $ t-1$, buộc chờ theo trục chuỗi. |
| Serial depth | Độ sâu tuần tự | Số phép nối phụ thuộc dài nhất trong đồ thị. |
| Attention | Tập trung theo vị trí | Tổng trọng số của value, trọng số từ quan hệ query–key. |
| Context window | Cửa sổ ngữ cảnh | Số vị trí đầu vào mà tầng attention nhận được. |
| Inductive bias | Thiên kiến quy nạp | Giả định về dữ liệu có sẵn trong kiến trúc, như cục bộ trong CNN hoặc gần theo thời gian trong RNN. |
| State-space model | Mô hình không gian trạng thái | Tham số trạng thái có cấu trúc hỗ trợ tính quét hiệu quả. |
| Quadratic bottleneck | Nút thắt bậc hai | Attention đặc có số cặp theo $N^2$. FlashAttention tránh lưu ma trận điểm đầy đủ. |

## Đọc thêm

- [Vaswani et al. (2017). Attention Is All You Need](https://arxiv.org/abs/1706.03762) · Bài báo giới thiệu Transformer.  
- [Bahdanau, Cho, Bengio (2014). Neural MT by Jointly Learning to Align and Translate](https://arxiv.org/abs/1409.0473) · Căn chỉnh bằng attention trên encoder–decoder hồi quy.  
- [Hochreiter, Schmidhuber (1997). Long Short-Term Memory](https://www.bioinf.jku.at/publications/older/2604.pdf) · Công trình LSTM gốc.  
- [Gu, Dao (2023). Mamba: Linear-Time Sequence Modeling with Selective State Spaces](https://arxiv.org/abs/2312.00752) · Mô hình chuỗi thời gian tuyến tính với selective state spaces.

---

[Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive) · [Bài sau →](/topics/ai-engineering/sections/transformers-deep-dive/lessons/self-attention-from-scratch)
