---
schema: 1
id: coding-agent-landscape
legacyId: phase-15-autonomous-systems/09-coding-agent-landscape
title: Bức tranh tác nhân lập trình tự chủ năm 2026
order: 9
numLabel: "09"
durationMin: 45
type: Tìm hiểu
language: Python (thư viện chuẩn, CodeAct vs JSON tool-call comparison)
prereq: Phase 14 · 07 (Dẫn chiếu dùng công cụ của bài gốc), Phase 15 · 01 (Tác
  nhân chạy dài).
summary: Theo các mốc bài gốc tổng hợp, SWE-bench Verified tăng từ 4% lên 80,9%
  trong chưa tới ba năm. Cùng Claude Sonnet 4.5 đạt 43,2% với SWE-agent v1 và
  59,8% trong Cline tự chủ. Khung quanh mô hình đóng góp đáng kể. OpenHands,
  trước đây là OpenDevin, là nền tảng MIT tích cực phát triển, dùng CodeAct để
  chạy hành động Python trong sandbox. Trong SWE-bench Verified, 161/500 tác vụ
  chỉ đổi 1–2 dòng. SWE-bench Pro với tác vụ lớn hơn cho các hệ tiên tiến trong
  khoảng 23–59%.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/15-autonomous-systems/09-coding-agent-landscape/docs/en.md
---

## Vấn đề

Khi chọn tác nhân, đo độ tin cậy đầu cuối trên tác vụ đại diện cho công việc và với đúng khung định dùng ở production.

Từ 2022 đến 2026, lớp truy xuất, lập kế hoạch, sandbox, vòng sửa và xác minh, cùng định dạng phản hồi đều cho thấy ảnh hưởng. Sonnet 4.5 đạt 43,2% trên SWE-bench Verified ở SWE-agent v1 và 59,8% với khung tự chủ Cline, chênh 16,6 điểm phần trăm dù cùng trọng số. Vòng chạy đầy đủ quyết định trải nghiệm.

Benchmark gần bão hòa có thể che hồi quy. 161 trong 500 tác vụ Verified chỉ cần tối đa hai dòng, kéo điểm đầu bảng lên. Với phân phối như SWE-bench Pro, tác vụ đòi đổi từ 10 dòng theo mô tả gốc, điểm của cùng nhóm dẫn đầu còn 23–59%.

## Khái niệm

### SWE-bench

SWE-bench (Jimenez và cộng sự) lấy issue GitHub thật có patch chuẩn và yêu cầu agent tạo patch cho bộ test đạt. Verified (OpenAI, 2024) là tập con 500 tác vụ do người tuyển chọn, đã lọc tác vụ mơ hồ hoặc hỏng. Pro gồm tác vụ khó hơn và điểm hệ tiên tiến trong khoảng 23–59% theo số liệu bài dẫn.

### Đường tăng 2022–2026

- **2022.** Mô hình nghiên cứu đạt khoảng 4% trên SWE-bench thô theo mốc bài gốc.
- **2024.** GPT-4 dùng khung kiểu Devin đạt khoảng 14%, SWE-agent khoảng 12%.
- **2025.** Claude 3.5/3.7 Sonnet trong Aider và SWE-agent đạt khoảng 40–55%.
- **2026.** Sonnet 4.5 và đối thủ frontier đạt khoảng 70% đến trên 80% với Verified. Bảng Epoch *(chú thích: một lượt xem hết tập dữ liệu huấn luyện)* AI theo dõi các kết quả.

Ba nguồn đóng góp là mô hình nền, khung chạy có CodeAct, phản tư hay bộ xác minh, và benchmark Verified loại bớt nhiễu. Các mốc dùng tập và khung khác nhau, nên đọc như lịch sử báo cáo.

### CodeAct và lời gọi công cụ JSON

OpenHands (All-Hands-AI, arXiv:2407.16741, trước là OpenDevin) cho mô hình phát Python để kernel kiểu Jupyter chạy trong sandbox. Agent có thể lặp qua tệp, ghép công cụ và bắt ngoại lệ trong một hành động.

- **Lời gọi JSON.** Mỗi hành động là một lượt, dễ audit, ít khả năng ghép lệnh và đi qua validator tường minh.
- **CodeAct.** Một hành động có thể là cả chương trình, ghép được nhiều bước và cần sandbox chặt. OpenHands dùng cô lập Docker. Hậu quả của lỗi phụ thuộc quyền runtime.

Cả hai dùng ở production. CodeAct phổ biến ở OpenHands, smolagents và các nền tảng mở. JSON phổ biến trong dịch vụ được quản lý như Anthropic Managed Agents và OpenAI Assistants, nơi nhà cung cấp kiểm executor.

### Khung tác nhân trong bối cảnh năm 2026

| Khung | Giấy phép | Mô hình chạy | Đặc điểm |
|---|---|---|---|
| OpenHands (OpenDevin) | MIT | CodeAct trong Docker | Nền tảng mở phát triển tích cực, phát lại luồng sự kiện |
| SWE-agent | MIT | Agent-Computer Interface (ACI) | Khung SWE-bench đầu cuối từ sớm |
| Aider | Apache-2 | Sửa theo diff trong repo cục bộ | Khung nhỏ, ổn định với hồi quy |
| Cline | Apache-2 | Tác nhân VS Code có chính sách công cụ | Khung mở có điểm cao với Sonnet 4.5 theo bài |
| Devin (Cognition) | Độc quyền | VM quản lý và planner | Sản phẩm tiên phong kiểu “AI software engineer” |
| Claude Code | Độc quyền | Chế độ quyền và routine | Bài 10 mô tả chi tiết |

### Vì sao khung quan trọng

Một phiên lập trình là quỹ đạo dài theo bài 01 và chịu tác động tích lũy của độ tin cậy từng bước. Ba chỗ khung giúp tăng điểm:

1. **Truy xuất.** Tìm đúng tệp là nút thắt khó thấy. SWE-agent dùng ACI, OpenHands dùng chỉ mục tệp và Aider dùng repo map.
2. **Vòng xác minh.** Chạy test, đọc stack trace và sửa lại có thể tạo chênh trên 10 điểm ở SWE-bench.
3. **Khoanh vùng lỗi.** Sandbox có rollback khi lỗi giữ thiệt hại khỏi lan. Cùng mô hình có thể cho hành vi rất khác nếu thêm vòng kiểm.

### Bão hòa benchmark và phân phối thực tế

Tác giả OpenHands và Epoch AI lưu ý 161/500 tác vụ Verified chỉ cần đổi 1–2 dòng. Điểm cao một phần đến từ nhóm dễ. Bài dùng Pro làm ví dụ phân phối thay đổi từ 10 dòng, với mức điểm 23–59% ngay cả ở nhóm tiên tiến.

Khi chọn agent, tạo một tập kiểu Pro từ backlog lỗi của mình để kết quả đo đại diện cho việc định giao.

```mermaid
flowchart TD
    N0["Claude Sonnet 4.5"]
    N1["SWE-agent v1 và ACI"]
    N2["Cline tự chủ"]
    N3["Kết quả 43,2%"]
    N4["Kết quả 59,8%"]
    N5["So trên SWE-bench Verified"]
    N0 --> N1
    N0 --> N2
    N1 --> N3
    N2 --> N4
    N3 --> N5
    N4 --> N5
```

[Hình PNG · Cùng mô hình và tập tác vụ, hai khung chạy](/api/media/ai-engineering/sections/autonomous-systems/assets/09-coding-agent-landscape.png)

## Thực hành

[`code/main.py`](/api/resources/ai-engineering/autonomous-systems/coding-agent-landscape/code/main.py) so hai khung trên cùng tập tác vụ nhỏ. Khung JSON thực hiện một hành động mỗi lượt. Khung CodeAct mô phỏng một đoạn Python mỗi hành động. Hai bên dùng cùng mô hình giả tất định để cô lập tác động của khung. CodeAct giải nhiều việc hơn trong ít lượt hơn và có phạm vi tác động mỗi hành động rộng hơn.

## Áp dụng vào dự án

[`outputs/skill-scaffold-audit.md`](/api/resources/ai-engineering/autonomous-systems/coding-agent-landscape/outputs/skill-scaffold-audit.md) kiểm chất lượng truy xuất, có bộ xác minh hay không, mức cô lập sandbox và mức khớp của benchmark trước khi chọn khung.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/autonomous-systems/coding-agent-landscape/code/main.py). Mỗi khung cần bao nhiêu lượt trên cùng tác vụ? Phạm vi tác động mỗi hành động ra sao?
2. Đọc bài OpenHands (arXiv:2407.16741). Chọn một kiểu lỗi CodeAct được nêu và viết một câu về lúc lỗi có thể chi phối production.
3. Chọn việc trong backlog lỗi cần đổi ít nhất 10 dòng ở hai tệp. Ước lượng xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* hoàn thành đầu cuối của mô hình tiên tiến dưới lời gọi JSON và CodeAct. Giải thích chênh lệch.
4. Loại 161 bài Verified một tệp, 1–2 dòng khỏi cách tính. Bảng xếp hạng thay đổi thế nào?
5. Đọc bài giới thiệu Verified của OpenAI. Giải thích cách loại tác vụ mơ hồ và nêu một loại lỗi còn có thể lọt.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| SWE-bench | Benchmark lập trình | Issue GitHub thật có patch tham chiếu và test |
| SWE-bench Verified | Tập con tuyển chọn | 500 tác vụ do con người lọc, vẫn có nhóm dễ |
| SWE-bench Pro | Tập thử khó hơn | Tác vụ thay đổi lớn hơn, hệ frontier đạt khoảng 23–59% theo bài |
| CodeAct | Code làm hành động | Agent phát Python, kernel kiểu Jupyter chạy trong sandbox |
| JSON tool call | Gọi hàm | Hành động có payload JSON được kiểm trước khi chạy |
| Scaffold | Khung tác nhân | Lớp truy xuất, lập kế hoạch, thực thi và xác minh quanh mô hình |
| ACI | Agent-Computer Interface | Bộ lệnh SWE-agent thiết kế cho mô hình |
| Verifier loop | Chạy test và thử lại | Chạy test, đọc đầu ra rồi sửa patch |

## Đọc thêm

- Benchmark gốc và phương pháp. [Jimenez et al. — SWE-bench](https://www.swebench.com/)
- Phương pháp xây dựng tập con Verified. [OpenAI — Introducing SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/)
- Kiến trúc CodeAct và luồng sự kiện. [Wang et al. — OpenHands: An Open Platform for AI Software Developers](https://arxiv.org/abs/2407.16741)
- Điểm được cập nhật theo thời gian. [Epoch AI — SWE-bench leaderboard](https://epoch.ai/benchmarks)
- Cách đọc độ tin cậy của tác nhân lập trình chạy dài. [Anthropic — Measuring agent autonomy](https://www.anthropic.com/research/measuring-agent-autonomy)

---

[← Bài trước](/topics/ai-engineering/sections/autonomous-systems/lessons/bounded-self-improvement) · [Mục lục Phase 15](/topics/ai-engineering/sections/autonomous-systems) · [Bài sau →](/topics/ai-engineering/sections/autonomous-systems/lessons/claude-code-permission-modes)
