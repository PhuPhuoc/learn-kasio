---
schema: 1
id: inference-optimization
legacyId: phase-10-llms-from-scratch/12-inference-optimization
title: Tối ưu hóa suy luận
order: 12
numLabel: "12"
durationMin: 120
type: Xây dựng
language: Python
prereq: Phase 10, các bài 01-08 (kiến trúc Transformer , cơ chế chú ý )
summary: Hai giai đoạn định hình quá trình suy luận của LLM. Prefill xử lý
  prompt của bạn song song -- giới hạn bởi tính toán. Decode sinh token lần lượt
  từng cái một -- giới hạn bởi bộ nhớ. Mọi kỹ thuật tối ưu đều nhắm vào một hoặc
  cả hai giai đoạn này.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/10-llms-from-scratch/12-inference-optimization/docs/en.md
---

## Mục tiêu học tập

- Cài đặt KV-cache để loại bỏ tính toán dư thừa trong quá trình sinh token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* tự hồi quy
- Giải thích hai giai đoạn prefill và decode của suy luận LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* và tại sao mỗi giai đoạn có điểm nghẽn khác nhau (giới hạn tính toán so với giới hạn bộ nhớ)
- Cài đặt batching liên tục và các khái niệm PagedAttention để tối đa hóa mức sử dụng GPU dưới các yêu cầu đồng thời
- So sánh các kỹ thuật tối ưu suy luận (KV-cache, giải mã suy đoán, flash attention) và đánh đổi thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)*/độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* của chúng

## Vấn đề

Bạn triển khai Llama 3 70B trên 4 GPU A100. Một người dùng đơn lẻ nhận được ~50 token mỗi giây. Nghe có vẻ nhanh. Rồi 100 người dùng cùng lúc gọi vào endpoint. Thông lượng tụt xuống 3 token/giây/người dùng. Hóa đơn GPU 25.000 USD/tháng của bạn phục vụ phản hồi chậm hơn cả tốc độ gõ của con người.

Bản thân mô hình không thay đổi giữa 1 người dùng và 100 người dùng. Cùng trọng số, cùng kiến trúc, cùng phép toán. Thứ thay đổi là cách bạn lên lịch công việc. Suy luận ngây thơ lãng phí hơn 90% năng lực tính toán GPU hiện có. Một người dùng đang chờ token thứ 47 giữ nguyên một chỗ trong batch trong khi bus bộ nhớ của GPU nằm chờ giữa các phép nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)*. Trong khi đó, prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* 2.000 token của một người dùng mới có thể lấp đầy khoảng thời gian chết đó bằng công việc tính toán hữu ích.

Đây không phải vấn đề mở rộng quy mô. Đây là vấn đề lên lịch. Các kỹ thuật trong bài này -- caching KV, batching liên tục, PagedAttention, giải mã suy đoán, caching tiền tố -- chính là điều tạo ra khác biệt giữa hóa đơn suy luận 25.000 USD/tháng và một hóa đơn 5.000 USD/tháng phục vụ cùng lưu lượng.

vLLM phục vụ Llama 3 70B trên 4xA100-80GB đạt ~50 token/giây/người dùng ở mức đồng thời thấp, và duy trì 15-25 TPS/người dùng với 100 yêu cầu đồng thời nhờ batching liên tục và PagedAttention. Không có các tối ưu này, cùng phần cứng đó chỉ phục vụ được 5 TPS/người dùng ở mức đồng thời như vậy. Cùng GPU, cùng mô hình, thông lượng gấp 4 lần.

## Khái niệm

### Prefill so với Decode

Mỗi yêu cầu suy luận LLM có hai giai đoạn riêng biệt.

**Prefill** xử lý toàn bộ prompt đầu vào. Mọi token đã biết trước, nên cơ chế chú ý có thể được tính song song trên toàn bộ chuỗi. Đây là một phép nhân ma trận lớn -- các lõi GPU luôn bận rộn. Điểm nghẽn là tính toán: phần cứng của bạn có thể cung cấp bao nhiêu FLOPS mỗi giây. Một A100 đạt 312 TFLOPS (BF16). Prefill cho một prompt 4.096 token trên mô hình 70B mất ~400ms trên một A100.

**Decode** sinh token đầu ra lần lượt, mỗi lần một token. Mỗi token mới chú ý tới tất cả token trước đó, nhưng mỗi lượt truyền xuôi chỉ tạo ra một token. Các ma trận trọng số có kích thước như trong prefill, nhưng bạn nhân chúng với một vector đơn thay vì một ma trận. Các lõi GPU hoàn thành trong vài micro giây, rồi chờ đợt trọng số tiếp theo đến từ bộ nhớ. Điểm nghẽn là băng thông bộ nhớ: tốc độ bạn có thể truyền trọng số mô hình từ HBM tới các đơn vị tính toán. Một A100 có băng thông 2 TB/s. Một mô hình 70B ở FP16 nặng 140 GB. Đọc toàn bộ mô hình một lần mất 70ms -- đó là giới hạn dưới của bạn cho một bước decode duy nhất.

```mermaid
graph LR
    subgraph "Prefill (compute-bound)"
        P1["All prompt tokens"] --> P2["Parallel attention"]
        P2 --> P3["Full matmul utilization"]
    end

    subgraph "Decode (memory-bound)"
        D1["One token at a time"] --> D2["Sequential generation"]
        D2 --> D3["Waiting on memory reads"]
    end

    P3 --> D1
```

Tỷ lệ **ops:byte** (còn gọi là cường độ số học) nắm bắt đánh đổi này. Nó đo số phép toán bạn thực hiện trên mỗi byte đọc từ bộ nhớ.

```
ops:byte ratio = FLOPs per token / bytes read from memory
```

Trong prefill với một batch 4.096 token, bạn thực hiện ~4.096 phép nhân-cộng trên mỗi trọng số được nạp. Tỷ lệ cao -- bạn bị giới hạn bởi tính toán. Trong decode với kích thước batch là 1, bạn thực hiện ~1 phép toán trên mỗi trọng số được nạp. Tỷ lệ thấp -- bạn bị giới hạn bởi bộ nhớ.

Trực giác cốt lõi: *decode bị giới hạn bởi bộ nhớ vì bạn phải đọc toàn bộ mô hình để tạo ra một token*. Mọi tối ưu dưới đây đều hoặc giảm lượng đọc, tăng kích thước batch token được xử lý trên mỗi lần đọc, hoặc tránh việc đọc hoàn toàn.

### KV Cache

Trong cơ chế chú ý, query của mỗi token chú ý tới vector key và value của mọi token trước đó. Nếu không cache, sinh token thứ N đòi hỏi tính lại phép chiếu key và value cho tất cả N-1 token đứng trước. Token 1 được chiếu khi sinh token 2, rồi lại khi sinh token 3, rồi lại khi sinh token 4. Đến token thứ 1.000, bạn đã chiếu token 1 tổng cộng 999 lần.

KV cache lưu các phép chiếu key và value từ mọi token trước đó. Khi sinh token thứ N, bạn chỉ tính key và value cho token N, rồi nối chúng với K/V đã cache từ token 1 đến N-1.

```mermaid
graph TD
    subgraph "Without KV Cache"
        A1["Token 5: recompute K,V for tokens 1-4"]
        A2["Token 6: recompute K,V for tokens 1-5"]
        A3["Token 7: recompute K,V for tokens 1-6"]
    end

    subgraph "With KV Cache"
        B1["Token 5: compute K5,V5, read K1-4,V1-4 from cache"]
        B2["Token 6: compute K6,V6, read K1-5,V1-5 from cache"]
        B3["Token 7: compute K7,V7, read K1-6,V1-6 from cache"]
    end
```

**Công thức bộ nhớ cho KV cache:**

```
KV cache size = 2 * num_layers * num_kv_heads * head_dim * seq_len * bytes_per_param
```

Với Llama 3 70B (80 lớp, 8 KV head với GQA, head_dim=128, BF16):

```
per token: 2 * 80 * 8 * 128 * 2 bytes = 327,680 bytes = 320 KB
at 4,096 tokens: 320 KB * 4,096 = 1.28 GB
at 128K tokens: 320 KB * 131,072 = 40 GB
```

Một cuộc hội thoại đơn lẻ với ngữ cảnh 128K cho Llama 3 70B tiêu tốn 40 GB KV cache -- một nửa bộ nhớ của một A100. Với 100 người dùng đồng thời, mỗi người 4K token, chỉ riêng KV cache đã cần 128 GB. Đây là lý do việc quản lý KV cache là thách thức trung tâm của tối ưu suy luận.

### Batching liên tục

Static batching chờ cho một batch N yêu cầu đến đủ, xử lý chúng cùng nhau, và chờ đến khi *tất cả* hoàn thành mới nhận yêu cầu mới. Nếu một yêu cầu cần 500 token và yêu cầu khác cần 10 token, yêu cầu ngắn nằm chờ trong 490 bước decode sau khi đã xong.

Batching liên tục (còn gọi là batching mức lần lặp) chèn yêu cầu mới vào batch ngay khi bất kỳ yêu cầu nào hoàn thành. Batch được đánh giá lại ở mọi bước decode. Một yêu cầu hoàn thành sau 10 token được thay ngay bằng một yêu cầu đang chờ.

```mermaid
sequenceDiagram
    participant GPU
    participant R1 as Request 1 (50 tokens)
    participant R2 as Request 2 (10 tokens)
    participant R3 as Request 3 (30 tokens)
    participant R4 as Request 4 (waiting)

    Note over GPU: Static batching
    GPU->>R1: Process batch [R1, R2, R3]
    Note over R2: R2 done at step 10
    Note over R2: Wasting 40 steps...
    Note over R3: R3 done at step 30
    Note over R3: Wasting 20 steps...
    GPU->>R4: Finally start R4 at step 50

    Note over GPU: Continuous batching
    GPU->>R1: Process batch [R1, R2, R3]
    Note over R2: R2 done at step 10
    GPU->>R4: Insert R4 at step 11
    Note over R3: R3 done at step 30
```

Mức cải thiện thông lượng phụ thuộc vào độ biến thiên của độ dài đầu ra. Với độ dài đồng đều, batching liên tục ngang bằng static batching. Với độ dài thay đổi (trường hợp phổ biến), batching liên tục có thể cho thông lượng cao hơn 2-5 lần vì các chỗ trong GPU không bao giờ nằm trống.

### PagedAttention

KV cache cho mỗi yêu cầu là một khối bộ nhớ liền mạch. Khi các yêu cầu đến và đi, bộ nhớ bị phân mảnh -- giống hệt phân mảnh RAM trong hệ điều hành. Một yêu cầu 4K token cần 1.28 GB liền mạch. Dù tổng cộng bạn còn 2 GB trống, bạn có thể không có 1.28 GB *liền mạch*. Bạn hoặc lãng phí bộ nhớ hoặc từ chối yêu cầu.

PagedAttention (từ vLLM) áp dụng bộ nhớ ảo kiểu hệ điều hành cho KV cache. Thay vì cấp một khối liền mạch cho mỗi yêu cầu, nó cấp các "trang" kích thước cố định (thường 16 token mỗi trang). Các trang có thể nằm bất kỳ đâu trong bộ nhớ GPU vật lý. Một bảng trang ánh xạ vị trí chuỗi logic của mỗi yêu cầu tới vị trí trang vật lý.

```mermaid
graph TD
    subgraph "Contiguous allocation"
        C1["Request A: 2GB block"]
        C2["[free: 0.5GB]"]
        C3["Request B: 1GB block"]
        C4["[free: 1.5GB -- but fragmented]"]
    end

    subgraph "PagedAttention"
        P1["Page pool: 256 pages of 16 tokens each"]
        P2["Request A: pages 3,7,12,45,88..."]
        P3["Request B: pages 1,4,9,22,67..."]
        P4["No fragmentation, no waste"]
    end
```

PagedAttention cũng cho phép **copy-on-write** cho các tiền tố chia sẻ. Nếu 50 yêu cầu chia sẻ cùng một system prompt, các trang KV cache cho system prompt đó được lưu một lần và được cả 50 yêu cầu tham chiếu. Chỉ khi một yêu cầu rẽ nhánh (tin nhắn người dùng khác nhau) thì nó mới có trang riêng. Điều này cắt giảm bộ nhớ mạnh mẽ cho các ứng dụng có system prompt dùng chung.

vLLM báo cáo mức lãng phí bộ nhớ gần như bằng không (~4% so với ~60-80% khi cấp phát ngây thơ) nhờ PagedAttention.

### Giải mã suy đoán

Decode chậm vì nó tuần tự -- bạn sinh một token, nạp lại nó, rồi sinh token tiếp theo. Nhưng nếu bạn có thể đoán trước 5 token kế tiếp thật rẻ, rồi xác minh tất cả cùng lúc thì sao?

Giải mã suy đoán dùng một **mô hình nháp** nhỏ, nhanh để sinh K token ứng viên. **Mô hình đích** lớn sau đó xử lý tất cả K ứng viên trong một lượt truyền xuôi duy nhất (trông giống prefill -- song song, giới hạn tính toán, hiệu quả). Nếu mô hình đích đồng ý với dự đoán của mô hình nháp, bạn chấp nhận cả K token trong thời gian của một lượt truyền xuôi của mô hình đích. Nếu nó không đồng ý tại vị trí j, bạn chấp nhận token từ 1 đến j-1 và bỏ phần còn lại.

```mermaid
graph LR
    D["Draft model (1B)"] -->|"Generate 5 tokens<br/>~5ms"| C["Candidates: the cat sat on the"]
    C --> T["Target model (70B)"]
    T -->|"Verify all 5 in one pass<br/>~70ms"| V{"Match?"}
    V -->|"4 of 5 match"| A["Accept 4 tokens in 75ms<br/>vs 280ms sequential"]
    V -->|"Mismatch at pos 5"| R["Reject token 5<br/>Resample from target"]
```

Tốc độ tăng phụ thuộc vào **tỷ lệ chấp nhận** -- tần suất dự đoán của mô hình nháp khớp với mô hình đích. Với một mô hình Llama 3 8B làm nháp cho Llama 3 70B, tỷ lệ chấp nhận 70-85% là điển hình trên ngôn ngữ tự nhiên. Điều này chuyển thành tốc độ decode nhanh hơn 2-3 lần.

Ba hướng tiếp cận để giải mã suy đoán:

| Phương pháp | Nguồn bản nháp | Tỷ lệ chấp nhận | Chi phí phụ |
|-------------|-----------------|-----------------|-------------|
| Draft-target (Leviathan và cộng sự) | Mô hình nhỏ riêng biệt | 70-85% | Bộ nhớ cho mô hình nháp |
| EAGLE (Li và cộng sự) | Đầu nhẹ gắn trên mô hình đích | 75-90% | ~1% tham số phụ |
| Tra cứu n-gram | Bảng n-gram token | 40-60% | Không đáng kể |

**EAGLE** huấn luyện một đầu tự hồi quy nhỏ trên trạng thái ẩn của mô hình đích. Nó dự đoán embedding của token kế tiếp bằng các đặc trưng ở lớp gần cuối của mô hình đích. Vì nó hoạt động trên chính biểu diễn của mô hình đích (không phải một mô hình riêng), nó đạt tỷ lệ chấp nhận cao hơn với bộ nhớ phụ tối thiểu. EAGLE-2 thêm một cây nháp động điều chỉnh số ứng viên dựa trên ngữ cảnh.

**Giải mã suy đoán n-gram** duy trì một bảng các phần tiếp nối n-gram từ ngữ cảnh hiện tại hoặc một kho ngữ liệu dựng sẵn. Nếu bản nháp khớp với những gì đã xuất hiện trước đó trong cùng cuộc hội thoại (mẫu lặp lại, mã nguồn, đầu ra có cấu trúc), nó kích hoạt với chi phí mạng nơ-ron bằng không. Tỷ lệ chấp nhận thấp hơn trung bình nhưng chi phí cho mỗi lần suy đoán về cơ bản là miễn phí.

Giải mã suy đoán là *chính xác về mặt toán học* -- phân phối đầu ra giống hệt phân phối của mô hình đích. Nó không phải là xấp xỉ. Bước xác minh đảm bảo mọi token được chấp nhận có xác suất đúng như mô hình đích sẽ gán.

### Caching tiền tố

Nhiều yêu cầu chia sẻ cùng một tiền tố. Một system prompt của chatbot. Một khối ngữ cảnh RAG. Một tập ví dụ few-shot. Nếu không có caching tiền tố, mỗi yêu cầu tính lại KV cache cho các token chia sẻ này từ đầu.

Caching tiền tố lưu KV cache cho các tiền tố phổ biến và tái sử dụng nó giữa các yêu cầu. Khi một yêu cầu mới đến với tiền tố đã biết, hệ thống sao chép (hoặc tham chiếu) các mục KV đã cache và chỉ tính KV cho phần đuôi riêng biệt.

Với một system prompt 2.000 token chia sẻ cho tất cả yêu cầu, caching tiền tố loại bỏ ~400ms prefill mỗi yêu cầu. Ở 100 yêu cầu/giây, điều đó tiết kiệm 40 giây tính toán GPU mỗi giây -- nhiều hơn công việc của một GPU.

RadixAttention của SGLang cài đặt caching tiền tố bằng một cây radix (trie) đánh chỉ mục các tiền tố theo nội dung token của chúng. Mọi yêu cầu khớp với tiền tố đã lưu nhận KV cache miễn phí. Cây này cho phép khớp tiền tố một phần -- nếu bạn chia sẻ 1.500 trong 2.000 token tiền tố với một mục đã cache, bạn tái sử dụng 1.500 token đó và chỉ tính lại 500 token.

### Các engine suy luận

Ba engine chiếm ưu thế trong phục vụ LLM thực tế:

| Engine | Đổi mới chính | Tốt nhất cho |
|--------|---------------|--------------|
| vLLM | PagedAttention, batching liên tục | Phục vụ đa dụng, tương thích cao nhất |
| SGLang | RadixAttention (caching tiền tố), sinh có cấu trúc | Chatbot nhiều lượt, giải mã có ràng buộc |
| TensorRT-LLM | Hợp nhất kernel của NVIDIA, lượng tử hóa FP8 | Thông lượng đơn GPU tối đa trên phần cứng NVIDIA |

**vLLM** là điểm khởi đầu mặc định. Nó hỗ trợ phạm vi mô hình rộng nhất, chạy trên mọi hãng GPU (NVIDIA, AMD, Intel), và đạt thông lượng mạnh nhờ PagedAttention + batching liên tục. API tương thích OpenAI nghĩa là bạn có thể thả nó vào làm bản thay thế cho bất kỳ lời gọi OpenAI API nào.

**SGLang** xây trên cùng nền tảng như vLLM nhưng thêm RadixAttention cho caching tiền tố và một ngôn ngữ chuyên miền cho các chương trình LLM có cấu trúc. Nếu khối lượng công việc của bạn liên quan tới hội thoại nhiều lượt, sử dụng công cụ, hoặc giải mã có ràng buộc (đầu ra JSON, sinh dẫn dắt bởi regex), SGLang thường vượt vLLM 2-5 lần nhờ tái sử dụng tiền tố.

**TensorRT-LLM** biên dịch mô hình thành các kernel GPU NVIDIA được tối ưu hóa. Nó hợp nhất các phép toán (chú ý + tuyến tính + kích hoạt trong một kernel), dùng FP8 trên GPU H100, và tích hợp với NVIDIA Triton Inference Server để triển khai thực tế. Nó đạt thông lượng đơn GPU cao nhất trên phần cứng NVIDIA nhưng cần thiết lập nhiều hơn và chỉ chạy trên GPU NVIDIA.

Số liệu thực tế cho Llama 3 70B (4xA100-80GB, BF16):

| Chỉ số | vLLM | SGLang | TensorRT-LLM |
|--------|------|--------|---------------|
| Thông lượng (1 người dùng) | ~50 TPS | ~55 TPS | ~65 TPS |
| Thông lượng (100 người dùng) | ~2.500 tổng TPS | ~3.200 tổng TPS | ~3.000 tổng TPS |
| Thời gian tới token đầu tiên | ~400ms | ~300ms (khớp tiền tố) | ~350ms |
| Ngữ cảnh tối đa | 128K | 128K | 128K |

### Khung Ops:Byte

Bạn không thể tối ưu thứ mà bạn không đo. Tỷ lệ ops:byte cho bạn biết mình đang bị giới hạn bởi tính toán hay bộ nhớ, điều này quyết định tối ưu nào là quan trọng.

```
Compute roof: peak FLOPS of the GPU
Memory roof:  peak bandwidth * ops:byte ratio
```

Khi ops:byte thấp (decode, batch nhỏ), bạn chạm trần băng thông bộ nhớ. Thêm tính toán (xung nhịp cao hơn, nhiều lõi hơn) không giúp ích gì. Bạn cần giảm các lần đọc bộ nhớ (lượng tử hóa, nén KV cache) hoặc tăng kích thước batch để phân bổ các lần đọc trên nhiều công việc hữu ích hơn.

Khi ops:byte cao (prefill, batch lớn), bạn chạm trần tính toán. Tối ưu băng thông bộ nhớ không giúp gì. Bạn cần GPU nhanh hơn, hợp nhất kernel, hoặc độ chính xác thấp hơn để ép thêm FLOPS.

| Kịch bản | ops:byte | Giới hạn | Tối ưu bằng |
|----------|----------|----------|-------------|
| Prefill, batch=1 | ~4.096 | Tính toán | Hợp nhất kernel, FP8 |
| Decode, batch=1 | ~1 | Bộ nhớ | Lượng tử hóa, nén KV |
| Decode, batch=32 | ~32 | Bộ nhớ | Batch lớn hơn, batching liên tục |
| Decode, batch=256 | ~256 | Chuyển tiếp | Cả hai đều quan trọng |
| Decode, batch=1024 | ~1.024 | Tính toán | Hợp nhất kernel, song song tensor |

Điểm giao nhau trên A100 vào khoảng ops:byte = 156 (312 TFLOPS / 2 TB/s). Dưới 156, bạn bị giới hạn bởi bộ nhớ. Trên 156, bạn bị giới hạn bởi tính toán. Batching liên tục đẩy decode về phía điểm giao này bằng cách nhồi nhiều token hơn mỗi lần lặp.

![Sơ đồ minh họa](assets/context-window-slide.png)

## Tự xây dựng

### Bước 1: KV Cache từ đầu

Chúng ta xây một KV cache đa đầu lưu các phép chiếu key và value theo từng lớp, theo từng đầu, và minh họa mẫu tăng trưởng bộ nhớ.

```python
import numpy as np

class KVCache:
    def __init__(self, num_layers, num_heads, head_dim, max_seq_len, dtype=np.float16):
        self.num_layers = num_layers
        self.num_heads = num_heads
        self.head_dim = head_dim
        self.max_seq_len = max_seq_len
        self.dtype = dtype

        self.k_cache = np.zeros(
            (num_layers, num_heads, max_seq_len, head_dim), dtype=dtype
        )
        self.v_cache = np.zeros(
            (num_layers, num_heads, max_seq_len, head_dim), dtype=dtype
        )
        self.seq_len = 0

    def update(self, layer_idx, new_keys, new_values):
        num_new = new_keys.shape[1]
        end = self.seq_len + num_new
        self.k_cache[layer_idx, :, self.seq_len:end, :] = new_keys
        self.v_cache[layer_idx, :, self.seq_len:end, :] = new_values
        return (
            self.k_cache[layer_idx, :, :end, :],
            self.v_cache[layer_idx, :, :end, :]
        )

    def advance(self, num_tokens):
        self.seq_len += num_tokens

    def memory_bytes(self):
        return self.k_cache.nbytes + self.v_cache.nbytes

    def used_bytes(self):
        per_token = 2 * self.num_layers * self.num_heads * self.head_dim * np.dtype(self.dtype).itemsize
        return per_token * self.seq_len
```

### Bước 2: Cơ chế chú ý với KV Cache

Một cơ chế chú ý đa đầu được đơn giản hóa, sử dụng KV cache cho các bước decode.

```python
def scaled_dot_product_attention(query, keys, values):
    head_dim = query.shape[-1]
    scores = np.matmul(query, keys.transpose(0, 1, 3, 2)) / np.sqrt(head_dim)
    seq_len_q = scores.shape[-2]
    seq_len_k = scores.shape[-1]
    if seq_len_q > 1:
        mask = np.triu(np.ones((seq_len_q, seq_len_k), dtype=np.float32), k=seq_len_k - seq_len_q + 1)
        scores = scores + mask * (-1e9)
    max_scores = np.max(scores, axis=-1, keepdims=True)
    exp_scores = np.exp(scores - max_scores)
    attn_weights = exp_scores / np.sum(exp_scores, axis=-1, keepdims=True)
    return np.matmul(attn_weights, values)


class MultiHeadAttention:
    def __init__(self, d_model, num_heads):
        self.num_heads = num_heads
        self.head_dim = d_model // num_heads
        scale = np.sqrt(2.0 / d_model)
        self.W_q = np.random.randn(d_model, d_model).astype(np.float32) * scale
        self.W_k = np.random.randn(d_model, d_model).astype(np.float32) * scale
        self.W_v = np.random.randn(d_model, d_model).astype(np.float32) * scale
        self.W_o = np.random.randn(d_model, d_model).astype(np.float32) * scale

    def forward(self, x, kv_cache=None, layer_idx=0):
        batch, seq_len, d_model = x.shape
        Q = np.matmul(x, self.W_q).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)
        K = np.matmul(x, self.W_k).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)
        V = np.matmul(x, self.W_v).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)

        if kv_cache is not None:
            K_full, V_full = kv_cache.update(layer_idx, K[0], V[0])
            K = K_full[np.newaxis, :, :, :]
            V = V_full[np.newaxis, :, :, :]
            if seq_len == 1:
                kv_cache.advance(1)

        attn_out = scaled_dot_product_attention(Q, K, V)
        attn_out = attn_out.transpose(0, 2, 1, 3).reshape(batch, -1, d_model)
        return np.matmul(attn_out, self.W_o)
```

### Bước 3: Bộ mô phỏng batching liên tục

Phần này mô phỏng sự khác biệt về lên lịch giữa static batching và batching liên tục.

```python
import heapq

class Request:
    def __init__(self, request_id, prompt_tokens, output_tokens, arrival_step):
        self.request_id = request_id
        self.prompt_tokens = prompt_tokens
        self.output_tokens = output_tokens
        self.arrival_step = arrival_step
        self.tokens_generated = 0
        self.start_step = None
        self.end_step = None

    def is_done(self):
        return self.tokens_generated >= self.output_tokens


def simulate_static_batching(requests, batch_size):
    step = 0
    completed = []
    queue = list(requests)
    queue.sort(key=lambda r: r.arrival_step)

    while queue:
        batch = []
        while queue and len(batch) < batch_size:
            r = queue.pop(0)
            r.start_step = max(step, r.arrival_step)
            batch.append(r)

        if batch:
            step = max(step, max(r.start_step for r in batch))
            max_output = max(r.output_tokens for r in batch)
            for r in batch:
                r.tokens_generated = r.output_tokens
                r.end_step = step + max_output
            step += max_output
            completed.extend(batch)

    return completed


def simulate_continuous_batching(requests, batch_size):
    step = 0
    completed = []
    queue = sorted(requests, key=lambda r: r.arrival_step)
    queue_idx = 0
    active = []
    waiting = []

    while queue_idx < len(queue) or active or waiting:
        while queue_idx < len(queue) and queue[queue_idx].arrival_step <= step:
            waiting.append(queue[queue_idx])
            queue_idx += 1

        while waiting and len(active) < batch_size:
            r = waiting.pop(0)
            r.start_step = step
            active.append(r)

        if not active:
            if waiting:
                step += 1
                continue
            elif queue_idx < len(queue):
                step = queue[queue_idx].arrival_step
                continue
            else:
                break

        for r in active:
            r.tokens_generated += 1

        done = [r for r in active if r.is_done()]
        for r in done:
            r.end_step = step + 1
            completed.append(r)
        active = [r for r in active if not r.is_done()]

        step += 1

    return completed


def batching_stats(completed):
    latencies = [r.end_step - r.arrival_step for r in completed]
    total_time = max(r.end_step for r in completed) - min(r.arrival_step for r in completed)
    total_tokens = sum(r.output_tokens for r in completed)
    return {
        "avg_latency": np.mean(latencies),
        "p50_latency": np.median(latencies),
        "p99_latency": np.percentile(latencies, 99),
        "total_time": total_time,
        "throughput": total_tokens / total_time if total_time > 0 else 0,
    }
```

### Bước 4: Cache tiền tố

Một cache tiền tố dựa trên trie lưu các mục KV cho những tiền tố dùng chung.

```python
class TrieNode:
    def __init__(self):
        self.children = {}
        self.kv_data = None
        self.hit_count = 0


class PrefixCache:
    def __init__(self, max_entries=1000):
        self.root = TrieNode()
        self.max_entries = max_entries
        self.total_entries = 0
        self.hits = 0
        self.misses = 0

    def _walk(self, token_ids):
        node = self.root
        depth = 0
        for tid in token_ids:
            if tid not in node.children:
                break
            node = node.children[tid]
            depth += 1
        return node, depth

    def lookup(self, token_ids):
        node, depth = self._walk(token_ids)
        if depth > 0:
            self.hits += 1
            current = self.root
            for tid in token_ids[:depth]:
                current = current.children[tid]
                current.hit_count += 1
            kv_entries = []
            current = self.root
            for tid in token_ids[:depth]:
                current = current.children[tid]
                if current.kv_data is not None:
                    kv_entries.append(current.kv_data)
            return depth, kv_entries
        self.misses += 1
        return 0, []

    def insert(self, token_ids, kv_per_token):
        node = self.root
        for i, tid in enumerate(token_ids):
            if tid not in node.children:
                if self.total_entries >= self.max_entries:
                    return i
                node.children[tid] = TrieNode()
                self.total_entries += 1
            node = node.children[tid]
            if i < len(kv_per_token):
                node.kv_data = kv_per_token[i]
        return len(token_ids)

    def hit_rate(self):
        total = self.hits + self.misses
        return self.hits / total if total > 0 else 0.0
```

### Bước 5: Bộ mô phỏng giải mã suy đoán

Chúng ta mô phỏng giải mã suy đoán draft-target với tỷ lệ chấp nhận có thể cấu hình.

```python
class DraftModel:
    def __init__(self, vocab_size, acceptance_rate=0.8):
        self.vocab_size = vocab_size
        self.acceptance_rate = acceptance_rate

    def generate(self, context, num_tokens):
        tokens = np.random.randint(0, self.vocab_size, size=num_tokens)
        return tokens

    def get_probs(self, context, token):
        probs = np.random.dirichlet(np.ones(self.vocab_size))
        return probs


class TargetModel:
    def __init__(self, vocab_size):
        self.vocab_size = vocab_size

    def get_probs(self, context, tokens=None):
        if tokens is not None:
            return [np.random.dirichlet(np.ones(self.vocab_size)) for _ in tokens]
        return np.random.dirichlet(np.ones(self.vocab_size))


def speculative_decode(draft_model, target_model, context, num_speculative=5,
                       draft_cost=1.0, target_cost=10.0, verify_cost=12.0):
    total_tokens = 0
    total_cost = 0.0
    accepted_counts = []
    context = list(context)

    max_tokens = 100

    while total_tokens < max_tokens:
        draft_tokens = draft_model.generate(context, num_speculative)
        total_cost += draft_cost * num_speculative

        target_probs = target_model.get_probs(context, draft_tokens)
        total_cost += verify_cost

        accepted = 0
        for i, token in enumerate(draft_tokens):
            draft_p = draft_model.get_probs(context + list(draft_tokens[:i]), token)
            target_p = target_probs[i]

            r = np.random.random()
            acceptance_prob = min(1.0, target_p[token] / (draft_p[token] + 1e-10))

            if r < draft_model.acceptance_rate:
                accepted += 1
                context.append(token)
                total_tokens += 1
            else:
                new_token = np.random.choice(draft_model.vocab_size, p=target_p)
                context.append(new_token)
                total_tokens += 1
                break

        accepted_counts.append(accepted)

        if accepted == num_speculative:
            bonus_probs = target_model.get_probs(context)
            bonus_token = np.random.choice(draft_model.vocab_size, p=bonus_probs)
            context.append(bonus_token)
            total_tokens += 1

    sequential_cost = total_tokens * target_cost
    return {
        "total_tokens": total_tokens,
        "speculative_cost": total_cost,
        "sequential_cost": sequential_cost,
        "speedup": sequential_cost / total_cost if total_cost > 0 else 1.0,
        "avg_accepted": np.mean(accepted_counts),
        "acceptance_rate": np.mean(accepted_counts) / num_speculative,
    }


def compare_speculation_strategies(vocab_size=1000, num_trials=20):
    results = {}

    for name, acceptance_rate, spec_tokens in [
        ("Draft-target (8B->70B)", 0.78, 5),
        ("EAGLE", 0.85, 6),
        ("N-gram", 0.50, 4),
        ("No speculation", 0.0, 0),
    ]:
        if spec_tokens == 0:
            results[name] = {
                "speedup": 1.0,
                "acceptance_rate": 0.0,
                "avg_accepted": 0.0,
            }
            continue

        trial_results = []
        for _ in range(num_trials):
            draft = DraftModel(vocab_size, acceptance_rate=acceptance_rate)
            target = TargetModel(vocab_size)
            context = list(np.random.randint(0, vocab_size, size=10))
            result = speculative_decode(draft, target, context, num_speculative=spec_tokens)
            trial_results.append(result)

        results[name] = {
            "speedup": np.mean([r["speedup"] for r in trial_results]),
            "acceptance_rate": np.mean([r["acceptance_rate"] for r in trial_results]),
            "avg_accepted": np.mean([r["avg_accepted"] for r in trial_results]),
        }

    return results
```

### Bước 6: Trình phân tích bộ nhớ KV Cache

Tính nhu cầu bộ nhớ KV cache cho các cấu hình mô hình thực tế.

```python
MODEL_CONFIGS = {
    "Llama-3-8B": {
        "num_layers": 32, "num_kv_heads": 8, "head_dim": 128,
        "model_params_b": 8, "gqa": True,
    },
    "Llama-3-70B": {
        "num_layers": 80, "num_kv_heads": 8, "head_dim": 128,
        "model_params_b": 70, "gqa": True,
    },
    "Llama-3-405B": {
        "num_layers": 126, "num_kv_heads": 8, "head_dim": 128,
        "model_params_b": 405, "gqa": True,
    },
    "Mistral-7B": {
        "num_layers": 32, "num_kv_heads": 8, "head_dim": 128,
        "model_params_b": 7, "gqa": True,
    },
    "GPT-4-est": {
        "num_layers": 120, "num_kv_heads": 96, "head_dim": 128,
        "model_params_b": 1800, "gqa": False,
    },
}


def kv_cache_memory(config, seq_len, dtype_bytes=2):
    per_token = 2 * config["num_layers"] * config["num_kv_heads"] * config["head_dim"] * dtype_bytes
    total = per_token * seq_len
    return {
        "per_token_bytes": per_token,
        "per_token_kb": per_token / 1024,
        "total_bytes": total,
        "total_mb": total / (1024 ** 2),
        "total_gb": total / (1024 ** 3),
    }


def memory_budget(config, gpu_memory_gb, model_dtype_bytes=2, kv_dtype_bytes=2):
    model_memory_gb = config["model_params_b"] * 1e9 * model_dtype_bytes / (1024 ** 3)
    overhead_gb = gpu_memory_gb * 0.1
    available_for_kv = gpu_memory_gb - model_memory_gb - overhead_gb

    if available_for_kv <= 0:
        return {"error": "Model does not fit in GPU memory", "model_memory_gb": model_memory_gb}

    per_token = 2 * config["num_layers"] * config["num_kv_heads"] * config["head_dim"] * kv_dtype_bytes
    max_tokens = int(available_for_kv * (1024 ** 3) / per_token)

    return {
        "gpu_memory_gb": gpu_memory_gb,
        "model_memory_gb": round(model_memory_gb, 1),
        "overhead_gb": round(overhead_gb, 1),
        "available_for_kv_gb": round(available_for_kv, 1),
        "max_total_tokens": max_tokens,
        "max_users_at_2k": max_tokens // 2048,
        "max_users_at_4k": max_tokens // 4096,
        "max_users_at_32k": max_tokens // 32768,
    }
```

## Sử dụng

Với vLLM:

```python
from vllm import LLM, SamplingParams

llm = LLM(
    model="meta-llama/Meta-Llama-3-70B-Instruct",
    tensor_parallel_size=4,
    enable_prefix_caching=True,
    max_model_len=8192,
    gpu_memory_utilization=0.9,
)

params = SamplingParams(temperature=0.7, max_tokens=256)
outputs = llm.generate(["Explain inference optimization in one paragraph."], params)
```

Với SGLang cho caching tiền tố + đầu ra có cấu trúc:

```python
import sglang as sgl

@sgl.function
def classify(s, text):
    s += sgl.system("You are a classifier. Output JSON only.")
    s += sgl.user(f"Classify this text: {text}")
    s += sgl.assistant(sgl.gen("result", regex=r'\{"label": "(positive|negative|neutral)"\}'))

runtime = sgl.Runtime(model_path="meta-llama/Meta-Llama-3-70B-Instruct", tp_size=4)
sgl.set_default_backend(runtime)

results = classify.run_batch([
    {"text": "This product is amazing!"},
    {"text": "Terrible experience."},
    {"text": "It was okay I guess."},
])
```

Với TensorRT-LLM:

```python
import tensorrt_llm
from tensorrt_llm.runtime import ModelRunner

runner = ModelRunner.from_dir("./llama-70b-trt-engine/", rank=0)

outputs = runner.generate(
    batch_input_ids=[tokenizer.encode("Explain KV caching.")],
    max_new_tokens=256,
    temperature=0.7,
)
```

## Hoàn thiện

Bài học này tạo ra:
- `outputs/skill-inference-optimization.md` -- một kỹ năng để chẩn đoán và tối ưu hóa phục vụ suy luận LLM

## Bài tập

1. Sửa trình phân tích KV cache để so sánh lượng tử hóa KV cache FP16 so với FP8 so với INT4. Với Llama 3 70B ở ngữ cảnh 4K, hãy tính số người dùng đồng thời tối đa cho từng loại trên 4xA100-80GB. Lượng tử hóa KV xuống INT4 về cơ bản phải tăng gấp 4 lần dung lượng người dùng.

2. Mở rộng bộ mô phỏng batching liên tục để theo dõi mức sử dụng GPU (phần các chỗ trong batch được lấp đầy ở mỗi bước). Vẽ mức sử dụng theo thời gian cho cả static batching và batching liên tục với 50 yêu cầu có độ dài đầu ra theo phân phối Pareto (shape=1.5, scale=20). Batching liên tục phải duy trì mức sử dụng >80%.

3. Cài đặt phiên bản KV cache cho cơ chế chú ý truy vấn nhóm (GQA) trong đó `num_kv_heads < num_query_heads`. Llama 3 70B dùng 64 đầu truy vấn nhưng chỉ có 8 KV head. Hãy tính mức tiết kiệm bộ nhớ so với cơ chế chú ý đa đầu đầy đủ (giảm 8 lần kích thước KV cache).

4. Xây một cache tiền tố dùng chiến lược loại bỏ LRU. Đặt max_entries là 500 và sinh 1.000 yêu cầu trong đó 60% chia sẻ một trong 5 tiền tố phổ biến. Đo tỷ lệ trúng và so sánh với cache không giới hạn. Với chiến lược loại bỏ tốt, tỷ lệ trúng phải duy trì trên 55%.

5. Mở rộng bộ mô phỏng giải mã suy đoán để cài đặt suy đoán theo cây (kiểu EAGLE-2). Thay vì một chuỗi K token nháp đơn lẻ, hãy sinh một cây ứng viên (ví dụ 2 nhánh tại mỗi mức trong 3 mức = 8 ứng viên lá). So sánh tổng số token được chấp nhận mỗi vòng xác minh so với suy đoán tuyến tính.

## Thuật ngữ chính

| Thuật ngữ | Mọi người nói | Ý nghĩa thực sự |
|-----------|---------------|-----------------|
| Prefill | "Xử lý prompt" | Tính cơ chế chú ý trên toàn bộ token đầu vào song song -- giới hạn bởi tính toán vì phép nhân ma trận đầy đủ giữ các lõi GPU luôn bận |
| Decode | "Sinh token" | Tạo một token mỗi lượt truyền xuôi, mỗi lần đọc toàn bộ trọng số mô hình -- giới hạn bởi bộ nhớ vì tính toán xong trước khi đợt trọng số tiếp theo đến |
| KV cache | "Cache trạng thái chú ý" | Lưu các phép chiếu key và value cho mọi token trước đó để chúng không bị tính lại ở mỗi bước decode -- đánh đổi bộ nhớ lấy tính toán |
| Batching liên tục | "Batching động" | Chèn yêu cầu mới vào batch đang chạy ngay khi bất kỳ yêu cầu nào xong, được đánh giá ở mỗi lần lặp decode thay vì chờ cả batch |
| PagedAttention | "Bộ nhớ ảo cho KV cache" | Cấp KV cache theo các trang kích thước cố định thay vì khối liền mạch, loại bỏ phân mảnh bộ nhớ và cho phép copy-on-write cho tiền tố dùng chung |
| Giải mã suy đoán | "Nháp và xác minh" | Dùng một mô hình nháp nhanh đề xuất nhiều token, rồi xác minh tất cả trong một lượt truyền xuôi của mô hình đích -- chính xác về toán học, nhanh hơn 2-3 lần |
| EAGLE | "Giải mã tự suy đoán" | Một biến thể giải mã suy đoán huấn luyện một đầu nhẹ trên chính trạng thái ẩn của mô hình đích, đạt tỷ lệ chấp nhận cao hơn một mô hình nháp riêng |
| Caching tiền tố | "Tái sử dụng KV của system prompt" | Lưu các mục KV cache đã tính cho tiền tố phổ biến (system prompt, ví dụ few-shot) và tái sử dụng giữa các yêu cầu để bỏ qua prefill dư thừa |
| Tỷ lệ ops:byte | "Cường độ số học" | Tỷ lệ phép toán tính toán trên số byte bộ nhớ được đọc -- xác định khối lượng công việc bị giới hạn bởi tính toán (tỷ lệ cao) hay bộ nhớ (tỷ lệ thấp) |
| Thời gian tới token đầu tiên | "TTFT" | Độ trễ từ khi nhận yêu cầu đến khi tạo ra token đầu tiên -- bị chi phối bởi thời gian prefill với prompt dài |

## Đọc thêm

- Kwon và cộng sự, "Efficient Memory Management for Large Language Model Serving with PagedAttention" (2023) -- bài báo vLLM giới thiệu quản lý KV cache dạng trang, nay là chuẩn mực ngành cho phục vụ suy luận
- Leviathan và cộng sự, "Fast Inference from Transformers via Speculative Decoding" (2023) -- bài báo nền tảng chứng minh rằng suy đoán nháp-xác minh tạo ra phân phối đúng như mô hình đích trong khi nhanh hơn 2-3 lần
- Li và cộng sự, "EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty" (2024) -- đạt tỷ lệ chấp nhận cao hơn bằng cách huấn luyện một đầu trên chính đặc trưng của mô hình đích thay vì dùng một mô hình nháp riêng
- Zheng và cộng sự, "SGLang: Efficient Execution of Structured Language Model Programs" (2024) -- giới thiệu RadixAttention cho caching tiền tố và một mô hình lập trình cho các chương trình LLM nhiều lời gọi
- Williams và cộng sự, "Roofline: An Insightful Visual Performance Model for Multicore Architectures" (2009) -- bài báo roofline gốc đã hình thức hóa khung ops:byte để lý luận về điểm nghẽn tính toán so với bộ nhớ

---

[← Bài trước](/topics/ai-engineering/sections/llms-from-scratch/lessons/quantization) · [Mục lục Phase 10](/topics/ai-engineering/sections/llms-from-scratch) · [Bài sau →](/topics/ai-engineering/sections/llms-from-scratch/lessons/building-complete-llm-pipeline)
