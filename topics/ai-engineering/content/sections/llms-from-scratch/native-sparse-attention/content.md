---
schema: 1
id: native-sparse-attention
legacyId: phase-10-llms-from-scratch/17-native-sparse-attention
title: Native Sparse Attention (DeepSeek NSA)
order: 17
numLabel: "17"
durationMin: 60
type: Xây dựng
language: Python (stdlib)
prereq: Phase 7 · 12 (KV cache, flash-attention), Phase 7 · 15 (các biến thể chú
  ý), Phase 10 · 16 (differential attention)
summary: "Ở 64k token, cơ chế chú ý chiếm 70-80% độ trễ giải mã (decode
  latency). Mọi phòng thí nghiệm mô hình mở đều có kế hoạch khắc phục điều này.
  NSA của DeepSeek (bài báo xuất sắc nhất ACL 2025) là phương án trụ lại: ba
  nhánh chú ý song song — token thô (thô theo khối) được nén, token chi tiết
  được chọn lọc và giữ lại, và cửa sổ trượt cho ngữ cảnh cục bộ — kết hợp qua
  một cổng học được. Nó phù hợp phần cứng (thân thiện với kernel), có thể huấn
  luyện gốc (hoạt động trong tiền huấn luyện, không phải gắn thêm lúc suy luận),
  và trên các lượt giải mã 64k nó chạy nhanh hơn FlashAttention trong khi ngang
  bằng hoặc vượt chất lượng của cơ chế chú ý đầy đủ. Bài học này xây dựng ba
  nhánh từ đầu đến cuối và chỉ ra vì sao độ thưa có thể vi phân được từ đầu đến
  cuối."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/17-native-sparse-attention/docs/en.md
---

## Mục tiêu học tập

- Nêu ba nhánh chú ý của NSA và mỗi nhánh nắm bắt điều gì.
- Giải thích vì sao NSA "có thể huấn luyện gốc" trong khi các phương pháp chú ý thưa trước đó chỉ dùng được lúc suy luận.
- Tính lượng tiết kiệm chi phí tính toán của cơ chế chú ý *(chú thích: cách mô hình cân nhắc phần đầu vào liên quan (attention))* của NSA so với chú ý đầy đủ ở ngữ cảnh 64k như một hàm của kích thước khối nén và top-k lựa chọn.
- Triển khai tổ hợp ba nhánh trong Python thuần (stdlib) trên một chuỗi tổng hợp ngắn và kiểm chứng rằng trọng số cổng hoạt động hợp lý.

## Vấn đề

Chú ý đầy đủ ở độ dài chuỗi N tốn `O(N^2)` thời gian và `O(N)` KV cache cho mỗi lớp. Ở 64k token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, con số về tính toán và băng thông bộ nhớ là thảm khốc. Ước tính lý thuyết được đo từ bài báo NSA: cơ chế chú ý chiếm 70-80% tổng độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* giải mã ở 64k. Mọi thứ phía sau — TTFT, token/giây, chi phí trên một triệu token — đều bị chi phối bởi chi phí chú ý.

Chú ý thưa là câu trả lời hiển nhiên. Các nỗ lực trước đây rơi vào hai nhóm. Độ thưa theo mẫu cố định (cửa sổ trượt, bước nhảy, cục bộ theo khối) vứt bỏ thông tin và thất bại trên các tác vụ nhớ xa. Độ thưa lúc suy luận (cắt tỉa KV cache, H2O, StreamingLLM) được áp lên mô hình đã tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)* với chú ý đầy đủ và chỉ thu hồi được một phần tiềm năng tăng tốc vì mô hình chưa bao giờ được yêu cầu định tuyến thông tin qua mẫu thưa.

Native Sparse Attention (Yuan et al., DeepSeek + PKU + UW, bài báo xuất sắc nhất ACL 2025, arXiv:2502.11089) làm được cả hai: một mẫu thưa mà mô hình học trong lúc tiền huấn luyện, được triển khai thành thuật toán căn chỉnh theo kernel thực sự mang lại phần tiết kiệm tính toán lúc suy luận. Hai năm nữa, NSA hoặc hậu duệ trực tiếp của nó sẽ là cơ chế chú ý mặc định trên mọi mô hình ngữ cảnh dài hàng đầu.

## Khái niệm

### Ba nhánh song song

Với mỗi truy vấn, NSA chạy chú ý ba lần, đối đầu với ba góc nhìn khác nhau của KV cache:

1. **Nhánh nén.** Token được nhóm thành các khối kích thước `l` (thường là 32 hoặc 64). Mỗi khối được nén thành một token tóm tắt duy nhất bằng một MLP nhỏ học được. Truy vấn chú ý trên các token nén này, thu được góc nhìn thô trên toàn bộ chuỗi.

2. **Nhánh chọn.** Dùng điểm chú ý từ nhánh nén, người ta xác định top-k khối liên quan nhất với truy vấn hiện tại. Các token chi tiết (chưa nén) từ những khối đó được đọc và truy vấn chú ý trên tất cả chúng. Hãy nghĩ về chú ý ở nhánh nén như tín hiệu định tuyến cho việc lựa chọn.

3. **Nhánh cửa sổ trượt.** Truy vấn chú ý tới `W` token gần nhất (thường là 512) cho ngữ cảnh cục bộ. Nhánh này nắm bắt các mẫu tầm ngắn đậm cấu trúc (cú pháp, đồng tham chiếu cục bộ) mà hai nhánh kia có thể bỏ lỡ.

Đầu ra ba nhánh được kết hợp qua một cổng theo từng vị trí học được:

```math
\text{out} = g_{\text{cmp}} \cdot \text{out}_{\text{cmp}} + g_{\text{sel}} \cdot \text{out}_{\text{sel}} + g_{\text{win}} \cdot \text{out}_{\text{win}}
```

`g_cmp, g_sel, g_win` là trọng số cổng từ một MLP nhỏ trên truy vấn. Chúng không nhất thiết phải cộng lại bằng 1 — chúng có thể gán trọng số cho các nhánh một cách độc lập.

### Vì sao đây là "có thể huấn luyện gốc"

Bước chọn lọc (top-k khối) là rời rạc. Các phép toán rời rạc làm đứt luồng gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*. Các nghiên cứu chú ý thưa trước đây hoặc bỏ qua lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))* qua bước chọn lọc (hạn chế việc huấn luyện) hoặc dùng nới lỏng liên tục mà không cho độ thưa thực sự lúc suy luận.

NSA lách qua điều này: chú ý nhánh nén CHÍNH LÀ một chú ý thô có thể vi phân trên toàn bộ chuỗi. Phép top-k chỉ tái sử dụng các điểm chú ý cao nhất từ nhánh nén để chọn những khối chi tiết nào cần nạp. Gradient chạm tới điểm của nhánh nén thông qua chính đầu ra của nhánh nén, chứ không thông qua việc chọn khối. Bên trong các khối được chọn, chú ý trên các key và value được chọn là chú ý thông thường, nên đóng góp của chúng vào đầu ra cuối cùng cũng có thể vi phân. Bản thân việc chọn chỉ số `top_k` không nhận gradient: nó chỉ điều khiển khối nào được nạp từ bộ nhớ.

Đó là lý do NSA có thể dùng trong tiền huấn luyện từ đầu đến cuối. Mô hình học định tuyến thông tin qua ba nhánh một cách đồng thời, tạo ra một mẫu thưa lúc suy luận thực sự mang lại tốc độ tăng như đã hứa.

### Kernel căn chỉnh theo phần cứng

Kernel của NSA được thiết kế cho các phân cấp bộ nhớ GPU hiện đại. Kernel nạp truy vấn theo nhóm GQA (vòng lặp ngoài), lấy các khối KV thưa tương ứng cho mỗi nhóm (vòng lặp trong), và chạy chú ý trên SRAM. Bởi vì mỗi nhóm truy vấn thấy cùng các khối được chọn (việc chọn theo nhóm truy vấn, không theo từng đầu truy vấn), việc nạp KV được phân bổ đều trên nhóm. Cường độ số học vẫn cao.

Bài báo báo cáo các kernel Triton chạy nhanh hơn FlashAttention 9 lần trên các lượt giải mã 64k, với tỉ lệ tăng tốc tăng theo độ dài chuỗi. Cả kernel xuôi và kernel ngược đều được cung cấp.

### Ngân sách tính toán

Gọi `N` là độ dài chuỗi, `l` là kích thước khối nén, `k` là số lượng chọn top-k, `w` là cửa sổ trượt, `b` là kích thước khối được chọn (thường bằng `l`).

- Nhánh nén: `O(N/l)` key mỗi truy vấn, nên tổng là `O(N * N / l)`.
- Nhánh chọn: `O(k * b)` key mỗi truy vấn, nên là `O(N * k * b)`.
- Nhánh trượt: `O(w)` key mỗi truy vấn, nên là `O(N * w)`.

Tổng: `O(N * (N/l + k*b + w))`.

Với `N = 64k, l = 64, k = 16, b = 64, w = 512`: chi phí mỗi truy vấn là `1000 + 1024 + 512 = 2536 key`. Chú ý đầy đủ là `64000 key`. Giảm 25 lần tính toán.

Với `N = 128k, l = 64, k = 16, b = 64, w = 512`: chi phí mỗi truy vấn là `2000 + 1024 + 512 = 3536 key`. Chú ý đầy đủ là `128000 key`. Giảm 36 lần. Lợi ích tăng theo độ dài chuỗi, và đó chính là mục đích.

### So sánh thế nào

| Phương pháp | Có vi phân | Tăng tốc suy luận thật | Nhớ xa |
|--------|---------------|----------------------|-------------------|
| Chỉ cửa sổ trượt | có | có | thất bại |
| Bước nhảy / thưa theo khối | có | có | một phần |
| Cắt tỉa KV (H2O, StreamingLLM) | N/A (lúc suy luận) | có | một phần |
| MoBA (Moonshot) | một phần | có | tốt |
| NSA | có (gốc) | có (9 lần ở 64k) | ngang bằng chú ý đầy đủ |

MoBA (Moonshot, arXiv:2502.13189) được công bố cùng thời và theo cách tiếp cận "ba tốt hơn một" tương tự, áp dụng nguyên lý MoE cho các khối chú ý. NSA và MoBA là hai kiến trúc cần biết cho tiền huấn luyện ngữ cảnh dài năm 2026.

![Sơ đồ minh họa](assets/sliding-window-attention.png)

## Xây dựng nó

`code/main.py` triển khai ba nhánh trên một chuỗi tổng hợp ngắn và trình bày:

- MLP nén (một baseline mean-pool đơn giản được dùng để rõ ràng về mặt sư phạm; NSA thật dùng MLP học được).
- Việc chọn khối top-k dẫn dắt bởi điểm của nhánh nén.
- Chú ý cửa sổ trượt trên `w` token cuối.
- Tổ hợp có cổng.
- In đếm tính toán để so với chú ý đầy đủ.

### Bước 1: nén token thành khối

```python
def compress(K, l):
    n = len(K)
    n_blocks = (n + l - 1) // l
    out = []
    for b in range(n_blocks):
        start, end = b * l, min((b + 1) * l, n)
        block = K[start:end]
        summary = [sum(row[d] for row in block) / len(block) for d in range(len(K[0]))]
        out.append(summary)
    return out
```

### Bước 2: chú ý ở nhánh nén

Chạy chú ý softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)* của truy vấn trên các key đã nén. Điểm của nhánh nén cũng đóng vai trò tín hiệu cho việc chọn top-k.

### Bước 3: chọn khối top-k

Chọn chỉ số của `k` khối nén có điểm cao nhất. Nạp các token gốc chưa nén từ những khối đó và chạy chú ý trên chúng.

### Bước 4: chú ý cửa sổ trượt

Lấy `w` token cuối và chạy chú ý tiêu chuẩn trên chúng.

### Bước 5: cổng + kết hợp

Một MLP nhỏ trên truy vấn tạo ra ba trọng số cổng. Đầu ra cuối là tổng có trọng số của ba đầu ra nhánh.

### Bước 6: đếm tính toán

In số key mà mỗi truy vấn chú ý cho từng nhánh và tổng cộng. So với `N` (chú ý đầy đủ). Trên một chuỗi tổng hợp 1024 token với `l = 32, k = 4, w = 128`, NSA thấy `32 + 128 + 128 = 288` key mỗi truy vấn so với 1024 cho chú ý đầy đủ — ít hơn 3.5 lần.

## Dùng nó

NSA đang được đưa vào pipeline tiền huấn luyện ngữ cảnh dài của chính DeepSeek. Tình trạng tích hợp trong các stack suy luận công khai tính đến tháng 4 năm 2026:

- **Nội bộ DeepSeek**: gốc, các trọng số công bố dùng NSA hoặc hậu duệ của nó là DSA (Deepseek Sparse Attention).
- **vLLM**: hỗ trợ NSA thử nghiệm đang được phát triển cho các trọng số DeepSeek-V3.x.
- **SGLang**: các benchmark NSA đã công bố; lộ trình sản xuất đi theo vLLM.
- **llama.cpp / CPU**: không được hỗ trợ; chi phí phụ của việc phân rã kernel không đáng so với thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* CPU.

Khi nào nên dùng NSA:

- Một lần chạy tiền huấn luyện hoặc huấn luyện tiếp nhắm tới ngữ cảnh 64k trở lên với ngân sách tính toán nghiêm túc.
- Suy luận các checkpoint ngữ cảnh dài của chính DeepSeek. Các trọng số là NSA gốc.

Khi nào không nên:

- Phục vụ một mô hình đã tiền huấn luyện với chú ý đầy đủ hiện có. Bạn không thể gắn NSA vào sau mà không huấn luyện tiếp.
- Ngữ cảnh dưới 16k. Chi phí phụ của ba nhánh lấn át phần tiết kiệm.
- Chat tương tác batch-1. Giải mã nhạy cảm độ trễ có lợi, nhưng chỉ ở ngữ cảnh dài.

## Đưa lên production

Bài học này tạo ra `outputs/skill-nsa-integrator.md`. Cho một đặc tả lần chạy tiền huấn luyện ngữ cảnh dài, nó tạo ra một kế hoạch tích hợp NSA: kích thước khối nén, top-k, cửa sổ trượt, độ rộng MLP cổng, lựa chọn kernel, và các đánh giá ngữ cảnh dài cụ thể biện minh cho thay đổi kiến trúc.

## Bài tập

1. Chạy `code/main.py` trên chuỗi tổng hợp 1024 token. Quét `(l, k, w)` qua ba cấu hình và in số đếm tính toán. Xác định cấu hình đạt số key thấp nhất mỗi truy vấn trong khi vẫn giữ 95% khả năng nhớ so với chú ý đầy đủ trên một bài kiểm tra needle-in-haystack.

2. Thay bộ nén mean-pool bằng một MLP học được nhỏ (2 lớp, hidden 32). Huấn luyện nó trên một tác vụ tổng hợp nơi tín hiệu là trung bình của một khối. Đo khoảng cách perplexity so với baseline mean-pool trên dữ liệu giữ lại.

3. Triển khai MLP cổng. Nó lấy truy vấn làm đầu vào và xuất ba số vô hướng. Chứng tỏ cổng hoạt động hợp lý: trọng số gần đều trên các truy vấn ngẫu nhiên, trọng số lớn ở nhánh chọn khi truy vấn chạm một khối ở xa phía trước.

4. Tính ngân sách bộ nhớ KV cache cho một mô hình 70B bật NSA ở ngữ cảnh 128k. Số đầu KV là 8, head dim 128, BF16. So với chú ý đầy đủ và với MLA (Phase 10 · 14 đã trình bày các con số của MLA). Xác định độ dài chuỗi nơi KV cache của nhánh chi tiết của NSA bằng với chú ý đầy đủ.

5. Đọc Mục 4 của bài báo NSA (arXiv:2502.11089) và giải thích trong ba câu vì sao điểm chú ý của nhánh nén được tái sử dụng cho việc chọn top-k thay vì tính một điểm định tuyến riêng. Gắn câu trả lời với luồng gradient.

## Thuật ngữ chính

| Thuật ngữ | Người ta nói gì | Nó thực sự nghĩa là gì |
|------|----------------|------------------------|
| Nhánh nén | "Góc nhìn thô" | Chú ý trên các key đã lấy trung bình theo khối, cung cấp ngữ cảnh toàn cục với $O(N/l)$ key mỗi truy vấn |
| Nhánh chọn | "Khối top-k" | Chú ý chi tiết trên `k` khối có điểm cao nhất từ nhánh nén |
| Cửa sổ trượt | "Ngữ cảnh cục bộ" | Chú ý trên `W` token cuối cho các mẫu tầm ngắn |
| Khả năng huấn luyện gốc | "Tiền huấn luyện với độ thưa bật sẵn" | Mẫu thưa được học trong lúc tiền huấn luyện, không gắn thêm lúc suy luận |
| Kích thước khối nén l | "Nhóm cho góc nhìn thô" | Bao nhiêu token được gộp vào một tóm tắt; thường là 32-64 |
| Top-k | "Số khối giữ lại" | Số khối nén mà token chưa nén của chúng được đọc; thường là 16 |
| Cửa sổ trượt W | "Bán kính chú ý cục bộ" | Thường là 512; ngắn hơn làm hỏng mạch lạc cục bộ, dài hơn lãng phí tính toán |
| Cổng nhánh | "Cách trộn ba nhánh" | Đầu ra MLP theo từng vị trí, gán trọng số cho đóng góp của ba nhánh |
| Căn chỉnh phần cứng | "Độ thưa thân thiện với kernel" | Mẫu thưa được chọn sao cho kernel GPU thật đạt được tăng tốc lý thuyết |
| DSA | "Hậu duệ của NSA" | Deepseek Sparse Attention, kiến trúc nối tiếp NSA trong dòng dõi của DeepSeek |

## Đọc thêm

- [Yuan et al. — Native Sparse Attention: Hardware-Aligned and Natively Trainable Sparse Attention (arXiv:2502.11089, bài báo xuất sắc nhất ACL 2025)](https://arxiv.org/abs/2502.11089) — bài báo
- [DeepSeek-V3 Technical Report (arXiv:2412.19437)](https://arxiv.org/abs/2412.19437) — họ kiến trúc mà NSA nhắm tới
- [Moonshot AI — MoBA: Mixture of Block Attention for Long-Context LLMs (arXiv:2502.13189)](https://arxiv.org/abs/2502.13189) — công việc cùng thời, chú ý kiểu MoE trên các khối
- [Beltagy et al. — Longformer: The Long-Document Transformer (arXiv:2004.05150)](https://arxiv.org/abs/2004.05150) — nguồn gốc của cửa sổ trượt
- [Xiao et al. — StreamingLLM: Efficient Streaming Language Models with Attention Sinks (arXiv:2309.17453)](https://arxiv.org/abs/2309.17453) — baseline độ thưa lúc suy luận mà NSA cải tiến
- [Dao et al. — FlashAttention-2 (arXiv:2307.08691)](https://arxiv.org/abs/2307.08691) — baseline chú ý đầy đủ mà kernel NSA đánh bại ở 64k

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/differential-attention-v2) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/multi-token-prediction)
