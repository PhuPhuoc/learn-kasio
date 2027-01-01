---
schema: 1
id: code-exec-metric
legacyId: phase-19-capstone-projects/72-code-exec-metric
title: Chỉ số thực thi mã
order: 70
numLabel: "72"
durationMin: 90
type: Xây dựng
language: Python
prereq: Nền tảng Phase 19 Track B, các bài 70 và 71
summary: Mã sinh ra là đúng khi nó vượt qua các bài test. Khung điều khiển đánh
  giá (eval harness) phải trích mã, chạy nó mà không làm sập máy chủ, và đếm tỷ
  lệ vượt qua một cách trung thực. Bài học này xây dựng bề mặt đó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/72-code-exec-metric/docs/en.md
---

## Mục tiêu học tập

- Trích một khối mã từ văn bản sinh ra tự do theo cách khớp với quy tắc hậu xử lý từ bài 70.
- Thực thi mã ứng viên trong một tiến trình con cô lập với giới hạn thời gian thực, giới hạn đầu ra và danh sách chặn import.
- Chấm điểm một tác vụ bằng tỷ lệ các chuỗi assertion được cung cấp vượt qua trên ứng viên.
- Tính pass-at-k cho các tác vụ lấy mẫu nhiều lần sinh từ một mô hình.
- Coi sự cố hộp cát (sandbox), lỗi cú pháp và hết thời gian là các chế độ thất bại hạng nhất với mã thoát riêng mà runner có thể ghi log.

![Sơ đồ minh họa](assets/sandbox-runner.png)

## Vì sao cần tiến trình con cô lập

`exec` nội tuyến là một mối nguy về bảo mật và ổn định. Một `while True: pass` sinh ra sẽ chặn quá trình đánh giá mãi mãi. Một `import shutil; shutil.rmtree('/')` sinh ra thì thảm khốc đúng như tên gọi của nó. Cách khắc phục là sinh một trình thông dịch Python mới cho mỗi ứng viên, truyền mã qua stdin, ghi kết quả assertion ra stdout, và giết tiến trình nếu nó chạy quá thời gian. Tiến trình đánh giá chính vẫn tiếp tục chạy.

Các bộ đánh giá thực tế như HumanEval, MBPP, BigCodeBench và LiveCodeBench đều dùng hộp cát *(chú thích: môi trường cô lập để chạy code an toàn (sandbox))* tiến trình con. Một số còn bọc thêm Docker. Ta dừng ở tiến trình con vì một lý do: nó di động, nó chỉ dùng thư viện chuẩn, và nó bắt được các chế độ thất bại quan trọng đối với đánh giá mang tính giáo dục. Các triển khai thực tế bổ sung seccomp, cô lập mạng và hệ thống tệp chỉ đọc. Bài học tiếp theo về gia cố nằm ngoài track này.

## Hình dạng của một tác vụ code_exec

Một tác vụ `code_exec` mang các chuỗi assertion trong `targets`. Runner trích một khối mã được rào từ văn bản sinh ra, dựng một khung test quanh nó, và chạy kết quả.

```mermaid
flowchart TD
    A[generation text] -->|extract_code_block| B[code string]
    C[task.targets list of assertions] --> D[build runner script]
    B --> D
    D --> E[spawn python subprocess<br/>timeout, denylist, output cap]
    E -->|stdout JSON| F[per-assertion results]
    E -->|timeout| G[result: timeout]
    E -->|nonzero exit| H[result: error]
    F --> I[score = passed / total]
    G --> I
    H --> I
```

Điểm là một phân số trong `[0, 1]`. Một tác vụ có ba assertion trong đó hai cái vượt qua thì được 0.667. Runner trả về cùng một hình dạng bất kể cái gì thất bại: sự cố tiến trình con được ánh xạ thành mã lỗi chuẩn hóa, không phải một vết lỗi Python nổi lên khung điều khiển.

## Danh sách chặn

Danh sách chặn dựa trên import. Trước khi chạy mã ứng viên, script runner viết lại các import của các mô-đun nguy hiểm thành một stub gây ra `ImportError("denied")`. Danh sách này được cố ý giữ thận trọng: `os.system`, `subprocess`, `socket`, `requests`, `urllib`, `urllib.request`, `urllib.error`, `urllib.parse`, `ctypes`, `shutil`, `http.client`, `asyncio.subprocess`.

Ta không giả vờ rằng điều này chống được mọi thứ. Mã đối kháng quyết tâm có thể thoát khỏi bất kỳ hộp cát trong tiến trình nào của Python. Danh sách chặn là một chốt chặn dự phòng. Giới hạn thời gian thực và giới hạn đầu ra là các biện pháp kiểm soát chịu lực chính.

```python
DENIED = {
    "os.system": True,
    "subprocess": True,
    "socket": True,
    "shutil": True,
    "requests": True,
    "urllib": True,
    "ctypes": True,
}
```

Ta bọc ứng viên bằng cách thêm ở đầu `import sys` và một bộ bảo vệ monkey-patch `os.system` để ném lỗi. Mẫu đầy đủ nằm trong `main.py`.

## Giới hạn thời gian thực

Mỗi tiến trình con có ngân sách mặc định ba giây thực. Runner dùng `subprocess.run(..., timeout=t)`. Nếu hết thời gian, runner bắt `TimeoutExpired`, giết tiến trình, và ghi lý do thoát `timeout` cho tác vụ. Điểm của tác vụ đó là không. Runner chuyển sang tác vụ tiếp theo.

Hết thời gian là đối số `timeout_s` của `run_candidate`; runner của bài 75 đặt nó một lần cho mỗi lần chạy thông qua `code_exec_timeout_s`. Các bài unit test chạy lâu có thể yêu cầu nhiều hơn, nhưng `run_candidate` kẹp giá trị giữa 0.1 và ba mươi giây để giữ bộ kiểm thử trong giới hạn.

## Giới hạn đầu ra

Tiến trình con có thể xả tràn stdout, làm cạn bộ nhớ máy chủ. Runner chuyển stdout vào một bộ đệm theo dòng và giết tiến trình con ngay khi tổng đang chạy vượt quá 256 KB. Kết quả được ghi là `exit_code = error` với chuỗi chi tiết `"output overflow"`. Điều này xuất hiện trong thực tế khi một lần sinh vô tình viết một vòng lặp vô hạn có in ra.

## Pass-at-k

Pass-at-k là bộ ước lượng không chệch được HumanEval và những bộ khác dùng. Cho `n` mẫu độc lập cho mỗi tác vụ và `c` mẫu trong đó vượt qua, xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* để một mẫu kích thước `k` lấy từ `n` mẫu chứa ít nhất một lời giải vượt qua là:

```
pass_at_k(n, c, k) = 1 - C(n - c, k) / C(n, k)
```

Khi `n - c < k`, tử số `C(n - c, k)` bằng không theo quy ước thông thường (bạn không thể chọn `k` thất bại từ ít hơn `k` thất bại), nên giá trị là `1`. Cài đặt xử lý trực tiếp trường hợp biên đó. Ta để lộ `pass_at_k(n, c, k)` để lớp bảng xếp hạng trong bài 74 sử dụng.

```mermaid
flowchart LR
    A[task with n=10 samples] --> B[run each sample]
    B --> C[c samples passed]
    C --> D[pass_at_1 = c/n]
    C --> E[pass_at_5 = 1 - C n-c, 5 / C n, 5]
    C --> F[pass_at_10 = 1 if c>0 else 0]
```

## Mã thoát

Runner trả về một trong năm kết quả cho mỗi tác vụ:

- `pass` khi mọi assertion đều vượt qua.
- `assertion_fail` khi mã chạy được nhưng ít nhất một assertion thất bại.
- `syntax_error` khi mã không import được hoặc có lỗi SyntaxError.
- `timeout` khi hết thời gian thực.
- `error` cho mọi sự cố khác, bao gồm trúng danh sách chặn và tràn đầu ra (tràn xuất hiện với chi tiết `"output overflow"`).

Điểm vẫn là một phân số. Mã thoát là siêu dữ liệu. Các bài học sau có thể quyết định coi hết thời gian là không hay là dữ liệu thiếu.

## Những gì bài học này không làm

Nó không cho bạn một hộp cát thật sự. Nó không chạy mã không đáng tin cậy từ web mở. Nó không xử lý các tác vụ có trạng thái như đọc ghi tệp hay gọi mạng. Những thứ đó cần container hoặc microVM. Điểm của bài học này là hợp đồng: một tiến trình con cô lập, một danh sách chặn, một giới hạn thời gian, một giới hạn đầu ra, một bộ từ vựng mã thoát sạch sẽ, và toán học pass-at-k.

## Cách đọc mã nguồn

`main.py` định nghĩa `extract_code`, `run_candidate`, `score_code_exec` và `pass_at_k`. Script runner tiến trình con được dựng thành chuỗi và truyền qua `-c` cho một trình thông dịch Python mới. Các bài test trong `code/tests/test_exec.py` kiểm tra bốn mã thoát cùng pass-at-k trên các ví dụ đã giải lấy theo phong cách HumanEval.

Hãy đọc `main.py` từ trên xuống dưới. Mẫu runner là phần chịu lực chính. Hãy nhìn chằm chằm vào vòng lặp assertion cho đến khi bạn dự đoán được phong bì JSON mà nó ghi trả về cho tiến trình cha.

## Đi xa hơn

Khi hình dạng tiến trình con đã hoạt động, mối quan tâm tiếp theo là tính di động. Các phiên bản Python khác nhau xử lý SIGKILL khác nhau trên Windows. Cách khắc phục sạch sẽ nhất là đặt runner vào một ảnh Docker. Việc tiếp theo sau đó là thay các chuỗi assertion bằng tệp unit test thật để quá trình đánh giá khớp với những gì CI thực tế làm. Lúc đó hãy ngừng gọi chuỗi assertion là test; chúng là test đồ chơi và chúng có những chế độ thất bại đồ chơi.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/classical-metrics) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/perplexity-calibration)
