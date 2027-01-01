---
schema: 1
id: code-migration-agent
legacyId: phase-19-capstone-projects/09-code-migration-agent
title: Tác nhân di chuyển mã (Nâng cấp Ngôn ngữ / Runtime ở cấp Repo)
order: 9
numLabel: "09"
durationMin: 1800
type: Capstone
language: Python (tác nhân ), Java / Python (mục tiêu), TypeScript (bảng điều khiển)
prereq: Phase 5 (NLP), Phase 7 (transformers), Phase 11 (kỹ thuật LLM ), Phase
  13 (công cụ ), Phase 14 (tác nhân), Phase 15 (tự trị), Phase 17 (hạ tầng)
summary: "MigrationBench của Amazon (Java 8 lên 17) và trình di chuyển
  Py2-sang-Py3 của Google App Engine đã đặt ra chuẩn mực năm 2026. OpenRewrite
  của Moderne thực hiện các bản viết lại AST mang tính xác định ở quy mô lớn.
  Grit nhắm tới cùng bài toán đó bằng DSL kiểu codemod. Mô hình production kết
  hợp cả hai: một lớp nền tảng xác định cho các bản viết lại an toàn cộng với
  một lớp tác nhân cho những trường hợp mơ hồ, một hộp cát cho bản dựng theo
  từng nhánh, và một khung kiểm thử chuyển xanh trước khi PR được mở. Capstone
  là di chuyển 50 repo thật và công bố tỉ lệ vượt qua cùng phân loại các dạng
  lỗi."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/09-code-migration-agent/docs/en.md
---

**Phase liên quan:** P5 · P7 · P11 · P13 · P14 · P15 · P17

## Vấn đề

Di chuyển mã quy mô lớn là một trong những ứng dụng production sạch sẽ nhất của các tác nhân lập trình năm 2026. Chân lý hiển nhiên (bộ kiểm thử có vượt qua sau khi di chuyển không?), phần thưởng *(chú thích: điểm số dạy tác nhân hành vi nào là tốt (reward))* là thật (di chuyển cả đội Java 8 là một dự án tốn cả đầu người), và các bộ đánh giá chuẩn *(chú thích: bộ bài kiểm tra cố định để so sánh mô hình)* là công khai (tập con 50 repo của MigrationBench). OpenRewrite của Moderne xử lý phía xác định. Lớp tác nhân xử lý mọi thứ mà các recipe của OpenRewrite không làm được: những bản viết lại mơ hồ, hiện tượng trượt phiên bản công cụ dựng, cú pháp hiếm gặp, và đứt gãy phụ thuộc bắc cầu.

Bạn sẽ xây dựng một tác nhân nhận một repo Java 8 (hoặc repo Python 2) và tạo ra một nhánh đã di chuyển có CI xanh. Bạn sẽ đo tỉ lệ vượt qua, mức bảo toàn độ phủ kiểm thử, chi phí trên mỗi repo, và xây dựng phân loại các dạng lỗi. Phép so sánh trực tiếp với đường cơ sở chỉ dùng công cụ xác định sẽ cho bạn biết giá trị thật sự của tác nhân nằm ở đâu.

## Khái niệm

Đường ống có hai lớp. **Lớp nền tảng xác định** (OpenRewrite cho Java, libcst cho Python) thực hiện phần lớn các bản viết lại cơ học một cách an toàn: import, chữ ký hàm, chỉnh sửa an toàn null, try-with-resources, thay thế API đã lỗi thời. Nó nhanh và tạo ra các diff có thể kiểm toán. **Lớp tác nhân** (OpenAI Agents SDK hoặc LangGraph trên Claude Opus 4.7 và GPT-5.4-Codex) xử lý những trường hợp mà recipe không làm được: nâng cấp tệp dựng (Maven/Gradle/pyproject), xung đột phụ thuộc bắc cầu, bài kiểm thử chập chờn, chú thích tùy chỉnh.

Mỗi repo được cấp một hộp cát *(chú thích: môi trường cô lập để chạy code an toàn (sandbox))* Daytona với runtime đích được cài sẵn. Tác nhân lặp lại: chạy bản dựng, phân loại lỗi, áp dụng bản sửa, chạy lại. Các giới hạn cứng: 30 phút mỗi repo, 8 đô la mỗi repo, 20 lượt tác nhân. Nếu toàn bộ kiểm thử vượt qua và độ phủ giảm không quá 2 điểm phần trăm, nhánh sẽ mở một PR. Nếu không, repo được xếp vào một lớp lỗi kèm bằng chứng.

Phân loại lỗi chính là sản phẩm bàn giao. Trên 50 repo, điều gì đã hỏng? Phụ thuộc bắc cầu? Chú thích tùy chỉnh? Phiên bản công cụ dựng? Kiểm thử chập chờn không liên quan đến di chuyển? Mỗi lớp có một số đếm và một diff mẫu. Những người viết recipe sau này có thể nhắm vào ba lớp đứng đầu.

## Kiến trúc

```
target repo
      |
      v
OpenRewrite / libcst deterministic recipes
   (safe, fast, auditable, ~70-80% of fixes)
      |
      v
Daytona sandbox per branch
      |
      v
agent loop (Claude Opus 4.7 / GPT-5.4-Codex):
   - run build -> capture failures
   - classify failures (build, test, lint)
   - apply fix (patch or retry recipe)
   - rerun
   - budget: 30 min, $8, 20 turns
      |
      v
test + coverage delta gate
      |
      v (passed)
open PR
      |
      v (failed)
file under failure class + attach repro
```

## Bộ công cụ

- Lớp nền tảng xác định: OpenRewrite (Java) hoặc libcst (Python)
- Tác nhân: OpenAI Agents SDK hoặc LangGraph trên Claude Opus 4.7 + GPT-5.4-Codex
- Hộp cát: devcontainer Daytona theo từng nhánh, cài sẵn runtime đích (Java 17 / Python 3.12)
- Hệ thống dựng: Maven, Gradle, uv (Python)
- Bộ đánh giá chuẩn: tập con 50 repo của Amazon MigrationBench (Java 8 lên 17), các repo Google App Engine Py2-sang-Py3
- Khung kiểm thử: trình chạy song song, độ phủ qua Jacoco (Java) hoặc coverage.py (Python)
- Quan sát: Langfuse + gói trace theo từng repo với mọi đoạn diff
- Bảng điều khiển: bảng phân loại lỗi với số đếm theo lớp và các diff mẫu

![Sơ đồ minh họa](assets/ce-migration-funnel.png)

## Xây dựng

1. **Lượt recipe.** Chạy các recipe OpenRewrite (Java) hoặc libcst (Python) trước. Bắt lấy 70-80% các ca di chuyển mang tính cơ học. Commit thành commit "recipe".

2. **Thử bản dựng.** Hộp cát Daytona: cài runtime đích, chạy bản dựng. Nếu xanh, chuyển sang kiểm thử. Nếu đỏ, giao cho tác nhân.

3. **Vòng lặp tác nhân.** LangGraph với các công cụ: `run_build`, `read_file`, `edit_file`, `run_test`, `git_diff`. Tác nhân phân loại lỗi (phụ thuộc, cú pháp, kiểm thử, công cụ dựng) và áp dụng một bản sửa có mục tiêu. Chạy lại.

4. **Giới hạn ngân sách.** 30 phút đồng hồ thực mỗi repo, chi phí 8 đô la, 20 lượt tác nhân. Mọi vi phạm đều dừng và xếp vào "budget_exhausted" kèm diff hiện tại.

5. **Cổng kiểm thử + độ phủ.** Sau khi bản dựng chuyển xanh, chạy bộ kiểm thử. So sánh độ phủ với repo gốc. Nếu độ phủ giảm hơn 2 điểm phần trăm, xếp vào "coverage_regression".

6. **Mở PR.** Khi thành công, đẩy nhánh, mở PR kèm diff và bản tóm tắt các recipe đã áp dụng và những commit do tác nhân viết.

7. **Phân loại lỗi.** Với mỗi repo thất bại, gắn một lớp: `dep_upgrade_required`, `build_tool_drift`, `custom_annotation`, `test_flake`, `syntax_edge_case`, `budget_exhausted`. Xây dựng bảng điều khiển.

8. **Chạy 50 repo.** Thực thi trên tập con MigrationBench. Báo cáo tỉ lệ vượt qua theo lớp, chi phí mỗi repo, mức bảo toàn độ phủ, và so sánh với đường cơ sở chỉ dùng công cụ xác định.

## Sử dụng

```
$ migrate legacy-java-service --target java17
[recipe]   27 rewrites applied (JUnit 4->5, HashMap initializer, try-with-resources)
[build]    FAIL: cannot find symbol sun.misc.BASE64Encoder
[agent]    turn 1 classify: removed_jdk_api
[agent]    turn 2 apply: sun.misc.BASE64Encoder -> java.util.Base64
[build]    OK
[tests]    412/412 passing; coverage 84.1% -> 84.3%
[pr]       opened #1841  cost=$3.20  turns=4
```

## Nộp bài

`outputs/skill-migration-agent.md` là sản phẩm bàn giao. Được cho một repo, nó thực thi các recipe xác định rồi một vòng lặp tác nhân để tạo ra một nhánh đã di chuyển xanh, hoặc xếp repo vào một lớp phân loại.

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | Tỉ lệ vượt qua MigrationBench | pass@1 trên tập con 50 repo |
| 20 | Bảo toàn độ phủ kiểm thử | Độ lệch độ phủ trung bình so với bản gốc |
| 20 | Chi phí mỗi repo được di chuyển | $/repo trên các lượt vượt qua |
| 20 | Tích hợp tác nhân / công cụ xác định | Tỉ lệ bản sửa do OpenRewrite xử lý so với do tác nhân viết |
| 15 | Báo cáo phân tích lỗi | Mức đầy đủ của phân loại kèm ví dụ mẫu |
| **100** | | |

## Bài tập

1. Chạy đường ống di chuyển chỉ với OpenRewrite (không có tác nhân). So sánh tỉ lệ vượt qua với toàn bộ đường ống. Xác định những trường hợp mà chỉ riêng tác nhân tạo nên khác biệt.

2. Cài đặt một bước kiểm tra "lint-clean": sau khi di chuyển, chạy trình lint phong cách (spotless cho Java, ruff cho Python). Làm PR thất bại nếu xuất hiện lỗi lint mới. Đo tỉ lệ "bảo toàn độ phủ nhưng hồi quy phong cách".

3. Thêm bộ tối ưu "diff tối thiểu": sau khi nhánh của tác nhân vượt qua kiểm thử, cắt bớt các thay đổi không cần thiết bằng một lượt thứ hai. Báo cáo mức giảm kích thước diff.

4. Mở rộng sang phép di chuyển thứ ba: Node 18 lên Node 22. Tái sử dụng phần bọc hộp cát; thay lớp recipe bằng một codemod tùy chỉnh.

5. Đo thời gian tới bản dựng xanh đầu tiên (TTFGB) như một chỉ số trải nghiệm người dùng. Mục tiêu: p50 dưới 10 phút.

## Thuật ngữ chính

| Thuật ngữ | Người ta thường nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| Lớp nền tảng xác định | "Trình máy recipe" | OpenRewrite / libcst: viết lại AST khai báo với đảm bảo an toàn |
| Codemod | "Chương trình sửa mã" | Một quy tắc viết lại thay đổi mã nguồn một cách cơ học |
| Trượt phiên bản dựng | "Lệch phiên bản công cụ" | Thay đổi hành vi tinh vi của Maven / Gradle / uv giữa các phiên bản lớn |
| Lớp lỗi | "Ngăn phân loại" | Lý do được gắn nhãn cho việc một repo không di chuyển được: phụ thuộc, cú pháp, kiểm thử, công cụ dựng, ngân sách |
| Độ lệch độ phủ | "Bảo toàn độ phủ" | Thay đổi % độ phủ kiểm thử từ bản gốc tới nhánh đã di chuyển |
| Lượt tác nhân | "Vòng gọi công cụ" | Một chu trình lập kế hoạch -> hành động -> quan sát trong vòng lặp tác nhân |
| Cạn ngân sách | "Chạm trần" | Repo đã dùng hết giới hạn 30 phút / 8 đô la / 20 lượt mà không vượt qua |

## Đọc thêm

- [Amazon MigrationBench](https://aws.amazon.com/blogs/devops/amazon-introduces-two-benchmark-datasets-for-evaluating-ai-agents-ability-on-code-migration/) — bộ đánh giá chuẩn tiêu chuẩn năm 2026
- [Nền tảng Moderne.io OpenRewrite](https://www.moderne.io) — tài liệu tham chiếu về lớp nền tảng xác định
- [Tài liệu OpenRewrite](https://docs.openrewrite.org) — viết recipe
- [Grit.io](https://www.grit.io) — DSL codemod thay thế
- [OpenAI sandboxed migration cookbook](https://developers.openai.com/cookbook/examples/agents_sdk/sandboxed-code-migration/sandboxed_code_migration_agent) — tài liệu tham chiếu của Agents SDK
- [Google App Engine Py2 sang Py3 migrator](https://cloud.google.com/appengine) — bộ đánh giá chuẩn di chuyển thay thế
- [libcst](https://github.com/Instagram/LibCST) — lớp nền tảng xác định cho Python
- [Daytona sandboxes](https://daytona.io) — hộp cát theo nhánh tham chiếu

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/production-rag-chatbot) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/multi-agent-software-team)
