---
schema: 1
id: multi-region-kv-locality
legacyId: phase-17-infrastructure-and-production/11-multi-region-kv-locality
title: Phục vụ LLM đa vùng và tính cục bộ của KV cache
order: 11
numLabel: "11"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng router nhận biết tiền tố)
prereq: Phase 17 · 04 (Phục vụ bằng vLLM), Phase 17 · 06 (RadixAttention của SGLang).
summary: Cân bằng round-robin có thể hại tỷ lệ dùng lại KV. Yêu cầu tới replica
  thiếu tiền tố phải trả đủ prefill, bài minh họa TTFT P50 khoảng 800 ms so với
  80 ms khi trúng cache. Năm 2026, một mẫu dùng router nhận biết cache như vLLM
  Router viết bằng Rust hoặc llm-d router, nhận sự kiện KV và chọn nơi khớp mã
  băm tiền tố. GORGO tính cả độ trễ liên vùng trong hàm định tuyến.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/11-multi-region-kv-locality/docs/en.md
---

Bedrock cross-region inference *(chú thích: chạy mô hình đã huấn luyện để dự đoán/sinh kết quả)* hoặc GKE multi-cluster gateway hướng tới tính sẵn sàng ở lớp dịch vụ. Bài dẫn cuộc diễn tập chuyển vùng us-east-1 của JPMorgan và Mayo Clinic tháng 11/2024 khoảng 22 phút. Một tỷ lệ 32% lỗi DR được bài trích dẫn gắn với thiếu tokenizer *(chú thích: công cụ chia văn bản thành token)* hoặc cấu hình lượng tử dù đã sao lưu trọng số.



## Mục tiêu học tập

- Giải thích vì sao round-robin làm mất tính cục bộ của cache và ước lượng mức TTFT tăng.
- Vẽ router cache-aware với đầu vào sự kiện KV, phép khớp mã băm tiền tố và cách xét mức dùng GPU hoặc hàng đợi khi cần.
- Nêu lỗi DR do thiếu tokenizer, cấu hình lượng tử trong thống kê 32% của bài và lập danh mục ba nhóm tệp khôi phục.
- Phân biệt chuyển vùng thương mại của Bedrock/GKE với định tuyến nhận biết KV.

## Vấn đề

Bạn chạy dịch vụ ở us-east-1, us-west-2 và eu-west-1. Sau khi đặt ALB với round-robin, tỷ lệ trúng cache rơi xuống 8% và TTFT P50 tăng gấp ba. Log vLLM cho thấy yêu cầu thường phải prefill lại.

Round-robin hợp với dịch vụ phi trạng thái. KV cache là trạng thái giữ phần ngữ cảnh đã thấy trên từng replica. Chọn nơi truy cập mà không nhìn cache dễ đẩy yêu cầu sang nơi thiếu tiền tố.

Ở một sự cố khác, đội đã sao lưu trọng số qua S3 liên vùng. Khi chuyển dự phòng, replica không lên vì `tokenizer.json`, cấu hình lượng tử và RoPE scaling nằm ở bucket chưa đồng bộ.

Phục vụ đa vùng cần xử lý đồng thời cache, định tuyến và khả năng khôi phục đầy đủ.

## Khái niệm

### Định tuyến nhận biết cache

Router nhận prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* và băm tiền tố, ví dụ 512 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* đầu. Replica phát sự kiện thêm hoặc thu hồi block KV qua pub/sub để router biết nơi nào có tiền tố. Router chọn replica khớp, sau đó dùng số đo GPU hoặc hàng đợi làm điều kiện phụ.

**vLLM Router** (Rust trong stack sản xuất được bài dẫn) đăng ký sự kiện `kv.cache.block_added`, giữ chỉ mục mã băm → replica với tra cứu O(1) trong mô hình này. Khi không khớp, chọn hàng đợi ngắn nhất.

**llm-d router** áp dụng mẫu tương tự trên Kubernetes, với sự kiện từ lớp điều khiển.

**RadixAttention của SGLang** giữ và tái sử dụng KV trong một replica (bài 06). Việc chọn giữa replica xảy ra trước khi yêu cầu vào engine.

### Số đo

Với prompt 2K, Llama 3.3 70B FP8, H100, bài cho TTFT P50 như sau:

- Trúng cache ở replica giữ tiền tố, khoảng 80 ms.
- Trượt cache và phải prefill từ nguội, khoảng 800 ms.

Chênh khoảng 10 lần trong ví dụ. Đánh trúng 60–80% giữa các replica có thể đạt độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* gần một replica trong khi giữ công suất của N replica. Nếu chỉ trúng 10%, kết quả gần mở rộng ngây thơ.

### Qua vùng phải tính độ trễ mạng

RTT liên vùng tham chiếu:

- us-east-1 ↔ us-west-2 khoảng 65 ms.
- us-east-1 ↔ eu-west-1 khoảng 75 ms.
- us-east-1 ↔ ap-southeast-1 khoảng 220 ms.

Chuyển yêu cầu từ us-east-1 sang cache nóng ở ap-southeast-1 tiết kiệm khoảng 720 ms prefill (800 xuống 80 ms) nhưng trả 220 ms RTT, còn khoảng 500 ms lợi ích. Nếu vùng xa xếp hàng hoặc cache đã bị thu hồi, lợi ích có thể biến mất. Nghiên cứu GORGO năm 2026 mô tả chọn tuyến tối thiểu tổng prefill và độ trễ mạng. Giữ định tuyến trong vùng thường hợp lý, trừ tải có tiền tố rất lớn và chi phí prefill chiếm ưu thế.

### Chuyển vùng thương mại và cache

Bedrock cross-region inference tự chuyển sang vùng khác khi cần năng lực. Tính năng cấp dịch vụ giúp tăng tính sẵn sàng và không công bố vị trí KV theo replica cho ứng dụng. GKE Multi-Cluster Gateway cung cấp failover ở lớp dịch vụ. Với engine tự quản lý và yêu cầu TTFT chặt, định tuyến nhận biết cache ở lớp ứng dụng giải quyết một phần bài toán riêng.

### Khôi phục thảm họa và nhóm tệp thường thiếu

Tỷ lệ 32% được dẫn trong bài gắn với sao lưu trọng số nhưng thiếu tệp phụ:

- `tokenizer.json` hoặc `tokenizer.model`.
- `quantize_config.json`, scale AWQ, zero-point GPTQ hoặc cấu hình lượng tử liên quan.
- Cấu hình theo model như RoPE scaling, attention mask và chat template.
- Cấu hình engine như `vllm_config.yaml`, tham số sampling mặc định và manifest LoRA.

Giữ ít nhất ba nhóm trong manifest DR:

1. Mọi tệp trong repo model trên Hugging Face, gồm trọng số, cấu hình và tokenizer.
2. Cấu hình phục vụ riêng của engine.
3. Manifest triển khai, gồm YAML Kubernetes, Dockerfile và bản khóa dependency.

Diễn tập mỗi quý. Bản gốc dẫn ca JPMorgan us-east-1 phục hồi trong 22 phút vào tháng 11/2024 sau khi tập dượt playbook. Xem đó là ví dụ lịch sử theo bài.

### Ranh giới lưu trú dữ liệu

Bài dùng ví dụ dữ liệu sức khỏe khách EU bị ràng buộc chỉ xử lý tại EU theo chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* của dịch vụ. Nếu yêu cầu từ Paris bị gửi sang us-east-1 vì khớp tiền tố, chính sách đó bị vi phạm. Phân vùng router theo lãnh thổ được phép trước khi tối ưu cache. Điều kiện chuyển dữ liệu xuyên biên giới theo GDPR phụ thuộc căn cứ và cơ chế chuyển giao cụ thể, ngoài những ràng buộc hợp đồng.

### Số liệu cần nhớ

- Chênh TTFT khi trúng/trượt cache khoảng 10 lần trong ví dụ prompt 2K (80 ms và 800 ms).
- RTT Hoa Kỳ–EU khoảng 75 ms trong ví dụ vùng nêu trên.
- Bài gốc dẫn tỷ lệ 32% lỗi DR liên quan đến tệp tokenizer hoặc cấu hình.
- Ca JPMorgan tháng 11/2024 được bài nêu là 22 phút, với SLA 30 phút.

![Router đa vùng cân prefix, hàng đợi và RTT](assets/11-multi-region-kv-locality.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/multi-region-kv-locality/code/main.py) mô phỏng round-robin, cache-aware trong vùng và cache-aware toàn cục. Demo in tỷ lệ trúng, TTFT P50/P99 và chi phí truyền qua vùng.

## Đưa vào dự án

[`outputs/skill-multi-region-router.md`](/api/resources/ai-engineering/infrastructure-and-production/multi-region-kv-locality/outputs/skill-multi-region-router.md) nhận các vùng, giới hạn lưu trú và SLA rồi thiết kế phương án định tuyến.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/multi-region-kv-locality/code/main.py). Với RTT 75 ms, prompt dài bao nhiêu để chọn vùng khác có lợi hơn giữ trong vùng?
2. Tỷ lệ trúng rơi từ 70% xuống 12%. Nêu ba nguyên nhân và số liệu quan sát giúp xác nhận từng nguyên nhân.
3. Lập manifest DR cho model 70B AWQ phục vụ bằng vLLM với năm LoRA. Liệt kê từng tệp và cấu hình.
4. Đánh giá Bedrock cross-region inference có đủ cho công ty fintech với TTFT SLO chặt không. Dẫn hành vi cụ thể.
5. Yêu cầu xuất phát từ Paris trùng tiền tố ở us-east-1. Viết chính sách quyết định có định tuyến hay không.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Cache-aware routing | Cân bằng biết cache | Dùng mã băm tiền tố để chọn replica có KV |
| KV-cache events | Pub/sub cache | Sự kiện replica thêm hoặc bỏ block để cập nhật chỉ mục |
| Prefix hash | Khóa cache | Băm N token đầu để router tra cứu |
| GORGO | Nghiên cứu định tuyến liên vùng | arXiv:2602.11688, xét độ trễ mạng trong hàm mục tiêu |
| Cross-region inference | Bedrock CRI | Chuyển vùng cấp dịch vụ để tăng tính sẵn sàng |
| DR manifest | Danh sách khôi phục | Đủ tệp và cấu hình để phục hồi hệ thống |
| Data residency | Lưu trú dữ liệu | Ràng buộc vùng nào được phép xử lý dữ liệu |
| RTT | Thời gian khứ hồi | Ví dụ khoảng 75 ms Hoa Kỳ–EU và 220 ms Hoa Kỳ–châu Á–Thái Bình Dương |
| LLM-aware LB | Cân bằng dựa trên lần trúng | Router nhận biết cache dành cho LLM |

## Đọc thêm

- Phục vụ suy luận đa đám mây và liên vùng. [BentoML — Multi-cloud and cross-region inference](https://bentoml.com/llm/infrastructure-and-operations/multi-cloud-and-cross-region-inference)
- Tái sử dụng KV liên vùng có xét độ trễ mạng. [arXiv — GORGO (2602.11688)](https://arxiv.org/html/2602.11688v1)
- Tính cục bộ của cache và lưu trú dữ liệu. [TianPan — Multi-Region LLM Serving Cache Locality](https://tianpan.co/blog/2026-04-17-multi-region-llm-serving-data-residency-routing)
- Tài liệu chuyển vùng để tăng tính sẵn sàng. [AWS Bedrock Cross-Region Inference](https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html)
- Mã nguồn router nhận biết cache. [vLLM Production Stack Router](https://github.com/vllm-project/production-stack)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/cold-start-mitigation) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/edge-inference)
