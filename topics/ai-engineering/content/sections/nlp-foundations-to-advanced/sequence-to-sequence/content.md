---
schema: 1
id: sequence-to-sequence
legacyId: phase-05-nlp-foundations-to-advanced/09-sequence-to-sequence
title: Mô hình chuỗi sang chuỗi (seq2seq)
order: 9
numLabel: "09"
durationMin: 75
type: Thực hành
language: Python
prereq: Phase 05, bài 08 và Phase 03, bài 11
summary: Hai RNN có thể ghép thành một bộ dịch. Nút thắt của chúng giải thích sự
  ra đời của attention.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/05-nlp-foundations-to-advanced/09-sequence-to-sequence/docs/en.md
---

## Vấn đề

Phân loại ánh xạ một chuỗi độ dài thay đổi thành một nhãn. Dịch máy ánh xạ sang một chuỗi khác, có thể khác từ vựng, ngôn ngữ và độ dài. Seq2seq của Sutskever, Vinyals và Le (2014) ghép hai RNN. Một mạng đọc câu nguồn và trả vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* cố định, mạng kia sinh câu đích từng token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*. Nút thắt vector này dẫn tới attention. Teacher forcing, scheduled sampling và beam search tiếp tục hữu ích cho các mô hình sinh hiện đại.

Hai mạng cùng họ với phần trước, nhưng được ghép để trao đổi một vector rồi sinh đầu ra theo thời gian. Có hai lý do để xem cách ghép này. Nút thắt của vector cung cấp một ví dụ có thể đo để hiểu động lực ra đời của attention. Các kỹ thuật học và giải mã ở đây cũng xuất hiện lại trong nhiều hệ thống sinh hiện đại, gồm cả LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*.

## Khái niệm

**Encoder** đọc chuỗi nguồn. Trạng thái cuối là vector ngữ cảnh cố định. **Decoder** khởi tạo từ vector ấy, rồi mỗi bước nhận token vừa sinh, tính phân phối token kế, chọn mẫu hoặc argmax. Dừng khi gặp `<EOS>` hoặc đến độ dài tối đa.

**Huấn luyện** cộng cross-entropy qua các bước và lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))* theo thời gian qua cả hai mạng. **Teacher forcing** đưa token đích thật ở $t-1 $ vào bước $ t$, giúp ổn định lúc đầu. Khi chạy thật, decoder chỉ có dự đoán của mình. Chênh lệch ấy gọi là exposure bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)*.

**Nút thắt.** Encoder phải ép toàn bộ thông tin về câu nguồn vào một vector. Câu dài có thể mất chi tiết, còn từ ít gặp khó giữ dấu hiệu riêng. Đổi thứ tự như `chat noir → black cat` cũng phải được mô hình suy từ biểu diễn nén, vì không có cơ chế căn chỉnh trực tiếp. Attention ở bài 10 cho decoder đọc lại từng trạng thái nguồn ở mỗi bước sinh.

![Cổng quên giữ một phần ô nhớ cũ, cổng vào ghi ứng viên mới và cổng ra điều tiết trạng thái ẩn.](assets/lstm-gates.png)

*Cổng quên giữ một phần ô nhớ cũ, cổng vào ghi ứng viên mới và cổng ra điều tiết trạng thái ẩn.*

## Thực hành

### Bước 1. Encoder

```python
import torch
import torch.nn as nn


class Encoder(nn.Module):
    def __init__(self, src_vocab_size, embed_dim, hidden_dim):
        super().__init__()
        self.embed = nn.Embedding(src_vocab_size, embed_dim, padding_idx=0)
        self.gru = nn.GRU(embed_dim, hidden_dim, batch_first=True)

    def forward(self, src):
        e = self.embed(src)
        outputs, hidden = self.gru(e)
        return outputs, hidden
```

`outputs` dạng `[batch,seq_len,hidden_dim]` chứa một trạng thái mỗi vị trí. `hidden` dạng `[1,batch,hidden_dim]` chứa trạng thái cuối. Bài 08 gộp các vị trí để phân loại; phiên bản ở đây chỉ dùng trạng thái cuối làm ngữ cảnh.

### Bước 2. Decoder

```python
class Decoder(nn.Module):
    def __init__(self, tgt_vocab_size, embed_dim, hidden_dim):
        super().__init__()
        self.embed = nn.Embedding(tgt_vocab_size, embed_dim, padding_idx=0)
        self.gru = nn.GRU(embed_dim, hidden_dim, batch_first=True)
        self.fc = nn.Linear(hidden_dim, tgt_vocab_size)

    def forward(self, token, hidden):
        e = self.embed(token)
        out, hidden = self.gru(e, hidden)
        logits = self.fc(out)
        return logits, hidden
```

Mỗi lời gọi nhận một token mỗi mẫu và trạng thái hiện có, trả logits *(chú thích: vector điểm số thô trước khi qua softmax)* từ vựng và trạng thái mới.

### Bước 3. Vòng học teacher forcing

```python
def train_batch(encoder, decoder, src, tgt, bos_id, optimizer, teacher_forcing_ratio=0.9):
    optimizer.zero_grad()
    _, hidden = encoder(src)
    batch_size, tgt_len = tgt.shape
    input_token = torch.full((batch_size, 1), bos_id, dtype=torch.long)
    loss = 0.0
    loss_fn = nn.CrossEntropyLoss(ignore_index=0)

    for t in range(tgt_len):
        logits, hidden = decoder(input_token, hidden)
        step_loss = loss_fn(logits.squeeze(1), tgt[:, t])
        loss += step_loss
        use_teacher = torch.rand(1).item() < teacher_forcing_ratio
        if use_teacher:
            input_token = tgt[:, t].unsqueeze(1)
        else:
            input_token = logits.argmax(dim=-1)

    loss.backward()
    optimizer.step()
    return loss.item() / tgt_len
```

`ignore_index=0` bỏ padding khỏi loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*. `teacher_forcing_ratio` là xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* dùng token thật. Có thể bắt đầu ở 1,0 và hạ dần về khoảng 0,5 để decoder tập phục hồi sau dự đoán sai.

### Bước 4. Suy luận greedy

```python
@torch.no_grad()
def greedy_decode(encoder, decoder, src, bos_id, eos_id, max_len=50):
    _, hidden = encoder(src)
    batch_size = src.shape[0]
    input_token = torch.full((batch_size, 1), bos_id, dtype=torch.long)
    output_ids = []
    for _ in range(max_len):
        logits, hidden = decoder(input_token, hidden)
        next_token = logits.argmax(dim=-1)
        output_ids.append(next_token)
        input_token = next_token
        if (next_token == eos_id).all():
            break
    return torch.cat(output_ids, dim=1)
```

Greedy luôn chọn token điểm cao nhất, dễ mắc vào chuỗi không tốt vì đã chốt lựa chọn trước. Beam search giữ $k$ chuỗi dở tốt nhất rồi chọn chuỗi hoàn chỉnh có điểm cao. Beam khoảng 3–5 là mốc thường thử.

### Bước 5. Quan sát nút thắt

Học tác vụ sao chép từ `[a,b,c,d,e]` sang cùng chuỗi rồi tăng độ dài. Bảng sau là mốc minh họa trong nguồn.

| Độ dài nguồn | Accuracy sao chép |
| --- | --- |
| 5 | 98% |
| 10 | 91% |
| 20 | 62% |
| 40 | 23% |

Ở tác vụ thử, một trạng thái GRU khó giữ đủ 40 token. Nhiều thông tin còn nằm ở trạng thái trước đó nhưng decoder chưa truy cập được.

## Áp dụng

PyTorch có `nn.Transformer` và có thể dựng seq2seq từ `nn.LSTM`. Transformers cung cấp BART, T5, mBART và NLLB.

```python
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

tok = AutoTokenizer.from_pretrained("facebook/bart-base")
model = AutoModelForSeq2SeqLM.from_pretrained("facebook/bart-base")

src = tok("Translate this to French: Hello, how are you?", return_tensors="pt")
out = model.generate(**src, max_new_tokens=50, num_beams=4)
print(tok.decode(out[0], skip_special_tokens=True))
```

Cấu trúc đọc nguồn rồi sinh đích từng token vẫn giống seq2seq, dù các khối được thay bằng transformer.

### Khi dùng seq2seq RNN

Dịch streaming với bộ nhớ giới hạn, sinh văn bản trên thiết bị chật bộ nhớ hoặc học cơ chế encoder–decoder từ mô hình nhỏ.

### Giảm exposure bias

Scheduled sampling hạ xác suất dùng token thật. Minimum risk training tối ưu mức rủi ro theo điểm ở cấp câu, chẳng hạn BLEU. Tinh chỉnh học tăng cường thưởng theo chỉ số chuỗi, cùng ý tưởng tối ưu đầu ra thay cho chỉ loss token.

## Đầu ra của bài

Lưu tại `outputs/prompt-seq2seq-design.md`.

```markdown
---
name: seq2seq-design
description: Thiết kế pipeline chuỗi sang chuỗi.
phase: 5
lesson: 09
---

1. Chọn BART, T5, mBART, NLLB hoặc RNN khi có giới hạn đặc thù.
2. Nêu checkpoint, như facebook/bart-base, google/flan-t5-base hoặc facebook/nllb-200-distilled-600M, đúng tác vụ và ngôn ngữ.
3. Chọn greedy để tất định, beam 4–5 để thử chất lượng, hoặc lấy mẫu có nhiệt độ để đa dạng. Giải thích.
4. Dò drift do exposure bias trên 20 đầu ra ở phân vị độ dài 90.
Với ít hơn một triệu cặp, ưu tiên mô hình tiền huấn luyện. Kiểm tra lặp và vòng lặp nếu dùng greedy cho đầu ra hiển thị.
```

## Bài tập

1. **Dễ.** Học GRU sao chép chuỗi, đo accuracy độ dài 5, 10, 20 và kiểm tra mức suy giảm theo độ dài.
2. **Vừa.** Thêm beam width 3, so BLEU với greedy trên kho song song nhỏ. Ghi chỗ beam cải thiện, như cuối câu, và chỗ tương đương.
3. **Khó.** Tinh chỉnh `facebook/bart-base` trên 10.000 cặp paraphrase. So đầu ra beam 4 của bản đã học và bản gốc trên tập giữ lại. Báo BLEU và chọn 10 ví dụ định tính.

## Thuật ngữ

| Từ | Ý nghĩa |
| --- | --- |
| Encoder | Đọc chuỗi nguồn, trả trạng thái từng bước và cuối |
| Decoder | Sinh token đích từ ngữ cảnh và tiền tố |
| Context vector | Bản tóm tắt cố định từ trạng thái cuối |
| Teacher forcing | Dùng token thật trước đó khi học |
| Exposure bias | Lệch giữa tiền tố thật khi học và tiền tố tự sinh |
| Beam search | Duy trì $k$ tiền tố ứng viên mỗi bước |

## Đọc thêm

- [Sutskever, Vinyals, Le (2014). Sequence to Sequence Learning with Neural Networks](https://arxiv.org/abs/1409.3215) · Bài báo seq2seq gốc.  
- [Cho et al. (2014). Learning Phrase Representations using RNN Encoder-Decoder for Statistical Machine Translation](https://arxiv.org/abs/1406.1078) · GRU và khung encoder–decoder.  
- [Bahdanau, Cho, Bengio (2014). Neural Machine Translation by Jointly Learning to Align and Translate](https://arxiv.org/abs/1409.0473) · Căn chỉnh và dịch bằng attention.  
- [PyTorch NLP from Scratch tutorial](https://pytorch.org/tutorials/intermediate/seq2seq_translation_tutorial.html) · Hướng dẫn PyTorch dựng seq2seq.

---

[← Bài trước](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/cnns-rnns-for-text) · [Mục lục Phase 05](/topics/ai-engineering/sections/nlp-foundations-to-advanced) · [Bài sau →](/topics/ai-engineering/sections/nlp-foundations-to-advanced/lessons/attention-mechanism)
