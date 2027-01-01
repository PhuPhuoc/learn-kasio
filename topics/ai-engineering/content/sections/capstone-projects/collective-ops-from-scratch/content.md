---
schema: 1
id: collective-ops-from-scratch
legacyId: phase-19-capstone-projects/76-collective-ops-from-scratch
title: Các phép giao tiếp tập thể từ đầu
order: 74
numLabel: "76"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 Track C các bài 42-49
summary: Bốn phép giao tiếp tập thể giữ cho huấn luyện phân tán đứng vững là
  allreduce, broadcast, allgather, và reduce_scatter. Mọi nguyên thủy khác mà
  một framework huấn luyện cung cấp đều là lớp bọc quanh chúng. Hãy xây chúng
  một lần trên lưới `multiprocessing.Queue`, kiểm chứng chúng với một bản tham
  chiếu, và phần còn lại của track trở thành việc nối ghép.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/76-collective-ops-from-scratch/docs/en.md
---

## Mục tiêu học tập

- Cài đặt ring allreduce theo hai lượt (reduce-scatter rồi allgather) và chứng minh lượng giao tiếp mỗi rank là 2(N-1)/N byte cho mỗi phần tử.
- Xây broadcast, allgather, và reduce_scatter trên nền các lệnh gửi điểm-điểm qua `multiprocessing.Queue`.
- Kiểm chứng mọi nguyên thủy với bản tham chiếu `torch.distributed` chế độ gloo trên cùng đầu vào.
- Bảo vệ lựa chọn ring so với tree dựa trên hình dạng cụm, sàn độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, và trần băng thông.

## Vấn đề

Một allreduce ngây thơ trên N rank gửi tensor N lần tới root và broadcast N lần trở lại. Băng thông tăng theo $O(N)$ mỗi rank, root trở thành nút cổ chai, và sàn thời gian thực tế là liên kết chậm nhất nhân N. Ring allreduce trải phẳng điều đó thành $ 2(N-1)$ mảnh kích thước $ T/N $, nên số byte mỗi rank giảm còn $ 2T(N-1)/N $, tiến tới $ 2T $ khi N tăng và không bao giờ vượt quá nó, bất kể kích thước cụm. Tree allreduce thắng với N nhỏ và liên kết độ trễ cao vì độ sâu là $\log_2(N)$ bước nhảy thay vì $ 2(N-1)$. Chọn sai topology cho hình dạng cụm và GPU chậm nhất sẽ định đoạt thời gian mỗi bước.

Mọi framework huấn luyện phân tán bạn đọc trong track này đều phụ thuộc vào bốn nguyên thủy này. PyTorch DDP đồng bộ gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* bằng một allreduce cho mỗi xô tham số. ZeRO chia sẻ trạng thái bộ tối ưu bằng reduce_scatter và broadcast tham số đã cập nhật bằng allgather. FSDP biến toàn bộ lượt lan truyền xuôi thành allgather cộng reduce_scatter. Pipeline song song cần broadcast cho activation giữa các nhóm giai đoạn. Nếu bạn không thể cài đặt bốn phép giao tiếp tập thể, bạn không thể lý giải vì sao huấn luyện bị treo, vì sao gradient lệch xuất hiện ở rank 3, hay vì sao bong bóng pipeline tăng gấp đôi khi bạn đổi topology.

## Khái niệm

```mermaid
flowchart LR
  R0[rank 0] --> Q01[(queue 0 to 1)]
  Q01 --> R1[rank 1]
  R1 --> Q12[(queue 1 to 2)]
  Q12 --> R2[rank 2]
  R2 --> Q23[(queue 2 to 3)]
  Q23 --> R3[rank 3]
  R3 --> Q30[(queue 3 to 0)]
  Q30 --> R0
```

### Ring allreduce trong hai lượt

Chia tensor thành N mảnh bằng nhau, đánh chỉ số 0..N-1. Mỗi rank sở hữu mảnh có chỉ số bằng rank của nó. Lượt 1, reduce-scatter, chạy N-1 bước. Ở bước s, rank r gửi mảnh (r - s) mod N tới rank (r + 1) mod N và nhận mảnh (r - s - 1) mod N từ rank (r - 1) mod N, cộng dồn mảnh nhận được vào bản sao cục bộ. Sau N-1 bước, rank r sở hữu tổng đầy đủ cho mảnh r. Lượt 2, allgather, chạy thêm N-1 bước và xoay các mảnh đã hoàn tất quanh vòng cho đến khi mọi rank nắm tổng đầy đủ cho mọi mảnh.

| Nguyên thủy | Byte mỗi rank | Số bước | Khi nào dùng |
|-----------|---------------|-------|-------------|
| Ring allreduce | 2T(N-1)/N | 2(N-1) | T lớn, cụm đồng nhất đường truyền lớn |
| Tree allreduce | T log2(N) | 2 log2(N) | T nhỏ hoặc liên kết độ trễ cao |
| Broadcast | T | cây log2(N) | Khởi tạo tham số, cấu hình vô hướng |
| Allgather | T(N-1)/N | N-1 | Lan truyền xuôi phân mảnh, ZeRO unshard |
| Reduce_scatter | T(N-1)/N | N-1 | Phân mảnh gradient của ZeRO |

### Lưới queue thay cho NCCL

NCCL chạy trên PCIe và NVLink với các phép rút gọn được nạp cứng ở tầng phần cứng. Trên CPU bạn không có điều đó. Một `multiprocessing.Queue` cho mỗi cạnh vòng cho bạn giao nhận điểm-điểm có thứ tự với một nhà sản xuất và một nhà tiêu thụ. Phép rút gọn diễn ra trong không gian người dùng, nên bạn trả chi phí overhead Python, nhưng khuôn mẫu đường truyền giống hệt ring allreduce của NCCL. Lý luận về tính đúng đắn trên phiên bản queue thì hành vi cụm sẽ theo sau.

### Kiểm chứng với gloo

Mọi nguyên thủy đi kèm một unit test so sánh đầu ra với `torch.distributed` khởi tạo backend gloo trên cùng tensor với cùng world size. Nếu ring allreduce của bạn lệch với gloo quá epsilon của float32, bài kiểm thử sẽ thất bại. Kiểm chứng với bản tham chiếu là bắt buộc; thiếu nó thì nguyên thủy trông đúng cho đến bước 10000 của một lần huấn luyện thật.

![Sơ đồ minh họa](assets/ci-ring-allreduce.png)

## Xây dựng

`code/main.py` cài đặt:

- Lớp `Mesh` nối N thực thể `multiprocessing.Queue` thành một vòng và cung cấp `send(dst, tensor)` và `recv(src)` cho mỗi rank.
- `ring_allreduce(mesh, rank, world_size, tensor)` chạy thuật toán hai lượt.
- `broadcast(mesh, rank, world_size, tensor, src)` qua một cây logarit.
- `allgather(mesh, rank, world_size, tensor)` dùng N-1 lần xoay.
- `reduce_scatter(mesh, rank, world_size, tensor)` là nửa đầu của allreduce.
- `_gloo_reference(op, world_size, tensor)` chạy cùng đầu vào qua `torch.distributed` với gloo để so sánh từng byte.

Chạy nó:

```bash
python3 code/main.py
```

Đầu ra: bảng kiểm chứng theo từng nguyên thủy so sánh đầu ra của lưới queue và gloo, tiếp theo là bộ đếm byte theo rank chứng minh tỉ lệ 2T(N-1)/N.

## Các mẫu trong hệ thống thật

Có ba mẫu củng cố các nguyên thủy đủ chắc để đưa lên production.

**Gom gradient thành xô trước allreduce.** Một mô hình 1 tỉ tham số có hàng chục nghìn tensor gradient. Mỗi tensor một allreduce phải trả sàn độ trễ N lần. DDP gom gradient thành các xô ~25 MB và phát một allreduce cho mỗi xô; các tensor nhỏ đi nhờ trên lưng các tensor lớn. Không gom xô thì overhead độ trễ chiếm trọn bước.

**Chồng giao tiếp lên tính toán.** Lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))* tính gradient từng lớp theo thứ tự ngược. Ngay khi gradient của lớp cuối sẵn sàng, khởi động allreduce của nó trong lúc lớp tiếp theo vẫn tính toán. PyTorch DDP nối việc này bằng hook bucket-ready. Chồng lấp này giảm một nửa thời gian giao tiếp thấy được khi mạng còn dư.

**Chọn ring hay tree theo kích thước thông điệp, không theo tín ngưỡng.** NCCL cung cấp bộ phát hiện topology chọn ring cho thông điệp trên ~1 MB và tree cho dưới. Điểm giao cắt là băng thông đối độ trễ: trên 1 MB, số hạng băng thông 2T(N-1)/N chiếm ưu thế và ring thắng; dưới 1 MB, số bước log2(N) thắng. Cố định một topology sẽ mất thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* ở kích thước thông điệp sai.

## Sử dụng nó

Các mẫu trong production:

- **PyTorch DDP.** Gọi `dist.all_reduce` trên gradient đã gom xô sau lan truyền ngược. Kích thước xô có thể chỉnh; mặc định 25 MB là hợp lý cho Ethernet 100Gbit.
- **DeepSpeed ZeRO.** Phát reduce_scatter để phân mảnh gradient và allgather để tái dựng toàn bộ tham số trước lượt lan truyền xuôi. Các nguyên thủy của bài này chính xác là những lời gọi ZeRO thực hiện.
- **FSDP.** Lượt lan truyền xuôi bắt đầu bằng allgather để unshard lớp, tính toán, rồi rút gọn bằng reduce_scatter và bỏ phần unshard. Cùng các nguyên thủy, khác lịch trình.

## Đưa lên production

Dùng các nguyên thủy lưới queue trong các bài 77-81. Bài 77 nối allreduce vào DDP. Bài 78 nối reduce_scatter vào ZeRO. Bài 79 di chuyển activation pipeline bằng lệnh gửi/nhận điểm-điểm, không phải một phép tập thể. Bài 81 kết hợp cả bốn vào bản demo đầu-cuối.

## Bài tập

1. Thêm biến thể tree allreduce và chuyển giữa ring và tree theo kích thước thông điệp. Đo điểm giao cắt.
2. Thêm `recv_timeout_ms` để một rank bị treo báo lỗi quá hạn thay vì treo mãi.
3. Thay `multiprocessing.Queue` bằng socket TCP cho bốn nguyên thủy. Cùng các bài kiểm thử, đường truyền thật.
4. Thêm hook đo băng thông để bộ đếm byte mỗi rank ghi ra JSONL.
5. So sánh thời gian thực tế của ring và tree trên 4 rank với tensor kích thước 1KB, 1MB, 16MB. Bảo vệ điểm giao cắt bằng số liệu thực nghiệm.

## Thuật ngữ chính

| Thuật ngữ | Người ta nói | Nó thực sự nghĩa là |
|------|----------------|------------------------|
| Allreduce | "Cộng qua các rank" | Sau lời gọi, mọi rank đều nắm cùng tensor đã rút gọn |
| Ring | "Topology nhanh" | N-1 mảnh kích thước T/N chạy quanh vòng hai lần |
| Tree | "Topology log" | Phép rút gọn theo cây nhị phân; độ sâu là log2(N) bước nhảy |
| Allgather | "Ghép các mảnh" | Mọi rank kết thúc với mảnh của mọi rank khác |
| Reduce_scatter | "Chia tổng" | Mỗi rank kết thúc chỉ với tổng của một mảnh |
| Bucket | "Gộp tensor nhỏ" | Gộp N allreduce nhỏ thành một allreduce lớn |

## Đọc thêm

- [PyTorch Distributed: NCCL collectives](https://pytorch.org/docs/stable/distributed.html#collective-functions)
- [Horovod ring allreduce paper](https://arxiv.org/abs/1802.05799)
- [NCCL topology and algorithm selection](https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/index.html)
- [Patarasuk and Yuan, Bandwidth optimal allreduce algorithms](https://www.cs.fsu.edu/~xyuan/paper/09jpdc.pdf)
- Phase 10 Bài 05 - tổng quan về huấn luyện phân tán
- Phase 19 Bài 77 - DDP nối trên nền các nguyên thủy này

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/end-to-end-eval-runner) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/data-parallel-ddp)
