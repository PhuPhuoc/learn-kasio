---
schema: 1
id: end-to-end-distributed-train
legacyId: phase-19-capstone-projects/81-end-to-end-distributed-train
title: Huấn luyện phân tán đầu-cuối
order: 79
numLabel: "81"
durationMin: 90
type: Xây dựng
language: Python
prereq: Các bài 42-49 của Track C, Phase 19
summary: "Các bài 76 đến 80 mỗi bài xây dựng một mảnh. Đây là phần lắp ráp: một
  GPT nhỏ được huấn luyện trên 4 rank mô phỏng với DDP để đồng bộ gradient,
  ZeRO-1 để chia mảnh trạng thái bộ tối ưu, và một checkpoint phân mảnh ở nửa
  chặng đường. Bản demo chạy 20 bước, tự kết thúc, in một đường cong loss cùng
  hồ sơ bộ nhớ, và ghi một checkpoint có thể khôi phục."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/81-end-to-end-distributed-train/docs/en.md
---

## Mục tiêu học tập

- Kết hợp DDP (bài 77) + ZeRO-1 (bài 78) + checkpoint phân mảnh (bài 80) vào một vòng lặp huấn luyện duy nhất.
- Huấn luyện một mô hình ngôn ngữ transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* 2 lớp trên một kho ngữ liệu tổng hợp nhỏ trong 20 bước trên 4 rank mô phỏng.
- In bảng loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)* theo từng bước, hồ sơ bộ nhớ theo từng rank, và một manifest checkpoint khôi phục được bằng nhau từng byte trên cùng kích thước thế giới.
- Bảo vệ sự kết hợp: từng mảnh có thể kiểm thử độc lập trong các bài học trước và bài này chứng minh chúng kết hợp được với nhau.

## Vấn đề

Một capstone là bằng chứng cho thấy các mảnh khớp với nhau. Bài 76 triển khai các collective. Bài 77 bọc chúng thành DDP. Bài 78 chia mảnh trạng thái bộ tối ưu bằng reduce_scatter. Bài 79 phân tích pipeline. Bài 80 lưu một checkpoint phân mảnh. Mỗi bài đứng riêng với bài kiểm tra riêng. Một lần chạy huấn luyện thật dùng mọi primitive cùng lúc; nếu cách kết hợp sai, loss phân kỳ, checkpoint từ chối khôi phục, hoặc bộ nhớ theo từng rank tăng lên trong khi lẽ ra phải giảm.

Bài này chạy bản demo đầu-cuối và xác minh bốn bất biến: (a) loss giảm đơn điệu qua 20 bước trong phạm vi nhiễu số thực, (b) mọi rank giữ cùng chuẩn tham số ở mỗi bước, (c) bộ nhớ bộ tối ưu theo từng rank bằng công thức ZeRO-1 12P/N byte, và (d) checkpoint ở bước 10 tải lại bằng nhau từng byte khi khởi động lại. Bản demo tự kết thúc: 20 bước, một lệnh, thoát với mã 0.

## Khái niệm

```mermaid
flowchart TB
  A[spawn 4 ranks] --> B[broadcast initial GPT params]
  B --> C[for step in 20: forward + backward on rank-local batch]
  C --> D[ZeRO-1 step: reduce_scatter grads + Adam on shard + allgather params]
  D --> E[at step 10: save sharded checkpoint]
  E --> F[continue to step 20]
  F --> G[memory profile + resume verify + exit 0]
```

### GPT nhỏ

Mô hình được thu nhỏ có chủ đích: 2 khối transformer, chiều embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* 32, 4 đầu attention, từ vựng 64, độ dài chuỗi 16, batch *(chú thích: nhóm mẫu xử lý cùng lúc)* 4. Vài nghìn tham số. Đủ lớn để thử mọi quyết định nối dây (multi-head attention chạy đường mặt nạ chuẩn; LayerNorm có trọng số để đồng bộ; LM head là một phép chiếu tuyến tính riêng trở lại từ vựng). Đủ nhỏ để 20 bước trên 4 rank CPU chạy xong trong vài giây.

### Các quy tắc kết hợp

| Mảnh bài học | Phần nó sở hữu | Phần để vòng lặp lo |
|--------------|--------------|----------------------------|
| Broadcast của DDP | Đồng bộ tham số ban đầu | Một lời gọi lúc khởi tạo |
| Bước ZeRO-1 | Đồng bộ gradient, cập nhật bản sao gốc, broadcast tham số | Một lời gọi mỗi bước thay thế optimiser.step |
| Checkpoint phân mảnh | Lưu bền trạng thái theo từng rank, manifest kèm sha256 | Được gọi trên rank 0 với trạng thái thu thập qua allgather |
| Vòng lặp huấn luyện | Lan truyền xuôi, lan truyền ngược, ghi log loss | Gọi ba phần trên theo thứ tự |

Vòng lặp không biết gì về reduce_scatter hay tệp rendezvous. Các mô-đun ZeRO và checkpoint cung cấp những giao diện hẹp mà vòng lặp kết hợp lại.

### Vì sao dùng một GPT nhỏ thay vì chỉ một MLP

MLP ở bài 77 đã đủ để xác minh đồng bộ gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)*. Một GPT nhỏ bổ sung ba thứ: một LM head riêng trên từ vựng (trong bài này không garô để rõ ràng; GPT đầy đủ thường garô head với embedding token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*), softmax *(chú thích: biến điểm số thô thành xác suất cộng lại bằng 1)*+cross-entropy làm loss (nhiều trường hợp biên về số hơn MSE), và một lượt lan truyền xuôi không đối xứng (embedding rồi attention rồi MLP trên mỗi lớp). Bám theo MLP cho capstone sẽ che mất việc cách kết hợp có xử lý đúng LayerNorm hay hình dạng gradient của lớp embedding hay không.

### Tự kết thúc nghĩa là thoát với mã 0

Vòng lặp chạy cố định 20 bước rồi thoát. Không có `while True`, không cần con người can thiệp, không khôi phục từ trạng thái bên ngoài. Một capstone mà bạn có thể để chạy không cần giám sát và tìm thấy một bản log hoàn chỉnh khi nó kết thúc là một capstone chứng minh hệ thống được nối dây đúng. Nếu bất kỳ mảnh nào deadlock, bản demo không bao giờ trả về và giàn kiểm thử sẽ bắt được.

![Sơ đồ minh họa](assets/ci-distributed-assembly.png)

## Xây dựng

`code/main.py` triển khai:

- `MiniGPT`: transformer 2 lớp với self-attention có mặt nạ và một LM head riêng.
- `make_corpus(seed, total_tokens)`: dữ liệu dự đoán token kế tiếp có tính tất định.
- `_train_worker`: được sinh ra cho từng rank; broadcast tham số khởi tạo, chạy vòng lặp, gọi bước ZeRO, ghi checkpoint phân mảnh ở bước 10.
- `verify_resume`: sau lần chạy chính, tải lại checkpoint bước 10 trong cùng tiến trình và khẳng định các mảnh bản sao gốc đã lưu khớp với ảnh chụp trong bộ nhớ từng byte.
- `main`: điều phối toàn bộ bản demo, in bảng loss, hồ sơ bộ nhớ và kết quả xác minh.

Chạy nó:

```bash
python3 code/main.py
```

Kết quả: bảng loss 20 dòng, hồ sơ bộ nhớ 4 dòng theo từng rank, một manifest checkpoint, và dòng "RESUME VERIFIED" khi thành công.

## Các mẫu production trong thực tế

Ba mẫu hoàn thiện cách kết hợp cho những lần chạy thật.

**Checkpoint mỗi K phút, không phải mỗi K bước.** Thời gian mỗi bước thay đổi theo độ dài chuỗi và số microbatch. Nhịp checkpoint 10 phút bắt được cùng lượng tính toán bất kể kích thước mô hình. Bài học dùng nhịp theo bước cho đơn giản; production dùng nhịp theo thời gian thực.

**Phát hiện phân kỳ sớm.** Các lần chạy production thêm một chốt chặn NaN sau lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))* và một bộ phát hiện loss tăng đột biến; nếu loss nhảy hơn 2 lần trong một bước, hãy quay lui về checkpoint trước thay vì để bộ tối ưu tiến bước vào một trạng thái suy biến. Đường cong loss của bài học mượt nên chốt chặn không được dùng, nhưng điểm móc vẫn còn.

**Tổng hợp hồ sơ bộ nhớ qua các rank.** Bộ nhớ theo từng rank khác nhau giữa các rank trong lần chạy thật (rank có giai đoạn pipeline lớn nhất giữ nhiều kích hoạt hơn). Production ghi log giá trị lớn nhất qua các rank cùng giá trị trung bình; bài học in theo từng rank để cho thấy công thức khớp.

## Sử dụng

Các mẫu production:

- **DeepSpeed.** Kết hợp DDP + ZeRO + pipeline + checkpoint kích hoạt trong một cấu hình. Cách kết hợp của bài học là hình dạng DeepSpeed thu nhỏ.
- **PyTorch FSDP.** Tương đương gốc. `FullyShardedDataParallel` với `ShardingStrategy.SHARD_GRAD_OP` là ZeRO-2.
- **NeMo và Megatron-LM.** Thêm song song song hóa tensor cho những mô hình lớn nhất; ngoài ra cách kết hợp có cùng hình dạng.

## Đưa vào vận hành

Track đầy đủ kết thúc tại đây. Sáu bài học cùng nhau là hệ thống con huấn luyện phân tán mà một nhóm thực tế sẽ xây dựng trước khi chuyển sang DeepSpeed; trừu tượng đã được chứng minh với gloo và các chế độ lỗi đã được thử nghiệm. Phase 17 (hạ tầng và production) là nơi đưa điều này lên một cụm thật.

## Bài tập

1. Thêm một phép chia song song tensor cho các đầu attention và xác minh loss khớp với đường cơ sở một rank. Hai rank: mỗi rank một nửa số đầu, allreduce đầu ra attention.
2. Thêm tích lũy gradient qua 4 microbatch và chứng minh gradient bằng với gradient của một batch lớn.
3. Thêm đường khôi phục từ bước 10 thực sự tiếp tục huấn luyện tới bước 20 và cho ra cùng loss cuối cùng với lần chạy gốc.
4. Thêm xuất số liệu đo (loss, chuẩn gradient, thời gian mỗi bước) ra JSONL để lần chạy có thể được trực quan hóa sau đó.
5. Thêm chốt chặn NaN quay lui về checkpoint trước khi loss tăng đột biến, và tạo cưỡng bức một lần tăng đột biến bằng hệ số LR cho một bước để thử đường quay lui.

## Thuật ngữ chính

| Thuật ngữ | Người ta thường nói | Ý nghĩa thực sự |
|------|----------------|------------------------|
| Đầu-cuối | "Nối tất cả lại" | Một lần chạy kết hợp mọi mảnh, không phải một bài kiểm thử đơn vị cho mỗi mảnh |
| Hồ sơ bộ nhớ | "GB mỗi rank" | Số byte được giữ trên mỗi rank cho tham số, gradient, trạng thái bộ tối ưu |
| Hợp đồng khôi phục | "Lưu và tải" | Trạng thái theo từng rank bằng nhau từng byte sau một lần khứ hồi checkpoint |
| Tự kết thúc | "Lần chạy bị chặn" | Số bước cố định, thoát với mã 0 khi hoàn tất, không cần con người trong vòng lặp |

## Đọc thêm

- [Hướng dẫn huấn luyện đầu-cuối của DeepSpeed](https://www.deepspeed.ai/getting-started/)
- [Hướng dẫn nâng cao FSDP của PyTorch](https://pytorch.org/tutorials/intermediate/FSDP_advanced_tutorial.html)
- [Tham chiếu script huấn luyện Megatron-LM](https://github.com/NVIDIA/Megatron-LM)
- Phase 19 Bài 76-80 - từng mảnh mà bài này kết hợp
- Phase 17 - đưa cách kết hợp lên một cụm thật

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/checkpoint-sharded-resume) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/jailbreak-taxonomy)
