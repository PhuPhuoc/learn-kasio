---
schema: 1
id: parallel-swarm-networks
legacyId: phase-16-multi-agent-and-swarms/09-parallel-swarm-networks
title: Kiến trúc song song, bầy tác nhân và mạng ngang hàng
order: 9
numLabel: "09"
durationMin: 75
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn, `threading`, `queue`)
prereq: Phase 16 · 05 (Supervisor), Phase 16 · 04 (Bốn thành phần).
summary: Các worker lấy việc bất đồng bộ từ bus hoặc hàng đợi rồi ghi kết quả.
  LangGraph mô tả Swarm Architecture cho môi trường động. Matrix
  (arXiv:2511.21686) biểu diễn cả luồng dữ liệu và điều khiển bằng thông điệp
  trên hàng đợi phân tán để giảm nút thắt điều phối trung tâm. Đổi lại, thứ tự
  và trace cần được xử lý rõ. Mẫu phù hợp khi có nhiều tác vụ con độc lập.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/09-parallel-swarm-networks/docs/en.md
---

## Vấn đề

Supervisor điều phối được vài worker. Khi tăng lên hàng trăm, mọi quyết định giao việc đi qua một nút. Một bước lập kế hoạch chậm có thể làm cả hệ đợi.

Trong swarm, worker chủ động lấy việc từ hàng chung. Quy tắc điều phối nằm trong cách bus phân phối và lưu công việc. Thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* có thể tăng đến khi hàng đợi thành nút thắt.

## Khái niệm

### Cấu trúc

![Worker rảnh lấy việc tiếp theo](assets/09-parallel-swarm-networks-1.png)

Worker lặp lấy việc, xử lý, ghi kết quả rồi có thể đưa việc tiếp vào hàng.

### Khi swarm phù hợp

- **Nhiều việc độc lập.** Thu dữ liệu, biến đổi hay phân loại không cần kết quả của nhau.
- **Thời lượng không đều.** Việc 100 ms chạy cùng việc 10 giây. Worker nhanh lấy mục kế ngay, giảm công dự đoán thời lượng.
- **Ưu tiên thông lượng.** Tổng thời gian hoàn tất quan trọng hơn thứ tự từng mục.

### Khi swarm dễ lỗi

- **Luồng cần thứ tự.** Bước 3 phụ thuộc đầu ra bước 2, nên phải biểu diễn phụ thuộc trước khi đưa vào hàng.
- **Việc cần kế hoạch toàn cục.** Kết quả nghiên cứu thành từng mảnh cần planner và bộ tổng hợp để thành báo cáo.
- **Debug.** Nhiều worker bất đồng bộ và thiếu log chung làm khó tái hiện lỗi.

### Matrix (arXiv:2511.21686)

Matrix truyền cả quyết định điều khiển và dữ liệu dưới dạng tin tuần tự hóa trên hàng đợi phân tán. Độ bền tin hỗ trợ phục hồi lỗi, broker ảnh hưởng khả năng mở rộng. Mô hình lập trình hỏi “tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* đăng ký chủ đề nào”, tạo mạng pub/sub để điều phối.

### Swarm trong framework đồ thị

Tài liệu LangGraph năm 2025 mô tả Swarm Architecture dùng tác nhân là node trong đồ thị có chu trình. Các node có thể được kích hoạt động theo điều kiện và việc sẵn có.

### Kiểu lỗi bỏ đói và lệch tải

Nếu worker luôn ưu tiên việc dễ hoặc ngắn, việc dài có thể đợi đến khi hàng gần trống. Có thể tăng ưu tiên theo thời gian chờ, dành worker cho việc dài và dùng back-pressure để giới hạn lượng việc nhanh đi vào hàng.

### Định tuyến theo nội dung

Có thể mở hàng đợi theo loại thông điệp để worker chuyên môn chỉ đăng ký đúng việc. Đây là lớp bus để mở rộng lên nhiều tác nhân.

![Hàng đợi dùng chung và lấy việc động](assets/09-parallel-swarm-networks.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/parallel-swarm-networks/code/main.py) tạo bốn worker thread lấy tác vụ thời lượng biến thiên từ `queue.Queue`. So xử lý tuần tự bằng một worker, phân công cố định kiểu supervisor và swarm chủ động lấy việc. Worker nhanh có thể bị rỗi khi phân công cứng đang giữ một việc chậm, còn lấy việc chung giúp san tải.

```
python3 code/main.py
```

Đầu ra in số việc trên từng worker và thời gian thực. Số việc có thể lệch nhau vì mỗi việc có thời lượng khác.

## Áp dụng

[`outputs/skill-swarm-fit.md`](/api/resources/ai-engineering/multi-agent-and-swarms/parallel-swarm-networks/outputs/skill-swarm-fit.md) chọn swarm hay supervisor dựa trên độ độc lập, biến thiên thời lượng, yêu cầu thứ tự và khả năng debug.

## Đưa vào dự án

- Dùng hàng ưu tiên tăng điểm theo tuổi để tránh bỏ đói.
- Thiết kế worker lũy đẳng vì cùng việc có thể được phát lại sau sự cố.
- Dùng Kafka, Redis Streams hoặc hàng đợi dựa trên DB khi cần lưu bền. `queue.Queue` chỉ nằm trong RAM.
- Mỗi tác vụ có trace ID gắn với log bắt đầu và kết thúc.
- Giảm tốc producer khi tốc độ vào cao hơn tốc độ xử lý.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/parallel-swarm-networks/code/main.py). Với tải có thời lượng tác vụ khác nhau, đo swarm nhanh hơn bao nhiêu so với xử lý tuần tự và so với phân công cố định.
2. Thêm biến thể dùng `queue.PriorityQueue`. Gán mức ưu tiên theo trường «mức quan trọng» của tác vụ. Quan sát xem tác vụ ưu tiên thấp có phải chờ vô hạn khi việc đến liên tục hay không.
3. Ghi cảnh báo khi worker nhanh nhất xử lý gấp ba số tác vụ của worker chậm nhất. Tín hiệu này gợi ý gì về phân phối thời lượng?
4. Đọc tóm tắt và mục 3 của Matrix. Chỉ ra một cải thiện về khả năng mở rộng và một đánh đổi về trace hoặc tính tất định.
5. Dùng các cặp `(task_type, payload)`, cho worker chỉ nhận một số loại. Chọn nguyên tắc định tuyến khi tác vụ không đồng nhất.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Swarm architecture | Tác nhân phi tập trung | Worker tự lấy việc từ hàng chung |
| Event bus | Bus chủ đề | Broker định tuyến việc theo loại hoặc nội dung |
| Starvation | Bỏ đói | Việc ưu tiên thấp đợi vì việc ưu tiên cao đến liên tục |
| Hot-spotting | Lệch tải | Một worker hoặc phân vùng nhận quá nhiều |
| Back-pressure | Giảm tốc bên phát | Báo upstream giảm sản xuất khi hàng đợi đầy |
| Idempotent worker | Worker chạy lại an toàn | Xử lý lại cùng tác vụ không nhân đôi tác động |
| Durable queue | Hàng đợi lưu bền | Tin được giữ qua lỗi nhờ đĩa hoặc bản sao |
| Matrix framework | Swarm truyền thông điệp toàn phần | Luồng điều khiển và dữ liệu đi qua hàng đợi phân tán |

## Đọc thêm

- Hỗ trợ kiến trúc bầy đàn. [LangGraph workflows and agents — Swarm Architecture](https://docs.langchain.com/oss/python/langgraph/workflows-agents)
- Bầy tác nhân truyền thông điệp phân tán. [Matrix — A Decentralized Framework for Multi-Agent Systems](https://arxiv.org/abs/2511.21686)
- Lý do hệ Research chọn mô hình giám sát. [Anthropic engineering — why supervisor not swarm in Research](https://www.anthropic.com/engineering/multi-agent-research-system)
- Mô hình actor hướng sự kiện, gần bầy đàn hơn GroupChat của v0.2. [AutoGen v0.4 actor-model docs](https://microsoft.github.io/autogen/stable/)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/role-specialization) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/group-chat-speaker-selection)
