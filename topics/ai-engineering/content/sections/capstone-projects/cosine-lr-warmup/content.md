---
schema: 1
id: cosine-lr-warmup
legacyId: phase-19-capstone-projects/44-cosine-lr-warmup
title: Cosine LR với warmup tuyến tính
order: 42
numLabel: "44"
durationMin: 90
type: Build
language: Python
prereq: Phase 19 bài 30-37
summary: Lịch tốc độ học (learning-rate schedule) là quyết định quan trọng thứ
  hai sau hàm loss. AdamW với suy giảm cosine và warmup tuyến tính là mặc định
  hiện đại cho huấn luyện mô hình ngôn ngữ, bởi vì nó cho mô hình thấy một bước
  hiệu dụng nhỏ trong một nghìn cập nhật đầu tiên mỏng manh, tăng dần tới một
  đỉnh (peak) đã cấu hình, rồi suy giảm mượt về gần không. Bài học này xây dựng
  lịch đó, vẽ đường cong theo các bước huấn luyện, ghi log chuẩn gradient bên
  cạnh lịch, và chứng minh lịch tôn trọng các ranh giới warmup, đỉnh và suy
  giảm.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/44-cosine-lr-warmup/docs/en.md
---

## Mục tiêu học tập

- Cài đặt một optimizer AdamW nối với lịch tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* cosine có warmup tuyến tính.
- Tính giá trị chính xác của lịch tại bất kỳ bước nào mà không bị trôi số thực (floating-point drift) giữa các lần chạy.
- Ghi log chuẩn L2 của gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* song song với tốc độ học để sức khỏe huấn luyện quan sát được.
- Kết xuất lịch thành một biểu đồ văn bản mà mắt đọc được và một tệp CSV mà công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* nào cũng tiêu thụ được.

## Vấn đề

Một nghìn cập nhật huấn luyện đầu tiên là ồn ào nhất. Trọng số của mô hình vẫn còn gần khởi tạo. Ước lượng mô men bậc hai đang chạy của optimizer chưa ổn định. Chuẩn gradient lớn và nhiễu. Nếu tốc độ học đang ở đỉnh trong những cập nhật này, mô hình hoặc phân kỳ thẳng, hoặc rơi vào một cao nguyên loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* không bao giờ thoát ra được. Hai cách khắc phục nổi tiếng là cắt gradient (gradient clipping), chủ đề của Phase 19 bài 45, và một lịch tốc độ học bắt đầu nhỏ rồi tăng dần.

Lịch cosine-có-warmup có ba vùng. Từ bước không tới bước `warmup_steps`, tốc độ học tăng tuyến tính từ không lên đỉnh đã cấu hình `lr_max`. Từ bước `warmup_steps` tới bước `total_steps`, tốc độ học theo nửa trên của đường cong cosine, suy giảm từ `lr_max` xuống `lr_min`. Sau `total_steps`, tốc độ học bị ghim tại `lr_min` để một bộ huấn luyện cấu hình sai có chạy quá cũng không âm thầm thoát khỏi lịch.

Bài toán xây dựng là các lịch rất dễ sai lệch một bước (off by one). Sai lệch một bước bộc lộ sau sáu giờ huấn luyện dưới dạng tốc độ học cao hoặc thấp hơn 1 phần trăm ngay lúc mô hình bắt đầu quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)*, điều này vô hình trừ khi lịch được kiểm thử cạn kiệt tại các biên.

## Khái niệm

```mermaid
flowchart TD
  Step[Training step] --> Branch{step state}
  Branch -- step <= warmup --> Linear[Linear ramp from 0 to lr_max]
  Branch -- warmup < step <= total --> Cosine[Cosine decay from lr_max to lr_min]
  Branch -- step > total --> Floor[Pin at lr_min]
  Linear --> Apply[AdamW.step]
  Cosine --> Apply
  Floor --> Apply
  Apply --> GradNorm[Compute gradient L2 norm]
  GradNorm --> Log[Step log row]
  Log --> Plot[Text plot + CSV]
```

### Công thức warmup

Với `step` trong `[0, warmup_steps]` và `warmup_steps > 0`, tốc độ học là `lr_max * step / warmup_steps`. Trường hợp suy biến `warmup_steps = 0` được xử lý như "không warmup": lịch bắt đầu trực tiếp tại `lr_max` ở bước không và lập tức đi vào suy giảm cosine. Một số khung kiểm thử truyền `warmup_steps = 0` để kiểm tra rằng lịch vẫn tạo ra một đường cong dùng được.

### Công thức cosine

Với `step` trong `(warmup_steps, total_steps]` tốc độ học là `lr_min + 0.5 * (lr_max - lr_min) * (1 + cos(pi * progress))` với `progress = (step - warmup_steps) / max(1, total_steps - warmup_steps)`. Tại `step = warmup_steps` cosine cho giá trị `cos(0) = 1`, tức `lr_max`, khớp chính xác điểm cuối warmup. Tại `step = total_steps` cosine cho giá trị `cos(pi) = -1`, tức `lr_min`, khớp chính xác điểm cuối suy giảm.

Tính liên tục tại cả hai điểm cuối không phải là ngẫu nhiên. Đó là lý do lịch được cài đặt như một hàm duy nhất trên `step`, chứ không phải ba hàm khác nhau ghép lại. Một lịch ghép sẽ mất một biên ngay lần đầu `lr_max` bị thay đổi.

### Sàn sau total steps

Với `step > total_steps` tốc độ học giữ nguyên tại `lr_min`. Khế ước là tường minh: lịch không báo lỗi và không ngoại suy; nó ghim tại sàn và để bộ huấn luyện ghi một cảnh báo. Các bộ huấn luyện cần kéo dài huấn luyện thì thay đổi `total_steps` của lịch, không phải vòng lặp.

### Ghi log chuẩn gradient song song với tốc độ học

Lịch là một nửa của sức khỏe huấn luyện. Chuẩn gradient là nửa còn lại. Vòng lặp huấn luyện ghi log cả hai theo từng bước. Một lượt huấn luyện phân kỳ cho thấy chuẩn gradient vọt lên trước khi loss vọt lên; một warmup được tinh chỉnh tốt giữ chuẩn tăng tuyến tính theo tốc độ học; một đỉnh quá hung hãn xuất hiện dưới dạng chuẩn vẫn cao sau warmup. Tập dữ liệu trên đĩa là `step, lr, grad_l2_norm, loss`. Tệp CSV là bản ghi bền vững duy nhất.

![Sơ đồ minh họa](assets/cap-cosine-warmup.png)

## Xây dựng

`code/main.py` triển khai:

- `CosineWithWarmup` - một hàm không trạng thái `lr(step) -> float` trên lịch đã cấu hình.
- `TrainState` - bọc một mô hình, một optimizer `AdamW`, và lịch thành một hàm bước duy nhất.
- `TrainState.step` - chạy một lan truyền tiến, một lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))*, ghi log chuẩn L2 của gradient, và áp `lr(step)` lên optimizer.
- `plot_schedule_ascii` - kết xuất lịch thành một biểu đồ văn bản mà mắt đọc được.
- `write_schedule_csv` - phát ra một hàng mỗi bước kèm tốc độ học.

Một demo ở cuối tệp dựng một mô hình `nn.Linear` nhỏ, huấn luyện 20 bước trên một batch *(chú thích: nhóm mẫu xử lý cùng lúc)* đầu vào cố định, và in ra tốc độ học, chuẩn gradient và loss theo từng bước. Lịch cũng được kết xuất thành biểu đồ văn bản để kiểm tra trực quan bằng mắt.

Chạy nó:

```bash
python3 code/main.py
```

Script thoát với mã 0 và in ra nhật ký huấn luyện theo từng bước kèm biểu đồ lịch.

## Mẫu cho môi trường sản xuất

Bốn mẫu nâng lịch thành một tạo phẩm sản xuất.

**Lịch nằm trong cấu hình, không nằm trong mã.** Bộ huấn luyện đọc `warmup_steps`, `total_steps`, `lr_max`, `lr_min` từ một tệp cấu hình YAML hoặc JSON được commit vào git. Lịch có thể tái lập vì cấu hình được định địa chỉ theo nội dung; lịch có thể kiểm toán vì cấu hình là một phần của diff PR.

**Bộ đếm bước đơn điệu và tách khỏi epoch.** Một số framework nhầm lẫn giữa bước và epoch khi tập dữ liệu bị phân shard hoặc dataloader khởi động lại. Lịch đọc `global_step` từ điểm lưu *(chú thích: bản lưu trạng thái để chạy tiếp (checkpoint))* của bộ huấn luyện, không từ một bộ đếm cục bộ. Một lượt chạy được tải tiếp tiếp tục ở đúng vị trí lịch vì bộ đếm bước là trục bền vững.

**Biểu đồ lịch trong thư mục lượt chạy.** Mỗi lượt huấn luyện ghi `outputs/lr_schedule.png` (hoặc trong bài này là một biểu đồ văn bản) vào thư mục lượt chạy của nó. Một người đánh giá lướt qua thư mục có thể kiểm tra lịch bằng mắt mà không cần chạy lại bất cứ thứ gì. Điều này bắt được lớp lỗi cấu hình-sai-lịch ngay lúc PR.

**Lược đồ hàng log là cố định.** `step, lr, grad_l2_norm, loss` theo đúng thứ tự đó. Một notebook hoặc dashboard hạ nguồn đọc lược đồ này; đổi tên một cột mà không tăng phiên bản làm vô hiệu hóa mọi dashboard hiện có.

## Sử dụng

Các mẫu cho môi trường sản xuất:

- **Quét đỉnh trước khi quét bất cứ thứ gì khác.** `lr_max` là núm nhạy cảm nhất. Quét nó trên một mô hình nhỏ trước; `lr_max` tối ưu phụ thuộc yếu vào kích thước mô hình, nên lần quét mô hình nhỏ là một tiên nghiệm mạnh.
- **Warmup là một tỷ lệ của tổng số bước, không phải một số đếm tuyệt đối.** Một lượt chạy 200 triệu bước với 2.000 bước warmup bắt đầu gần như ở đỉnh ngay lập tức; một lượt chạy 20.000 bước với cùng số đó warmup 10 phần trăm. Cấu hình warmup dưới dạng tỷ lệ (điển hình: 1-3 phần trăm) để lịch co giãn theo thời lượng huấn luyện.
- **`lr_min` khác không là có chủ đích.** Một sàn bằng 10 phần trăm `lr_max` giữ cho optimizer học trong suốt phần đuôi dài. Một lịch `lr_min = 0` tạo ra một đường cong huấn luyện trông rất đẹp trên biểu đồ và một mô hình thực ra chưa huấn luyện xong.

## Đóng gói

`outputs/skill-cosine-warmup.md`, trong một dự án thực tế, sẽ mô tả cấu hình nào mang lịch, bộ đếm toàn cục được đọc từ bước huấn luyện nào, và lần quét `lr_max` nào tạo ra giá trị được triển khai. Bài học này đóng gói bộ máy.

## Bài tập

1. Thêm một biến thể căn bậc hai nghịch đảo của lịch và so sánh nó trên một lượt huấn luyện đồ chơi 200 bước. Đường cong nào tạo ra loss cuối thấp hơn?
2. Thêm cờ `--restart` thêm một warmup thứ hai tại `total_steps / 2`. Bảo vệ xem warm restart cải thiện hay làm hỏng lượt chạy đồ chơi.
3. Thêm một unit test rằng lịch là liên tục: với `warmup_steps > 0`, với mọi bước trong `[0, total_steps]` hiệu `|lr(step+1) - lr(step)|` bị chặn bởi giá trị lớn hơn giữa độ dốc warmup `lr_max / warmup_steps` và độ dốc cosine dốc nhất `pi * (lr_max - lr_min) / (2 * (total_steps - warmup_steps))`. Một đoạn cosine ngắn có thể dốc hơn đoạn warmup, nên riêng độ dốc warmup không phải là chặn an toàn.
4. Nối lịch vào một `torch.optim.lr_scheduler.LambdaLR` để nó kết hợp với mã của framework. Bài học dùng một hàm bước thuần; wrapper thay đổi điều gì?
5. Thêm cờ `--plot-png` ghi một biểu đồ thật qua `matplotlib`. Bảo vệ xem biểu đồ văn bản của bài học hay tệp PNG là mặc định tốt hơn cho các lần chạy CI.

## Thuật ngữ chính

| Thuật ngữ | Người ta hay nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| Warmup | "Khởi động chậm" | Đoạn tăng tuyến tính từ không tới `lr_max` trong `warmup_steps` cập nhật đầu tiên |
| Suy giảm cosine | "Giảm mượt" | Nửa trên đường cong cosine từ `lr_max` xuống `lr_min` trên các bước còn lại |
| Sàn | "Sau huấn luyện" | Giá trị `lr_min` cố định mà lịch ghim tại đó sau `total_steps` |
| Chuẩn gradient | "L2 của grad" | Chuẩn Euclid của vector gradient ghép nối, được ghi log mỗi bước |
| Bước toàn cục | "Trục lịch" | Một bộ đếm bước đơn điệu sống sót qua các lần khởi động lại và điều khiển lịch |

## Đọc thêm

- [Loshchilov and Hutter, SGDR: Stochastic Gradient Descent with Warm Restarts (arXiv 1608.03983)](https://arxiv.org/abs/1608.03983) - bài báo tham chiếu của lịch cosine
- [Loshchilov and Hutter, Decoupled Weight Decay Regularization (arXiv 1711.05101)](https://arxiv.org/abs/1711.05101) - bài báo tham chiếu của AdamW
- [PyTorch torch.optim.lr_scheduler](https://docs.pytorch.org/docs/stable/optim.html#how-to-adjust-learning-rate) - cách các hàm bước kết hợp với scheduler của framework
- Phase 19 · 42 - trình tải mà lịch này tiêu thụ corpus của nó
- Phase 19 · 43 - dataloader mà lịch cùng tiến hóa
- Phase 19 · 45 - cắt gradient và AMP, lớp kế tiếp trong vòng lặp

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/hdf5-tokenized-corpus) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/gradient-clipping-amp)
