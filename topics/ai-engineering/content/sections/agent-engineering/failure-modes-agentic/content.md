---
schema: 1
id: failure-modes-agentic
legacyId: phase-14-agent-engineering/26-failure-modes-agentic
title: "Các kiểu lỗi: vì sao tác nhân hỏng"
order: 26
numLabel: "26"
durationMin: 60
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Bài 05 và 24, Phase 14.
summary: "MASFT (Berkeley, 2025) phân 14 kiểu lỗi nhiều tác nhân vào ba nhóm.
  Tài liệu Microsoft mô tả cách tác nhân khuếch đại các lỗi AI đã có. Phân tích
  thực địa lặp lại năm vấn đề: hành động bịa, mở rộng phạm vi, lỗi lan truyền,
  mất ngữ cảnh và dùng sai công cụ."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/26-failure-modes-agentic/docs/en.md
---

## Mục tiêu học tập

- Nêu ba nhóm MASFT và tìm ít nhất bốn kiểu lỗi cụ thể trong mỗi nhóm từ tài liệu gốc.
- Giải thích cách bias *(chú thích: độ lệch: tham số cộng thêm giúp dịch chuyển đầu ra)* và hallucination khuếch đại khi tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* có thể hành động.
- Mô tả năm kiểu lỗi thường gặp và kiểm soát tương ứng.
- Viết bộ gắn nhãn trace bằng thư viện chuẩn.

## Vấn đề

Một hệ thống có thể đúng ở 90% trace. 10% còn lại thường tập trung vào một vài nhóm lỗi lặp lại. Định nghĩa nhóm giúp đo, cảnh báo và sửa có mục tiêu.

## Khái niệm

### MASFT của Berkeley

Multi-Agent System Failure Taxonomy (arXiv:2503.13657) gồm 14 kiểu lỗi trong ba nhóm. Độ đồng thuận người gắn nhãn Cohen’s Kappa là 0,88. Bài nghiên cứu nhấn mạnh lỗi thiết kế hệ nhiều tác nhân, nên chỉ nâng mô hình cơ sở thường chưa đủ.

### Phân loại lỗi hệ thống tác nhân của Microsoft

Bias, hallucination và rò dữ liệu từ AI trước đây có thể khuếch đại khi được phép hành động. Quyền tự chủ thêm nguy cơ thực thi ngoài ý định trên quy mô lớn, dùng sai tool và trôi khỏi mục tiêu. Whitepaper là tài liệu tham chiếu làm risk register.

### Characterizing Faults in Agentic AI

arXiv:2603.06847 ghi lỗi có thể phát sinh ở điều phối, diễn tiến state nội bộ và tương tác môi trường. Cần xét cả chuỗi quyết định ngoài lỗi code hay đầu ra mô hình riêng lẻ.

### Khảo sát hallucination của LLM agent

arXiv:2509.18970 nêu hai biểu hiện:
1. **Instruction-following Deviation:** Tác nhân lệch chỉ dẫn hệ thống.
2. **Long-range Contextual Misuse:** Quên hoặc dùng sai ngữ cảnh từ lượt cũ.

Lỗi ở mục tiêu con gồm omission (bỏ bước), redundancy (lặp bước) và disorder (đảo thứ tự).

### Năm lỗi lặp lại trong thực tế

1. **Hành động bịa:** Gọi tool không tồn tại hoặc bịa đối số.
2. **Mở rộng phạm vi:** Tạo thêm PR, gửi thêm email ngoài yêu cầu.
3. **Lỗi lan truyền:** SKU tưởng tượng dẫn tới bốn lời gọi API phía sau, kéo theo sự cố nhiều hệ thống.
4. **Mất ngữ cảnh:** Tác vụ dài quên ràng buộc lượt đầu.
5. **Dùng sai công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*:** Gọi nhầm tool hoặc dùng tool đúng nhưng truyền sai đối số.

Lỗi lan truyền có tác động lớn. Sau lỗi 400, tác nhân có thể nhầm thất bại cục bộ với không thể thực hiện cả tác vụ, hoặc bịa thành công để đóng vòng.

### Kiểm chứng từng bước

Dùng cổng theo từng bước để so với trạng thái môi trường. Gắn bộ chấm an toàn (bài 21), validator tham số (bài 06), kiểm dữ kiện CRITIC (bài 05) và đọc lại trạng thái đích để kiểm tác nhân có thật sự tạo tệp hay giao dịch thành công.

### Vấn đề trong giám sát lỗi

- Chỉ gắn nhãn crash sẽ bỏ qua đầu ra trông hợp lệ. Cần chấm nội dung.
- Thiếu baseline làm khó phát hiện drift và so với bản tốt trước.
- Không page mỗi ca. Gom lỗi theo nhóm và đặt hạn mức cảnh báo.

```mermaid
flowchart TD
    N0["Đề xuất SKU"]
    N1["Xác thực đối số"]
    N2["Sai SKU"]
    N3["Dừng nhánh và ghi lỗi"]
    N4["Hợp lệ"]
    N5["API tồn kho"]
    N6["API đơn hàng"]
    N7["Xác minh trạng thái cuối"]
    N8["Lỗi chưa xử lý"]
    N9["Nguy cơ gọi API tiếp"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N1 --> N4
    N4 --> N5
    N5 --> N6
    N6 --> N7
    N5 --> N8
    N8 --> N9
    N9 --> N7
```

[Hình PNG · Một lỗi công cụ có thể lan xuống nhiều bước](/api/media/ai-engineering/sections/agent-engineering/assets/26-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/failure-modes-agentic/code/main.py) có tập trace tổng hợp phủ năm nhóm. Detector dựa mẫu tool call, output và lặp hành động để gắn nhãn từng trace rồi báo phân bố.

```
python3 code/main.py
```

Kết quả là dạng đơn giản của cách Phoenix gom trace theo nhóm.

## Sử dụng

Phoenix hỗ trợ gom drift production, Langfuse có session replay và annotation, còn detector riêng nhận chữ ký lỗi đặc thù miền.

## Đóng gói để dùng lại

[`outputs/skill-failure-detector.md`](/api/resources/ai-engineering/agent-engineering/failure-modes-agentic/outputs/skill-failure-detector.md) sinh detector theo miền và nối vào kho trace.

## Bài tập

1. Thêm detector khi tác nhân báo thành công nhưng trạng thái đích chưa đổi.
2. Gắn nhãn 100 trace thực từ sản phẩm của bạn. Kiểu nào nhiều nhất và chi phí sửa là bao nhiêu?
3. Đo bán kính lan truyền: một lỗi ở bước N ảnh hưởng bao nhiêu bước sau.
4. Đọc 14 kiểu lỗi MASFT. Chọn ba kiểu phù hợp sản phẩm và viết detector.
5. Gắn detector vào CI và làm build trượt nếu ít nhất 5% trace bị nhãn chọn.

## Thuật ngữ chính

| Thuật ngữ | Cách gọi | Ý nghĩa |
|---|---|---|
| MASFT | Phân loại lỗi đa tác nhân | 14 kiểu của Berkeley |
| Cascading error | Lỗi lan | Một lỗi sớm ảnh hưởng nhiều bước |
| Context loss | Quên ngữ cảnh | Mất dữ kiện hoặc ràng buộc ở lượt đầu |
| Tool misuse | Dùng sai công cụ | Sai invocation hoặc đối số |
| Success hallucination | Bịa thành công | Báo đạt dù tool lỗi, state chưa đổi |
| Scope creep | Vượt phạm vi | Làm nhiều hơn yêu cầu |
| Instruction-following deviation | Lệch hướng dẫn | Không theo chỉ dẫn có thẩm quyền |
| Sub-intention errors | Lỗi mục tiêu con | Bỏ, lặp, đảo thứ tự |

## Đọc thêm

- 14 kiểu lỗi trong ba nhóm. [Cemri et al., MASFT (arXiv:2503.13657)](https://arxiv.org/abs/2503.13657)
- Danh mục rủi ro. [Microsoft, Taxonomy of Failure Mode in Agentic AI Systems](https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/microsoft/final/en-us/microsoft-brand/documents/Taxonomy-of-Failure-Mode-in-Agentic-AI-Systems-Whitepaper.pdf)
- Gom cụm drift trong thực tế. [Arize Phoenix](https://docs.arize.com/phoenix)
- Các trường hợp mẫu đơn giản tránh được cả nhóm lỗi. [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/multi-agent-debate) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/prompt-injection-defense)
