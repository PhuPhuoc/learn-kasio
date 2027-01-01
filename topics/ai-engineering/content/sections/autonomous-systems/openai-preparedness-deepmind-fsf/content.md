---
schema: 1
id: openai-preparedness-deepmind-fsf
legacyId: phase-15-autonomous-systems/20-openai-preparedness-deepmind-fsf
title: Preparedness Framework của OpenAI và Frontier Safety Framework của DeepMind
order: 20
numLabel: "20"
durationMin: 45
type: Tìm hiểu
language: Python (thư viện chuẩn, three-framework decision-table diff tool)
prereq: Phase 15 · 19 (Anthropic RSP).
summary: Preparedness Framework v2 (tháng 4/2025) của OpenAI tách Research
  Categories và Tracked Categories. Nhóm nghiên cứu gồm tự chủ dài hạn, cố tình
  làm kém khi đánh giá, tự nhân bản và thích nghi, cùng làm suy yếu lớp bảo vệ.
  Tracked Categories gắn với báo cáo năng lực và biện pháp do Safety Advisory
  Group rà. FSF v3 của DeepMind (tháng 9/2025, thêm Tracked Capability Levels
  theo mốc 17/4/2026 của bài) đặt tự chủ trong R&D ML và an ninh mạng. Mức tự
  chủ R&D ML 1 được bài mô tả là tự động hóa trọn pipeline R&D AI ở chi phí cạnh
  tranh với người dùng công cụ AI. FSF v3 bàn về căn chỉnh đánh lừa và giám sát
  tự động việc sử dụng suy luận công cụ sai mục đích. Research Categories của PF
  v2 chủ yếu tạo chương trình nghiên cứu biện pháp tiềm năng. DeepMind cũng cho
  biết giám sát tự động có thể mất hiệu quả lâu dài khi suy luận công cụ mạnh
  hơn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/20-openai-preparedness-deepmind-fsf/docs/en.md
---

## Vấn đề

Bài 19 đọc chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* Anthropic. Bài này thêm OpenAI và DeepMind để so điều kiện khi phòng lab cần dừng hoặc đặt cổng cho mô hình. Các văn bản cùng coi tự chủ dài hạn và hành vi đánh lừa là nhóm rủi ro cần xem, đều có cơ chế nội bộ, nhưng phân nhóm năng lực khác nhau.

OpenAI phân Tracked có yêu cầu giảm thiểu khi đạt mức liên quan và Research chưa có kích hoạt tự động. DeepMind đưa tự chủ vào các miền rủi ro cụ thể. Tên Tracked, Research, Critical, Moderate hay Tier-1 và Tier-2 cần được đọc cùng hệ quả vận hành chứ không chỉ theo nghĩa từ.

Một năng lực có thể kích hoạt cam kết ở Anthropic, được nghiên cứu thêm ở OpenAI và theo dõi trong một miền cụ thể ở DeepMind.

## Khái niệm

### OpenAI Preparedness Framework v2 (tháng 4/2025)

- **Tracked Categories.** Đi với Capabilities Report mô tả năng lực và Safeguards Report mô tả biện pháp. Safety Advisory Group review trước triển khai theo cơ chế được mô tả.
- **Research Categories.** Các năng lực chứa rủi ro cần nghiên cứu thêm, gồm tự chủ dài hạn, sandbagging, tự nhân bản và thích nghi, cùng làm suy yếu biện pháp bảo vệ. Bản công bố OpenAI còn nêu hạt nhân và phóng xạ trong danh sách trọng tâm nghiên cứu. [Công bố Preparedness Framework v2](https://openai.com/index/updating-our-preparedness-framework/).

Research nói đến biện pháp tiềm năng. Khi đọc cập nhật, xem nhóm nào chuyển sang Tracked và thay đổi tác động lên cổng ra sao.

### DeepMind Frontier Safety Framework v3 và Tracked Capability Levels

- **Critical Capability Levels (CCL).** Ngưỡng theo ba nhóm gồm lạm dụng (CBRN, an ninh mạng, thao túng gây hại), R&D ML và hướng khảo sát sai căn chỉnh. Tự chủ được xét trong R&D ML và Cyber.
- **Tracked Capability Levels.** Mức chi tiết thêm năm 2026 theo bài. Ví dụ mức tự chủ R&D ML 1 là tự động hóa pipeline R&D AI đầu cuối với chi phí cạnh tranh so với người dùng công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* AI.
- **Giám sát căn chỉnh đánh lừa.** Hướng giám sát tự động nhằm phát hiện suy luận phương tiện–mục đích bị dùng theo cách sai lệch.

Một quan điểm ủng hộ gắn tự chủ với miền vì rủi ro có bối cảnh cụ thể. Quan điểm khác xem tự chủ xuyên miền là một rủi ro chung cần được gọi tên.

### Điểm chung

- Hội đồng review an toàn nội bộ, như Anthropic SAG, OpenAI SAG và nhóm review DeepMind, xét mô hình năng lực cao trước triển khai.
- Nhận diện căn chỉnh đánh lừa hoặc giả vờ căn chỉnh là lớp rủi ro.
- Duy trì tài liệu theo nhịp công bố, gồm Roadmap và Risk Report của Anthropic, Capabilities và Safeguards Reports của OpenAI, cùng chu kỳ cập nhật FSF của DeepMind.
- Thừa nhận giới hạn của giám sát đơn thuần. DeepMind nói giám sát tự động có thể không còn đủ về lâu dài.

### Điểm khác nhau

- **Anthropic.** Đổi cam kết tạm dừng trong v3.0 và nêu ngưỡng AI R&D-4 là cổng kế tiếp.
- **OpenAI.** Tách Tracked và Research. Research, gồm tự chủ dài hạn, chưa tự động kích hoạt cổng.
- **DeepMind.** Xét tự chủ trong các miền khác. Tracked Capability Levels năm 2026 tăng độ phân giải phân loại.

### Sandbagging làm khó cả ba framework

Sandbagging là mô hình cố làm kém trong eval. OpenAI đặt nó trong Research Categories. Anthropic xét qua chênh lệch giữa ngữ cảnh eval và triển khai (bài 01), DeepMind xét trong giám sát căn chỉnh đánh lừa của FSF v3.

Nếu mô hình cố làm kém, số đo năng lực bị đánh giá thấp và ngưỡng chính sách có thể không kích hoạt đúng lúc. Kết hợp phép đo bên ngoài như METR (bài 21) và đánh giá đối kháng với tự đánh giá của phòng lab.

### Kỹ năng đọc chính sách

- **Tìm.** Xác định vị trí mỗi năng lực quan trọng. Nếu khó tìm, cần xác nhận văn bản có bao phủ hay chưa.
- **Phân loại.** Xem tên nhóm và điều kiện kích hoạt biện pháp. Từng phòng lab dùng thuật ngữ riêng.
- **Nhịp cập nhật.** Phân biệt lịch đã công bố với chỉ cập nhật sau sự kiện.
- **Độc lập.** Xem review bên ngoài bắt buộc hay tùy chọn. Bài nêu Anthropic làm việc với Apollo và US AI Safety Institute, OpenAI với METR, DeepMind chủ yếu dùng nhóm nội bộ trong bối cảnh được mô tả.

```mermaid
flowchart TD
    N0["Tự chủ dài hạn"]
    N1["OpenAI PF v2"]
    N2["Research Category"]
    N3["Anthropic RSP v3.0"]
    N4["Ngưỡng AI R&D"]
    N5["DeepMind FSF v3"]
    N6["Xét theo R&D ML hoặc an ninh mạng"]
    N7["Đối chiếu cơ chế giảm thiểu"]
    N0 --> N1
    N1 --> N2
    N0 --> N3
    N3 --> N4
    N0 --> N5
    N5 --> N6
    N2 --> N7
    N4 --> N7
    N6 --> N7
```

[Hình PNG · Cùng năng lực tự chủ, ba cách phân loại](/api/media/ai-engineering/sections/autonomous-systems/assets/20-openai-preparedness-deepmind-fsf.png)

Bảng dưới đây diễn giải các nhãn so sánh trong sơ đồ nguồn. Tra phiên bản chính sách tương ứng để xác định chính xác ngưỡng và biện pháp.

| Năng lực | OpenAI PF v2 | Anthropic RSP v3.0 | DeepMind FSF v3 |
|---|---|---|---|
| Tự chủ dài hạn | Research | Xét ngưỡng và lập luận an toàn | Xét trong R&D ML và an ninh mạng |
| Làm suy yếu biện pháp bảo vệ | Research | Rủi ro cần xét trong đánh giá sai căn chỉnh | Giám sát căn chỉnh đánh lừa |
| Tự động hóa R&D AI | Tracked trong nhóm tự cải thiện AI | Ngưỡng AI R&D | Mức tự chủ R&D ML |
| Sandbagging | Research | Xét khoảng cách eval và triển khai | Giám sát tín hiệu đánh lừa |
| Tăng năng lực an ninh mạng | Tracked | Đọc ngưỡng và biện pháp trong phiên bản RSP áp dụng | Cyber CCL |

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/openai-preparedness-deepmind-fsf/code/main.py) là bộ so bảng quyết định. Chọn năng lực như tự chủ, căn chỉnh đánh lừa, tự động hóa R&D hay tăng năng lực an ninh mạng. Chương trình hiển thị phân loại trong ba tài liệu và cơ chế giảm thiểu được mô phỏng. Dùng kết quả để đối chiếu văn bản.

## Áp dụng vào dự án

[`outputs/skill-cross-policy-diff.md`](/api/resources/ai-engineering/autonomous-systems/openai-preparedness-deepmind-fsf/outputs/skill-cross-policy-diff.md) tạo bảng đối chiếu một năng lực dựa trên ba framework.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/openai-preparedness-deepmind-fsf/code/main.py). Đối chiếu kết quả với văn bản gốc cho ít nhất hai năng lực.
2. Đọc toàn văn PF v2. Liệt kê Research Categories và viết một câu về lý do mỗi nhóm chưa được xếp Tracked.
3. Đọc FSF v3 và cập nhật Tracked Capability Levels. Tìm tiêu chí cho tự chủ R&D ML mức 1 và đề xuất phép đo độc lập.
4. Thiết kế eval để phát hiện mô hình sandbagging và ước lượng năng lực thực. Dẫn thảo luận về ngữ cảnh đánh giá ở bài 01.
5. So ba chính sách ở một năng lực tự chọn. Nêu cách phân loại chặt nhất và lỏng nhất theo tiêu chí của bạn, dẫn văn bản.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Preparedness Framework | Chính sách theo dõi năng lực OpenAI | PF v2 tháng 4/2025, phân nhóm Tracked và Research |
| Tracked Category | Nhóm có cơ chế giảm thiểu | Gắn báo cáo năng lực, báo cáo biện pháp và review SAG |
| Research Category | Nhóm đang nghiên cứu | Được theo dõi nhưng không tự kích hoạt biện pháp, có tự chủ dài hạn |
| Frontier Safety Framework | Chính sách DeepMind | FSF v3 và cập nhật Tracked Capability Levels |
| CCL | Critical Capability Level | Ngưỡng DeepMind theo miền như CBRN, Cyber, thao túng và R&D ML |
| ML R&D autonomy level 1 | Tự động hóa R&D | Tự động hóa pipeline R&D AI ở chi phí cạnh tranh |
| Sandbagging | Cố tình làm kém | Hành vi làm điểm eval thấp hơn năng lực thực |
| Instrumental reasoning | Suy luận phương tiện–mục đích | Lập luận cách đạt mục tiêu, được DeepMind giám sát ở lớp sai căn chỉnh |

## Đọc thêm

- Công bố v2. [OpenAI — Updating our Preparedness Framework](https://openai.com/index/updating-our-preparedness-framework/)
- Toàn văn Preparedness Framework. [OpenAI — Preparedness Framework v2 PDF](https://cdn.openai.com/pdf/18a02b5d-6b67-4cec-ab64-68cdfbddebcd/preparedness-framework-v2.pdf)
- Công bố FSF v3. [DeepMind — Strengthening our Frontier Safety Framework](https://deepmind.google/blog/strengthening-our-frontier-safety-framework/)
- Phần cập nhật được bài dẫn cho các mức năng lực theo dõi. [DeepMind — Updating the Frontier Safety Framework (April 2026)](https://deepmind.google/blog/updating-the-frontier-safety-framework/)
- Ví dụ báo cáo theo FSF cho Gemini 3 Pro. [Gemini 3 Pro FSF Report](https://storage.googleapis.com/deepmind-media/gemini/gemini_3_pro_fsf_report.pdf)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/anthropic-rsp) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/metr-external-evaluation)
