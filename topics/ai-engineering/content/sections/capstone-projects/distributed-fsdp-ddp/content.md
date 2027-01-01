---
schema: 1
id: distributed-fsdp-ddp
legacyId: phase-19-capstone-projects/48-distributed-fsdp-ddp
title: Data Parallel phân tán (DDP) và FSDP từ đầu
order: 46
numLabel: "48"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 bài 42 đến 45
summary: Huấn luyện đa rank chỉ gồm hai phép collective và một quy tắc.
  Broadcast tham số lúc khởi tạo, lấy trung bình gradient sau lan truyền ngược,
  và không bao giờ để các rank bất đồng về bước hiện tại của chúng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/48-distributed-fsdp-ddp/docs/en.md
---

## Mục tiêu học tập

- Dựng một process group trên N rank với backend `gloo`, không cần phần cứng đặc biệt.
- Cài đặt một wrapper DDP tối giản broadcast tham số lúc khởi tạo và all-reduce gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* sau lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))*.
- Chứng minh rằng all-reduce gradient của từng rank khớp với gradient một tiến trình trên đầu vào được nối lại.
- Phác thảo việc phân mảnh tham số của FSDP: mỗi rank giữ một lát cắt, tensor đầy đủ được gom lại cho lượt forward rồi bỏ đi sau đó.

## Vấn đề

Mô hình vừa trên một thiết bị. Tập dữ liệu thì không. Ngân sách tối ưu nói rằng bạn muốn thấy số ví dụ mỗi giây đồng hồ gấp N lần. Đòn bẩy đầu tiên là data parallel: mỗi rank chạy cùng mô hình trên một lát cắt khác của batch *(chú thích: nhóm mẫu xử lý cùng lúc)*, rồi lấy trung bình gradient trước bước cập nhật optimizer. Đòn bẩy thứ hai là FSDP: mô hình cũng không vừa trên một thiết bị, nên mỗi rank giữ một phần của mọi tham số và dựng lại các tensor đầy đủ theo từng lớp trong lượt forward.

Cái khó nằm ở việc ghi sổ sách. Nếu tham số lệch nhau giữa các rank, lần chạy sẽ hỏng âm thầm. Nếu bạn lấy trung bình gradient nhưng không lấy trung bình loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*, bảng điều khiển sẽ nói dối. Nếu backend collective không thống nhất được topology, lần chạy sẽ treo mãi mãi. Cách khắc phục là tự viết các phép collective bằng tay một lần và không tin bất kỳ wrapper nào mà bạn không thể tái tạo.

Bài này chạy trên CPU. Không giả định có CUDA. Backend `gloo` có sẵn trong mọi bản dựng PyTorch và chấp nhận các worker `torch.multiprocessing`; cùng đoạn mã này chuyển sang `nccl` trên một node nhiều GPU mà không cần đổi cấu trúc.

## Khái niệm

```mermaid
flowchart TB
  init[rank 0 process] --> seed[seed model on rank 0]
  init --> spawn[spawn ranks 1..N-1]
  spawn --> pg[init_process_group: backend, world_size, master_addr, master_port]
  pg --> bcast[broadcast model parameters from rank 0]
  bcast --> loop[training loop per rank]
  loop --> shard[each rank: own slice of the batch]
  shard --> fwd[forward + backward locally]
  fwd --> ar[all_reduce gradients, divide by world_size]
  ar --> step[optimizer.step on every rank with the same gradient]
  step --> loop
```

### Hai phép collective quan trọng

| Collective | Nó làm gì | Khi nào |
|------------|-----------|---------|
| `broadcast` | Sao chép một tensor từ một rank sang tất cả các rank khác | Khởi tạo tham số, trạng thái scheduler, mọi đồng bộ một-tới-tất-cả |
| `all_reduce` | Cộng (hoặc lấy trung bình, hoặc lấy max) một tensor trên mọi rank, mọi rank nhận cùng kết quả | Lấy trung bình gradient sau lan truyền ngược |
| `all_gather` | Mỗi rank đóng góp một tensor, mọi rank nhận phép nối của chúng | Thu thập logits, unshard tham số của FSDP |

Hợp đồng của DDP là `broadcast` lúc khởi tạo và `all_reduce` sau lan truyền ngược. Bản phác thảo FSDP thêm `all_gather` trước lượt forward của mỗi lớp.

### Lấy trung bình gradient khớp với gradient một tiến trình

Một mô hình được huấn luyện trên batch B ví dụ chia cho N rank phải tạo ra cùng gradient với một tiến trình huấn luyện trên batch N*B. Mẹo là cộng gradient của từng rank rồi chia cho N sẽ cho gradient của loss trung bình, đúng bằng kết quả mà cross entropy với reduction mean tạo ra trên toàn batch. Mã của bài khẳng định điều này với `max-abs-diff < 1e-3` giữa gradient all-reduce thủ công và gradient tham chiếu của một tiến trình.

### Bản phác thảo FSDP

```mermaid
flowchart LR
  param[full parameter] --> split[split into N equal flat shards]
  split --> r0[rank 0 holds shard 0]
  split --> r1[rank 1 holds shard 1]
  split --> rN[rank N-1 holds shard N-1]
  r0 --> gather[all_gather before forward]
  r1 --> gather
  rN --> gather
  gather --> full[full tensor on every rank]
  full --> fwd[forward through this layer]
  fwd --> drop[drop full tensor, keep only the shard]
```

Lợi ích bộ nhớ là chính xác: bộ nhớ tham số trên mỗi rank giảm xuống còn 1/N. Cái giá là phép gather, phải trả ở mỗi lượt forward. FSDP trong sản xuất chồng chéo phép gather với tính toán của lớp trước nên chi phí thời gian đồng hồ nhỏ hơn nhiều so với tính toán ngây thơ dự đoán. Bài thực hành thực hiện vòng khứ hồi trên từng tham số và khẳng định bản dựng lại bằng bit với bản gốc.

### CPU và backend gloo

CUDA là mục tiêu sản xuất, nhưng các đường mã tương tự cũng tồn tại trên CPU. `gloo` là backend collective cho CPU. Nó chậm hơn `nccl` trên GPU hàng bậc độ lớn, nhưng bề mặt API giống hệt nhau. Process group của bài được khởi tạo với `backend="gloo"` và các rank được sinh bằng `torch.multiprocessing` thay vì `torchrun`; cả hai cuối cùng đều tới cùng các lệnh gọi `torch.distributed`. Trên một node nhiều GPU, thay đổi duy nhất là `backend="nccl"`, tensor trên thiết bị, và dùng `torchrun` để khởi chạy.

![Sơ đồ minh họa](assets/cg-allreduce-ring.png)

## Xây dựng nó

`code/main.py` là sản phẩm chạy được.

### Bước 1: dựng process group

```python
os.environ["MASTER_ADDR"] = "127.0.0.1"
os.environ["MASTER_PORT"] = str(port)
dist.init_process_group(backend="gloo", rank=rank, world_size=world_size)
```

`MASTER_ADDR` và `MASTER_PORT` là điểm hẹn: mọi rank gọi tới cùng một cổng trên cùng một máy. Bài chọn một cổng trống bằng thủ thuật bind-rồi-đóng để tránh đụng nhau khi nhiều lần chạy dùng chung một máy.

### Bước 2: broadcast lúc khởi tạo

`MinimalDDP.__init__` duyệt mọi tham số và buffer rồi gọi `dist.broadcast(tensor, src=0)`. Giá trị của rank 0 trở thành giá trị khởi tạo chuẩn. Nếu không có bước này, mỗi rank khởi tạo bằng seed riêng và các rank lệch nhau ngay từ bước một.

### Bước 3: all-reduce gradient sau lan truyền ngược

```python
def all_reduce_grads_(module, world_size):
    for p in module.parameters():
        if p.grad is None:
            p.grad = torch.zeros_like(p.data)
        dist.all_reduce(p.grad.data, op=dist.ReduceOp.SUM)
        p.grad.data.div_(world_size)
```

Mọi rank đều nhận cùng gradient trung bình. Bước cập nhật optimizer giờ là một hàm của cùng đầu vào trên mọi rank, đó là lý do các tham số giữ đồng bộ suốt lần chạy.

### Bước 4: chứng minh sự tương đương

`manual_all_reduce_matches_single_process` dựng cùng mô hình trên rank 0 và so sánh gradient sau all-reduce với gradient mà một tiến trình sẽ tính trên đầu vào được nối lại. Max-abs-diff vào khoảng 1e-8.

### Bước 5: vòng khứ hồi FSDP

`fsdp_round_trip_sketch` làm phẳng từng tham số, đệm để thành bội số của `world_size`, cắt lát, all-gather, rồi bỏ phần đệm. Bản dựng lại trên mỗi rank bằng bản gốc. Đây là bước unshard; bước nghịch đảo (re-shard sau forward) chỉ là cắt một lát từ tensor đã gather.

Chạy nó:

```bash
python3 code/main.py
```

World size mặc định là 2. Hai tiến trình CPU được sinh ra, nói chuyện với nhau qua `gloo`, và thoát với mã 0. Tệp đầu ra `outputs/ddp-demo.json` ghi lại tổng tham số theo từng rank, chuẩn gradient sau all-reduce, kết quả vòng khứ hồi FSDP, và độ lệch gradient giữa bản thủ công và bản tham chiếu.

## Sử dụng nó

Các chồng huấn luyện trong sản xuất gọi đúng những primitive này. `DistributedDataParallel` của PyTorch bổ sung: các hook gradient sau lan truyền ngược giúp chồng chéo all-reduce với lan truyền ngược, all-reduce theo nhóm (bucketed) gộp nhiều gradient nhỏ vào một collective, và ngữ cảnh `no_sync` mà bài 46 đã dùng.

FSDP của PyTorch bổ sung: một góc nhìn tham số phẳng cho mỗi lớp để mỗi rank giữ một buffer liền mạch, chồng chéo việc unshard lớp kế tiếp với tính toán lớp hiện tại, và tùy chọn offload các mảnh shard lên CPU.

Hình dáng vẫn như vậy: broadcast lúc khởi động, reduce sau lan truyền ngược, phân mảnh tham số khi chúng không còn vừa.

## Giao đi

`outputs/skill-distributed-fsdp-ddp.md` mang theo công thức cho một script huấn luyện mới: dựng process group với `gloo` cho CPU và `nccl` cho GPU, bọc mô hình trong một lớp vỏ DDP broadcast lúc khởi tạo và reduce sau lan truyền ngược, tùy chọn phân mảnh tham số bằng mẫu all_gather từ bản phác thảo FSDP.

## Bài tập

1. Chạy với `--world-size 4` và xác nhận độ chênh tham số vẫn dưới 1e-3 suốt lần chạy.
2. Thay việc lấy trung bình thủ công bằng `dist.all_reduce(op=dist.ReduceOp.AVG)` và đo khác biệt về thời gian.
3. Thêm hook sau lan truyền ngược vào wrapper DDP để all-reduce chồng chéo với phần còn lại của lan truyền ngược; đo cải thiện về thời gian đồng hồ.
4. Cài đặt bước re-shard của FSDP: sau lượt forward, thay tensor đầy đủ bằng mảnh shard cục bộ một lần nữa. Xác nhận bộ nhớ trên mỗi rank giảm.
5. Chuyển backend sang `nccl` trên một máy có CUDA. Ghi chú biến môi trường nào thay đổi và biến nào giữ nguyên.

## Thuật ngữ chính

| Thuật ngữ | Người ta nói gì | Nó thực sự nghĩa là gì |
|-----------|-----------------|------------------------|
| Backend | "gloo hoặc nccl" | Thư viện cài đặt các phép collective; gloo cho CPU, nccl cho GPU |
| World size | "Tổng số rank" | Số tiến trình trong nhóm; nhóm là đơn vị mà các collective tác động lên |
| Rank | "Id worker" | Định danh tiến trình trong nhóm, đánh số từ 0 |
| All-reduce | "Cộng gradient" | Cộng một tensor trên mọi rank, mọi rank kết thúc với cùng kết quả |
| Unshard | "Gom tham số" | Dựng lại tensor đầy đủ từ các lát cắt của từng rank qua all_gather |

## Đọc thêm

- Tài liệu `torch.distributed` của PyTorch về ngữ nghĩa collective mà bài này dựa vào.
- Danh sách collective của thư viện `gloo`, có hình dáng giống hệt các primitive `nccl` chạy trên CUDA.
- Phase 19 bài 46 về mẫu tích lũy gradient bọc all-reduce của DDP trong `no_sync`.
- Phase 19 bài 47 về bố cục checkpoint tồn tại qua các lần chạy DDP và FSDP.
- Tài liệu FSDP của PyTorch về cài đặt sản xuất của việc phân mảnh tham số được phác thảo ở đây.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/checkpoint-save-resume) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/lm-eval-harness)
