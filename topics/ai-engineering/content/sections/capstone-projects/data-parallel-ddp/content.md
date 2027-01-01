---
schema: 1
id: data-parallel-ddp
legacyId: phase-19-capstone-projects/77-data-parallel-ddp
title: Data Parallel DDP từ đầu
order: 75
numLabel: "77"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 Track C các bài 42-49
summary: DistributedDataParallel là một hook nằm trên allreduce. Bọc một mô
  hình, broadcast tham số khởi tạo từ rank 0 để mọi rank bắt đầu giống hệt nhau,
  gắn một hook lan truyền ngược lên mỗi tham số để phát allreduce gradient, và
  phần còn lại là hạ gradient. Toàn bộ mẫu này dài 200 dòng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/77-data-parallel-ddp/docs/en.md
---

## Mục tiêu học tập

- Nối một lớp bọc mang hình dạng `DistributedDataParallel` để broadcast tham số khởi tạo và allreduce gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* sau lượt lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))*.
- Sinh N rank CPU với `torch.multiprocessing.spawn` trên backend gloo với điểm hẹn dựa trên tệp.
- Chứng minh tính đúng đắn của đồng bộ gradient bằng cách huấn luyện cùng mô hình trên cùng dữ liệu tuần tự và cho thấy tham số tương đương sau mỗi bước.
- Bảo vệ việc dùng xô (gộp gradient) và chồng lấp (giao tiếp trong lúc lan truyền ngược) như hai thay đổi biến một DDP chạy được thành DDP production.

## Vấn đề

Một mô hình 1 tỉ tham số với 12 GB activation không vừa một GPU tiêu dùng. Kể cả khi vừa, huấn luyện mất hàng tuần. Data parallel chia lô trên N rank, mỗi rank tính lan truyền xuôi và ngược trên mảnh dữ liệu của mình, và ở mỗi bước gradient của mọi rank được cộng lại để cả N bản sao giữ giống hệt nhau. Gradient đã cộng là thứ bộ tối ưu bước lên.

Không có đồng bộ gradient, N bản sao phân kỳ từ bước 2. Mô hình không còn là "một mô hình huấn luyện trên nhiều dữ liệu hơn" nữa, mà là N mô hình riêng biệt tình cờ dùng chung trọng số khởi tạo. Đồng bộ gradient làm dở (mỗi tham số một allreduce, không chồng lấp, không gom xô) thì mạng là nút cổ chai và GPU ngồi chờ đường truyền. Nghệ thuật của DDP là làm cho việc đồng bộ gradient gần như miễn phí so với tính toán. PyTorch DDP kinh điển đạt điều đó bằng cách gom gradient thành xô, chồng allreduce lên lượt lan truyền ngược của lớp tiếp theo, và dùng NCCL trên NVLink. Ta có thể làm cả ba trên CPU với gloo và học cùng những bài học đó.

## Khái niệm

```mermaid
sequenceDiagram
  participant R0 as rank 0
  participant R1 as rank 1
  participant R2 as rank 2
  participant R3 as rank 3
  R0->>R1: broadcast params
  R0->>R2: broadcast params
  R0->>R3: broadcast params
  Note over R0,R3: forward + backward on own shard
  R0->>R1: allreduce grad bucket
  R1->>R2: allreduce grad bucket
  R2->>R3: allreduce grad bucket
  R3->>R0: allreduce grad bucket
  Note over R0,R3: optimizer.step on identical grads
```

### Ba thao tác DDP cần

| Giai đoạn | Phép tập thể | Vì sao |
|-------|-----------|-----|
| Khởi tạo | broadcast từ rank 0 | Mọi rank bắt đầu với cùng tham số |
| Sau lan truyền ngược | allreduce cho từng gradient | Gradient trung bình là thứ bộ tối ưu bước lên |
| Đôi khi | broadcast buffer | Thống kê chạy của batchnorm được giữ đồng bộ |

### Vì sao trung bình mà không phải tổng

Allreduce-SUM chia cho world_size cho ra gradient trung bình. Trung bình bất biến theo world_size: tốc độ học *(chú thích: độ lớn mỗi bước cập nhật trọng số)* tinh chỉnh ở một rank vẫn dùng được ở bốn rank vì độ lớn gradient mỗi bước không đổi. Allreduce-SUM không chia buộc bạn phải tinh chỉnh lại tốc độ học mỗi lần đổi kích thước cụm. DDP bọc SUM rồi chia; hãy làm tương tự trong bài này.

### Vì sao gom gradient thành xô

Một transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* có hàng nghìn tensor tham số. Mỗi tensor một allreduce phải trả sàn độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* của gloo hàng nghìn lần. DDP nhóm gradient thành các xô ~25 MB và phát một allreduce cho mỗi xô. Tổng số byte qua đường truyền giữ nguyên nhưng độ trễ được phân bổ trên cả xô. Với mô hình tí hon của bài này, ta gom tất cả vào một xô; cấu trúc mới là thứ mang sang được.

### Vì sao cố định seed

Mọi rank phải gọi `torch.manual_seed(seed + rank)` để xáo trộn nhưng `torch.manual_seed(seed)` cho khởi tạo tham số. Dùng chung một seed để xáo trộn nghĩa là mọi rank thấy cùng thứ tự lô (phá vỡ data parallel). Với tham số, broadcast từ rank 0 lúc khởi tạo là thứ làm các bản sao giống hệt nhau, và nó ghi đè bất cứ thứ gì mỗi rank đã khởi tạo. Seed khởi tạo dùng chung là lớp dự phòng: nếu broadcast bị bỏ qua hoặc hỏng, khởi tạo riêng theo rank cho mỗi bản sao trọng số khởi đầu khác nhau, và đồng bộ gradient một mình không bao giờ kéo chúng về nhau. Làm đúng mẫu seed hoặc bài kiểm thử tương đương tham số sẽ thất bại ở bước 1.

![Sơ đồ minh họa](assets/ci-ddp-grad-sync.png)

## Xây dựng

`code/main.py` cài đặt:

- `MiniMLP`: một MLP 3 lớp đủ nhỏ để hội tụ trong vài giây, đủ lớn để phơi bày cách nối ghép.
- `DistributedDataParallel(model, world_size)`: broadcast tham số lúc khởi tạo, trả về lớp bọc có `sync_grads` chia gradient đã cộng dồn từ allreduce cho world_size.
- `worker(rank, world_size, ...)`: vòng lặp huấn luyện đầy đủ với khởi tạo `torch.distributed` qua gloo, lan truyền xuôi, ngược, đồng bộ, bước tối ưu.
- `_reference_single_process_loop(...)`: huấn luyện cùng mô hình trên cùng dữ liệu tuần tự trên một rank, được bài kiểm thử dùng để so khớp tương đương tham số từng byte sau mỗi bước.

Chạy nó:

```bash
python3 code/main.py
```

Đầu ra: bảng huấn luyện theo từng bước so sánh loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* và checksum tham số của tiến trình đơn với lần chạy DDP trên 4 rank. Hai đường đi cho ra đường cong loss giống hệt đến epsilon của float, chứng minh đồng bộ gradient là đúng.

## Các mẫu trong hệ thống thật

Ba mẫu củng cố DDP đủ chắc để đưa lên production.

**Tìm tham số không dùng.** Một số nhánh lan truyền xuôi bỏ qua tham số có điều kiện (thoát sớm, router mixture-of-experts). Tham số bị bỏ qua không có gradient, nhưng hook bucket-ready của DDP vẫn chờ chúng và allreduce bị deadlock. `find_unused_parameters=True` bảo DDP xem tham số nào nhận gradient trước khi rút gọn. Chi phí là một lần duyệt đồ thị mỗi bước, nên hãy để tắt trừ khi lượt lan truyền xuôi của bạn phân nhánh.

**Tối ưu đồ thị tĩnh.** Khi lượt lan truyền xuôi ổn định qua các bước, `static_graph=True` cho DDP tính trước lịch xô. Tối ưu này quan trọng ở quy mô lớn: tính trước tiết kiệm vài ms mỗi bước, cộng dồn qua 10000 bước.

**Tích lũy gradient cần cẩn thận.** Tích lũy gradient qua K microbatch mà không đồng bộ từng microbatch là thắng lợi thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* 10 lần. DDP cung cấp `no_sync()` như một trình quản lý ngữ cảnh tạm dừng allreduce sau lan truyền ngược. Quên trình quản lý đó là bạn allreduce K lần vô ích; thông lượng rơi xuống sàn.

## Sử dụng nó

Các mẫu trong production:

- **PyTorch DDP.** Bản cài đặt kinh điển. `torch.nn.parallel.DistributedDataParallel(model)` nối gom xô, chồng lấp, và ngữ cảnh no_sync.
- **HuggingFace Accelerate.** Thêm bộ khởi chạy xử lý biến môi trường `torchrun` và bọc mô hình. Vẫn là DDP đó dưới lớp vỏ.
- **Megatron-LM data parallel.** Kết hợp DDP với tensor parallel cho mô hình lớn; phần data-parallel vẫn là mẫu allreduce-sau-lan-truyền-ngược đó.

## Đưa lên production

Bài 78 (phân mảnh ZeRO) thay allreduce theo từng tham số bằng reduce_scatter để mỗi rank chỉ lưu mảnh trạng thái bộ tối ưu của mình. Bài 81 kết hợp DDP với ZeRO thành bản demo đầu-cuối.

## Bài tập

1. Thêm các xô gradient có kích thước cấu hình được và đo tốc độ so với một allreduce cho mỗi tham số trên một mô hình sâu hơn.
2. Cài đặt `no_sync()` như một trình quản lý ngữ cảnh và kiểm chứng tích lũy gradient khớp với đường cơ sở tiến trình đơn qua K microbatch.
3. Thêm chế độ `find_unused_parameters` nơi lượt lan truyền xuôi đôi khi bỏ qua một trong các lớp MLP; không có cờ thì lần chạy nên bị deadlock.
4. Thay gloo bằng đồng bộ chỉ dùng `torch.distributed.barrier()` để cảm nhận khác biệt giữa đồng bộ dựa trên allreduce và dựa trên barrier.
5. Đo overhead đồng bộ gradient như một phần của thời gian bước với kích thước lô 1, 16, 256 và giải thích cách tăng theo quy mô.

## Thuật ngữ chính

| Thuật ngữ | Người ta nói | Nó thực sự nghĩa là |
|------|----------------|------------------------|
| DDP | "Data parallel" | Lớp bọc broadcast tham số và allreduce gradient mỗi bước |
| Bucket | "Gộp gradient" | Nhóm N allreduce nhỏ thành một allreduce lớn |
| Overlap | "Che giấu giao tiếp" | Phát allreduce trong lúc các lớp sau vẫn tính lan truyền ngược |
| no_sync | "Tích lũy" | Bỏ qua allreduce sau lan truyền ngược để tích lũy gradient |
| find_unused | "Lan truyền xuôi phân nhánh" | Phát hiện tham số không có gradient trước khi rút gọn |

## Đọc thêm

- [PyTorch DistributedDataParallel docs](https://pytorch.org/docs/stable/generated/torch.nn.parallel.DistributedDataParallel.html)
- [PyTorch DDP internals tutorial](https://pytorch.org/tutorials/intermediate/ddp_tutorial.html)
- [Li et al, PyTorch Distributed: Experiences on Accelerating Data Parallel Training](https://arxiv.org/abs/2006.15704)
- Phase 19 Bài 76 - các phép tập thể mà DDP được xây trên
- Phase 19 Bài 78 - phân mảnh ZeRO thay allreduce theo tham số bằng reduce_scatter

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/collective-ops-from-scratch) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/zero-parameter-sharding)
