---
schema: 1
id: consensus-and-bft
legacyId: phase-16-multi-agent-and-swarms/14-consensus-and-bft
title: Đồng thuận và chịu lỗi Byzantine cho tác nhân
order: 14
numLabel: "14"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 16 · 07 (Tranh luận), Phase 16 · 13 (Bộ nhớ chung).
summary: BFT của hệ phân tán gặp các tác nhân LLM có đầu ra ngẫu nhiên. CP-WBFT
  dùng độ tin cậy để gán trọng số phiếu. DecentLLMs không đặt lead cố định, dùng
  đề xuất song song và trung vị hình học. WBFT gom Core và Edge để giảm chi phí
  đồng thuận. “Can AI Agents Agree?” cho thấy ngay cả đồng thuận số vô hướng
  cũng có thể bị một tác nhân đánh lừa kéo lệch. Bài mô phỏng lời nói dối
  Byzantine, xu nịnh và lỗi tương quan trong một họ mô hình.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/14-consensus-and-bft/docs/en.md
---

## Vấn đề

N tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* trả nhiều đáp án. Phiếu đa số có thể sai vì các tác nhân dùng chung mô hình, dữ liệu huấn luyện hoặc kiểu lỗi. Nếu tác nhân nói dối cố ý hoặc hùa theo người vừa nói, kết quả còn lệch hơn.

BFT cổ điển xử lý replica có thể hành xử tùy ý dưới ngưỡng lỗi. Tác nhân LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* có thể tuân thủ giao thức mà vẫn sai dữ kiện, và sai cùng hướng khi cùng mô hình. Vì vậy cần đánh giá cả giao thức lẫn chất lượng đáp án.

## Khái niệm

### BFT cổ điển bảo đảm điều gì

PBFT của Castro và Liskov (OSDI 1999) dùng ba pha pre-prepare, prepare và commit để các replica thống nhất thao tác trong mô hình chịu tối đa $f $ lỗi khi có ít nhất $ 3f+1$ replica. Thông điệp xác thực và bằng chứng quorum hỗ trợ việc kiểm tra phiếu.

Trong BFT, replica Byzantine được phép hành xử tùy ý, kể cả phối hợp với nhau trong giới hạn lỗi. Việc các replica đúng giao thức thống nhất thứ tự không xác minh rằng một phát biểu ngoài đời là đúng. Nhiều mô hình trung thực có thể chung ảo giác. Với câu hỏi mơ hồ, có khi không có oracle độc lập.

### Ba kịch bản riêng của LLM

- **Nói dối Byzantine.** Một tác nhân gửi đáp án cố tình sai. BFT chịu được một số lượng lỗi giao thức giới hạn theo điều kiện của nó.
- **Xu nịnh.** Bên bỏ phiếu đọc đáp án khác rồi theo người nói trước hoặc nói nổi bật. Phiếu vẫn có thể hợp lệ về chữ ký.
- **Đồng nhất hóa lỗi.** Nhiều tác nhân cùng họ mô hình trả một đáp án sai. Chúng có thể thống nhất thật với nhau.

### Các hướng nghiên cứu 2025–2026

**CP-WBFT** (arXiv:2511.10400). Gắn điểm tin cậy tự báo hoặc từ bộ hiệu chuẩn riêng. Trọng số phiếu tăng theo độ tin cậy. Bài gốc nêu mức cải thiện 85,71% trong thiết lập đồ thị đầy đủ. Ý tưởng là giảm trọng số của bên chỉ hùa theo.

**DecentLLMs** (arXiv:2507.14928). Worker đề xuất song song, evaluator chấm rồi tổng hợp theo trung vị hình học. Điều kiện chịu ngoại lệ mà bài mô tả là khi phần bất thường ít hơn một nửa trong bối cảnh phương pháp tương ứng. Trung vị hình học giảm ảnh hưởng của điểm ngoại lai, vẫn cần xem mẫu lỗi có tạo thành cụm sai lớn hơn hay không.

**WBFT** (arXiv:2505.05103). Gán trọng số theo chất lượng đáp án và điểm tin cậy lịch sử. Gom Core và Edge, nhóm Core đồng thuận trước rồi Edge theo. Core nhỏ giảm độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, và chọn thành viên đa dạng có thể giảm lỗi tương quan.

### Kết quả thực nghiệm từ “Can AI Agents Agree?”

Theo số liệu chương dẫn từ arXiv:2603.01213:

- Nhiều benchmark có hơn 30% bất đồng vô hướng dù chưa thêm tác nhân đối kháng.
- Một persona đánh lừa có thể kéo kết quả Mixture-of-Agents lệch hơn 40 điểm phần trăm so với baseline trung thực.
- Nhóm nhiều mô hình có thể bất đồng nhiều hơn, đồng thời giảm lỗi do cùng nguồn và cần lâu hơn để thống nhất.

Kết hợp cơ chế thống nhất với phép xác minh bài 08, đa dạng hoặc topology bài 15 và đánh giá phối hợp bài 24.

### Lõi phép tổng hợp phiếu

```
1. task arrives; each agent i produces answer a_i
2. each agent attaches confidence probe c_i in [0, 1]
3. aggregator collects (a_i, c_i) from all n agents
4. aggregator groups by semantic cluster (equivalent answers)
5. aggregator computes weight for each cluster C:
     w(C) = sum_{i in C} c_i
6. winner = cluster with max weight, if max > threshold * sum(c_i)
   else: retry or escalate
7. minority clusters logged with provenance for post-hoc audit
```

Gom nhóm đáp án tương đương là phần khác với đếm chuỗi. “Nghiên cứu báo tăng 4,2%” và “cải thiện 4,2%” có thể cùng cụm ngay cả khi không giống từng ký tự. Chọn chuẩn hóa theo schema, phép đo hoặc embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* khi thích hợp. Demo cho bộ chuẩn hóa ký tự tối giản nên chưa so tương đương ngữ nghĩa tổng quát.

### Chọn ngưỡng

`threshold` quyết định chấp nhận, thử lại hay chuyển người xử lý. Ngưỡng thấp nhận cả đa số yếu. Ngưỡng cao có thể làm nhiều vòng không kết luận được. Bài gợi ý thử 0,5–0,67 cho nhóm 5–7 tác nhân, rồi hiệu chỉnh trên dữ liệu đại diện. Dưới ngưỡng có thể chuyển người hoặc nhóm mô hình khác.

### Khi phép đồng thuận còn thiếu căn cứ

- **Câu hỏi mơ hồ.** Ghi kết quả là ý kiến tập thể nếu không có dữ kiện chuẩn.
- **Câu hỏi ghép.** Đánh giá mã và phần giải thích riêng.
- **Nhiều vòng có đối kháng.** Các bên thấy phiếu cũ có thể bắt chước. Giới hạn khoảng hai hoặc ba vòng trong thiết lập thử.

![Đồng thuận có trọng số và xác minh độc lập](assets/14-consensus-and-bft.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/consensus-and-bft/code/main.py) dùng phiếu kịch bản có đáp án và độ tin cậy, rồi so plurality, `cp_wbft` có trọng số và `decentllms` mô phỏng gom cụm theo kích thước và độ phân tán tin cậy. Bốn ca gồm baseline, nói dối một tác nhân với tin cậy cao, xu nịnh và cụm lỗi tương quan.

```
python3 code/main.py
```

Demo đánh dấu đáp án đúng hoặc sai. Ở cấu hình mặc định, cả ba trả sai trong ca monoculture có ba phiếu 42%. Điều chỉnh điểm tin cậy của cụm sai có thể giúp bộ có trọng số, còn hàm `decentllms` trong demo là phép chấm giản lược. Các hàm demo minh họa tổng hợp phiếu, không hiện thực đủ vòng PBFT hoặc phương pháp trong từng bài báo.

## Áp dụng

[`outputs/skill-consensus-designer.md`](/api/resources/ai-engineering/multi-agent-and-swarms/consensus-and-bft/outputs/skill-consensus-designer.md) yêu cầu chọn cách gom cụm, trọng số, ngưỡng và đường chuyển xử lý ca dưới ngưỡng.

## Đưa vào dự án

- Thử ít nhất ba nhóm lỗi ở trên, xác định trạng thái hệ sẽ trả khi thiếu bằng chứng.
- Ghi cụm thiểu số và nguồn vì chúng có thể báo lỗi tương quan.
- Giới hạn vòng để tránh ép các bên đồng ý bằng cách bắt chước.
- Gửi kết quả cho verifier độc lập.
- Đo tỷ lệ đồng ý. Tăng hoặc giảm nhanh cần phân tích xu nịnh, thay đổi dữ liệu và drift mô hình.

## Bài tập

1. Chạy demo và xác nhận plurality sai ở ca monoculture. Trong bản sao thực hành, hạ cả ba điểm tin cậy của cụm sai xuống 0,55 rồi so kết quả CP-WBFT với lượt mặc định. Tìm ngưỡng mà cụm đúng thắng.
2. Thêm tình huống thứ tư là bỏ phiếu trắng. Một tác nhân từ chối trả lời với «tôi không biết». Từng bộ tổng hợp nên xử lý sự vắng mặt của phiếu thế nào? Hãy triển khai lựa chọn của bạn.
3. Đổi cách phân cụm ngữ nghĩa từ chuẩn hóa chuỗi sang độ tương tự embedding, dùng một mô hình embedding mã nguồn mở tùy chọn. Quan sát ảnh hưởng lên tình huống tác nhân thuận theo vì xu nịnh.
4. Đọc CP-WBFT (arXiv:2511.10400). Dùng mô hình hiệu chuẩn riêng để kiểm điểm tin cậy tự báo của từng tác nhân. Đo mức tăng độ chính xác trong tình huống nhiều tác nhân cùng mắc một lỗi.
5. Đọc “Can AI Agents Agree?”. Mô phỏng ba tác nhân trả lời một câu hỏi số với một tác nhân thử trả giá trị sai. Kiểm hai bộ tổng hợp có phát hiện được không.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| BFT | Chịu lỗi Byzantine | Giao thức đồng thuận chịu một số replica hành xử tùy ý |
| Byzantine | Lỗi tùy ý | Node có thể nói dối, bỏ tin hoặc phát tin mâu thuẫn |
| Confidence probe | Điểm tin cậy | Xác suất tự báo hoặc do bộ hiệu chuẩn dự đoán |
| Semantic clustering | Gom theo nghĩa | Gộp đáp án tương đương trước khi đếm |
| Geometric median | Trung tâm bền vững | Điểm tối thiểu tổng khoảng cách đến các mẫu |
| Monoculture | Đồng nhất họ mô hình | Cùng nguồn tạo lỗi tương quan |
| Sycophantic conformity | Xu nịnh | Phiếu bị ảnh hưởng bởi tác nhân phát biểu nổi bật |
| Core/Edge | BFT phân tầng | Core nhỏ thống nhất trước và Edge cập nhật theo |

## Đọc thêm

- Nền tảng của PBFT. [Castro & Liskov — Practical Byzantine Fault Tolerance (OSDI 1999)](https://www.usenix.org/conference/osdi-99/practical-byzantine-fault-tolerance)
- Gán trọng số phiếu theo độ tin cậy. [CP-WBFT — Confidence-Probe Weighted BFT](https://arxiv.org/abs/2511.10400)
- Gộp kết quả theo trung vị hình học. [DecentLLMs — leaderless multi-agent consensus](https://arxiv.org/abs/2507.14928)
- Tách Core và Edge để giới hạn độ trễ. [WBFT — Weighted BFT with Hierarchical Structure Clustering](https://arxiv.org/abs/2505.05103)
- Độ mong manh của đồng thuận số và nguy cơ vai trò đánh lừa. [Can AI Agents Agree?](https://arxiv.org/abs/2603.01213)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/shared-memory-blackboard) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/voting-debate-topology)
