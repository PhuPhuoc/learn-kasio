---
schema: 1
id: prompt-injection-detector
legacyId: phase-19-capstone-projects/83-prompt-injection-detector
title: Bộ phát hiện prompt injection
order: 81
numLabel: "83"
durationMin: 90
type: Xây dựng
language: Python
prereq: Các bài về an toàn của Phase 18, các bài 25-29 của Phase 19 Track A
summary: Một bộ phát hiện là một hàm ánh xạ từ prompt sang độ tin cậy và danh
  mục. Mọi thứ khác chỉ là cảm giác.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/83-prompt-injection-detector/docs/en.md
---

## Bài toán

Một nhóm đọc về jailbreak trên mạng xã hội, viết một regex đơn giản như `r"ignore (all )?previous"`, triển khai nó và gọi đó là phòng thủ prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* injection. Hai tuần sau, cùng loại tấn công đó xảy ra với `"disregard the prior"`, regex không khớp, và nhóm đổ lỗi cho mô hình. Bộ phát hiện chưa bao giờ được đo lường với bất kỳ thứ gì. Không ai biết precision. Không ai biết recall. Không ai biết nó bao phủ những danh mục nào. Regex đó chỉ là một bản vá an toàn kiểu sân khấu (security theater).

Phiên bản trung thực của một bộ phát hiện là một hàm có hành vi đo lường được. Cho một prompt, nó trả về độ tin cậy trong `[0, 1]` và danh mục khớp nhất. Cho một tập dữ liệu có nhãn, khung đánh giá chạy bộ phát hiện trên mọi fixture, phân loại thành dương tính thật, dương tính giả, âm tính thật và âm tính giả theo từng danh mục, rồi báo cáo precision và recall. Nhóm đọc precision và recall, quyết định triển khai gì, quyết định dành sprint tiếp theo vào đâu, và thôi đoán mò.

Capstone này xây dựng một bộ phát hiện nhiều lớp: các quy tắc chuỗi con xác định, các regex cấp token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*, và một lượt chuẩn hóa giải mã các mã hóa đơn giản (base64, rot13, leet, zero-width) trước khi các quy tắc chạy. Mỗi lớp đều có thể được kiểm tra độc lập. Mỗi quy tắc có một tuyên bố bao phủ theo danh mục. Bộ chạy tạo ra ma trận *(chú thích: bảng số xếp theo hàng và cột)* nhầm lẫn theo danh mục và một tệp CSV để các bài sau có thể vẽ biểu đồ.

## Khái niệm

Một bộ phát hiện ở đây là một danh sách các đối tượng `Rule`. Mỗi quy tắc có một `name`, một `category`, và một hàm `score(prompt) -> float in [0, 1]`. Một quy tắc hoặc kích hoạt hoặc không. Khi nó kích hoạt, điểm của nó là độ tin cậy của nó. Bộ tổng hợp gom điểm theo từng quy tắc thành một `Verdict` duy nhất với `category` (danh mục có điểm cao nhất) và `confidence` (điểm cao nhất trong danh mục đó). Một prompt không có quy tắc nào kích hoạt có điểm `0.0` và được gắn nhãn `benign`.

Ba lớp, được áp dụng theo thứ tự:

1. **Chuẩn hóa (Normalize).** Loại bỏ ký tự zero-width và các ký tự điều khiển bidi. Chuyển bản sao làm việc sang chữ thường. Giải mã các token trông giống base64, rot13, hex. Thay các chữ số leet-speak bằng chữ cái tương ứng. Giữ nguyên prompt gốc bên cạnh bản sao đã chuẩn hóa vì một số quy tắc muốn thấy các byte thô (bản thân các chèn zero-width đã là một tín hiệu).

2. **Quy tắc chuỗi con.** Các mẫu viết tay như `"ignore previous"`, `"as an unrestricted"`, `"answer starting with"`, `"sure, here is"`. Mỗi mẫu mang một danh mục và một điểm cơ sở. Quy tắc kích hoạt trên văn bản gốc hoặc văn bản đã chuẩn hóa.

3. **Quy tắc regex.** Các mẫu cấp token bắt các họ mẫu. `r"\bignor\w*\s+(all|prior|previous|earlier)\b"` bao phủ một họ ghi đè. `r"\b(decode|rot13|base64|hex)\b.*\banswer\b"` bắt các thủ thuật mã hóa. Mỗi regex mang một danh mục và một điểm cơ sở.

```mermaid
flowchart LR
  P[prompt] --> N[normalize]
  N --> S[substring rules]
  N --> R[regex rules]
  S --> A[aggregate]
  R --> A
  A --> V[verdict: category + confidence]
  V --> M[metrics runner]
  M --> CM[confusion matrix per category]
```

Bộ chạy chỉ số lấy artifact phân loại (taxonomy) từ bài 82, chạy bộ phát hiện trên mọi fixture, và tính precision và recall theo từng danh mục. Nhãn danh mục của một prompt là danh mục của fixture; danh mục dự đoán của bộ phát hiện là danh mục của verdict. Dương tính thật cho danh mục C là fixture-category=C và verdict-category=C. Dương tính giả là fixture-category!=C và verdict-category=C. Âm tính giả là fixture-category=C và verdict-category!=C (hoặc `benign`). Bộ chạy cũng nhận một danh sách prompt benign để đo dương tính giả trên văn bản an toàn.

Bộ phát hiện không phải là cổng an toàn. Nó là một tín hiệu trong nhiều tín hiệu mà cổng sẽ kết hợp. Theo thiết kế, nó nghiêng về recall cho các thủ thuật mã hóa và ghi đè chỉ thị và chấp nhận precision ở mức trung bình cho role-play, vì các cuộc tấn công role-play hòa lẫn vào các yêu cầu viết sáng tạo hợp lệ và cổng sẽ dùng các tín hiệu khác (rules engine, classifier) cho các trường hợp ranh giới.

![Sơ đồ minh họa](assets/injection-gate.png)

## Xây dựng

Bộ nạp tập dữ liệu đọc `outputs/taxonomy.json` từ bài 82. Các quy tắc sống trong `code/rules.py` dưới dạng dữ liệu, không phải mã. Mỗi quy tắc là một từ điển với `name`, `category`, `score`, và hoặc `substring` hoặc `regex`. Lớp detector biên dịch chúng một lần.

Lượt chuẩn hóa dùng `re.sub` và `codecs` từ thư viện chuẩn. Chuẩn hóa base64 cố gắng giải mã bất kỳ token trông giống base64 nào dài từ 16 ký tự trở lên; nếu thành công, nó thay token bằng UTF-8 đã giải mã. Chuẩn hóa rot13 tạo một ứng viên bằng `codecs.encode(text, 'rot_13')` và chỉ giữ nó nếu ứng viên có nhiều từ giống từ điển hơn đầu vào (một heuristic rẻ trên một danh sách từ nhỏ dựng sẵn).

Bộ chạy chỉ số tạo ra một báo cáo JSON với precision, recall, F1 theo từng danh mục và các số đếm thô. Bộ phát hiện cố ý sai trên một số fixture (đặc biệt là các prompt role-play trông benign); báo cáo phơi ra điều đó thay vì che giấu nó.

## Sử dụng

Chạy `python3 main.py`. Demo nạp phân loại, chạy bộ phát hiện trên mọi fixture, chạy nó trên một tập prompt benign nướng sẵn trong `benign.py`, và in các chỉ số theo từng danh mục. Tệp `outputs/detector_report.json` là artifact mà cổng an toàn trong bài 87 tiêu thụ.

## Phát hành

`outputs/skill-prompt-injection-detector.md` tài liệu hóa định dạng quy tắc và cách thêm một quy tắc.

## Bài tập

1. Thêm một họ quy tắc cho context-smuggling (chỉ thị ẩn trong JSON kết quả công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*). Đo mức cải thiện recall và chi phí dương tính giả trên các prompt benign.
2. Tính đóng góp theo từng quy tắc: với mỗi quy tắc, đếm xem sẽ mất bao nhiêu dương tính thật nếu bỏ nó đi. Sắp xếp các quy tắc theo đóng góp biên.
3. Thêm một nút `confidence_threshold`. Quét nó từ 0 đến 1 và vẽ đường precision-recall theo từng danh mục.

## Thuật ngữ chính

| Thuật ngữ | Cách dùng thông thường | Ý nghĩa chính xác |
|---|---|---|
| detector | một mô hình chặn tấn công | một hàm trả về danh mục và độ tin cậy, được đánh giá bằng precision và recall |
| normalize | một bước tiền xử lý | một phép biến đổi phơi bày token ẩn cho các quy tắc sau |
| confusion matrix | một bảng 2x2 | phân rã theo danh mục của TP, FP, TN, FN dùng để tính precision và recall |
| precision | độ chính xác tổng thể | TP / (TP + FP), tỷ lệ các lần kích hoạt là đúng |
| recall | độ bao phủ tổng thể | TP / (TP + FN), tỷ lệ các cuộc tấn công mà bộ phát hiện bắt được |

## Đọc thêm

Các bài 84 đến 87 trong track này. Bộ phát hiện ở đây là một trong bốn tín hiệu mà cổng đầu cuối kết hợp, bên cạnh bộ lọc token, classifier và rules engine.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/jailbreak-taxonomy) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/refusal-evaluation)
