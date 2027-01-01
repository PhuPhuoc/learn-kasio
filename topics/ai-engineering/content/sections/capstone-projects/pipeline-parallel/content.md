---
schema: 1
id: pipeline-parallel
legacyId: phase-19-capstone-projects/79-pipeline-parallel
title: Song song hóa pipeline và phân tích bong bóng
order: 77
numLabel: "79"
durationMin: 90
type: Xây dựng
language: Python
prereq: Các bài 42-49 của Track C, Phase 19
summary: Song song hóa tensor chia phép nhân ma trận cho các rank. Song song hóa
  pipeline chia mô hình cho các rank, mỗi rank một giai đoạn (stage). Các
  microbatch chảy qua pipeline. Thời gian trống ở đầu và cuối là bong bóng
  (bubble); giảm thiểu nó là toàn bộ kỹ thuật.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/79-pipeline-parallel/docs/en.md
---

## Mục tiêu học tập

- Chia một mô hình tuần tự thành N giai đoạn và mô phỏng một pipeline lan truyền xuôi qua N rank.
- Lập lịch M microbatch chạy qua pipeline bằng lịch GPipe (lấp đầy chỉ bằng lan truyền xuôi, rồi mới lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))*) và tính tỷ lệ bong bóng.
- So sánh bong bóng với lịch 1F1B xen kẽ được dùng trong Megatron-LM và PipeDream.
- Bảo vệ cách phân bổ giai đoạn: tính toán bằng nhau trên mỗi giai đoạn quan trọng hơn số lượng tham số bằng nhau trên mỗi giai đoạn.

## Vấn đề

Một mô hình 70 tỷ tham số ở fp16 cần tới 140 GB chỉ riêng cho các tham số. Không một GPU tiêu dùng nào chứa nổi. ZeRO-3 chia nhỏ các tham số giữa các rank nhưng vẫn yêu cầu mọi rank allgather toàn bộ lớp cho từng bước lan truyền xuôi, phải trả $\log(N)$ chặng trên mỗi lớp. Song song hóa pipeline đi theo một hướng khác: cắt mô hình thành N giai đoạn và đặt một giai đoạn trên mỗi rank. Lan truyền xuôi của lớp 1 hoàn tất trên rank 0 rồi chuyển tensor kích hoạt cho rank 1; rank 1 chạy lớp 2 và chuyển tiếp cho rank 2; cứ thế tiếp tục. Lan truyền ngược chạy theo chiều ngược lại. Bộ nhớ giảm tuyến tính vì mỗi rank chỉ giữ một giai đoạn; tính toán diễn ra tuần tự, và đó chính là vấn đề bong bóng.

Bong bóng là thời gian nhàn rỗi ở đầu pipeline (chờ microbatch đầu tiên tới giai đoạn cuối) và ở cuối (chờ microbatch cuối cùng rút ngược trở lại). Với M microbatch và N giai đoạn, tỷ lệ bong bóng trên mỗi giai đoạn là (N-1)/(M+N-1). Ở M=8, N=4, tỷ lệ đó là 27%. Ở M=64, N=4, nó là 4.5%. Bong bóng co lại khi bạn có nhiều microbatch cho mỗi bước, nghĩa là kích thước batch *(chú thích: nhóm mẫu xử lý cùng lúc)* nhỏ cho mỗi microbatch; đây là ràng buộc định hình thiết kế microbatch.

## Khái niệm

```mermaid
flowchart LR
  R0[rank 0: stage 0 / layer 0] --> R1[rank 1: stage 1 / layer 1]
  R1 --> R2[rank 2: stage 2 / layer 2]
  R2 --> R3[rank 3: stage 3 / loss]
  R3 -.backward.-> R2
  R2 -.backward.-> R1
  R1 -.backward.-> R0
```

### Lịch GPipe

Lấp đầy pipeline theo chiều xuôi bằng toàn bộ M microbatch trước khi bắt đầu bất kỳ lan truyền ngược nào; sau đó rút cạn theo chiều ngược lại. Các kích hoạt từ mọi microbatch phải được giữ lại cho tới lượt lan truyền ngược của nó, nên bộ nhớ tăng tuyến tính theo M. Lan truyền xuôi mất M+N-1 chu kỳ, lan truyền ngược mất thêm M+N-1 chu kỳ. Công việc hữu ích trên mỗi giai đoạn là 2M chu kỳ; bong bóng trên mỗi giai đoạn là 2(N-1) chu kỳ. Tỷ lệ bong bóng là (N-1)/(M+N-1) khi mỗi lượt lan truyền xuôi và lan truyền ngược mất một đơn vị thời gian. Chọn M lớn hơn N rất nhiều sẽ che khuất bong bóng.

### Lịch 1F1B

Xen kẽ: ngay khi lượt lan truyền xuôi của một microbatch chạm tới giai đoạn cuối, bắt đầu lượt lan truyền ngược của nó và để nó chảy ngược trở lại. Lịch này luân phiên một lượt xuôi và một lượt ngược trên mỗi giai đoạn. Bong bóng vẫn là N-1 nhưng bộ nhớ kích hoạt bị giới hạn bởi độ sâu pipeline, không phải số lượng microbatch. Các pipeline trong production dùng 1F1B (Megatron, PipeDream). Bài học triển khai GPipe trước vì nó đơn giản hơn, còn 1F1B là bài tập.

### Vì sao tính toán bằng nhau trên mỗi giai đoạn quan trọng

Nếu giai đoạn 0 mất 50 ms và giai đoạn 1 mất 100 ms, mọi chu kỳ đều bị chặn bởi giai đoạn 1. Các giai đoạn khác nhàn rỗi 50 ms mỗi chu kỳ để chờ giai đoạn 1 giải phóng. Số tham số bằng nhau là trục sai: tính toán của transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* bị chi phối bởi attention cộng MLP trên mỗi lớp, còn các lớp embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* có nhiều tham số nhưng ít tính toán. Việc phân bổ giai đoạn nên cân bằng FLOPs trên mỗi giai đoạn, không phải trọng số trên mỗi giai đoạn.

### Microbatch so với batch

Một pipeline chạy M microbatch, mỗi microbatch có kích thước B. Kích thước batch hiệu dụng là M*B. Gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* ở cuối một bước pipeline là gradient trên M*B ví dụ đã gộp lại. Tỷ lệ bong bóng phụ thuộc vào M; bộ tối ưu thấy M*B. Điều chỉnh M nghĩa là đánh đổi giữa bong bóng (giảm khi M cao) và bộ nhớ trên mỗi microbatch (bộ nhớ kích hoạt tăng khi M cao đối với GPipe).

![Sơ đồ minh họa](assets/cd-pipeline-bubble.png)

## Xây dựng

`code/main.py` triển khai:

- `PipelineStage`: một `nn.Module` nhỏ giữ các tham số của một giai đoạn và cung cấp `forward(activation)`.
- `Pipeline(stages, num_microbatches)`: điều phối lịch GPipe trên các giai đoạn mô phỏng, dùng thời gian thực tế mô phỏng cho từng giai đoạn.
- `bubble_fraction(num_stages, num_microbatches)`: công thức dạng đóng (N-1)/(M+N-1).
- Một bản demo 4 giai đoạn in vết chạy của từng microbatch và tỷ lệ bong bóng đo được.

Chạy nó:

```bash
python3 code/main.py
```

Kết quả: biểu đồ Gantt giai đoạn theo microbatch và phần trăm bong bóng so với dự đoán từ công thức dạng đóng.

## Các mẫu production trong thực tế

Ba mẫu giúp song song hóa pipeline đủ vững chắc để triển khai.

**Checkpoint kích hoạt đi đôi với pipeline.** Với M microbatch đang bay trong GPipe, bộ nhớ kích hoạt bằng M lần bộ nhớ của một microbatch. Checkpoint kích hoạt tính lại lượt lan truyền xuôi vào lúc lan truyền ngược, đánh đổi tính toán để lấy bộ nhớ; sự kết hợp này giúp pipeline khả thi với chuỗi dài.

**Cân bằng giai đoạn phải được đo, không phải giả định.** Các nhóm production chạy một lượt profiling đo tính toán thực tế trên từng lớp (FLOPs và thời gian thực tế) trên phần cứng mục tiêu, rồi phân chia dựa trên phép đo đó. Cờ `--num-layers-per-stage` của Megatron-LM chấp nhận một danh sách để cho phép số lớp không đều khi các giai đoạn có chi phí tính toán khác nhau trên mỗi lớp.

**Lịch gửi-nhận phải tránh deadlock.** Một pipeline mà mọi giai đoạn đều gửi trước khi nhận sẽ deadlock trên đường truyền. Cách khắc phục tiêu chuẩn là xen kẽ: các giai đoạn rank chẵn gửi trước rồi nhận, các giai đoạn rank lẻ nhận trước rồi gửi. Bài học lập lịch các rank một cách tường minh để thấy rõ mẫu này.

## Sử dụng

Các mẫu production:

- **Megatron-LM.** Tài liệu tham chiếu cho song song hóa pipeline ở quy mô lớn. Dùng 1F1B và hỗ trợ kết hợp song song tensor + pipeline + dữ liệu.
- **DeepSpeed Pipeline.** Tích hợp với ZeRO; ZeRO-1 + pipeline là sự kết hợp phổ biến cho những mô hình mở lớn nhất.
- **PyTorch Pipe.** Lớp bao pipeline gốc của PyTorch, xây dựng trên `torch.distributed.pipeline.sync.Pipe`.

## Đưa vào vận hành

Bài 80 lưu các mảnh tham số theo giai đoạn vào checkpoint phân mảnh. Bài 81 kết hợp DDP + ZeRO + pipeline trong bản demo đầu-cuối (về ý tưởng; bản demo giữ pipeline ở dạng mô phỏng khi chạy).

## Bài tập

1. Triển khai 1F1B và xác minh tỷ lệ bong bóng khớp với GPipe nhưng bộ nhớ kích hoạt bị giới hạn.
2. Profile thời gian thực tế trên từng giai đoạn với một mô hình sâu hơn và cân bằng lại các giai đoạn theo thời gian đo được.
3. Thêm tích lũy gradient qua các microbatch của pipeline và kiểm tra gradient bằng với gradient của lượt lan truyền xuôi toàn batch tương đương.
4. Kết hợp pipeline với checkpoint kích hoạt và đo mức giảm bộ nhớ so với chi phí tính toán.
5. Kết hợp pipeline với DDP (mỗi rank pipeline được nhân bản trên một nhóm song song dữ liệu) và suy luận qua lịch 2D.

## Thuật ngữ chính

| Thuật ngữ | Người ta thường nói | Ý nghĩa thực sự |
|------|----------------|------------------------|
| Pipeline | "Song song theo chiều sâu mô hình" | Mỗi rank một giai đoạn, kích hoạt chảy từ giai đoạn này sang giai đoạn khác |
| Bong bóng | "Thời gian nhàn rỗi của pipeline" | (N-1) bước ở đầu + cuối khi một số giai đoạn không có việc |
| Microbatch | "Một lát của batch" | Một đơn vị lan truyền xuôi/ngược; bong bóng co lại khi M tăng |
| GPipe | "Lấp đầy rồi rút cạn" | Toàn bộ M lượt xuôi trước mọi lượt ngược; bộ nhớ kích hoạt cao |
| 1F1B | "Lịch xen kẽ" | Một lượt xuôi một lượt ngược trên mỗi giai đoạn; bộ nhớ kích hoạt bị giới hạn |

## Đọc thêm

- [Huang et al, GPipe: Efficient Training of Giant Neural Networks](https://arxiv.org/abs/1811.06965)
- [Narayanan et al, PipeDream: Generalized Pipeline Parallelism for DNN Training](https://arxiv.org/abs/1806.03377)
- [Tài liệu song song hóa pipeline của Megatron-LM](https://github.com/NVIDIA/Megatron-LM)
- Phase 19 Bài 76 - các primitive gửi/nhận mà lịch này sử dụng
- Phase 19 Bài 78 - ZeRO trực giao với pipeline và thường được kết hợp

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/zero-parameter-sharding) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/checkpoint-sharded-resume)
