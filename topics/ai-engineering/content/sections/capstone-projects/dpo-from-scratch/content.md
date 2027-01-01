---
schema: 1
id: dpo-from-scratch
legacyId: phase-19-capstone-projects/40-dpo-from-scratch
title: Direct Preference Optimization từ đầu
order: 38
numLabel: "40"
durationMin: 90
type: Xây dựng
language: Python (torch, numpy)
prereq: "Phase 19 bài 30-37 (track NLP LLM : tokenizer , bảng embedding , khối
  attention, phần thân transformer , vòng lặp tiền huấn luyện , điểm lưu , sinh
  văn bản, perplexity)"
summary: Mô hình phần thưởng và PPO là chồng RLHF cổ điển. DPO thu gọn chồng đó
  thành một loss có giám sát duy nhất khớp một chính sách trực tiếp với các cặp
  sở thích (preference pair). Bài học này suy ra loss DPO từ đồng nhất thức hiệu
  phần thưởng, cung cấp một mô hình tham chiếu hoạt động được cộng với mô hình
  chính sách, tính log-xác suất theo từng token, và huấn luyện một transformer
  nhỏ trên một fixture sở thích gồm các hoàn thành được chọn (chosen) và bị từ
  chối (rejected). Các bài kiểm thử ghim chặt toán học của loss và hướng của
  gradient để bạn biết phần cài đặt khớp với bài báo.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/40-dpo-from-scratch/docs/en.md
---

## Mục tiêu học tập

- Suy ra loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* DPO như một sigmoid trên hiệu log-tỉ số được co giãn và kết nối nó với phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* ngầm (implicit reward).
- Xây dựng cặp mô hình tham chiếu + mô hình chính sách với tham chiếu bị đóng băng và chính sách có thể huấn luyện.
- Tính log-xác suất cấp chuỗi dưới cả hai mô hình, che các token prompt.
- Huấn luyện chính sách trên các bộ ba `(prompt, chosen, rejected)` và quan sát log-xác suất của chosen tăng so với rejected.
- Ghim chặt hành vi bằng các bài kiểm thử về toán học của loss, dấu của gradient, và bất biến của tham chiếu (reference invariance).

## Bài toán

Bạn có một mô hình SFT. Nó làm theo chỉ dẫn, nhưng đầu ra không đều; vài hoàn thành rõ ràng, vài hoàn thành dài dòng hoặc sai. Bạn cũng có một tập dữ liệu nhỏ gồm các cặp sở thích: với cùng một prompt, một người đã đánh dấu một hoàn thành là chosen và hoàn thành kia là rejected.

Câu trả lời RLHF cổ điển là một pipeline hai giai đoạn. Huấn luyện một mô hình phần thưởng trên các sở thích. Tối ưu chính sách đối với phần thưởng bằng PPO. Cách này hiệu quả nhưng tốn kém: hai mô hình trong bộ nhớ trong lúc PPO, điều khiển KL để giữ chính sách gần tham chiếu, và reward hacking khi mô hình phần thưởng mong manh.

DPO thay thế cả hai giai đoạn bằng một loss có giám sát duy nhất. Mô hình phần thưởng không bao giờ tồn tại tường minh. Chính sách được huấn luyện trực tiếp trên các cặp sở thích, với một hình phạt KL tường minh hướng tới tham chiếu SFT. Cùng nghiệm tối ưu dưới mô hình sở thích Bradley-Terry, ít mã hơn nhiều.

## Khái niệm

Bắt đầu từ mô hình Bradley-Terry. Cho một prompt `x` và hai hoàn thành `y_w` (chosen) và `y_l` (rejected), xác suất người dùng thích `y_w` hơn là

```math
P(y_w > y_l \mid x) = \sigma\big( r(x, y_w) - r(x, y_l) \big)
```

trong đó `r` là một hàm phần thưởng tiềm ẩn nào đó. RLHF trước tiên khớp `r` từ các sở thích, rồi huấn luyện một chính sách `pi` để tối đa hóa `r` với một mỏ neo KL:

```math
\max_{\pi} \; \mathbb{E}_{x, y \sim \pi} \big[ r(x, y) \big] - \beta \, \mathrm{KL}(\pi \,\|\, \pi_{\text{ref}})
```

Suy luận DPO nhận thấy rằng chính sách tối ưu `pi*` dưới mục tiêu này có dạng đóng theo `r`:

```math
\pi^*(y \mid x) = \frac{1}{Z(x)} \, \pi_{\text{ref}}(y \mid x) \exp\!\left( \frac{r(x, y)}{\beta} \right)
```

Sắp xếp lại để giải `r`:

```math
r(x, y) = \beta \big( \log \pi^*(y \mid x) - \log \pi_{\text{ref}}(y \mid x) \big) + \beta \log Z(x)
```

Số hạng `log Z(x)` là như nhau với cả `y_w` và `y_l` (nó phụ thuộc vào `x`, không phụ thuộc vào `y`), nên nó triệt tiêu khi bạn tính hiệu sở thích:

```math
\begin{aligned}
r(x, y_w) - r(x, y_l) = \beta \big( &\log \pi_\theta(y_w \mid x) - \log \pi_{\text{ref}}(y_w \mid x) \\
&- \log \pi_\theta(y_l \mid x) + \log \pi_{\text{ref}}(y_l \mid x) \big)
\end{aligned}
```

Thay vào sigmoid Bradley-Terry và lấy log likelihood âm trên các cặp sở thích:

```math
\begin{aligned}
L_{\text{DPO}}(\theta) = -\mathbb{E}_{(x, y_w, y_l)} \Big[
  \log \sigma\big( \beta \big( &\log \pi_\theta(y_w \mid x) - \log \pi_{\text{ref}}(y_w \mid x) \\
  &- \log \pi_\theta(y_l \mid x) + \log \pi_{\text{ref}}(y_l \mid x) \big) \big)
\Big]
\end{aligned}
```

Đây là loss. Nó là một sigmoid trên một đại lượng vô hướng duy nhất cho mỗi ví dụ, được tính từ bốn log-xác suất. Không có mô hình phần thưởng riêng. Không có PPO. Không có số hạng KL trong loss; ràng buộc KL được nướng sẵn vào suy luận dạng đóng.

```mermaid
flowchart LR
  Triple[(x, y_w, y_l)] --> Pol[policy<br/>pi_theta]
  Triple --> Ref[reference<br/>pi_ref, frozen]
  Pol --> LWP[log pi_theta y_w]
  Pol --> LLP[log pi_theta y_l]
  Ref --> LWR[log pi_ref y_w]
  Ref --> LLR[log pi_ref y_l]
  LWP --> Diff[beta * log-ratio diff]
  LLP --> Diff
  LWR --> Diff
  LLR --> Diff
  Diff --> Sig[sigmoid]
  Sig --> NLL[- log sigmoid]
```

## Dấu của Gradient

Một phép kiểm tra hợp lý hữu ích trước bất kỳ lượt huấn luyện nào. Lấy gradient đối với `log pi_theta(y_w | x)`:

```math
\frac{\partial L_{\text{DPO}}}{\partial \log \pi_\theta(y_w \mid x)} = -\beta \big(1 - \sigma(z)\big)
```

trong đó `z` là đối số của sigmoid. Giá trị này âm với mọi `z`, nghĩa là: tăng log-xác suất của chính sách cho hoàn thành được chọn thì giảm loss. Đối xứng, gradient đối với `log pi_theta(y_l | x)` là dương: tăng log-xác suất của hoàn thành bị từ chối thì tăng loss. Huấn luyện đẩy cái được chọn lên và cái bị từ chối xuống. Tham chiếu bị đóng băng; nó không dịch chuyển.

## Dữ liệu

Mười hai bộ ba sở thích đi kèm với bài học. Mỗi bộ là `(prompt, chosen, rejected)`. Hoàn thành được chọn thì ngắn và chính xác. Hoàn thành bị từ chối thì dài dòng, lạc đề, hoặc sai. Các cặp bao gồm cùng các họ nhiệm vụ như bài 39 (thủ đô, số học, danh sách) nên một chính sách khởi đầu từ nền SFT có điểm khởi đầu hợp lý.

Fixture cố tình nhỏ. DPO hoạt động trên hàng chục nghìn cặp trong sản xuất; ở đây, điểm chính là toán học của loss và vòng lặp chạy đầu-cuối trên một tập dữ liệu tí hon và khoảng cách log-xác suất giữa chosen và rejected lớn dần một cách rõ thấy.

## Bất biến của tham chiếu

Một phần cài đặt DPO phải xử lý mô hình tham chiếu cẩn thận. Tham chiếu là mô hình SFT bị đóng băng tại chỗ. Ba tính chất phải giữ:

- Các tham số tham chiếu không bao giờ nhận gradient.
- Các log-xác suất tham chiếu không bao giờ thay đổi giữa các epoch.
- Chính sách khởi đầu từ cùng trọng số với tham chiếu. (Giá trị tối ưu của `theta` là tham chiếu cộng với một cập nhật học được; khởi tạo chính sách như một bản sao của tham chiếu là điểm bắt đầu được định nghĩa rõ.)

Phần cài đặt thực thi những điều này bằng cách:

- Bọc tham chiếu trong `torch.no_grad()` trong các lượt truyền xuôi.
- Đặt `requires_grad=False` trên mọi tham số tham chiếu.
- Xây dựng chính sách qua `policy.load_state_dict(reference.state_dict())` sau khi tham chiếu được dựng.

![Sơ đồ minh họa](assets/cap-dpo-preference.png)

## Kiến trúc

```mermaid
flowchart TD
  P[(preference triples)] --> Tok[InstructionTokenizer]
  Tok --> DS[PreferenceDataset]
  DS --> DL[DataLoader<br/>per-row decode]
  DL --> Pol[Policy TinyGPT]
  DL --> Ref[Reference TinyGPT<br/>frozen]
  Pol --> LP[log pi for chosen and rejected]
  Ref --> LR[log pi_ref for chosen and rejected]
  LP --> Loss[DPO loss<br/>sigmoid * log-ratio diff]
  LR --> Loss
  Loss --> Bwd[backward]
  Bwd --> Opt[Adam optimiser]
```

Mô hình là cùng TinyGPT dùng trong bài 39 (decoder-only, nhân quả, tokenizer cấp byte). Tham chiếu và chính sách dùng chung kiến trúc; trọng số của chính sách dịch chuyển khỏi tham chiếu dưới tác động của huấn luyện trong khi tham chiếu đứng yên.

## Bạn sẽ xây dựng gì

Phần cài đặt là một `main.py` cộng với các bài kiểm thử.

1. `InstructionTokenizer`: tokenizer cấp byte với các token đặc biệt `INST` và `RESP`. Cùng dạng như bài 39.
2. `TinyGPT`: transformer decoder-only. Cùng dạng như bài 39 để bài học khép kín ngay cả khi bạn đã bỏ qua bài 39.
3. `make_preferences`: trả về mười hai bộ ba `(prompt, chosen, rejected)`.
4. `sequence_log_prob`: cho mô hình, một tiền tố prompt và một hoàn thành, trả về tổng các log-xác suất token tiếp theo trên hoàn thành (không có đóng góp từ vị trí prompt).
5. `dpo_loss`: nhận bốn log-xác suất và `beta`, trả về tensor loss theo từng ví dụ và delta phần thưởng ngầm để ghi log.
6. `train_dpo`: vòng lặp mỗi epoch tính log-xác suất chosen và rejected dưới chính sách và tham chiếu, áp dụng loss, và bước Adam.
7. `evaluate_margins`: trả về khoảng cách log-xác suất trung bình chosen-trừ-rejected dưới chính sách tại bất kỳ thời điểm nào.
8. `run_demo`: dựng tham chiếu và chính sách từ một lượt tiền huấn luyện khởi động nhỏ, sao chép trọng số, huấn luyện ba mươi bước, in loss và khoảng cách từng bước, và thoát với mã 0 nếu thành công.

## Vì sao DPO hoạt động

DPO tương đương về toán học với RLHF dưới mô hình sở thích Bradley-Terry, tới mức tham số hóa phần thưởng. Phần thưởng ngầm `r(x, y) = beta * (log pi(y|x) - log pi_ref(y|x))` có thể nhận dạng được từ các sở thích tới một hàm của `x`, và hàm đó triệt tiêu trong hiệu. Chính sách dạng đóng cho phép bạn bỏ qua mô hình phần thưởng tường minh. Ràng buộc KL được thực thi về mặt cấu trúc: bất kỳ độ lệch nào của `pi` khỏi `pi_ref` đều làm log-tỉ số lớn hơn, và sigmoid bão hòa, điều này làm giảm gradient khi chính sách đi quá xa. Tham chiếu là lưới an toàn của bạn.

## Mục tiêu mở rộng

- Thêm chuẩn hóa độ dài vào tổng log-xác suất: chia cho độ dài hoàn thành. Thiên lệch độ dài là một kiểu hỏng đã biết của DPO, nơi mô hình ưu tiên chọn các hoàn thành ngắn hơn vì log-xác suất của chúng lớn hơn về giá trị tuyệt đối.
- Thêm biến thể IPO của loss: thay sigmoid + log bằng `(z - 1)^2`. So sánh sự hội tụ trên fixture.
- Thêm một tham số làm mượt nhãn (label smoothing) nội suy giữa nhãn chosen-rejected cứng và phân phối đều 0.5.
- Thay tham chiếu bằng một mô hình nhỏ hơn, rẻ hơn (kiểu chưng cất tri thức).

Phần cài đặt cho bạn loss, bất biến tham chiếu, và vòng lặp huấn luyện. Toán học là bài học. Mã biến toán học thành cụ thể.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/instruction-tuning-sft) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/eval-pipeline)
