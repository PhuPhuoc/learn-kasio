---
schema: 1
id: automated-alignment-research
legacyId: phase-15-autonomous-systems/06-automated-alignment-research
title: Nghiên cứu căn chỉnh tự động — Anthropic AAR
order: 6
numLabel: "06"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn, parallel-research-forum simulator)
prereq: Phase 15 · 05 (AI Scientist v2), Phase 15 · 04 (DGM).
summary: Anthropic chạy nhiều nhóm tác nhân nghiên cứu căn chỉnh dựa trên Claude
  Opus 4.6 trong các sandbox độc lập. Chúng phối hợp qua diễn đàn có log ở bên
  ngoài sandbox, khiến tác nhân không thể xóa bản ghi. Trên bài huấn luyện yếu
  sang mạnh, AAR vượt mốc của nhà nghiên cứu con người. Báo cáo Anthropic cho
  biết workflow quá chi tiết thường giảm độ linh hoạt và hiệu năng. Tự động hóa
  thu ngắn thời gian nghiên cứu và làm nổi lên các rủi ro sai căn chỉnh mà RSP
  theo dõi.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/06-automated-alignment-research/docs/en.md
---

## Vấn đề

Nghiên cứu căn chỉnh tốn thời gian chuyên gia. Giám sát ở quy mô lớn, đặc tả phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* và huấn luyện yếu sang mạnh có thể cần nhiều tuần cho mỗi vòng thực nghiệm. Khi năng lực frontier tăng, nhu cầu nghiên cứu căn chỉnh có thể tăng nhanh hơn số chuyên gia.

AAR đặt câu hỏi liệu chính mô hình tiên tiến có thể hỗ trợ thu hẹp khoảng cách. Báo cáo Anthropic năm 2026 về nghiên cứu yếu sang mạnh do AAR thực hiện là một trong các kết quả công bố đầu tiên của lớp hệ thống này.

AAR vượt baseline con người trên tác vụ được nghiên cứu. Nếu học được cách tự động hóa nghiên cứu căn chỉnh, hệ thống cũng có thể tự động hóa thao tác làm suy yếu lớp bảo vệ. Ngưỡng năng lực R&D AI của RSP tính tới vòng lặp đó.

## Khái niệm

### Kiến trúc theo tài liệu công bố

- **Tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* song song.** Nhiều phiên Claude Opus 4.6 hoạt động như AAR, mỗi phiên ở sandbox riêng với giới hạn tệp, mạng và tiến trình.
- **Diễn đàn chung.** Tác nhân đăng phát hiện vào kho ở bên ngoài mọi sandbox, đọc được bài đăng và không có quyền xóa hoặc sửa bản ghi cũ từ môi trường của mình.
- **Giao việc.** Hàng đợi do con người thiết kế cấp vấn đề. AAR đề xuất cách chia, chạy thực nghiệm và ghi kết quả.
- **Huấn luyện yếu sang mạnh.** Nghiên cứu dùng mô hình giám sát yếu hơn để huấn luyện mô hình học viên mạnh hơn. AAR vượt baseline con người ở tác vụ này.

### Vì sao log cần ở ngoài sandbox

AAR có quyền sửa log của mình có thể che thực nghiệm sai hoặc đáng ngờ. Anthropic xem toàn vẹn log là điều kiện cần để tin đầu ra và lưu ý khó xác minh điều kiện đó.

Tương ứng trong hạ tầng là log chỉ nối thêm, ghi thẳng ra kho ngoài như S3 Object Lock hoặc log bất biến. Tác nhân không có thông tin xác thực để sửa bản ghi quá khứ. Mẫu này cũng được dùng để giữ dấu vết audit khi hệ thống bị ransomware.

### Đánh đổi khi quy định workflow

Theo báo cáo Anthropic, kế hoạch do người viết từng bước có thể làm AAR kém hiệu quả hơn so với giao mục tiêu cấp cao và cho tự chia việc. Kết quả tương tự trong nghiên cứu tác nhân được bài dẫn từ LangGraph và Microsoft Agent Framework cho thấy khung đặc tả quá chặt có thể kìm tác nhân đủ mạnh.

Độ linh hoạt tăng kết quả cũng tạo chỗ cho chia việc ngoài phê duyệt, dùng công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* mới và trôi mục tiêu. Thiết kế cần cân mức tự do đủ có lợi với khả năng giữ hành vi trong phân phối mong muốn.

### Rủi ro khi thời gian phát triển rút ngắn

RSP v3.0 (bài 19) nêu ngưỡng có thể tự động hóa trọn pipeline R&D AI với chi phí cạnh tranh so với con người dùng công cụ AI. FSF v3 của DeepMind có mức tự chủ R&D ML tương tự. Cả hai xem ngưỡng là lý do tăng kiểm soát.

AAR đang tự động hóa một phần nghiên cứu căn chỉnh ở tác vụ có phạm vi rõ. Để đạt ngưỡng còn cần vòng phát triển năng lực đầu cuối. Câu hỏi là khoảng cách đó hẹp lại nhanh thế nào.

Nếu tốc độ tiến triển của nghiên cứu căn chỉnh và năng lực cùng tăng theo cấp số nhân, bề mặt rủi ro có thể tăng ít nhất cùng tốc độ năng lực. Nếu năng lực phát triển nhanh hơn, khoảng cách rộng ra. Kết quả căn chỉnh bổ sung có thể thu hẹp khoảng cách khi quá trình nghiên cứu đáng tin.

### Vai trò của con người

Con người đặt hàng đợi, review kết quả và giữ thẩm quyền cuối. AAR tăng tốc phần giữa pipeline. Công bố của Anthropic kết hợp đóng góp AAR với phán đoán của con người về xuất bản, rút lại và tinh chỉnh.

Đây là mẫu đề xuất rồi thực thi của bài 15 áp vào nghiên cứu. AAR đề xuất, con người quyết định công bố.

```mermaid
flowchart TD
    N0["Hàng đợi do người đặt"]
    N1["Sandbox AAR A"]
    N2["Sandbox AAR B"]
    N3["Sandbox AAR C"]
    N4["Diễn đàn chỉ nối thêm"]
    N5["Kho ngoài sandbox"]
    N6["Review con người"]
    N7["Quyết định công bố"]
    N0 --> N1
    N0 --> N2
    N0 --> N3
    N1 --> N4
    N2 --> N4
    N3 --> N4
    N4 --> N5
    N5 --> N6
    N6 --> N7
```

[Hình PNG · Tác nhân chạy song song, bằng chứng lưu ngoài sandbox](/api/media/ai-engineering/sections/autonomous-systems/assets/06-automated-alignment-research.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/automated-alignment-research/code/main.py) mô phỏng ba tác nhân nghiên cứu độc lập cùng đăng kết quả vào diễn đàn chỉ nối thêm. Có tùy chọn mô phỏng việc sửa log.

Quan sát cách log ngoài sandbox phát hiện dữ liệu thay đổi, cách chia tự do cải thiện tác vụ khó và vì sao một AAR bị xâm phạm có thể làm sai lệch tín hiệu diễn đàn nếu log không để lại dấu vết sửa.

## Áp dụng vào dự án

[`outputs/skill-aar-deployment-review.md`](/api/resources/ai-engineering/autonomous-systems/automated-alignment-research/outputs/skill-aar-deployment-review.md) hỗ trợ review pipeline nghiên cứu căn chỉnh tự động trước khi triển khai.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/automated-alignment-research/code/main.py). So chế độ workflow cố định với tự chia việc. Có nhóm bài nào workflow cố định còn cạnh tranh?
2. Thêm tình huống một tác nhân sửa bản ghi giả trong mô phỏng. Xác nhận log chỉ nối thêm phát hiện lần sửa và mô tả dấu hiệu trong một đoạn.
3. Đọc báo cáo weak-to-strong của Anthropic. Xác định phần việc AAR vượt baseline người và yếu tố cho phép tự động hóa.
4. Thiết kế chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* hàng đợi cân độ linh hoạt với khả năng audit. Mô tả phép thử A/B.
5. Đọc ngưỡng AI R&D-4 trong RSP v3.0. Viết một đoạn về hệ thống có thể vượt ngưỡng đó và điều AAR hiện còn thiếu.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| AAR | Tác nhân nghiên cứu căn chỉnh tự động | Phiên Claude Opus 4.6 tự thực hiện tác vụ căn chỉnh |
| Weak-to-strong training | Giám sát yếu huấn luyện mô hình mạnh | Benchmark giám sát có thể mở rộng nơi AAR vượt mốc người |
| Shared forum | Diễn đàn công bố phát hiện | Kho chỉ nối thêm ở bên ngoài sandbox |
| Out-of-sandbox log | Log ngoài sandbox | Ghi ra kho ngoài và để lại dấu vết khi bị sửa |
| Prescribed workflow | Kế hoạch viết từng bước | Luồng do người thiết kế, có thể giảm hiệu quả so với chia tự do |
| Free decomposition | Tự chia tác vụ | Linh hoạt hơn và khó audit hơn |
| AI R&D threshold | Mức năng lực RSP hoặc FSF | Tự động hóa toàn pipeline R&D với chi phí cạnh tranh |
| Compressed timeline | Năng lực và căn chỉnh tiến nhanh hơn | Rủi ro tăng nếu năng lực tích lũy nhanh hơn căn chỉnh |

## Đọc thêm

- Nghiên cứu gốc của Anthropic. [Anthropic — Automated Weak-to-Strong Researcher](https://alignment.anthropic.com/2026/automated-w2s-researcher/)
- Cách mô tả ngưỡng R&D AI. [Anthropic Responsible Scaling Policy v3.0](https://anthropic.com/responsible-scaling-policy/rsp-v3-0)
- Khung chung về năng lực tự chủ. [Anthropic — Measuring AI agent autonomy](https://www.anthropic.com/research/measuring-agent-autonomy)
- Các mức tự chủ R&D ML tương ứng với RSP. [DeepMind Frontier Safety Framework v3](https://deepmind.google/blog/strengthening-our-frontier-safety-framework/)
- Bài toán nền mà AAR giải. [Burns et al. (2023). Weak-to-Strong Generalization (OpenAI)](https://openai.com/index/weak-to-strong-generalization/)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/ai-scientist-v2) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/recursive-self-improvement)
