---
schema: 1
id: checkpoint-save-resume
legacyId: phase-19-capstone-projects/47-checkpoint-save-resume
title: Lưu và tiếp tục từ Điểm lưu (Checkpoint)
order: 45
numLabel: "47"
durationMin: 90
type: Build
language: Python
prereq: Phase 19 bài 42 đến 45
summary: Việc ngắt quá trình huấn luyện giết chết các lần chạy; checkpoint cho
  chúng tiếp tục. Hãy lưu mô hình, optimizer, scheduler, lịch sử loss, bộ đếm
  bước và trạng thái RNG một cách nguyên tử để việc bị giết ở bất kỳ thời điểm
  nào vẫn để lại một tệp hợp lệ trên đĩa.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/47-checkpoint-save-resume/docs/en.md
---

## Mục tiêu học tập

- Thu trọn trạng thái huấn luyện vào một payload duy nhất có thể nạp lại vào một tiến trình mới.
- Cài đặt lưu nguyên tử bằng cách ghi tệp tạm rồi đổi tên để một sự cố không bao giờ để lại tệp viết dở.
- Khôi phục trạng thái RNG cho Python, NumPy và PyTorch để loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* sau khi tiếp tục khớp với chuẩn mực không bị ngắt.
- Xây dựng bố cục checkpoint phân mảnh (sharded) cho các mô hình không còn vừa trong một tệp, với các mảnh được kiểm tra hash và một chỉ mục JSON.

## Vấn đề

Bạn đặt một công việc huấn luyện trong 18 giờ. Bộ lập lịch giới hạn mỗi lần cấp phát ở 4 giờ, nên lần chạy vốn đã là một chuỗi job được tiếp tục. Rồi cluster khởi động lại ở giờ thứ 11 của lần chạy vì ai đó cao hơn bạn phê duyệt nâng cấp kernel. Không có checkpoint bạn bắt đầu lại từ đầu. Không có tiếp tục, bạn còn mất trạng thái optimizer đã mất 11 giờ đầu để học, nên kể cả nếu trọng số mô hình sống sót, các mô men AdamW đã biến mất và bước kế tiếp sẽ lao theo một hướng mà quỹ đạo huấn luyện đã vượt qua.

Sản phẩm đúng là một tệp duy nhất chứa mọi thứ cần để tiếp diễn: tham số mô hình, trạng thái optimizer, trạng thái scheduler, lịch sử loss để vẽ đồ thị, bộ đếm bước và epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* và batch-trong-epoch hiện tại, và trạng thái RNG cho mọi nguồn ngẫu nhiên. Không có trạng thái RNG thì đường cong loss sau khi tiếp tục là một đường cong khác. Cùng mô hình, cùng dữ liệu, nhưng thứ tự xáo trộn khác, mặt nạ dropout khác, con số khác trên bảng điều khiển.

Lưu nguyên tử là nửa còn lại của hợp đồng. Ghi thẳng vào tên tệp đích nghĩa là sự cố giữa chừng để lại một tệp hỏng; việc tiếp tục sẽ đọc rác. Ghi vào một tệp tạm trong cùng thư mục rồi đổi tên nghĩa là sự cố giữa chừng để yên tệp tốt trước đó. Phép đổi tên là nguyên tử trên các hệ thống tệp POSIX.

## Khái niệm

```mermaid
flowchart TD
  ckpt[checkpoint payload] --> m[model state_dict]
  ckpt --> o[optimizer state_dict]
  ckpt --> s[scheduler state_dict]
  ckpt --> tr[train state: step, epoch, batch_in_epoch, losses]
  ckpt --> rng[rng state: python, numpy, torch_cpu, torch_cuda]
  ckpt --> meta[wall_saved_at, schema]
  ckpt --> write[atomic write: tmp file then os.replace]
```

### Năm nhóm trạng thái

| Nhóm | Vì sao quan trọng |
|--------|----------------|
| Mô hình | Trọng số và bộ đệm; mô hình là gì. |
| Optimizer | Momentum và các mô men thích nghi; thiếu chúng thì bước kế tiếp là một bài toán tối ưu khác. |
| Scheduler | Learning rate đang ở đâu trên đường cong của nó; đặc biệt lịch cosine rất quan tâm điều này. |
| Bộ đếm huấn luyện | Bước, epoch, batch-trong-epoch, cộng lịch sử loss dùng để vẽ bảng điều khiển. |
| Trạng thái RNG | Tính tất định cho dropout, xáo trộn dữ liệu và mọi phép lấy mẫu bên trong mô hình. |

### Lưu nguyên tử

```mermaid
flowchart LR
  payload[payload] --> tmpf[write to .ckpt.pt.XXXX.tmp]
  tmpf --> rename[os.replace to ckpt.pt]
  rename --> done[ckpt.pt is valid]
  crash1[crash before rename] --> orig[ckpt.pt unchanged]
  crash2[crash after rename] --> done
```

Hai quy tắc. Thứ nhất, tệp tạm nằm cùng thư mục với đích để phép đổi tên vẫn trong cùng hệ thống tệp; đổi tên xuyên thiết bị không phải nguyên tử. Thứ hai, tên tạm là duy nhất cho mỗi lần thử để hai tiến trình ghi không giẫm lên nhau.

### Checkpoint phân mảnh

Khi mô hình lớn dần, payload một tệp trở nên quá lớn để nạp nhanh, quá lớn để kiểm tra, và quá đau đớn khi một chia sẻ mạng ngập ngừng giữa lúc đọc. Cách sửa là chia trạng thái tham số thành các mảnh và ghi một chỉ mục nhỏ nối chúng lại với nhau.

```mermaid
flowchart LR
  state[state_dict] --> split[split keys round robin into N shards]
  split --> s0[model.shard-000.pt]
  split --> s1[model.shard-001.pt]
  split --> sN[model.shard-NNN.pt]
  s0 --> idx[index.json]
  s1 --> idx
  sN --> idx
  meta[meta.pt: optimizer + scheduler + train_state + rng] --> idx
```

Chỉ mục ghi lại số mảnh, sha256 của từng mảnh, và sha256 của tệp meta. Bộ nạp thất bại ồn ào khi bất kỳ hash nào không khớp. Các mảnh có thể nằm trên các đĩa vật lý khác nhau; tệp meta nhỏ và được đọc trước.

### Tiếp tục diễn ra giữa epoch

Một lần tiếp tục quay về đầu epoch kế tiếp lãng phí mọi khoảng từ vài phút tới một ngày. Cách sửa là `(epoch, batch_in_epoch)` cộng trạng thái RNG. Sau khi nạp, vòng lặp huấn luyện tua nhanh bộ sinh số ngẫu nhiên qua các batch *(chú thích: nhóm mẫu xử lý cùng lúc)* đã tiêu thụ trong epoch hiện tại và tiếp tục từ `batch_in_epoch`. Mã bài học làm điều này chính xác; khẳng định là quỹ đạo loss sau khi tiếp tục khớp với chuẩn mực không bị ngắt trong phạm vi 1e-4.

![Sơ đồ minh họa](assets/cc-atomic-checkpoint.png)

## Xây dựng

`code/main.py` cung cấp bốn thao tác gốc và một trình điều khiển demo.

### Bước 1: thu và khôi phục trạng thái RNG

`capture_rng_state` trả về một dict gồm `random.getstate` của Python, `np.random.get_state` của NumPy, và các byte RNG CPU và CUDA của PyTorch. Mọi phần được lưu dưới dạng số, tuple và danh sách Python thuần (mảng key của NumPy đi qua `tolist()`), để bộ nạp ở Bước 3 có thể đọc lại mà không cần unpickle các đối tượng tùy ý. `restore_rng_state` làm ngược lại. Tensor CPU là một bộ đệm byte uint8 mà RNG của PyTorch biết cách tiêu thụ.

### Bước 2: lưu nguyên tử

`atomic_save` ghi payload vào một tệp tạm trong thư mục đích, rồi `os.replace` đổi nó thành tên cuối cùng. `atomic_write_json` làm điều tương tự cho chỉ mục phân mảnh.

### Bước 3: vòng tròn checkpoint đầy đủ

`save_checkpoint` đóng gói mô hình, optimizer, scheduler, trạng thái huấn luyện và RNG vào một dict. `load_checkpoint` làm ngược lại và trả về một `TrainState`. Trường schema là điểm móc nối nâng cấp: các thay đổi định dạng trong tương lai tăng chuỗi phiên bản và bộ nạp sẽ phân nhánh theo đó.

`load_checkpoint` gọi `torch.load(..., weights_only=True)`. Một tệp `.pt` là một pickle, và unpickle một tệp không đáng tin với `weights_only=False` sẽ chạy bất kỳ mã nào mà tệp đó chỉ ra. Bộ nạp weights-only chấp nhận tensor và các container nguyên thủy và từ chối mọi thứ khác, đó là lý do Bước 1 giữ trạng thái RNG trong các danh sách thuần. Các kiểm tra toàn vẹn ném `ValueError` thay vì dùng `assert`, vì `python -O` loại bỏ các assert. Hãy dùng torch 2.6 trở lên: trước bản phát hành đó `weights_only=True` có một lỗ hổng vượt qua đã biết (CVE-2025-32434), nên đảm bảo mà bài này dựa vào chỉ có từ 2.6 trở đi.

### Bước 4: biến thể phân mảnh

`save_sharded_checkpoint` chia vòng tròn các khóa tham số qua N mảnh, ghi mỗi mảnh bằng lưu nguyên tử riêng, ghi một tệp meta chứa optimizer và scheduler và trạng thái huấn luyện, và ghi chỉ mục JSON với sha256 của các mảnh. `load_sharded_checkpoint` xác minh mọi mảnh trước khi gộp và từ chối bất kỳ đường dẫn mảnh nào phân giải ra ngoài thư mục checkpoint.

### Bước 5: demo tiếp tục

`run_resume_demo` huấn luyện một mô hình nhỏ trong `total_steps` bước, lưu một checkpoint tại `interrupt_at`, rồi tiếp tục. Một tiến trình thứ hai khôi phục checkpoint và chạy các bước còn lại. Hàm trả về độ lệch tuyệt đối cực đại giữa hai quỹ đạo loss sau điểm ngắt. Với RNG được khôi phục, độ lệch là không hoặc chỉ là nhiễu số thực dấu phẩy động.

Chạy nó:

```bash
python3 code/main.py
```

Cả demo một tệp lẫn demo phân mảnh đều khẳng định max-diff dưới 1e-4. Phần tóm tắt nằm trong `outputs/resume-demo.json`.

## Sử dụng

Các bộ huấn luyện production đưa checkpointing vào như một phần của trainer. Hình dạng là như nhau: model + optimizer + scheduler + bộ đếm + RNG, ghi nguyên tử, đặt tên theo bước để dễ tìm cái mới nhất. Bố cục phân mảnh giúp nạp mô hình lớn bằng đọc song song; chính index.json làm điều đó hoạt động được.

Bốn mẫu cần tuân thủ:

- **Nạp với `weights_only=True`.** Một checkpoint lấy từ ổ chia sẻ hoặc từ bản tải về là đầu vào không đáng tin. Bộ nạp weights-only ngăn một tệp độc hại chạy mã trên máy thực hiện việc tiếp tục.
- **Schema là một chuỗi trong payload.** Các phép di trú phân nhánh theo nó. Không có nó, bạn không thể tiến hóa định dạng mà không làm hỏng các lần chạy cũ.
- **Sha256 cho mọi mảnh.** Một bản tải về bị cắt ngắn âm thầm là loại lỗi tệ nhất; bộ nạp thất bại sớm hoặc thất bại muộn.
- **Giữ nhịp checkpoint trung thực.** Lưu mỗi N bước và mỗi phút thời gian thực, cái nào ngắn hơn thì dùng. Nếu không, bước dài gây sự cố sẽ lãng phí cả một cửa sổ công việc.

## Đóng gói

`outputs/skill-checkpoint-save-resume.md` là công thức cho bất kỳ script huấn luyện mới nào: hình dạng payload, ghi nguyên tử, thu trạng thái RNG, chỉ mục phân mảnh. Thả kỹ năng này vào repo, nối `save_checkpoint` vào chỗ lưu định kỳ, nối `load_checkpoint` lúc khởi động, và lần chạy sống sót qua các lần bị giết.

## Bài tập

1. Thay cách chia phân mảnh vòng tròn bằng chia theo nhóm tham số (các lớp kết thúc bằng `.weight` so với `.bias`). Khi nào mỗi bố cục tốt hơn?
2. Mở rộng vòng lặp lưu để giữ K checkpoint gần nhất và xóa các bản cũ. K là bao nhiêu là hợp lý khi đĩa nhỏ?
3. Thêm cờ `--ckpt-every-seconds` kích hoạt lưu theo khoảng thời gian thực, không chỉ theo số bước.
4. Thêm đường xác minh checksum chạy lúc khởi động, quét mọi checkpoint trong thư mục, và báo cáo cái nào bị hỏng.
5. Cài đặt một hàm `migrate_v1_to_v2` thêm một trường mới vào payload và tăng chuỗi schema. Làm bộ nạp chấp nhận cả hai phiên bản.

## Thuật ngữ chính

| Thuật ngữ | Mọi người hay nói | Thực chất có nghĩa là gì |
|------|-----------------|------------------------|
| Lưu nguyên tử | "Ghi rồi cầu nguyện" | Ghi vào tệp tạm cùng thư mục, rồi os.replace thành tên đích |
| State dict | "Các trọng số" | Tham số và bộ đệm của mô hình, có khóa theo tên tham số |
| Checkpoint phân mảnh | "Tệp mô hình lớn" | Nhiều tệp, mỗi mảnh một tệp, cộng một tệp meta và chỉ mục JSON chứa sha256 |
| Trạng thái RNG | "Seed ngẫu nhiên" | Trạng thái thu được cho python random, numpy, torch CPU, torch CUDA; không chỉ seed |
| Tiếp tục giữa epoch | "Khởi động lại" | Tua nhanh RNG và tiếp tục từ batch kế tiếp trong cùng epoch |

## Đọc thêm

- Ngữ nghĩa `rename` của POSIX cho khẳng định nguyên tử mà `os.replace` dựa vào.
- Tài liệu PyTorch về `torch.save` và `torch.load`, bao gồm `map_location` cho khôi phục xuyên thiết bị và `weights_only` cho nạp tệp không đáng tin.
- Phase 19 bài 46 bao gồm tích lũy gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* mà payload checkpoint của bài này sống sót qua.
- Phase 19 bài 48 bao gồm các lớp bọc phân tán có định dạng state dict được lược đồ này chấp nhận.
- Tài liệu `fsync` của nhân Linux cho đảm bảo bền vững đằng sau đổi tên nguyên tử.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/gradient-accumulation) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/distributed-fsdp-ddp)
