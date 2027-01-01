---
schema: 1
id: failure-modes-mast-groupthink
legacyId: phase-16-multi-agent-and-swarms/23-failure-modes-mast-groupthink
title: Kiểu lỗi đa tác nhân — MAST, tư duy bầy đàn, đồng nhất hóa và lỗi dây chuyền
order: 23
numLabel: "23"
durationMin: 75
type: Tìm hiểu
language: Python (thư viện chuẩn)
prereq: Phase 16 · 13 (Bộ nhớ chung), Phase 16 · 14 (Đồng thuận và BFT), Phase
  16 · 15 (Topology tranh luận).
summary: MAST của Cemri và cộng sự (NeurIPS 2025, arXiv:2503.13657) xây từ 1.642
  dấu vết và khảo sát bảy hệ đa tác nhân mã nguồn mở, với tỷ lệ lỗi 41–86,7%
  trong các thiết lập bài dẫn. Ba nhóm chính là lỗi đặc tả 41,77%, lỗi phối hợp
  36,94% và khoảng trống xác minh 21,30%. Nhóm Groupthink xét đồng nhất hóa, xu
  nịnh, thiếu ToM, mục tiêu pha trộn và lỗi dây chuyền. Một lỗi thanh toán có
  thể gây retry ở đơn và tồn kho, làm tải tăng 10 lần. Đầu độc bộ nhớ cũng lan
  qua bước dùng chung dữ kiện. STRATUS báo tỷ lệ giảm sự cố tốt hơn ít nhất 1,5
  lần trên benchmark SRE với các vai trò chuyên trách. Bài dùng các ví dụ đó để
  thiết kế phép phát hiện, chẩn đoán và xử lý.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/23-failure-modes-mast-groupthink/docs/en.md
---

## Vấn đề

Tỷ lệ lỗi cao trong bảy hệ được Cemri và cộng sự khảo sát đến từ cấu trúc tác vụ và cách phối hợp. MAST cho hệ thống danh mục để ghi lỗi có thể phân tích. Khi thiết kế production, xác định biện pháp phát hiện và giảm thiểu theo từng nhóm có thể xảy ra trong hệ của mình.

## Khái niệm

### Ba nhóm MAST

**Lỗi đặc tả (41,77%).** Công việc hoặc vai trò không rõ. Hai tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* cùng nghĩ mình là reviewer, yêu cầu “tóm tắt đoạn này” thiếu góc nhìn, tiêu chí thành công bị bỏ ngỏ. Viết hợp đồng vai, bài test nghiệm thu và dùng một bước rà đặc tả trước khi giao.

**Lỗi phối hợp (36,94%).** Hai bên ghi đè trạng thái, tin mất sau timeout hay worker hiểu trạng thái khác nhau. Dùng phiên bản trạng thái chung và khóa lạc quan, xác nhận các tin quan trọng có giới hạn retry, cùng checkpoint đối soát định kỳ.

**Khoảng trống xác minh (21,30%).** Chuỗi tin tưởng đầu ra trước, chưa có lớp kiểm độc lập hoặc test thiếu hành vi ghép. Dùng verifier chỉ đọc có nguồn riêng như bài 13, hợp đồng cổng giữa A và B, log cả kết quả sau thực thi.

### Nhóm lỗi tư duy bầy đàn (arXiv:2508.05687)

- **Đồng nhất hóa.** Cùng dữ liệu hoặc mô hình gây ảo giác tương quan.
- **Thiên lệch tuân theo.** Tác nhân chỉnh đáp án theo người nói tự tin nhất.
- **ToM thiếu.** Hiểu sai điều bên khác tin khiến các hành động trùng hoặc lệch (bài 18).
- **Động lực pha trộn.** Mục tiêu chỉ trùng một phần có thể hội tụ về phương án giữa mà bên nào cũng không hài lòng.
- **Lỗi dây chuyền.** Lỗi bước trước kích hoạt mẫu lỗi ở các dịch vụ phụ thuộc.

### Ví dụ lỗi dây chuyền — Bão thử lại

![Retry làm khuếch đại lỗi lan truyền](assets/23-failure-modes-mast-groupthink-1.png)

Bộ ngắt mạch mở khi lỗi downstream vượt ngưỡng, dùng fallback phù hợp như dữ liệu cache hoặc trạng thái suy giảm. Cần thêm ngân sách thử lại theo request để bảo vệ cả dịch vụ gọi lẫn dịch vụ nhận.

### Xem lại đầu độc bộ nhớ

Một dữ kiện sai từ bài 13 được ghi vào kho chung, rồi trở thành tiền đề downstream. Theo MAST, đây là khoảng trống xác minh ở lớp bộ nhớ. Dấu hiệu là độ chính xác giảm dần khi hệ vẫn chạy. Giữ log chỉ nối thêm, metadata nguồn và verifier ngoài quyền ghi.

### STRATUS và phân vai xử lý sự cố

STRATUS (NeurIPS 2025) tổ chức tác nhân SRE theo máy trạng thái. Kết quả cải thiện ít nhất 1,5 lần là tỷ lệ giảm sự cố trên AIOpsLab và ITBench của nghiên cứu. Bài dùng nó để gợi ý ba vai trong hệ đa tác nhân:

- **Phát hiện.** Tìm bất đồng cao, retry tăng hoặc độ chính xác trôi.
- **Chẩn đoán.** Dùng triệu chứng để phân nhóm nguyên nhân, chẳng hạn theo MAST.
- **Xác minh.** Sau khi áp biện pháp, kiểm triệu chứng đã giảm và phần việc bị tác động được khôi phục.

Đây là áp dụng mẫu incident response vào đội tác nhân. [Bài STRATUS tại NeurIPS 2025](https://papers.neurips.cc/paper_files/paper/2025/hash/47a6e9e2c3019f13ad94a0f259fe4970-Abstract-Conference.html).

### Audit kiểu lỗi

1. Lấy khoảng 1.000 trace thật hoặc số lượng phù hợp tải và phạm vi audit.
2. Phân nhóm lỗi theo MAST và Groupthink.
3. Tính tỷ lệ lỗi theo nhóm.
4. Xếp biện pháp theo số lỗi có thể giảm.
5. Áp 2–3 biện pháp và đo lại trong lần audit tiếp.

Bài gợi ý làm mỗi quý và theo bản phát hành lớn để theo dõi phân phối lỗi thay đổi.

### Lỗi âm thầm

Log ngoại lệ bắt được crash và timeout. Đầu ra sai nhưng có vẻ hợp lý cần cơ chế quan sát khác. Dùng người review lấy mẫu, test hồi quy trên dữ liệu vàng và kiểm chéo giữa tác nhân với đầu ra quan trọng. Chi phí của lỗi xác minh có thể lớn dù tỷ lệ theo số lần chỉ 21,30% trong bộ dữ liệu được dẫn.

### Lỗi tức thì và lỗi tích lũy chậm

Timeout, schema sai và lỗi xác thực thường có tín hiệu ngay. Nhiễm bộ nhớ, trôi đồng nhất và lẫn vai trò khó phát hiện. Có thể theo dõi tỷ lệ đồng ý, retry, độ dài đầu ra và khoảng cách chỉnh sửa giữa các phiên bản agent như chỉ báo. Đối chiếu với chất lượng thực để tránh kết luận từ chỉ báo đơn.

![Phân loại MAST và xử lý lỗi dây chuyền](assets/23-failure-modes-mast-groupthink.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/failure-modes-mast-groupthink/code/main.py) có `FailureTaxonomy` phân loại sự cố giả, `CircuitBreaker` mở khi lỗi qua ngưỡng, `RetryStormSimulator` so có và thiếu ngắt mạch và `DetectionAgent` tìm triệu chứng theo kịch bản.

```
python3 code/main.py
```

So tải và lỗi tồn kho giữa hai lượt. Khi bộ ngắt mở, số retry bị chặn và đầu ra có thể chuyển chế độ suy giảm. Bộ phát hiện in dạng lỗi phù hợp.

## Áp dụng

[`outputs/skill-mast-auditor.md`](/api/resources/ai-engineering/multi-agent-and-swarms/failure-modes-mast-groupthink/outputs/skill-mast-auditor.md) nhận trace, ghi phân loại và xếp biện pháp theo thứ tự ưu tiên.

## Đưa vào dự án

- Audit theo quý và bản phát hành lớn.
- Dùng bộ ngắt mạch ở dịch vụ phụ thuộc phù hợp. Bài gợi ý ngưỡng 5–10% để thử, cần hiệu chỉnh theo SLO và lưu lượng.
- Giữ tập dữ liệu vàng nhỏ, được rà thủ công và kiểm hồi quy định kỳ.
- Bắt đầu với phát hiện, thêm chẩn đoán và xác minh khi đủ tín hiệu.
- Đặt ngân sách lỗi theo nhóm và mốc dừng phát hành để điều tra.

## Bài tập

1. Chạy demo, kiểm retry bị giới hạn khi ngắt mạch bật. Thay ngưỡng và quan sát đánh đổi.
2. Thêm chỉ báo lỗi chậm theo độ đồng ý giữa ba tác nhân song song. Cảnh báo giảm mạnh và mô phỏng lỗi tương quan tăng dần.
3. Đọc Cemri và cộng sự. Chọn một trong bảy hệ, xác định ba nhóm lỗi đứng đầu và so tổng thể MAST.
4. Đọc bài Groupthink (arXiv:2508.05687). Trong năm kiểu lỗi, kiểu nào khó phát hiện nhất ở môi trường sản xuất? Đề xuất một chỉ số gián tiếp để theo dõi.
5. Thiết kế bộ ba phát hiện, chẩn đoán và xác minh theo mẫu STRATUS cho một hệ đa tác nhân cụ thể bạn biết. Bộ phát hiện theo dõi triệu chứng nào? Bộ chẩn đoán đề xuất biện pháp gì? Bộ xác minh kiểm tra tác dụng thế nào?

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| MAST | Danh mục kiểu lỗi đa tác nhân | Ba nhóm và 14 kiểu con của Cemri và cộng sự |
| Specification Problem | Lỗi đặc tả | Tác vụ, vai trò hoặc nghiệm thu chưa đủ rõ |
| Coordination Failure | Lỗi phối hợp | Giao tiếp hoặc đồng bộ trạng thái hỏng |
| Verification Gap | Khoảng trống xác minh | Duyệt đầu ra khi thiếu phép kiểm độc lập |
| Groupthink family | Lỗi tư duy bầy đàn | Đồng nhất, tuân theo, thiếu ToM, mục tiêu pha trộn và lỗi dây chuyền |
| Monoculture collapse | Cùng mô hình, cùng lỗi | Sai lệch tương quan do cùng nền hoặc dữ liệu |
| Retry storm | Bão thử lại | Lỗi gây retry, retry tăng tải và tạo thêm lỗi |
| Circuit breaker | Bộ ngắt mạch | Mở khi lỗi vượt ngưỡng để bảo vệ khỏi tác động lan |
| STRATUS | Tác nhân SRE chuyên trách | Phát hiện, chẩn đoán và xử lý sự cố trong benchmark cloud |
| Memory poisoning | Đầu độc bộ nhớ | Dữ kiện sai trong kho chung bị dùng lại như sự thật |

## Đọc thêm

- Phân loại MAST, NeurIPS 2025. [Cemri et al. — Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657)
- Đồng nhất hóa, thuận theo và năm nhóm lỗi. [Groupthink failures in multi-agent LLMs](https://arxiv.org/abs/2508.05687)
- [STRATUS — specialized agents for MAS incident response](https://neurips.cc/)
- Tài liệu tham chiếu về circuit breaker. [Release It! — stability patterns (Nygard)](https://pragprog.com/titles/mnee2/release-it-second-edition/)
- Các dạng lỗi được ghi nhận trong sản xuất. [Anthropic — Multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/production-scaling-queues-checkpoints) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/evaluation-coordination-benchmarks)
