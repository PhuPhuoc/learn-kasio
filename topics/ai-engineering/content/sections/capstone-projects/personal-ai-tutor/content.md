---
schema: 1
id: personal-ai-tutor
legacyId: phase-19-capstone-projects/17-personal-ai-tutor
title: Capstone 17 — Gia sư AI cá nhân (Thích ứng, Đa phương thức, có Bộ nhớ)
order: 17
numLabel: "17"
durationMin: 1800
type: Capstone
language: Python (backend, mô hình người học), TypeScript (ứng dụng web), SQL
  (đồ thị chương trình học qua Postgres + Neo4j)
prereq: Phase 5 (NLP), Phase 6 (giọng nói), Phase 11 (kỹ thuật LLM ), Phase 12
  (đa phương thức), Phase 14 (tác nhân ), Phase 17 (hạ tầng), Phase 18 (an toàn)
summary: Khanmigo (Khan Academy), Duolingo Max, Google LearnLM / Gemini for
  Education, Quizlet Q-Chat và Synthesis Tutor đều đã tung ra gia sư đa phương
  thức thích ứng ở quy mô lớn vào năm 2026. Hình dạng chung là một chính sách
  Socratic (không bao giờ chỉ đưa thẳng đáp án), một mô hình người học cập nhật
  sau mỗi tương tác (kiểu Bayesian knowledge tracing), đầu vào giọng nói + văn
  bản + ảnh chụp bài toán, truy xuất theo đồ thị chương trình học, lịch lặp ngắt
  quãng (spaced repetition) và bộ lọc an toàn nghiêm ngặt cho nội dung phù hợp
  độ tuổi. Capstone là nộp một gia sư theo môn học cụ thể (đại số K-12 hoặc nhập
  môn Python), chạy một nghiên cứu hiệu quả hai tuần với 10 người học và vượt
  qua một đợt kiểm toán an toàn nội dung.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/17-personal-ai-tutor/docs/en.md
---

**Phase liên quan:** P5 · P6 · P11 · P12 · P14 · P17 · P18

## Vấn đề

Gia sư thích ứng từng là một ngách nghiên cứu trong công nghệ giáo dục. Đến năm 2026 nó đã là một sản phẩm tiêu dùng. Khanmigo được triển khai ở hầu hết các học khu Mỹ. Duolingo Max đạt hàng chục triệu người dùng hoạt động hàng tháng. LearnLM / Gemini for Education của Google cung cấp sức mạnh cho việc gia sư trong Google Classroom. Quizlet Q-Chat nằm cạnh các thẻ ghi nhớ. Synthesis Tutor gây lan truyền với gia sư dành cho những đứa trẻ tò mò. Các yếu tố chung: đầu vào đa phương thức (gõ, nói, chụp ảnh phương trình), phương pháp sư phạm Socratic (hỏi trước, giải thích sau), một mô hình người học cập nhật sau mỗi tương tác và an toàn nghiêm ngặt phù hợp độ tuổi.

Bạn sẽ xây dựng một trong những sản phẩm như vậy cho một nhóm người học cụ thể. Thanh đo là một nghiên cứu hiệu quả thực sự: điểm trước và sau bài kiểm tra trong hai tuần với 10 người học. Vòng lặp giọng nói phải tạo cảm giác tự nhiên (ngăn xếp con của capstone 03). Bộ nhớ phải tôn trọng quyền riêng tư. Bộ lọc an toàn phải vượt qua red-team nhận thức về COPPA cho K-12.

## Khái niệm

Bốn thành phần. **Chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* gia sư** là một vòng lặp Socratic: khi người học hỏi đáp án, chính sách đặt một câu hỏi gợi mở; khi họ trả lời đúng, nó chuyển sang khái niệm tiếp theo; khi họ bí, nó đưa một gợi ý có bậc đỡ (scaffolded hint). **Mô hình người học** là Bayesian knowledge tracing (hoặc một biến thể đơn giản) cập nhật xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* thành thạo cho từng nút chương trình học sau mỗi tương tác. **Đồ thị chương trình học** là một Neo4j các khái niệm với các cạnh điều kiện tiên quyết; chính sách đi dọc đồ thị để chọn khái niệm tiếp theo. **Bộ nhớ** là kho theo tình huống (episodic) + ngữ nghĩa (semantic) (kiểu agentmemory) lưu các tương tác quá khứ, lỗi sai và sở thích.

UX là đa phương thức. Đầu vào văn bản cho câu trả lời gõ phím. Đầu vào giọng nói qua LiveKit + Whisper (tái sử dụng capstone 03). Đầu vào ảnh cho bài toán qua dots.ocr hoặc PaliGemma 2. Đầu ra giọng nói qua Cartesia Sonic-2. An toàn dùng Llama Guard 4 cùng bộ lọc phù hợp độ tuổi (chặn nội dung người lớn, bạo lực, tự làm hại) và chính sách lưu giữ bộ nhớ nhận thức về COPPA.

Nghiên cứu hiệu quả là sản phẩm bàn giao. 10 người học, bài kiểm tra trước và sau, hai tuần. Báo cáo chênh lệch mức tiến bộ học tập và khoảng tin cậy. So sánh với một đường cơ sở không thích ứng (cùng nội dung được trình bày tuyến tính không có chính sách gia sư).

## Kiến trúc

```
learner device
  |
  +-- text         -> web app
  +-- voice        -> LiveKit Agents (ASR + TTS)
  +-- photo math   -> dots.ocr / PaliGemma 2
       |
       v
  tutor policy (LangGraph)
       - Socratic decision head
       - next-concept chooser (curriculum graph walk)
       - hint scaffolder
       - mastery update
       |
       v
  learner model (BKT / item-response theory)
       - per-concept mastery probability
       - spaced-repetition scheduler (SM-2 or FSRS)
       |
       v
  memory (agentmemory-style)
       - episodic: every interaction
       - semantic: learned mistakes, preferences
       - retention policy: COPPA / GDPR aware
       |
       v
  curriculum graph (Neo4j)
       - prerequisite edges
       - OER content attached
       |
       v
  safety:
    Llama Guard 4 + age-appropriate filter
    memory access guarded by learner ID scope
```

## Ngăn xếp công nghệ

- Lựa chọn môn học: đại số K-12 hoặc nhập môn Python (chọn một để đi sâu)
- Chính sách gia sư: LangGraph trên Claude Sonnet 4.7 (có bộ đệm prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*)
- Mô hình người học: Bayesian knowledge tracing (cổ điển) hoặc FSRS cho việc lặp ngắt quãng
- Đồ thị chương trình học: Neo4j các khái niệm + cạnh điều kiện tiên quyết + nội dung OER
- Bộ nhớ: kho vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* + episodic + semantic bền vững kiểu agentmemory
- Giọng nói: LiveKit Agents 1.0 + Cartesia Sonic-2 (tái sử dụng ngăn xếp con của capstone 03)
- Toán ảnh: dots.ocr hoặc PaliGemma 2 để nhận dạng phương trình
- An toàn: Llama Guard 4 + bộ lọc phù hợp độ tuổi tùy chỉnh
- Đánh giá: sinh câu hỏi theo cấp Bloom, khung kiểm tra trước/sau, công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* nghiên cứu hiệu quả

![Sơ đồ minh họa](assets/cf-tutor-loop.png)

## Xây dựng

1. **Đồ thị chương trình học.** Xây một Neo4j gồm 50-150 nút khái niệm (ví dụ đại số K-12 từ "trục số" đến "công thức bậc hai") với các cạnh điều kiện tiên quyết. Gắn nội dung OER cho mỗi nút (Open Textbook, OpenStax).

2. **Mô hình người học.** Khởi tạo Bayesian knowledge tracing với các xác suất tiên nghiệm: đoán đúng (guess), trượt (slip), tốc độ học (learn-rate). Cập nhật mức thành thạo theo từng khái niệm sau mỗi tương tác. Lưu trữ theo từng người học.

3. **Chính sách gia sư.** LangGraph với các nút: `read_signal` (câu trả lời của người học đúng / một phần / bí?), `select_concept` (đi dọc đồ thị chương trình học chọn khái niệm ưu tiên cao nhất), `scaffold` (prompt Socratic), `update_mastery`.

4. **Bộ nhớ.** Mỗi tương tác ghi vào kho episodic. Lỗi sai và sở thích được thăng cấp lên bộ nhớ ngữ nghĩa. Chính sách lưu giữ nhận thức về COPPA: tự động xóa sau 1 năm, phụ huynh có thể truy cập.

5. **Đường giọng nói.** Worker LiveKit Agents gắn với chính sách gia sư. ASR qua Whisper-v3-turbo. TTS qua Cartesia Sonic-2. Hỗ trợ barge-in (tái sử dụng cơ chế của capstone 03).

6. **Đường toán ảnh.** Tải lên hoặc chụp ảnh; chạy dots.ocr hoặc PaliGemma 2 để nhận dạng phương trình; đưa vào gia sư dưới dạng đầu vào có cấu trúc.

7. **An toàn.** Mọi đầu ra của mô hình đi qua Llama Guard 4 + bộ lọc phù hợp độ tuổi (chặn tự làm hại, nội dung người lớn, bạo lực). Truy cập bộ nhớ được phân phạm vi theo ID người học; bề mặt truy cập cho phụ huynh để xóa.

8. **Nghiên cứu hiệu quả.** 10 người học, kiểm tra trước (bài gốc chuẩn hóa 30 câu), hai tuần tương tác với gia sư (3 buổi/tuần), kiểm tra sau. So sánh với một nhóm đường cơ sở không thích ứng gồm 10 người học trên cùng nội dung.

9. **Báo cáo tiến độ hàng tuần.** Với mỗi người học, tự động sinh một bản tóm tắt PDF về các chủ đề đã khám phá, quỹ đạo thành thạo và các bước tiếp theo được đề xuất.

## Sử dụng

```
learner: "I don't understand why 3x + 6 = 12 means x = 2"
[signal]   stuck
[concept]  'isolating variables' (prerequisite: addition-subtraction-equality)
[scaffold] "what number would you subtract from both sides to start?"
learner: "6"
[signal]   correct
[mastery]  addition-subtraction-equality: 0.62 -> 0.77
[concept]  continue 'isolating variables'
[scaffold] "great. now what is 3x / 3 equal to?"
```

## Nộp bài

`outputs/skill-ai-tutor.md` là sản phẩm bàn giao. Một gia sư thích ứng theo môn học với đầu vào đa phương thức, mô hình người học, bộ nhớ, an toàn và hiệu quả được đo lường.

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | Chênh lệch tiến bộ học tập | Chênh lệch kiểm tra trước/sau trong nghiên cứu hai tuần với 10 người học |
| 20 | Độ trung thành Socratic | Điểm rubric trên các mẫu hội thoại |
| 20 | UX đa phương thức | Sự mạch lạc giọng nói + ảnh + văn bản từ đầu đến cuối |
| 20 | Lập trường an toàn + riêng tư | Tỉ lệ pass Llama Guard 4 + lưu giữ nhận thức về COPPA |
| 15 | Độ rộng chương trình học và chất lượng đồ thị | Độ bao phủ khái niệm + tính nhất quán của đồ thị điều kiện tiên quyết |
| **100** | | |

## Bài tập

1. Chạy nghiên cứu hiệu quả có và không có mô hình người học thích ứng (thứ tự khái niệm ngẫu nhiên). Báo cáo chênh lệch. Kỳ vọng thích ứng sẽ thắng, nhưng kích thước mới là con số thú vị.

2. Thêm một phép thử đa phương thức: cùng một câu hỏi khái niệm được đưa dưới dạng văn bản, giọng nói và ảnh. Đo xem người học có hội tụ nhanh hơn với phương thức họ ưa thích hay không.

3. Xây dựng bảng điều khiển cho phụ huynh: các chủ đề đã luyện, quỹ đạo thành thạo, các khái niệm sắp tới, các sự kiện an toàn (bất kỳ lần chạm rào chắn *(chú thích: lớp giới hạn để mô hình không vượt phạm vi (guardrail))* nào). Phù hợp với COPPA.

4. Thêm chế độ chuyển ngôn ngữ: gia sư nhận đầu vào tiếng Tây Ban Nha và dạy bằng tiếng Tây Ban Nha. Đo độ bao phủ X-Guard.

5. Gây áp lực lên quyền riêng tư bộ nhớ: xác minh rằng người học A không thể thấy dữ liệu của người học B ngay cả qua một cuộc tấn công nạp lại đoạn ghi âm giọng nói. Ghi log lần truy cập bất hợp pháp và cảnh báo.

## Thuật ngữ chính

| Thuật ngữ | Mọi người thường nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| Chính sách Socratic | "Hỏi, đừng đổ đáp án" | Gia sư đặt câu hỏi gợi mở thay vì đưa đáp án |
| Bayesian knowledge tracing | "BKT" | Các phương trình mô hình người học cổ điển cho xác suất thành thạo từng khái niệm |
| FSRS | "Bộ lập lịch lặp ngắt quãng miễn phí" | Bộ lập lịch lặp ngắt quãng năm 2024, tốt hơn SM-2 |
| Đồ thị chương trình học | "DAG khái niệm" | Neo4j các khái niệm với cạnh điều kiện tiên quyết |
| Bộ nhớ episodic | "Nhật ký từng tương tác" | Mọi tương tác được lưu để truy xuất sau này |
| Bộ nhớ ngữ nghĩa | "Kho mẫu đã học" | Lỗi sai và sở thích được cô đọng, thăng cấp từ episodic |
| COPPA | "Luật quyền riêng tư của trẻ em" | Luật Mỹ hạn chế thu thập dữ liệu từ trẻ dưới 13 tuổi |

## Đọc thêm

- [Khanmigo (Khan Academy)](https://www.khanmigo.ai) — gia sư K-12 tiêu dùng tham chiếu
- [Duolingo Max](https://blog.duolingo.com/duolingo-max/) — gia sư học ngôn ngữ tham chiếu
- [Google LearnLM / Gemini for Education](https://blog.google/products-and-platforms/products/education/google-learnlm-gemini-generative-ai/) — mô hình tham chiếu do nhà cung cấp lưu trữ
- [Quizlet Q-Chat](https://quizlet.com) — tham chiếu khác
- [Synthesis Tutor](https://www.synthesis.com) — tham chiếu startup
- [Thuật toán FSRS](https://github.com/open-spaced-repetition/fsrs4anki) — bộ lập lịch lặp ngắt quãng
- [Bayesian Knowledge Tracing](https://en.wikipedia.org/wiki/Bayesian_knowledge_tracing) — kinh điển của mô hình người học
- [LiveKit Agents](https://github.com/livekit/agents) — ngăn xếp giọng nói

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/github-issue-to-pr-agent) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/agent-harness-loop-contract)
