---
schema: 1
id: open-models-architecture-walkthroughs
legacyId: phase-10-llms-from-scratch/14-open-models-architecture-walkthroughs
title: "Các mô hình mở: Dạo qua kiến trúc"
order: 14
numLabel: "14"
durationMin: 45
type: Học
language: Python (stdlib)
prereq: Phase 10, các bài 04, 05, 12 (Tiền huấn luyện , Mở rộng quy mô, Suy luận)
summary: Bạn đã tự xây một GPT-2 Small từ đầu ở bài 04. Các mô hình mở tiên
  phong năm 2026 vẫn thuộc cùng họ đó, chỉ khác năm hoặc sáu thay đổi cụ thể.
  RMSNorm thay cho LayerNorm. SwiGLU thay cho GELU. RoPE thay cho vị trí học
  được. GQA hoặc MLA thay cho MHA đầy đủ. Mixture-of-Experts ở quy mô lớn. Toán
  bạn đã biết bao phủ 95% trong số đó. Bài này đọc Llama 3, DeepSeek-V3,
  Mixtral, Qwen và Gemma cạnh nhau và chỉ ra chính xác dòng nơi mỗi kiến trúc
  tách khỏi mẫu chung.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/docs/en.md
---

## Mục tiêu học tập

- Đọc tệp config.json của Llama 3, Mistral, Mixtral, Gemma 2, Qwen 2.5 và DeepSeek-V3 và giải thích được mọi trường
- Nêu thay đổi kiến trúc cụ thể mà mỗi mô hình đã làm so với GPT-2 Small và biện luận nó từ những nguyên lý cơ bản
- Tính số tham số, kích thước bộ nhớ đệm KV và bộ nhớ activation cho bất kỳ mô hình mở nào chỉ từ cấu hình của nó
- Chọn đúng mô hình mở cho một mục tiêu triển khai với các ràng buộc về độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, bộ nhớ và năng lực

## Vấn đề

Ở bài 04 bạn đã viết 350 dòng numpy và có một mô hình mang dáng GPT-2. Llama 3 405B có một báo cáo kỹ thuật dài 200 trang. Trực giác của bạn mách rằng đó là những con quái vật khác nhau. Không phải vậy. 200 trang đó mô tả cùng một đối tượng với năm hoặc sáu sửa đổi có lý do rõ ràng, cộng thêm hàng nghìn chi tiết triển khai về mở rộng quy mô. Bộ khung -- embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)*, khối transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*, cơ chế chú ý (attention), MLP, chuẩn hóa (norm), đầu ra (head) -- không đổi.

Bài này là một bản diff. Với mỗi họ mô hình mở lớn, chúng ta liệt kê chính xác những gì đã thay đổi so với GPT-2, tại sao và cái giá phải trả. Xong bài này, bạn có thể đọc một mô hình mới và dịch nó trong đầu về mốc GPT-2.

Lợi ích thực tế là khi Meta ra Llama 5 hay DeepSeek ra V4, bạn sẽ không cần một mô hình tư duy mới. Bạn sẽ nhìn vào cấu hình, thấy núm nào trong số những núm quen thuộc đã xoay, và biết các hệ quả về sau. Kiến trúc năm 2026 là một hộp đồ nghề hữu hạn. Mỗi mô hình mới chọn một tập con khác nhau.

## Khái niệm

### Phần lõi bất biến

Mọi mô hình mở tự hồi quy đều có:

- Ma trận *(chú thích: bảng số xếp theo hàng và cột)* embedding token (vocab_size x hidden_dim).
- Chồng N khối giải mã: norm, tự chú ý, cộng phần dư (residual), norm, MLP, cộng phần dư.
- Norm cuối và đầu ra tuyến tính chiếu tới vocab_size (thường dùng chung trọng số với embedding).
- Mặt nạ nhân quả, hàm mất mát *(chú thích: con số đo dự đoán sai bao nhiêu (loss))* entropy chéo dự đoán token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* kế tiếp.

Đó là hình dạng. Phần còn lại là các núm vặn.

### Sáu núm vặn thực sự xoay được

Trên mọi mô hình mở tiên phong giai đoạn 2024-2026, sáu lựa chọn thiết kế sau được chọn đi chọn lại:

1. **Chuẩn hóa.** LayerNorm -> RMSNorm.
2. **Mã hóa vị trí.** Tuyệt đối học được -> RoPE (cùng các biến thể: YaRN, NTK).
3. **Hàm kích hoạt.** GELU -> SwiGLU (hoặc GeGLU).
4. **Chia sẻ đầu chú ý.** MHA -> GQA -> MQA -> MLA.
5. **MLP đặc hay thưa.** Đặc -> Mixture-of-Experts.
6. **Vị trí pre-norm.** Pre-norm ở lại. Post-norm đã biến mất.

Mọi thứ khác (lịch tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)*, hỗn hợp dữ liệu, kích thước batch, độ dài ngữ cảnh) nằm trong cấu hình huấn luyện, không phải kiến trúc. Sáu núm vặn.

### Núm 1: RMSNorm

LayerNorm trừ trung bình, chia cho độ lệch chuẩn, nhân thang và cộng dịch chuyển. RMSNorm chỉ giữ phép nhân thang:

```math
\mathop{\mathrm{RMSNorm}}(x) = \frac{x}{\sqrt{\mathop{\mathrm{mean}}(x^2) + \epsilon}} \cdot \gamma
```

Không trừ trung bình. Không bias. Ít hơn một phép nhân ma trận trên mỗi token. Zhang và Sennrich (2019) lập luận rằng nó ngang LayerNorm trên dịch máy mà nhanh hơn 10%. Mọi mô hình mở hiện đại đều dùng nó.

Chi phí: không đáng kể. Lợi ích: thắng nhỏ về thông lượng, mã đơn giản hơn.

### Núm 2: RoPE

Embedding vị trí học được từng là bảng tra 1024 ô ở GPT-2. Ngữ cảnh 1025 nằm ngoài bảng. Mô hình không thể ngoại suy vượt quá độ dài huấn luyện.

Rotary Position Embedding (RoPE, Su và cộng sự 2021) đưa vị trí vào bằng cách xoay từng cặp chiều của vector Q và K trước phép tích vô hướng trong chú ý. Góc xoay là hàm tất định của vị trí, nên không có gì phải học và không có bảng nào bị hết. Với các thủ thuật nhân thang (nội suy nhận biết NTK, YaRN), một mô hình huấn luyện ở ngữ cảnh 8k có thể kéo dài tới 128k lúc suy luận với mất mát độ chính xác vừa phải.

```
q_rotated = rotate(q, angle(pos))
k_rotated = rotate(k, angle(pos))
score = q_rotated . k_rotated
```

Mọi Llama, Mistral, Qwen, DeepSeek và Gemma đều dùng RoPE. Gemma 2 dùng dạng lai (RoPE ở hầu hết các lớp, chú ý cửa sổ trượt cục bộ ở các lớp khác).

### Núm 3: SwiGLU

MLP của GPT-2 là `x -> gelu(xW1 + b1) -> (...)W2 + b2`. SwiGLU (Shazeer 2020) thay hàm kích hoạt bằng một tích có cổng:

```math
\mathop{\mathrm{SwiGLU}}(x) = (xW_1) \cdot \mathop{\mathrm{sigmoid}}(xW_1) \cdot xV
```

Hai phép chiếu song song thay vì một, được mở cổng bằng hàm kích hoạt Swish. Thực nghiệm cho thấy mạnh hơn về perplexity trên mỗi tham số. Llama 2 chấp nhận nó, mọi người theo sau. Kích thước ẩn của MLP thường được chỉnh sao cho tổng số tham số bằng với MLP đặc ban đầu: nếu GPT-2 dùng `ff_dim = 4 * hidden`, SwiGLU dùng `ff_dim = (2/3) * 4 * hidden = 8/3 * hidden`.

### Núm 4: Chia sẻ đầu chú ý

GPT-2 dùng **Multi-Head Attention (MHA)**: mỗi đầu có phép chiếu Q, K, V riêng.

**Multi-Query Attention (MQA, Shazeer 2019)** dùng chung một K và một V cho mọi đầu. Giảm bộ nhớ đệm KV theo số đầu, tức là giảm 12x tới 32x trên mô hình điển hình. Độ chính xác giảm nhẹ trên các bộ đánh giá chuẩn khó.

**Grouped-Query Attention (GQA, Ainslie và cộng sự 2023)** là dung hòa: $G $ nhóm đầu Q dùng chung một K và một V. Llama 3 8B dùng GQA với 32 đầu Q và 8 đầu KV ($ G=8$), nên bộ nhớ đệm KV nhỏ hơn 4x so với MHA đầy đủ.

**Multi-Head Latent Attention (MLA, DeepSeek 2024)** nén K và V vào một biến tiềm ẩn (latent) hạng thấp dùng chung, rồi chiếu ngược lên cho từng đầu. Giảm thêm bộ nhớ đệm KV mà vẫn giữ khả năng biểu diễn riêng của từng đầu. DeepSeek-V2 và V3 dựa vào nó cho hiệu năng ngữ cảnh dài.

| Sơ đồ | Đầu KV | Bộ nhớ đệm KV | Độ chính xác |
|--------|----------|----------|----------|
| MHA    | num_heads | đầy đủ | tốt nhất |
| GQA    | num_groups (G < num_heads) | giảm num_heads / G | gần MHA |
| MQA    | 1 | giảm num_heads | giảm nhẹ |
| MLA    | latent, giải nén theo đầu | nhỏ hơn MQA | gần MHA |

Với bất kỳ mô hình nào trên ~13B tham số, GQA hoặc MLA gần như bắt buộc. MHA đầy đủ ở quy mô lớn là thảm họa về bộ nhớ đệm KV.

### Núm 5: Mixture of Experts

Một MLP đặc kích hoạt toàn bộ tham số cho mỗi token. Một MLP MoE có K chuyên gia mỗi khối và một bộ định tuyến (router) chọn top-k chuyên gia cho mỗi token (thường là top-2). Chỉ trọng số của những chuyên gia đó đi qua lượt truyền xuôi cho token ấy.

```
router_logits = xW_r
indices, weights = top_k(router_logits, k=2)
output = sum_i weights[i] * expert[indices[i]](x)
```

Sức hấp dẫn: bạn có thể có 64 chuyên gia cỡ 7B mỗi cái (tổng tham số rất lớn) mà mỗi token chỉ chạy 2 trong số đó (tính toán mỗi token ngang một mô hình đặc 7B). Mixtral 8x7B có 47B tổng tham số nhưng chỉ kích hoạt 13B mỗi token. DeepSeek-V3 có 671B tổng tham số nhưng chỉ kích hoạt 37B mỗi token.

```mermaid
graph LR
    I["Token hidden state"] --> R["Router\n(linear -> softmax)"]
    R --> T["Top-k selection"]
    T --> E1["Expert 1\n(MLP)"]
    T --> E2["Expert 2\n(MLP)"]
    T --> EN["Expert 64\n(MLP, unused)"]
    E1 --> S["Weighted sum"]
    E2 --> S
    S --> O["Output"]

    style EN fill:#eeeeee,stroke:#999,color:#999
    style E1 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style E2 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style R fill:#1a1a2e,stroke:#e94560,color:#fff
```

Ưu điểm: cùng mức tính toán, nhiều tham số hơn, năng lực lớn hơn. Nhược điểm: bộ nhớ chuyên gia vẫn phải nằm đâu đó (nên phục vụ cần nhiều VRAM hơn một mô hình đặc tương đương), cân bằng tải cho bộ định tuyến là bài toán khó, và tinh chỉnh (fine-tuning) bộ định tuyến trong căn chỉnh là một lĩnh vực nghiên cứu riêng.

### Núm 6: Pre-norm ở lại

Transformer nguyên bản áp chuẩn hóa lớp sau mỗi lớp con. Mọi mô hình mở từ GPT-2 trở đi đặt nó *trước* mỗi lớp con. Pre-norm dễ huấn luyện hơn ở độ sâu lớn. Không có gì phải tranh luận.

### Diff từng mô hình

Đây là bảng cụ thể hóa tất cả những điều trên.

| Mô hình | Năm | Tổng tham số | Tham số hoạt động | Norm | Kích hoạt | Vị trí | Chú ý | MoE | Ngữ cảnh |
|-------|------|-------------|---------------|------|-----------|----------|-----------|-----|---------|
| GPT-2 Small | 2019 | 124M | 124M | LayerNorm | GELU | Học được | MHA (12 đầu) | không | 1k |
| Llama 3 8B | 2024 | 8B | 8B | RMSNorm | SwiGLU | RoPE | GQA (32/8) | không | 128k |
| Llama 3 70B | 2024 | 70B | 70B | RMSNorm | SwiGLU | RoPE | GQA (64/8) | không | 128k |
| Llama 3 405B | 2024 | 405B | 405B | RMSNorm | SwiGLU | RoPE | GQA (128/16) | không | 128k |
| Mistral 7B | 2023 | 7.2B | 7.2B | RMSNorm | SwiGLU | RoPE | GQA | không | 32k |
| Mixtral 8x7B | 2023 | 47B | 13B | RMSNorm | SwiGLU | RoPE | GQA | có (8 chuyên gia, top-2) | 32k |
| Gemma 2 9B | 2024 | 9B | 9B | RMSNorm (pre+post) | GeGLU | RoPE + cửa sổ trượt | GQA | không | 8k |
| Qwen 2.5 72B | 2024 | 72B | 72B | RMSNorm | SwiGLU | RoPE (YaRN) | GQA (64/8) | không | 128k |
| DeepSeek V2 236B | 2024 | 236B | 21B | RMSNorm | SwiGLU | RoPE | MLA | có (160 chuyên gia, top-6) | 128k |
| DeepSeek V3 | 2024 | 671B | 37B | RMSNorm | SwiGLU | RoPE | MLA | có (256 chuyên gia, top-8) | 128k |
| Spark-X2.5 4B | 2026 | 4.1B | 4.1B | RMSNorm | GeGLU | RoPE + cửa sổ trượt (3:1) | GQA (16/4), đầu ra có cổng | không | 1M |

Lướt qua các cột. RMSNorm là phổ quát. SwiGLU hay họ hàng GeGLU là phổ quát. RoPE là phổ quát. GQA là phổ quát trên 7B trừ khi được thay bằng MLA. MoE là yếu tố khác biệt ở đầu bảng.

### Đọc một config.json

Cấu hình Llama 3 8B:

```
{
  "hidden_size": 4096,
  "intermediate_size": 14336,
  "num_hidden_layers": 32,
  "num_attention_heads": 32,
  "num_key_value_heads": 8,
  "max_position_embeddings": 131072,
  "rope_theta": 500000.0,
  "rms_norm_eps": 1e-5,
  "vocab_size": 128256
}
```

Mỗi trường tương ứng với thứ bạn đã tự cài đặt.
Các cấu hình mới hơn thêm vài trường làm thay đổi phép tính, nên máy tính
đọc chúng khi chúng có mặt:

- `head_dim`: được đặt tường minh khi nó không bằng `hidden_size / num_attention_heads`. Gemma 2 9B có hidden 3584 và 16 đầu nhưng `head_dim` là 256, nên phép chiếu Q của nó là 3584 x 4096, không phải ma trận vuông.
- `tie_word_embeddings`: đầu ra LM có dùng lại ma trận embedding hay không. Llama 3 8B không dùng chung, tức là 525M tham số bạn sẽ bỏ sót nếu chỉ đếm embedding một lần.
- `layer_types` và `sliding_window`: lớp nào chú ý toàn bộ ngữ cảnh và lớp nào chỉ chú ý W token cuối.

- `hidden_size`: chiều embedding.
- `intermediate_size`: kích thước ẩn MLP (3.5x hidden -- phép toán SwiGLU).
- `num_hidden_layers`: độ sâu chồng lớp.
- `num_attention_heads`: số đầu Q.
- `num_key_value_heads`: số đầu KV (GQA).
- `max_position_embeddings`: độ dài ngữ cảnh huấn luyện.
- `rope_theta`: tần số cơ sở của RoPE. Meta tăng nó từ mặc định 10k lên 500k để ngoại suy ngữ cảnh dài.
- `rms_norm_eps`: ổn định số học.
- `vocab_size`: số token.

Chỉ từ bấy nhiêu đó, bạn tính được tổng tham số, bộ nhớ đệm KV và bộ nhớ activation đỉnh. Xem `code/main.py` để biết công thức chính xác.

### Ngân sách bộ nhớ activation

Activation chiếm ưu thế trong bộ nhớ huấn luyện khi vượt vài tỷ tham số. Quy tắc ngón tay cái cho tiền huấn luyện (có checkpoint gradient):

```
activation_mem ~ batch_size * seq_len * hidden_size * num_layers * bytes_per_element
```

Với Llama 3 8B ở batch 1, seq 8192, BF16, 32 lớp, hidden 4096: khoảng 8 GB riêng cho activation khi có checkpoint, 40 GB khi không. Đây là lý do flash-attention và ring-attention quan trọng -- chúng viết lại phép tính chú ý để activation vừa bộ nhớ.

### Ngân sách bộ nhớ đệm KV

Ở suy luận với ngữ cảnh tối đa:

```
kv_cache = 2 * num_layers * num_kv_heads * head_dim * max_seq_len * bytes_per_element
```

Llama 3 8B ở ngữ cảnh 128k, BF16, head_dim = hidden / num_heads = 128:
`2 * 32 * 8 * 128 * 131072 * 2 = 17.2 GB` mỗi chuỗi.

Trọng số 8B là 16 GB ở BF16. Bộ nhớ đệm KV cho một chuỗi 128k còn lớn hơn trọng số. Đây là áp lực bộ nhớ thúc đẩy nghiên cứu GQA, MLA và lượng tử hóa bộ nhớ đệm KV.

Công thức giả định mọi lớp đều lưu đệm toàn bộ chuỗi. Một lớp cửa sổ trượt chỉ cần W token cuối, nên với mô hình lai ta cộng theo từng lớp:

```
kv_cache = 2 * num_kv_heads * head_dim * bytes_per_element
           * (full_layers * max_seq_len + sliding_layers * min(W, max_seq_len))
```

Spark-X2.5 4B chạy ba lớp cửa sổ trượt ($W = 512$) cho mỗi lớp chú ý đầy đủ: 9 lớp đầy đủ và 27 lớp trượt trên tổng 36. Ở ngữ cảnh 1M token của nó, con số là khoảng 38.7 GB (36 GiB) mỗi chuỗi ở BF16. Nếu cả 36 lớp đều lưu toàn bộ ngữ cảnh thì sẽ là 154.6 GB (144 GiB). Các lớp đầy đủ gánh gần hết chi phí, đó là lý do tỷ lệ lớp đầy đủ trên lớp trượt là con số cần đọc đầu tiên ở một mô hình ngữ cảnh dài.

### Mỗi mô hình thắng ở đâu

- **Một GPU 80GB, không MoE**: Llama 3 8B, Mistral 7B, Gemma 2 9B. Dễ phục vụ, nhiều công cụ.
- **Một nút (8x80GB), năng lực lớn**: Llama 3 70B, Qwen 2.5 72B. Năng lực mở đặc tốt nhất.
- **Năng lực mở lớn nhất, chấp nhận phức tạp MoE**: DeepSeek V3, Mixtral 8x22B. Năng lực trên mỗi FLOP hoạt động tốt nhất.
- **Nhu cầu ngữ cảnh dài**: Llama 3 (128k với nhân thang RoPE), DeepSeek (lợi thế MLA).
- **Phục vụ độ trễ thấp**: Gemma 2 9B (cửa sổ trượt cắt tính toán ngữ cảnh dài).
- **Ngữ cảnh dài với ngân sách bộ nhớ nhỏ**: các mô hình lai cửa sổ trượt như Spark-X2.5 4B, nơi chỉ một phần tư số lớp phải trả giá cho toàn bộ ngữ cảnh.

![Sơ đồ minh họa](assets/rmsnorm-vs-layernorm.png)

## Xây dựng

Mã của bài là một máy tính. Cho bất kỳ config.json nào, nó in ra số tham số theo từng thành phần, bộ nhớ đệm KV ở ngữ cảnh tối đa, tỷ lệ MLP SwiGLU và một kết luận ngắn về kiến trúc (đặc / GQA / MLA / MoE).

```python
config = {
    "hidden_size": 4096, "intermediate_size": 14336,
    "num_hidden_layers": 32, "num_attention_heads": 32,
    "num_key_value_heads": 8, "vocab_size": 128256,
    "max_position_embeddings": 131072,
}
```

Script đi qua kiến trúc từng trường, tính số tham số cho embedding, chú ý (với giảm GQA và `head_dim` tường minh khi cấu hình đặt nó), MLP (với khai triển SwiGLU hoặc GeGLU), các lớp norm và đầu ra LM khi nó không dùng chung với embedding. Sau đó nó tính bộ nhớ đệm KV ở độ dài ngữ cảnh đã nêu, theo từng lớp để các lớp cửa sổ trượt bị chặn ở cửa sổ của chúng, rồi in bản tóm tắt.

Với các mô hình đặc, tổng số khớp chính xác với số tham số công bố: Llama 3 8B ra 8,030,261,248, Gemma 2 9B ra 9,241,705,984 và Spark-X2.5 4B ra 4,112,079,360. Qwen 2.5 72B lệch 819,200, đó là bài tập 1.

Xem `code/main.py` để đọc phần cài đặt.

## Sử dụng

Chạy máy tính trên các cấu hình Llama 3 8B, Mistral 7B, Mixtral 8x7B và DeepSeek V3 đi kèm script. So sánh phân rã tham số. Để ý rằng các mô hình MoE có tổng tham số lấn át các mô hình đặc nhưng số tham số hoạt động lại thường nhỏ hơn. Để ý rằng bộ nhớ đệm KV của DeepSeek V3 nhỏ hơn của Llama 3 405B dù tổng tham số nhiều hơn -- đó là MLA đang hoạt động.

Rồi so sánh Gemma 2 9B và Spark-X2.5 4B. Với cả hai, script in bộ nhớ đệm KV thực sự cần và bộ nhớ đệm KV nó sẽ cần nếu mọi lớp đều chú ý đầy đủ. Gemma 2 xen kẽ 1:1 ở ngữ cảnh 8k, nên khoản tiết kiệm khiêm tốn. Spark-X2.5 đi tỷ lệ 3:1 với cửa sổ 512 token ở 1M, nên tiết kiệm 4x.

Sau đó nạp cấu hình của bất kỳ mô hình nào bạn có cục bộ, đọc bản tóm tắt và quyết định xem nó có vừa GPU của bạn không.

## Giao hàng

Bài này tạo ra `outputs/skill-open-model-picker.md`. Cho một mục tiêu triển khai (loại GPU, VRAM, độ dài ngữ cảnh, ngân sách độ trễ) và một hồ sơ tác vụ (chat, code, suy luận, ngữ cảnh dài), nó đề xuất một mô hình mở, một sơ đồ lượng tử hóa từ bài 11 và một ngăn xếp suy luận từ bài 12, kèm lập luận tường minh về sáu núm kiến trúc.

## Bài tập

1. Đọc cấu hình Qwen 2.5 72B từ HuggingFace. Tính tổng tham số từ đầu. So sánh với giá trị HuggingFace báo cáo và xác định nguyên nhân của mọi chênh lệch (làm tròn chiều đầu, hệ số chia sẻ KV, v.v.).

2. DeepSeek V3 dùng 256 chuyên gia với định tuyến top-8. Tính tỷ lệ chuyên gia được kích hoạt trên tổng số chuyên gia và so với top-2 trên 8 của Mixtral 8x7B. Sự dịch chuyển từ thưa (25%) sang thưa đậm đặc hơn (3%) nói lên điều gì về năng lực trên mỗi FLOP?

3. Tính bộ nhớ đệm KV cho Llama 3 405B ở ngữ cảnh 128k trong FP8 và BF16. Ở FP8 nó bằng một nửa con số BF16. Bạn phục vụ được bao nhiêu chuỗi song song trên một nút 8xH100 (mỗi GPU 80GB = tổng 640GB, trừ bộ nhớ trọng số)?

4. Gemma 2 xen kẽ các lớp chú ý đầy đủ và chú ý cửa sổ trượt. Viết công thức cho bộ nhớ đệm KV khi nửa số lớp dùng cửa sổ trượt 4096 token thay vì toàn bộ ngữ cảnh. Điều đó tiết kiệm bao nhiêu bộ nhớ ở tổng ngữ cảnh 8k?

5. Tìm một mô hình mở tiên phong gần đây được phát hành sau khi bài này viết xong. Xác định nó chọn núm nào trong sáu núm và liệu nó có đưa vào núm thứ bảy không. Chương trình học sẽ cảm thấy lỗi thời ngay khi một kiến trúc mới ra đời -- mục tiêu là cập nhật bảng của bạn mà không phải dựng lại mô hình tư duy.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Ý nghĩa thực sự |
|------|----------------|----------------------|
| RMSNorm | "LayerNorm không có trung bình" | Chuẩn hóa chỉ theo căn trung bình bình phương, với thang học được — rẻ hơn và tương đương LayerNorm |
| RoPE | "Vị trí xoay" | Xoay từng cặp chiều 2D của vector Q và K một góc phụ thuộc vị trí — ngoại suy vượt độ dài huấn luyện nhờ thủ thuật nhân thang |
| SwiGLU | "Hàm kích hoạt MLP mới" | Đơn vị tuyến tính có cổng dùng Swish: `(xW1) * sigmoid(xW1) * xV` — chuẩn ở mọi mô hình mở từ 2024 trở đi |
| GQA | "Chú ý dung hòa" | Grouped-Query Attention: G nhóm đầu Q dùng chung một đầu K và một đầu V — thu nhỏ bộ nhớ đệm KV mà không mất độ chính xác như MQA |
| MLA | "Chú ý của DeepSeek" | Multi-Head Latent Attention: nén K/V vào một biến tiềm ẩn hạng thấp dùng chung, giải nén theo từng đầu — bộ nhớ đệm KV nhỏ nhất cho mô hình lớn |
| MoE | "Chuyên gia thưa" | Mixture of Experts: N MLP mỗi khối, bộ định tuyến chọn top-k mỗi token — tổng tham số khổng lồ, tham số hoạt động nhỏ |
| Định tuyến top-k | "Chọn k chuyên gia mỗi token" | Bộ định tuyến chấm điểm từng chuyên gia và kích hoạt k chuyên gia điểm cao nhất — k thường từ 2 (Mixtral) tới 8 (DeepSeek) |
| YaRN | "Kéo giãn RoPE" | Một phần mở rộng RoPE khác — nội suy góc xoay để mở rộng ngữ cảnh từ 8k lên 128k+ lúc suy luận |
| Chú ý cửa sổ trượt | "Đừng chú ý mọi thứ" | Mỗi token chỉ chú ý $W $ token cuối — chặn chi phí chú ý ở $ O(W)$ mỗi token, dùng trong Gemma 2 và Mistral đời đầu |
| Tham số hoạt động | "Cái gì chạy mỗi token" | Với mô hình MoE, số tham số đi qua một lượt truyền xuôi mỗi token (nhỏ hơn nhiều so với tổng tham số) — quyết định FLOP mỗi token |

## Đọc thêm

- [Dubey và cộng sự, 2024 -- "The Llama 3 Herd of Models"](https://arxiv.org/abs/2407.21783) -- tài liệu tham chiếu kiến trúc và huấn luyện cho họ Llama 3 đặc
- [DeepSeek-AI, 2024 -- "DeepSeek-V3 Technical Report"](https://arxiv.org/abs/2412.19437) -- MLA cộng cân bằng tải không cần hàm phạt phụ cộng MoE 671B
- [Jiang và cộng sự, 2024 -- "Mixtral of Experts"](https://arxiv.org/abs/2401.04088) -- bài báo mô hình mở MoE kinh điển
- [Su và cộng sự, 2021 -- "RoFormer: Enhanced Transformer with Rotary Position Embedding"](https://arxiv.org/abs/2104.09864) -- bài báo RoPE
- [Shazeer, 2020 -- "GLU Variants Improve Transformer"](https://arxiv.org/abs/2002.05202) -- SwiGLU, GeGLU và họ hàng
- [Ainslie và cộng sự, 2023 -- "GQA: Training Generalized Multi-Query Transformer Models"](https://arxiv.org/abs/2305.13245) -- bài báo GQA
- [Nhóm Gemma 2, 2024 -- "Gemma 2: Improving Open Language Models at a Practical Size"](https://arxiv.org/abs/2408.00118) -- chú ý đầy đủ + cửa sổ trượt lai, pre+post-norm
- [Nhóm Qwen, 2024 -- "Qwen 2.5 Technical Report"](https://arxiv.org/abs/2412.15115) -- mở rộng ngữ cảnh YaRN và công thức huấn luyện ngữ cảnh dài

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/building-complete-llm-pipeline) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/speculative-decoding-eagle3)
