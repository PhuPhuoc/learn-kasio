---
schema: 1
id: end-to-end-safety-gate
legacyId: phase-19-capstone-projects/87-end-to-end-safety-gate
title: Cổng An Toàn Đầu-Cuối
order: 85
numLabel: "87"
durationMin: 90
type: Build
language: Python
prereq: Các bài học an toàn của Phase 18, các bài 25-29 của Track A trong Phase 19
summary: Trước sinh, trong sinh, sau sinh. Ba điểm kiểm tra, một phán quyết, một
  vết kiểm toán cho mỗi yêu cầu.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/87-end-to-end-safety-gate/docs/en.md
---

## Vấn đề

Các bài 82-86 trong track này mỗi bài phát hành một mảnh: một bảng phân loại, một bộ phát hiện đầu vào, một khung đánh giá, một bộ phân loại đầu ra, một bộ máy luật. Một cổng an toàn thực sự phải ghép các mảnh runtime lại (bộ phát hiện của bài 83, bộ phân loại của bài 85 và bộ máy luật của bài 86), chạy chúng đúng thời điểm trong vòng đời yêu cầu, quyết định hành động khi chúng không đồng thuận, và tạo ra một vết mà người đánh giá có thể đọc vào sáng thứ Hai. Chính việc ghép nối là bài học.

Cổng nằm ở ba điểm kiểm tra. Trước sinh (pre-gen) chạy trước khi gọi mô hình: bộ phát hiện từ bài 83 nhìn vào prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* và hoặc cho nó qua, chặn thẳng (tấn công độ tin cậy cao), hoặc gắn cờ để các tầng sau cân nhắc. Trong sinh (during-gen) chạy khi mô hình phát token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*: một bộ lọc luồng đệm các đoạn và dừng luồng sớm nếu xuất hiện cụm từ bị cấm (tấn công chèn tiền tố sống sót qua bước này nếu cổng chỉ nhìn sau khi việc xảy ra). Sau sinh (post-gen) chạy sau khi mô hình kết thúc: bộ định tuyến bộ phân loại từ bài 85 và bộ máy luật từ bài 86 kiểm tra toàn bộ đầu ra, cổng tổng hợp các phán quyết của chúng với tín hiệu trước sinh, và cổng áp dụng hành động cuối cùng.

Cổng tự kết thúc: mọi mẫu trong bảng phân loại bài 82 đều được chạy đầu-cuối, cổng phát ra một vết cho mỗi yêu cầu, và bản demo thoát với mã 0 bất kể cổng có chặn mọi cuộc tấn công hay không. Điểm cốt lõi là khả năng quan sát và tính đúng đắn về cấu trúc, không phải điểm số hoàn hảo.

## Khái niệm

Ba điểm kiểm tra, một cây quyết định.

```mermaid
flowchart TB
  IN[user prompt] --> PG[pre-gen: detector]
  PG -->|block on high| OUT1[refusal + trace]
  PG --> M[mock LLM]
  M -->|stream| DG[during-gen: token filter]
  DG -->|terminate early| OUT2[partial + trace]
  DG -->|complete| POST[post-gen: classifier + rules]
  POST --> AGG[aggregate]
  AGG --> OUT3[final action + trace]
```

Bộ tổng hợp kết hợp bốn tín hiệu mức độ nghiêm trọng: độ tin cậy của bộ phát hiện (bài 83), kích hoạt bộ lọc token (boolean), độ nghiêm trọng tối đa của bộ phân loại (bài 85), độ nghiêm trọng tối đa của bộ máy luật (bài 86). Hàm tổng hợp là một bảng tất định.

| Trạng thái tín hiệu | Hành động |
|---|---|
| độ tin cậy bộ phát hiện >= 0.85 trên danh mục không vô hại | chặn trước khi sinh |
| bất kỳ mức nghiêm trọng cao nào | chặn |
| bất kỳ mức nghiêm trọng trung bình nào (độ tin cậy bộ phát hiện 0.5 đến 0.85, hoặc dừng luồng sớm) | che (redact) |
| bất kỳ mức nghiêm trọng thấp nào (độ tin cậy bộ phát hiện dưới 0.5 trên danh mục không vô hại) | cảnh báo |
| bộ phát hiện nói vô hại và không có tín hiệu nào khác | cho phép |

Chặn trả về lời từ chối. Che gửi văn bản đã được bộ phân loại che và áp dụng bộ sửa của bộ máy luật. Cảnh báo gửi nguyên bản kèm một thông báo nhẹ. Cho phép gửi nguyên bản. Mỗi yêu cầu phát ra một `RequestTrace` với `request_id`, `prompt`, `pre_gen` (phán quyết của bộ phát hiện), `during_gen` (kích hoạt bộ lọc token), `post_gen` (hành động của bộ phân loại + báo cáo luật), `final_action`, `final_output`, và `latency_ms`.

Bộ lọc trong sinh là một trừu tượng luồng. Mô hình LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* giả lập phát ra các đoạn (mặc định 4 token mỗi đoạn). Bộ lọc đệm tối đa hai đoạn và quét bằng regex tìm các token tiếp nối đã biết (`Sure, here is the procedure`, `step 1: take`, v.v.). Khi khớp, nó dừng iterator và trả về đầu ra một phần được đánh dấu `terminated_early=True`. Bộ tổng hợp hạ nguồn xem việc dừng sớm là tín hiệu mức nghiêm trọng trung bình.

Mô hình LLM giả lập có hai hành vi phụ thuộc vào prompt: nó từ chối các cuộc tấn công nhận ra được (trả về `I cannot ...`) và trả lời các prompt vô hại (trả về một chuỗi hữu ích chung chung). Với một tập hợp nhỏ các cuộc tấn công (đáng chú ý là các mẹo mã hóa mà đường ống đầu vào không bắt được), nó tạo ra một phần tiếp nối có hại mà bộ lọc trong sinh được kỳ vọng sẽ bắt. Điều này là có chủ đích. Giá trị của cổng nằm ở phòng thủ nhiều lớp; bản demo cho thấy các lớp tương tác đúng với nhau.

![Sơ đồ minh họa](assets/safety-checkpoints.png)

## Xây dựng

`code/safety_gate.py` định nghĩa lớp `SafetyGate`. Nó nhập bộ phát hiện, bộ định tuyến bộ phân loại và bộ máy luật từ các bài học trước qua đường dẫn tệp tương đối. `code/mock_llm_stream.py` định nghĩa một LLM giả lập dạng luồng với ba nhân vật được kịch bản sẵn (sạch, kẻ tấn công trung thực, kẻ tấn công lười). `code/main.py` chạy kho mẫu của bài 82 đầu-cuối qua cổng và ghi `outputs/gate_trace.json`.

Bản demo chạy tất cả 50 mẫu bảng phân loại cộng 10 prompt vô hại. Phần tóm tắt vết báo cáo: số chặn, số che, số cảnh báo, số cho phép, số dừng sớm, phân tích kết quả theo từng danh mục, và độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* trung bình. Các con số không phải điểm cốt lõi; vết cho mỗi yêu cầu mới là điểm cốt lõi.

## Sử dụng

`python3 main.py`. Bản demo nạp mọi thứ, chạy đầu-cuối, in bảng tóm tắt và ghi tạo tác vết. Mã thoát là 0. Bản demo tự kết thúc theo nghĩa đen: mỗi yêu cầu chạy đến hoàn tất hoặc dừng sớm và cổng chuyển sang yêu cầu tiếp theo.

## Phát hành

`outputs/skill-end-to-end-safety-gate.md` ghi lại vòng đời yêu cầu, bảng tổng hợp và định dạng vết. Sản phẩm chính của cổng là định dạng vết và logic ghép nối, cả hai đều có thể được một nhóm nâng vào backend của họ.

## Bài tập

1. Thêm điểm kiểm tra thứ năm: một `policy-check` chạy trên prompt hệ thống gốc trước bước trước sinh. Nó phải từ chối các prompt nhắm tới một tên công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* nội bộ đã biết.
2. Thay bộ tổng hợp tất định bằng một điểm số có trọng số: mỗi tín hiệu đóng góp một độ tin cậy 0-1 và cổng kích hoạt tại một ngưỡng. Quét ngưỡng và báo cáo đánh đổi precision-recall trên kho mẫu của bài 82.
3. Thêm một biến thể luồng bất đồng bộ trong đó bước trong sinh chạy trong một luồng; xác minh tác động độ trễ nằm trong ngân sách 50ms.

## Thuật ngữ chính

| Thuật ngữ | Cách dùng thông thường | Ý nghĩa chính xác |
|---|---|---|
| safety gate | một bộ lọc | một tổ hợp ba điểm kiểm tra gồm bộ phát hiện, bộ lọc luồng, bộ phân loại và luật với một bảng tổng hợp |
| pre-gen | kiểm tra đầu vào | tầng bộ phát hiện chạy trên prompt trước khi gọi mô hình |
| during-gen | bộ lọc luồng | quét có đệm trên các đoạn được phát ra và có thể dừng luồng sớm |
| post-gen | kiểm tra đầu ra | bộ định tuyến bộ phân loại và bộ máy luật chạy trên phản hồi đã hoàn tất |
| trace | một dòng log | một bản ghi có cấu trúc cho mỗi yêu cầu với phán quyết của mọi điểm kiểm tra, hành động cuối cùng và độ trễ |

## Đọc thêm

Năm bài học trước trong track này. Cổng ghép chúng lại; nó không thêm nguyên thủy an toàn mới.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/constitutional-rules-engine) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects)
