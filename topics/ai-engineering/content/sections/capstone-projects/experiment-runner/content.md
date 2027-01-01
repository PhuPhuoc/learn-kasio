---
schema: 1
id: experiment-runner
legacyId: phase-19-capstone-projects/52-experiment-runner
title: Trình chạy thí nghiệm
order: 50
numLabel: "52"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 Track A bài 20-29
summary: Vòng lặp chỉ trung thực ngang với các phép đo của nó. Hãy xây dựng
  trình chạy nhận một spec, thực thi nó trong một tiến trình con được cô lập
  (hộp cát), và xuất ra một khối metrics JSON mà bộ đánh giá có thể tin cậy.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/52-experiment-runner/docs/en.md
---

## Mục tiêu học tập
- Mã hóa một thí nghiệm dưới dạng spec có kiểu mà trình chạy có thể tuần tự hóa cho tiến trình con.
- Khởi chạy tiến trình con với giới hạn thời gian (wall clock) cứng và giới hạn bộ nhớ mềm, và biểu diễn cả hai thành điều kiện kết thúc.
- Thu thập stdout, stderr và khối metrics có cấu trúc vào một bản ghi kết quả duy nhất.
- Xây dựng bảng ablation quét từng nút cấu hình một tại một thời điểm trên một spec nền cố định.
- Giữ mọi kết quả mang tính xác định với một seed để bộ đánh giá thấy cùng một con số qua các lần chạy.

## Vì sao dùng tiến trình con

Một vòng lặp nghiên cứu chạy mã không đáng tin. Giả thuyết đến từ một bộ lấy mẫu, kịch bản thí nghiệm đến từ cùng đường đi đó; xem bất kỳ cái nào là an toàn trong cùng tiến trình là rước một lỗi crash kéo cả bộ điều phối xuống. Tiến trình con là cách cô lập đơn giản nhất mà ngôn ngữ cung cấp: một tiến trình riêng, không gian địa chỉ riêng, một tay nắm tín hiệu ở phía tiến trình cha.

Trình chạy ở đây không hiện thực cô lập hộp cát *(chú thích: môi trường cô lập để chạy code an toàn (sandbox))* đầy đủ. Không có cgroup, không có bộ lọc seccomp, không có ánh xạ lại namespace. Thứ nó có là giới hạn thời gian, một vòng lặp thăm dò sự tăng trưởng bộ nhớ, và một đường kill kết thúc tiến trình khi chạm một trong hai giới hạn. Đó là hợp đồng runtime mà mọi hộp cát phức tạp hơn sẽ mở rộng. Bài học giữ hợp đồng đủ nhỏ để đọc trong một lần ngồi.

## Hình dạng ExperimentSpec

```text
ExperimentSpec
  spec_id        : str            (stable id, "exp_001")
  hypothesis_id  : int            (link back to the queue from lesson 50)
  script_path    : str            (path to the python script to run)
  config         : dict           (passed to the script as one json arg)
  seed           : int            (deterministic seed for the experiment)
  wall_timeout_s : float          (hard timeout, killed on exceed)
  memory_cap_mb  : int            (soft cap, polled; killed on exceed)
  metric_keys    : list[str]      (which fields the evaluator will read)
```

Kịch bản nằm trên đĩa; trình chạy ghi cấu hình vào một đường dẫn tệp tạm mà kịch bản đọc. Kịch bản được kỳ vọng in một dòng JSON duy nhất trên stdout với các khóa là tập cha của `metric_keys`. Mọi thứ khác trên stdout đều được thu thập nhưng bị bộ phân tích metrics bỏ qua.

![Sơ đồ minh họa](assets/cg-runner-limits.png)

## Kiến trúc

```mermaid
flowchart TD
    A[ExperimentSpec] --> B[serialise config to temp file]
    B --> C[spawn subprocess]
    C --> D[stdout / stderr pipes]
    C --> E[wall clock timer]
    C --> F[memory poller]
    E -- exceeded --> K[kill process]
    F -- exceeded --> K
    D --> P[parse final json line]
    K --> R[result with terminal=timeout or oom]
    P --> R[result with metrics]
    R --> O[ExperimentResult]
```

Trình chạy là một lớp với một phương thức chính. Bộ thăm dò là một luồng nhỏ thức dậy mỗi khoảng thời gian thăm dò và đọc tương đương `psutil` của tiến trình con từ hệ thống tệp proc khi có, nếu không thì rơi về không làm gì khi nền tảng không cung cấp nó.

## Vì sao giới hạn bộ nhớ mềm

Giới hạn bộ nhớ cứng cần `resource.setrlimit` và chỉ hoạt động trên POSIX. Bài học cung cấp một cách tiếp cận khả chuyển: thăm dò kích thước tập cư trú (RSS) từ nền tảng và kill tiến trình con nếu nó vượt giới hạn. Giới hạn là mềm vì bộ thăm dò có khoảng thời gian khác không; một tiến trình có thể vọt lên trên giới hạn giữa các lần thăm dò rồi giảm lại. Trình chạy ghi lại RSS lớn nhất quan sát được để bộ đánh giá có thể thấy lần chạy đến gần giới hạn tới đâu.

Trên các hệ thống không hỗ trợ kiểm tra tiến trình, bộ thăm dò ghi một cảnh báo một lần và tự tắt. Giới hạn thời gian vẫn áp dụng. Các bài kiểm thử của bài học bao phủ cả hai đường đi.

## Thu thập stdout và stderr

Trình chạy đọc cả hai ống và rút cạn chúng khi hoàn tất. stdout được quét từng dòng; dòng cuối cùng phân tích được thành JSON với đầy đủ `metric_keys` được lấy làm khối metrics. Các dòng JSON trước đó được giữ trong kết quả dưới dạng `intermediate_metrics`; bộ đánh giá có thể dùng chúng cho các đường cong học.

stderr được thu thập nguyên văn vào kết quả. Trình chạy không bao giờ ném lỗi khi mã thoát khác không; thay vào đó nó ghi mã vào kết quả. Bất kỳ mã thoát khác không nào đều được gắn nhãn `"crash"` ngay cả khi kịch bản đã in metrics, để bộ đánh giá mặc định xem các lần chạy dở dang là thất bại.

## Bảng ablation

```python
def ablate(base: ExperimentSpec, knob: str, values: list[Any]) -> list[ExperimentSpec]:
    ...
```

Cho một spec nền và tên một nút, hàm trợ giúp trả về một spec cho mỗi giá trị với `config[knob]` được ghi đè. Mỗi spec nhận một `spec_id` phái sinh (`f"{base.spec_id}_{knob}_{value}"`). Trình chạy cung cấp một `AblationRunner` chạy chúng theo thứ tự và trả về một `AblationTable` được khóa theo giá trị của nút.

Vì sao từng nút một. Quét toàn phần theo kiểu giai thừa bùng nổ theo cấp số nhân và cho ra kết quả mà bộ đánh giá không thể diễn giải. Từng nút một tạo ra một trục sạch để bộ đánh giá có thể vẽ đồ thị. Bài học chỉ hỗ trợ quét nhiều nút dưới dạng các ablation đơn nút lặp lại, do người gọi kết hợp.

## Tính xác định

Mỗi spec mang một seed. Trình chạy chuyển seed cho kịch bản qua dict cấu hình (`config["__seed"] = spec.seed`). Các kịch bản thí nghiệm giả lập trong `code/experiments/` tôn trọng seed và tạo ra metrics giống hệt nhau qua các lần chạy. Bộ đánh giá ở bài năm mươi ba phụ thuộc vào điều này; nếu không có tính xác định, một "hồi quy" có thể chỉ là một lần khởi tạo ngẫu nhiên khác.

## Kịch bản thí nghiệm giả lập

Bài học cung cấp một kịch bản thí nghiệm: `code/experiments/sparsity_experiment.py`. Đây là một kịch bản thật đọc tệp cấu hình của nó, mô phỏng một lần huấn luyện nhỏ với một lượt ngẫu nhiên numpy, và in ra một khối metrics JSON. Kịch bản tôn trọng nút `sleep_s` để kiểm thử timeout và nút `allocate_mb` để kiểm thử bộ thăm dò bộ nhớ.

Mô phỏng không huấn luyện bất cứ thứ gì thật. Đó là một phép tính số học bắt chước hình dạng của một vòng lặp huấn luyện: một đường cong loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*, perplexity cuối, thời gian chạy. Điểm chính của bài học là trình chạy, không phải mô phỏng. Một kịch bản thí nghiệm thật sẽ import một mô hình.

## Hình dạng kết quả

```text
ExperimentResult
  spec_id              : str
  hypothesis_id        : int
  exit_code            : int
  terminal             : "ok" | "timeout" | "oom" | "crash"
  wall_time_s          : float
  peak_rss_mb          : float | None
  metrics              : dict
  intermediate_metrics : list[dict]
  stdout_tail          : str
  stderr_tail          : str
```

Bộ đánh giá đọc `metrics` và `terminal` trước. Nếu `terminal` là bất cứ giá trị nào khác `"ok"`, thí nghiệm được tính là một lần chạy thất bại và phán quyết của bộ đánh giá là tự động. Ngược lại, các metrics được chuyển qua bài kiểm định ý nghĩa.

## Cách đọc mã nguồn

`code/main.py` định nghĩa `ExperimentSpec`, `ExperimentResult`, `ExperimentRunner`, `AblationRunner` và một bản demo xác định. Việc quản lý tiến trình con gói trong một lớp. Bộ thăm dò bộ nhớ là một luồng nhỏ. Hàm trợ giúp ablation là một hàm duy nhất.

`code/experiments/sparsity_experiment.py` là thí nghiệm giả lập dùng trong kiểm thử. Nó đọc đường dẫn tệp cấu hình từ argv và ghi một dòng metrics JSON khi hoàn tất.

`code/tests/test_runner.py` bao phủ đường đi thành công, đường đi timeout, đường đi crash, bảng ablation và phép kiểm tra tính xác định qua hai lần chạy.

## Vị trí trong chuỗi bài

Bài năm mươi sinh ra giả thuyết. Bài năm mươi mốt lọc ra bất cứ thứ gì tài liệu nghiên cứu đã giải quyết. Bài năm mươi hai chạy thí nghiệm cho những gì còn lại. Bài năm mươi ba đọc kết quả, chạy bài kiểm định ý nghĩa và ghi phán quyết mà bộ điều phối lưu gắn với id giả thuyết.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/literature-retrieval) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/result-evaluator)
