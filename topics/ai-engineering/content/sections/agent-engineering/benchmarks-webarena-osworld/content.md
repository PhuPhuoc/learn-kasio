---
schema: 1
id: benchmarks-webarena-osworld
legacyId: phase-14-agent-engineering/20-benchmarks-webarena-osworld
title: "Benchmark tác nhân điều khiển giao diện: WebArena và OSWorld"
order: 20
numLabel: "20"
durationMin: 60
type: Tìm hiểu
language: Python (thư viện chuẩn)
prereq: Bài 19, Phase 14.
summary: WebArena đánh giá tác nhân web trên bốn ứng dụng tự host. OSWorld kiểm
  các việc desktop trên Ubuntu, Windows và macOS. Khi ra mắt năm 2023–2024, cả
  hai cho thấy khoảng cách lớn với con người. Bài này tập trung vào các kiểu lỗi
  vẫn còn.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/14-agent-engineering/20-benchmarks-webarena-osworld/docs/en.md
---

## Mục tiêu học tập

- Mô tả bốn ứng dụng WebArena và vì sao chấm theo trạng thái thực thi.
- Giải thích vì sao OSWorld lấy screenshot thay dữ liệu qua API trợ năng.
- Phân biệt lỗi định vị giao diện và thiếu kiến thức thao tác.
- Trình bày phần bổ sung của OSWorld-G và OSWorld-Human.

## Vấn đề

Gọi tool đa năng chưa đủ để hoàn tất thanh toán qua chuỗi khoảng 20 lần click hoặc cấu hình Linux bằng chuột và bàn phím. WebArena và OSWorld đánh giá những thao tác như vậy.

## Khái niệm

### WebArena của Zhou và cộng sự

Có 812 tác vụ dài trên bốn app tự host: mua sắm, diễn đàn, công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* phát triển kiểu GitLab và CMS doanh nghiệp. Kèm bản đồ, máy tính và giấy nháp. Evaluator kiểu Gym kiểm kết quả thực như đơn hàng đã đặt hay issue đã đóng. Khi ra mắt, tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* GPT-4 tốt nhất đạt 14,41% so với 78,24% ở người. Ghim phiên bản app giúp tái hiện bài đánh giá.

### Các phần mở rộng

VisualWebArena yêu cầu hiểu hình ảnh, lấy screenshot làm quan sát. TheAgentCompany (tháng 12/2024) thêm terminal và coding, hướng tới môi trường làm việc từ xa.

### OSWorld của Xie và cộng sự

Có 369 tác vụ dùng ứng dụng thật trên Ubuntu, Windows và macOS. Tác nhân điều khiển bàn phím và chuột tự do, quan sát qua ảnh 1920×1080. Khi ra mắt, mô hình tốt nhất đạt 12,24%, so với 72,36% ở người.

### Hai kiểu lỗi chính

1. **GUI grounding:** Ánh xạ pixel với đúng nút, vùng nhập hoặc cửa sổ trong ảnh toàn màn hình.
2. **Kiến thức thao tác:** Biết cài đặt ở menu, phím tắt hay preference pane nào, kể cả các thao tác hiếm.

### Các bộ tiếp theo

- **OSWorld-G:** 564 mẫu chỉ đo grounding và tập Jedi để huấn luyện. Cho phép tách định vị khỏi lập kế hoạch.
- **OSWorld-Human:** Quỹ đạo hành động chuẩn được người biên soạn. Tác nhân tốt vẫn dùng gấp 1,4–2,7 lần số bước cần thiết trong phép đo.

### Ý nghĩa

Claude computer use, OpenAI CUA và Gemini 2.5 Computer Use ở bài 21 nhắm tới workload kiểu WebArena/OSWorld. Benchmark cho biết kiểu tác vụ cần kiểm khi đưa mô hình vào môi trường thực.

### Những cách đánh giá dễ sai

- Agent dùng DOM hoặc API trợ năng ở bài yêu cầu screenshot không đo cùng khó khăn grounding.
- Chỉ đo thành công sẽ bỏ qua số bước thừa mà OSWorld-Human chỉ ra.
- Nâng app tự host đã ghim mà không kiểm lại dữ liệu sẽ làm số điểm khó so sánh.

```mermaid
flowchart TD
    N0["Tác vụ + môi trường ghim"]
    N1["Tác nhân"]
    N2["Hành động đã ghi"]
    N3["Quỹ đạo chuẩn"]
    N4["Kiểm trạng thái cuối"]
    N5["Thành công"]
    N6["So số bước"]
    N7["Hiệu suất"]
    N8["Rà điểm định vị sai"]
    N0 --> N1
    N1 --> N2
    N0 --> N3
    N2 --> N4
    N4 --> N5
    N2 --> N6
    N3 --> N6
    N6 --> N7
    N2 --> N8
```

[Hình PNG · Tách thành công, định vị và hiệu suất hành động](/api/media/ai-engineering/sections/agent-engineering/assets/20-00.png)

## Xây dựng

[`code/main.py`](/api/resources/ai-engineering/agent-engineering/benchmarks-webarena-osworld/code/main.py) mô phỏng app mua sắm qua `list_items`, `add_to_cart` và `checkout`, có ba tác vụ với quỹ đạo chuẩn. Evaluator kiểm trạng thái cuối và tỉ số bước giữa agent và chuẩn.

```
python3 code/main.py
```

Đầu ra có thành công và hiệu suất quỹ đạo theo từng tác vụ.

## Sử dụng

Chạy WebArena Verified trên cụm nội bộ, OSWorld trên các VM desktop và kiểm tác nhân computer-use theo giao diện ảnh. Với luồng sản phẩm riêng, chụp quỹ đạo chuẩn cho khoảng 20 tác vụ chính rồi chạy định kỳ.

## Đóng gói để dùng lại

[`outputs/skill-web-desktop-harness.md`](/api/resources/ai-engineering/agent-engineering/benchmarks-webarena-osworld/outputs/skill-web-desktop-harness.md) dựng harness web/desktop với chấm theo thực thi và hiệu suất quỹ đạo.

## Bài tập

1. Thêm forum vào harness, viết ba tác vụ và quỹ đạo chuẩn.
2. Báo hiệu suất theo tác vụ. Tác nhân mẫu dùng 1×, 2× hay 3× số bước chuẩn?
3. Thêm tool gây nhiễu mà quỹ đạo chuẩn không dùng, xem tác nhân theo kịch bản có chọn nhầm.
4. Đọc OSWorld-G, thiết kế cách tách lỗi grounding khỏi lỗi planning trong eval của bạn.
5. Đọc README app WebArena và nêu tác động khi nâng một phiên bản app đã ghim.

## Thuật ngữ chính

| Thuật ngữ | Tên ngắn | Ý nghĩa |
|---|---|---|
| WebArena | Benchmark web | 812 tác vụ, bốn app tự host và đánh giá kiểu Gym |
| VisualWebArena | WebArena trực quan | Công việc cần hiểu screenshot |
| OSWorld | Benchmark desktop | 369 tác vụ trên các OS thật |
| GUI grounding | Từ pixel tới phần tử | Định vị UI trong ảnh |
| Operational knowledge | Kiến thức OS | Menu, shortcut và cài đặt |
| OSWorld-G | Bộ grounding | 564 mẫu và tập huấn luyện |
| OSWorld-Human | Quỹ đạo chuẩn | Chuỗi của chuyên gia để so hiệu suất |
| Trajectory efficiency | Bước so với chuẩn | Số bước agent chia số bước người cần |

## Đọc thêm

- Benchmark web gồm bốn ứng dụng. [Zhou et al., WebArena (arXiv:2307.13854)](https://arxiv.org/abs/2307.13854)
- Benchmark desktop qua nhiều hệ điều hành. [Xie et al., OSWorld (arXiv:2404.07972)](https://arxiv.org/abs/2404.07972)
- Năng lực Claude theo dạng bài benchmark. [Anthropic, Introducing computer use](https://www.anthropic.com/news/3-5-models-and-computer-use)
- Số liệu OSWorld và WebArena. [OpenAI, Computer-Using Agent](https://openai.com/index/computer-using-agent/)

---

[← Bài trước](/topics/ai-engineering/sections/agent-engineering/lessons/benchmarks-swebench-gaia) · [Mục lục Phase 14](/topics/ai-engineering/sections/agent-engineering) · [Bài sau →](/topics/ai-engineering/sections/agent-engineering/lessons/computer-use-agents)
