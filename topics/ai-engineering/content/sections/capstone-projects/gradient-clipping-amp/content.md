---
schema: 1
id: gradient-clipping-amp
legacyId: phase-19-capstone-projects/45-gradient-clipping-amp
title: Cắt Gradient và Độ chính xác hỗn hợp
order: 43
numLabel: "45"
durationMin: 90
type: Build
language: Python
prereq: Phase 19 bài 30-37
summary: "Bộ tối ưu (optimizer) và lịch học (schedule) từ bài trước giả định
  gradient ở mức hợp lý. Mà chúng thường không như vậy. Một lô dữ liệu xấu duy
  nhất có thể làm chuẩn gradient tăng vọt ba bậc độ lớn. Huấn luyện độ chính xác
  hỗn hợp còn khuếch đại điều này bằng cách đưa vào hiện tượng tràn số FP16 ở
  phía hàm mất mát (loss). Bài này xây dựng hai dây an toàn mà quy trình huấn
  luyện thực tế không thể thiếu: cắt gradient theo chuẩn L2 toàn cục được cấu
  hình trước, và một vòng lặp độ chính xác hỗn hợp với autocast và GradScaler
  phát hiện NaN và Inf, bỏ qua bước cập nhật một cách sạch sẽ, đồng thời ghi lại
  hệ số scaling (hệ số nhân) để truy vết."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/45-gradient-clipping-amp/docs/en.md
---

## Mục tiêu học tập

- Tính chuẩn L2 toàn cục trên toàn bộ gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* của các tham số và cắt tại chỗ khi nó vượt ngưỡng được cấu hình.
- Bọc một bước huấn luyện trong autocast cùng GradScaler để lượt lan truyền xuôi và lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))* FP16 chịu được tràn số.
- Phát hiện NaN và Inf trong loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* hoặc gradient, bỏ qua bước cập nhật của optimizer và ghi lại lần bỏ qua đó.
- Báo cáo hệ số scaling của GradScaler ở mỗi bước để chuỗi bỏ qua kéo dài lập tức lộ rõ.

## Vấn đề

Một lần chạy huấn luyện hôm qua vẫn sạch sẽ nay cho ra đường cong loss dựng đứng ở bước 8.217. Thủ phạm là một lô duy nhất có chuẩn gradient là 4.200, gấp hai mươi lần đỉnh trước đó. Không cắt gradient, optimizer áp dụng một bước cập nhật xóa sạch mọi thứ mô hình đã học trong giờ trước đó. Với cắt chuẩn L2 toàn cục tại ngưỡng 1,0, chính lô đó đóng góp một bước cập nhật chuẩn đơn vị; loss vẫn đi theo đường xu hướng; lần chạy sống sót.

Huấn luyện độ chính xác hỗn hợp tăng thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* lên 2-3 lần bằng cách tính lượt lan truyền xuôi và phần lớn lượt lan truyền ngược trong FP16. Cái giá là FP16 có dải số mũ hẹp. Một gradient thông thường tràn số trong FP16 sẽ cho giá trị Inf, Inf lan sang các lớp sau thành NaN, và NaN đặt mọi trọng số thành NaN ở bước optimizer tiếp theo. GradScaler của PyTorch giải quyết việc này bằng cách nhân loss với một hệ số scaling lớn trước lượt lan truyền ngược và chia gradient cho cùng hệ số đó trước bước optimizer. Nếu bất kỳ gradient nào là Inf hoặc NaN tại thời điểm unscale, scaler bỏ qua bước cập nhật và giảm một nửa hệ số scaling; nếu N bước trước đó đều sạch, scaler nhân đôi hệ số. Trong quá trình huấn luyện, hệ số sẽ tìm được giá trị cao nhất mà dải FP16 cho phép.

Vấn đề của bài build là nối hai thứ này một cách đúng đắn. Cắt trước khi unscale thì ngưỡng áp lên gradient đã được scale; cắt sau khi unscale thì thứ tự thao tác trên GradScaler mới là điều quan trọng. Thứ tự đúng là: `scaler.scale(loss).backward()`, rồi `scaler.unscale_(optimizer)`, rồi `clip_grad_norm_`, rồi `scaler.step(optimizer)`, rồi `scaler.update()`. Bất kỳ thứ tự nào khác đều tạo ra một vòng lặp hỏng một cách âm thầm.

## Khái niệm

```mermaid
flowchart TD
  Forward[Forward in autocast] --> Loss[Loss in FP32]
  Loss --> Scale[scaler.scale loss]
  Scale --> Backward[Backward pass FP16 grads]
  Backward --> Unscale[scaler.unscale optimizer]
  Unscale --> NormCheck[Compute global L2 norm]
  NormCheck --> Detect{NaN or Inf?}
  Detect -- yes --> Skip[Skip step + log + scaler.update halves]
  Detect -- no --> Clip[Clip grads to max_norm]
  Clip --> StepOpt[scaler.step optimizer]
  StepOpt --> Update[scaler.update doubles or halves]
  Update --> NextStep[Next step]
  Skip --> NextStep
```

### Chuẩn L2 toàn cục

Chuẩn L2 toàn cục là chuẩn Euclid của vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* gradient ghép nối, không phải chuẩn của từng tham số riêng lẻ. PyTorch cài đặt điều này bằng `torch.nn.utils.clip_grad_norm_(parameters, max_norm)`. Hàm trả về chuẩn trước khi cắt để bài học có thể ghi lại cả giá trị tự nhiên lẫn giá trị sau khi cắt, điều cần thiết cho chẩn đoán "chúng ta đang cắt ở mọi bước".

### autocast và GradScaler

`torch.amp.autocast(device_type)` là trình quản lý ngữ cảnh chạy có chọn lọc các phép toán đủ điều kiện (phần lớn các phép toán dạng nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)*) trong FP16. `torch.amp.GradScaler(device_type)` là trợ thủ scale loss trước lượt lan truyền ngược và scale nghịch gradient trước bước optimizer. Hai thứ này được thiết kế để dùng cùng nhau; dùng một thứ mà không có thứ kia là lỗi cấu hình mà bài kiểm thử cần bắt được.

Bài học dùng autocast trên CPU vì đó là thứ chạy trong CI; cùng khuôn mẫu đó chuyển nguyên xi sang CUDA bằng cách đổi `device_type="cpu"` thành `device_type="cuda"`. GradScaler trên CPU là một stub (autocast trên CPU vốn đã chạy trong BF16 theo mặc định và không cần loss scaling), nhưng bài học vẫn đưa vào các điểm gọi để cách nối dây giống hệt vòng lặp GPU.

### Phát hiện NaN và Inf

Việc phát hiện diễn ra ở hai nơi. Thứ nhất, bản thân loss được kiểm tra bằng `torch.isfinite` trước lượt lan truyền ngược; loss là Inf hoặc NaN sẽ không tạo ra gradient hữu ích và bị bỏ qua mà không đi vào optimizer. Thứ hai, sau `scaler.unscale_(optimizer)`, bài học quét gradient chưa scale bằng `has_non_finite_grad(...)` và coi bất kỳ Inf hoặc NaN nào là bỏ qua. Hai phép kiểm tra này cùng nhau bao quát cả kiểu lỗi ở lượt lan truyền xuôi và lượt lan truyền ngược.

### Chẩn đoán hệ số scaling

Hệ số scaling là trạng thái nội bộ của GradScaler. Ở mỗi bước, bài học đọc `scaler.get_scale()` và ghi lại cùng với learning rate và chuẩn gradient. Một lần chạy khỏe mạnh cho thấy hệ số scaling leo lên theo lũy thừa của hai cho tới khi bão hòa gần `2^17` hoặc `2^18`. Một lần chạy bất thường cho thấy hệ số dao động giữa cao và thấp, đó là tín hiệu gradient của mô hình lúc thì nằm trong dải, lúc thì không. Chẩn đoán này sẽ vô hình nếu không ghi log.

![Sơ đồ minh họa](assets/grad-clip-monitor.png)

## Xây dựng

`code/main.py` cài đặt:

- `clip_global_l2_norm` - một lớp bọc quanh `torch.nn.utils.clip_grad_norm_` trả về cả chuẩn trước khi cắt lẫn sau khi cắt.
- `has_non_finite_grad` - một trợ thủ quét gradient tìm NaN và Inf.
- `AmpTrainState` - bọc một mô hình, một optimizer `AdamW`, một GradScaler và một thiết bị autocast. Lộ ra phương thức `step(inputs, targets)` chạy toàn bộ quy trình cắt gradient, scaling và bỏ qua khi gặp NaN.
- `StepLog` và `SkipLog` - các bản ghi có cấu trúc cho từng bước.
- Một bản demo huấn luyện mô hình `nn.Linear` nhỏ trong 20 bước, tiêm Inf vào gradient ở bước 5 để thử đường bỏ qua, và in ra log kết quả.

Chạy nó:

```bash
python3 code/main.py
```

Script thoát với mã 0 và in log từng bước với mỗi dòng được gắn nhãn `STEP` hoặc `SKIP`; có ít nhất một dòng là `SKIP`.

## Mẫu thực tế

Bốn mẫu nâng vòng lặp thành một bước huấn luyện chuẩn mức production.

**Bộ đếm bỏ qua là tín hiệu cảnh báo, không chỉ là một dòng log.** Một vài bước bỏ qua trong cả lần huấn luyện là bình thường. Hàng trăm lần bỏ qua mỗi epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* là cảnh báo nghiêm trọng: mô hình đang ở chế độ FP16 không giữ nổi và vòng lặp đang thất bại âm thầm. Bài học theo dõi tỷ lệ bỏ qua trượt trong 1.000 bước và trong production sẽ phát cảnh báo khi tỷ lệ vượt quá 5 phần trăm.

**Ngưỡng cắt nằm trong cấu hình.** `max_norm = 1.0` là mặc định hiện đại cho huấn luyện mô hình ngôn ngữ. Hãy quét thử trên một mô hình nhỏ trước; ngưỡng lớn hơn cho phép mô hình hồi phục từ những lô thực sự khó; ngưỡng nhỏ hơn giới hạn trường hợp xấu nhất với cái giá là đường cong loss nhiễu hơn. Ngưỡng này thuộc cùng tệp cấu hình YAML hoặc JSON với lịch học từ bài 44.

**Log chuẩn được ghi vào CSV cùng với lịch học.** Các cột CSV là `step, lr, grad_l2_pre_clip, grad_l2_post_clip, loss, skipped, skip_reason, scaler_scale`. Người xem mở tệp sẽ thấy lịch học, diễn biến gradient, hệ số scaling và kết quả bỏ qua (kèm lý do) trên cùng một dòng. Chia các cột ra nhiều tệp là công thức dẫn tới phân tích lệch hàng.

**`scaler.update()` chạy ở mọi bước, kể cả khi bỏ qua.** Ở một bước sạch, scaler đọc bộ đếm no-inf của nó, tăng nó lên và có thể nhân đôi hệ số. Ở bước bị bỏ qua, scaler giảm một nửa hệ số và đặt lại bộ đếm. Quên `update()` trên đường bỏ qua là lỗi dẫn tới "hệ số scaling không bao giờ thay đổi".

## Sử dụng

Các mẫu thực tế:

- **Thiết bị autocast khớp với thiết bị của optimizer.** `torch.amp.autocast(device_type="cuda")` cho huấn luyện GPU; `torch.amp.autocast(device_type="cpu")` cho CPU. Trộn lẫn thiết bị tạo ra lỗi kiểu âm thầm mà biểu hiện là đường cong loss trông ổn nhưng mô hình không học được gì.
- **Kiểm tra loss trước lượt lan truyền ngược.** `torch.isfinite(loss).all()` là một phép giảm tensor; chi phí không đáng kể và tiết kiệm được cả một bước huấn luyện khi loss là NaN. Luôn chạy nó.
- **`set_to_none=True` trong `zero_grad`.** Đặt gradient thành `None` thay vì zero, cho phép optimizer bỏ qua tính toán cho các nhóm tham số không bị ảnh hưởng. Cài đặt này là một cải thiện thông lượng miễn phí và giảm nhẹ bề mặt lỗi.

## Đóng gói

`outputs/skill-clip-amp.md` trong một dự án thực tế sẽ mô tả bước huấn luyện dùng ngưỡng cắt và thiết bị autocast nào, tệp CSV từng bước nằm ở đâu trong version control, và ngưỡng cảnh báo tỷ lệ bỏ qua trong production là bao nhiêu. Bài này cung cấp cỗ máy.

## Bài tập

1. Thay việc tiêm Inf tổng hợp bằng một cú nhảy vọt loss thật (nhân mục tiêu của một lô với 1e8) và kiểm chứng đường bỏ qua được kích hoạt.
2. Thêm chế độ `--bf16` chuyển autocast sang BF16 thay vì FP16. BF16 có dải số mũ rộng hơn FP16 và hiếm khi cần loss scaling; kiểm chứng tỷ lệ bỏ qua giảm về không trên cùng bản demo.
3. Thêm một bài kiểm thử đơn vị rằng lớp bọc cắt gradient trả về chuẩn trước và sau khi cắt đúng trong trường hợp không cần cắt.
4. Thêm phép tính tỷ lệ bỏ qua theo cửa sổ trượt và một cờ CLI làm lần chạy thất bại nếu tỷ lệ vượt ngưỡng cấu hình trong 100 bước liên tiếp.
5. Nối vòng lặp để ghi CSV chuẩn (`step, lr, grad_l2_pre_clip, grad_l2_post_clip, loss, skipped, skip_reason, scaler_scale`) và xác nhận tệp còn nguyên sau Ctrl-C nhờ flush sau mỗi dòng.

## Thuật ngữ chính

| Thuật ngữ | Mọi người hay nói | Thực chất có nghĩa là gì |
|------|-----------------|------------------------|
| Chuẩn L2 toàn cục | "Đích cắt" | Chuẩn Euclid của vector gradient ghép nối trên toàn bộ tham số huấn luyện được |
| autocast | "Độ chính xác hỗn hợp" | Thực thi có chọn lọc FP16 (hoặc BF16) cho các phép toán đủ điều kiện trong một khối `with` |
| GradScaler | "Loss scaler" | Trợ thủ nhân loss trước lượt lan truyền ngược và scale nghịch gradient trước bước optimizer |
| Bỏ qua | "Bước hỏng" | Một bước optimizer bị từ chối vì gradient hoặc loss không hữu hạn; scaler giảm một nửa hệ số |
| Hệ số scaling | "Trạng thái scaler" | Hệ số nhân hiện tại của GradScaler; nhân đôi sau chuỗi bước sạch và giảm một nửa mỗi lần bỏ qua |

## Đọc thêm

- [Micikevicius et al., Mixed Precision Training (arXiv 1710.03740)](https://arxiv.org/abs/1710.03740) - đề xuất loss scaling ban đầu
- [Pascanu, Mikolov, Bengio, On the difficulty of training recurrent neural networks (arXiv 1211.5063)](https://arxiv.org/abs/1211.5063) - bài báo tham chiếu về cắt gradient
- [PyTorch torch.amp.GradScaler](https://docs.pytorch.org/docs/stable/amp.html) - API scaler mà bài này bọc
- [PyTorch torch.nn.utils.clip_grad_norm_](https://docs.pytorch.org/docs/stable/generated/torch.nn.utils.clip_grad_norm_.html) - thao tác gốc để cắt gradient mà bài này dùng
- Phase 19 · 42 - bộ tải dữ liệu mà kho ngữ liệu của nó nuôi vòng lặp
- Phase 19 · 43 - bộ nạp dữ liệu mà vòng lặp tiêu thụ
- Phase 19 · 44 - lịch học mà vòng lặp này kết hợp cùng

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/cosine-lr-warmup) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/gradient-accumulation)
