---
schema: 1
id: gradient-accumulation
legacyId: phase-19-capstone-projects/46-gradient-accumulation
title: Tích lũy Gradient
order: 44
numLabel: "46"
durationMin: 90
type: Build
language: Python
prereq: Phase 19 bài 42 đến 45
summary: Huấn luyện ở kích thước lô hiệu dụng mà bạn không đủ khả năng chi trả,
  bằng từng micro-batch một. Chia loss, giữ lại bước cập nhật optimizer, và để
  gradient tích tụ.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/46-gradient-accumulation/docs/en.md
---

## Mục tiêu học tập

- Suy ra đồng nhất thức lô hiệu dụng: `effective_batch = micro_batch * accum_steps * world_size`, tức là `micro_batch * accum_steps` trên một thiết bị duy nhất mà bài này dùng.
- Cài đặt chia loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* theo từng micro-batch để gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* tích lũy khớp với một lượt lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))* toàn lô duy nhất.
- Bỏ qua đồng bộ hóa optimizer cho tới micro-batch cuối cùng (đồng bộ ở bước cuối).
- Đọc đường cong thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* theo lô hiệu dụng và giải thích lợi ích giảm dần.

## Vấn đề

Bạn muốn huấn luyện với lô hiệu dụng 512 vì đường cong loss mượt hơn và bước cập nhật optimizer hợp lý hơn ở quy mô đó. Accelerator trên bàn chỉ chứa được 32 ví dụ trước khi hết bộ nhớ. Nhân đôi kích thước lô không phải lựa chọn. Giảm một nửa mô hình cũng không phải lựa chọn. Thủ thuật mà giới này chạm tới năm 2017 và chưa từng bỏ là chạy 16 lượt lan truyền ngược, để gradient tích tụ trong các bộ đệm tham số, và chỉ cập nhật optimizer khi bộ đếm đạt mục tiêu.

Rủi ro là loss không còn là cùng con số như ở lô lớn hơn. Cross entropy của 16 mini-batch cộng thô sẽ bằng 16 lần loss của một lô đầy đủ. Không scale, hướng gradient vẫn đúng nhưng độ lớn thì sai, và bước optimizer lớn gấp 16 lần. Cách sửa là một phép chia. Cách sửa đó cũng rất dễ quên.

## Khái niệm

```mermaid
flowchart LR
  start[start] --> zero[zero grads]
  zero --> mb1[micro batch 1: forward + scaled backward]
  mb1 --> mb2[micro batch 2: forward + scaled backward]
  mb2 --> dots[...]
  dots --> mbN[micro batch N: forward + scaled backward + sync]
  mbN --> step[optimizer step]
  step --> next[next effective step]
```

Hợp đồng thật ngắn gọn:

- Loss của mỗi micro-batch được chia cho `accum_steps` trước `backward()`. PyTorch cộng dồn gradient vào `param.grad` theo mặc định; phép chia đưa tổng dồn về đúng thang đo.
- Bước optimizer kích hoạt một lần cho mỗi lô hiệu dụng, sau lượt lan truyền ngược của micro-batch cuối. Cập nhật giữa chừng khi đang tích lũy làm lệch mọi tham số mà phần còn lại của lần chạy phụ thuộc vào.
- Trạng thái của optimizer (bộ đệm momentum, mô men Adam) tiến một lần cho mỗi bước hiệu dụng, không phải một lần cho mỗi micro-batch. Nếu không, các trung bình động theo số mũ sẽ thấy tần số sai và tiêu hết lịch học.
- Trên một thiết bị đây chỉ là phép ghi sổ. Trên một cluster nhiều rank, cùng khuôn mẫu đó bọc các micro-batch không phải cuối trong ngữ cảnh `no_sync` để bỏ qua all-reduce gradient; micro-batch cuối gộp toàn bộ gradient tích lũy trong một lượt thay vì trả chi phí mạng N lần.

### Chứng minh tương đương bằng mã

```python
loss = criterion(model(x_full), y_full)
loss.backward()
opt.step()
```

tương đương với

```python
for x, y in chunks(x_full, y_full, n):
    scaled = criterion(model(x), y) / n
    scaled.backward()
opt.step()
```

sai khác bởi thứ tự cộng số thực. Bộ đệm gradient tích lũy ở cuối vòng lặp là cùng tensor mà một lượt lan truyền ngược toàn lô duy nhất sẽ tạo ra. Mã bài học khẳng định điều này với độ lệch tuyệt đối cực đại dưới 1e-4 trong `equivalence_check`.

### Chi phí đi đâu

Mỗi micro-batch tốn một lượt lan truyền xuôi và một lượt lan truyền ngược. Với tích lũy, bạn đổi bộ nhớ lấy thời gian. Đường cong thông lượng trong `outputs/accum-curve.json` cho thấy điều gì xảy ra khi lô hiệu dụng lớn lên với micro-batch cố định:

```mermaid
flowchart TD
  micro[fixed micro batch] --> small[small accum: low loss noise budget, high stepper churn]
  micro --> large[large accum: smooth loss, optimizer step rare]
  small --> sps1[samples per second saturates at hardware limit]
  large --> sps2[samples per second still hits hardware limit]
  sps1 --> note[total samples per optimizer step scales linearly with accum]
  sps2 --> note
```

Không có bữa trưa miễn phí. Nhân đôi `accum_steps` sẽ nhân đôi thời gian thực cho mỗi bước optimizer. Điều thay đổi là phương sai của ước lượng gradient: cùng ngân sách thời gian thực, bạn thực hiện ít bước optimizer hơn nhưng mỗi bước được lấy trung bình trên nhiều mẫu hơn. Tài liệu nghiên cứu coi lô lớn và lô nhỏ là hai bài toán tối ưu khác nhau; bài ở đây thuần cơ học, không phải thống kê.

![Sơ đồ minh họa](assets/cc-grad-accumulation.png)

## Xây dựng

`code/main.py` là sản phẩm chạy được. Nó làm ba việc.

### Bước 1: kiểm tra tương đương

`equivalence_check()` dựng hai bản sao của cùng mạng với cùng seed. Một bản thấy lô 16 mẫu trong một lượt lan truyền xuôi. Bản kia thấy bốn phần 4 mẫu với loss chia cho bốn. Hàm so sánh các bộ đệm gradient trước bước optimizer và các tham số sau đó. Khẳng định là `max_abs_diff < 1e-4`.

### Bước 2: khuôn mẫu đồng bộ ở bước cuối

`train_one_optimizer_step` duyệt qua các micro-batch. Với mọi micro-batch trừ cái cuối, nó đi vào `no_sync_context(model)`. Trên một tiến trình đơn, ngữ cảnh này không làm gì; trên DDP đây là nơi all-reduce gradient bị bỏ qua. Việc ghi sổ là như nhau bất kể. Một `sync_counter` ghi lại số lần chúng ta rời phạm vi no_sync; với N micro-batch, số đếm là một lần cho mỗi bước hiệu dụng, không phải N.

### Bước 3: đường cong thông lượng

`sweep_effective_batches` chạy cùng mô hình với micro-batch cố định và một danh sách các bước tích lũy. Với mỗi cài đặt, nó ghi log:

- `samples_per_sec`: tổng số mẫu đã thấy chia cho thời gian thực
- `median_step_ms`: phân vị thứ 50 cho mỗi bước hiệu dụng
- `sync_calls`: các điểm tập hợp được thực hiện
- `avg_loss`: trung bình qua các bước optimizer của lần quét

Kết quả nằm trong `outputs/accum-curve.json` và dùng lại được từ notebook.

Chạy nó:

```bash
python3 code/main.py
```

Script in độ lệch tương đương, rồi bảng quét, rồi đường dẫn JSON. Mã thoát bằng 0.

## Sử dụng

Trong huấn luyện production, tích lũy gradient nằm sau một núm vặn duy nhất. Khuôn mẫu của PyTorch là `accumulation_steps = effective_batch // (micro_batch * world_size)`. Các framework mà bạn không được phép dùng ở đây bọc cùng vòng lặp đó, nhưng các bước là như nhau: chia loss, bỏ qua đồng bộ ở các micro không phải cuối, tích lũy, cập nhật một lần.

Ba mẫu trong thực tế:

- Kích thước micro-batch được chọn để làm bão hòa bộ nhớ thiết bị. Nhỏ hơn thì lãng phí chu kỳ accelerator. Lớn hơn thì nổ bộ nhớ.
- Lô hiệu dụng được chọn từ lịch học learning rate. Lô hiệu dụng lớn cần learning rate được scale và warmup; đó là quy tắc scale tuyến tính được nói tới từ năm 2017.
- Số lần tích lũy là cầu nối giữa hai cái trên và là núm vặn duy nhất bạn có thể chỉnh tự do lúc chạy mà không phải viết lại bộ nạp dữ liệu.

## Đóng gói

`outputs/skill-gradient-accumulation.md` ghi lại công thức để đồng nghiệp có thể thả nó vào một repo mới: chia loss cho `accum_steps`, bỏ qua đồng bộ optimizer ở các micro không phải cuối, cập nhật optimizer một lần cho mỗi lô hiệu dụng, ghi log thông lượng theo lô hiệu dụng dưới dạng JSON để thấy rõ sự đánh đổi.

## Bài tập

1. Chạy lại lần quét với `--num-steps 100` và vẽ đồ thị mẫu mỗi giây theo lô hiệu dụng. Đường cong phẳng đi ở đâu?
2. Thêm một biến thể scale sai (không chia) và cho thấy độ lệch tham số ở bước 1 so với tham chiếu.
3. Đổi SGD sang AdamW và xác nhận trạng thái optimizer tiến một lần cho mỗi bước hiệu dụng, không phải một lần cho mỗi micro-batch.
4. Đưa vào một lớp bọc `DistributedDataParallel` thật và định tuyến `no_sync_context` tới phương thức của nó. Xác nhận sync_calls giảm N-1 cho mỗi lô hiệu dụng.
5. Sửa kiểm tra tương đương để so sánh hai cách chia micro khác nhau (2 theo 8 so với 4 theo 4) và giải thích sai số cho phép nào bạn cần nới ra.

## Thuật ngữ chính

| Thuật ngữ | Mọi người hay nói | Thực chất có nghĩa là gì |
|------|-----------------|------------------------|
| Micro batch | Lô bạn cho qua forward | Phần lát cắt vừa bộ nhớ trong một lượt lan truyền xuôi |
| Accum steps | Số lượt backward mỗi bước | Số lượt backward được cộng dồn trước một bước optimizer |
| Lô hiệu dụng | "Cái lô" | Micro batch nhân số bước tích lũy nhân kích thước thế giới dữ liệu song song |
| Loss scaling | "Chia cho N" | Chia theo từng micro-batch để gradient cộng dồn khớp với lô đầy đủ |
| Đồng bộ ở bước cuối | "Bỏ qua phần còn lại" | Chỉ chạy tập hợp gradient ở lượt backward cuối trong cửa sổ |

## Đọc thêm

- Tài liệu PyTorch về `DistributedDataParallel.no_sync` cho phiên bản production của thủ thuật đồng bộ ở bước cuối.
- Goyal et al., 2017, về scale tuyến tính cho huấn luyện lô lớn, lý do chính đáng để quan tâm tới lô hiệu dụng.
- Trình theo dõi issue của PyTorch về tương tác giữa tích lũy gradient và unscale trong độ chính xác hỗn hợp.
- Phase 19 bài 42 đến 45 bao gồm mô hình, bộ nạp dữ liệu, optimizer và khung trainer mà bài này giả định có sẵn.
- Phase 19 bài 47 bao gồm lưu điểm (checkpoint) và tiếp tục để một lần chạy tích lũy dài sống sót qua giới hạn thời gian thực.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/gradient-clipping-amp) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/checkpoint-save-resume)
