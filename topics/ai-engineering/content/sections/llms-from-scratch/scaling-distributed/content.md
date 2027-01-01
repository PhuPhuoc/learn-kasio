---
schema: 1
id: scaling-distributed
legacyId: phase-10-llms-from-scratch/05-scaling-distributed
title: "Mở rộng quy mô: Huấn luyện phân tán, FSDP, DeepSpeed"
order: 5
numLabel: "05"
durationMin: 120
type: Xây dựng
language: Python
prereq: Phase 10, Bài 04 (Tiền huấn luyện một GPT nhỏ)
summary: Mô hình 124M của bạn đã huấn luyện trên một GPU. Giờ hãy thử 7 tỷ tham
  số. Mô hình không vừa trong bộ nhớ. Dữ liệu mất hàng tuần trên một máy. Huấn
  luyện phân tán không còn là tuỳ chọn khi mở rộng quy mô. Đó là con đường duy
  nhất phía trước.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/05-scaling-distributed/docs/en.md
---

## Mục tiêu học tập

- Giải thích ba loại song song hóa (dữ liệu, tensor, pipeline) và khi nào mỗi loại là cần thiết dựa trên kích thước mô hình và cụm máy
- Triển khai huấn luyện song song dữ liệu bằng PyTorch DDP với đồng bộ gradient *(chú thích: vector cho biết thay đổi tham số ảnh hưởng thế nào đến lỗi)* trên nhiều GPU
- Tính ngân sách bộ nhớ cho một kích thước mô hình nhất định (trọng số + trạng thái bộ tối ưu + gradient + activation) để xác định phần cứng tối thiểu
- Cấu hình FSDP hoặc các giai đoạn DeepSpeed ZeRO để chia sẻ trạng thái mô hình trên các GPU và chứa được các mô hình vượt quá bộ nhớ một GPU

## Vấn đề

Một mô hình 7B tham số ở FP16 cần 14GB chỉ cho trọng số. Bộ tối ưu Adam lưu thêm hai bản sao của mỗi tham số (ước lượng moment bậc một và bậc hai). Đó là thêm 28GB. Gradient trong quá trình lan truyền ngược *(chú thích: tính gradient từ đầu ra về từng tầng (backpropagation))* cộng thêm 14GB nữa. Bạn đã chạm 56GB trước khi lưu một activation nào.

Một NVIDIA A100 có 80GB bộ nhớ.

56GB trên 80GB đã bị chiếm. Còn lại 24GB cho activation -- các giá trị trung gian được tính trong lượt truyền xuôi phải được giữ lại cho lan truyền ngược. Với một chuỗi 2048 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và mô hình chiều 4096, activation của một lớp dùng khoảng 64MB. Với 32 lớp, bạn cần 2GB mỗi mẫu. Kích thước batch *(chú thích: nhóm mẫu xử lý cùng lúc)* 8 đòi 16GB. Bạn có 24GB. Kích thước batch 12 nổ tung.

Giờ thử 70B tham số. Chỉ trọng số: 140GB ở FP16. Không vừa một GPU. Bạn cần ít nhất 2 A100 (2 x 80GB = 160GB) chỉ để giữ trọng số. Cộng thêm trạng thái bộ tối ưu và gradient thì bạn cần nhiều hơn nhiều: tối thiểu 3+ GPU, và thực tế là 8-16 tùy chiến lược chia sẻ.

Llama 3 405B được huấn luyện trên 16.384 GPU NVIDIA H100. Lần huấn luyện đó tốn ước tính 100 triệu USD chi phí tính toán. DeepSeek V3 huấn luyện một mô hình tương đương với khoảng 5,6 triệu USD bằng cách thông minh về kiến trúc (Mixture of Experts nghĩa là chỉ một phần tham số được kích hoạt cho mỗi token) và hiệu quả huấn luyện.

Bài này trình bày bốn chiến lược giúp huấn luyện quy mô lớn khả thi: song song dữ liệu, song song tensor, song song pipeline, và song song dữ liệu phân mảnh hoàn toàn. Bạn sẽ mô phỏng từng chiến lược bằng Python thuần để hiểu cơ chế trước khi động tới một framework huấn luyện phân tán nào.

## Khái niệm

### Tại sao cần phân tán

Đây là phép tính bộ nhớ cho các mô hình thật. Mọi con số đều được tính, không phải ước lượng.

| Mô hình | Tham số | Trọng số (FP16) | Trạng thái Adam | Gradient (FP16) | Tổng (không có activation) |
|-------|--------|----------------|-------------|------------------|----------------------|
| GPT-2 Small | 124M | 248 MB | 992 MB | 248 MB | 1,5 GB |
| Llama 3 8B | 8B | 16 GB | 64 GB | 16 GB | 96 GB |
| Llama 3 70B | 70B | 140 GB | 560 GB | 140 GB | 840 GB |
| Llama 3 405B | 405B | 810 GB | 3.240 GB | 810 GB | 4.860 GB |

Cột "Trạng thái Adam" là kẻ giết người. Adam lưu một trung bình chạy (m) và một phương sai chạy (v) cho mỗi tham số, cả hai ở FP32. Với mô hình 70B, đó là 70B x 4 byte x 2 = 560GB. Riêng bộ tối ưu cần bảy A100.

Một H100 đơn có 80GB. Llama 3 405B cần ít nhất 61 H100 để giữ trọng số, bộ tối ưu và gradient. Thêm activation nữa thì con số còn tăng. Meta dùng 16.384 GPU không phải vì họ muốn -- mà vì họ buộc phải vậy.

### Song song dữ liệu

Chiến lược phân tán đơn giản nhất. Sao chép toàn bộ mô hình lên N GPU. Chia mỗi batch huấn luyện thành N phần bằng nhau. Mỗi GPU chạy một lượt truyền xuôi và truyền ngược trên mảnh dữ liệu của nó. Sau lượt truyền ngược, lấy trung bình gradient trên tất cả GPU. Mỗi GPU cập nhật bản sao trọng số của mình với cùng gradient trung bình đó, giữ tất cả bản sao đồng bộ.

**Ưu điểm:** Tăng thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* tuyến tính. N GPU xử lý dữ liệu nhiều gấp N lần mỗi bước. Giao tiếp chỉ giới hạn ở việc lấy trung bình gradient, vốn chồng lấn với tính toán.

**Nhược điểm:** Mỗi GPU giữ một bản sao đầy đủ của mô hình, trạng thái bộ tối ưu và gradient. Với mô hình 70B, mỗi GPU cần 840GB. Song song dữ liệu không làm giảm bộ nhớ mỗi GPU chút nào. Nó chỉ giảm thời gian huấn luyện.

**Phép toán:** Kích thước batch hiệu dụng = kích thước_batch_mỗi_GPU x N. Với N=64 GPU và batch mỗi GPU là 16, batch hiệu dụng là 1.024. Llama 3 dùng kích thước batch hiệu dụng 16 triệu token mỗi bước.

```mermaid
graph TD
    subgraph DataParallel["Data Parallelism (N=4 GPUs)"]
        B["Full Batch\n(1024 samples)"] --> S["Split"]
        S --> G1["GPU 1\nFull Model Copy\n256 samples"]
        S --> G2["GPU 2\nFull Model Copy\n256 samples"]
        S --> G3["GPU 3\nFull Model Copy\n256 samples"]
        S --> G4["GPU 4\nFull Model Copy\n256 samples"]
        G1 --> AR["AllReduce\nAverage Gradients"]
        G2 --> AR
        G3 --> AR
        G4 --> AR
        AR --> U["Update\n(identical on all GPUs)"]
    end

    style B fill:#1a1a2e,stroke:#e94560,color:#fff
    style G1 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G2 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G3 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G4 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style AR fill:#1a1a2e,stroke:#51cf66,color:#fff
    style U fill:#1a1a2e,stroke:#51cf66,color:#fff
```

### Song song tensor

Chia các lớp riêng lẻ trên các GPU. Một phép nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)* được chia cho các GPU, mỗi GPU tính một phần kết quả.

Xét một ma trận trọng số có kích thước (8192, 8192) trong một lớp feedforward. Với song song tensor 4 chiều, mỗi GPU giữ một mảnh (8192, 2048). Mỗi GPU nhân đầu vào với mảnh của mình, tạo ra một kết quả từng phần. Các kết quả từng phần được kết hợp (qua all-reduce hoặc all-gather) để tạo đầu ra đầy đủ.

**Ưu điểm:** Giảm bộ nhớ mỗi GPU cho trọng số mô hình. Một mô hình 70B chia trên 8 GPU nghĩa là mỗi GPU giữ trọng số tương đương ~8,75B tham số.

**Nhược điểm:** Cần giao tiếp giữa GPU rất nhanh sau mỗi lớp. All-reduce sau mỗi phép nhân ma trận làm tăng độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*. Cách này chạy tốt với NVLink (900 GB/s giữa các GPU trên cùng một node) nhưng kém khi qua các node nối bằng InfiniBand (400 Gb/s, khoảng 50 GB/s). Song song tensor gần như luôn bị giới hạn trong một node (8 GPU).

**Sử dụng thực tế:** Megatron-LM tiên phong song song tensor. Llama 3 405B dùng song song tensor 8 chiều trong mỗi node.

### Song song pipeline

Chia mô hình theo lớp. GPU 1 chạy lớp 1-8. GPU 2 chạy lớp 9-16. GPU 3 chạy lớp 17-24. GPU 4 chạy lớp 25-32. Dữ liệu chảy qua pipeline: GPU 1 tính các lớp của nó rồi gửi activation sang GPU 2, GPU 2 tính các lớp của mình rồi gửi sang GPU 3, và cứ thế.

**Ưu điểm:** Giao tiếp giữa các GPU tối thiểu -- chỉ là activation tại ranh giới lớp, nhỏ hơn nhiều so với gradient hay trọng số. Chạy được qua các node vì yêu cầu băng thông thấp.

**Nhược điểm:** Bong bóng pipeline. Khi GPU 4 đang tính lượt truyền xuôi cho micro-batch 1, các GPU 1, 2 và 3 ngồi không (chúng đã chuyển tiếp phần của mình xong). Trong lượt truyền ngược, mô thức đảo ngược. Với pipeline ngây thơ, mức sử dụng GPU chỉ là 1/N cho N giai đoạn pipeline.

**GPipe và PipeDream** giải quyết vấn đề bong bóng bằng cách chia batch thành các micro-batch. GPU 1 bắt đầu micro-batch 2 ngay khi nó chuyển tiếp xong micro-batch 1. Cách này chồng lấn tính toán giữa các giai đoạn pipeline. Với M micro-batch và N giai đoạn, tỉ lệ bong bóng giảm còn (N-1)/M. Dùng M=16 micro-batch với N=4 giai đoạn thì bong bóng là 3/16 = 18,75% thời gian nhàn rỗi.

### FSDP: Song song dữ liệu phân mảnh hoàn toàn

FSDP kết hợp khả năng mở rộng của song song dữ liệu với hiệu quả bộ nhớ của việc phân mảnh. Thay vì mỗi GPU giữ một bản sao đầy đủ của mô hình, mỗi GPU chỉ giữ 1/N tham số, gradient và trạng thái bộ tối ưu.

Trước lượt truyền xuôi của một lớp, FSDP chạy một **all-gather** để thu thập toàn bộ tham số từ tất cả GPU vào bộ nhớ của từng GPU. Sau lượt truyền xuôi, mỗi GPU bỏ các tham số không phải cục bộ. Trong lượt truyền ngược, all-gather chạy lại để tái tạo tham số cho việc tính gradient. Sau lượt truyền ngược, một **reduce-scatter** phân phối các mảnh gradient để mỗi GPU chỉ lưu 1/N gradient.

**Phép tính cho mô hình 70B trên 8 GPU:**

| Thành phần | Không có FSDP | Có FSDP |
|-----------|-------------|-----------|
| Trọng số (FP16) | 140 GB mỗi GPU | 17,5 GB mỗi GPU |
| Trạng thái Adam (FP32) | 560 GB mỗi GPU | 70 GB mỗi GPU |
| Gradient (FP16) | 140 GB mỗi GPU | 17,5 GB mỗi GPU |
| **Tổng** | **840 GB mỗi GPU** | **105 GB mỗi GPU** |

Không có FSDP, bạn không thể nhồi mô hình 70B vào một GPU 80GB. Với FSDP trên 8 GPU, mỗi GPU dùng 105GB -- khoan, vẫn không vừa. Bạn cần ít nhất 16 GPU để xuống dưới 80GB mỗi GPU, hoặc kết hợp FSDP với checkpointing activation (tính lại activation trong lượt truyền ngược thay vì lưu chúng).

Chi phí giao tiếp cao hơn song song dữ liệu thuần vì có all-gather trước mỗi lớp. Nhưng khoản tiết kiệm bộ nhớ biến những lần huấn luyện trước đây bất khả thi thành khả thi.

```mermaid
graph TD
    subgraph FSDP["FSDP: Fully Sharded Data Parallel (4 GPUs)"]
        direction TB
        S["Model: 4 layers, sharded"]

        subgraph GPU1["GPU 1"]
            G1S["Shard: 1/4 params\n1/4 optimizer\n1/4 gradients"]
        end
        subgraph GPU2["GPU 2"]
            G2S["Shard: 1/4 params\n1/4 optimizer\n1/4 gradients"]
        end
        subgraph GPU3["GPU 3"]
            G3S["Shard: 1/4 params\n1/4 optimizer\n1/4 gradients"]
        end
        subgraph GPU4["GPU 4"]
            G4S["Shard: 1/4 params\n1/4 optimizer\n1/4 gradients"]
        end

        AG["All-Gather\n(reconstruct full params\nbefore each layer)"]
        FW["Forward Pass\n(full params temporarily)"]
        RS["Reduce-Scatter\n(distribute gradient shards\nafter backward)"]

        S --> GPU1
        S --> GPU2
        S --> GPU3
        S --> GPU4
        GPU1 --> AG
        GPU2 --> AG
        GPU3 --> AG
        GPU4 --> AG
        AG --> FW
        FW --> RS
    end

    style G1S fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G2S fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G3S fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G4S fill:#1a1a2e,stroke:#0f3460,color:#fff
    style AG fill:#1a1a2e,stroke:#e94560,color:#fff
    style FW fill:#1a1a2e,stroke:#51cf66,color:#fff
    style RS fill:#1a1a2e,stroke:#e94560,color:#fff
```

### DeepSpeed ZeRO

ZeRO (Zero Redundancy Optimizer) của DeepSpeed về khái niệm giống hệt FSDP nhưng được Microsoft phát triển độc lập. Nó định nghĩa ba giai đoạn, mỗi giai đoạn phân mảnh mạnh hơn:

| Giai đoạn | Phân mảnh | Tiết kiệm bộ nhớ | Giao tiếp |
|-------|--------|---------------|---------------|
| ZeRO-1 | Chỉ trạng thái bộ tối ưu | Giảm ~4x | Như song song dữ liệu |
| ZeRO-2 | + Gradient | Giảm ~8x | Nhiều hơn một chút |
| ZeRO-3 | + Tham số | Giảm ~N lần (N GPU) | All-gather mỗi lớp |

ZeRO-3 tương đương FSDP. Tên gọi khác, cơ chế thì như nhau. PyTorch thêm FSDP như một cài đặt gốc sau khi DeepSpeed chứng minh khái niệm này.

DeepSpeed cũng giới thiệu ZeRO-Offload (đẩy trạng thái bộ tối ưu sang RAM CPU, rẻ hơn và lớn hơn) và ZeRO-Infinity (đẩy sang ổ NVMe SSD). Chúng đánh đổi tốc độ tính toán lấy dung lượng bộ nhớ -- các phép toán bị đẩy ra ngoài chậm hơn nhưng giải phóng bộ nhớ GPU.

### Huấn luyện độ chính xác hỗn hợp

Huấn luyện hiện đại dùng nhiều định dạng dấu phẩy động cùng lúc:

- **Lượt truyền xuôi**: FP16 hoặc BF16 (16-bit). Bộ nhớ bằng một nửa FP32. Phép nhân ma trận chạy nhanh gấp 2 lần trên tensor core.
- **Trọng số chính**: FP32 (32-bit). Được bộ tối ưu duy trì để đảm bảo độ chính xác số học khi cập nhật trọng số.
- **Chia thang loss**: Nhân loss với một hằng số lớn trước lượt truyền ngược để ngăn gradient FP16 bị tràn dưới về zero. Chia cho cùng hằng số đó trước bước của bộ tối ưu.

BF16 (Brain Float 16) có cùng dải số mũ như FP32 (8 bit số mũ) nhưng độ chính xác thấp hơn (7 bit phần định trị so với 23 của FP32). Nó hiếm khi cần chia thang loss vì có thể biểu diễn cùng dải giá trị. FP16 có 5 bit số mũ và 10 bit phần định trị -- nó biểu diễn được giá trị mịn nhưng tràn trên/tràn dưới ở độ lớn cực đoan.

TPU của Google dùng BF16 gốc. A100 và H100 của NVIDIA hỗ trợ cả FP16 lẫn BF16. Ngành công nghiệp phần lớn đã chuyển sang BF16 vì nó loại bỏ nỗi đau đầu chia thang loss.

**So sánh bộ nhớ cho mô hình 7B:**

| Độ chính xác | Trọng số | Bộ tối ưu | Gradient | Tổng |
|-----------|---------|-----------|-----------|-------|
| FP32 toàn bộ | 28 GB | 56 GB | 28 GB | 112 GB |
| Hỗn hợp (BF16 + chính FP32) | 14 GB | 56 GB | 14 GB | 84 GB |

Độ chính xác hỗn hợp tiết kiệm 28GB trên mô hình này. Trạng thái bộ tối ưu vẫn ở FP32 bất kể -- đây là nơi phần lớn bộ nhớ đổ vào.

### Megatron-LM và song song 3D

Huấn luyện quy mô lớn thực tế kết hợp cả ba loại song song:

- **Song song dữ liệu** giữa các nhóm node (tăng kích thước batch)
- **Song song tensor** trong một node (chia lớp trên 8 GPU)
- **Song song pipeline** giữa các node (chia nhóm lớp trên các máy)

Llama 3 405B trên 16.384 H100:
- Song song tensor 8 chiều trong mỗi node (8 GPU mỗi node)
- Song song pipeline 16 chiều giữa các node (16 giai đoạn pipeline)
- Song song dữ liệu 128 chiều trên chiều còn lại (16.384 / 8 / 16 = 128)

Cách phân rã 3D này (8 x 16 x 128 = 16.384) là cách bạn mở rộng lên hàng nghìn GPU. Mỗi GPU thấy một mảnh dữ liệu khác nhau (song song dữ liệu), giữ một lát cắt của mỗi lớp (song song tensor), và tính một nhóm lớp khác nhau (song song pipeline).

DeepSeek V3 đi theo hướng khác. Kiến trúc Mixture of Experts của họ chỉ kích hoạt 37B trên tổng 671B tham số cho mỗi token. Nghĩa là mỗi GPU chỉ cần tính (và lưu activation cho) các tham số được kích hoạt. Họ huấn luyện trên 2.048 GPU H800 -- chưa tới 1/8 số GPU của Meta -- với giá 5,6 triệu USD so với ước tính 100 triệu USD của Meta.

```mermaid
graph TD
    subgraph ThreeD["3D Parallelism (Llama 3 405B)"]
        direction TB
        subgraph DP["Data Parallel (128-way)\nSplit batch across 128 groups"]
            subgraph PP["Pipeline Parallel (16-way)\nSplit layers across 16 stages"]
                subgraph TP["Tensor Parallel (8-way)\nSplit each layer across 8 GPUs"]
                    G1["GPU 1\nSlice of layers 1-N"]
                    G2["GPU 2\nSlice of layers 1-N"]
                    G8["GPU 8\nSlice of layers 1-N"]
                end
            end
        end
    end

    N1["Total: 8 x 16 x 128 = 16,384 GPUs"]

    style G1 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G2 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G8 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style N1 fill:#1a1a2e,stroke:#e94560,color:#fff
```

![Sơ đồ minh họa](assets/paged-kv-cache.png)

## Xây dựng

### Bước 1: Mô phỏng song song dữ liệu

Chia một batch trên các GPU mô phỏng. Mỗi GPU tính một lượt truyền xuôi trên mảnh của nó. Lấy trung bình các "gradient" (chúng ta mô phỏng chúng bằng giá trị loss).

```python
import numpy as np

def simulate_data_parallelism(data, num_gpus, model_fn):
    batch_size = len(data)
    shard_size = batch_size // num_gpus
    remainder = batch_size % num_gpus

    gpu_losses = []
    gpu_gradients = []

    offset = 0
    for gpu_id in range(num_gpus):
        extra = 1 if gpu_id < remainder else 0
        shard = data[offset:offset + shard_size + extra]
        offset += shard_size + extra

        loss, grad = model_fn(shard)
        gpu_losses.append(loss)
        gpu_gradients.append(grad)

    avg_loss = np.mean(gpu_losses)
    avg_gradient = np.mean(gpu_gradients, axis=0)

    return avg_loss, avg_gradient
```

Phép toán all-reduce (lấy trung bình gradient) là giao tiếp duy nhất trong song song dữ liệu. Trong thực tế, việc này dùng thư viện NCCL trên GPU NVIDIA, triển khai ring all-reduce: mỗi GPU gửi 1/N gradient của mình cho hàng xóm, nhận 1/N từ hàng xóm kia, và sau N-1 bước mỗi GPU có trung bình đầy đủ. Tổng khối lượng giao tiếp: 2 x kích_thước_gradient x (N-1)/N, tiệm cận 2 lần kích thước gradient với N lớn.

### Bước 2: Mô phỏng song song tensor

Chia một ma trận trọng số trên các GPU. Mỗi GPU tính một phép nhân ma trận từng phần. Kết hợp kết quả.

```python
def simulate_tensor_parallelism(input_data, weight_matrix, num_gpus):
    d_in, d_out = weight_matrix.shape
    assert d_out % num_gpus == 0, f"d_out {d_out} not divisible by num_gpus {num_gpus}"
    shard_size = d_out // num_gpus

    partial_results = []
    for gpu_id in range(num_gpus):
        start = gpu_id * shard_size
        end = start + shard_size
        weight_shard = weight_matrix[:, start:end]

        partial = input_data @ weight_shard
        partial_results.append(partial)

    full_output = np.concatenate(partial_results, axis=-1)

    direct_output = input_data @ weight_matrix
    error = np.abs(full_output - direct_output).max()

    return full_output, error
```

Sai số phải đúng bằng zero (hoặc epsilon máy). Song song tensor là chính xác về mặt toán học -- nó cho cùng kết quả như tính ma trận đầy đủ trên một GPU. Phép chia theo chiều đầu ra, nên mỗi GPU tạo một khối cột khác nhau, và nối lại thì tái tạo kết quả đầy đủ.

Với lớp tuyến tính song song theo cột (chia chiều đầu ra), bạn nối kết quả. Với song song theo hàng (chia chiều đầu vào), bạn cộng kết quả. Trong FFN của transformer, tuyến tính thứ nhất (mở rộng) dùng song song cột và tuyến tính thứ hai (thu gọn) dùng song song hàng. Cách này tránh một all-reduce giữa hai lớp.

### Bước 3: Mô phỏng song song pipeline

Chia các lớp của mô hình trên các GPU ảo. Cho thấy vấn đề bong bóng khi các giai đoạn đầu ngồi không trong lúc các giai đoạn sau tính toán.

```python
def simulate_pipeline_parallelism(num_layers, num_stages, num_microbatches):
    layers_per_stage = num_layers // num_stages

    timeline = {}
    clock = 0

    for mb in range(num_microbatches):
        for stage in range(num_stages):
            start_time = max(
                timeline.get((stage, mb - 1, "fwd"), (0, 0))[1] if mb > 0 else 0,
                timeline.get((stage - 1, mb, "fwd"), (0, 0))[1] if stage > 0 else 0,
            )
            end_time = start_time + layers_per_stage
            timeline[(stage, mb, "fwd")] = (start_time, end_time)

    last_fwd_end = max(v[1] for v in timeline.values())

    for mb in range(num_microbatches - 1, -1, -1):
        for stage in range(num_stages - 1, -1, -1):
            deps = [last_fwd_end]
            if mb < num_microbatches - 1 and (stage, mb + 1, "bwd") in timeline:
                deps.append(timeline[(stage, mb + 1, "bwd")][1])
            if stage < num_stages - 1 and (stage + 1, mb, "bwd") in timeline:
                deps.append(timeline[(stage + 1, mb, "bwd")][1])
            start_time = max(deps)
            end_time = start_time + layers_per_stage
            timeline[(stage, mb, "bwd")] = (start_time, end_time)

    total_time = max(v[1] for v in timeline.values())
    compute_time = num_microbatches * num_stages * layers_per_stage * 2
    bubble_fraction = 1.0 - compute_time / (total_time * num_stages)

    return timeline, total_time, bubble_fraction
```

Với 4 giai đoạn và 1 micro-batch, tỉ lệ bong bóng là 75% -- ba trên bốn GPU nhàn rỗi ở bất kỳ thời điểm nào. Với 16 micro-batch, nó giảm xuống khoảng 19%. Cái giá để loại bỏ bong bóng là bộ nhớ: bạn phải lưu activation cho tất cả micro-batch đang trong hành trình cùng lúc.

### Bước 4: Máy tính bộ nhớ

Tính chính xác yêu cầu bộ nhớ để huấn luyện bất kỳ kích thước mô hình nào.

```python
def memory_calculator(
    params_billions,
    precision_bytes=2,
    optimizer="adam",
    num_gpus=1,
    sharding="none",
    sequence_length=2048,
    batch_size_per_gpu=1,
    hidden_dim=None,
    num_layers=None,
):
    params = params_billions * 1e9

    weight_memory = params * precision_bytes

    if optimizer == "adam":
        optimizer_memory = params * 4 * 2
    elif optimizer == "sgd":
        optimizer_memory = params * 4
    else:
        optimizer_memory = 0

    gradient_memory = params * precision_bytes

    total_no_activation = weight_memory + optimizer_memory + gradient_memory

    if hidden_dim and num_layers:
        activation_per_layer = (
            sequence_length * batch_size_per_gpu * hidden_dim * precision_bytes * 4
        )
        activation_memory = activation_per_layer * num_layers
    else:
        activation_memory = params * precision_bytes * 0.5

    if sharding == "fsdp" or sharding == "zero3":
        weight_memory /= num_gpus
        optimizer_memory /= num_gpus
        gradient_memory /= num_gpus
    elif sharding == "zero2":
        optimizer_memory /= num_gpus
        gradient_memory /= num_gpus
    elif sharding == "zero1":
        optimizer_memory /= num_gpus

    per_gpu_total = weight_memory + optimizer_memory + gradient_memory + activation_memory

    return {
        "params_billions": params_billions,
        "weights_gb": weight_memory / 1e9,
        "optimizer_gb": optimizer_memory / 1e9,
        "gradients_gb": gradient_memory / 1e9,
        "activations_gb": activation_memory / 1e9,
        "per_gpu_total_gb": per_gpu_total / 1e9,
        "total_across_gpus_gb": per_gpu_total * num_gpus / 1e9,
        "fits_on_80gb": per_gpu_total / 1e9 <= 80,
        "num_gpus": num_gpus,
        "sharding": sharding,
    }
```

Máy tính này trả lời câu hỏi mà mọi kỹ sư ML đều hỏi: "Tôi cần bao nhiêu GPU?" Đưa vào kích thước mô hình và xem nó có vừa không. Điều chỉnh chiến lược phân mảnh cho tới khi tổng mỗi GPU xuống dưới 80GB.

### Bước 5: Mô phỏng độ chính xác hỗn hợp

So sánh mức dùng bộ nhớ giữa FP32, FP16 và huấn luyện độ chính xác hỗn hợp.

```python
def mixed_precision_comparison(params_billions):
    params = params_billions * 1e9

    fp32_weights = params * 4
    fp32_optimizer = params * 4 * 2
    fp32_gradients = params * 4
    fp32_total = fp32_weights + fp32_optimizer + fp32_gradients

    fp16_weights = params * 2
    fp16_master = params * 4
    fp16_optimizer = params * 4 * 2
    fp16_gradients = params * 2
    fp16_total = fp16_weights + fp16_master + fp16_optimizer + fp16_gradients

    mixed_weights = params * 2
    mixed_optimizer = params * 4 * 2
    mixed_gradients = params * 2
    mixed_total = mixed_weights + mixed_optimizer + mixed_gradients

    return {
        "fp32_total_gb": fp32_total / 1e9,
        "fp16_with_master_gb": fp16_total / 1e9,
        "mixed_bf16_gb": mixed_total / 1e9,
        "savings_vs_fp32": 1 - mixed_total / fp32_total,
    }
```

Điều bất ngờ lớn nhất với hầu hết mọi người: độ chính xác hỗn hợp không giảm một nửa bộ nhớ. Trạng thái bộ tối ưu (m và v của Adam) vẫn ở FP32 bất kể độ chính xác. Với mô hình 7B, huấn luyện FP32 dùng 112GB. Độ chính xác hỗn hợp dùng 84GB. Đó là mức giảm 25%, không phải 50%. Bộ tối ưu chiếm ưu thế.

## Sử dụng

### Chạy tất cả các mô phỏng

```python
def run_all_demos():
    print("=" * 70)
    print("DATA PARALLELISM SIMULATION")
    print("=" * 70)

    np.random.seed(42)
    data = np.random.randn(64, 32)
    weight = np.random.randn(32, 16)

    def model_fn(batch):
        output = batch @ weight
        loss = np.mean(output ** 2)
        grad = 2 * batch.T @ (batch @ weight) / len(batch)
        return loss, grad

    for n_gpus in [1, 2, 4, 8]:
        loss, grad = simulate_data_parallelism(data, n_gpus, model_fn)
        print(f"  {n_gpus} GPUs: loss={loss:.4f}, grad_norm={np.linalg.norm(grad):.4f}")

    print()
    print("=" * 70)
    print("TENSOR PARALLELISM SIMULATION")
    print("=" * 70)

    x = np.random.randn(4, 8192)
    W = np.random.randn(8192, 8192)

    for n_gpus in [1, 2, 4, 8]:
        output, error = simulate_tensor_parallelism(x, W, n_gpus)
        print(f"  {n_gpus} GPUs: output_shape={output.shape}, max_error={error:.2e}")

    print()
    print("=" * 70)
    print("PIPELINE PARALLELISM SIMULATION")
    print("=" * 70)

    for n_mb in [1, 4, 8, 16, 32]:
        _, total_t, bubble = simulate_pipeline_parallelism(32, 4, n_mb)
        print(f"  {n_mb:2d} micro-batches: total_time={total_t:4d}, bubble={bubble:.1%}")

    print()
    print("=" * 70)
    print("MEMORY CALCULATOR")
    print("=" * 70)

    configs = [
        (7, "none", 1),
        (7, "fsdp", 8),
        (70, "none", 1),
        (70, "fsdp", 8),
        (70, "fsdp", 16),
        (405, "fsdp", 64),
        (405, "fsdp", 128),
    ]

    print(f"  {'Model':>8} {'Sharding':>8} {'GPUs':>5} {'Per-GPU':>10} {'Fits 80GB':>10}")
    print("  " + "-" * 50)
    for params, shard, gpus in configs:
        result = memory_calculator(params, num_gpus=gpus, sharding=shard)
        fits = "Yes" if result["fits_on_80gb"] else "No"
        print(f"  {params:>6}B {shard:>8} {gpus:>5} {result['per_gpu_total_gb']:>8.1f}GB {fits:>10}")

    print()
    print("=" * 70)
    print("MIXED PRECISION COMPARISON")
    print("=" * 70)

    for params_b in [7, 13, 70, 405]:
        result = mixed_precision_comparison(params_b)
        print(f"  {params_b}B: FP32={result['fp32_total_gb']:.0f}GB, "
              f"Mixed BF16={result['mixed_bf16_gb']:.0f}GB, "
              f"Savings={result['savings_vs_fp32']:.0%}")
```

## Giao sản phẩm

Bài này tạo ra `outputs/prompt-distributed-training-planner.md` -- một prompt nhận kích thước mô hình và phần cứng khả dụng, rồi tạo ra một kế hoạch huấn luyện phân tán đầy đủ: chiến lược song song, ngân sách bộ nhớ, chi phí giao tiếp, và thông lượng kỳ vọng.

## Bài tập

1. Sửa máy tính bộ nhớ để thêm checkpointing activation. Với checkpointing, chỉ lưu activation ở mỗi lớp thứ K (thường K=1, nghĩa là tính lại tất cả). Cho thấy sự đánh đổi bộ nhớ - tính toán: checkpointing tiết kiệm bao nhiêu bộ nhớ, và làm chậm huấn luyện bao nhiêu (tính toán nhiều hơn khoảng 33% cho checkpointing đầy đủ)?

2. Mở rộng mô phỏng song song pipeline để triển khai lịch 1F1B (một tiến, một lùi) dùng bởi PipeDream. So sánh tỉ lệ bong bóng với lịch ngây thơ cho 4 giai đoạn và 8 micro-batch. Lịch 1F1B phải có bộ nhớ đỉnh thấp hơn vì nó bắt đầu các lượt truyền ngược sớm hơn.

3. Triển khai một bộ mô phỏng tích lũy gradient. Thay vì all-reduce sau mỗi micro-batch, tích lũy gradient cục bộ trong K bước, rồi mới all-reduce. Cho thấy cách này giảm giao tiếp K lần nhưng tạo ra gradient cuối cùng giống hệt (và do đó huấn luyện giống hệt).

4. Xây dựng bộ ước tính chi phí. Cho kích thước mô hình, số token mục tiêu, loại GPU (A100 giá $2/giờ, H100 giá $ 3,50/giờ), và chiến lược song song, ước tính tổng chi phí huấn luyện bằng đô la. Đối chiếu với các chi phí đã biết: Llama 3 405B được báo cáo tốn ~$100M, DeepSeek V3 tốn ~$ 5,6M.

5. Thêm ZeRO-Offload vào máy tính bộ nhớ. Giả sử RAM CPU là 512GB mỗi node và NVMe là 2TB. Cho thấy cách đẩy trạng thái bộ tối ưu sang CPU cho phép huấn luyện mô hình 70B trên 4 GPU thay vì 16, với cái giá là các bước bộ tối ưu chậm hơn 30-50%.

## Thuật ngữ chính

| Thuật ngữ | Mọi người nói | Ý nghĩa thật sự |
|------|----------------|----------------------|
| Song song dữ liệu | "Sao chép mô hình lên mọi GPU" | Mỗi GPU xử lý một mảnh dữ liệu khác nhau; gradient được lấy trung bình qua all-reduce sau mỗi bước |
| Song song tensor | "Chia một lớp trên các GPU" | Phân vùng ma trận trọng số để mỗi GPU tính một phần phép nhân ma trận; cần kết nối NVLink nhanh |
| Song song pipeline | "Chia lớp trên các GPU" | Mỗi GPU chạy một nhóm lớp khác nhau; dữ liệu chảy qua pipeline với các micro-batch để giảm bong bóng |
| FSDP | "Phân mảnh mọi thứ" | Fully Sharded Data Parallel -- mỗi GPU giữ 1/N trọng số, gradient và trạng thái bộ tối ưu; all-gather trước khi tính |
| ZeRO | "Phiên bản FSDP của DeepSpeed" | Zero Redundancy Optimizer với 3 giai đoạn: phân mảnh bộ tối ưu (Giai đoạn 1), + gradient (Giai đoạn 2), + tham số (Giai đoạn 3) |
| All-reduce | "Lấy trung bình trên các GPU" | Phép toán tập thể nơi mỗi GPU kết thúc với tổng (hoặc trung bình) đầu vào của tất cả GPU -- thường triển khai bằng ring all-reduce |
| All-gather | "Thu thập từ mọi GPU" | Phép toán tập thể nơi mỗi GPU kết thúc với nối ghép dữ liệu của tất cả GPU -- dùng trong FSDP để tái tạo tham số đầy đủ |
| Reduce-scatter | "Cộng và phân phối" | Phép toán tập thể giảm (cộng) dữ liệu và rải các khối khác nhau cho các GPU khác nhau -- dùng trong FSDP để phân mảnh gradient |
| Độ chính xác hỗn hợp | "Huấn luyện ở nửa độ chính xác" | Dùng FP16/BF16 cho truyền xuôi/ngược và FP32 cho trạng thái bộ tối ưu -- tiết kiệm ~25% bộ nhớ, không phải 50%, vì bộ tối ưu chiếm ưu thế |
| Bong bóng pipeline | "Thời gian nhàn rỗi trong pipeline" | Tỉ lệ thời gian GPU ngồi không chờ dữ liệu từ giai đoạn trước -- giảm bằng cách dùng nhiều micro-batch hơn |

## Đọc thêm

- [Rajbhandari et al., 2020 -- "ZeRO: Memory Optimizations Toward Training Trillion Parameter Models"](https://arxiv.org/abs/1910.02054) -- bài báo DeepSpeed ZeRO định nghĩa ba giai đoạn phân mảnh
- [Shoeybi et al., 2020 -- "Megatron-LM: Training Multi-Billion Parameter Language Models Using Model Parallelism"](https://arxiv.org/abs/1909.08053) -- song song tensor của NVIDIA cho transformer
- [Narayanan et al., 2021 -- "Efficient Large-Scale Language Model Training on GPU Clusters Using Megatron-LM"](https://arxiv.org/abs/2104.04473) -- song song 3D kết hợp dữ liệu, tensor và pipeline
- [Zhao et al., 2023 -- "PyTorch FSDP: Experiences on Scaling Fully Sharded Data Parallel"](https://arxiv.org/abs/2304.11277) -- cài đặt FSDP gốc của PyTorch
- [Llama 3 Technical Report](https://arxiv.org/abs/2407.21783) -- huấn luyện trên 16.384 GPU với chi tiết song song 3D
- [DeepSeek-V3 Technical Report](https://arxiv.org/abs/2412.19437) -- cách kiến trúc MoE giảm chi phí huấn luyện một bậc độ lớn

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/pre-training-mini-gpt) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/instruction-tuning-sft)
