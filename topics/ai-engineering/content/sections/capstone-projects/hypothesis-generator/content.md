---
schema: 1
id: hypothesis-generator
legacyId: phase-19-capstone-projects/50-hypothesis-generator
title: Bộ sinh giả thuyết
order: 48
numLabel: "50"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 Track A bài 20-29
summary: Một tác nhân nghiên cứu hỏi cùng một câu hỏi hai lần là đang lãng phí
  token. Mẹo là buộc mỗi bản nháp phải dừng ở một chỗ mới.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/50-hypothesis-generator/docs/en.md
---

## Mục tiêu học tập
- Điều khiển một bộ lấy mẫu từ một prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* hạt giống và biến đầu ra của nó thành các bản ghi giả thuyết có kiểu.
- Tăng nhiệt độ của bộ lấy mẫu ở mỗi lượt để bản nháp kế tiếp trôi xa hơn bản trước.
- Lọc các bản gần trùng bằng một mô hình embedding *(chú thích: vector số biểu diễn ý nghĩa để so sánh từ/câu/ảnh)* nhỏ và một ngưỡng khoảng cách cosine.
- Xếp hạng các bản sống sót bằng một hàm chấm điểm pha trộn độ mới lạ, tính cụ thể, và khả năng kiểm chứng.
- Giữ mọi bước tất định để cùng một hạt giống luôn tạo ra cùng một hàng đợi.

## Vì sao sinh rồi lọc

Một bộ lập kế hoạch hỏi một mô hình một lần sẽ nhận một giả thuyết. Điều đó ổn cho một ví dụ mẫu. Với một vòng lặp nghiên cứu thì đó là hình dáng sai. Vòng lặp muốn một hàng đợi được xếp hạng có độ sâu, để khi giả thuyết đầu thất bại, bộ chạy có sẵn cái kế tiếp mà không phải trả tiền cho một lượt lấy mẫu đầy đủ khác.

Hai ý tưởng kết hợp để tạo ra hàng đợi đó. Thứ nhất là tăng nhiệt độ (temperature ramping): mỗi lượt qua bộ lấy mẫu nâng nhiệt độ lên một nấc, nên các bản nháp sau được khuyến khích lang thang. Thứ hai là lọc độ mới lạ (novelty filtering): sau mỗi bản nháp, bộ sinh đo khoảng cách embedding tới mọi bản sống sót trước đó và loại bỏ bất cứ thứ gì nằm trong cụm.

Bài cung cấp một mô hình ngôn ngữ giả lập trả về các chuỗi token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* kịch bản cho các prompt cố định. Mô hình giả đủ để chạy hết con đường: prompt hạt giống vào, tăng nhiệt độ được áp dụng, ứng viên được phân tích, bộ lọc độ mới lạ chạy, hàng đợi được xếp hạng đi ra.

## Hình dáng giả thuyết

```text
Hypothesis
  id             : int           (monotonic within a run)
  text           : str           (the claim)
  variables      : list[str]     (what changes between conditions)
  metric         : str           (what the runner will measure)
  baseline_ref   : str | None    (which paper or run the comparison cites)
  draft_pass     : int           (which sampler pass produced this)
  temperature    : float         (the sampler setting at draft time)
  novelty_score  : float         (distance from prior survivors, 0..1)
  rank_score     : float         (weighted sum used for ordering)
```

`variables` và `metric` không phải văn bản tự do. Bộ phân tích kéo chúng từ một phản hồi có thẻ. Bộ chạy trong bài năm mươi hai đọc trực tiếp các trường này khi dựng cấu hình thí nghiệm.

`baseline_ref` là tùy chọn nhưng nên có. Bộ đánh giá trong bài năm mươi ba cần một đường cơ sở để so sánh. Nếu giả thuyết bỏ qua trường này, bộ đánh giá quay về lần chạy trước trên cùng thước đo.

![Sơ đồ minh họa](assets/cg-novelty-ramp.png)

## Kiến trúc

```mermaid
flowchart TD
    A[seed prompt] --> B[temperature ramp]
    B --> C[mock language model draft]
    C --> D[parse tagged response]
    D --> E{novelty filter}
    E -- duplicate --> F[discard]
    E -- novel --> G[append to survivors]
    G --> H{pass budget hit}
    H -- no --> B
    H -- yes --> I[rank survivors]
    I --> J[hypothesis queue]
```

Vòng lặp khá đơn giản. Phần thú vị là mỗi ô đều có một hợp đồng chặt.

## Tăng nhiệt độ

Bắt đầu ở `t_min`, kết thúc ở `t_max`, bước `(t_max - t_min) / (n_passes - 1)`. Mỗi lượt gọi bộ lấy mẫu ở nhiệt độ hiện tại, tạo ra `n_passes` giá trị cách đều từ `GeneratorConfig.schedule()`. Mô hình giả tôn trọng nhiệt độ bằng cách chuyển giữa một tập nhỏ các phản hồi kịch bản được khóa theo `(prompt, temp_bucket)`. Các khoảng (bucket) là khoảng mở nên một thay đổi nhỏ về nhiệt độ sẽ chọn một khoảng khác và tạo ra một bản nháp khác. Trong sản xuất, bộ lấy mẫu sẽ là một mô hình thật với `temperature=t` được truyền vào.

Lịch mặc định là sáu lượt từ `0.2` đến `1.2`. Sáu là đủ để lấp đầy hàng đợi mà không phải trả tiền cho những mẫu mà bộ lọc độ mới lạ vốn sẽ loại. Dưới `0.2`, mô hình nhại lại hạt giống. Trên `1.2`, các phản hồi có xu hướng trôi khỏi chủ đề và không qua được bộ phân tích.

## Bộ lọc độ mới lạ

Sau khi mỗi bản nháp được phân tích, bộ sinh nhúng văn bản và so sánh với mọi giả thuyết đã được chấp nhận. Embedding là một túi từ đã băm nhỏ, được chuẩn hóa về độ dài đơn vị. Khoảng cách cosine giữa hai vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* đơn vị là `1 - dot(a, b)`. Một bản nháp qua nếu khoảng cách nhỏ nhất của nó tới bất kỳ bản sống sót trước đó nằm trên `novelty_threshold`. Mặc định là `0.25`.

Embedding băm không cầu kỳ. Nó tất định, không phụ thuộc gì, và đủ để bắt trường hợp rõ ràng: hai bản nháp chia sẻ phần lớn danh từ của chúng. Một triển khai sản xuất sẽ thay bằng một mô hình câu nhỏ. Giao diện giữ nguyên.

## Điểm xếp hạng

```text
rank_score = w_novelty * novelty_score
           + w_specificity * specificity_score
           + w_testability * testability_score
```

Ba điểm con. `novelty_score` là khoảng cách embedding nhỏ nhất tới các bản sống sót trước đó. `specificity_score` là số biến cụ thể trong giả thuyết chia cho số mục tiêu. `testability_score` bằng một nếu giả thuyết chỉ định cả một thước đo và một đường cơ sở, bằng một nửa nếu chỉ có thước đo, bằng không nếu không có gì.

Trọng số mặc định là `0.4`, `0.3`, `0.3`. Trọng số nằm trong cấu hình của bộ sinh để một bài phía sau có thể xoay chúng mà không phải fork mã.

## Mô hình ngôn ngữ giả lập

```python
class MockLLM:
    def sample(self, prompt: str, temperature: float, seed: int) -> str:
        ...
```

Bộ lấy mẫu tất định khi cho một bộ ba `(prompt, temperature, seed)`. Mô hình giả giữ một bảng phản hồi kịch bản khóa theo `(prompt_signature, temperature_bucket)`. Nếu bảng không có mục cho khóa đó, bộ lấy mẫu trả về một phản hồi dự phòng không qua được bộ phân tích. Đường dự phòng được một trong các test thực thi.

Hạt giống được pha vào phản hồi để cùng cặp `(prompt, temperature)` với hạt giống khác nhau tạo ra bản nháp khác nhau. Trong test, chúng ta cố định hạt giống để kết quả tái tạo được. Trong triển khai thật, hạt giống sẽ đến từ đồng hồ hệ thống hoặc một bộ đếm.

## Hàng đợi đầu ra

Đầu ra là một danh sách các bản ghi `Hypothesis` được sắp xếp theo `rank_score` giảm dần. Bộ chạy trong bài năm mươi hai lấy phần tử đầu, chạy thí nghiệm, và bộ đánh giá trong bài năm mươi ba ghi một phán quyết ngược trở lại. Nếu phán quyết nói giả thuyết sai, bộ chạy lấy phần tử kế tiếp.

Hàng đợi là hữu hạn. Khi nó trống, bộ điều phối có thể mở rộng prompt hạt giống và chạy bộ sinh lần nữa, hoặc dừng và báo cáo hết ngân sách.

## Cách đọc mã

`code/main.py` định nghĩa `Hypothesis`, `MockLLM`, `HypothesisGenerator`, và một bản demo tất định. Bộ sinh cung cấp một phương thức duy nhất `run(seed_prompt)` trả về một hàng đợi đã sắp xếp; số lượt được đọc từ `GeneratorConfig.n_passes` thay vì truyền như một đối số. Embedding là một túi token đã băm. Bộ lọc độ mới lạ là một hàm duy nhất. Điểm xếp hạng là một hàm duy nhất. Không có gì phụ thuộc vào `numpy`; toán embedding là stdlib thuần để bài vẫn di động.

`code/tests/test_generator.py` bao quát đường thẳng, đường từ chối bản trùng lặp, đường lỗi bộ phân tích, các biên của việc tăng nhiệt độ, và thứ tự xếp hạng.

## Vị trí của bài này

Bài năm mươi tạo ra hàng đợi. Bài năm mươi mốt lấy phần tử đầu của hàng đợi và chạy tìm kiếm tài liệu để xác nhận hoặc bác bỏ nó. Bài năm mươi hai lấy cùng phần tử đầu và chạy một thí nghiệm thực sự. Bài năm mươi ba đọc cả hai đầu ra và ghi một phán quyết. Bốn bài ghép thành một vòng lặp nghiên cứu không có con người trong đó; con người có thể bước vào tại bất kỳ ranh giới nào.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/lm-eval-harness) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/literature-retrieval)
