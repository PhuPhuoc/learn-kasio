---
schema: 1
id: mixture-of-experts
legacyId: phase-07-transformers-deep-dive/11-mixture-of-experts
title: Mixture of Experts — Hỗn hợp chuyên gia
order: 11
numLabel: "11"
durationMin: 45
type: Thực hành
language: Python
prereq: Phase 07, bài 05 (Transformer đầy đủ) và bài 07 (GPT)
summary: Trong mô hình đặc, mỗi token dùng chung toàn bộ FFN. MoE định tuyến
  token tới một phần các chuyên gia, cho phép tổng tham số lớn hơn số tham số
  được kích hoạt trên mỗi token.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/11-mixture-of-experts/docs/en.md
---

## Vấn đề

Với phép chiếu tuyến tính đặc, mỗi trọng số được dùng trong một phép nhân–cộng trên mỗi token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, tức khoảng hai FLOP nếu đếm phép nhân và phép cộng riêng. Các thành phần như attention và chi phí hệ thống còn thêm công việc khác. Tăng cỡ mô hình đặc khiến mỗi token phải đi qua nhiều tham số hơn.

MoE thay FFN bằng $E $ FFN chuyên gia cùng một router chọn $ k $ chuyên gia cho từng token. Nhóm FFN lưu khoảng $ E\times $ cỡ một chuyên gia, nhưng mỗi token kích hoạt khoảng $ k\times $ cỡ một chuyên gia, chưa tính mạng dùng chung. Ví dụ $ E=256,k=8$. DeepSeek-V3 được bài nêu có 671 tỉ tổng và khoảng 37 tỉ hoạt động; các mô hình như Mixtral, Qwen-MoE, Llama 4, Kimi K2 và gpt-oss dùng nhiều biến thể định tuyến thưa.

## Khái niệm

```mermaid
flowchart TD
    T["Trạng thái từng token"] --> R["Router chấm điểm E chuyên gia"]
    R --> K["Chọn top-k"]
    K --> A["Chạy các FFN được chọn"]
    T --> S["FFN dùng chung nếu có"]
    A & S --> O["Gộp theo trọng số và cộng residual"]
```

### Thay FFN

Khối đặc:

```
h = x + attn(norm(x))
h = h + FFN(norm(h))
```

Khối MoE:

```
h = x + attn(norm(x))
scores = router(norm(h))              # (N_tokens, E)
top_k = argmax_k(scores)              # pick k of E per token
h = h + sum_{e in top_k}(
        gate(scores[e]) * Expert_e(norm(h))
    )
```

Mỗi expert là một FFN độc lập, thường dùng SwiGLU. Router có thể là lớp tuyến tính chấm $E$ điểm mỗi token. Các token chọn nhóm chuyên gia khác nhau, rồi gộp đầu ra theo trọng số định tuyến.

### Cân bằng tải

Nếu router gửi 90% token tới chuyên gia 3, các chuyên gia còn lại nhận ít dữ liệu và bộ xử lý của chuyên gia 3 trở thành nút thắt. Ba hướng trong bài:

1. **Loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* phụ cân tải.** Switch Transformer và Mixtral thêm hạng phạt phân bố sử dụng lệch. Cần chọn trọng số cho loss phụ và có thêm tín hiệu gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*.
2. **Giới hạn dung lượng mỗi expert.** Chuyên gia xử lý tối đa cỡ $C\cdot N/E$ token trong một batch *(chú thích: nhóm mẫu xử lý cùng lúc)* theo cách Router của bài minh họa. Token tràn có thể đi qua residual mà không dùng expert, gây đánh đổi chất lượng.
3. **Cân tải không loss phụ.** DeepSeek-V3 điều chỉnh bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)* của từng expert bên ngoài loss chính. Thêm bias vào điểm khi chọn top-k, rồi tính trọng số gộp bằng điểm gốc của các expert đã chọn.

Sau một bước học, kiểm mức sử dụng từng expert. Giảm bias $\gamma $ nếu bị dùng quá nhiều và tăng $\gamma$ nếu bị dùng quá ít. Nhờ đó quy tắc chọn và trọng số đóng góp tách nhau.

### Chuyên gia dùng chung

DeepSeek-V2/V3 tách expert dùng chung với expert định tuyến. Mỗi token qua phần dùng chung để học tín hiệu thường gặp và qua top-k expert được chọn cho chi tiết. V3 dùng một expert dùng chung và chọn tám trong 256 expert định tuyến.

### Chuyên gia hạt mịn

GShard và Switch có thể dùng expert rộng gần FFN đặc, $E $ cỡ 8–64 và $ k $ cỡ 1–2. MoE hạt mịn chia FFN thành expert hẹp hơn rồi chọn nhiều expert trên mỗi token. Với $ E=256,k=8 $ có $\binom{256}{8}\approx4{,}1\cdot10^{14}$ tổ hợp. Chất lượng và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* còn phụ thuộc mức cân tải, kernel và giao tiếp giữa thiết bị.

### Chi phí

| Cấu hình | Tham số hoạt động trên mỗi token | Tổng tham số |
| --- | ---: | ---: |
| Mixtral 8×22B | ~39B | 141B |
| Llama 3 70B đặc | 70B | 70B |
| DeepSeek-V3 | 37B | 671B |
| Kimi K2 | ~32B | 1T |

Các mốc theo báo cáo được trích trong bài. MoE tăng số trọng số có thể dùng qua toàn tập trong khi giới hạn số expert cho một token. Khi so chi phí, cần tính thêm attention, router, kernel và truyền dữ liệu, không chỉ đọc tổng tham số.

### Chi phí bộ nhớ

671 tỉ trọng số ở 2 byte mỗi tham số cần khoảng 1,34 TB nếu lưu fp16. Có thể lượng tử hóa *(chú thích: nén trọng số xuống ít bit hơn để nhẹ/nhanh)* hoặc chia expert qua nhiều GPU. Expert parallelism gửi token tới GPU giữ expert rồi gom kết quả; giao tiếp all-to-all có thể chi phối độ trễ nếu batch hoặc băng thông không phù hợp.

![Expert 1 và 4 có hai điểm lớn nhất. Softmax trên hai điểm được chọn cho trọng số xấp xỉ 0,33 và 0,67.](assets/expert-routing.png)

*Expert 1 và 4 có hai điểm lớn nhất. Softmax trên hai điểm được chọn cho trọng số xấp xỉ 0,33 và 0,67.*

## Thực hành

`code/main.py` có lớp minh họa dùng thư viện chuẩn: tám expert đơn giản, định tuyến top-2, trọng số gate chuẩn hóa bằng softmax và bias cân tải bên ngoài loss.

### Bước 1. Router

```python
def route(hidden, W_router, top_k, bias):
    scores = [sum(h * w for h, w in zip(hidden, W_router[e])) for e in range(len(W_router))]
    biased = [s + b for s, b in zip(scores, bias)]
    top_idx = sorted(range(len(biased)), key=lambda i: -biased[i])[:top_k]
    # softmax over ORIGINAL scores of the chosen experts
    chosen = [scores[i] for i in top_idx]
    m = max(chosen)
    exps = [math.exp(c - m) for c in chosen]
    s = sum(exps)
    gates = [e / s for e in exps]
    return top_idx, gates
```

Bias tham gia lựa chọn expert. Điểm gate của expert được chọn vẫn lấy từ điểm gốc, như cách DeepSeek-V3 tách cân tải khỏi trị số đóng góp.

### Bước 2. Chạy 100 token

Đếm expert được gọi bao nhiêu lần. So bản không có bias với bản cập nhật $-\gamma $ cho expert quá tải và $+\gamma$ khi thiếu token. Quan sát tải theo nhiều vòng, thay vì yêu cầu cân đều tuyệt đối trong từng batch.

### Bước 3. So số tham số

Tính trường hợp kiểu DeepSeek-V3 với 256 expert định tuyến, một dùng chung, tám được chọn, $d_{\rm model}=7168$. Báo phần tham số FFN của một lớp và phần dùng chung khi so với mô hình đặc. Đừng nhầm tỉ lệ expert mỗi token với tỉ lệ tham số hoạt động của toàn mô hình.

## Áp dụng

```python
from transformers import AutoModelForCausalLM, AutoTokenizer
model = AutoModelForCausalLM.from_pretrained("mistralai/Mixtral-8x22B-v0.1")
```

vLLM và SGLang có đường nạp và thực thi một số MoE. Xem hỗ trợ theo model và cụm GPU. MoE phù hợp khi cần nhiều dung lượng biểu diễn ở chi phí mỗi token thấp hơn, có đủ bộ nhớ lưu trọng số và hạ tầng phân expert. Với thiết bị biên rất ít bộ nhớ, một người dùng cần độ trễ thấp hoặc quy mô mô hình nhỏ, đo thêm baseline đặc vì định tuyến và giao tiếp có thể lấn lợi ích.

## Đầu ra của bài

Lưu tại `outputs/skill-moe-configurator.md` để chọn $E $, $ k$, phần dùng chung và phương án phân expert.

```markdown
---
name: moe-configurator
description: Chọn số expert, top-k, chiến lược cân tải và expert chia sẻ của MoE.
version: 1.0.0
phase: 7
lesson: 11
tags: [transformers, moe, mixture-of-experts, scaling]
---

Với tổng tham số, tham số hoạt động mỗi token, số token học và GPU đích, hãy trả về:
1. Cấu hình. Ghi `n_experts`, `top_k` và `n_shared`. Ví dụ 256 expert hạt mịn với top-8 hoặc tám expert cổ điển với top-2. Nêu lý do theo quy mô.
2. Cân tải. Bias không loss phụ kiểu DeepSeek-V3, loss phụ kiểu Switch hoặc giới hạn dung lượng với xử lý token tràn. Ghi `γ` nếu cập nhật bias.
3. Phân expert. Phân bổ qua GPU theo bộ nhớ của expert và năng lực liên kết. Báo VRAM mỗi expert và số GPU.
4. Precision định tuyến. So điểm fp32 với fp16 nếu cần tính ổn định top-k.
5. Rủi ro. Router sụp vào ít expert, expert thiếu dữ liệu, all-to-all chậm, overhead tuyến đơn hoặc checkpoint vượt bộ nhớ.
Với dưới 4B tham số hoạt động, so mô hình đặc cùng compute. Nếu có tổng trọng số vượt VRAM thiết bị khoảng 80 GB, nêu cách phân bổ. Đối với phục vụ đơn lẻ ưu tiên độ trễ, đo trực tiếp chi phí định tuyến.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/11-mixture-of-experts/outputs/skill-moe-configurator.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py`. Xem bias không loss phụ thay đổi phân bố sử dụng expert qua 50 vòng như thế nào.
2. **Vừa.** Thay router học được bằng router băm tất định. So cân tải và chất lượng trên cùng tác vụ. Giải thích khi nào router có học tận dụng được thông tin từ token.
3. **Khó.** Viết thử định tuyến khớp rollout kiểu GRPO. Ghi expert đã kích hoạt ở rollout rồi dùng lại khi tính gradient. Đo trên policy-gradient giả lập.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| Expert | Một FFN chuyên gia | Mạng feed-forward độc lập dùng cho một phần token. |
| Router | Bộ định tuyến | Chấm điểm token với mỗi expert. |
| Top-k routing | Chọn k expert | Chạy FFN của các expert được chọn và gộp theo gate. |
| Auxiliary loss | Loss phụ cân tải | Phạt sử dụng expert lệch theo tiêu chí đã chọn. |
| Auxiliary-loss-free | Bias cân tải | Điều chỉnh phép chọn bằng bias mà không thêm hạng loss. |
| Shared expert | Expert dùng chung | Chạy trên mọi token. |
| Expert parallelism | Phân theo expert | Chia expert qua GPU, gửi và gom token cho nhóm được chọn. |
| Sparsity | Kích hoạt thưa | Phần tham số được chạy mỗi token nhỏ hơn tổng tham số. |

## Đọc thêm

- [Shazeer et al. (2017). Outrageously Large Neural Networks: The Sparsely-Gated Mixture-of-Experts Layer](https://arxiv.org/abs/1701.06538) · MoE định tuyến thưa thời kỳ đầu.  
- [Fedus, Zoph, Shazeer (2022). Switch Transformer: Scaling to Trillion Parameter Models with Simple and Efficient Sparsity](https://arxiv.org/abs/2101.03961) · Switch Transformer.  
- [Jiang et al. (2024). Mixtral of Experts](https://arxiv.org/abs/2401.04088) · Mixtral và thực thi các chuyên gia.  
- [DeepSeek-AI (2024). DeepSeek-V3 Technical Report](https://arxiv.org/abs/2412.19437) · DeepSeek-V3 với MLA, cân tải MoE và MTP.  
- [Wang et al. (2024). Auxiliary-Loss-Free Load Balancing Strategy for Mixture-of-Experts](https://arxiv.org/abs/2408.15664) · Cân tải bằng bias mà không cần loss phụ.  
- [Dai et al. (2024). DeepSeekMoE: Towards Ultimate Expert Specialization in Mixture-of-Experts Language Models](https://arxiv.org/abs/2401.06066) · DeepSeekMoE và chuyên gia hạt mịn.  
- [Kim et al. (2022). DeepSpeed-MoE: Advancing Mixture-of-Experts Inference and Training](https://arxiv.org/abs/2201.05596) · DeepSpeed-MoE cho huấn luyện và suy luận.

---

[← Bài trước](/topics/ai-engineering/sections/transformers-deep-dive/lessons/audio-transformers-whisper) · [Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive) · [Bài sau →](/topics/ai-engineering/sections/transformers-deep-dive/lessons/kv-cache-flash-attention)
