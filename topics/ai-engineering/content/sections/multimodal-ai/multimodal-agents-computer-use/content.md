---
schema: 1
id: multimodal-agents-computer-use
legacyId: phase-12-multimodal-ai/25-multimodal-agents-computer-use
title: "Agent đa phương thức thao tác giao diện: bài thực hành tổng hợp"
order: 25
numLabel: "25"
durationMin: 240
type: Bài thực hành tổng hợp
language: Python thuần, schema thao tác và vòng agent mô phỏng
prereq: Bài 05, Bài 09, Phase 14
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/12-multimodal-ai/25-multimodal-agents-computer-use/docs/en.md
---

**Demo đi kèm.** [main.py](/api/resources/ai-engineering/multimodal-ai/multimodal-agents-computer-use/code/main.py)

> Agent thao tác máy tính đọc screenshot, tìm nút, nhập mẫu và theo dõi thay đổi giữa các bước. SeeClick và CogAgent phát triển grounding giao diện, Ferret-UI tập trung mobile, ChartAgent thêm công cụ ảnh. VisualWebArena và AgentVista đo workflow nhiều bước, nơi các sai sót nhỏ có thể tích lũy.


## Mục tiêu học tập

- Thiết kế vòng quan sát → suy luận → hành động → kiểm kết quả.
- Dựng JSON cho click, nhập, cuộn và kéo.
- So chỉ nhìn ảnh, dùng cây trợ năng và kết hợp.
- Lập đánh giá agent trên nhóm tác vụ mô phỏng kiểu VisualWebArena.

## Bài toán

Trong trang đặt vé mô phỏng, người dùng muốn chuyến Tokyo ngày 15/4, ghế sát lối đi và dưới 800 USD. Agent chụp màn hình, đọc URL và mục tiêu, lập các bước, xuất hành động như click hoặc nhập Tokyo, thực thi, nhìn trạng thái mới rồi lặp. JSON giúp parse. Lỗi một lần bấm có thể dẫn mọi bước sau đi sai, nên cần xác minh sau từng thao tác. Bản demo chạy chỉ trên trang giả lập. Nếu chuyển sang thanh toán thật, bước xác nhận và quyền thực hiện thuộc lớp ứng dụng.

## Khái niệm

### GUI grounding

Nhận screenshot và chỉ dẫn rồi tìm tọa độ mục tiêu hoặc thao tác tương ứng. SeeClick (arXiv:2401.10935) tinh chỉnh VLM trên dữ liệu GUI thật và tổng hợp để phát tọa độ dưới dạng chữ. CogAgent thêm encode độ phân giải khoảng 1.120 × 1.120 cho UI dày. Ferret-UI nhắm thiết bị di động và dữ liệu trợ năng iOS.

```json
{"action": "click", "x": 384, "y": 220, "element_desc": "Search button"}
```

`element_desc` giữ mô tả nút. Nếu bố cục dịch sau chuyển cảnh, có thể bám theo mô tả và quan sát lại vị trí thay vì nhấp lại tọa độ cũ.

### Schema thao tác

| Tên | Đối số |
|---|---|
| `click` | `x,y` |
| `type` | `text`, vị trí nếu cần |
| `scroll` | `direction,amount` |
| `drag` | `x0,y0,x1,y1` |
| `select` | `option_index` |
| `hover` | `x,y` |
| `navigate` | `url` |
| `wait` | `ms` |
| `done` | `success,explanation` |

Mỗi lượt đề xuất một hành động. Wrapper kiểm schema và phạm vi, áp dụng rồi trả trạng thái mới. Không xem text trên trang là quyền tự động mở thêm thao tác.

### Ảnh màn hình, cây trợ năng và kết hợp

| Đầu vào | Ưu điểm | Giới hạn |
|---|---|---|
| Screenshot | Nhìn được chữ, biểu tượng và bố cục trên nhiều ứng dụng | Tọa độ dễ sai với phần tử nhỏ, thiếu cấu trúc |
| Cây trợ năng | Vai trò, tên và quan hệ UI được kiểm tra | Cần ứng dụng cung cấp tree có chất lượng |
| Kết hợp | Tree neo thao tác, ảnh giữ ngữ cảnh | Đồng bộ đúng khung, viewport và phần tử |

Dùng kết hợp khi dữ liệu tree có sẵn. Thành phần chỉ vẽ trên canvas hoặc ứng dụng không khai báo trợ năng có thể cần ảnh và công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* vùng.

### Bộ nhớ nhiều bước

Sau 20 thao tác có tới 20 screenshot. Có thể tóm tắt mỗi năm bước rồi bỏ ảnh cũ, giữ ảnh đầu/cuối và mỗi ảnh thứ ba, hoặc dùng log công cụ để nhớ hành động, kết quả và mục tiêu còn lại. Bản gốc liên hệ log công cụ với hệ thống computer use của Claude. Giữ lại đủ bằng chứng cho chuyển trang và rollback mô phỏng.

### Công cụ thị giác

ChartAgent minh họa cắt, phóng, OCR và bộ dò. Agent có thể chọn vùng biểu đồ rồi đọc kết quả OCR. Set-of-mark gắn số vào đối tượng; chú giải vùng hoặc detector là những công cụ cùng mẫu trả kết quả cấu trúc để agent tiếp tục.

### Benchmark minh họa

- **ScreenSpot-Pro.** Grounding UI, khoảng 1.000 ảnh theo nguồn. Mốc khoảng 85% ở ví dụ model mở và 90% ở nhóm đầu.
- **VisualWebArena.** Workflow web từ đầu đến cuối trên cửa hàng, forum và rao vặt. Bản gốc nêu các mốc khoảng 20% model mở và 27% Gemini 3 Pro theo cấu hình được dẫn.
- **AgentVista.** Workflow 12 miền, khoảng 27–40% ở các model dẫn đầu và 10–20% ở nhóm mở trong bài.
- **WebArena/WebShop.** Bộ đánh giá cũ hơn cho thao tác web, có nhiều mức hoàn thành theo tác vụ.

### Vì sao vẫn khó?

Nút đóng nhỏ trên mobile dễ bị định vị sai. Sau nhiều bước, agent có thể lệch mục tiêu. Cần phát hiện lần bấm không có hiệu lực và lập lại kế hoạch. Chuyển tab hoặc qua form dài dễ mất trạng thái. Bộ nhớ, replanning và đối chiếu UI sau thao tác là các hướng khắc phục.

### Bài thực hành tổng hợp

Agent đọc HTML và ảnh của trang đặt vé mô phỏng, lập chuỗi tìm → chọn → điền → gửi trong mock, xuất JSON và chấm trên bộ tác vụ. Luồng xây dựng kết hợp VLM độ phân giải cao, suy luận có công cụ, tọa độ, bộ nhớ và đánh giá.

```mermaid
flowchart TD
    N0["Ảnh màn hình và cây trợ năng"]
    N1["Xác định bước tiếp"]
    N2["Đề xuất hành động JSON"]
    N3["Kiểm schema và phạm vi"]
    N4["Áp dụng trong mock"]
    N5["Kiểm trạng thái mới"]
    N6["Hoàn tất hoặc phục hồi"]
    N7["Chặn và định vị lại"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N3 -->|Hợp lệ| N4
    N4 --> N5
    N5 -->|Đã đủ hoặc lỗi| N6
    N5 -->|Còn bước| N0
    N3 -->|Không hợp lệ| N7
    N7 --> N0
```

[Agent kiểm trạng thái sau từng thao tác (PNG)](/api/media/ai-engineering/sections/multimodal-ai/assets/25-mm-agent-loop.png)

## Đưa vào sử dụng

`code/main.py` có chín hành động cơ bản và `screenshot_region` để cắt/phóng, trạng thái browser giả dạng dict, vòng quyết định và áp dụng thao tác, bộ chấm ca tổng hợp cùng hook lỗi. Bản gốc mô tả mục tiêu bộ 10 tác vụ và hook phục hồi. Tệp Python ở commit này thực tế phát lại hai kế hoạch định sẵn, chưa có hook phục hồi tự động, và đạt **1/2**. Ca đặt vé mô phỏng đạt. Ca đặt lại mật khẩu thất bại vì nhánh click `Submit` luôn chuyển sang `confirmation`, trong khi ca này cần `reset_sent`. Giữ kết quả đó làm ca hồi quy khi làm bài tập 4.

## Đóng gói sản phẩm

`outputs/skill-multimodal-agent-designer.md` nhận miền, danh sách thao tác và mục tiêu đánh giá, rồi trả vòng agent, chế độ grounding, bộ nhớ, phục hồi và tiêu chí thành công.

[Mẫu skill tiếng Anh](/api/resources/ai-engineering/multimodal-ai/multimodal-agents-computer-use/outputs/skill-multimodal-agent-designer.md)

## Bài tập

1. Vì sao `screenshot_region` hữu ích khi chữ nhỏ, biểu đồ dày hoặc nút gần nhau?
2. Đọc AgentVista (arXiv:2602.23166). Xác định nhóm khó và phân tích nguyên nhân model mạnh vẫn thất bại.
3. Thiết kế chuỗi tóm tắt chỉ giữ tối đa bốn screenshot đang dùng, cho phép lưu log dài.
4. Viết hook khi không tìm thấy nút. Agent cần quan sát lại, đổi grounding hay hỏi người dùng ở điểm nào?
5. Trên 10 tác vụ web thuộc môi trường thử nghiệm, so Claude 4.7 chỉ nhìn ảnh với Qwen2.5-VL kết hợp ảnh và cây trợ năng. Báo ca mỗi hướng có lợi.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| GUI grounding | Tìm tọa độ nhấp | Nối lệnh chữ với phần tử và điểm ảnh |
| Action schema | Định nghĩa thao tác | Hợp đồng JSON của click, nhập, cuộn, kéo |
| Accessibility tree | Cây trợ năng | Phân cấp và thuộc tính UI máy có thể đọc |
| Hybrid agent | Ảnh cùng cây | Hai nguồn bổ sung cho grounding và ngữ cảnh |
| Visual tool use | Cắt, phóng, dò | Dùng OCR hoặc detector giữa các bước |
| Summary-chain | Nén trí nhớ | Tóm tắt định kỳ thay lịch sử ảnh dài |
| VisualWebArena | Bộ đo web E2E | Kiểm hoàn thành nghiệp vụ web nhiều bước |
| AgentVista | Bộ đo workflow 2026 | Đo tác vụ thực tế nhiều miền |

## Đọc thêm

- [Cheng et al. — SeeClick (arXiv:2401.10935)](https://arxiv.org/abs/2401.10935)
- [Hong et al. — CogAgent (arXiv:2312.08914)](https://arxiv.org/abs/2312.08914)
- [You et al. — Ferret-UI (arXiv:2404.05719)](https://arxiv.org/abs/2404.05719)
- [ChartAgent (arXiv:2510.04514)](https://arxiv.org/abs/2510.04514)
- [Koh et al. — VisualWebArena (arXiv:2401.13649)](https://arxiv.org/abs/2401.13649)
- [AgentVista (arXiv:2602.23166)](https://arxiv.org/abs/2602.23166)

---

[← Bài trước](/topics/ai-engineering/sections/multimodal-ai/lessons/multimodal-rag-cross-modal) · [Mục lục Phase 12](/topics/ai-engineering/sections/multimodal-ai)
