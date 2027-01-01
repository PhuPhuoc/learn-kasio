---
schema: 1
id: multi-agent-software-team
legacyId: phase-19-capstone-projects/10-multi-agent-software-team
title: Đội kỹ thuật phần mềm đa tác nhân
order: 10
numLabel: "10"
durationMin: 2400
type: Capstone
language: Python / TypeScript (tác nhân ), Shell (script worktree)
prereq: Phase 11 (kỹ thuật LLM ), Phase 13 (công cụ ), Phase 14 (tác nhân),
  Phase 15 (tự trị), Phase 16 (đa tác nhân), Phase 17 (hạ tầng)
summary: "Hình dạng năm 2026 của một đội kỹ thuật đa tác nhân đã hội tụ: một
  kiến trúc sư lập kế hoạch, N lập trình viên làm việc song song trong các
  worktree, một người đánh giá gác cổng, một người kiểm thử xác minh. Kiến trúc
  nhà máy của SWE-AF, cách nhắc vai trò của MetaGPT, đồ thị actor có kiểu của
  AutoGen 0.4, Devin của Cognition, và Droids của Factory đều tự mình đi đến
  cùng một hình dạng. Các worktree song song chuyển thời gian đồng hồ thành
  thông lượng. Trạng thái dùng chung và các giao thức bàn giao trở thành bề mặt
  thất bại. Capstone là xây dựng đội ngũ này, đánh giá trên SWE-bench Pro, và
  báo cáo những bàn giao nào hỏng và hỏng thường xuyên ra sao."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md
---

**Phase liên quan:** P11 · P13 · P14 · P15 · P16 · P17

## Vấn đề

Các khung điều khiển lập trình đơn tác nhân chạm trần đối với những tác vụ lớn. Không phải vì bất kỳ tác nhân riêng lẻ nào yếu, mà vì một cửa sổ ngữ cảnh *(chú thích: giới hạn token mô hình nhìn thấy mỗi lượt)* 200k token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* không thể chứa đồng thời một kế hoạch kiến trúc, bốn lát cắt mã nguồn song song, nhận xét của người đánh giá, và đầu ra kiểm thử. Các nhà máy đa tác nhân chia tách bài toán: một kiến trúc sư sở hữu kế hoạch, các lập trình viên sở hữu phần cài đặt trong các worktree song song, một người đánh giá gác cổng, một người kiểm thử xác minh. Kiến trúc "nhà máy" của SWE-AF, các vai trò của MetaGPT, đồ thị actor có kiểu của AutoGen — cả ba cách diễn đạt đều mô tả cùng một hình dạng.

Bề mặt thất bại chính là bàn giao. Kiến trúc sư lập kế hoạch một thứ mà các lập trình viên không thể cài đặt. Các lập trình viên tạo ra những diff xung đột nhau. Người đánh giá phê duyệt một bản sửa bị ảo giác. Người kiểm thử chạy đua với một lập trình viên còn đang viết dở. Bạn sẽ xây dựng một đội như vậy, chạy nó trên 50 issue của SWE-bench Pro, theo dõi mọi bàn giao, và công bố bản mổ xẻ sự cố.

## Khái niệm

Các vai trò là những tác nhân có kiểu. **Kiến trúc sư** (Claude Opus 4.7) đọc issue, viết kế hoạch, và chia nó thành các nhiệm vụ con với giao diện tường minh. **Các lập trình viên** (Claude Sonnet 4.7, N phiên bản song song, mỗi phiên bản trong một `git worktree` + hộp cát *(chú thích: môi trường cô lập để chạy code an toàn (sandbox))* Daytona) cài đặt các nhiệm vụ con một cách độc lập. **Người đánh giá** (GPT-5.4) đọc diff đã hợp nhất và hoặc phê duyệt hoặc yêu cầu các thay đổi cụ thể. **Người kiểm thử** (Gemini 2.5 Pro) chạy bộ kiểm thử trong môi trường cô lập và báo cáo đạt/không đạt kèm các hiện vật.

Giao tiếp đi qua một bảng nhiệm vụ dùng chung (lưu bằng tệp hoặc Redis). Mỗi vai trò tiêu thụ những nhiệm vụ mà nó được phép xử lý. Các bàn giao là những thông điệp có kiểu theo giao thức A2A. Các mối quan tâm phối hợp: giải quyết xung đột hợp nhất (vai trò điều phối hoặc hợp nhất ba chiều tự động), đồng bộ trạng thái dùng chung (kế hoạch được đóng băng khi các lập trình viên bắt đầu; việc lập lại kế hoạch là các sự kiện tách biệt), và gác cổng của người đánh giá (người đánh giá không thể phê duyệt thay đổi của chính mình hoặc thay đổi do mình đề xuất).

Khuếch đại token là chi phí ẩn. Mỗi ranh giới vai trò thêm các prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* tóm tắt và ngữ cảnh bàn giao. Một lượt chạy đơn tác nhân 40 lượt trở thành tổng cộng 160 lượt trên bốn vai trò. Thang đánh giá cân nhắc cụ thể hiệu quả token so với đường cơ sở đơn tác nhân, vì câu hỏi không phải là "đa tác nhân có hoạt động không" mà là "nó có thắng trên mỗi đô la không."

## Kiến trúc

```
GitHub issue URL
      |
      v
Architect (Opus 4.7)
   reads issue, produces plan with subtasks + interfaces
      |
      v
Task board (file / Redis)
      |
   +-- subtask 1 ---+-- subtask 2 ---+-- subtask 3 ---+-- subtask 4 ---+
   v                v                v                v                v
Coder A          Coder B          Coder C          Coder D          (4 parallel)
 (Sonnet)         (Sonnet)         (Sonnet)         (Sonnet)
 worktree A       worktree B       worktree C       worktree D
 Daytona          Daytona          Daytona          Daytona
      |                |                |                |
      +--------+-------+-------+--------+
               v
           merge coordinator  (three-way merge + conflict resolution)
               |
               v
           Reviewer (GPT-5.4)
               |
               v
           Tester  (Gemini 2.5 Pro)  -> passes? -> open PR
                                     -> fails?  -> route back to coder
```

## Bộ công cụ

- Điều phối: LangGraph với trạng thái dùng chung + đồ thị con cho từng tác nhân
- Nhắn tin: giao thức A2A (Google 2025) cho thông điệp có kiểu giữa các tác nhân
- Mô hình: Opus 4.7 (kiến trúc sư), Sonnet 4.7 (lập trình viên), GPT-5.4 (người đánh giá), Gemini 2.5 Pro (người kiểm thử)
- Cô lập worktree: `git worktree add` cho từng lập trình viên + hộp cát Daytona
- Điều phối hợp nhất: hợp nhất ba chiều tùy chỉnh + giải quyết xung đột có LLM làm trung gian
- Đánh giá: SWE-bench Pro (50 issue), các kịch bản SWE-AF, HumanEval++ cho kiểm thử đơn vị
- Quan sát: Langfuse với các span gắn thẻ vai trò, kế toán token theo từng tác nhân
- Triển khai: K8s với mỗi vai trò là một Deployment riêng + HPA theo hàng đợi tồn đọng

![Sơ đồ minh họa](assets/ce-team-handoff.png)

## Xây dựng

1. **Bảng nhiệm vụ.** JSONL lưu bằng tệp với các thông điệp có kiểu: `plan_request`, `subtask`, `diff_ready`, `review_needed`, `test_needed`, `approved`, `rejected`, `replan_needed`. Các tác nhân đăng ký theo thẻ.

2. **Kiến trúc sư.** Đọc issue trên GitHub, chạy Opus 4.7 với một mẫu kế hoạch yêu cầu giao diện nhiệm vụ con tường minh (tệp bị chạm tới, hàm công khai, tác động tới kiểm thử). Phát ra một `plan_request` với DAG các nhiệm vụ con.

3. **Các lập trình viên.** N công nhân song song, mỗi người nhận một nhiệm vụ con từ bảng. Mỗi người tạo một nhánh `git worktree add` mới cùng một hộp cát Daytona. Cài đặt nhiệm vụ con. Phát ra `diff_ready` kèm bản vá + độ lệch kiểm thử.

4. **Điều phối hợp nhất.** Khi mọi lập trình viên xong, hợp nhất ba chiều N nhánh vào một nhánh tạm. Giải quyết xung đột có LLM làm trung gian chỉ khi có chồng lấn ở cấp tệp.

5. **Người đánh giá.** GPT-5.4 đọc diff đã hợp nhất. Không thể phê duyệt các diff do chính nó viết. Phát ra `approved` (không làm gì) hoặc `review_feedback` với các yêu cầu thay đổi cụ thể được chuyển về lập trình viên liên quan.

6. **Người kiểm thử.** Gemini 2.5 Pro chạy bộ kiểm thử trong một hộp cát sạch. Ghi lại các hiện vật. Phát ra `test_passed` hoặc `test_failed` kèm stacktrace. Các kiểm thử thất bại quay lại lập trình viên sở hữu nhiệm vụ con bị lỗi.

7. **Kế toán bàn giao.** Mọi thông điệp vượt qua ranh giới vai trò đều được cấp một span trong Langfuse với kích thước tải và mô hình được dùng. Tính khuếch đại token theo nhiệm vụ con (coder_tokens + reviewer_tokens + tester_tokens + architect_share / coder_tokens).

8. **Đánh giá.** Chạy trên 50 issue của SWE-bench Pro. So sánh pass@1 và số đô la trên mỗi issue được giải quyết với đường cơ sở đơn tác nhân (một Sonnet 4.7 trong một worktree duy nhất).

9. **Mổ xẻ sự cố.** Với mỗi issue thất bại, xác định bàn giao nào đã hỏng (kế hoạch quá mơ hồ, xung đột hợp nhất, người đánh giá phê duyệt nhầm, kiểm thử chập chờn). Tạo biểu đồ tần suất thất bại bàn giao.

## Sử dụng

```
$ team run --issue https://github.com/acme/widget/issues/842
[architect] plan: 4 subtasks (parser, cache, api, migration)
[board]     dispatched to 4 coders in parallel worktrees
[coder-A]   subtask parser  -> 42 lines, tests pass locally
[coder-B]   subtask cache   -> 88 lines, tests pass locally
[coder-C]   subtask api     -> 31 lines, tests pass locally
[coder-D]   subtask migration -> 19 lines, tests pass locally
[merge]     3-way merge: 0 conflicts
[reviewer]  comments on cache (thread pool sizing); routed to coder-B
[coder-B]   revision: 92 lines; submits
[reviewer]  approved
[tester]    all 412 tests pass
[pr]        opened #3382   4 coders, 1 revision, $4.90, 18m
```

## Nộp bài

`outputs/skill-multi-agent-team.md` là sản phẩm bàn giao. Được cho một URL issue và mức độ song song, đội ngũ tạo ra một PR sẵn sàng hợp nhất kèm kế toán token theo từng vai trò.

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | pass@1 trên SWE-bench Pro | Tập con 50 issue đã đối chiếu, pass@1 |
| 20 | Tốc độ tăng nhờ song song | Thời gian đồng hồ so với đường cơ sở đơn tác nhân |
| 20 | Chất lượng đánh giá | Tỉ lệ phê duyệt nhầm trên phép thử chèn lỗi |
| 20 | Hiệu quả token | Tổng token trên mỗi issue được giải so với đơn tác nhân |
| 15 | Kỹ thuật phối hợp | Giải quyết xung đột hợp nhất, biểu đồ tần suất thất bại bàn giao |
| **100** | | |

## Bài tập

1. Chèn một lỗi hiển nhiên vào một diff giữa lượt chạy (thêm `return None` trước thân chính). Đo tỉ lệ phê duyệt nhầm của người đánh giá. Tinh chỉnh prompt của người đánh giá cho tới khi tỉ lệ phê duyệt nhầm dưới 5%.

2. Giảm xuống còn hai lập trình viên (kiến trúc sư + hai lập trình viên + người đánh giá + người kiểm thử, mỗi lập trình viên chạy hai nhiệm vụ con tuần tự). So sánh thời gian đồng hồ và tỉ lệ vượt qua.

3. Thay điều phối hợp nhất bằng một ràng buộc đơn người ghi (các nhiệm vụ con chạm vào các tập tệp không giao nhau). Đo gánh nặng lập kế hoạch đặt lên kiến trúc sư.

4. Đổi người đánh giá từ GPT-5.4 sang Claude Opus 4.7. Đo tỉ lệ phê duyệt nhầm và độ lệch chi phí token.

5. Thêm vai trò thứ năm: người viết tài liệu (Haiku 4.5). Sau khi đánh giá, nó tạo một mục changelog. Đo xem chất lượng tài liệu có biện minh cho khoản chi token thêm không.

## Thuật ngữ chính

| Thuật ngữ | Người ta thường nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| Worktree song song | "Nhánh cô lập" | `git worktree add` tạo một cây làm việc mới cho mỗi lập trình viên |
| Bảng nhiệm vụ | "Bus thông điệp dùng chung" | Kho lưu tệp hoặc Redis các thông điệp có kiểu mà các tác nhân đăng ký |
| Bàn giao | "Ranh giới vai trò" | Mọi thông điệp đi từ ngữ cảnh của vai trò này sang vai trò khác |
| Khuếch đại token | "Chi phí phụ trội đa tác nhân" | Tổng token trên các vai trò / token đơn tác nhân cho cùng tác vụ |
| Giao thức A2A | "Tác nhân-tới-tác nhân" | Đặc tả năm 2025 của Google cho thông điệp có kiểu giữa các tác nhân |
| Điều phối hợp nhất | "Bộ tích hợp" | Thành phần chạy hợp nhất ba chiều và hòa giải xung đột |
| Phê duyệt nhầm | "Ảo giác của người đánh giá" | Người đánh giá phê duyệt một diff có lỗi đã biết |

## Đọc thêm

- [Kiến trúc nhà máy SWE-AF](https://github.com/Agent-Field/SWE-AF) — nhà máy đa tác nhân tham chiếu năm 2026
- [MetaGPT](https://github.com/FoundationAgents/MetaGPT) — khung đa tác nhân dựa trên vai trò
- [AutoGen v0.4](https://github.com/microsoft/autogen) — khung actor có kiểu của Microsoft
- [Cognition AI (Devin)](https://cognition.ai) — sản phẩm tham chiếu
- [Factory Droids](https://www.factory.ai) — sản phẩm tham chiếu thay thế
- [Giao thức Google A2A](https://a2a-protocol.org/latest/) — đặc tả nhắn tin giữa các tác nhân
- [Tài liệu git worktree](https://git-scm.com/docs/git-worktree) — lớp nền tảng cô lập
- [SWE-bench Pro](https://www.swebench.com) — mục tiêu đánh giá

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/code-migration-agent) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/llm-observability-dashboard)
