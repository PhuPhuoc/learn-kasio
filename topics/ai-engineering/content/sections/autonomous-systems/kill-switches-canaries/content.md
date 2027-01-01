---
schema: 1
id: kill-switches-canaries
legacyId: phase-15-autonomous-systems/14-kill-switches-canaries
title: Công tắc dừng, ngắt mạch và canary token
order: 14
numLabel: "14"
durationMin: 60
type: Tìm hiểu
language: "Python (thư viện chuẩn, three-detector simulator: kill switch,
  circuit breaker, canary)"
prereq: Phase 15 · 13 (Điều tiết chi phí), Phase 15 · 10 (Chế độ quyền).
summary: Công tắc dừng là cờ nằm ngoài vùng sửa của tác nhân, như khóa Redis,
  feature flag hay cấu hình có ký. Bộ ngắt mạch dừng đường hành động cụ thể khi
  thấy mẫu như năm lần gọi giống nhau và báo người phụ trách. Canary token là dữ
  liệu mồi, ví dụ khóa giả hay bản ghi honeypot, dùng truy cập làm tín hiệu cảnh
  báo. Datapath eBPF, như Cilium theo ví dụ gốc, có thể hỗ trợ chuyển lưu lượng
  của pod cách ly tới honeypot. Benchmark Cilium báo P99 datapath dưới một mili
  giây khi có tải. Thời gian chính sách đến node cần đo riêng. Bộ phát hiện
  thống kê như EWMA và CUSUM thích nghi với baseline và có thể bỏ qua thay đổi
  dần. Kết hợp với giới hạn cứng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/14-kill-switches-canaries/docs/en.md
---

## Vấn đề

Ngân sách ở bài 13 giới hạn chi tiêu. Một agent có trần tốc độ 50 USD vẫn có thể làm lộ thông tin, đăng sai nội dung hay xóa tài nguyên bằng thao tác ít token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*.

Bên cạnh lớp chi phí, dùng ba cơ chế:

1. **Công tắc dừng.** Cờ tắt nằm ngoài thẩm quyền agent.
2. **Bộ ngắt mạch.** Phát hiện mẫu rồi tạm dừng đường cụ thể.
3. **Canary token.** Dữ liệu giả mà agent không có lý do nghiệp vụ để truy cập, dùng lần chạm làm cảnh báo.

Cả ba có trước LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)*. Bề mặt mới gồm nội dung chưa tin cậy, bộ nhớ agent có thể ghi, và nhiều bước riêng lẻ có vẻ an toàn nhưng tổ hợp gây hại. Các cơ chế dùng quan sát bên ngoài thay cho lời tự báo của agent.

## Khái niệm

### Công tắc dừng

Cờ do một hệ thống riêng quản lý. Có thể dùng:

- Feature flag do dịch vụ như LaunchDarkly, Statsig hoặc Unleash quản lý. Bài gốc giả định truyền cập nhật trong vài giây.
- Khóa Redis được tiến trình kiểm tra mỗi lượt.
- Cấu hình có ký trong kho đối tượng, được xác minh khi khởi động và từ chối nếu thiếu chữ ký.
- Tín hiệu OS hoặc vòng đời container, chẳng hạn Docker `kill`, Kubernetes `kubectl delete pod`, hay systemd stop.

Thông tin xác thực của agent chỉ có quyền đọc cờ. Kiểm ở mỗi hành động có hậu quả. Khi dừng, vừa chặn tác động nghiệp vụ vừa đóng đường ghi mà agent có thể tự phát sinh. Hệ thống giám sát tách riêng có thể ghi quyết định dừng. Chỉ người có quyền mới mở lại.

### Bộ ngắt mạch

Bộ ngắt mạch tạm dừng mẫu hành động cụ thể. Thiết kế cổ điển theo Nygard (2007) có ba trạng thái.

- **Đóng.** Cho phép hành động.
- **Mở.** Chặn hành động.
- **Nửa mở.** Sau thời gian chờ, cho 1–3 lần thử, mặc định một. Thành công thì đóng. Nếu còn lỗi, mở lại.

Tín hiệu agent có thể dùng gồm năm lần gọi giống nhau, năm lỗi liên tiếp ở cùng công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* với đầu vào khác, tốc độ gọi vượt trần, hoặc công cụ nhạy cảm như `file.delete` xuất hiện ngay sau lần đọc nội dung ngoài vùng tin cậy.

### Canary token

Canary, còn gọi honeytoken, báo động khi dữ liệu không có lý do hợp lệ để đọc hay sửa bị chạm. Ví dụ:

- Giá trị giả `AWS_SECRET_ACCESS_KEY` không có quyền thật. Phát hiện nó ở đầu ra có thể truy nguồn lần lộ.
- Bản ghi giả có giá trị sentinel, bắt mọi lần đọc hoặc cập nhật.
- Tệp giả trong workspace, truy cập sẽ đáng kiểm tra.
- Mục nhớ giả đưa vào lúc mở phiên, báo nếu giá trị xuất hiện trong đầu ra sau.

Chọn canary theo workflow. Nếu công việc hợp lệ thường xuyên chạm mồi, tín hiệu sẽ nhiễu.

### Ghép thống kê với giới hạn cứng

EWMA, CUSUM và z-score tốc độ gọi thích nghi với baseline thay đổi. Điều này có ích khi tải đổi hợp lệ và có thể bỏ lọt drift diễn ra chậm.

Giới hạn hiến pháp (bài 17) dùng điều kiện cố định, ví dụ cấm gửi thư tới địa chỉ nội bộ dành cho bí mật. Thống kê chặn phần sai lệch phổ biến, còn giới hạn cứng giữ ranh giới bất kể baseline đã trôi đến đâu.

### Cách ly theo datapath eBPF

Bài gốc nêu ví dụ dùng chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* mạng và lớp datapath eBPF của Cilium để cách ly lưu lượng egress của pod và quan sát trong honeypot. Benchmark công bố nêu độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* P99 datapath dưới một mili giây ở TCP_RR. Thời gian từ quyết định đến lúc luồng bị đổi phụ thuộc control plane cập nhật policy tới node. Bài gốc đưa mốc minh họa vài trăm mili giây nếu operator đã sẵn sàng, với đuôi tùy kích thước cụm và nhịp reconcile.

Để diễn tập, dùng honeypot biệt lập và dữ liệu giả. Vùng cách ly giữ hoạt động bên ngoài phạm vi được phép và cho phép ghi nhận hành vi bên trong.

### Ca có thể lọt qua bộ phát hiện

- **Chuỗi hành động sai về ngữ nghĩa.** Từng hành động vượt qua mọi detector, nhưng khi ghép gây tác động khác mục tiêu, như ca Auto Mode ở bài 10.
- **Tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* được phép can thiệp detector.** Nội dung chưa tin có thể hướng tác nhân thay đổi cơ chế giám sát. Đặt canary và hệ thống phát cảnh báo ngoài biên quyền tác nhân.

```mermaid
flowchart TD
    N0["Đề xuất hành động"]
    N1["Kiểm công tắc dừng"]
    N2["Đã dừng"]
    N3["Chặn cả phiên"]
    N4["Đang chạy"]
    N5["Kiểm ngắt mạch"]
    N6["Mẫu lỗi"]
    N7["Dừng đường tác vụ"]
    N8["Được tiếp tục"]
    N9["Thực thi có giám sát"]
    N10["Chạm canary"]
    N11["Cảnh báo"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N1 --> N4
    N4 --> N5
    N5 --> N6
    N6 --> N7
    N5 --> N8
    N8 --> N9
    N9 --> N10
    N10 --> N11
```

[Hình PNG · Ba cơ chế bảo vệ thi hành ở runtime](/api/media/ai-engineering/sections/autonomous-systems/assets/14-kill-switches-canaries.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/kill-switches-canaries/code/main.py) mô phỏng cờ dừng trong dict ngoài vòng, bộ ngắt kích hoạt sau năm lời gọi giống nhau và canary tệp phát cảnh báo lúc đọc. Quỹ đạo tổng hợp có thao tác hợp lệ, lặp và chạm canary dự kiến ở lượt 9. Bộ ngắt dừng quỹ đạo nguồn ở lượt 7, tức lần gọi giống nhau thứ năm, nên lượt chạy đó chưa đến canary. Driver cũng chạy riêng tình huống công tắc dừng bật.

## Áp dụng vào dự án

[`outputs/skill-tripwire-design.md`](/api/resources/ai-engineering/autonomous-systems/kill-switches-canaries/outputs/skill-tripwire-design.md) review stack và chỉ lỗ hổng như thiếu cờ dừng, thiếu canary hoặc đặt ngưỡng ngắt quá lỏng.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/kill-switches-canaries/code/main.py). Xác nhận lần gọi giống nhau thứ năm kích hoạt ngắt ở lượt 7 của cả quỹ đạo. Trong bản sao mô phỏng, chạy riêng đuôi quỹ đạo chứa lượt đọc khóa giả để thấy canary kích hoạt. Đối chiếu với lượt 9 trong quỹ đạo ban đầu.
2. Thêm EWMA z-score cho tốc độ gọi. Dùng quỹ đạo tổng hợp trôi dần để quan sát khi detector bỏ lọt. Thêm trần cứng tối đa 50 lời gọi trong 10 phút và chạy lại cùng dữ liệu.
3. Thiết kế ít nhất ba canary cho tác nhân trình duyệt (bài 11) và nêu điều mỗi canary phát hiện.
4. Đọc tài liệu policy của Cilium. Mô tả diễn tập cách ly egress với selector, pod thử, đường lưu lượng và cảnh báo cụ thể. Thành phần nào chi phối thời gian từ quyết định tới gói đầu?
5. Viết quy trình mở lại sau khi công tắc dừng kích hoạt. Ai có quyền, phải ghi gì và cần sửa gì ở agent trước khi mở?

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Kill switch | Nút tắt | Cờ ngoài vùng sửa, kiểm trên hành động có hậu quả |
| Circuit breaker | Ngắt theo mẫu | Dừng khi lặp, lỗi nhiều hoặc vượt tốc độ |
| Canary token | Honeytoken | Dữ liệu mồi dùng lần truy cập làm cảnh báo |
| Honeypot | Vùng quan sát pháp chứng | Nơi nhận luồng hoặc workspace cách ly để quan sát |
| EWMA | Trung bình động có trọng số | Trọng số suy giảm theo hàm mũ, thích nghi với drift |
| CUSUM | Tổng tích lũy | Nhận diện thay đổi kéo dài so với baseline |
| Hard limit | Ngưỡng cứng | Giữ nguyên theo lịch sử |
| Constitutional limit | Quy tắc luôn áp dụng | Gắn với bài 17 và nằm ngoài quyền sửa |

## Đọc thêm

- Thiết kế công tắc dừng và bộ ngắt mạch. [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy)
- Các mẫu quản trị production. [Microsoft Agent Framework — HITL and oversight](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop)
- Phát hiện và phản ứng với rủi ro. [OWASP LLM / Agentic Top 10](https://owasp.org/www-project-top-10-for-large-language-model-applications/)
- Chính sách mạng Cilium để đối chiếu ví dụ cách ly. [Cilium — Network policy and eBPF](https://docs.cilium.io/en/stable/security/network/)
- Điều cấm cố định trong lớp hiến pháp. [Anthropic — Claude's Constitution (January 2026)](https://www.anthropic.com/news/claudes-constitution)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/cost-governors) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/propose-then-commit)
