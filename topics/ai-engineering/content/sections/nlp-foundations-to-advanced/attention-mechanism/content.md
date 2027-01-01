---
schema: 1
id: attention-mechanism
legacyId: phase-05-nlp-foundations-to-advanced/10-attention-mechanism
title: Cơ chế attention — Vượt qua nút thắt ngữ cảnh
order: 10
numLabel: "10"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 05, bài 09
summary: Decoder đọc lại toàn bộ trạng thái nguồn và đổi cách chọn thông tin
  theo từng bước sinh.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/10-attention-mechanism/docs/en.md
---

## Vấn đề

Bài 09 kết thúc bằng một phép đo cho thấy mô hình đi xuống khi chuỗi dài hơn. Trong một thiết lập GRU encoder–decoder trên bài sao chép, accuracy giảm từ 89% ở chiều dài 5 tới gần mức đoán ngẫu nhiên ở chiều dài 80. Đây là giới hạn của kiến trúc: tất cả thông tin mà encoder thu được phải đi qua cùng một trạng thái ẩn có kích thước cố định. Decoder chưa được xem các trạng thái còn lại.

Cách sửa do Bahdanau, Cho và Bengio công bố năm 2014 là giữ toàn bộ trạng thái encoder. Ở mỗi bước giải mã, lấy trung bình có trọng số trên chúng. Trọng số cho biết bước hiện tại cần đọc vị trí nguồn $i$ bao nhiêu. Vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* ngữ cảnh là kết quả trung bình ấy và được tính lại ở bước sau.

Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* mở rộng phép này. Self-attention hỏi và tra trên cùng một chuỗi, còn multi-head attention thực hiện nhiều phép attention song song. Dạng năm 2014 đã giải quyết nút thắt và cung cấp trực giác cần thiết để hiểu các thành phần sau.

## Khái niệm

```mermaid
flowchart TD
    H["Các trạng thái encoder hᵢ"] --> E["Tính điểm theo từng vị trí"]
    S["Trạng thái decoder bước trước"] --> E
    E --> A["Softmax qua vị trí nguồn"]
    A --> C["Tổng có trọng số cₜ"]
    H --> C
    C --> D["Decoder sinh token tiếp"]
```

Ở mỗi bước giải mã $t$:

1. Dùng trạng thái ẩn trước đó $s_{t-1}$ làm **query**.
2. Chấm query với từng trạng thái ẩn $h_1,\ldots,h_T$ của encoder để có một điểm vô hướng cho mỗi vị trí.
3. Dùng softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* trên các điểm để có trọng số $\alpha_{t,1},\ldots,\alpha_{t,T}$ với tổng bằng 1.
4. Lấy trung bình có trọng số của các trạng thái encoder thành vector ngữ cảnh $c_t=\sum_i\alpha_{t,i}h_i$.
5. Decoder dùng $c_t$ cùng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đầu ra đã có để sinh token tiếp theo.

Khi dịch “Je” sang “I”, trạng thái ở “Je” có thể được đặt trọng số lớn, còn các vị trí khác nhận ít hơn. Khi sinh “not”, một trọng số lớn có thể chuyển sang “pas”. Vector ngữ cảnh vì vậy được điều chỉnh theo đầu ra đang cần sinh.

## Kích thước tensor

| Thành phần | Kích thước | Ghi chú |
| --- | --- | --- |
| Trạng thái encoder $H $ | $(T_{\rm enc},d_h)$ | BiLSTM có thể cho $ d_h=2d_{\rm hidden}$ |
| $s_{t-1}$ | $(d_s,)$ | Một vector |
| $e_{t,i}$ | Vô hướng | Mỗi vị trí một điểm |
| $\alpha_{t,i}$ | Vô hướng | Sau softmax theo $ i$ |
| $c_t $ | $(d_h,)$ | Cùng chiều trạng thái nguồn |

**Bahdanau (additive).** $e_{t,i}=v_{\alpha}^{T}\tanh(W_as_{t-1}+U_ah_i)$. $ W_a $ có kích thước $(d_{\rm attn},d_s)$, $ U_a $ là $(d_{\rm attn},d_h)$. Hai vector đã chiếu cộng thành vector $ d_{\rm attn}$, rồi tích trong với $ v_\alpha$ tạo vô hướng.

**Luong (multiplicative)** có ba biến thể.

- **Dot.** $e_{t,i}=s_t^Th_i $. Dùng khi $ d_s=d_h$. Encoder hai chiều thường làm thay đổi số chiều nên phải kiểm tra điều kiện này.
- **General.** $e_{t,i}=s_t^TWh_i $, với $ W $ có dạng $(d_s,d_h)$. Ma trận *(chú thích: bảng số xếp theo hàng và cột)* chiếu bỏ yêu cầu hai trạng thái có cùng chiều.
- **Concat.** Gần với cách chấm bằng mạng feed-forward của Bahdanau. Hai cách trên có xu hướng rẻ hơn.

Bahdanau dùng trạng thái của bước trước $s_{t-1}$. Luong dùng trạng thái $ s_t$ đã cập nhật ở bước hiện tại theo quy ước bài báo. Trộn hai cách đánh chỉ số có thể gây lỗi khó thấy trong đường truyền gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*. Bám theo quy ước của biến thể đang triển khai.

![Attention thay đổi theo bước giải mã, cho phép một bước tập trung vào vùng nguồn khác với bước liền trước.](assets/attention-heatmap.png)

*Attention thay đổi theo bước giải mã, cho phép một bước tập trung vào vùng nguồn khác với bước liền trước.*

## Thực hành

### Bước 1. Bahdanau attention

```python
import numpy as np


def additive_attention(decoder_state, encoder_states, W_a, U_a, v_a):
    projected_dec = W_a @ decoder_state
    projected_enc = encoder_states @ U_a.T
    combined = np.tanh(projected_enc + projected_dec)
    scores = combined @ v_a
    weights = softmax(scores)
    context = weights @ encoder_states
    return context, weights


def softmax(x):
    x = x - np.max(x)
    e = np.exp(x)
    return e / e.sum()
```

`encoder_states` là `(T_enc,d_h)`; `projected_enc` là `(T_enc,d_attn)`; `projected_dec` là `(d_attn,)` và broadcast theo vị trí. `combined` là `(T_enc,d_attn)`, `scores` và `weights` là `(T_enc,)`, `context` là `(d_h,)`.

### Bước 2. Luong dot và general

```python
def dot_attention(decoder_state, encoder_states):
    scores = encoder_states @ decoder_state
    weights = softmax(scores)
    return weights @ encoder_states, weights


def general_attention(decoder_state, encoder_states, W):
    projected = W.T @ decoder_state
    scores = encoder_states @ projected
    weights = softmax(scores)
    return weights @ encoder_states, weights
```

Hai bản chỉ cần phép chiếu hoặc nhân vô hướng trong vài dòng.

### Bước 3. Ví dụ số

Ba trạng thái có thể tương ứng `cat`, `sat`, `mat`. Trạng thái decoder gần hàng đầu sẽ cho nó điểm cao; chuyển query về phía hàng cuối làm trọng số đổi theo.

```python
H = np.array([
    [1.0, 0.0, 0.2],
    [0.5, 0.5, 0.1],
    [0.1, 0.9, 0.3],
])

s_close_to_cat = np.array([0.9, 0.1, 0.2])
ctx, w = dot_attention(s_close_to_cat, H)
print("weights:", w.round(3))
```

```
weights: [0.464 0.305 0.231]
```

Hàng đầu nhận trọng số 0,464 trong kết quả. Hãy đưa trạng thái decoder gần hàng thứ ba rồi in lại trọng số và vector ngữ cảnh để thấy cả hai chuyển theo query. Đây là cách quan sát phép căn chỉnh qua một ví dụ có thể tính trực tiếp.

### Bước 4. Cầu nối sang transformer

Diễn giải bằng Q/K/V:

- **Query.** Trạng thái decoder $s_{t-1}$ trong ví dụ Bahdanau.
- **Key.** Các trạng thái encoder mà ta dùng để tính điểm.
- **Value.** Các trạng thái được gộp theo trọng số.

Attention cổ điển lấy cùng trạng thái encoder làm key và value. Self-attention tra cứu trên cùng một chuỗi và có thể học các phép chiếu khác nhau cho K và V. Multi-head attention chạy nhiều đầu song song với các phép chiếu riêng. Transformer xếp nhiều khối như vậy và bỏ phần RNN. Cách lấy điểm và tổng theo trọng số vẫn là hai thao tác trung tâm, dù scaled dot-product attention viết hàm điểm khác additive attention.

## Áp dụng

```python
import torch
import torch.nn as nn

mha = nn.MultiheadAttention(embed_dim=128, num_heads=8, batch_first=True)
query = torch.randn(2, 5, 128)
key = torch.randn(2, 10, 128)
value = torch.randn(2, 10, 128)

output, weights = mha(query, key, value)
print(output.shape, weights.shape)
```

```
torch.Size([2, 5, 128]) torch.Size([2, 5, 10])
```

Ví dụ có batch *(chú thích: nhóm mẫu xử lý cùng lúc)* 2, query 5 vị trí, key/value 10 vị trí, chiều 128 và 8 đầu. Đầu ra cập nhật query, còn trọng số gộp đầu biểu diễn lưới căn chỉnh 5 × 10.

### Khi attention cổ điển vẫn hữu ích

- **Dạy và học.** Bản RNN một tầng, một đầu cho thấy từng bước biến đổi tensor.
- **Thiết bị ít tài nguyên.** Dùng cho tác vụ chuỗi khi mô hình transformer quá lớn so với ngân sách.
- **Đọc nghiên cứu 2014–2017.** Quy ước của Bahdanau giúp hiểu đúng cách các nghiên cứu đời đầu đánh chỉ số.
- **Phân tích dịch máy.** Trọng số thô cho phép quan sát căn chỉnh ở cấp token, kể cả khi mô hình là transformer.

### Giới hạn diễn giải attention

Điểm cao cho biết một phép gộp chọn giá trị nào mạnh hơn. Jain và Wallace (2019) cho thấy một số tác vụ có thể đổi trọng số mà dự đoán gần như giữ nguyên. Dùng ablation hoặc kiểm tra phản thực để đánh giá vai trò nhân quả.

## Đầu ra của bài

Lưu tại `outputs/prompt-attention-shapes.md`.

```markdown
---
name: attention-shapes
description: Tìm lỗi kích thước tensor của attention.
phase: 5
lesson: 10
---

1. Nêu tensor sai và suy ra kích thước đúng từ d_s, d_h, d_attn, T_enc, T_dec, batch_size.
2. Đưa một dòng sửa bằng transpose, reshape hoặc phép chiếu.
3. Kiểm tra output có (batch,T_dec,d_h), weights có (batch,T_dec,T_enc), tổng weights theo trục cuối gần 1.
Đừng che lỗi bằng broadcast ngầm. Kiểm tra Bahdanau dùng s_{t-1}, Luong dùng s_t, còn dot cần Q và K cùng chiều.
```

## Bài tập

1. **Dễ.** Mask softmax để padding có điểm cuối bằng 0. Thử batch có độ dài khác nhau.
2. **Vừa.** Mở rộng Luong general thành nhiều đầu: chia $d_h$, chạy từng đầu và nối. Đối chiếu bản một đầu.
3. **Khó.** Học GRU với Bahdanau trên tác vụ copy bài 09. Vẽ accuracy theo độ dài với và không attention, xem chênh lệch thay đổi ra sao.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Attention | Tổng có trọng số, điểm từ query và key |
| Q/K/V | Truy vấn, đại diện để so, giá trị để gộp |
| Additive | $v^T\tanh(Wq+Uk)$ |
| Multiplicative | $q^Tk $ hoặc $ q^TWk$ |
| Ma trận căn chỉnh | Trọng số dạng $(T_{\rm dec},T_{\rm enc})$ |

## Đọc thêm

- [Bahdanau, Cho, Bengio (2014). Neural Machine Translation by Jointly Learning to Align and Translate](https://arxiv.org/abs/1409.0473) · Bahdanau attention.  
- [Luong, Pham, Manning (2015). Effective Approaches to Attention-based Neural Machine Translation](https://arxiv.org/abs/1508.04025) · Ba quy tắc chấm điểm Luong.  
- [Jain and Wallace (2019). Attention is not Explanation](https://arxiv.org/abs/1902.10186) · Giới hạn diễn giải trọng số.  
- [Dive into Deep Learning — Bahdanau Attention](https://d2l.ai/chapter_attention-mechanisms-and-transformers/bahdanau-attention.html) · Ví dụ PyTorch chạy được.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/sequence-to-sequence) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/machine-translation)
