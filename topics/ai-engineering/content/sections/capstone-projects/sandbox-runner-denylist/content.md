---
schema: 1
id: sandbox-runner-denylist
legacyId: phase-19-capstone-projects/26-sandbox-runner-denylist
title: Bộ chạy hộp cát (sandbox) với danh sách cấm và giam con đường tệp
order: 24
numLabel: "26"
durationMin: 90
type: Xây dựng
language: Python (thư viện chuẩn)
prereq: Phase 19 · 25 (cổng kiểm chứng và ngân sách quan sát), Phase 14 · 33
  (hướng dẫn dưới dạng ràng buộc), Phase 14 · 38 (cổng kiểm chứng)
summary: Cổng kiểm chứng quyết định một lời gọi công cụ có nên chạy hay không.
  Hộp cát quyết định điều gì xảy ra khi nó chạy. Bài học này cung cấp một bộ
  chạy tiến trình con từ chối các tệp thực thi nguy hiểm, từ chối các dạng argv
  nguy hiểm, giam mọi đường dẫn tệp vào một gốc dự án, cắt ngắn phần đầu ra quá
  lớn, và diệt các tiến trình chạy loạn khi hết thời gian thực. Đây là lớp thứ
  hai trong hai lớp nằm giữa mô hình và hệ điều hành.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/26-sandbox-runner-denylist/docs/en.md
---

## Mục tiêu học tập

- Xây dựng lớp `Sandbox` bọc `subprocess.run` với thời gian chờ, bắt đầu ra, và cắt ngắn.
- Từ chối một lệnh theo tên dựa trên danh sách cấm và theo cấu trúc dựa trên bộ kiểm tra argv.
- Từ chối mọi đối số đường dẫn phân giải ra ngoài gốc dự án đã khai báo.
- Từ chối các ký tự siêu dữ shell khi chế độ shell đang tắt.
- Trả về một `SandboxResult` có cấu trúc mà lớp quan sát hạ nguồn và bộ khung đánh giá (eval) có thể tiếp nhận.

## Vấn đề

Một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* lập trình có thể chạy lệnh shell có thể cài cửa hậu, đánh cắp khóa, làm hỏng máy tính xách tay của lập trình viên, và tiêu tốn hóa đơn đám mây chỉ trong một lượt. Cách phòng thủ ít tốn kém nhất là không cho nó shell. Cách ít tốn kém thứ hai là một hộp cát *(chú thích: môi trường cô lập để chạy code an toàn (sandbox))* nói không với một danh sách mẫu chính xác.

Ba loại thất bại lặp lại trong dấu vết (trace) của tác nhân.

Loại thứ nhất là các tệp thực thi nguy hiểm. Một mô hình bị áp lực sửa lỗi đường dẫn sẽ thử `sudo`, `chmod -R 777`, `rm -rf`, `mkfs`, `dd`. Không cái nào trong số này thuộc về một lần chạy tác nhân. Danh sách cấm bắt chúng theo tên và theo bí danh.

Loại thứ hai là các mánh argv. Một mô hình đã được bảo là không có shell sẽ tuồn một cuộc tấn công qua một thông dịch viên: `python3 -c "import os; os.system('rm -rf /')"`, `bash -c '...'`, `node -e '...'`, `perl -e '...'`. Hộp cát cần biết rằng bất kỳ thông dịch viên nào chạy với cờ kiểu `-c` chỉ là một lời gọi shell với thêm vài bước.

Loại thứ ba là thoát khỏi đường dẫn. Mô hình được bảo đọc `./src/main.py` nhưng lại đọc `../../etc/passwd`. Hộp cát giam mọi đối số đường dẫn bằng cách phân giải nó qua `os.path.realpath` và khẳng định tiền tố.

Hộp cát không phải là ranh giới bảo mật theo nghĩa hệ điều hành. Một kẻ tấn công quyết tâm có thể thực thi mã vẫn có thể thoát ra. Hộp cát là một rào chắn (guardrail) lúc phát triển: nó làm cho các chế độ thất bại phổ biến trở nên ồn ào và ngăn tác nhân gây thiệt hại chỉ vì sự vụng về.

## Khái niệm

```mermaid
flowchart TD
  Call[ToolCall<br/>already passed gate chain] --> Run["Sandbox.run()"]
  Run --> S1[1. resolve executable against denylist<br/>rm, sudo, mkfs, ...]
  S1 --> S2[2. inspect argv<br/>interpreter -c, shell metachars when shell=False]
  S2 --> S3[3. resolve path-like arguments<br/>against project_root via realpath]
  S3 --> S4[4. spawn subprocess<br/>capture, wall-clock timeout, env scrub]
  S4 --> S5[5. truncate stdout/stderr to max_output_bytes]
  S5 --> Result[SandboxResult<br/>exit_code, stdout, stderr,<br/>truncated, timed_out, denied, reason]
```

Hộp cát có bốn trục từ chối: tên, argv, đường dẫn, cấu trúc. Mỗi trục là một hàm thuần của lời gọi, chưa có tiến trình con nào cả. Tiến trình con chỉ được sinh ra sau khi mọi trục đã qua.

Mã thoát của `SandboxResult` là các mã quy ước: 0 thành công, khác 0 thất bại, cộng thêm ba mã gửi tín hiệu cho bị từ chối (-100), quá thời gian (-101), và bị cắt ngắn (mã thoát là mã thật, với một cờ được bật). Các bài học hạ nguồn đọc kết quả có cấu trúc này thay vì phân tích stderr.

![Sơ đồ minh họa](assets/cg-path-jail.png)

## Kiến trúc

```mermaid
flowchart LR
  Harness[AgentHarness<br/>lesson 20-25] -->|call| Sandbox[Sandbox<br/>denylist<br/>path jail<br/>argv inspect<br/>timeout<br/>truncation]
  Sandbox -->|exec| Popen[subprocess.Popen]
  Sandbox --> Result[SandboxResult]
```

Danh sách cấm là một frozenset gồm các tên cơ sở của tệp thực thi. Các bí danh (`/bin/rm`, `/usr/bin/rm`) đều phân giải về cùng tên cơ sở. Bộ kiểm tra argv biết hình dạng của thông dịch viên: bất kỳ argv nào mà argv[0] là một thông dịch viên và một đối số phía sau bắt đầu bằng `-c` hoặc `-e` đều bị từ chối. Các ký tự siêu dữ shell (`;`, `|`, `&`, `>`, `<`, dấu backtick, `$()`) gây từ chối khi lời gọi không yêu cầu shell một cách tường minh.

Việc giam đường dẫn là phần tinh tế nhất. Hộp cát nhận một `project_root` lúc khởi tạo. Mọi đối số trông giống đường dẫn (chứa `/` hoặc khớp với một tệp đang tồn tại) được chuẩn hóa qua `os.path.realpath`, rồi được kiểm tra so với realpath của gốc dự án. Nếu đích sau khi phân giải không nằm dưới gốc, từ chối. Các nỗ lực thoát qua liên kết mềm (một liên kết mềm trong gốc dự án trỏ ra ngoài) bị chặn bằng cách kiểm tra realpath chứ không phải đường dẫn nguyên văn.

## Những gì bạn sẽ xây dựng

Phần triển khai là `main.py` cộng với một thư mục tests.

1. Dataclass `SandboxResult`: exit_code, stdout, stderr, truncated, timed_out, denied, reason, duration_ms.
2. Dataclass `SandboxConfig`: project_root, max_output_bytes, timeout_seconds, denylist, interpreter_block.
3. Lớp `Sandbox`: `run(argv, *, shell=False, cwd=None)` trả về một `SandboxResult`.
4. Các hàm trợ giúp từ chối nội bộ: `_check_executable_denylist`, `_check_argv_interpreter`, `_check_shell_metachars`, `_check_path_jail`.
5. Cắt ngắn đầu ra với một cờ `truncated` rõ ràng và một dòng đánh dấu trong luồng bắt được.
6. Bản demo ở cuối: một chuỗi các lời gọi hợp lệ và đối kháng. Mỗi lời gọi được hiển thị cùng kết quả của nó.

Hộp cát dùng `subprocess.run` với `shell=False` theo mặc định và `capture_output=True`. Thời gian chờ theo đồng hồ thực dùng đối số `timeout`; khi `TimeoutExpired`, hộp cát diệt nhóm tiến trình và tổng hợp một SandboxResult.

## Vì sao đây không phải hộp cát thật

Hộp cát của bài học không dùng namespaces, cgroups, seccomp, gVisor, Firecracker, hay bất kỳ cô lập nào ở mức nhân. Bất cứ thứ gì tiến trình con làm được, hộp cát đều làm được. Sự bảo vệ mang tính cấu trúc: tác nhân bị từ chối những lời gọi nguy hiểm phổ biến nhất, và sự từ chối ồn ào đi vào lớp quan sát thay vì chạy một cách âm thầm.

Với các tác nhân trong môi trường sản xuất, bạn chồng thêm: chạy trong một container Docker không có đặc quyền, chạy trong một microVM, bỏ các capability, gắn gốc dự án chỉ đọc và một thư mục tạm đọc-ghi, đặt ulimit cho bộ nhớ và CPU, làm sạch môi trường về một danh sách cho phép an toàn đã biết. Bài 29 làm một phần trong số này. Cô lập ở mức hệ điều hành nằm ngoài phạm vi bài học này.

## Chạy nó

```bash
cd phases/19-capstone-projects/26-sandbox-runner-denylist
python3 code/main.py
python3 -m pytest code/tests/ -v
```

Bản demo tạo một thư mục tạm, thả một tệp sạch vào đó, rồi chạy một loạt lời gọi. Các lời gọi hợp lệ thành công. Các lời gọi bị từ chối trả về SandboxResult với `denied=True` và một lý do. Các lần quá thời gian trả về `timed_out=True`. Việc cắt ngắn đặt `truncated=True`. Bản demo in một bảng JSON các kết quả và thoát mã 0.

## Cách bài này khớp với phần còn lại của Track A

Bài 25 tạo ra chuỗi cổng (gate chain). Bài 26 là bộ thực thi chạy sau một cổng ALLOW. Bộ khung đánh giá của bài 27 so sánh kết quả hộp cát với mã thoát mong đợi theo từng nhiệm vụ. Bài 28 phát ra một span `gen_ai.tool.execution` quanh mỗi lần gọi `Sandbox.run`. Bản demo đầu-cuối của bài 29 nối một tác nhân lập trình thật qua cả hai lớp.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/verification-gates-observation-budget) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/eval-harness-fixture-tasks)
