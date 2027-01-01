---
schema: 1
id: scaling-laws
legacyId: phase-07-transformers-deep-dive/13-scaling-laws
title: Quy luật mở rộng — Scaling Laws
order: 13
numLabel: "13"
durationMin: 45
type: Lý thuyết
language: Python
prereq: Phase 07, bài 05 (Transformer đầy đủ) và bài 07 (GPT)
summary: Kaplan năm 2020 mô tả cách loss giảm khi mở rộng mô hình. Hoffmann năm
  2022 cho thấy nhiều mô hình cùng ngân sách lúc đó đã học quá ít token. Ngân
  sách tính toán phải phân bổ giữa số tham số và số token.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/13-scaling-laws/docs/en.md
---

## Vấn đề

Với $C$ FLOP huấn luyện, có hai biến chính:

1. Số tham số $N$ quyết định dung lượng mô hình.
2. Số token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* huấn luyện $D$ quyết định lượng tín hiệu mà tham số được học từ đó.

Xấp xỉ $C=6ND $ cho transformer đặc. Tăng $ N $ tại $ C $ cố định buộc giảm $ D$ và ngược lại. GPT-3 có 175 tỉ tham số, học khoảng 300 tỉ token, tương đương 1,7 token/tham số. Hướng dẫn theo Kaplan tại thời điểm đó ưu tiên tăng cỡ mô hình.

Hoffmann và cộng sự năm 2022 đo vùng tối ưu khác. Chinchilla dùng 70 tỉ tham số, 1,4 nghìn tỉ token, khoảng 20 token/tham số. Mô hình nhỏ hơn chạy suy luận rẻ hơn và cho kết quả mạnh so với các mô hình lớn được học ít token hơn. “20” là quy tắc thực nghiệm trong vùng mô hình và dữ liệu khảo sát.

Ở hệ phục vụ nhiều, tối thiểu hóa loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* theo FLOP huấn luyện có thể khác tối thiểu hóa chi phí vòng đời. Bài nêu Llama 3 8B với 15 nghìn tỉ token, tỉ lệ khoảng 1.875. Học mô hình nhỏ lâu hơn có thể đổi một lần chi phí huấn luyện lấy suy luận rẻ hơn trên nhiều yêu cầu.

## Khái niệm

```mermaid
flowchart TD
    C["Ngân sách huấn luyện cố định"] --> N["Chọn số tham số N"]
    N --> D["Suy số token D theo 6ND"]
    D --> L["Ước lượng loss"]
    N --> I["Ước lượng chi phí suy luận"]
    I & L --> A["Chọn điểm đánh đổi"]
```

### Công thức Hoffmann

$$
L(N, D) = \frac{A}{N^\alpha} + \frac{B}{D^\beta} + E
$$

$N $ là số tham số theo quy ước của phép fit, $ D $ là số token. Bài dùng $ A\approx406 $, $ B\approx411 $, $\alpha\approx0{,}34 $, $\beta\approx0{,}28 $ và $ E\approx1{,}69 $. $ E$ là sàn tiệm cận của công thức fit, không phải một giới hạn đo được cho mọi loại dữ liệu.

Thay $D=C/(6N)$ vào công thức và tìm cực tiểu. Với các số mũ trên, $ N_{\rm opt}$ tăng xấp xỉ theo $ C^{0{,}45}$, $ D_{\rm opt}$ theo $ C^{0{,}55}$. Tỉ lệ $ D/N $ sẽ dịch theo ngân sách. Hai cách ước lượng trực tiếp trong bài báo cho số mũ gần $ 0{,}5 $ ở cả hai biến. Khi dùng quy tắc đơn giản $ D=20N$:

$$
\begin{aligned}
N_{\text{opt}} &\approx 0.22 \times (C/6)^{0.5} \\
D_{\text{opt}} &\approx 4.5 \times (C/6)^{0.5} \\
D_{\text{opt}} / N_{\text{opt}} &\approx 20
\end{aligned}
$$

Coi 20 token/tham số là điểm đối chiếu của tiền huấn luyện *(chú thích: huấn luyện mô hình nền trên dữ liệu quy mô lớn)*, tách khỏi cực tiểu chính xác theo bộ hệ số.

### Vì sao học vượt điểm tối ưu huấn luyện?

Huấn luyện được trả chi phí một lần cho mỗi lượt lớn; suy luận phát sinh theo lưu lượng. Một chatbot phục vụ nghìn tỉ token mỗi tháng có thể tốn chủ yếu ở suy luận. Mô hình 8B học lâu phù hợp GPU có bộ nhớ hạn chế và có tiềm năng đáp nhanh hơn mô hình 70B tựa Chinchilla, nếu chất lượng đủ dùng cho tác vụ. Các nghiên cứu tối ưu có tính chi phí suy luận nêu tỉ lệ lớn hơn, chẳng hạn 100–500 token/tham số trong một số giả định về lưu lượng và giá phần cứng.

### Emergence và đường cong trơn

Một số năng lực số học, suy luận nhiều bước hay dùng ví dụ trong prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* dường như nhảy bậc sau một quy mô. Schaeffer và cộng sự chỉ ra exact match hoặc các ngưỡng rời rạc có thể biến cải thiện dần của phân phối xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* thành điểm số đột biến. Đọc thêm cross-entropy hoặc một chỉ số liên tục trước khi lập ngân sách theo một ngưỡng benchmark.

### Các yếu tố thay đổi phép fit

| Yếu tố | Tác động có thể có |
| --- | --- |
| Chất lượng dữ liệu | Lọc và chọn token tốt có thể dịch đường loss theo ngân sách hiệu dụng. |
| MoE | Tổng trọng số khác tham số đang hoạt động, nên cần chọn đúng định nghĩa FLOP và cỡ. |
| Hậu huấn luyện | SFT và RLHF có thể đổi khả năng bám chỉ dẫn và code. |
| Đa phương thức | Chi phí mỗi token và quy luật theo modality có thể khác nhau. |
| Dữ liệu tổng hợp | Mở rộng dữ liệu huấn luyện; cần đo chất lượng và ảnh hưởng của vòng lặp sinh. |

Bài dùng Muon trong công trình Kimi Moonlight làm ví dụ cải thiện hiệu quả so với AdamW ở thiết lập đối chiếu. Hệ số dịch đường loss và số mũ cần được fit lại nếu đổi cấu hình.

![Các chấm là cực tiểu theo ngân sách của cùng công thức fit, không phải kết quả đo trên model đã huấn luyện.](assets/scaling-laws.png)

*Các chấm là cực tiểu theo ngân sách của cùng công thức fit, không phải kết quả đo trên model đã huấn luyện.*

## Thực hành

`code/main.py` tính loss Chinchilla và tìm cặp $(N,D)$ ở một số ngân sách.

### Bước 1. Loss Chinchilla

```python
def chinchilla_loss(N, D, A=406.4, B=410.7, alpha=0.34, beta=0.28, E=1.69):
    return A / N ** alpha + B / D ** beta + E
```

Vẽ loss theo $N,D $ và đường ràng buộc $ C=6ND$, rồi tìm cực tiểu trên đường ngân sách đã chọn.

### Bước 2. Biên compute-optimal

Tìm cặp tối ưu ở các ngân sách `1e17` tới `1e25` FLOP. So $D/N $ với quy tắc 20 và quan sát mức thay đổi theo $ C$ nếu dùng đúng công thức fit.

### Bước 3. Chi phí học lâu mô hình nhỏ

Giảm $N $ tối ưu còn một phần mười, tăng $ D $ mười lần để giữ compute huấn luyện. Tính phần loss phải trả và mức giảm FLOP suy luận xấp xỉ theo $ N$.

### Bước 4. So với số liệu mô hình thật

Nhập các cặp tham số và token của GPT-3, Chinchilla, Llama 3 8B và DeepSeek-V3 theo tham số hoạt động. Đối chiếu loss dự đoán và loss công bố nếu cùng quy ước. Tách khác biệt dữ liệu và chi phí MoE khỏi sai số của mô hình fit.

## Áp dụng

Dùng scaling laws để so hướng tăng cỡ mô hình, nuôi mô hình nhỏ bằng nhiều dữ liệu, và xác định vùng lợi ích giảm dần. Quy tắc token/tham số từ tiền huấn luyện không trực tiếp quyết định cỡ tập tinh chỉnh. Với tinh chỉnh, đo đường validation theo mẫu và theo miền.

Bài nêu ba hướng nghiên cứu: dữ liệu tiếng Anh chất lượng cao có giới hạn; tối ưu như Muon, data curation và MoE dịch chuyển chi phí hiệu dụng; quy luật mở rộng khi dùng RL vẫn cần đo riêng. Có thể xem dữ liệu đa ngôn ngữ, đa phương thức và tổng hợp như biến mới, thay vì cộng thêm token một cách cơ học.

## Đầu ra của bài

Lưu ở `outputs/skill-training-budget-estimator.md` để ước lượng $(N,D)$, giờ GPU và đánh đổi giữa huấn luyện với suy luận.

```markdown
---
name: training-budget-estimator
description: Ước tính tham số, token, số giờ và số GPU cho lượt học Transformer.
version: 1.0.0
phase: 7
lesson: 13
tags: [scaling-laws, training, chinchilla]
---

Với loss hoặc thước đo đích, ngân sách FLOP hoặc tiền, token suy luận mỗi tháng, bộ nhớ và độ trễ, hãy trả về:
1. Chế độ compute. Chinchilla-optimal, học lâu hơn để tối ưu suy luận hoặc huấn luyện ít bước cho prototype. Nêu lý do gắn với lưu lượng.
2. N và D. Ghi số cụ thể, tỉ lệ D/N và chênh lệch loss dự đoán so với compute-optimal cùng ngân sách.
3. Thời gian chạy. Giờ và số GPU theo throughput/MFU đã giả định, ví dụ 40% cho đặc hoặc 30% cho MoE. Ghi bf16/fp8 và AdamW/Muon.
4. Dữ liệu. Tên corpus và mức dữ liệu tổng hợp. Đánh dấu nếu D vượt số token đạt chất lượng có thể lấy.
5. Rủi ro. Ví dụ nhiễm tập thử, mất ổn định optimizer, lệch độ dài hoặc bão hòa chỉ số.
Đặt mục tiêu loss với tập giữ lại. Đối với mô hình đặc trên 8B phục vụ lưu lượng lớn, so chi phí vòng đời của mô hình nhỏ hơn học lâu hơn. Chạy thử khoảng 1% ngân sách để kiểm đo trước khi cam kết. So công sức tìm kiến trúc với công sức tuyển chọn dữ liệu.
```

[Mẫu đầu ra gốc](https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/07-transformers-deep-dive/13-scaling-laws/outputs/skill-training-budget-estimator.md)

## Bài tập

1. **Dễ.** Chạy `code/main.py`, in cặp Chinchilla-optimal cho `1e20`, `1e22`, `1e24` FLOP. So với các cặp mô hình thật.
2. **Vừa.** Vẽ loss ở biên tối ưu theo `log10(C)`. Tìm vùng mà mô hình fit dự đoán cần trên $10^{28}$ FLOP để giảm thêm 0,1 cross-entropy.
3. **Khó.** Dùng cùng một tập dữ liệu huấn luyện năm mô hình từ 100K tới 10M tham số. Fit $\alpha $ và $ E$ rồi so với giá trị công bố.

## Thuật ngữ

| Thuật ngữ | Cách gọi ngắn | Nghĩa chính xác |
| --- | --- | --- |
| $N$ | Cỡ mô hình | Số tham số theo quy ước phép fit. |
| $D$ | Token học | Số token đã được mô hình xem khi học. |
| $C $ | FLOP huấn luyện | Xấp xỉ $ 6ND$ trong transformer đặc kiểu thông dụng. |
| Chinchilla-optimal | Khoảng 20 token/tham số | Quy tắc thực nghiệm phân bổ compute tiền huấn luyện. |
| Over-training | Học lâu hơn điểm tối ưu huấn luyện | Chấp nhận nhiều token để nhắm chi phí suy luận thấp hơn ở chất lượng đủ dùng. |
| Irreducible loss | Sàn loss | Hệ số $E$ trong phép fit. |
| Emergence | Năng lực như nhảy bậc | Có thể do mô hình hoặc cách chấm theo ngưỡng. |
| Effective compute | Compute hiệu dụng | Hiệu suất đạt được theo FLOP sau thay dữ liệu, optimizer hoặc kiến trúc. |

## Đọc thêm

- [Kaplan et al. (2020). Scaling Laws for Neural Language Models](https://arxiv.org/abs/2001.08361) · Quy luật mở rộng theo mô hình, dữ liệu và compute của Kaplan.  
- [Hoffmann et al. (2022). Training Compute-Optimal Large Language Models](https://arxiv.org/abs/2203.15556) · Chinchilla và phân bổ compute tối ưu.  
- [Schaeffer et al. (2023). Are Emergent Abilities of Large Language Models a Mirage?](https://arxiv.org/abs/2304.15004) · Ảnh hưởng của chỉ số gián đoạn lên hiện tượng emergence.  
- [Sardana, Frankle (2024). Beyond Chinchilla-Optimal: Accounting for Inference in Language Model Scaling Laws](https://arxiv.org/abs/2401.00448) · Scaling law tính thêm chi phí suy luận.  
- [Jordan et al. (2024). Muon: An optimizer for hidden layers in neural networks](https://kellerjordan.github.io/posts/muon/) · Optimizer Muon.

---

[← Bài trước](/topics/ai-engineering/sections/transformers-deep-dive/lessons/kv-cache-flash-attention) · [Mục lục Phase 07](/topics/ai-engineering/sections/transformers-deep-dive) · [Bài sau →](/topics/ai-engineering/sections/transformers-deep-dive/lessons/build-a-transformer-capstone)
