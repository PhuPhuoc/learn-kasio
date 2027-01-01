---
schema: 1
id: multi-token-prediction
legacyId: phase-10-llms-from-scratch/18-multi-token-prediction
title: Multi-Token Prediction (MTP)
order: 18
numLabel: "18"
durationMin: 60
type: Xây dựng
language: Python (stdlib)
prereq: Phase 10 · 04 (tiền huấn luyện một mini GPT), Phase 10 · 15 (giải mã suy đoán)
summary: "Mọi LLM tự hồi quy từ GPT-2 đến Llama 3 đều huấn luyện với một loss
  mỗi vị trí: dự đoán token kế tiếp. DeepSeek-V3 thêm một loss thứ hai mỗi vị
  trí: dự đoán token sau đó nữa. Nhờ 14B tham số thêm vào (trên một mô hình
  671B) được chưng cất trở lại mô hình chính thông qua luồng gradient, các đầu
  MTP đã huấn luyện được tận dụng lúc suy luận làm bộ dự thảo (draft) cho giải
  mã suy đoán (speculative decoding) với tỉ lệ chấp nhận 80%+. Thông lượng sinh
  1.8× đến như được tặng kèm. Bài học này xây dựng mô-đun MTP tuần tự từ báo cáo
  kỹ thuật DeepSeek, tính loss và bố cục tham số dùng chung đầu ra, và giải
  thích vì sao MTP giữ được chuỗi nhân quả trong khi MTP song song gốc của
  Gloeckle et al. phá vỡ nó."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/18-multi-token-prediction/docs/en.md
---

## Mục tiêu học tập

- Nêu mục tiêu huấn luyện của MTP và suy ra loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* chung qua các độ sâu dự đoán.
- Giải thích khác biệt giữa các đầu MTP song song của Gloeckle et al. (2024) và các mô-đun MTP tuần tự của DeepSeek-V3, và vì sao thiết kế tuần tự bảo toàn chuỗi nhân quả.
- Tính chi phí phụ về tham số và bộ nhớ khi thêm mô-đun MTP vào một lần chạy tiền huấn luyện.
- Triển khai một mô-đun MTP từ đầu: embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* dùng chung, khối transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* theo từng độ sâu, phép chiếu, và đầu ra dùng chung.

## Vấn đề

Dự đoán token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* kế tiếp là mục tiêu huấn luyện chuẩn của LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*. Mỗi trạng thái ẩn được giám sát để dự đoán đúng một thứ: token ngay tiếp theo. Đó là một tín hiệu yếu đến bất ngờ. Phần lớn thông tin trong một chuỗi vượt quá một token — cấu trúc, mạch lạc, tính trung thực, dòng số học. Mô hình phải học những điều đó bằng cách tích lũy nhiều tín hiệu một-token qua hàng nghìn tỉ token.

MTP đặt câu hỏi: nếu mỗi trạng thái ẩn được giám sát để dự đoán nhiều token tương lai cùng lúc thì sao? Gloeckle et al. (Meta, 2024) đã cho thấy điều này hữu ích. Cách triển khai của họ đặt nhiều đầu ra độc lập lên trên xương sống, mỗi đầu dự đoán một độ lệch khác nhau. Song song, đơn giản, nhưng các đầu nhìn cùng một trạng thái ẩn mà không có tinh chỉnh theo phân cấp nào — và các dự đoán không nối tiếp nhau một cách nhân quả, nên không thể dùng cho giải mã suy đoán.

DeepSeek-V3 (tháng 12 năm 2024) thiết kế lại MTP thành các mô-đun tuần tự giữ chuỗi nhân quả ở mỗi độ sâu dự đoán. Mô hình dự đoán `t+1` từ `h_i^(0)`, rồi dự đoán `t+2` từ một trạng thái ẩn mới `h_i^(1)` kết hợp `h_i^(0)` với embedding `E(t+1)`, và cứ thế tiếp tục. Mỗi độ sâu là một khối transformer nhỏ riêng. Embedding dùng chung và đầu ra dùng chung giữ chi phí phụ về tham số ở mức khiêm tốn. Ở quy mô của DeepSeek-V3, 14B tham số thêm trên các mô-đun MTP, chồng lên 671B trọng số mô hình chính. Chi phí 2% đó mua được tín hiệu huấn luyện dày hơn VÀ một bộ dự thảo giải mã suy đoán sẵn sàng lúc suy luận.

Bài học này xây dựng một mô-đun MTP đơn và loss độ sâu D từ đầu. Toán học gọn gàng. Phần triển khai dài 150 dòng.

## Khái niệm

### Công thức MTP tuần tự

DeepSeek-V3 thêm `D` mô-đun MTP lên trên mô hình chính. Mô hình chính dự đoán `t_{i+1}`. Mỗi mô-đun `k` (với `k = 1..D`) dự đoán token cách thêm `k` bước, `t_{i+k+1}`, với tiền tố qua vị trí `i`.

Mô-đun `k` gồm:

- Một khối transformer `T_k` với cơ chế chú ý *(chú thích: cách mô hình cân nhắc phần đầu vào liên quan (attention))* và MLP riêng.
- Một ma trận *(chú thích: bảng số xếp theo hàng và cột)* chiếu `M_k` kết hợp trạng thái ẩn độ sâu trước với embedding của token đáp án đúng ở độ sâu tiếp theo.
- Embedding dùng chung `E` (giống mô hình chính).
- Đầu ra dùng chung `Out` (giống mô hình chính).

Khi huấn luyện, với tiền tố qua vị trí `i`, trạng thái ẩn theo từng độ sâu là:

```math
\begin{aligned}
h_i^{(0)} &= \text{main model backbone at position } i \\
h_i^{(k)} &= T_k\Big( M_k \cdot \mathop{\mathrm{concat}}\big(\mathop{\mathrm{RMSNorm}}(h_i^{(k-1)}), \mathop{\mathrm{RMSNorm}}(E(t_{i+k}))\big) \Big) \quad \text{for } k \ge 1
\end{aligned}
```

Dự đoán theo từng độ sâu là:

```math
\text{logits}_{i+k+1} = \mathop{\mathrm{Out}}(h_i^{(k)}) \quad \text{for } k = 1, \ldots, D
```

Loss theo từng độ sâu là cross-entropy so với `t_{i+k+1}` đáp án đúng:

```math
L_k = \mathop{\mathrm{CE}}(\text{logits}_{i+k+1}, t_{i+k+1})
```

Loss chung qua các độ sâu:

```math
L_{\text{MTP}} = \frac{\lambda}{D} \sum_{k=1}^{D} L_k
```

`lambda` là một hệ số trọng số nhỏ — DeepSeek-V3 dùng 0.3 cho 10% đầu của quá trình huấn luyện và 0.1 sau đó. Tổng loss huấn luyện là `L_main + L_MTP`.

### Vì sao tuần tự mà không song song

MTP song song gốc của Gloeckle có D đầu ra, mỗi đầu áp trực tiếp lên `h_i^(0)`. Mỗi đầu dự đoán `t_{i+k}` từ cùng trạng thái ẩn của xương sống. Điều đó huấn luyện vẫn tốt, nhưng các dự đoán không được điều kiện hóa lẫn nhau. Bạn không thể dùng đầu ra của `head_1` để giúp `head_2` — các đầu bắn ra song song.

Thiết kế tuần tự của DeepSeek-V3 xây `h_i^(k)` từ `h_i^(k-1)` cộng với embedding token kế tiếp thực sự `E(t_{i+k})`. Điều đó bảo toàn chuỗi nhân quả: để dự đoán `t_{i+k+1}`, mô-đun ở độ sâu `k` thấy thứ ở vị trí `t_{i+k}`. Về mặt cấu trúc điều này giống hệt cách một bộ giải mã tự hồi quy tiêu thụ đầu ra của chính nó, làm cho các mô-đun MTP dùng trực tiếp được làm bộ dự thảo cho giải mã suy đoán.

Lúc suy luận: đưa `h_i^(k-1)` và `t_{i+k}` đã dự thảo vào mô-đun `k`, nhận dự đoán cho `t_{i+k+1}`. Lặp lại. Đó chính xác là một bộ dự thảo kiểu EAGLE, dùng mô-đun MTP đã huấn luyện làm mạng dự thảo. DeepSeek-V3 báo cáo tỉ lệ chấp nhận 80%+ ở mô-đun MTP đầu tiên và tăng tốc ~1.8×.

### Tính toán tham số

Với một mô hình có hidden `h` và từ vựng `V`:

- Mô hình chính: hàng tỉ tham số, cộng một đầu ra kích thước `V * h`.
- Đầu ra dùng chung: dùng lại đầu của mô hình chính. Không thêm tham số.
- Embedding dùng chung: dùng lại embedding của mô hình chính. Không thêm tham số.
- Mỗi mô-đun MTP:
  - Phép chiếu `M_k`: `(2h) * h = 2h^2`.
  - Khối transformer `T_k`: cơ chế chú ý (`4h^2` cho MHA) cộng MLP (thường là `8h^2` cho SwiGLU với tỉ lệ 8/3). Khoảng `12h^2` mỗi khối.

Tổng thêm mỗi mô-đun: `~14h^2`. Với `h = 7168` của DeepSeek-V3, D = 1 mô-đun: `~14 * 7168^2 = ~720M` tham số trên giấy. DeepSeek-V3 báo cáo 14B — chênh lệch chủ yếu do các lớp chuyên gia đều là MoE trong mô-đun MTP nữa.

### Lợi ích của giải mã suy đoán

Trong tiền huấn luyện, các mô-đun MTP làm chậm huấn luyện khoảng 10% (tính toán xuôi nhiều hơn, loss thêm). Lợi ích gấp đôi:

1. Tín hiệu huấn luyện dày hơn. Mỗi trạng thái ẩn thấy D+1 mục tiêu giám sát. Tác động đo được trên MMLU, GSM8K, MATH, HumanEval: cải thiện nhất quán vài phần trăm trong các thí nghiệm loại bỏ của DeepSeek-V3.

2. Bộ dự thảo giải mã suy đoán miễn phí lúc suy luận. Mô-đun MTP đã được huấn luyện để dự đoán vài token kế tiếp. Được tận dụng làm mạng dự thảo, nó cho tỉ lệ chấp nhận 80%+. Ở mức đó, giải mã suy đoán N=3 hoặc N=5 cho thông lượng 1.8×. Chi phí 10% lúc huấn luyện hoàn vốn ngay lần đầu bạn chạy suy luận.

### Liên hệ với EAGLE

EAGLE huấn luyện một mô hình dự thảo nhỏ RIÊNG sau tiền huấn luyện. MTP nướng bộ dự thảo vào tiền huấn luyện. Hai cách tiếp cận hội tụ về tỉ lệ chấp nhận tương tự nhưng qua các pipeline khác nhau:

| Chiều | EAGLE-3 | MTP (DeepSeek-V3) |
|-----------|---------|------------------|
| Khi nào huấn luyện | Sau tiền huấn luyện | Trong tiền huấn luyện |
| Tương thích ngược với trọng số hiện có | Có | Không (phải huấn luyện lại) |
| Tham số dự thảo | 1-2 lớp transformer | 1 khối transformer + phép chiếu |
| Tỉ lệ chấp nhận | 0.88-0.92 | 0.80+ ở độ sâu 1 |
| Lợi ích ngoài tăng tốc | Chỉ giải mã suy đoán | Tín hiệu huấn luyện dày hơn + tăng tốc |

![Sơ đồ minh họa](assets/multi-token-predict.png)

## Xây dựng nó

`code/main.py` xây một mô-đun MTP đơn từ đầu đến cuối: embedding dùng chung, phép chiếu, khối transformer, đầu ra dùng chung. Sau đó nó tính loss cross-entropy theo từng độ sâu trên một chuỗi tổng hợp ngắn và in số lượng tham số theo thành phần. Một từ vựng đồ chơi 32 token giữ các con số dễ đọc.

### Bước 1: bảng embedding dùng chung

Một bảng `vocab_size x hidden` duy nhất được dùng bởi mô hình chính VÀ bởi mọi mô-đun MTP ở mọi độ sâu. Không phải một bản sao thứ hai — đúng nghĩa là cùng một tensor.

### Bước 2: kết hợp theo từng độ sâu

```python
def combine(prev_hidden, next_token_embed, M_k):
    # concat along feature dim, then project down to hidden
    concat = rms_norm(prev_hidden) + rms_norm(next_token_embed)  # vector addition stand-in
    projected = matvec(M_k, concat)
    return projected
```

DeepSeek-V3 thật nối hai vector đã RMSNorm thành `[2h]` và chiếu bằng một ma trận `h x 2h`. Bản đồ chơi dùng phép cộng vector cho gọn với stdlib.

### Bước 3: khối transformer ở độ sâu k

Tự chú ý cộng MLP. Trong bản đồ chơi, một khối chú ý tuyến tính một lớp và một MLP SwiGLU giữ cấu trúc hiển nhiên mà không cần numpy.

### Bước 4: đầu ra dùng chung

Dùng lại phép chiếu đầu ra của mô hình chính. Logits trên từ vựng.

### Bước 5: loss theo từng độ sâu

Cross-entropy của softmax(logits) so với token đáp án đúng ở độ lệch `k+1`. Tổng hợp qua các độ sâu với hệ số tỉ lệ `lambda / D`.

### Bước 6: tính toán tham số

In tổng số tham số, số dùng chung (embedding, đầu ra), và số thêm mỗi mô-đun. Cho thấy tỉ lệ phần MTP thêm so với kích thước mô hình chính.

## Dùng nó

MTP được tích hợp vào DeepSeek-V3 (tháng 12 năm 2024) và dòng DeepSeek-R1. Lúc suy luận:

- Stack phục vụ của chính DeepSeek tiêu thụ các mô-đun MTP làm bộ giải mã suy đoán ngay sẵn có.
- vLLM và SGLang có các đường tích hợp MTP của DeepSeek-V3 tính đến tháng 4 năm 2026.
- Hướng dẫn ROCm SGLang của AMD trình bày một cấu hình giải mã suy đoán MTP cụ thể với tăng tốc 1.8× đo được trên checkpoint V3.

Khi nào dùng MTP trong một lần chạy tiền huấn luyện mới:

- Bạn kiểm soát toàn bộ pipeline tiền huấn luyện và muốn tích được tín hiệu huấn luyện dày hơn.
- Bạn biết mình sẽ phục vụ mô hình ở quy mô lớn và muốn giải mã suy đoán miễn phí.
- Kích thước hidden của bạn ít nhất là 4096. Ở quy mô 1B, chi phí phụ gây hại nhiều hơn lợi ích mang lại.

Khi nào không nên:

- Tinh chỉnh một mô hình đầy đủ đã tiền huấn luyện hiện có. Mô-đun MTP chưa được huấn luyện.
- Các mô hình nghiên cứu nơi bạn muốn một baseline sạch để so sánh. MTP thay đổi kiến trúc.

## Đưa lên production

Bài học này tạo ra `outputs/skill-mtp-planner.md`. Cho một đặc tả lần chạy tiền huấn luyện (kích thước mô hình, dữ liệu, tính toán), nó trả về một kế hoạch tích hợp MTP: số độ sâu D, lịch `lambda`, chi phí phụ bộ nhớ, và cách nối giải mã suy đoán lúc suy luận.

## Bài tập

1. Chạy `code/main.py`. Chứng tỏ loss theo từng độ sâu giảm đơn điệu khi tín hiệu tổng hợp mạnh lên. Sửa phần tổng hợp để dùng một mẫu cố định và kiểm chứng cả loss độ sâu 1 và độ sâu 2 đều hội tụ.

2. Tính chi phí phụ tham số cho một mô hình 70B đầy đủ (hidden 8192, 80 lớp) với D=1 mô-đun MTP. So với chi phí phụ 14B được DeepSeek-V3 báo cáo. Giải thích vì sao con số của DeepSeek cao hơn: khối transformer MTP thừa hưởng cùng cấu trúc MoE, làm phồng số tham số mỗi mô-đun.

3. Triển khai D=2 trong bản đồ chơi: thêm mô-đun MTP thứ hai nhận $h^{(1)}$ và dự đoán `t_{i+3}`. Kiểm chứng loss chung và tính toán tham số khớp các phương trình 19-21 của bài báo DeepSeek.

4. Chuyển bản đồ chơi sang MTP song song (kiểu Gloeckle): thêm D đầu ra lên trên trạng thái ẩn chính, mỗi đầu dự đoán một độ lệch khác nhau. Đo các loss theo từng độ sâu so với phiên bản tuần tự trên cùng tín hiệu tổng hợp. Phiên bản tuần tự nên cho loss độ sâu k thấp hơn với k > 1 vì nó điều kiện hóa trên các dự đoán trung gian.

5. Dùng mô-đun MTP đã huấn luyện làm bộ dự thảo kiểu EAGLE: gọi mô-đun k để đề xuất `t_{i+k+1}` lúc suy luận. Đo tỉ lệ chấp nhận của các token dự thảo này so với dự đoán của mô hình chính trên một chuỗi giữ lại. Nếu bạn đạt 50%+ trên bản đồ chơi, bạn đã tái tạo được tính chất thực nghiệm MTP-làm-dự-thảo.

## Thuật ngữ chính

| Thuật ngữ | Người ta nói gì | Nó thực sự nghĩa là gì |
|------|----------------|------------------------|
| Mô-đun MTP | "Khối loss thêm" | Một khối transformer nhỏ cộng phép chiếu dự đoán một token cách mô hình chính `k` vị trí |
| Độ sâu dự đoán | "Độ lệch nào" | Số nguyên `k` sao cho mô-đun `k` dự đoán `t_{i+k+1}` từ tiền tố qua vị trí `i` (mô hình chính là độ sâu 0 và dự đoán `t_{i+1}`) |
| MTP song song | "Kiểu Gloeckle" | D đầu ra độc lập trên cùng trạng thái ẩn của xương sống, không có chuỗi điều kiện |
| MTP tuần tự | "Kiểu DeepSeek-V3" | Mỗi mô-đun điều kiện hóa trên trạng thái ẩn độ sâu trước cộng embedding token kế tiếp; bảo toàn chuỗi nhân quả |
| Đầu ra dùng chung | "Dùng lại đầu chính" | Các mô-đun MTP gọi đầu LM của mô hình chính, không phải một phép chiếu đầu ra riêng |
| Embedding dùng chung | "Dùng lại bảng chính" | Cùng bảng embedding từ vựng được dùng khắp nơi; không nhân đôi tham số |
| Ma trận chiếu $M_k$ | "Kết hợp hidden + token kế tiếp" | Một lớp tuyến tính `h x 2h` gộp trạng thái ẩn trước và embedding token mục tiêu thành đầu vào của độ sâu tiếp theo |
| Loss chung $L_{\text{MTP}}$ | "Các loss thêm được lấy trung bình" | Trung bình cộng của các loss cross-entropy theo từng độ sâu, nhân với `lambda` |
| Tỉ lệ chấp nhận ở độ sâu 1 | "MTP dự thảo đúng bao thường xuyên" | Tỉ lệ mà dự đoán top-1 của mô-đun MTP D=1 bằng dự đoán top-1 của mô hình chính; 80%+ trên DeepSeek-V3 |
| Trọng số lambda | "Tầm quan trọng của loss thêm" | Hệ số tỉ lệ theo từng độ sâu; 0.3 ở đầu huấn luyện, 0.1 sau đó trên DeepSeek-V3 |

## Đọc thêm

- [DeepSeek-AI — DeepSeek-V3 Technical Report (arXiv:2412.19437)](https://arxiv.org/abs/2412.19437) — mô tả đầy đủ MTP tuần tự (Mục 2.2), gồm các phương trình loss chung và tăng tốc 1.8× lúc suy luận
- [Gloeckle et al. — Better & Faster Large Language Models via Multi-token Prediction (arXiv:2404.19737)](https://arxiv.org/abs/2404.19737) — baseline MTP song song mà thiết kế DeepSeek cải tiến
- [DeepSeek-V3 model card on Hugging Face](https://huggingface.co/deepseek-ai/DeepSeek-V3) — tổng cộng 685B (671B chính + 14B MTP), ghi chú triển khai
- [Leviathan et al. — Fast Inference from Transformers via Speculative Decoding (arXiv:2211.17192)](https://arxiv.org/abs/2211.17192) — khung giải mã suy đoán mà MTP khớp vào
- [Li et al. — EAGLE-3 (arXiv:2503.01840)](https://arxiv.org/abs/2503.01840) — kiến trúc dự thảo năm 2025 của EAGLE, đối thủ cạnh tranh với MTP

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/native-sparse-attention) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/dualpipe-parallelism)
