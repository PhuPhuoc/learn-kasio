---
schema: 1
id: deepseek-v3-walkthrough
legacyId: phase-10-llms-from-scratch/20-deepseek-v3-walkthrough
title: Hướng dẫn kiến trúc DeepSeek-V3
order: 20
numLabel: "20"
durationMin: 75
type: Learn
language: Python (stdlib, bộ tính tham số)
prereq: Phase 10 · 14 (hướng dẫn mô hình mở), Phase 10 · 17 (NSA), Phase 10 · 18
  (MTP), Phase 10 · 19 (DualPipe)
summary: "Phase 10 · Bài 14 đã gọi tên sáu nút kiến trúc mà mọi mô hình mở đều
  xoay. DeepSeek-V3 (tháng 12/2024, tổng 671B tham số, 37B hoạt động) xoay cả
  sáu và thêm bốn nút nữa: Multi-Head Latent Attention, cân bằng tải không cần
  loss phụ, Multi-Token Prediction, và huấn luyện DualPipe. Bài học này đọc kiến
  trúc DeepSeek-V3 từ trên xuống dưới và suy ra mọi số lượng tham số từ cấu hình
  được công bố. Cuối bài bạn có thể giải thích vì sao tỉ lệ 671B/37B là đánh
  cược đúng đắn và vì sao MLA + MoE cùng nhau đánh bại từng cái một ở tuyến
  đầu."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/20-deepseek-v3-walkthrough/docs/en.md
---

## Mục tiêu học tập

- Đọc cấu hình DeepSeek-V3 từ trên xuống dưới và giải thích từng trường theo sáu nút GPT-2 cộng bốn bổ sung riêng của DeepSeek.
- Suy ra tổng số tham số (671B), số tham số hoạt động (37B), và các thành phần đóng góp vào từng con số.
- Tính dung lượng KV cache của MLA ở ngữ cảnh 128k và so sánh với những gì một mô hình dense cùng số tham số hoạt động dùng GQA sẽ phải trả.
- Nêu bốn đổi mới riêng của DeepSeek (MLA, MTP, định tuyến không cần loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* phụ, DualPipe) và gọi tên phần kiến trúc/ngăn xếp huấn luyện mà mỗi đổi mới nhắm tới.

## Bài toán

DeepSeek-V3 là mô hình mở tiên tiến đầu tiên có kiến trúc khác biệt một cách có ý nghĩa so với họ Llama. Llama 3 405B là "GPT-2 với sáu nút được xoay." DeepSeek-V3 là GPT-2 với cả sáu nút cộng bốn nút nữa. Đọc cấu hình Llama 3 là khởi động cho việc đọc cấu hình DeepSeek, nhưng cấu trúc sâu — hình dạng khối attention, logic định tuyến, mục tiêu lúc huấn luyện — khác đủ nhiều để bạn cần một hướng dẫn riêng.

Phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* khi học nó: bản phát hành trọng số mở của DeepSeek-V3 đã thay đổi điều "năng lực tiên tiến" có nghĩa là gì trong các mô hình mở. Kiến trúc này là bản thiết kế mà nhiều lượt huấn luyện năm 2026 đang sao chép. Hiểu nó là điều kiện tối thiểu cho bất kỳ vai trò nào chạm tới việc huấn luyện hoặc suy luận LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* tiên tiến.

## Khái niệm

### Lại nhắc phần lõi bất biến

DeepSeek-V3 vẫn là tự hồi quy. Nó vẫn xếp chồng các khối decoder. Mỗi khối vẫn có attention cộng MLP cộng hai RMSNorm. Nó vẫn dùng SwiGLU trong MLP. Nó vẫn dùng RoPE. Pre-norm. Embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* gắn trọng số. Cùng nền tảng như mọi Llama hay Mistral.

### Cú xoắn: MLA thay cho GQA

Từ Phase 10 · 14 bạn đã biết GQA thu nhỏ KV cache bằng cách chia sẻ K và V qua các nhóm head Q. Multi-Head Latent Attention (MLA) đi xa hơn: K và V được nén thành một biểu diễn tiềm ẩn hạng thấp dùng chung (chính là `kv_lora_rank`), rồi được giải nén theo từng head khi cần. KV cache chỉ lưu phần tiềm ẩn — thường là 512 số thực mỗi token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* mỗi lớp, thay vì 8 x 128 = 1024 số thực.

Ở ngữ cảnh 128k, DeepSeek-V3 với MLA (một tiềm ẩn dùng chung `c^{KV}` mỗi token mỗi lớp; K và V đều được suy ra từ tiềm ẩn này qua các phép chiếu lên có thể hấp thụ vào phép nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)* kế tiếp):

```
kv_cache = num_layers * kv_lora_rank * max_seq_len * bytes_per_element
         = 61 * 512 * 131072 * 2
         = 7.6 GB
```

Một chuẩn so sánh GQA giả định (hình dạng Llama 3 70B, 8 KV head, head dim 128) sẽ phải trả:

```
kv_cache = 2 * 61 * 8 * 128 * 131072 * 2
         = 30.5 GB
```

MLA nhỏ hơn 4 lần so với KV cache kiểu GQA của Llama-3-70B ở ngữ cảnh 128k.

Đánh đổi: MLA thêm một bước giải nén cho mỗi phép tính attention (mỗi head). Phần tính toán thêm nhỏ so với băng thông tiết kiệm được. Thắng ròng cho suy luận ngữ cảnh dài.

### Định tuyến: cân bằng tải không cần loss phụ

Bộ định tuyến MoE quyết định top-k chuyên gia nào xử lý mỗi token. Một bộ định tuyến ngây thơ dồn quá nhiều việc vào vài chuyên gia, để các chuyên gia khác rảnh. Cách sửa chuẩn: thêm một số hạng loss phụ phạt sự mất cân bằng tải. Cách này hiệu quả nhưng làm giảm nhẹ hiệu năng nhiệm vụ chính.

DeepSeek-V3 giới thiệu một phương án không cần loss phụ. Các số hạng thiên lệch cho từng chuyên gia được cộng vào logit của bộ định tuyến, được điều chỉnh trong lúc huấn luyện theo một quy tắc đơn giản: nếu chuyên gia `e` bị quá tải, giảm `bias_e`; nếu thiếu tải, tăng nó. Không có số hạng loss thêm. Huấn luyện giữ sạch. Tải chuyên gia giữ cân bằng.

Tác động lên loss chính: không đo được. Tác động lên kiến trúc MoE: sạch hơn, không có siêu tham số loss phụ nào phải tinh chỉnh.

### MTP: huấn luyện dày hơn + bản nháp miễn phí

Từ Phase 10 · 18 bạn đã biết DeepSeek-V3 thêm mô-đun MTP D=1 dự đoán token cách hai vị trí về phía trước. Khi suy luận, mô-đun đã huấn luyện được tái sử dụng làm bản nháp giải mã suy đoán với tỉ lệ chấp nhận trên 80%. Khi huấn luyện, mỗi trạng thái ẩn được giám sát trên D+1 = 2 mục tiêu, cung cấp tín hiệu dày hơn.

Tham số: 14B cộng thêm trên 671B chính. Chi phí: 2,1%.

### Huấn luyện: DualPipe

Từ Phase 10 · 19 bạn đã biết DualPipe là một pipeline hai chiều chồng lấp các khối forward và backward với truyền thông all-to-all liên node. Ở quy mô 2.048 H800 của DeepSeek-V3, nó thu hồi khoảng 245k GPU-giờ mà 1F1B đã để mất vào bong bóng pipeline.

### Cấu hình, từng trường một

Đây là cấu hình DeepSeek-V3 (đơn giản hóa):

```
hidden_size: 7168
intermediate_size: 18432   (dense MLP hidden size, used on first few layers)
moe_intermediate_size: 2048 (expert MLP hidden size)
num_hidden_layers: 61
first_k_dense_layers: 3    (first 3 layers use dense MLP)
num_attention_heads: 128
num_key_value_heads: 128   (formally equal to num_heads under MLA, but
                           the real compression is in kv_lora_rank)
kv_lora_rank: 512          (MLA latent dimension)
num_experts: 256            (MoE expert count per block)
num_experts_per_tok: 8      (top-8 routing)
shared_experts: 1           (always-on shared expert per block)
max_position_embeddings: 163840
rope_theta: 10000.0
vocab_size: 129280
mtp_module: 1               (1 MTP module at depth 1)
```

Phân tích nó:

- `hidden_size=7168`: chiều embedding.
- `num_hidden_layers=61`: tổng độ sâu khối.
- `first_k_dense_layers=3`: 3 khối đầu dùng MLP dense kích thước 18432. 58 khối còn lại dùng MoE.
- `num_attention_heads=128`: 128 head truy vấn.
- `kv_lora_rank=512`: K và V được nén vào chiều tiềm ẩn này và giải nén theo từng head.
- `num_experts=256, num_experts_per_tok=8`: mỗi khối MoE có 256 chuyên gia, định tuyến top-8.
- `shared_experts=1`: bên trên 256 chuyên gia được định tuyến, 1 chuyên gia luôn bật đóng góp cho mọi token. Hãy nghĩ về nó như một "sàn dense" đảm bảo mọi token đều nhận được thứ gì đó đáng tin cậy.
- `moe_intermediate_size=2048`: kích thước ẩn MLP của mỗi chuyên gia. Nhỏ hơn MLP dense vì có 256 chuyên gia như vậy.

### Tính toán tham số

Toàn bộ phép tính nằm trong `code/main.py`. Điểm chính:

- Embedding: `vocab * hidden = 129280 * 7168 = ~0.93B`.
- 3 khối dense đầu: attention với MLA (~84M mỗi khối theo cách tính đơn giản hóa của bộ tính) + MLP SwiGLU dense (`3 * 7168 * 18432 = ~396M` mỗi khối) + các norm. Tổng khoảng 1,4B.
- 58 khối MoE: attention với MLA (~84M) + 256 chuyên gia được định tuyến (`3 * 7168 * 2048 = ~44M` mỗi cái) + 1 chuyên gia dùng chung (~44M) + bộ định tuyến + các norm. Khoảng 11,4B mỗi khối, bao gồm mọi chuyên gia. Khoảng 661B cho 58 khối MoE.
- Mô-đun MTP: mô-đun được công bố là 14B. Bộ tính dùng một mô hình thay thế dense khoảng 0,8B.

Tổng cộng: bộ tính ra khoảng 664B so với 671B được công bố cho mô hình chính. Checkpoint trên Hugging Face là 685B vì nó thêm mô-đun MTP 14B lên trên 671B. Khoảng cách ~1% còn lại đến từ các phép đơn giản hóa: bộ tính bỏ qua các chiều RoPE tách rời trong MLA, head đầu ra không gắn trọng số, và vài tensor nhỏ.

Số tham số hoạt động mỗi lượt forward:

- Attention: 84M mỗi lớp * 61 = ~5,1B (mọi lớp đều hoạt động).
- MLP hoạt động: 3 lớp đầu dense (`3 * 396M = ~1,2B`), 58 lớp MoE mỗi lớp hoạt động với 8 chuyên gia được định tuyến + 1 chuyên gia dùng chung (`9 * 44M = ~396M` mỗi lớp, tổng ~23B). Khoảng 24B tất cả.
- Embedding + các norm: ~0,9B.
- Tổng hoạt động: ~30B từ bộ tính so với 37B được công bố. Phần lớn khoảng cách là attention: MLA đầy đủ, với các chiều RoPE và các head truy vấn và khóa rộng hơn, lớn hơn cách tính đơn giản hóa. Mô-đun MTP không tính vào 37B.

### Tỉ lệ 671B / 37B

Tỉ lệ thưa thớt 18 lần (tham số hoạt động chiếm 5,5% tổng số). DeepSeek-V3 là mô hình MoE tiên tiến thưa nhất đã phát hành trọng số mở. Mixtral 8x7B ở tỉ lệ 13/47 (28%) dày hơn nhiều. Llama 4 Maverick ở tỉ lệ 17B/400B (4,25%) tương đương. Đánh cược của DeepSeek: ở quy mô tiên tiến, nhiều chuyên gia hơn với tỉ lệ kích hoạt thấp hơn tạo ra chất lượng tốt hơn trên mỗi active-FLOP.

### DeepSeek-V3 đứng ở đâu

| Mô hình | Tổng | Hoạt động | Tỉ lệ | Attention | Ý tưởng mới |
|-------|------|-------|-------|-----------|-------------|
| Llama 3 70B | 70B | 70B | 100% | GQA 64/8 | — |
| Llama 4 Maverick | 400B | 17B | 4,25% | GQA | — |
| Mixtral 8x22B | 141B | 39B | 27% | GQA | — |
| DeepSeek V3 | 671B | 37B | 5,5% | MLA 512 | MLA + MTP + aux-free + DualPipe |
| Qwen 2.5 72B | 72B | 72B | 100% | GQA 64/8 | YaRN extension |

### Phần tiếp nối: R1, V4

DeepSeek-R1 (2025) là một lượt huấn luyện suy luận trên xương sống V3. R1 dùng cùng kiến trúc. Thứ đã thay đổi là công thức hậu huấn luyện (RL quy mô lớn trên các nhiệm vụ kiểm chứng được), không phải kiến trúc tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)*.

DeepSeek-V4 (nếu được phát hành) dự kiến giữ MLA + MoE + MTP và thêm DSA (DeepSeek Sparse Attention), kế nhiệm của NSA từ Phase 10 · 17. Dòng phát triển ổn định: các đổi mới cấp kiến trúc tích lũy; mỗi phiên bản xoay thêm các nút.

![Sơ đồ minh họa](assets/moe-routing.png)

## Sử dụng nó

`code/main.py` là bộ tính tham số chuyên cho hình dạng DeepSeek-V3. Chạy nó, so sánh đầu ra với các con số trong bài báo, và dùng nó trên các biến thể giả định (256 chuyên gia so với 512, top-8 so với top-16, hạng MLA 512 so với 1024).

Những gì cần để ý:

- Tổng số tham số so với 671B được công bố.
- Số tham số hoạt động so với 37B được công bố.
- KV cache ở ngữ cảnh 128k — so sánh MLA với GQA.
- Phân tích theo từng lớp để xem ngân sách tham số thực sự đi đâu.

## Đóng gói

Bài học này tạo ra `outputs/skill-deepseek-v3-reader.md`. Cho một mô hình họ DeepSeek (V3, R1, hoặc bất kỳ biến thể tương lai nào), nó tạo ra một bài đọc kiến trúc theo từng thành phần gọi tên mỗi trường của cấu hình, suy ra số tham số theo thành phần, và xác định mô hình dùng những đổi mới riêng nào trong bốn đổi mới của DeepSeek.

## Bài tập

1. Chạy `code/main.py`. So sánh ước lượng tổng tham số của bộ tính với 671B được công bố và xác định chênh lệch đến từ đâu. Mục 2 của bài báo có bảng liệt kê đầy đủ.

2. Sửa cấu hình để dùng hạng MLA 256 thay cho 512. Tính kích thước KV cache thu được ở ngữ cảnh 128k. Nó tiết kiệm bao nhiêu phần trăm, và phải trả giá gì cho khả năng biểu diễn theo từng head?

3. So sánh định tuyến (256 chuyên gia, top-8) của DeepSeek-V3 với một biến thể giả định (512 chuyên gia, top-8). Tổng tham số tăng; tham số hoạt động giữ nguyên. Dung lượng chuyên gia thêm mua được gì về lý thuyết, và tốn gì khi suy luận?

4. Đọc Mục 2.1 của báo cáo kỹ thuật DeepSeek-V3 (arXiv:2412.19437) về MLA. Giải thích trong ba câu vì sao các ma trận giải nén K và V có thể được "hấp thụ" vào phép nhân ma trận kế tiếp để tăng hiệu quả khi suy luận.

5. DeepSeek-V3 dùng huấn luyện FP8 cho hầu hết phép tính. Tính phần bộ nhớ tiết kiệm được của FP8 so với BF16 khi lưu 671B trọng số. Điều này giao thoa thế nào với ngân sách huấn luyện 14,8 nghìn tỷ token?

## Thuật ngữ chính

| Thuật ngữ | Người ta thường nói | Ý nghĩa thực sự |
|------|----------------|------------------------|
| MLA | "Multi-Head Latent Attention" | Nén K và V vào một tiềm ẩn hạng thấp dùng chung (kv_lora_rank, thường là 512), giải nén theo từng head khi cần; KV cache chỉ lưu phần tiềm ẩn |
| kv_lora_rank | "Chiều nén MLA" | Kích thước của tiềm ẩn dùng chung cho K và V; DeepSeek-V3 dùng 512 |
| First k dense layers | "Các lớp đầu giữ dense" | Vài lớp đầu của mô hình MoE bỏ qua bộ định tuyến MoE và chạy MLP dense để ổn định |
| num_experts_per_tok | "Định tuyến top-k" | Bao nhiêu chuyên gia được định tuyến hoạt động mỗi token; DeepSeek-V3 dùng 8 |
| Shared experts | "Chuyên gia luôn bật" | Các chuyên gia xử lý mọi token bất kể định tuyến; DeepSeek-V3 dùng 1 |
| Auxiliary-loss-free routing | "Cân bằng tải bằng thiên lệch" | Các số hạng thiên lệch theo từng chuyên gia được điều chỉnh trong lúc huấn luyện để giữ tải chuyên gia cân bằng mà không thêm số hạng loss |
| Mô-đun MTP | "Head dự đoán thêm" | Khối Transformer dự đoán $t+2 $ từ $ h^{(1)}$ và $ E(t+1)$; huấn luyện dày hơn, bản nháp giải mã suy đoán miễn phí |
| DualPipe | "Pipeline hai chiều" | Lịch trình huấn luyện chồng lấp tính toán forward/backward với all-to-all liên node |
| Tỉ lệ tham số hoạt động | "Độ thưa thớt" | active_params / total_params; DeepSeek-V3 đạt 5,5% |
| Huấn luyện FP8 | "Huấn luyện 8-bit" | Lưu trữ và nhiều phép tính trong FP8; gần như giảm một nửa bộ nhớ so với BF16 với chi phí chất lượng nhỏ |

## Đọc thêm

- [DeepSeek-AI — Báo cáo kỹ thuật DeepSeek-V3 (arXiv:2412.19437)](https://arxiv.org/abs/2412.19437) — tài liệu đầy đủ về kiến trúc, huấn luyện và kết quả
- [Thẻ mô hình DeepSeek-V3 trên Hugging Face](https://huggingface.co/deepseek-ai/DeepSeek-V3) — các tệp cấu hình và ghi chú triển khai
- [Bài báo DeepSeek-V2 (arXiv:2405.04434)](https://arxiv.org/abs/2405.04434) — tiền thân giới thiệu MLA
- [Bài báo DeepSeek-R1 (arXiv:2501.12948)](https://arxiv.org/abs/2501.12948) — kế nhiệm huấn luyện suy luận trên kiến trúc V3
- [Native Sparse Attention (arXiv:2502.11089)](https://arxiv.org/abs/2502.11089) — hướng đi tương lai cho attention của họ DeepSeek
- [Kho DualPipe](https://github.com/deepseek-ai/DualPipe) — tham chiếu lịch trình huấn luyện

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/dualpipe-parallelism) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/jamba-hybrid-ssm-transformer)
