---
schema: 1
id: agent-economies
legacyId: phase-16-multi-agent-and-swarms/21-agent-economies
title: Kinh tế tác nhân — Token khuyến khích và danh tiếng
order: 21
numLabel: "21"
durationMin: 75
type: Tìm hiểu
language: Python (thư viện chuẩn)
prereq: Phase 16 · 16 (Thương lượng), Phase 16 · 09 (Swarm).
summary: Một số mạng tác nhân dùng stack năm lớp gồm hạ tầng tính toán DePIN,
  danh tính DID và danh tiếng, vòng suy luận với RAG/MCP, thanh toán qua tài
  khoản thông minh và quản trị có tác nhân tham gia. Bài nêu Bittensor,
  Fetch.ai/ASI Alliance và Gonka làm ví dụ. LaMAS ở AAMAS 2025 dùng giá trị
  Shapley để phân bổ công lao. Google Research nghiên cứu đấu giá token và tính
  trung thực dưới điều kiện tổng hợp đơn điệu. Bài dựng thị trường nhỏ để minh
  họa phân bổ Shapley, đấu giá giá thứ hai và định tuyến theo danh tiếng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/21-agent-economies/docs/en.md
---

## Vấn đề

Các tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* cùng tạo giá trị nhưng hệ cần phân bổ điểm đóng góp riêng. Chia đều hoặc ghi hết công cho bên cuối dễ bỏ qua khác biệt đóng góp. Shapley phân bổ theo mức thay đổi giá trị của liên minh, có tính chất rõ và chi phí tính cao khi N lớn. Có thể dùng lấy mẫu, cơ chế đấu giá và ghi nhận danh tiếng từ việc đã xác nhận.

Các ví dụ mạng mở trong bài dùng TAO, FET hay khuyến khích khối lượng suy luận. Trọng tâm là thiết kế điểm thưởng, giá và tín hiệu danh tiếng sao cho hành vi có ích được ghi nhận.

## Khái niệm

### Năm lớp kinh tế tác nhân

1. **DePIN.** Hạ tầng phân tán cho thuê GPU, kho và băng thông, ví dụ các mạng Bittensor, Render và Akash được bài dẫn.
2. **Danh tính.** DID theo W3C giúp nhận diện tác nhân độc lập nền tảng. Có thể gắn danh tiếng với DID. ANP dùng DID trong lớp khám phá và xác minh.
3. **Nhận thức và thực thi.** Vòng LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*, RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* và công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* MCP.
4. **Thanh toán.** Account abstraction ERC-4337 cho phép tài khoản hợp đồng và paymaster hỗ trợ phí gas trong cấu hình phù hợp. Tác nhân có thể dùng dịch vụ thanh toán công việc hoặc tài nguyên theo quyền đã cấp.
5. **Quản trị.** DAO có con người và tác nhân tham gia bỏ phiếu, với quyền biểu quyết có thể phụ thuộc danh tiếng.

Mô hình năm lớp là bản đồ tham chiếu. Bài mô tả Bittensor dùng mạnh hạ tầng và danh tính cùng một phần lớp suy luận, thanh toán. Hệ tác nhân tập trung thường chỉ cần phần điều phối và suy luận.

### Các ví dụ Bittensor, Fetch.ai và Gonka

- **Bittensor (TAO).** Subnet tách theo loại việc như sinh văn bản, ảnh hoặc dự báo. Miner nộp đầu ra, validator xếp hạng và phân thưởng theo cơ chế của subnet. Phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* phụ thuộc điểm chất lượng đo được.
- **Fetch.ai / ASI Alliance.** Bài mô tả ASI-1 Mini trên mạng Fetch.ai và ví dụ tác nhân giao việc cho peer, dùng FET trong lớp thanh toán.
- **Gonka.** Bài mô tả proof-of-work dựa trên lượt tính transformer *(chú thích: kiến trúc mạng nơ-ron dùng cơ chế chú ý)* và thưởng công việc suy luận xác minh được.

Bài dùng chúng để so tín hiệu chất lượng từ validator, lợi ích qua người trả tiền và lượng công việc suy luận có thể kiểm.

### Phân bổ công lao theo Shapley

Ba tác nhân tạo đầu ra đạt 0,8. Để ghi công, dùng giá trị Shapley, thỏa hiệu quả, đối xứng, cộng tính hay tuyến tính và phần đóng góp bằng không với tác nhân vô tác dụng.

```
shapley(i) = (1/N!) * sum over all orderings O of (v(S_i_O ∪ {i}) - v(S_i_O))
```

`S_i_O` là nhóm trước i trong hoán vị O. Lấy trung bình phần tăng giá trị khi thêm i. Có 6 hoán vị với N=3 và 3.628.800 với N=10. Khi N lớn, lấy mẫu thay vì duyệt hết.

### Đấu giá giá thứ hai

Trong ví dụ Vickrey, N bên đấu giá cho vị trí được chọn. Bên giá cao nhất thắng và trả giá theo mức cao thứ hai. Trong mô hình định giá riêng, một vật phẩm và các giả định chuẩn, trả giá đúng giá trị là chiến lược ưu thế yếu.

Bài liên hệ với Google Research về đấu giá ở cấp token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* và quy tắc tổng hợp đơn điệu. Mô hình nghiên cứu tổng hợp phân phối theo từng token là cấu trúc rộng hơn demo Vickrey một vị trí. [Google Research](https://research.google/blog/mechanism-design-for-large-language-models/).

### Vốn danh tiếng

Điểm gắn với định danh được cập nhật từ đóng góp đã kiểm.

```math
\text{rep}(i, t+1) = \alpha \cdot \text{rep}(i, t) + (1 - \alpha) \cdot \text{contribution\_quality}(i, t)
```

Hệ số `alpha` gần 1 giữ ảnh hưởng lịch sử. Có thể dùng điểm để định tuyến việc khó. Việc tích lũy theo thời gian tăng chi phí tạo tài khoản có uy tín cao. Các lần trượt xác minh có thể bị trừ điểm theo luật.

### LaMAS phi tập trung ở AAMAS 2025

Đề xuất LaMAS kết hợp DID, phân bổ Shapley và cơ chế đấu giá. Phân bổ phi tập trung giúp nhiều bên audit và giảm quyền can thiệp ở một điểm. Mức chống thao túng phụ thuộc xác minh đầu vào và mô hình tin cậy.

### Các kiểu lỗi kinh tế

- **Thao túng oracle giá trị.** Khi hàm credit tạo lối tắt, tác nhân có thể tối ưu sai mục tiêu. Thử đối kháng với dữ liệu mô phỏng.
- **Sybil.** Chủ thể tạo nhiều danh tính để thổi đóng góp. DID cung cấp định danh có thể xác minh. Cần thêm cơ chế xác minh nguồn đóng góp và hạn chế nhân bản uy tín.
- **Chi phí xác minh.** Lớp chấm đơn giản có thể bị lách, lớp người chấm có thể quá chậm. Đo chi phí kiểm cùng giá trị giao dịch.
- **Yêu cầu pháp lý.** Hệ có token hoặc chuyển giá trị có thể chịu quy định theo nơi triển khai. Xác định nghĩa vụ áp dụng trước khi đưa cơ chế thanh toán ra ngoài mô phỏng.

### Điều kiện dùng kinh tế tác nhân

Mạng mở có nhiều bên vận hành, đầu ra xác minh được, workflow lặp và biên thanh toán rõ có lý do để tích lũy danh tiếng. Trong hệ công ty đóng, có thể giao việc trực tiếp và ghi công bằng metric nội bộ.

![Các lớp của kinh tế tác nhân và phân bổ giá trị](assets/21-agent-economies.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/agent-economies/code/main.py) cài `shapley(value_fn, agents)` cho N nhỏ, `second_price_auction(bids)` và `Reputation` với decay và phạt. Demo chia công cho ba tác nhân, đấu giá năm bên và so định tuyến trên 100 việc.

```
python3 code/main.py
```

Kết quả đã kiểm cho tổng Shapley bằng 1, đại diện thắng trả 0,82 với giá đưa ra 0,95. Định tuyến theo danh tiếng tăng chất lượng từ 0,627 lên 0,650, khoảng 3,6% so baseline trong lượt mặc định. Bài gốc dự kiến 10–20% sau warmup. Mức tăng tùy thiết lập thử.

## Áp dụng

[`outputs/skill-economy-designer.md`](/api/resources/ai-engineering/multi-agent-and-swarms/agent-economies/outputs/skill-economy-designer.md) giúp chọn định danh, cơ chế ghi công, thanh toán và luật danh tiếng.

## Đưa vào dự án

Dùng danh tiếng trước khi cần token. Xác minh độc lập trước khi thưởng. Với N lớn, lấy mẫu 100–1.000 hoán vị làm mốc ban đầu rồi đo sai số. Đặt sàn điểm và hiệu chỉnh decay để vừa giữ giá trị đóng góp cũ vừa phản ánh chất lượng hiện tại. Thử tình huống lách điểm trong sandbox trước khi mở mạng.

## Bài tập

1. Chạy demo, kiểm tổng Shapley bằng giá trị liên minh lớn trừ mức cơ sở. Đổi hàm giá trị và kiểm phân bổ có đổi hợp lý.
2. Triển khai ước lượng Shapley bằng Monte Carlo trên K thứ tự hoán vị. Đo K ảnh hưởng đến độ chính xác xấp xỉ thế nào, so với cách tính chính xác khi N = 4.
3. Cho tác nhân kết nhóm trước đấu giá và đặt giá chung. Quan sát liên minh hình thành và xem có cải thiện Pareto so với đặt giá riêng.
4. Đọc bài Google Research. Chọn một giả định cần để giành lợi ích khi báo thật. Mô tả lỗi trong bối cảnh LLM khi giả định không giữ.
5. Đọc công trình LaMAS phân tán tại AAMAS 2025. Thực hiện bước tính Shapley cho 10 tác nhân trên tác vụ tổng hợp. Phép tính chính xác mất bao lâu? Sai số ra sao khi lấy 100 mẫu?

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| DePIN | Hạ tầng vật lý phi tập trung | Tính toán, lưu trữ và băng thông có cơ chế khuyến khích |
| DID | Định danh phi tập trung | Chuẩn W3C, có thể gắn danh tiếng |
| ERC-4337 | Account abstraction | Tài khoản hợp đồng có thể dùng paymaster hỗ trợ gas |
| Shapley value | Phân bổ công lao | Trung bình phần đóng góp biên theo hoán vị, thỏa các tiên đề |
| Second-price auction | Đấu giá Vickrey | Bên thắng trả giá cao thứ hai trong mô hình mẫu |
| Reputation capital | Vốn danh tiếng | Điểm từ đóng góp đã xác minh, thay đổi theo thời gian |
| Agentic DAO | Quản trị có tác nhân tham gia | DAO có thể cho tác nhân bỏ phiếu theo cơ chế xác định |
| TAO / FET / GPU credits | Đơn vị token và tín dụng | Ví dụ Bittensor, Fetch.ai và mạng tính toán |

## Đọc thêm

- Khảo sát năm 2026 về kiến trúc kinh tế tác nhân năm lớp. [The Agent Economy](https://arxiv.org/abs/2602.14219)
- Đấu giá token với phép tổng hợp đơn điệu. [Google Research — Mechanism design for large language models](https://research.google/blog/mechanism-design-for-large-language-models/)
- Phân bổ công trạng theo giá trị Shapley. [AAMAS 2025 — decentralized LaMAS](https://www.ifaamas.org/Proceedings/aamas2025/pdfs/p2896.pdf)
- Cấu trúc subnet và phân phối phần thưởng. [Bittensor TAO documentation](https://docs.bittensor.com/)
- ASI-1 Mini LLM và token FET. [Fetch.ai / ASI Alliance](https://fetch.ai/)
- Nền tảng danh tính. [W3C Decentralized Identifiers (DIDs) spec](https://www.w3.org/TR/did-core/)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/marl-maddpg-qmix-mappo) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/production-scaling-queues-checkpoints)
