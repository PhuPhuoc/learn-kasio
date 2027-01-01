---
schema: 1
id: ai-gateways
legacyId: phase-17-infrastructure-and-production/19-ai-gateways
title: AI gateway — LiteLLM, Portkey, Kong AI Gateway và Bifrost
order: 19
numLabel: "19"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, mô phỏng định tuyến gateway), có demo TypeScript đi kèm
prereq: Phase 17 · 01 (Nền tảng LLM được quản lý), Phase 17 · 16 (Định tuyến model).
summary: Gateway nằm giữa ứng dụng và các hãng model. Bảy chức năng cốt lõi là
  định tuyến, fallback, thử lại, giới hạn tốc độ, tham chiếu secret,
  observability và guardrail. Bài mô tả LiteLLM là dự án MIT lõi Python, hơn 100
  hãng, API tương thích OpenAI. Benchmark do Kong công bố cho thấy hạn chế quanh
  2.000 yêu cầu/giây, dùng 8 GB và có lỗi lan; bài gợi ý LiteLLM cho Python, thử
  nghiệm hoặc dưới 500 yêu cầu/giây.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/17-infrastructure-and-production/19-ai-gateways/docs/en.md
---

Portkey đặt trọng tâm vào control plane với guardrail, che PII, phát hiện jailbreak và audit. Bài ghi gateway mở Apache 2.0 vào tháng 3/2026, thêm 20–40 ms và gói sản xuất 49 USD/tháng. Kong công bố benchmark trên cấu hình 12 CPU trong đó nhanh hơn Portkey 228% và LiteLLM 859%. Mốc giá được bài dẫn 100 USD mỗi model/tháng, tối đa năm ở Plus, hợp đội đã dùng Kong. Bifrost (Maxim AI) hỗ trợ retry với backoff và fallback sang Anthropic khi OpenAI trả 429. Cloudflare và Vercel có gateway được quản lý với retry cơ bản. Nơi lưu trú dữ liệu ảnh hưởng chọn tự host hay managed.



## Mục tiêu học tập

- Nêu bảy chức năng gateway.
- Ghép LiteLLM, Portkey, Kong và Bifrost với quy mô và trường hợp dùng.
- Dẫn phép so 228% và 859% của Kong, giải thích vì sao cần kiểm ở trên 500 RPS trên cấu hình của bạn.
- Chọn tự host hay managed theo lưu trú dữ liệu và chi phí vận hành.

## Vấn đề

Sản phẩm gọi OpenAI, Anthropic và Llama tự host. SDK, mô hình lỗi, rate limit và xác thực khác nhau. Bạn cần fallback khi OpenAI trả 429, một kho secret, số liệu thống nhất và giới hạn mỗi tenant. Nếu từng dịch vụ tự triển khai, mỗi nơi phải hiểu mọi nhà cung cấp. Gateway cung cấp một API, thường tương thích OpenAI, rồi chuyển lượt gọi đến đúng backend.

## Khái niệm

### Bảy tính năng chính

1. **Định tuyến nhà cung cấp:** OpenAI, Anthropic, Gemini và model tự host dùng chung một API.
2. **Fallback:** chọn đường khác khi gặp 429, 5xx hoặc đầu ra không đạt.
3. **Thử lại:** backoff theo hàm mũ và giới hạn tổng số lần.
4. **Rate limit:** theo tenant, key và model.
5. **Tham chiếu secret:** gateway lấy thông tin xác thực từ vault khi chạy.
6. **Observability:** OTel, thuộc tính GenAI (bài 13) và quy thuộc chi phí.
7. **Guardrail:** che PII, nhận diện jailbreak và lọc chủ đề được phép.

### LiteLLM — Lõi Python và mã nguồn mở

- Hơn 100 hãng, API tương thích OpenAI, router, fallback và thu telemetry cơ bản.
- Benchmark của Kong cho mức đứt quanh 2.000 RPS, footprint 8 GB và lỗi lan dưới tải duy trì ở cấu hình đã thử.
- Bài gợi ý app Python dưới 500 RPS, dev/staging hoặc thử chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* định tuyến.
- Lõi OSS miễn phí, có tầng cloud miễn phí ở mốc bài. Kiểm giấy phép và tính năng của đúng bản khi triển khai.

### Portkey — Tập trung control plane

- Gateway OSS Apache 2.0 ở mốc bài. Có guardrail, che PII, phát hiện jailbreak và audit.
- Chi phí đường gọi trong ví dụ tăng khoảng 20–40 ms.
- Gói sản xuất 49 USD/tháng theo bài, có thời gian giữ dữ liệu và SLA.
- Đáng cân nhắc ở ngành cần guardrail và observability cùng một nơi.

### Kong AI Gateway — Tải lớn

- Xây trên Kong Gateway, stack Lua và OpenResty.
- Benchmark của chính Kong so cấu hình tương đương 12 CPU, nhanh hơn Portkey 228% và LiteLLM 859% theo số bài dẫn.
- Giá ví dụ 100 USD/model/tháng, tối đa năm model trên Plus.
- Bài gợi ý đội đã dùng Kong, có khoảng trên 1.000 RPS và ngân sách giấy phép. Xác nhận bằng workload và số đo đuôi của mình.

### Bifrost (Maxim AI)

- Tự động thử lại, cấu hình backoff.
- Ví dụ chuyển OpenAI 429 sang Anthropic.
- Bài xem là lựa chọn mới có dịch vụ thương mại. Kiểm riêng giấy phép lõi và gói managed.

### Cloudflare AI Gateway và Vercel AI Gateway

- Dịch vụ được quản lý, nhà cung cấp vận hành và cung cấp retry/observability cơ bản.
- Hợp app JavaScript ở biên chạy trên Cloudflare hoặc Vercel.
- Bài xếp tính năng guardrail và rate limit hẹp hơn Kong hoặc Portkey.

### Tự host hay managed

Ràng buộc vùng dữ liệu có thể quyết định mô hình. Bài gợi ý khách y tế/tài chính cân nhắc tự host LiteLLM, Portkey OSS hoặc Kong, sản phẩm tiêu dùng xét Cloudflare hoặc Portkey managed. Phương án lai dùng tự host cho tenant có yêu cầu lưu trú và managed cho tenant khác. Kiểm cả nhà cung cấp model phía sau, nơi lưu log và phạm vi hợp đồng.

### Ngân sách độ trễ

- LiteLLM thêm 5–15 ms ở ví dụ.
- Portkey thêm 20–40 ms.
- Kong thêm 3–8 ms.
- Cloudflare/Vercel ở biên thêm khoảng 1–3 ms.

Phần gateway đi vào TTFT. Với TTFT P99 dưới 100 ms, bài gợi ý khả năng thử Kong hoặc Cloudflare. Với mục tiêu dưới 500 ms, nhiều gateway có thể đủ dư địa. Đo P99 toàn tuyến để chọn.

### Ngữ nghĩa rate limit

Token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* bucket phù hợp mức tải vừa và cho burst. Cho nhiều tenant, có thể cần cửa sổ trượt, giới hạn burst riêng và tier theo tenant. Bài mô tả LiteLLM với token bucket, Kong với sliding window và Portkey với tier. Chính sách cụ thể còn phụ thuộc plugin và cấu hình.

### Kết hợp gateway, observability và routing

Bài 13, 16 và 19 cùng mô tả một lớp vận hành trong stack sản xuất. Chọn một công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* đủ ba phần hoặc ghép có chủ đích. Ví dụ dùng Helicone cho telemetry hoặc Portkey cho guardrail, cùng Kong xử lý tải lớn. Tránh nhân đôi retry, log và giới hạn giữa các lớp.

### Số liệu cần nhớ

- LiteLLM khoảng 2.000 RPS và 8 GB ở điểm giới hạn trong benchmark hãng khác.
- Portkey 20–40 ms overhead và gateway Apache 2.0 ở mốc bài.
- Kong hơn Portkey 228% và LiteLLM 859% trong benchmark của hãng.
- Mốc giá Kong 100 USD/model/tháng, tối đa năm model ở Plus theo bài.
- Cloudflare/Vercel khoảng 1–3 ms ở biên trong ví dụ.

![Đường điều phối, dự phòng và quan sát qua gateway](assets/19-ai-gateways.png)

## Áp dụng

[`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/ai-gateways/code/main.py) mô phỏng router với ba nhà cung cấp và lỗi 429/5xx được tiêm giả. Xem độ trễ, tỷ lệ retry và fallback. Bản TypeScript [`code/main.ts`](/api/resources/ai-engineering/infrastructure-and-production/ai-gateways/code/main.ts) cũng có trong repo.

## Đưa vào dự án

[`outputs/skill-gateway-picker.md`](/api/resources/ai-engineering/infrastructure-and-production/ai-gateways/outputs/skill-gateway-picker.md) chọn gateway theo quy mô, công vận hành, điều kiện tuân thủ và ngân sách độ trễ.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/infrastructure-and-production/ai-gateways/code/main.py). Cấu hình fallback OpenAI → Anthropic → self-hosted. Với tỷ lệ lỗi nhà cung cấp 5%, ước lượng tỷ lệ dùng fallback.
2. SLA TTFT P99 dưới 320 ms, model riêng đã 300 ms P99. Gateway nào còn trong ngân sách, và kiểm thế nào trên toàn tuyến?
3. Khách y tế cần tự host, che PII và audit. Chọn Portkey OSS hoặc Kong, nêu cách kiểm phạm vi tính năng.
4. So LiteLLM và Kong. Chọn ngưỡng RPS quyết định chuyển dựa trên phép đo nào?
5. Thiết kế rate limit cho SaaS có tầng miễn phí, dùng thử và trả tiền. Chọn token bucket hoặc sliding window và giải thích.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
| --- | --- | --- |
| Gateway | Trung gian API | Nằm giữa ứng dụng và các provider |
| LiteLLM | Gateway Python MIT | Nhiều hãng, benchmark trong bài ghi giới hạn quanh 2K RPS |
| Portkey | Gateway guardrail | Control plane và observability, OSS Apache 2.0 ở mốc bài |
| Kong AI Gateway | Gateway tải lớn | Dựa trên Kong Gateway và plugin |
| Bifrost | Gateway của Maxim | Retry và cấu hình fallback |
| Cloudflare AI Gateway | Gateway được quản lý ở biên | Dịch vụ proxy model managed |
| PII redaction | Che dữ liệu nhận dạng | Regex và NER trước khi gửi model |
| Jailbreak detection | Phát hiện hành vi vượt rào | Phân loại tín hiệu nguy cơ trong đầu vào |
| Audit trail | Dấu vết kiểm toán | Bản ghi lượt gọi, thiết kế lưu giữ và chống sửa |
| Token bucket | Giới hạn dạng xô token | Xô nạp lại theo thời gian |
| Sliding window | Giới hạn cửa sổ trượt | Đếm yêu cầu theo một cửa sổ di chuyển |

## Đọc thêm

- Benchmark của Kong với ba gateway. [Kong AI Gateway Benchmark](https://konghq.com/blog/engineering/ai-gateway-benchmark-kong-ai-gateway-portkey-litellm)
- Đối chiếu thị trường gateway 2026. [TrueFoundry — AI Gateways 2026 Comparison](https://www.truefoundry.com/blog/a-definitive-guide-to-ai-gateways-in-2026-competitive-landscape-comparison)
- Tổng quan các gateway LLM. [Techsy — Top LLM Gateway Tools 2026](https://techsy.io/en/blog/best-llm-gateway-tools)
- Mã nguồn LiteLLM. [LiteLLM GitHub](https://github.com/BerriAI/litellm)
- Mã nguồn Portkey Gateway. [Portkey GitHub](https://github.com/Portkey-AI/gateway)
- Tài liệu chính thức của Kong. [Kong AI Gateway docs](https://docs.konghq.com/gateway/latest/ai-gateway/)

---

[← Bài trước](/topics/ai-engineering/sections/infrastructure-and-production/lessons/vllm-production-stack-lmcache) · [Mục lục Phase 17](/topics/ai-engineering/sections/infrastructure-and-production) · [Bài sau →](/topics/ai-engineering/sections/infrastructure-and-production/lessons/shadow-canary-progressive)
