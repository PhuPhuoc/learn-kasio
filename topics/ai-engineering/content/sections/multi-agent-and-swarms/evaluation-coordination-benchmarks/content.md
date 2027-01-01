---
schema: 1
id: evaluation-coordination-benchmarks
legacyId: phase-16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks
title: Đánh giá hệ đa tác nhân và bộ benchmark phối hợp
order: 24
numLabel: "24"
durationMin: 75
type: Tìm hiểu
language: Python (thư viện chuẩn)
prereq: Phase 16 · 15 (Bỏ phiếu và cấu trúc tranh luận), Phase 16 · 23 (Các dạng lỗi)
summary: Năm benchmark giai đoạn 2025–2026 bao quát nhiều dạng đánh giá hệ đa
  tác nhân. **MultiAgentBench / MARBLE** (ACL 2025, arXiv:2503.01935) đánh giá
  cấu trúc sao, chuỗi, cây và đồ thị bằng KPI theo mốc. **Đồ thị phù hợp nhất
  với tác vụ nghiên cứu**, còn lập kế hoạch nhận thức giúp tăng khoảng 3% mức
  đạt mốc. **COMMA** đánh giá phối hợp đa phương thức khi thông tin bất đối
  xứng. Các mô hình tiên tiến, kể cả GPT-4o, khó vượt mốc ngẫu nhiên.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/docs/en.md
---

**MedAgentBoard** (arXiv:2505.12371) gồm bốn nhóm tác vụ y khoa và thường thấy hệ đa tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* thiếu lợi thế rõ ràng so với một LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*. **AgentArch** (arXiv:2509.10769) đánh giá kiến trúc tác nhân doanh nghiệp kết hợp công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*, bộ nhớ và điều phối. **SWE-bench Pro** ([arXiv:2509.16941](https://arxiv.org/abs/2509.16941)) gồm 1.865 bài toán từ 41 repo về ứng dụng doanh nghiệp, dịch vụ B2B và công cụ lập trình. Bài gốc nêu mức khoảng 23% trên Pro so với hơn 70% trên Verified để đặt câu hỏi về nhiễm dữ liệu đánh giá.

Claude Opus 4.7 (tháng 4/2026) được báo cáo đạt **64,3%** trên Pro khi dùng nhóm tác nhân phối hợp tường minh. Bài gốc ghi đây là số liệu sơ bộ, chưa có xác nhận từ nguồn sơ cấp của Anthropic. Verdent, một hệ có khung điều phối tác nhân, đạt **76,1% pass@1** trên Verified ([báo cáo kỹ thuật Verdent](https://www.verdent.ai/blog/swe-bench-verified-technical-report)). **WMAC thuộc AAAI 2026 Bridge Program** (https://multiagents.org/2026/) là điểm gặp gỡ của cộng đồng năm 2026.

Bài này dựa vào chỉ số của MARBLE, khảo sát các chỉ số theo cấu trúc phối hợp và giải thích vì sao vượt SWE-bench Verified chưa đủ để kết luận khả năng tổng quát hóa.



## Vấn đề

Khi một bài báo nói «hệ đa tác nhân của chúng tôi tốt hơn», hãy hỏi tốt hơn hệ nào, trên tác vụ nào và đo bằng cách nào. Giai đoạn 2023–2024, các nhóm nghiên cứu thường tự chọn thước đo, mốc so sánh và bộ tác vụ. Các benchmark 2025–2026 giúp chuẩn hóa cách so sánh.

Thiếu benchmark chung, khó so sánh hai hệ có ý nghĩa. Nếu thiếu bộ đánh giá giữ riêng, dữ liệu huấn luyện của mô hình tiên tiến có thể chứa bài đánh giá. Theo phần trình bày của bài gốc, giữa năm 2025 một phần SWE-bench Verified đã đi vào dữ liệu huấn luyện, làm điểm tăng. Pro được thiết kế để kiểm tra lại khả năng trong điều kiện giảm nguy cơ nhiễm.

Bài này liệt kê năm benchmark tiêu biểu năm 2026, chỉ ra mỗi bộ đo gì và hướng dẫn đọc các tuyên bố đánh giá một cách thận trọng.

## Khái niệm

### MultiAgentBench (MARBLE) — ACL 2025

arXiv:2503.01935. Đánh giá bốn cấu trúc phối hợp (sao, chuỗi, cây, đồ thị) trên tác vụ nghiên cứu, lập trình và lập kế hoạch. KPI theo mốc ghi nhận cả tiến độ từng phần lẫn kết quả cuối.

Kết quả đo:

- **Đồ thị** tốt nhất trong các kịch bản nghiên cứu vì mọi tác nhân có thể phản biện lẫn nhau.
- **Chuỗi** tốt nhất cho lập trình tinh chỉnh từng bước.
- **Sao** tốt nhất khi cần tổng hợp dữ kiện nhanh.
- **Chi phí phối hợp** xuất hiện từ khoảng trên bốn tác nhân trong đồ thị.
- **Lập kế hoạch nhận thức** tăng khoảng 3% mức đạt mốc trên các cấu trúc.

Dùng khi cần so sánh cấu trúc phối hợp trong cùng điều kiện. Repo [MARBLE](https://github.com/ulab-uiuc/MARBLE) cung cấp bộ đánh giá.

### COMMA — Thông tin đa phương thức bất đối xứng

Các tác nhân quan sát bằng những phương thức khác nhau và phải phối hợp khi thông tin chia sẻ chưa đầy đủ. Kết quả được báo cáo cho thấy các mô hình tiên tiến, kể cả GPT-4o, khó vượt **mốc ngẫu nhiên** khi cộng tác trong COMMA. Kết quả gợi ý rằng khả năng phối hợp đa phương thức còn ít được huấn luyện và đánh giá. LLM cộng tác khá tốt trên một phương thức nhưng hiệu quả giảm mạnh khi phải phối hợp nhiều phương thức.

Dùng khi hệ có phối hợp đa phương thức hoặc thông tin bất đối xứng. Kết quả COMMA nhắc bạn đo trước khi khẳng định có lợi thế.

### MedAgentBoard — Kiểm thử theo lĩnh vực

arXiv:2505.12371. Bốn nhóm tác vụ y khoa gồm chẩn đoán, lập phác đồ điều trị, tạo báo cáo và trao đổi với bệnh nhân. So sánh hệ đa tác nhân, một LLM và hệ thống theo luật truyền thống.

Kết quả cho thấy hệ đa tác nhân hiếm khi vượt một LLM một cách nhất quán. Chia việc có ích khi nhiệm vụ tách được rõ ràng, chẳng hạn chẩn đoán và điều trị. Với tạo báo cáo, chi phí phối hợp có thể vượt lợi ích chuyên môn hóa.

Dùng khi lĩnh vực của bạn đã có mốc đối chiếu một LLM rõ ràng. Nếu kết quả này khái quát được, nhiều đề xuất đa tác nhân có thể đang được thiết kế quá phức tạp.

### AgentArch — Kiến trúc doanh nghiệp

arXiv:2509.10769. Xét bối cảnh doanh nghiệp với các lớp công cụ, bộ nhớ và điều phối. Benchmark cô lập đóng góp của từng lớp để đo mức cải thiện khi lần lượt thêm công cụ, bộ nhớ và điều phối đa tác nhân.

Dùng khi cần chứng minh giá trị từng lớp trong hệ tác nhân doanh nghiệp, trước khi đầu tư vào tính năng chưa đo được lợi ích.

### SWE-bench Pro — Kiểm tra với bài toán thực tế

arXiv:2509.16941. Gồm 1.865 bài toán từ 41 repo về ứng dụng doanh nghiệp, dịch vụ B2B và công cụ lập trình. Bộ bài được chọn theo các mốc thời gian muộn hơn để giảm nhiễm dữ liệu huấn luyện. Bài gốc đối chiếu khoảng 23% trên Pro với hơn 70% trên Verified và xem chênh lệch là một tín hiệu cần kiểm tra.

Các điểm số được dẫn đến tháng 4/2026:

- Claude Opus 4.7 trên Pro đạt **64,3%** theo báo cáo dùng nhóm tác nhân phối hợp tường minh. Bài gốc lưu ý chưa có nguồn sơ cấp từ Anthropic xác nhận.
- Verdent trên Verified đạt **76,1% pass@1** khi dùng khung điều phối tác nhân. [Báo cáo kỹ thuật](https://www.verdent.ai/blog/swe-bench-verified-technical-report)
- Mô hình tiên tiến chạy trên Pro với cấu hình cơ bản đạt khoảng 23–35%. [Bài báo SWE-bench Pro](https://arxiv.org/abs/2509.16941)

Vượt Verified chưa đủ để chứng minh khả năng tổng quát hóa. Ở thời điểm bài gốc, Pro là bài kiểm tra sàng lọc. Kết quả được dẫn gợi ý rằng khung điều phối nhóm tác nhân có thể tăng khoảng 30–40 điểm phần trăm trên Pro, một luận cứ thực nghiệm đáng chú ý trong năm 2026. Cần đối chiếu cùng tập con, cấu hình và ngân sách mới có thể quy chênh lệch cho cách điều phối.

### AAAI 2026 WMAC

Workshop on Multi-Agent Coordination thuộc AAAI 2026 Bridge Program là nơi cộng đồng nghiên cứu đa tác nhân trao đổi năm 2026. Bài gốc khuyến nghị ưu tiên công trình được hội thảo chấp nhận và kỷ yếu khi đánh giá phương pháp mới cho sản xuất. [WMAC 2026](https://multiagents.org/2026/)

### Đọc tuyên bố benchmark với danh sách kiểm tra năm 2026

1. **Benchmark nào, tập con nào?** Verified và Pro có độ khó và cách lấy dữ liệu khác nhau. Báo nhầm tập con làm mất giá trị so sánh.
2. **Có nguy cơ nhiễm dữ liệu không?** Kiểm tra benchmark được phát hành trước hay sau mốc kết thúc huấn luyện của mô hình. Đọc thận trọng nếu phát hành trước.
3. **So sánh với mốc nào?** Dùng một LLM, lựa chọn ngẫu nhiên hoặc phương pháp đa tác nhân trước đó. So với phiên bản chưa tinh chỉnh của chính hệ chỉ trả lời một câu hỏi hẹp hơn.
4. **Có ý nghĩa thống kê không?** Xem số lần chạy, giá trị p và khoảng tin cậy. Kết quả mô hình tiên tiến dao động nhiều giữa các lần chạy.
5. **Tác vụ đa dạng đến đâu?** Xem số lượng và phạm vi tác vụ để đánh giá khả năng tổng quát hóa sang sản xuất.
6. **Có công bố chi phí không?** Xem token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* mỗi tác vụ và tổng thời gian chạy. Độ chính xác 90% với chi phí gấp 20 lần vẫn cần một quyết định kinh doanh.

### Các khía cạnh benchmark hiện tại đo chưa tốt

- **Phối hợp dài hạn.** Nhiều ngày tương tác theo thời gian thực, trong khi các benchmark hiện tại chạy ngắn.
- **Khả năng chịu đối kháng.** Điều gì xảy ra nếu một tác nhân hành xử ác ý hoặc bị chiếm quyền?
- **Trôi phân phối khi triển khai.** Benchmark tĩnh, còn dữ liệu sản xuất thay đổi.
- **Hiệu quả theo chi phí.** Phần lớn benchmark báo độ chính xác thô. Cần thêm độ chính xác trên mỗi đơn vị chi phí để thấy hiệu quả kinh tế.

Bạn có thể xây dựng benchmark nội bộ để đo đúng khía cạnh mình quan tâm.

![Năm bộ benchmark, năm trọng tâm đánh giá](assets/24-evaluation-coordination-benchmarks.png)

SWE-bench Pro và Verified có cách chọn bài khác nhau. Chỉ nên quy chênh lệch cho một nguyên nhân khi đã kiểm soát cách lấy mẫu, độ khó và cấu hình chạy.

## Tự xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/evaluation-coordination-benchmarks/code/main.py) là demo chạy tự động:

- Mô phỏng ba hệ đa tác nhân trên một bài toán nhỏ.
- Tính chỉ số theo mốc theo kiểu MARBLE.
- Giữ riêng một số tác vụ khỏi tập «huấn luyện» để kiểm tra nhiễm.
- So sánh tường minh với mốc ngẫu nhiên.
- In bảng đánh giá các tuyên bố về benchmark.

Chạy:

```bash
python3 code/main.py
```

Kết quả dự kiến là bảng điểm ghi độ chính xác thô, mức đạt mốc, chi phí mỗi tác vụ, chênh lệch so với mốc ngẫu nhiên và ghi chú kiểm tra nhiễm dữ liệu.

## Áp dụng

[`outputs/skill-benchmark-reader.md`](/api/resources/ai-engineering/multi-agent-and-swarms/evaluation-coordination-benchmarks/outputs/skill-benchmark-reader.md) đọc một tuyên bố về benchmark đa tác nhân và áp dụng danh sách kiểm tra. Kết quả gồm mức đánh giá và các giới hạn cần lưu ý.

## Đưa vào sản xuất

Nguyên tắc đánh giá trong sản xuất:

- **Xây benchmark nội bộ** phản ánh phân phối dữ liệu sản xuất. Benchmark công khai cung cấp mốc tham chiếu.
- **Đưa mốc ngẫu nhiên vào mọi phép so sánh.** Nếu hệ khó vượt xa lựa chọn ngẫu nhiên, hãy xem lại cách đặt bài toán phối hợp.
- **Báo chi phí cùng độ chính xác.** Đội vận hành cần cả chi phí token và thời gian chạy.
- **Cập nhật benchmark hàng quý.** Phân phối sản xuất thay đổi, nên bộ cũ có thể làm bạn đánh giá sai.
- **Tránh quá khớp *(chú thích: học thuộc dữ liệu huấn luyện, kém trên dữ liệu mới)* benchmark công khai.** Tối ưu riêng cho điểm SWE-bench Pro có thể làm giảm hiệu quả sản xuất.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/evaluation-coordination-benchmarks/code/main.py). Trong ba hệ mô phỏng, hệ nào có chi phí trên mỗi mốc tốt nhất? Có trùng với hệ có độ chính xác thô cao nhất không?
2. Đọc MultiAgentBench (arXiv:2503.01935). Chọn một trong bốn cấu trúc MARBLE cho lĩnh vực của bạn và dùng kết quả trong bài báo để giải thích.
3. Đọc bài báo SWE-bench Pro. Những yếu tố nào giúp giảm nhiễm dữ liệu? Có thể dùng cùng kỹ thuật ở benchmark nào khác mà bạn quan tâm?
4. Đọc kết quả COMMA về phối hợp đa phương thức. Thiết kế một bài đơn giản để thêm vào benchmark nội bộ. Tín hiệu nào sẽ hữu ích?
5. Áp dụng danh sách kiểm tra vào kết quả chính của một bài nghiên cứu đa tác nhân gần đây. Bạn đánh giá tuyên bố đó ở mức nào?

## Thuật ngữ chính

| Thuật ngữ | Cách gọi thường gặp | Ý nghĩa cụ thể |
| --- | --- | --- |
| MARBLE | MultiAgentBench | ACL 2025, bốn cấu trúc sao/chuỗi/cây/đồ thị với KPI theo mốc. |
| COMMA | Benchmark đa phương thức | Phối hợp với thông tin đa phương thức bất đối xứng. Mô hình tiên tiến khó vượt mốc ngẫu nhiên. |
| MedAgentBoard | Kiểm thử theo lĩnh vực | Bốn nhóm tác vụ y khoa. Hệ đa tác nhân thường thiếu lợi thế rõ ràng so với một LLM. |
| AgentArch | Benchmark doanh nghiệp | Công cụ, bộ nhớ và điều phối theo từng lớp. |
| SWE-bench Pro | Giảm nguy cơ nhiễm | 1.865 bài toán từ 41 repo. Bài gốc dùng mức khoảng 23% so với hơn 70% trên Verified làm tín hiệu. |
| Mức đạt mốc | Điểm từng phần | Ghi nhận các bước tiến của hệ trong benchmark. |
| Nhiễm dữ liệu đánh giá | Bài đánh giá lọt vào dữ liệu huấn luyện | Bộ bài đã công khai có thể đi vào tập huấn luyện và làm điểm tăng. |
| WMAC | AAAI 2026 Bridge Program | Hội thảo về phối hợp đa tác nhân, nơi cộng đồng gặp gỡ. |

## Đọc thêm

- Benchmark cấu trúc phối hợp với KPI theo mốc. [MultiAgentBench / MARBLE](https://arxiv.org/abs/2503.01935)
- Triển khai tham chiếu. [MARBLE repository](https://github.com/ulab-uiuc/MARBLE)
- Kiểm thử theo lĩnh vực và so sánh với một LLM. [MedAgentBoard](https://arxiv.org/abs/2505.12371)
- Đánh giá kiến trúc tác nhân doanh nghiệp. [AgentArch](https://arxiv.org/abs/2509.10769)
- Điểm Verified và Pro của các mô hình tiên tiến. [SWE-bench leaderboards](https://www.swebench.com/)
- Hội thảo của cộng đồng năm 2026. [AAAI 2026 WMAC](https://multiagents.org/2026/)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/failure-modes-mast-groupthink) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/case-studies-2026-sota)
