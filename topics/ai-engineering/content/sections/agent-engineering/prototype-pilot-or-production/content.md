---
schema: 1
id: prototype-pilot-or-production
legacyId: phase-14-agent-engineering/53-prototype-pilot-or-production
title: Chủ động chọn prototype, pilot hay production
order: 53
numLabel: "53"
durationMin: 70
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 14 · 50–52.
summary: Mỗi giai đoạn trả lời một câu hỏi học khác nhau. Chọn môi trường đủ trả
  lời điều chưa biết hiện tại với hậu quả thấp nhất.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/53-prototype-pilot-or-production/docs/en.md
---

## Mục tiêu học tập

- Chọn giai đoạn theo điều chưa biết, người tham gia, dữ liệu, hậu quả và mức sẵn sàng.
- Xác định kiểm soát và tiêu chí thoát riêng theo giai đoạn.
- Ngăn prototype âm thầm trở thành hệ thống production.
- Chỉ mở quyền thực khi bằng chứng và khả năng vận hành đủ.

## Ba câu hỏi

| Giai đoạn | Câu hỏi chính |
|---|---|
| Prototype | Cơ chế này có tạo được bằng chứng cần thiết không? |
| Pilot | Nó có hoạt động an toàn với nhóm thật có giới hạn và điều kiện thật không? |
| Production | Tổ chức có thể chịu trách nhiệm liên tục với mức tin cậy và rủi ro đã cam kết không? |

Prototype có thể hoàn thiện về kỹ thuật nhưng vẫn được thiết kế để bỏ. Pilot có thể dùng dữ liệu production với đối tượng và thẩm quyền có biên. Production bắt đầu khi tổ chức nhận trách nhiệm duy trì.

## Prototype

Dùng khi điều chưa biết có thể giải quyết chưa cần người dùng hoặc dữ liệu thật. Giữ prototype dễ bỏ, cô lập, hẹp về hành vi, rõ câu hỏi học và trung thực về mức bảo đảm vận hành. Chờ bằng chứng cho giai đoạn sau trước khi tối ưu kiến trúc.

## Pilot

Dùng khi câu hỏi cần hành vi thật, dữ liệu thực tế hoặc workflow thật và mức hậu quả hay sẵn sàng chưa phù hợp phát hành rộng. Cần nhóm tham gia cụ thể, người sở hữu, thời hạn và quyền có biên, audit và rollback, ngưỡng kết quả và rào chắn *(chú thích: lớp giới hạn để mô hình không vượt phạm vi (guardrail))*, cùng tiêu chí mở rộng, sửa hoặc dừng.

## Production

Triển khai production đi cùng các trách nhiệm sau.

- Mục tiêu mức dịch vụ.
- Lịch trực và người phụ trách sự cố.
- Review bảo mật và quyền riêng tư.
- Kiểm soát chi phí và công suất.
- Rollback và phục hồi.
- Giám sát liên tục.
- Kế hoạch ngừng sử dụng.

```mermaid
flowchart TD
    N0["Điều chưa biết"]
    N1["Cần người dùng hoặc dữ liệu thật?"]
    N2["Thử được ngoại tuyến"]
    N3["Prototype"]
    N4["Cần điều kiện thật"]
    N5["Đã giới hạn hậu quả và sẵn sàng vận hành?"]
    N6["Chưa đủ sẵn sàng"]
    N7["Pilot"]
    N8["Đủ sẵn sàng"]
    N9["Production"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N1 --> N4
    N4 --> N5
    N5 --> N6
    N6 --> N7
    N5 --> N8
    N8 --> N9
```

[Hình PNG · Chọn prototype, pilot hay production theo bằng chứng](/api/media/ai-engineering/sections/agent-engineering/assets/53-00.png)

## Trượt ranh giới giai đoạn

Prototype trở nên rủi ro khi có thêm người dùng, dữ liệu hoặc quyền mà chưa có người chịu trách nhiệm. Đánh dấu biên prototype và pilot trong cấu hình, kiểm soát truy cập, telemetry và tài liệu. Hệ thống phải cung cấp bằng chứng quan sát được về giai đoạn đang chạy.

## Thực hành xây dựng

Lab chọn giai đoạn từ ngữ cảnh quyết định, trả các kiểm soát bắt buộc và ghi [`outputs/stage-decisions.json`](/api/resources/ai-engineering/agent-engineering/prototype-pilot-or-production/outputs/stage-decisions.json).

```bash
python3 code/main.py
python3 -m unittest discover code/tests -v
```

Đổi ví dụ pilot sang hậu quả thấp và sẵn sàng vận hành. Giải thích bằng chứng bổ sung nào sẽ biện minh cho production.

## Bài tập

1. Phân loại ba dự án theo giai đoạn học của chúng.
2. Viết tiêu chí kết thúc pilot có quyết định dừng.
3. Thêm kiểm soát kỹ thuật ngăn prototype truy cập dữ liệu production.
4. Chỉ ra trách nhiệm vận hành đầu tiên đánh dấu hệ thống chuyển sang production.
5. Thiết kế bản ghi bằng chứng rollback cho pilot có biên.

## Đọc thêm

- Barry Boehm ghép mức cam kết của mỗi vòng với rủi ro đã giải quyết.
- Fagerholm và cộng sự mô tả điều kiện kỹ thuật và tổ chức để thử nghiệm liên tục.

- [Barry Boehm, A Spiral Model of Software Development and Enhancement](https://dl.acm.org/doi/10.1145/12944.12948)
- [Fagerholm et al., Building Blocks for Continuous Experimentation](https://doi.org/10.1145/2601248.2601276)

## Artifact lưu lại

Giữ [`outputs/stage-decisions.json`](/api/resources/ai-engineering/agent-engineering/prototype-pilot-or-production/outputs/stage-decisions.json) để ghi lý do chọn từng giai đoạn và kiểm soát cần có trước giai đoạn sau.

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/design-success-metrics) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/build-the-feedback-ratchet)
