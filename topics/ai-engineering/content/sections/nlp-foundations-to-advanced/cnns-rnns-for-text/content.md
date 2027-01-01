---
schema: 1
id: cnns-rnns-for-text
legacyId: phase-05-nlp-foundations-to-advanced/08-cnns-rnns-for-text
title: CNN và RNN cho văn bản
order: 8
numLabel: "08"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 03, bài 11, Phase 05, bài 03 và Phase 04, bài 02
summary: Tích chập học mẫu cục bộ, mạng hồi quy giữ trạng thái qua token. Cả hai
  vẫn hữu ích khi tài nguyên hạn chế.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/08-cnns-rnns-for-text/docs/en.md
---

## Vấn đề

TF-IDF và các cách gộp Word2Vec thành một vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* phẳng bỏ qua trật tự. Bộ phân loại có thể cho `dog bites man` và `man bites dog` cùng biểu diễn, dù ý nghĩa đổi hẳn. Hai họ kiến trúc từng lấp khoảng trống này trước khi transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* xuất hiện.

**Mạng tích chập *(chú thích: mạng nơ-ron xử lý ảnh bằng bộ lọc trượt (CNN))* cho văn bản (TextCNN).** Tích chập một chiều chạy trên chuỗi embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*. Bộ lọc độ rộng 3 là một bộ phát hiện cụm ba từ có thể học, phủ ba vị trí liền nhau và tạo điểm. Các độ rộng 2, 3, 4, 5 phát hiện mẫu ở nhiều quy mô. Max-pooling sau đó cho một biểu diễn có kích thước cố định và có thể tính song song.

**Mạng hồi quy (RNN, LSTM và GRU).** Đọc từng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và dùng trạng thái ẩn để mang thông tin tới bước sau. Cách tính tuần tự hỗ trợ đầu vào có độ dài linh hoạt và có khả năng lưu ngữ cảnh. Họ mô hình này chi phối nhiều bài toán chuỗi giai đoạn 2014–2017 trước khi attention trở nên phổ biến. Bài học tự xây cả hai hướng rồi xem hạn chế nào đã dẫn tới attention.

## Khái niệm

**TextCNN** (Kim, 2014) nhúng token, trượt filter rộng $k $ qua $ k$ từ, max-pool bản đồ rồi ghép kết quả nhiều độ rộng và đưa vào head. `not good` có thể kích hoạt giống nhau ở đầu hay giữa review. Ba cỡ filter, mỗi cỡ 100 bộ lọc, tạo 300 đặc trưng. Conv có thể tính song song theo vị trí.

**RNN** cập nhật $h_t=f(Wx_t+Uh_{t-1}+b)$ với cùng $ W,U,b$ mọi bước. Trạng thái lưu thông tin tiền tố. Phân loại có thể lấy trạng thái cuối hay max/mean của cả dãy. Gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* RNN thuần dễ tiêu biến. LSTM thêm cell state với cổng quên, đầu vào và đầu ra. GRU dùng hai cổng để giảm tham số. RNN hai chiều nối trạng thái chạy xuôi và ngược để token thấy cả ngữ cảnh trái, phải, hữu ích khi gán nhãn.

![Ở bước t, ô RNN dùng xₜ và hₜ₋₁ để tạo hₜ. Các bản sao trên hình dùng cùng tham số.](assets/rnn-unroll.png)

*Ở bước t, ô RNN dùng xₜ và hₜ₋₁ để tạo hₜ. Các bản sao trên hình dùng cùng tham số.*

## Thực hành

### Bước 1. TextCNN trong PyTorch

```python
import torch
import torch.nn as nn
import torch.nn.functional as F


class TextCNN(nn.Module):
    def __init__(self, vocab_size, embed_dim, n_classes, filter_widths=(2, 3, 4), n_filters=64, dropout=0.3):
        super().__init__()
        self.embed = nn.Embedding(vocab_size, embed_dim, padding_idx=0)
        self.convs = nn.ModuleList([
            nn.Conv1d(embed_dim, n_filters, kernel_size=k)
            for k in filter_widths
        ])
        self.dropout = nn.Dropout(dropout)
        self.fc = nn.Linear(n_filters * len(filter_widths), n_classes)

    def forward(self, token_ids):
        x = self.embed(token_ids).transpose(1, 2)
        pooled = []
        for conv in self.convs:
            c = F.relu(conv(x))
            p = F.max_pool1d(c, c.size(2)).squeeze(2)
            pooled.append(p)
        h = torch.cat(pooled, dim=1)
        return self.fc(self.dropout(h))
```

`transpose(1,2)` đổi `[batch,seq_len,embed_dim]` thành `[batch,embed_dim,seq_len]` để đúng trục kênh của Conv1d. Pooling cho vector cố định.

### Bước 2. Bộ phân loại LSTM

```python
class LSTMClassifier(nn.Module):
    def __init__(self, vocab_size, embed_dim, hidden_dim, n_classes, bidirectional=True, dropout=0.3):
        super().__init__()
        self.embed = nn.Embedding(vocab_size, embed_dim, padding_idx=0)
        self.lstm = nn.LSTM(embed_dim, hidden_dim, batch_first=True, bidirectional=bidirectional)
        factor = 2 if bidirectional else 1
        self.dropout = nn.Dropout(dropout)
        self.fc = nn.Linear(hidden_dim * factor, n_classes)

    def forward(self, token_ids):
        x = self.embed(token_ids)
        out, _ = self.lstm(x)
        pooled = out.max(dim=1).values
        return self.fc(self.dropout(pooled))
```

Max-pooling giữ kích hoạt quan trọng ở bất kỳ vị trí nào. Trạng thái cuối thường thiên về đoạn cuối của chuỗi dài.

### Bước 3. Minh họa gradient tiêu biến

Nếu cần phát hiện `A` ở vị trí đầu của chuỗi 100 token, gradient có thể qua 99 lần nhân hệ số hồi quy. Hệ số dưới 1 làm co, trên 1 có thể làm bùng.

```python
def vanishing_gradient_sim(seq_len, recurrent_weight=0.9):
    import math
    return math.pow(recurrent_weight, seq_len)


# At weight=0.9 over 100 steps:
#   0.9 ^ 100 ≈ 2.7e-5
# The gradient from step 100 to step 1 is effectively zero.
```

Cell state của LSTM có đường cập nhật cộng và cổng quên nhân, cho phép duy trì gradient khi cổng gần 1. GRU dùng nguyên tắc tương tự với ít tham số.

Tích nhiều lần xuất hiện vì mỗi trạng thái truyền ngược đạo hàm *(chú thích: tốc độ thay đổi của hàm theo biến vào)* tới trạng thái trước. Ví dụ vô hướng giúp nhìn trực tiếp hiện tượng mà trong mạng thực còn phụ thuộc ma trận *(chú thích: bảng số xếp theo hàng và cột)* hồi quy và đạo hàm của hàm kích hoạt. Cập nhật dạng cộng của LSTM tạo một đường truyền gradient trực tiếp hơn và giúp học các chuỗi cỡ hàng trăm bước trong thiết lập phù hợp.

### Bước 4. Giới hạn còn lại

Chuỗi 1.000 bước cần tính theo thời gian tuần tự. Decoder dùng trạng thái cuối có thể mất chi tiết vì chỉ nhận vector cố định. LSTM vẫn khó duy trì thông tin chính xác qua hàng trăm bước. Bài 09 minh họa nút thắt; bài 10 giải bằng attention. Transformer bỏ hồi quy tuần tự trong encoder để tính theo token song song.

## Áp dụng

`nn.LSTM`, `nn.GRU`, `nn.Conv1d` dùng được trong PyTorch. Có thể nạp đặc trưng tiền huấn luyện:

```python
from transformers import AutoModel

encoder = AutoModel.from_pretrained("bert-base-uncased")
for param in encoder.parameters():
    param.requires_grad = False


class BertCNN(nn.Module):
    def __init__(self, n_classes, filter_widths=(2, 3, 4), n_filters=64):
        super().__init__()
        self.encoder = encoder
        self.convs = nn.ModuleList([nn.Conv1d(768, n_filters, kernel_size=k) for k in filter_widths])
        self.fc = nn.Linear(n_filters * len(filter_widths), n_classes)

    def forward(self, input_ids, attention_mask):
        with torch.no_grad():
            out = self.encoder(input_ids=input_ids, attention_mask=attention_mask).last_hidden_state
        x = out.transpose(1, 2)
        pooled = [F.max_pool1d(F.relu(conv(x)), kernel_size=conv(x).size(2)).squeeze(2) for conv in self.convs]
        return self.fc(torch.cat(pooled, dim=1))
```

- **Suy luận trên thiết bị biên.** TextCNN với GloVe có thể nhỏ hơn transformer khoảng 10–100 lần trong cấu hình minh họa. Đây là phương án để thử khi đích triển khai là điện thoại.
- **Phân loại trực tuyến.** LSTM cập nhật được khi từng token đến và giữ trạng thái giữa các lần cập nhật. Với transformer hai chiều, việc đọc thêm token có thể ảnh hưởng biểu diễn của toàn chuỗi.
- **Baseline nhỏ.** Một TextCNN có thể học trong khoảng năm phút trên CPU với dữ liệu nhỏ, thuận tiện để thử nhanh một tác vụ mới.
- **Gán nhãn chuỗi khi ít dữ liệu.** BiLSTM-CRF trong bài 06 là baseline hữu dụng cho NER cỡ 1.000–10.000 câu đã gán nhãn.

Với các yêu cầu khác, đặc biệt phụ thuộc xa khi có đủ tài nguyên, xét transformer.

## Đầu ra của bài

Lưu tại `outputs/prompt-text-encoder-picker.md`.

```markdown
---
name: text-encoder-picker
description: Chọn encoder văn bản theo dữ liệu, độ trễ và thiết bị.
phase: 5
lesson: 08
---

1. Chọn TextCNN, BiLSTM, BiLSTM-CRF, transformer tinh chỉnh hoặc transformer đóng băng kèm head.
2. Chọn embedding ngẫu nhiên, GloVe/fastText cố định hoặc đặc trưng transformer.
3. Ghi optimizer, LR, batch size, epoch và regularization.
4. Theo dõi accuracy theo độ dài cho CNN/RNN; theo dõi loss khi tinh chỉnh transformer để phát hiện LR quá cao.
Dưới khoảng 500 nhãn, đo baseline TextCNN/BiLSTM trước. Với thiết bị biên, lấy kiến trúc đáp ứng tài nguyên làm mốc.
```

## Bài tập

1. **Dễ.** Học TextCNN trên tập ba lớp tự tạo. So F1 trung bình của độ rộng `(2,3,4)` với chỉ `3`.
2. **Vừa.** Thêm max, mean và last-state pooling cho LSTM. So trên tập nhỏ, báo cách thắng và giải thích giả thuyết.
3. **Khó.** Ghép bài 06 thành BiLSTM-CRF cho CoNLL-2003. So CRF thuần và BERT tinh chỉnh về thời gian, bộ nhớ và F1.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| TextCNN | Conv 1D trên embedding với global max-pool |
| RNN | Cập nhật trạng thái qua mỗi bước |
| LSTM | Cell state và cổng input, forget, output |
| GRU | Mạng hồi quy hai cổng |
| Hai chiều | Ghép RNN đọc xuôi và ngược |
| Gradient tiêu biến | Tích nhiều hệ số nhỏ làm tín hiệu về đầu chuỗi suy yếu |

## Đọc thêm

- [Kim, Y. (2014). Convolutional Neural Networks for Sentence Classification](https://arxiv.org/abs/1408.5882) · TextCNN của Kim.  
- [Hochreiter, S. and Schmidhuber, J. (1997). Long Short-Term Memory](https://www.bioinf.jku.at/publications/older/2604.pdf) · Kiến trúc LSTM gốc.  
- [Olah, C. (2015). Understanding LSTM Networks](https://colah.github.io/posts/2015-08-Understanding-LSTMs/) · Sơ đồ giải thích cổng LSTM.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/pos-tagging-parsing) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/sequence-to-sequence)
