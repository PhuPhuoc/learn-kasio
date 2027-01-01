---
schema: 1
id: jamba-hybrid-ssm-transformer
legacyId: phase-10-llms-from-scratch/21-jamba-hybrid-ssm-transformer
title: Jamba — Mô hình hybrid SSM-Transformer
order: 21
numLabel: "21"
durationMin: 60
type: Học
language: Python (thư viện chuẩn, máy tính tỷ lệ trộn lớp)
prereq: Phase 10 · 14 (kiến trúc mô hình mở), Phase 10 · 17 (cơ chế chú ý thưa gốc)
summary: "Mô hình không gian trạng thái (state space model, SSM) và transformer
  muốn những thứ khác nhau. Transformer mua chất lượng bằng cơ chế chú ý
  (attention) với chi phí bậc hai. SSM mua suy luận thời gian tuyến tính và bộ
  nhớ hằng số nhờ tái quy (recurrence) nhưng kém hơn về chất lượng. Jamba của
  AI21 (tháng 3/2024) và Jamba 1.5 (tháng 8/2024) đặt chúng vào cùng một mô
  hình: 1 lớp Transformer cho mỗi 7 lớp Mamba, MoE ở mỗi khối xen kẽ, và cửa sổ
  ngữ cảnh 256k vừa trong một GPU 80GB. Mamba-3 (ICLR 2026) siết chặt phía SSM
  hơn với không gian trạng thái mang giá trị phức và các chiếu MIMO. Bài này đọc
  cả hai kiến trúc từ đầu đến cuối và giải thích vì sao công thức hybrid đã trụ
  được ba năm mở rộng quy mô trong khi các nỗ lực ngữ cảnh dài thuần SSM và
  thuần Transformer thì không."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/21-jamba-hybrid-ssm-transformer/docs/en.md
---

## Mục tiêu học tập

- Giải thích ba nguyên thủy trong một khối Jamba — lớp Transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)*, lớp Mamba, MoE — và công thức xen kẽ 1:7:chẵn.
- Trình bày ở mức khái quát tái quy của một SSM trông như thế nào và vì sao nó cho phép suy luận với bộ nhớ hằng số.
- Tính dấu chân KV cache của một mô hình Jamba ở ngữ cảnh 256k và so sánh với những gì một mô hình thuần Transformer sẽ cần.
- Kể tên ba cải tiến của Mamba-3 (rời rạc hóa hình thang-mũ, cập nhật trạng thái mang giá trị phức, MIMO) và vấn đề mà mỗi cải tiến nhắm tới.

## Vấn đề

Cơ chế chú ý có chi phí bậc hai theo độ dài chuỗi. Mô hình không gian trạng thái thì tuyến tính. Sự khác biệt đó nhân lên gấp bội: ở 256k token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, bản đồ chú ý của một Transformer có 65 tỷ mục mỗi head; còn trạng thái tái quy của một SSM có kích thước cố định bất kể độ dài chuỗi.

Các mô hình thuần SSM (Mamba, Mamba-2) sánh ngang độ khó hiểu (perplexity) của Transformer ở quy mô nhỏ nhưng kém hơn ở các tác vụ theo dõi trạng thái và thất bại ở một số loại truy xuất trong ngữ cảnh. Trực giác: SSM nén lịch sử vào một trạng thái cố định, và khi lịch sử dài, thông tin bị rò rỉ. Cơ chế chú ý nhớ mọi thứ một cách chính xác nhưng phải trả chi phí bậc hai.

Cách sửa hiển nhiên: dùng cả hai. Đặt các lớp Transformer ở nơi việc nhớ lại chính xác quan trọng. Dùng lớp SSM ở những chỗ khác. Tinh chỉnh tỷ lệ. Jamba là mô hình cấp sản xuất đầu tiên vận hành công thức hybrid này ở quy mô lớn (tổng 52B, kích hoạt 12B, ngữ cảnh 256k, một GPU 80GB). Jamba 1.5 mở rộng họ này lên tổng 398B / kích hoạt 94B. Mamba-3 (ICLR 2026) là baseline thuần SSM tốt nhất hiện nay để xây dựng lại các mô hình hybrid xung quanh nó.

Bài này đọc cả ba bài báo và dựng nên mô hình tư duy cho việc "chọn tỷ lệ phù hợp."

## Khái niệm

### Một trang tóm tắt về SSM

Một mô hình không gian trạng thái xử lý chuỗi `x_1, ..., x_N` thông qua một trạng thái kích thước cố định `h`:

```math
\begin{aligned}
h_t &= A h_{t-1} + B x_t \\
y_t &= C h_t
\end{aligned}
```

Ở mỗi bước, trạng thái tiến hóa theo động lực tuyến tính `A`, nhận đầu vào `B x_t`, và phát ra đầu ra `C h_t`. `A, B, C` có thể học được. Chú ý tính chất quan trọng: tính `y_t` chỉ cần `h_{t-1}` và `x_t`, không cần bất kỳ `x` nào trước đó. Bộ nhớ là hằng số. Suy luận là $O(1)$ mỗi token.

Mẹo để có chất lượng mô hình hóa tốt là cấu trúc của `A`. S4 (Gu 2021) dùng một ma trận *(chú thích: bảng số xếp theo hàng và cột)* có cấu trúc rất cao, có thể tính hiệu quả như một phép tích chập dài trong lúc huấn luyện. Mamba (Gu, Dao 2023) thay `A, B, C` cố định bằng các ma trận phụ thuộc dữ liệu (phần "chọn lọc"). Mamba-2 (2024) đơn giản hóa cấu trúc hơn nữa. Mamba-3 (2026) thêm lại độ phức tạp ở những chỗ cụ thể.

Tính chất then chốt: đối với một LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* giải mã (decoder), một lớp SSM có thể thay thế trực tiếp cho một lớp attention, với trạng thái mỗi lớp kích thước cố định thay cho KV cache ngày càng lớn.

### Khối Jamba

Một khối Jamba xen kẽ các lớp theo hai con số:

- `l`: tỷ lệ attention trên Mamba. Jamba dùng `l = 8`, nghĩa là 1 lớp Transformer cho mỗi 7 lớp Mamba (7 Mamba + 1 Attention = 8 lớp mỗi nhóm).
- `e`: tần suất MoE. Jamba dùng `e = 2`, nghĩa là mỗi lớp xen kẽ thì áp dụng MoE.

Trình tự lớp trong một khối:

```
M  M  M  M  M  M  M  A    (7 Mamba + 1 Attention)
|  M  |  M  |  M  |  M    (where | marks MoE applied)
```

Mỗi khối Jamba có 8 lớp. Với 4 khối xếp chồng (tổng 32 lớp), bạn có 28 lớp Mamba và 4 lớp Attention. 16 trong số đó dùng MoE.

### Vì sao tỷ lệ 1:7

AI21 đã chạy các thí nghiệm cắt bỏ (ablation): tỷ lệ attention-trên-Mamba nào cho perplexity-trên-tham số tốt nhất VÀ khả năng nhớ lại trong ngữ cảnh trên các bộ đánh giá ngữ cảnh dài của họ?

- Quá nhiều attention (1:1): chất lượng tăng nhưng bộ nhớ và tốc độ giảm.
- Quá ít attention (1:15): bộ nhớ tuyệt vời nhưng truy xuất trong ngữ cảnh thất bại.
- Điểm ngọt: 1:7 hoặc 1:8.

Trực giác: các lớp Transformer đảm nhiệm việc nhớ lại chính xác và theo dõi trạng thái. Các lớp Mamba đảm nhiệm phần xử lý số lượng lớn rẻ tiền.

### Mã hóa vị trí

Các lớp Mamba tự chúng nhận biết vị trí (nhờ tái quy). Các lớp attention trong những mô hình hybrid gốc dựa trên Mamba không dùng RoPE — các lớp SSM đã cung cấp thông tin vị trí. Jamba 1.5 thêm RoPE vào các lớp attention để tổng quát hóa ngữ cảnh dài hơn, một sự tinh chỉnh hậu kỳ dựa trên đánh giá ngữ cảnh dài theo thực nghiệm.

### Ngân sách bộ nhớ

Với hình dạng Jamba-1 (32 lớp: 28 Mamba + 4 Attention, hidden 4096, 32 attention head):

- KV cache (chỉ các lớp attention): `2 * 4 * 32 * 128 * 256k * 2 = 16 GB` ở 256k BF16. Chỉ 4 lớp attention đóng góp. Jamba bản phát hành dùng GQA với 8 KV head trong các lớp đó, đưa con số này xuống 4 GB, đúng con số trong bài báo Jamba.
- Trạng thái SSM: `28 * hidden * state_size` mỗi tiền tố token, nhưng đây là kích thước cố định mỗi lớp, không tăng theo độ dài chuỗi. Trạng thái Mamba điển hình là 16 mỗi đặc trưng, hidden 4096: `28 * 4096 * 16 * 2 = 3.7 MB` tổng cộng.

So với một Transformer thuần 32 lớp, cùng hidden, MHA đầy đủ 32 head: `2 * 32 * 32 * 128 * 256k * 2 = 128 GB` ở 256k BF16. Giảm 8 lần KV cache. Ngay cả so với baseline GQA(8) mà hầu hết mô hình năm 2024 dùng (`2 * 32 * 8 * 128 * 256k * 2 = 32 GB`), một hybrid 1:7 với 32 KV head ở 16 GB vẫn nhỏ hơn 2 lần. Jamba bản phát hành, ở 4 GB, nhỏ hơn 8 lần.

Đó là ý mà AI21 nói bằng câu "ngữ cảnh 256k trên một GPU 80GB duy nhất." KV cache của một Transformer thuần MHA đầy đủ sẽ không vừa; ngay cả baseline GQA cũng không còn chỗ cho trọng số và activation; còn Jamba thì vừa.

### Mamba-3: baseline thuần SSM năm 2026

Mamba-3 (ICLR 2026, arXiv:2603.15569) giới thiệu ba cải tiến ở phía thuần SSM:

1. **Rời rạc hóa hình thang-mũ.** Thay thế rời rạc hóa phương pháp Euler trong Mamba-2 bằng một tái quy diễn đạt tốt hơn. Phép toán giống tích chập được áp dụng lên đầu vào-trạng thái bên trong phần tái quy lõi, thay vì như một tích chập bên ngoài trên `x_t`.

2. **Cập nhật trạng thái mang giá trị phức.** Các Mamba trước đây đã rút ma trận trạng thái từ phức (S4) xuống đường chéo thực (Mamba) rồi xuống đơn vị có tỷ lệ (Mamba-2). Mamba-3 thêm lại giá trị phức — tương đương với một embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* quay phụ thuộc dữ liệu trên trạng thái. Điều này khôi phục năng lực theo dõi trạng thái mà các đơn giản hóa giá trị thực trước đó đã mất.

3. **Các chiếu đa đầu vào đa đầu ra (MIMO).** Thay vì các chiếu vô hướng theo từng đặc trưng, dùng các chiếu mang giá trị ma trận. Cải thiện năng lực mô hình hóa và mức sử dụng phần cứng khi suy luận mà không tăng độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* giải mã.

Ở 1.5B tham số, Mamba-3 cải thiện độ chính xác hạ nguồn trung bình 0.6 điểm so với Gated DeltaNet; biến thể MIMO thêm 1.2 điểm nữa, tổng cộng khuynh hướng tăng 1.8 điểm. Ở cùng kích thước trạng thái, Mamba-3 sánh ngang Mamba-2 với một nửa trạng thái.

Mamba-3 chưa được vận hành trong một mô hình hybrid cấp sản xuất ở quy mô lớn — nhưng nó là ứng viên hiển nhiên cho phía SSM của mô hình hạng Jamba tiếp theo.

### Khi nào nên chọn hybrid

Hybrid thắng khi:

- Ngữ cảnh đủ dài để KV cache thuần Transformer trở nên đau đớn (64k+).
- Tác vụ trộn cấu trúc tầm ngắn (tốt cho SSM) với nhớ lại tầm xa (cần Transformer).
- Bạn muốn triển khai trên ngân sách bộ nhớ một GPU nơi riêng KV cache của Transformer đã không vừa.

Hybrid thua khi:

- Ngữ cảnh ngắn (dưới 16k). Chi phí phụ của SSM bị lãng phí; Transformer thuần là ổn.
- Tác vụ cần attention từ mọi nơi tới mọi nơi (suy luận sâu, đối chiếu đa tài liệu). Độ thưa của các lớp attention trong hybrid gây bất lợi.
- Bạn đang mở rộng tới các mô hình biên hàng nghìn tỷ tham số. Transformer thuần + MLA + MoE (kiểu DeepSeek-V3) hiện đang thắng trong cuộc đua năng lực.

### Bối cảnh cạnh tranh

| Mô hình | Họ | Quy mô | Điểm độc đáo |
|-------|--------|------|-------------|
| Mamba-2 | thuần SSM | 3B | thời gian tuyến tính, bộ nhớ hằng số |
| Jamba | hybrid | 52B/12B | 256k trên 80GB |
| Jamba 1.5 Large | hybrid | 398B/94B | ngữ cảnh dài cấp doanh nghiệp |
| Mamba-3 | thuần SSM | 1.5B (bài báo) | khôi phục theo dõi trạng thái |
| DeepSeek-V3 | Transformer thuần + MoE | 671B/37B | năng lực biên |

Bối cảnh năm 2026: MoE thuần Transformer thống trị ở tuyến biên, nhưng hybrid sở hữu thị trường ngách ngữ cảnh 256k trở lên. Những thắng lợi về theo dõi trạng thái của Mamba-3 có thể đẩy tỷ lệ hybrid thấp hơn (nhiều SSM hơn, ít attention hơn) trong thế hệ tiếp theo.

![Sơ đồ minh họa](assets/swiglu-ffn.png)

## Sử dụng

`code/main.py` là một máy tính bộ nhớ cho kiến trúc hybrid. Cho một tỷ lệ SSM-Transformer và một cấu hình kích thước hidden / số lớp, nó tính:

- KV cache tại ngữ cảnh đích.
- Bộ nhớ trạng thái SSM.
- Tổng bộ nhớ tại ngữ cảnh N cho một dải hình dạng mô hình.

Máy tính hỗ trợ:

- Baseline thuần Transformer (KV cache tăng theo N).
- Hybrid kiểu Jamba 1:7.
- Thuần SSM (không có KV cache chút nào).

Các con số lấy trực tiếp từ bài báo Jamba-1 và Jamba-1.5 cho các hình dạng đã công bố và được ngoại suy cho các biến thể giả định.

Các lưu ý tích hợp cho một triển khai thật:

- Hầu hết máy chủ suy luận cấp sản xuất (vLLM, SGLang) hỗ trợ Jamba và Mamba. Hãy kiểm tra phiên bản cụ thể.
- Ở ngữ cảnh 256k, lợi thế bộ nhớ của Jamba thể hiện ở thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* yêu cầu đồng thời. Trên cùng một VRAM, bạn xếp được nhiều chuỗi Jamba hơn chuỗi Transformer.
- Mamba-3 như một mô hình độc lập chưa được vận hành trong sản xuất — bản xem trước nghiên cứu ở 1.5B.

## Đóng gói

Bài này tạo ra `outputs/skill-hybrid-picker.md`. Cho một đặc tả khối lượng công việc (hồ sơ độ dài ngữ cảnh, thành phần tác vụ, ngân sách bộ nhớ), nó đề xuất giữa một Transformer thuần, một hybrid kiểu Jamba, và một SSM thuần, kèm lập luận rõ ràng về sự đánh đổi bộ nhớ và chất lượng.

## Bài tập

1. Chạy `code/main.py` để tính KV cache ở ngữ cảnh 256k cho một Transformer thuần 32 lớp (hidden 4096, 32 head) và cho một hybrid Jamba-1 cùng hình dạng. Kiểm chứng mức giảm bộ nhớ ~8 lần mà bài báo AI21 tuyên bố.

2. Sửa máy tính để mô hình hóa một hybrid 1:3 (4 Mamba : 1 Attention) và một hybrid 1:15 (14 Mamba : 1 Attention). Vẽ đồ thị KV cache theo tỷ lệ. Ở tỷ lệ nào thì KV cache bằng bộ nhớ trạng thái SSM?

3. Đọc Mục 3 của bài báo Jamba (arXiv:2403.19887). Giải thích vì sao AI21 dùng Mamba-1 thay vì Mamba-2 dù Mamba-2 nhanh hơn. Gợi ý: mục thí nghiệm cắt bỏ hybrid có ghi điều này.

4. Tính chi phí phụ tham số của MoE-xen-kẽ-mỗi-lớp trong Jamba 1.5 Large (tổng 398B, kích hoạt 94B). So sánh tỷ lệ kích hoạt với DeepSeek-V3 (37B/671B) và giải thích vì sao kiến trúc Jamba đẩy tỷ lệ kích hoạt lên cao hơn.

5. Đọc Mục 3 của bài báo Mamba-3 (arXiv:2603.15569). Giải thích trong ba câu vì sao cập nhật trạng thái mang giá trị phức tương đương với một embedding quay phụ thuộc dữ liệu. Gắn câu trả lời với phần dẫn xuất RoPE của Phase 7 · Bài 04.

## Thuật ngữ chính

| Thuật ngữ | Người ta nói | Thực chất nghĩa là gì |
|------|----------------|------------------------|
| Mô hình không gian trạng thái (SSM) | "Tái quy với trạng thái cố định" | Một lớp với tái quy đã học `h_t = A h_{t-1} + B x_t`; bộ nhớ hằng số mỗi token |
| SSM chọn lọc | "Mẹo của Mamba" | Tham số A, B, C phụ thuộc dữ liệu, cho mô hình khả năng chọn lọc kiểu cổng ở thời gian tuyến tính |
| Tỷ lệ attention-trên-Mamba | "Bao nhiêu lớp attention" | Trong Jamba, `l = 8` nghĩa là 1 lớp attention mỗi 7 lớp Mamba |
| Khối Jamba | "Nhóm 8 lớp" | Một attention + bảy Mamba + MoE ở các vị trí xen kẽ |
| Trạng thái SSM | "Bộ đệm ẩn" | Trạng thái cố định mỗi lớp thay thế KV cache cho các lớp Mamba |
| Ngữ cảnh 256k | "Con số hàng đầu của Jamba" | Độ dài chuỗi Jamba-1 vừa trong một GPU 80GB; Transformer thuần không thể ở kích thước đó |
| Mamba-3 | "SSM thuần năm 2026" | Kiến trúc thuần SSM tốt nhất hiện nay với trạng thái phức + MIMO; baseline mà các hybrid xây dựng lại quanh nó |
| MIMO | "Đa đầu vào đa đầu ra" | Cải tiến của Mamba-3 dùng các chiếu mang giá trị ma trận thay vì vô hướng từng đặc trưng |
| Rời rạc hóa hình thang-mũ | "Tái quy của Mamba-3" | Tái quy diễn đạt tốt hơn bao trùm rời rạc hóa phương pháp Euler của Mamba-2 |
| Kiến trúc hybrid | "Trộn attention và SSM" | Bất kỳ mô hình nào xen kẽ các lớp Transformer và SSM; Jamba là nguyên mẫu cấp sản xuất |

## Đọc thêm

- [Lieber và cộng sự — Jamba: A Hybrid Transformer-Mamba Language Model (arXiv:2403.19887)](https://arxiv.org/abs/2403.19887) — bài báo Jamba gốc, các thí nghiệm cắt bỏ tỷ lệ, tuyên bố ngữ cảnh 256k
- [AI21 — Jamba 1.5: Hybrid Transformer-Mamba at Scale (arXiv:2408.12570)](https://arxiv.org/abs/2408.12570) — họ mô hình mở rộng quy mô, các bản phát hành công khai 398B/94B và 12B/52B
- [Gu, Dao — Mamba: Linear-Time Sequence Modeling with Selective State Spaces (arXiv:2312.00752)](https://arxiv.org/abs/2312.00752) — bài báo SSM chọn lọc mà Jamba xây dựng trên đó
- [Dao, Gu — Mamba-2 (arXiv:2405.21060)](https://arxiv.org/abs/2405.21060) — kế nhiệm không gian trạng thái có cấu trúc được đơn giản hóa
- [Lahoti và cộng sự — Mamba-3 (arXiv:2603.15569, ICLR 2026)](https://arxiv.org/abs/2603.15569) — trạng thái mang giá trị phức, MIMO, tuyến biên thuần SSM năm 2026
- [Gu và cộng sự — Efficiently Modeling Long Sequences with Structured State Spaces (arXiv:2111.00396)](https://arxiv.org/abs/2111.00396) — bài báo S4, điểm khởi đầu của phả hệ SSM cho LLM

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/deepseek-v3-walkthrough) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/async-hogwild-inference)
