---
schema: 1
id: zero-parameter-sharding
legacyId: phase-19-capstone-projects/78-zero-parameter-sharding
title: Phân mảnh trạng thái bộ tối ưu ZeRO
order: 76
numLabel: "78"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 Track C các bài 42-49
summary: Adam lưu hai ước lượng moment cho mỗi tham số, cả hai đều float32. Một
  mô hình 7 tỉ tham số mang 56 GB trạng thái bộ tối ưu. ZeRO giai đoạn 1 phân
  mảnh nó trên N rank; mỗi rank sở hữu 1/N bộ tối ưu. Sau bước cục bộ, các mảnh
  tham số đã cập nhật broadcast trở lại, mọi rank dựng lại mô hình đầy đủ, và
  bước tiếp theo bắt đầu. Lợi ích là mức giảm bộ nhớ tuyến tính trên phân bổ đơn
  lẻ lớn nhất trong ngăn xếp huấn luyện.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/78-zero-parameter-sharding/docs/en.md
---

## Mục tiêu học tập

- Phân mảnh trạng thái bộ tối ưu (moment thứ nhất, moment thứ hai, bản sao master fp32) trên N rank để mỗi rank sở hữu 1/N.
- Dùng reduce_scatter để chuyển cho mỗi rank chỉ tổng gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* của mảnh nó, rồi allgather để broadcast các mảnh tham số đã cập nhật trở lại.
- Tính bảng tiết kiệm bộ nhớ cho giai đoạn 1, giai đoạn 2, giai đoạn 3 so với DDP nguyên bản.
- Bảo vệ lựa chọn giai đoạn 1 so với 2 so với 3 dựa trên kích thước mô hình và ngân sách băng thông.

## Vấn đề

DDP nguyên bản sao chép mọi thứ: tham số, gradient, và trạng thái bộ tối ưu có mặt đầy đủ trên mỗi rank. Với mô hình 7 tỉ tham số ở fp16, nghĩa là 14 GB tham số, 14 GB gradient, và 56 GB trạng thái bộ tối ưu (hai moment Adam float32) mỗi rank. Huấn luyện độ chính xác hỗn hợp thêm 28 GB bản sao master float32 của trọng số lên trên. Trạng thái bộ tối ưu là số hạng lớn nhất và dễ phân mảnh nhất vì nó chỉ được chạm tới trong bước tối ưu, không trong lượt lan truyền xuôi hay ngược.

ZeRO giai đoạn 1 phân mảnh trạng thái bộ tối ưu. Mỗi rank giữ 1/N các moment Adam. Sau lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))*, thay vì allreduce toàn bộ gradient rồi bước cục bộ, ZeRO reduce_scatter để mỗi rank chỉ nhận tổng gradient của mảnh nó. Rank áp bước bộ tối ưu lên mảnh tham số master của nó. Các mảnh tham số đã cập nhật sau đó allgather trở lại để mọi rank có toàn bộ mô hình cho lượt lan truyền xuôi kế tiếp. Bộ nhớ bộ tối ưu giảm đi N lần. Lưu lượng đường truyền mỗi bước bằng DDP: một reduce_scatter cộng một allgather bằng một allreduce về băng thông. Bộ nhớ thắng, thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* giữ nguyên.

## Khái niệm

```mermaid
flowchart TD
  A[forward + backward on full model] --> B[grads complete on every rank]
  B --> C[reduce_scatter grads]
  C --> D[rank r holds summed grad shard r]
  D --> E[Adam step on shard r using local optimiser state]
  E --> F[updated param shard r]
  F --> G[allgather param shards]
  G --> H[next forward sees full model again]
```

### Các giai đoạn của ZeRO

| Giai đoạn | Phần được phân mảnh | Bộ nhớ mỗi rank | Giao tiếp mỗi bước |
|-------|----------------|------------------|---------------|
| DDP | không gì | tham số + gradient + bộ tối ưu | 1x allreduce |
| ZeRO-1 | trạng thái bộ tối ưu | tham số + gradient + bộ tối ưu/N | 1x reduce_scatter + 1x allgather |
| ZeRO-2 | bộ tối ưu + gradient | tham số + gradient/N + bộ tối ưu/N | 1x reduce_scatter + 1x allgather |
| ZeRO-3 | bộ tối ưu + gradient + tham số | tham số/N + gradient/N + bộ tối ưu/N | 1x allgather mỗi lớp + 1x reduce_scatter mỗi lớp |

Giai đoạn 1 là thắng lợi rẻ nhất vì trạng thái bộ tối ưu chiếm ưu thế trong ngân sách. Giai đoạn 2 cần logic tích lũy mảnh gradient nhưng băng thông như nhau. Giai đoạn 3 (FSDP) trả giao tiếp theo lớp cho mọi lượt lan truyền xuôi và ngược, đổi lấy mức giảm bộ nhớ từ phân mảnh tham số. Bài này cài đặt trọn vẹn giai đoạn 1.

### Tính toán bộ nhớ, con số thật

Với mô hình có P tham số huấn luyện bằng Adam ở độ chính xác hỗn hợp:

| Số hạng | Nguyên bản | ZeRO-1 | Vì sao |
|------|---------|--------|-----|
| tham số fp16 | 2P byte | 2P byte | cần cho lan truyền xuôi |
| gradient fp16 | 2P byte | 2P byte | cần cho lan truyền ngược |
| bản sao master fp32 | 4P byte | 4P/N byte | chỉ bộ tối ưu dùng |
| moment thứ nhất fp32 | 4P byte | 4P/N byte | chỉ bộ tối ưu dùng |
| moment thứ hai fp32 | 4P byte | 4P/N byte | chỉ bộ tối ưu dùng |
| Tổng | 16P byte | 4P + 12P/N byte |   |

Ở N=8: nguyên bản 16P, ZeRO-1 5.5P, giảm 65%. Ở N=64: nguyên bản 16P, ZeRO-1 4.19P, giảm 74%.

### Vì sao reduce_scatter thắng allreduce-rồi-phân-mảnh

Allreduce cho mọi rank toàn bộ gradient đã cộng. Nếu bạn chỉ cần mảnh r, thì (N-1)/N gradient đã rút gọn bị lãng phí trên rank r. Reduce_scatter chuyển đúng mảnh mà mỗi rank sở hữu; số byte mỗi rank bằng allreduce (vì allreduce là reduce_scatter + allgather) nhưng nửa sau được thay bằng allgather mảnh tham số sau đó. Lưu lượng ròng giống hệt DDP, bộ nhớ được chia.

![Sơ đồ minh họa](assets/cd-zero-shard.png)

## Xây dựng

`code/main.py` cài đặt:

- `flatten_params(module)` và `unflatten_into(module, flat)` đóng gói tham số của mô hình thành một tensor liền mạch rồi giải nén lại. Bố cục phẳng là thứ biến việc phân mảnh theo rank thành một lát cắt đơn giản.
- `ZeroOptimizer(model, world_size, rank, lr)` sở hữu mảnh của rank trong bản sao master và các moment Adam.
- `step()` chạy reduce_scatter trên gradient phẳng, áp Adam lên mảnh của rank, và allgather các tham số đã cập nhật trở lại.
- Một bản demo huấn luyện MLP 3 lớp trong 20 bước và in ngân sách bộ nhớ từng bước bên cạnh đường cơ sở DDP nguyên bản.

Chạy nó:

```bash
python3 code/main.py
```

Đầu ra: loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* từng bước và bảng bộ nhớ cho thấy ZeRO-1 giữ 1/N trạng thái bộ tối ưu trên mỗi rank so với bản sao đầy đủ của DDP.

## Các mẫu trong hệ thống thật

Ba mẫu củng cố ZeRO đủ chắc để đưa lên production.

**Checkpoint phân mảnh rất quan trọng.** Trạng thái bộ tối ưu của ZeRO-1 bị chia trên các rank; checkpoint phải ghi lại rank nào sở hữu gì. Bài 80 xây manifest checkpoint phân mảnh để khôi phục lần chạy ZeRO trên cùng world size. Thiếu nó thì trạng thái đã lưu không đọc được khi khởi động lại.

**Độ chính xác hỗn hợp là mục đích.** ZeRO là kỹ thuật độ chính xác hỗn hợp; bản sao master fp32 là thứ được phân mảnh. Chạy ZeRO không có độ chính xác hỗn hợp phải trả thuế bộ nhớ cho master fp32 mà không có thắng lợi tương ứng từ lan truyền xuôi fp16. Các lần chạy production luôn ghép ZeRO với autocast hoặc trọng số bf16.

**Giai đoạn 1 là thắng lợi gần như miễn phí.** Giao tiếp giống hệt DDP về băng thông. Tiết kiệm bộ nhớ tuyến tính theo N. Chi phí duy nhất là việc ghi sổ cho mảnh bộ tối ưu. Các ngăn xếp production mặc định dùng giai đoạn 1 trừ khi bộ nhớ gradient hoặc tham số cũng là vấn đề. Giai đoạn 2 phân mảnh gradient không thêm băng thông; chỉ giai đoạn 3 phân mảnh bản thân tham số, và nó đánh đổi giao tiếp theo lớp để lấy bộ nhớ đó.

## Sử dụng nó

Các mẫu trong production:

- **DeepSpeed ZeRO.** Bản cài đặt tham chiếu. `deepspeed_config.json` chọn giai đoạn 1/2/3 và kích thước phân vùng.
- **PyTorch FSDP.** Tương đương gốc PyTorch. `ShardingStrategy.SHARD_GRAD_OP` là ZeRO-2; `FULL_SHARD` là ZeRO-3.
- **HuggingFace Accelerate.** Bọc cả DeepSpeed lẫn FSDP dưới một cấu hình thống nhất.

## Đưa lên production

Bài 79 (pipeline song song) là trục phân mảnh trực giao: thay vì phân mảnh trạng thái bộ tối ưu trên cùng mô hình, pipeline phân mảnh các lớp trên các rank. Bài 81 kết hợp DDP + ZeRO trong bản demo đầu-cuối.

## Bài tập

1. Mở rộng sang ZeRO-2 bằng cách phân mảnh gradient: mỗi rank chỉ lưu gradient cho mảnh của nó, đạt được bằng cách đặt về 0 phần không thuộc mảnh sau lan truyền ngược.
2. Thêm bộ lập hồ sơ bộ nhớ in mức dùng byte fp32 thực tế trên rank 0 so với dự đoán của công thức.
3. Đo thời gian thực tế mỗi bước của DDP nguyên bản so với ZeRO-1 và phân rã thành lan truyền xuôi, ngược, giao tiếp.
4. Cài đặt cắt gradient dưới ZeRO-1: chuẩn L2 phải được tính trên mọi mảnh thông qua allreduce của bình phương chuẩn cục bộ.
5. Cài đặt một "ZeRO ngây thơ" với allreduce thay cho reduce_scatter, đo khác biệt thời gian đường truyền. Bảo vệ lựa chọn reduce_scatter bằng con số.

## Thuật ngữ chính

| Thuật ngữ | Người ta nói | Nó thực sự nghĩa là |
|------|----------------|------------------------|
| ZeRO-1 | "Phân mảnh bộ tối ưu" | Mỗi rank giữ 1/N master fp32 + các moment Adam |
| ZeRO-2 | "Phân mảnh cả gradient" | Mỗi rank cũng bỏ gradient không thuộc mảnh sau reduce_scatter |
| ZeRO-3 | "Phân mảnh tham số" | Mỗi rank giữ 1/N tham số fp16; allgather mỗi lớp trong lan truyền xuôi |
| Bản sao master | "trọng số fp32" | Bản sao tham số độ chính xác cao mà bộ tối ưu cập nhật |
| Reduce_scatter | "Chia tổng" | Chuyển cho mỗi rank chỉ tổng gradient của mảnh nó |

## Đọc thêm

- [Rajbhandari et al, ZeRO: Memory Optimizations Toward Training Trillion Parameter Models](https://arxiv.org/abs/1910.02054)
- [DeepSpeed ZeRO documentation](https://www.deepspeed.ai/tutorials/zero/)
- [PyTorch FSDP documentation](https://pytorch.org/docs/stable/fsdp.html)
- Phase 19 Bài 76 - reduce_scatter và allgather mà bài này dựa trên
- Phase 19 Bài 80 - checkpoint phân mảnh mà trạng thái ZeRO phải dùng

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/data-parallel-ddp) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/pipeline-parallel)
