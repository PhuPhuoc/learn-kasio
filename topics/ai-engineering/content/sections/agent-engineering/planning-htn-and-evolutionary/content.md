---
schema: 1
id: planning-htn-and-evolutionary
legacyId: phase-14-agent-engineering/11-planning-htn-and-evolutionary
title: Lập kế hoạch bằng HTN và tìm kiếm tiến hóa
order: 11
numLabel: "11"
durationMin: 75
type: Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 02, Phase 14.
summary: Lập kế hoạch ký hiệu phù hợp khi cần chứng minh phương án đúng. Tìm
  kiếm code tiến hóa phù hợp khi hàm fitness kiểm được bằng máy. ChatHTN và
  AlphaEvolve, cùng năm 2025, minh họa cách phối hợp hai hướng này với LLM.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/11-planning-htn-and-evolutionary/docs/en.md
---

## Mục tiêu học tập

- Giải thích các task, method, operator, điều kiện trước và hiệu ứng của HTN.
- Mô tả ChatHTN phối hợp tìm kiếm ký hiệu và phân rã do LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* đề xuất.
- Giải thích vòng tiến hóa AlphaEvolve và lý do cần evaluator lập trình được.
- Viết HTN planner và tìm kiếm tiến hóa mẫu bằng thư viện chuẩn.

## Vấn đề

ReWOO, Plan-and-Execute và ReAct bao phủ nhiều trường hợp. Hai nhóm cần thêm cơ chế khác:

1. **Kế hoạch có thể chứng minh đúng:** Lập lịch, lộ trình bay hay workflow tuân thủ cần từng bước hợp lệ theo cấu trúc. Một phương án trôi chảy nhưng thêm bước không hợp lệ vẫn không dùng được.
2. **Tối ưu có hàm fitness kiểm máy được:** Nhân ma trận *(chú thích: bảng số xếp theo hàng và cột)*, lập lịch và compiler pass cần tìm phương án tốt trong các phương án đúng.

HTN và AlphaEvolve giải hai loại bài khác nhau, với LLM hỗ trợ tìm ứng viên.

## Khái niệm

### Hierarchical Task Networks

HTN có:

- **Task:** Compound cần phân rã và primitive có thể thực thi trực tiếp.
- **Method:** Quy tắc phân compound thành subtasks, có điều kiện trước.
- **Operator:** Hành động nguyên thủy, có điều kiện trước và hiệu ứng.
- **State:** Tập các dữ kiện.

Với task mục tiêu và trạng thái đầu, planner cần phân rã thành chuỗi operator thỏa precondition theo đúng thứ tự. HTN có trước LLM và vẫn là một phương pháp để dựng kế hoạch có bảo đảm theo mô hình.

### ChatHTN của Gopalakrishnan và cộng sự

ChatHTN (arXiv:2505.11814) phối hợp tìm kiếm ký hiệu với truy vấn LLM:

1. Thử phân task phức hợp qua các method sẵn có.
2. Nếu chưa có method áp dụng, hỏi LLM cách phân `task` trong trạng thái `s`.
3. Chuyển đề xuất thành các subtasks ứng viên.
4. Xác thực theo schema operator và từ chối phân rã sai.
5. Lặp đệ quy.

Theo bài báo, kế hoạch hợp lệ theo mô hình bởi LLM chỉ đề xuất phân rã ứng viên và lớp ký hiệu xác thực trước khi dùng. Nghiên cứu tiếp nối về online method learning (OpenReview `gwYEDY9j2x`) khái quát hóa các phân rã bằng hồi quy, giảm truy vấn LLM tới 75% trong phép đo.

### AlphaEvolve của Novikov và cộng sự

AlphaEvolve (arXiv:2506.13131, DeepMind tháng 6/2025) tìm code bằng vòng tiến hóa với nhóm mô hình Gemini 2.0 Flash/Pro:

1. Khởi tạo chương trình và evaluator trả fitness.
2. Nhiều LLM đề xuất đột biến.
3. Chạy từng bản qua evaluator.
4. Giữ bản tốt rồi tiếp tục sinh biến thể.

Kết quả được công bố gồm nhân ma trận phức 4×4 bằng 48 phép nhân vô hướng, cải thiện mốc Strassen sau 56 năm, thu hồi 0,7% tài nguyên tính toán Google qua heuristic Borg và tăng tốc FlashAttention 32% trên workload được thử. Fitness phải kiểm được bằng máy. Các câu trả lời văn xuôi khó cung cấp tín hiệu hội tụ tương đương.

### Chọn phương pháp

| Loại bài toán | Dùng | Lý do |
|---|---|---|
| Lập lịch có ràng buộc cứng | HTN + ChatHTN | Kiểm tính hợp lệ theo mô hình |
| Tối ưu compiler | AlphaEvolve | Fitness đo bằng máy |
| Chạy tác vụ nhiều bước | ReAct/ReWOO | LLM linh hoạt tham gia vòng lặp |
| Cải thiện code có test | AlphaEvolve | Test làm evaluator |
| Tự động hóa chịu chính sách | HTN | Đưa chính sách vào precondition |

### Những điểm dễ hỏng

- **HTN thiếu operator schema:** Lớp ký hiệu không xác thực được điều kiện trước và hiệu ứng, làm mất bảo đảm.
- **AlphaEvolve thiếu evaluator thực:** Hỏi LLM thấy code tốt hơn không cho điểm nhanh và xác định như bài yêu cầu.
- **Quá phức tạp:** Nhiều tác vụ agent dùng ReAct hoặc ReWOO là đủ.

```mermaid
flowchart TD
    N0["Task phức hợp"]
    N1["Tìm method phù hợp"]
    N2["Method đã có"]
    N3["Phân rã"]
    N4["Thiếu method"]
    N5["Đề xuất của LLM"]
    N6["Kiểm schema"]
    N7["Hợp lệ"]
    N8["Sai"]
    N9["Từ chối"]
    N10["Operator nguyên thủy"]
    N11["Kiểm precondition và effect"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N1 --> N4
    N4 --> N5
    N5 --> N6
    N6 --> N7
    N7 --> N3
    N6 --> N8
    N8 --> N9
    N3 --> N10
    N10 --> N11
```

[Hình PNG · Phân rã HTN có kiểm tra điều kiện trước](/api/media/ai-engineering/sections/agent-engineering/assets/11-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/planning-htn-and-evolutionary/code/main.py) có planner HTN với operator, method, điều kiện trước, hiệu ứng và `LLMFallback` theo kịch bản để chạy offline. Phần tiến hóa tạo biểu thức số học tối thiểu hóa `|f(x)-target|` trên tập ví dụ bằng evaluator xác định.

```
python3 code/main.py
```

Trace cho thấy planner phân rã mục tiêu, gọi fallback giữa kế hoạch, rồi vòng tiến hóa tiến tới biểu thức đích.

## Sử dụng

HTN có `pyhop`, `SHOP3` hoặc bộ tự viết. Mẫu ChatHTN có thể chuyển sang planner HTN khác. AlphaEvolve là một công trình nghiên cứu, có OpenEvolve và các cài đặt mở theo mẫu nhóm mô hình và evaluator. Trong runtime tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))*, có thể đưa phần này vào tác nhân con hoặc worker nền.

## Đóng gói để dùng lại

[`outputs/skill-hybrid-planner.md`](/api/resources/ai-engineering/agent-engineering/planning-htn-and-evolutionary/outputs/skill-hybrid-planner.md) dựng khung HTN hoặc tìm kiếm tiến hóa với phạm vi vai trò LLM rõ ràng.

## Bài tập

1. Thêm backtracking. Nếu hậu điều kiện operator không đạt khi chạy, rollback rồi thử method tiếp.
2. Thêm cache phương pháp. Khi LLM phân task `T` ở mẫu trạng thái `P`, lưu lại và tra thư viện method trước lần gọi tiếp.
3. Thay evaluator tiến hóa bằng test suite. Tiến hóa một hàm sort qua 20 test và báo số thế hệ tới hội tụ.
4. Đọc ghi chú thiết kế evaluator AlphaEvolve. Thiết kế một evaluator cho miền bạn quan tâm, ví dụ tối ưu SQL, thu gọn bộ test hoặc deployment YAML.
5. Dùng HTN chia compound rồi dùng tìm kiếm tiến hóa trên primitive từng nhánh. Nêu trường hợp có lợi và trường hợp quá phức tạp.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Ý nghĩa |
|---|---|---|
| HTN | Planner phân cấp | Phân task thành operator với điều kiện và hiệu ứng |
| Method | Quy tắc phân rã | Cách chia compound thành subtasks |
| Operator | Bước nguyên thủy | Hành động có điều kiện trước và hiệu ứng |
| ChatHTN | LLM + HTN | Planner hỏi LLM khi không có method khớp |
| AlphaEvolve | Tìm code tiến hóa | LLM sinh biến thể, evaluator xác định chọn |
| Fitness function | Hàm chấm | Điểm kiểm được bằng máy |
| Online method learning | Tái dùng phân rã | Lưu và khái quát hóa đề xuất để giảm truy vấn |

## Đọc thêm

- Planner lai ký hiệu và LLM. [Gopalakrishnan et al., ChatHTN (arXiv:2505.11814)](https://arxiv.org/abs/2505.11814)
- Tìm kiếm mã tiến hóa với đột biến do LLM sinh. [Novikov et al., AlphaEvolve (arXiv:2506.13131)](https://arxiv.org/abs/2506.13131)
- Chọn planner hoặc vòng tác nhân đơn giản. [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/skill-libraries-voyager) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/anthropic-workflow-patterns)
