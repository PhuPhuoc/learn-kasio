---
schema: 1
id: negotiation-bargaining
legacyId: phase-16-multi-agent-and-swarms/16-negotiation-bargaining
title: Thương lượng và mặc cả
order: 16
numLabel: "16"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 16 · 02 (FIPA-ACL), Phase 16 · 09 (Swarm).
summary: Tác nhân thương lượng giá, nguồn lực, phân việc và điều khoản.
  NegotiationArena (arXiv:2402.05863) báo lợi ích khoảng 20% từ thay persona
  trong trò chơi mô phỏng. “Measuring Bargaining Abilities” (arXiv:2402.15813)
  nhận thấy vai mua khó hơn vai bán. Tách bộ tạo đề nghị tất định khỏi LLM diễn
  đạt theo OG-Narrator làm tỷ lệ thỏa thuận tăng từ 26,67% lên 88,88% trong
  thiết lập của họ. Cuộc thi thương lượng tự chủ (arXiv:2503.06416) chạy khoảng
  180.000 lượt và ghi nhận lợi ích của việc tách chiến lược riêng khỏi nội dung
  công khai. Bài ghép Contract Net với mô phỏng người mua và người bán.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/16-negotiation-bargaining/docs/en.md
---

## Vấn đề

Hai tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* cần thống nhất giá. Với prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* thuần ngôn ngữ, nghiên cứu 2024–2026 mà bài dẫn ghi tỷ lệ chốt khoảng 27% ở ca tham số chặt. Mô hình lớn có thể diễn đạt thuyết phục hơn mà vẫn chọn đề nghị thiếu chiến lược.

OG-Narrator phân việc thành tính đề nghị và diễn đạt đề nghị. Bộ tính chọn số theo quy tắc. LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* chuyển nó thành thông điệp. Tỷ lệ nghiên cứu tăng lên gần 89%. Contract Net là cơ chế cổ điển có thể ghép với LLM ở lớp diễn đạt để phân việc.

## Khái niệm

### Contract Net

Trong giao thức của Smith (1980), manager phát `cfp`, bidder trả đề nghị qua `propose`. Manager chọn rồi gửi `accept-proposal` cho bên thắng và `reject-proposal` cho các bên còn lại. Bên thắng thực hiện tác vụ. Bên không muốn tham gia có thể trả `refuse`. FIPA chuẩn hóa mẫu `fipa-contract-net`.

### Vì sao OG-Narrator cải thiện

Nghiên cứu arXiv:2402.15813 ghi nhận LLM có thể đưa giá vô lý, bỏ qua vùng có thể thỏa thuận của bên kia, chấp nhận giá mở bất lợi hoặc nhượng bộ tượng trưng. Tăng kích thước mô hình cải thiện văn phong nhưng không tự khắc phục chiến lược.

1. Bộ tạo đề nghị dùng trạng thái thương lượng để tính giá theo chiến lược xác định.
2. LLM nhận mức giá đã chốt rồi diễn đạt đề nghị thành thông điệp gửi đối tác.

Bộ tạo đề nghị có thể dùng mô hình Rubinstein, chiến lược Zeuthen hoặc nhượng bộ qua lại theo giá. LLM viết phần trình bày quanh số đã tính. Thiết kế loại giá ngoài biên được phép và cho phép chọn mốc mở theo chiến lược.

### Kết quả từ NegotiationArena

- Một số thiết lập persona gấp gáp làm mức lợi ích tăng khoảng 20% theo báo cáo.
- Tác nhân thiên về hợp tác có thể nhượng quá mức khi gặp bên đối kháng. Thử biên ràng buộc giá và quy tắc phản hồi.
- Khoảng 40% ca trong nhóm bài thử đối xứng có kết quả thiếu công bằng theo bài.

Mô hình có thể học cả cách thức thuyết phục và điểm dễ bị khai thác từ trao đổi của con người.

### Tách chiến lược riêng khỏi tin công khai

Cuộc thi quy mô khoảng 180.000 lượt cho thấy bên giữ giới hạn chấp nhận và chiến lược trong trạng thái riêng có lợi thế. Nếu công khai mức thấp nhất 70 USD vì vô tình chuyển cả ghi chú nội bộ, phía kia tận dụng được thông tin đó. Chiến lược ở trạng thái riêng, tin giao tiếp chỉ mang đề nghị và thông tin cần thiết. Bài liên hệ việc công bố định giá riêng với lý thuyết thông tin của Aumann năm 1976.

### Xếp hạng theo Bhattacharya và cộng sự năm 2025

Theo các chỉ tiêu Harvard Negotiation Project như thương lượng theo nguyên tắc, tôn trọng BATNA và lợi ích qua lại:

- **Llama-3** hiệu quả nhất trong thiết lập, xét tỷ lệ đạt thỏa thuận và lợi ích.
- **Claude-3** tích cực đặt mốc cao và nhượng muộn.
- **GPT-4** có độ chênh lợi ích giữa các cặp thấp nhất theo thước đo công bằng của nghiên cứu.

Đây là số đo năm 2025. Sự khác nhau về phong cách có thể là nguồn đa dạng trong nhóm (bài 15).

### Phân việc bằng Contract Net và LLM

1. Manager chia mục tiêu thành đơn vị.
2. Phát `cfp` mô tả tác vụ.
3. Worker trả `(price, eta, confidence)`, trong đó giá là token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, tài nguyên tính toán hoặc tiền.
4. Manager giao cho một hoặc nhiều bên tùy tác vụ.
5. Bên không thắng có thể nhận lời mời khác.

Cách phát rộng, thu rồi chấm giúp tăng số worker mà không cần họp đồng bộ. Bài liên hệ với mẫu trong Microsoft Agent Framework và vài cách hiện thực LangGraph.

### Thương lượng nhiều bên trong LLM-Stakeholders

Benchmark NeurIPS 2024 đưa trò chơi nhiều bên có điểm bí mật và ngưỡng chấp nhận. Mỗi stakeholder có hàm lợi ích riêng. Agent suy ra khả năng thỏa thuận qua thông điệp. Đây là bước từ mặc cả hai bên sang lập liên minh giữa N bên, tương tự phân việc với worker có nhiều khả năng khác nhau.

### Nguyên tắc tách cơ chế và diễn đạt

Tính số như giá, số lượng và ETA từ trạng thái và ràng buộc. Dùng LLM để diễn đạt. Với cấu trúc như chia tác vụ hoặc gán vai, LLM có thể soạn nháp để schema và phép kiểm ràng buộc xác nhận trước khi gửi.

![Tách quyết định giá khỏi cách diễn đạt](assets/16-negotiation-bargaining.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/negotiation-bargaining/code/main.py) có `ContractNetManager`, `ContractNetTask` và `Bid` để phát mời và giao việc. `og_narrator_bargain` mô phỏng người mua nhượng bộ theo lối Zeuthen. `seller_response` dùng chính sách cố định ở phía bán. `naive_llm_bargain` mô phỏng giá biến động lớn. Demo lấy ngưỡng chấp nhận mới ở 1.000 lượt.

```
python3 code/main.py
```

Bản gốc dự kiến 65–75% so với 85–95%. Lượt demo nguồn đã kiểm cho 60,50% với baseline và 89,20% với OG-Narrator, chênh 28,70 điểm phần trăm. Ví dụ Contract Net còn in quyết định từ ba bên đề xuất.

## Áp dụng

[`outputs/skill-bargainer-designer.md`](/api/resources/ai-engineering/multi-agent-and-swarms/negotiation-bargaining/outputs/skill-bargainer-designer.md) chọn bộ sinh đề nghị, người diễn đạt, biên trạng thái riêng và phép đo tỷ lệ chốt.

## Đưa vào dự án

- Tách dữ liệu chiến lược riêng khỏi nội dung đối tác đọc.
- Tính giá, lượng và ETA qua logic tất định.
- Kiểm schema các đề nghị và loại đề nghị trái giới hạn đã khai ở ranh giới ứng dụng.
- Giới hạn khoảng 3–5 vòng, chuyển hòa giải khi bế tắc.
- Đo tỷ lệ thỏa thuận và biến thiên lợi ích. Suy giảm là tín hiệu để kiểm thay đổi prompt, cơ chế hoặc hành vi bên kia.
- Log lý do loại đề nghị để manager review được cách trao việc.

## Bài tập

1. Chạy demo. Đo khoảng cách tỷ lệ chốt của OG-Narrator với baseline.
2. Cho người mua mô phỏng một persona gấp rút ở lớp diễn đạt và giữ nguyên bộ tính giá. Kiểm tác động lên tỷ lệ chốt và lợi ích trong trò chơi.
3. Mô phỏng việc giữ kín lập luận chiến lược. Duy trì một chuỗi ghi chú riêng cho mô phỏng và chỉ gửi đối tác thông điệp đã diễn đạt. Hoán đổi hai kênh để mô phỏng lộ ghi chú và quan sát ảnh hưởng đến thương lượng.
4. Mở rộng Contract Net thành đấu giá nhiều bên có giá dự trữ. Khi mọi hồ sơ đủ điều kiện dự trữ, chọn ưu tiên giá hay chất lượng và giải thích quy tắc trao việc.
5. Đọc Bhattacharya và cộng sự. Cài một người mặc cả tích cực và một người công bằng. Đo biến thiên lợi ích cho cặp cùng và khác kiểu.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Contract Net | Thị trường việc | Mời, gửi đề nghị, chấp nhận hoặc từ chối theo Smith và FIPA |
| ZOPA | Vùng có thể thỏa thuận | Phần giao giữa giá tối đa bên mua và tối thiểu bên bán |
| BATNA | Phương án tốt nhất nếu không đạt thỏa thuận | Lựa chọn thay thế ảnh hưởng mức giá chấp nhận |
| OG-Narrator | Bộ tạo đề nghị và bộ diễn đạt | Tính giá bằng quy tắc, trình bày bằng LLM |
| Zeuthen strategy | Nhượng bộ theo rủi ro | Chiến lược tính bước nhượng dựa trên mức rủi ro |
| Rubinstein bargaining | Luân phiên đưa đề nghị | Mô hình cân bằng với chiết khấu theo thời gian |
| CoT concealment | Giữ dữ liệu chiến lược riêng | Kênh đối phương nhận đề nghị mà không nhận toàn ghi chú |
| Persona manipulation | Tạo áp lực qua persona | Tác động đã đo trong trò chơi NegotiationArena |

## Đọc thêm

- Benchmark về ảnh hưởng của vai trò và hành vi khai thác. [NegotiationArena](https://arxiv.org/abs/2402.05863)
- OG-Narrator và kết quả bên mua gặp khó hơn bên bán. [Measuring Bargaining Abilities of Language Models](https://arxiv.org/abs/2402.15813)
- Khoảng 180 nghìn lượt thương lượng, chiến lược giữ riêng chuỗi lập luận có lợi thế. [Large-Scale Autonomous Negotiation Competition](https://arxiv.org/abs/2503.06416)
- Trò chơi nhiều bên có thể chấm điểm với hàm lợi ích bí mật. [LLM-Stakeholders Interactive Negotiation (NeurIPS 2024)](https://proceedings.neurips.cc/paper_files/paper/2024/file/984dd3db213db2d1454a163b65b84d08-Paper-Datasets_and_Benchmarks_Track.pdf)
- Cơ chế Contract Net cổ điển. [Smith 1980 — The Contract Net Protocol](https://ieeexplore.ieee.org/document/1675516)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/voting-debate-topology) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/generative-agents-simulation)
