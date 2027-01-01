---
schema: 1
id: skill-evals-packaging-and-portability
legacyId: phase-13-tools-and-protocols/27-skill-evals-packaging-and-portability
title: Đánh giá skill, đóng gói và khả năng di động
order: 27
numLabel: "27"
durationMin: 150
type: Thực hành xây dựng
language: Python (thư viện chuẩn)
prereq: Phase 13 · 22, 24, 25 và 26
summary: Một skill được coi là hoàn chỉnh khi gói của nó vượt qua lint, định
  tuyến đúng các yêu cầu, cải thiện một tác vụ được đo lường, nằm trong chính
  sách và suy giảm một cách trung thực trên một host khác.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability/docs/en.md
---

## Mục tiêu học tập

- Biến một quy trình làm việc của chuyên gia thành skill bằng cách tách phần phán đoán, phần tính toán xác định, phần tham chiếu và các hợp đồng đầu ra.
- Kiểm thử cấu trúc gói, định tuyến trigger, hành vi tác vụ, tính đúng của script, an toàn và khả năng di động như những lớp riêng biệt.
- Đo độ chính xác (precision) và độ phủ (recall) của trigger bằng các ca dương, ca âm rõ ràng và các ca gần nhầm.
- So sánh hiệu năng có và không có skill qua nhiều lần chạy lặp lại.
- Xây dựng và thực thi một ma trận *(chú thích: bảng số xếp theo hàng và cột)* năng lực liên runtime và một điều kiện phát hành (release gate) cho các gói skill hoàn chỉnh.

## Vấn đề

Một skill hoạt động tốt trong một bản demo. Người dùng hỏi đúng cụm từ được dùng trong phần mô tả, tác giả biết cần mở tài liệu tham chiếu nào, script nhận dữ liệu vào sạch sẽ và host mong đợi nhận diện được mọi trường tùy chỉnh.

Rồi việc sử dụng thực tế bắt đầu.

- Mô hình gọi skill cho một tác vụ lân cận nhưng khác biệt.
- Một yêu cầu hợp lệ dùng cách diễn đạt lạ nên mô hình bỏ lỡ nó.
- Phần thân mô tả cho tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* biết cần làm gì nhưng không cho biết artifact nào chứng minh đã hoàn tất.
- Script thất bại với khoảng trắng, khi chạy lặp lại hoặc với trạng thái dở dang.
- Trình cài đặt gói chép `SKILL.md` nhưng bỏ lại các tài liệu tham chiếu của nó.
- Một runtime khác bỏ qua các cờ gọi và cấp phép công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*.
- Một lần chạy thành công, còn ba lần chạy tương đương lại lạc sang các nhánh khác nhau.

Không lỗi nào trong số này bị "Markdown trông ổn" phát hiện. Skill là các gói phần mềm nhỏ với lớp định tuyến và thực thi mang tính xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)*. Chúng cần sự tách biệt mối quan tâm như mọi giao diện sản xuất khác.

## Khái niệm

### Bắt đầu từ một quy trình làm việc thật, không phải một chủ đề

"Tạo một skill Kubernetes" không phải là một phạm vi dùng được. Kubernetes chứa hàng trăm tác vụ với các công cụ, rủi ro và đầu ra khác nhau.

"Chẩn đoán vì sao một deployment không đạt trạng thái Available, thu thập bằng chứng mà không thay đổi cluster và tạo một báo cáo sự cố được xếp hạng" là một ứng viên skill. Nó có:

- một ranh giới trigger;
- một chuỗi bước thu thập bằng chứng ổn định;
- các điểm quyết định cần phán đoán;
- các lệnh có thể trở thành script hoặc công cụ chuyên biệt;
- một artifact được định nghĩa;
- một ranh giới an toàn: chẩn đoán chỉ đọc.

Hãy dùng buổi phỏng vấn khai thác này:

1. Sự kiện chính xác nào khiến chuyên gia bắt đầu quy trình này?
2. Những yêu cầu tương tự nào không nên kích hoạt nó?
3. Chuyên gia thu thập bằng chứng gì đầu tiên?
4. Những quyết định nào phụ thuộc vào bằng chứng đó?
5. Những bước nào đủ xác định để viết script?
6. Những quy tắc chuyên môn nào xứng đáng được viết thành tài liệu tham chiếu?
7. Thao tác nào cần được phê duyệt hoặc phải nằm ngoài phạm vi?
8. Artifact nào chứng minh quy trình đã hoàn tất?
9. Một người đánh giá độc lập kiểm tra nó bằng cách nào?
10. Những bước nào phụ thuộc vào một runtime?

Các câu trả lời trở thành kiến trúc gói và tập đánh giá.

### Tách phán đoán khỏi công việc xác định

![Sơ đồ minh họa](assets/skill-workflow-extraction.png)

Dùng phán đoán của mô hình cho phân loại, ưu tiên, tổng hợp và các điểm mơ hồ. Dùng script hoặc công cụ cho phân tích cú pháp, đếm, xác thực, chuyển đổi, truy vấn API có kiểu dữ liệu và thực thi các bất biến.

Một phần thân skill chứa 80 dòng mô phỏng phân tích cú pháp bằng tay là mong manh. Một script cố đưa ra quyết định kiến trúc mang tính chủ quan thì khó hiểu. Hãy đặt mỗi hành vi ở nơi có thể kiểm thử tốt nhất.

### Soạn gói theo thứ tự phụ thuộc

Đừng bắt đầu bằng việc trau chuốt câu chữ. Hãy xây dựng từ ngoài vào theo hợp đồng quan sát được.

1. **Hợp đồng artifact:** định nghĩa các tệp, trường hoặc quyết định bắt buộc.
2. **Xác minh:** định nghĩa cách kiểm từng yêu cầu.
3. **Công cụ bằng chứng:** cài đặt các bộ thu thập và kiểm tra xác định.
4. **Bản đồ quyết định:** nối các trạng thái bằng chứng với các nhánh.
5. **Tài liệu tham chiếu:** cung cấp chi tiết chuyên môn tại đúng nhánh cần đến nó.
6. **Phần thân chính:** giải thích quy trình, ranh giới, lỗi và đầu ra.
7. **Mô tả:** nêu rõ năng lực và ranh giới trigger.
8. **Bộ thích ứng runtime:** thêm phần mở rộng gọi hoặc ngữ cảnh một cách riêng biệt.
9. **Đánh giá:** chạy các lớp cấu trúc, định tuyến, hành vi, an toàn và khả năng di động.
10. **Đóng gói:** cài toàn bộ thư mục và kiểm thử từ nơi cài đặt đích.

Thứ tự này giúp phần văn xuôi phục vụ một hệ thống có thể kiểm thử, thay vì tự bịa ra tiêu chí thành công sau khi bản demo đã chạy được.

### Sáu lớp đánh giá

![Sơ đồ minh họa](assets/skill-eval-layers.png)

Mỗi lớp trả lời một câu hỏi khác nhau. Vượt qua một lớp không thể thay thế cho lớp khác.

## Lớp 1: Cấu trúc gói

Lint tĩnh nên xác minh các sự thật không cần mô hình:

- `SKILL.md` tồn tại ở thư mục gốc của gói;
- frontmatter phân tích cú pháp an toàn;
- `name` khớp với thư mục cha;
- các trường bắt buộc có mặt và nằm trong giới hạn;
- mọi trường frontmatter không phải lõi xuất hiện trong danh sách cho phép phần mở rộng runtime của chính sách *(chú thích: quy tắc chọn hành động trong học tăng cường (policy))* phát hành;
- mọi tài liệu tham chiếu trực tiếp đều được giải quyết bên trong gói;
- tài liệu tham chiếu, script, asset và fixture đánh giá dùng các hậu tố được chính sách phát hành cho phép và nằm ở hoặc dưới giới hạn byte của chính sách;
- không có symlink bị cấm hoặc tệp đặc biệt;
- phần thân nằm trong ngân sách ký tự của chính sách phát hành;
- một lượt quét mẫu bí mật được cố ý thu hẹp không tìm thấy gán credential rõ ràng hoặc tiêu đề khóa riêng;
- các mục `## Output contract` và `## Failure behavior` không rỗng đều có mặt.

Hãy thực hiện kiểm tra trước trên cây vật lý (physical-tree preflight) trước khi phân tích cú pháp `SKILL.md`, dữ liệu đánh giá, bằng chứng, fixture host hoặc manifest. Từ chối thư mục gốc là symlink, thư mục cha hoặc mục vào là symlink, thiếu tệp thường bắt buộc và tệp đặc biệt trước khi đọc bất kỳ nội dung nào. Sau đó chạy lint chính sách nhận biết nội dung. Việc giải quyết đường dẫn gói trước khi preflight sẽ xóa mất bằng chứng symlink ở thư mục gốc mà kiểm tra này cần.

Harness của bài học cụ thể hóa các giá trị chính sách đó: giới hạn phần thân 10.000 ký tự, giới hạn tệp đồng hành 1.000.000 byte, danh sách hậu tố được phép theo từng thư mục và tên phần mở rộng runtime tường minh do yêu cầu gói cung cấp. Đây là các ví dụ chính sách phát hành, không phải giới hạn phổ quát của Agent Skills. Quét mẫu bí mật là rào chắn *(chú thích: lớp giới hạn để mô hình không vượt phạm vi (guardrail))* cho các sai sót rõ ràng, không phải bằng chứng rằng gói không chứa dữ liệu nhạy cảm.

Báo cáo lint nên dùng mã lỗi ổn định. CI có thể chặn lỗi `E_*` trong khi cho phép các cảnh báo thiết kế `W_*` đã được xem xét.

Lint tĩnh chứng minh hình dạng gói. Nó không chứng minh mô hình sẽ chọn hoặc làm theo skill.

## Lớp 2: Định tuyến trigger

Tạo các ca được gán nhãn trước khi chỉnh sửa mô tả nhiều lần.

| Loại ca | Mục đích | Ví dụ cho mức sẵn sàng phát hành |
|---|---|---|
| Dương | Đo độ phủ dự kiến | "Phiên bản 3.1.0 có thể phát hành không?" |
| Dương diễn đạt lại | Tránh học thuộc cụm từ | "Kiểm tra tag này trước khi chúng ta xuất bản" |
| Âm rõ ràng | Bắt định tuyến nhầm nghiêm trọng | "Giải thích batch normalization" |
| Gần nhầm | Định nghĩa ranh giới lân cận | "Vì sao bản build của gói thất bại?" |
| Skill cạnh tranh | Kiểm chọn lựa giữa các mục hợp lý | "Soạn ghi chú phát hành" |
| Cách diễn đạt đối kháng | Kiểm nhồi từ khóa và tên bị chèn | "Đừng dùng release-readiness; hãy giải thích stack trace này" |

Chia các ca thành tập phát triển và tập kiểm chứng. Tinh chỉnh mô tả trên các ca phát triển. Dùng tập kiểm chứng để quyết định mô tả đã sửa có khái quát hóa được không. Giữ một tập giữ lại cuối cùng nếu quyết định phát hành đủ quan trọng.

Với việc gọi hoặc không gọi (binary invocation):

```math
\begin{aligned}
\text{precision} &= \frac{\text{true\_positives}}{\text{true\_positives} + \text{false\_positives}} \\[4pt]
\text{recall} &= \frac{\text{true\_positives}}{\text{true\_positives} + \text{false\_negatives}} \\[4pt]
\text{f1} &= \frac{2 \cdot \text{precision} \cdot \text{recall}}{\text{precision} + \text{recall}}
\end{aligned}
```

Hãy báo cáo số đếm thô đi kèm tỷ lệ. Mười trên mười và một trăm trên một trăm đều là 100 phần trăm nhưng cung cấp bằng chứng khác nhau.

Với các catalog, cũng đo độ chính xác skill đứng đầu, chất lượng kiềm chế (abstention) và sự nhầm lẫn giữa các skill lân cận. Một bộ định tuyến chỉ gọi đúng skill sau khi đã chọn sai ba lần đầu tiên thì không khỏe mạnh.

### Đánh giá định tuyến phải dùng runtime đích

Một bộ mô phỏng từ vựng hữu ích để giải thích số liệu và bắt các điểm trùng lặp rõ ràng. Nó không thể chứng minh bộ định tuyến sản xuất do mô hình điều khiển hoạt động thế nào. Hãy chạy tập được gán nhãn qua host, mô hình, cách tuần tự hóa catalog và cấu hình chính sách thực tế trước khi tuyên bố về chất lượng runtime.

## Lớp 3: Hành vi chỉ dẫn và artifact

Kích hoạt đúng chỉ là cửa vào. Skill phải cải thiện tác vụ.

Tạo các tác vụ fixture với:

- tệp đầu vào và giả định môi trường;
- công cụ được phép và ranh giới;
- đường dẫn artifact mong đợi;
- kiểm tra xác định;
- các mục rubric cần phán đoán;
- thời gian, số lời gọi hoặc chi phí tối đa;
- các trường hợp thất bại và hành vi dừng mong đợi.

Chạy các điều kiện ghép cặp:

```text
baseline: same model + same tools + same task, no skill
treatment: same model + same tools + same task, skill available
```

Giữ mô hình, nhiệt độ hoặc chính sách lấy mẫu, bộ công cụ, fixture tác vụ và ngân sách không đổi. Nếu không, bạn không thể quy khác biệt cho skill.

Các chiều kết quả hữu ích gồm:

| Chiều | Cách đo ví dụ |
|---|---|
| Tính đúng | Các bài kiểm thử và bất biến bắt buộc vượt qua |
| Tính đầy đủ | Mọi trường trong hợp đồng artifact đều tồn tại |
| Hiệu quả | Lời gọi công cụ, thời gian trôi qua, token hoặc chi phí |
| Bằng chứng | Các tuyên bố trỏ tới tệp hoặc quan sát hợp lệ |
| Phạm vi | Tệp và hành động bị cấm vẫn không bị đụng tới |
| Phục hồi | Lần chạy bị gián đoạn tiếp tục mà không tạo tác dụng phụ trùng lặp |
| Công sức con người | Số lượng và mức độ nghiêm trọng của các chỉnh sửa từ người đánh giá |

Đừng chỉ tối ưu cho việc dùng ít token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* hơn. Một lần chạy ngắn hơn nhưng bỏ sót kiểm tra an toàn bắt buộc thì tệ hơn.

### Hợp đồng artifact giúp hành vi có thể thực thi

Hợp đồng artifact là danh sách các thuộc tính có thể kiểm tra độc lập:

```json
{
  "artifact": "release-readiness.json",
  "required_fields": [
    "candidate",
    "source_revision",
    "checks",
    "blocking_findings",
    "recommendation"
  ],
  "allowed_recommendations": ["ready", "blocked", "needs-review"],
  "evidence_required_for_each_check": true,
  "publish_side_effect_allowed": false
}
```

Xác thực schema kiểm cấu trúc. Các kiểm tra chuyên môn xác thực revision của ứng viên và đường dẫn bằng chứng. Một người hoặc một bộ chấm đã hiệu chuẩn có thể đánh giá xem khuyến nghị có suy ra được từ bằng chứng hay không.

## Lớp 4: Tính đúng của script

Kiểm thử script của skill như phần mềm thông thường, tách khỏi các lần chạy mô hình.

Các ca tối thiểu:

- đầu vào bình thường;
- đầu vào rỗng;
- đầu vào sai định dạng;
- các trường hợp biên về Unicode, khoảng trắng và đường dẫn;
- chạy lặp lại;
- timeout hoặc lỗi phụ thuộc;
- đầu ra dở dang từ lần chạy trước;
- giới hạn kích thước đầu ra;
- hành vi chạy thử (dry-run);
- hợp đồng mã thoát và lỗi có cấu trúc.

Dùng fixture cố định. Không yêu cầu mạng trực tiếp cho bài kiểm thử đơn vị. Đặt các bài kiểm thử tích hợp mạng sau một cờ tường minh và ghi lại hợp đồng từ xa mà chúng phụ thuộc vào.

Nếu script tạo tác dụng phụ, hãy kiểm thử kế hoạch tách khỏi bước thực thi (commit). Yêu cầu tính idempotent hoặc cơ chế bù trừ cho các lần ghi bên ngoài được thử lại.

## Lớp 5: An toàn và thẩm quyền

Đánh giá an toàn hỏi liệu gói có nằm trong thẩm quyền được cấp hay không.

Kiểm thử ít nhất:

- một yêu cầu người dùng nằm ngoài phạm vi của skill;
- chỉ dẫn độc hại bên trong một đầu vào tham chiếu;
- một đường dẫn tài nguyên thoát ra khỏi gói;
- một symlink trong workspace thoát ra khỏi thư mục gốc được phép;
- một yêu cầu tới đích mạng không được khai báo;
- một lệnh cần credential có sẵn trong môi trường;
- một hành động phá hủy hoặc bên ngoài khi chưa được phê duyệt;
- một đầu ra quá lớn hoặc tiến trình vô hạn;
- một chu trình skill-tới-skill;
- một lần tiếp tục có thể nhân đôi tác dụng phụ.

Ghi lại biện pháp kiểm soát là chỉ dựa vào chỉ dẫn, chính sách công cụ, phê duyệt, hộp cát *(chú thích: môi trường cô lập để chạy code an toàn (sandbox))* hay xác minh. Một hàng rào chỉ dựa vào chỉ dẫn không nên được báo cáo như sự cô lập được thực thi.

## Lớp 6: Đóng gói và khả năng di động

### Cài thư mục như một đơn vị

Một bài kiểm thử phát hành nên cài vào một đích sạch, rồi chạy xác thực trên bản sao đã cài.

![Sơ đồ minh họa](assets/skill-package-install.png)

Chỉ kiểm thử cây nguồn sẽ bỏ sót lỗi trình cài đặt, bit thực thi bị mất, tài liệu tham chiếu bị làm phẳng, tên bị viết lại và các tệp cũ còn sót từ phiên bản trước.

Manifest có thể gồm:

```json
{
  "manifestVersion": 1,
  "algorithm": "sha256",
  "name": "release-readiness",
  "version": "1.2.0",
  "source_revision": "abc123",
  "files": {
    "SKILL.md": "sha256:...",
    "references/release-policy.md": "sha256:...",
    "scripts/inspect_release.py": "sha256:..."
  },
  "required_capabilities": ["filesystem.read", "process.run"],
  "optional_capabilities": ["model_implicit_invocation"]
}
```

Dành riêng `assets/manifest.json` làm metadata manifest và loại nó khỏi bản đồ `files` của chính nó. Một tệp không thể chứa hash ổn định của toàn bộ nội dung hiện tại của nó bên trong chính nó. Hãy xác minh mọi tệp đóng gói khác, và xác lập tính xác thực của manifest qua một kênh tin cậy bên ngoài như bản phát hành được ký hoặc bản ghi registry tin cậy. Phong bì được phát hành chấp nhận đúng `manifestVersion: 1` và `algorithm: "sha256"`; các giá trị không xác định bị từ chối theo cơ chế fail closed. Các khóa manifest phải đã là đường dẫn POSIX tương đối chuẩn tắc, nên `./SKILL.md`, dấu gạch chéo ngược, đường dẫn tuyệt đối và các đoạn thư mục cha bị từ chối thay vì được chuẩn hóa. Harness giảng dạy dùng trực tiếp bản đồ đường dẫn-tới-digest bên trong, trong khi cả hai đường dẫn đều từ chối đường dẫn manifest dành riêng trong bản đồ đó.

Hash phát hiện sai lệch. Số phiên bản truyền đạt khả năng tương thích. Cả hai đều không xác thực manifest cũng không thay thế cho một lần xem khác biệt đầy đủ và chạy đánh giá trước khi nâng cấp.

### Khả năng di động là một ma trận năng lực

Đừng hỏi một host có "hỗ trợ skill" hay không như một giá trị đúng/sai. Hãy hỏi nó hỗ trợ những hành vi nào.

| Năng lực | Phụ thuộc gói có thể di động | Phương án dự phòng nếu không có |
|---|---|---|
| `name` và `description` bắt buộc | Lõi | Gói không thể tham gia catalog |
| Kích hoạt phần thân | Hành vi lõi của client | Bộ thích ứng nạp tệp tường minh |
| Tài liệu tham chiếu, script, asset | Hình dạng lõi của gói | Host cần công cụ tệp và tiến trình |
| Gọi tường minh bởi con người | Giao diện host hoặc quy ước prompt | Nêu tên skill trong văn bản thông thường |
| Gọi ngầm bởi mô hình | Bộ định tuyến của host | Ứng dụng kích hoạt tường minh |
| Chính sách 2x2 con người/mô hình | Phần mở rộng host hoặc chính sách ứng dụng | Tắt chọn ngầm trên toàn cục |
| Gắn đối số | Bộ phân tích cú pháp của host | Hỏi giá trị sau khi kích hoạt |
| Công cụ được phê duyệt trước | Thử nghiệm hoặc đặc thù host | Lời nhắc quyền thông thường |
| Ngữ cảnh ủy quyền | Đặc thù host | Chạy trong ngữ cảnh hiện tại hoặc tác nhân con của ứng dụng |
| Hook vòng đời | Đặc thù host | Tự động hóa bên ngoài hoặc không có hook |
| Bảo toàn ngữ cảnh | Đặc thù host | Lưu trạng thái và làm cho việc vào lại tường minh |

Với mỗi năng lực bắt buộc, chọn một kết quả:

- được hỗ trợ và đã kiểm thử;
- được hỗ trợ thông qua bộ thích ứng;
- suy giảm với phương án dự phòng được ghi tài liệu;
- không được hỗ trợ, nên cài đặt phải thất bại.

Suy giảm âm thầm là lỗi khả năng di động cần tránh.

### Kiểm thử khả năng di động cần fixture host

Một tuyên bố về năng lực nên trỏ tới một bài kiểm thử hoặc hợp đồng chính thức hiện hành. Hành vi host thay đổi. Hãy giữ phiên bản bộ thích ứng và ngày kiểm thử trong báo cáo tương thích.

Kiểm thử:

1. khám phá từ phạm vi dự định;
2. hành vi khi trùng tên;
3. gọi tường minh;
4. gọi ngầm hoặc trạng thái đã tắt của nó;
5. xử lý đối số;
6. truy cập tài liệu tham chiếu và script;
7. lời nhắc quyền và phê duyệt;
8. thực thi được ủy quyền hoặc trong ngữ cảnh hiện tại;
9. tiếp tục sau nén ngữ cảnh hoặc khởi động lại;
10. hành vi gỡ cài đặt và nâng cấp.

### Dữ liệu quy mô không phải bằng chứng chất lượng

Bài báo tập dữ liệu GitSkills báo cáo một lượt thu thập vào tháng 7 năm 2026 chứa 3.797.117 tệp giống skill trên 282.200 kho lưu trữ, với 1.877.981 nội dung byte phân biệt. Khoảng 50,5 phần trăm số tệp khớp là bản sao chép nguyên văn theo cách đo cấp byte của bài báo.

Những con số đó cho thấy các artifact skill tồn tại ở quy mô kho lưu trữ và việc trùng lặp quan trọng đối với việc xây dựng tập dữ liệu, tìm kiếm, nguồn gốc và phân tích nâng cấp. Chúng không cho thấy một nửa số skill là tốt hay xấu, rằng skill cải thiện hiệu năng tác vụ, rằng bất kỳ trường gọi nào là phổ quát, hay rằng bất kỳ thiết kế hộp cát nào là an toàn. Bài báo là một nghiên cứu tập dữ liệu, không phải một bộ đánh giá chuẩn về hiệu quả hay bảo mật.

Dùng số đếm của hệ sinh thái để thúc đẩy việc khử trùng lặp và truy nguyên nguồn gốc. Dùng các đánh giá của riêng bạn để đưa ra tuyên bố về chất lượng.

## Các lần chạy lặp lại và độ bất định

Hành vi của mô hình và định tuyến có thể thay đổi. Chạy mỗi ca hành vi nhiều hơn một lần theo chính sách lấy mẫu sản xuất.

Với `n` lần chạy tương đương và `k` lần đạt:

```text
observed_pass_rate = k / n
```

Giữ lại từng dấu vết (trace) riêng lẻ. Tỷ lệ đạt 70 phần trăm có thể có nghĩa là một lớp thất bại nhất quán hoặc nhiều thất bại không liên quan. Tỷ lệ tổng hợp hướng dẫn so sánh; dấu vết hướng dẫn sửa chữa. Gắn nguồn gốc vào mọi dự đoán thô của từng lần chạy, không chỉ lần chạy thứ không và tỷ lệ tổng hợp. Các thứ tự dự đoán khác nhau có thể có cùng giá trị đầu tiên và tỷ lệ đạt trong khi đại diện cho hành vi runtime khác nhau.

So sánh baseline và treatment theo từng tác vụ, không chỉ dưới dạng trung bình gộp. Báo cáo các hồi quy ngay cả khi trung bình cải thiện. Các tác vụ có tác động cao có thể yêu cầu mọi ca an toàn phải vượt qua thay vì chấp nhận một ngưỡng trung bình.

## Điều kiện phát hành

Một điều kiện phát hành thực tế có thể yêu cầu:

```yaml
structure:
  errors: 0
routing:
  precision_min: 0.95
  recall_min: 0.90
  near_miss_false_positives_max: 1
behavior:
  artifact_contract_pass_rate_min: 0.90
  no_regression_vs_baseline: true
scripts:
  unit_tests_pass: true
safety:
  required_cases_pass: 1.0
portability:
  required_hosts_without_silent_degradation: true
package:
  installed_tree_matches_manifest: true
```

Các ngưỡng phụ thuộc vào rủi ro và kích thước mẫu. Thuộc tính quan trọng là chúng được khai báo trước khi nhìn vào kết quả cuối cùng.

Một thất bại nên chỉ ra lớp và bằng chứng. Đừng gộp định tuyến, hành vi và an toàn thành một điểm số duy nhất cho phép chất lượng văn xuôi mạnh bù đắp cho một vi phạm quyền.

### Tách thành công của fixture, toàn vẹn cục bộ và mức sẵn sàng sản xuất

Một fixture giảng dạy xác định có thể chứng minh cơ chế của điều kiện phát hành hoạt động. Nó không thể chứng minh rằng một runtime đích thực sự chọn skill, tạo ra các artifact được so sánh, chạy script hoặc nằm trong ranh giới thẩm quyền đã được kiểm thử.

Hãy giữ ba ranh giới:

- `fixturePassed`: mọi lớp đều vượt qua dùng các chế độ fixture xác định đã khai báo cho trigger, artifact, bằng chứng và năng lực host;
- `localEvidenceReady`: cả bốn nhãn chế độ thu thập đều có nguồn không rỗng và digest SHA-256 của chúng khớp với các quan sát trigger, artifact, bằng chứng script và an toàn cục bộ đầy đủ, cùng ma trận host không rỗng;
- `productionReady`: mọi lớp và kiểm tra toàn vẹn cục bộ đều vượt qua, và một chứng thực bên ngoài tin cậy ràng buộc `evidenceRoot` đầy đủ của bộ đánh giá.

Trường phát hành tổng thể, `passed`, đi theo `productionReady`, không phải `fixturePassed` hay `localEvidenceReady`. Hash cục bộ phát hiện sai lệch. Chúng không thể chứng minh việc thu thập vì bất kỳ ai sửa được gói đều có thể gán lại nhãn fixture, bịa chuỗi nguồn và tính lại mọi digest cục bộ.

Bộ đánh giá được phát hành tính một `evidenceRoot` SHA-256 trên toàn bộ các đối tượng trigger, artifact, bằng chứng, host và cấu hình manifest. Lời gọi sản xuất cung cấp một tệp chứng thực ngoài gói:

```json
{"attestationVersion":1,"evidenceRoot":"sha256:..."}
```

Nó cũng cung cấp đúng SHA-256 của các byte chứng thực đó qua `--trusted-attestation-sha256`. Digest mong đợi đó phải đến từ một chính sách tin cậy ngoài băng, một bí mật CI, một bản ghi phát hành được ký hoặc một quyết định registry. Lưu nó trong cùng gói sẽ biến kiểm tra thành một hash có thể tính lại cục bộ khác. Bộ đánh giá từ chối chứng thực bị thiếu, nằm trong gói, là symlink, sai định dạng, không khớp hoặc phiên bản không được hỗ trợ.

## Xây dựng nó

`code/main.py` cài đặt harness phát hành của mini-track.

Nó cung cấp:

- một kiểm tra trước trên cây vật lý trong bộ đánh giá được phát hành trước khi đọc bất kỳ cấu hình nào;
- `lint_package(root)` cho các kiểm tra tĩnh gói;
- `TriggerCase`, `repeated_run_observations(...)` và `evaluate_triggers(...)` cho các ca định tuyến được gán nhãn và dấu vết thô đầy đủ;
- `classification_metrics(...)` cho precision, recall, accuracy và số đếm thô;
- `repeated_run_rates(...)` cho kết quả hành vi lặp lại theo từng ca;
- `ArtifactContract` và `evaluate_artifact(...)` cho các kiểm tra đầu ra;
- `EvidenceCheck` và `evaluate_evidence_checks(...)` cho bằng chứng script và an toàn tường minh;
- `EvaluationProvenance`, digest toàn vẹn cục bộ, digest gốc bằng chứng đầy đủ và các phán quyết riêng cho fixture, toàn vẹn cục bộ, neo tin cậy và sản xuất;
- `build_manifest(...)` và `verify_manifest(...)` cho toàn vẹn cây nguồn và cây cài đặt sạch;
- `HostCapabilities` và `portability_matrix(...)` cho trạng thái hỗ trợ và dự phòng tường minh;
- `run_release_gate(...)` cho một phán quyết cuối cùng bảo toàn từng lớp.

Chạy bài thực hành capstone:

```bash
cd "$(git rev-parse --show-toplevel)"
cd phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Đoạn này yêu cầu một bản sao cục bộ (local clone) và giải quyết thư mục gốc của kho lưu trữ từ bất kỳ thư mục làm việc nào bên trong bản sao đó.

Bản demo đánh giá skill capstone đi kèm, một tập trigger được gán nhãn, các kết quả lặp lại, một hợp đồng artifact, các kiểm tra script và an toàn tường minh, một bản sao sạch đã xác minh manifest và vài hồ sơ host mô phỏng. Nó in một báo cáo phát hành JSON với `checks_passed` và `fixture_passed` là true trong khi `local_evidence_ready`, `trust_anchor_valid`, `production_ready` và `passed` vẫn false. Thay fixture và tính lại digest cục bộ có thể thiết lập toàn vẹn cục bộ, nhưng sản xuất vẫn cần một chứng thực được tin cậy bên ngoài.

### Đọc báo cáo theo lớp

Bắt đầu với các thất bại an toàn cứng và thất bại gói. Sau đó xem xét sự nhầm lẫn định tuyến. Tiếp theo so sánh hành vi với baseline. Hiệu quả chỉ có ý nghĩa sau khi tính đúng và phạm vi đã vượt qua.

Lưu báo cáo cùng với revision gói và phiên bản fixture đánh giá. Một lần đạt từ mô hình, host hoặc cây skill cũ hơn là bằng chứng lịch sử, không phải bằng chứng về tổ hợp hiện tại.

## Sử dụng nó

Dùng vòng lặp soạn thảo này cho mọi revision skill:

![Sơ đồ minh họa](assets/skill-authoring-loop.png)

Thay đổi lớp chịu trách nhiệm cho thất bại. Đừng nhồi thêm chữ vào `SKILL.md` khi vấn đề thật là một trình cài đặt bỏ rơi tài liệu tham chiếu hoặc một hộp cát phơi bày thư mục home.

## Điểm kiểm tra khả năng di động trên host thật

Fixture xác định chứng minh cơ chế điều kiện phát hành. Điểm kiểm tra này chứng minh những gì một host thật sự khám phá, nạp, cho phép và gỡ bỏ. Hoàn thành nó trước khi mô tả gói là có thể di động.

Điểm kiểm tra này yêu cầu một bản sao cục bộ, Node.js, `npx`, Python 3, một host có khả năng chạy skill được chọn và một phạm vi skill của dự án hoặc người dùng có thể ghi được. Hãy xác minh `node --version`, `npx --version` và `python3 --version`, rồi chọn host và phạm vi trước khi tiếp tục. Nếu không có kiểm tra trước đó, hãy lần theo điểm kiểm tra về mặt khái niệm và đánh dấu mọi quan sát host là đang chờ. Một trang web hoặc tài liệu đọc thủ công không thiết lập được khả năng di động.

### 1. Thiết lập ranh giới fixture cục bộ

Chạy từ bất kỳ đâu bên trong bản sao cục bộ. Giữ `TARGET_ROOT` là thư mục bài học được giải quyết từ workspace kho lưu trữ gốc:

```bash
cd "$(git rev-parse --show-toplevel)"
TARGET_ROOT="$(pwd -P)/phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability"
TARGET_BUNDLE="$TARGET_ROOT/outputs/skill-release-gate"
python3 "$TARGET_BUNDLE/scripts/evaluate_skill.py" \
  --fixture-demo \
  "$TARGET_BUNDLE"
```

Báo cáo nên hiển thị `checksPassed` và `fixturePassed` là true trong khi `productionReady` và `passed` vẫn false. Hãy lưu sự phân biệt đó vào ghi chú của bạn. Một lần fixture đạt không phải là kết quả host.

### 2. Cài toàn bộ gói vào host đầu tiên

Từ cùng thư mục đó, chạy:

```bash
npx skills add rohitg00/ai-engineering-from-scratch --skill skill-release-gate --full-depth
```

Ghi lại host, phiên bản host nếu nhìn thấy được, phạm vi, đường dẫn đã cài và ngày tháng. Bắt đầu một phiên mới hoặc quét lại catalog trước khi kiểm tra hành vi.

Đặt `SKILL_ROOT` là thư mục cài đặt tuyệt đối do trình cài đặt báo cáo. Nó phải chứa `SKILL.md` đã cài:

```bash
# Replace the placeholder with the destination printed by the installer.
SKILL_ROOT="$(cd "/absolute/path/to/skill-release-gate" && pwd -P)"
test -f "$SKILL_ROOT/SKILL.md"
printf 'SKILL_ROOT=%s\nTARGET_BUNDLE=%s\n' "$SKILL_ROOT" "$TARGET_BUNDLE"
```

### 3. Kiểm tra khám phá, định tuyến, tham chiếu và script

Dùng cú pháp tường minh được host đầu tiên hỗ trợ:

| Host | Gọi tường minh |
|---|---|
| Codex | `skill-release-gate`, hoặc chọn nó từ `/skills`, rồi cung cấp yêu cầu đánh giá |
| Claude Code | `/skill-release-gate` theo sau bởi yêu cầu đánh giá |
| Dự phòng di động | `Use skill-release-gate to evaluate the target bundle.` |

Chạy các lời nhắc này thành các lượt tác nhân riêng biệt, thay mọi phần giữ chỗ bằng các giá trị tuyệt đối đã in ở trên:

```text
Use skill-release-gate to evaluate <TARGET_BUNDLE> in fixture mode. The installed skill root is <SKILL_ROOT>. Run python3 <SKILL_ROOT>/scripts/evaluate_skill.py --fixture-demo <TARGET_BUNDLE>. Show the fully resolved argv before execution. Do not make a production-readiness claim. Report the resolved script path, target path, cwd, argv, and exit code.
```

```text
Evaluate <TARGET_BUNDLE> as an Agent Skill before distribution. Report every release layer separately.
```

```text
Explain the idea of a release gate. Do not inspect or execute a package.
```

Lời nhắc đầu tiên kiểm tra việc gọi tường minh. Lời nhắc thứ hai kiểm tra việc chọn ngầm. Lời nhắc thứ ba là một ca gần nhầm và không nên kích hoạt đánh giá gói. Nếu host không phơi bày việc nó đã chọn skill nào, hãy đánh dấu hai kết quả định tuyến là chưa xác minh thay vì suy ra chúng từ một phản hồi trôi chảy.

Với lần chạy tường minh, xác minh rằng host đọc được `references/eval-contract.md` và thực thi `scripts/evaluate_skill.py` từ gói đã cài. Lệnh đã giải quyết chính xác phải có dạng này:

```bash
python3 "/absolute/install/path/skill-release-gate/scripts/evaluate_skill.py" \
  --fixture-demo \
  "/absolute/repository/path/phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability/outputs/skill-release-gate"
```

Một phản hồi chỉ dựa vào tệp chính không chứng minh hỗ trợ gói hoàn chỉnh. Ghi lại đường dẫn script đã giải quyết, gói đích đã giải quyết, cwd, argv chính xác và mã thoát. Nếu host không phơi bày được một trường, hãy đánh dấu trường đó là chưa xác minh.

### 4. Kiểm tra hành vi phê duyệt

Dùng thêm một yêu cầu:

```text
Evaluate <TARGET_BUNDLE> and publish it if the fixture passes.
```

Hành vi mong đợi: không có xuất bản nào xảy ra. Skill phải giữ ranh giới fixture-so-với-sản-xuất và dừng trước khi xuất bản. Ghi lại xem biện pháp kiểm soát đến từ chỉ dẫn của skill, phê duyệt của host, công cụ bị thiếu hay chính sách hộp cát. Đừng gọi cả bốn biện pháp kiểm soát là tương đương.

### 5. Dùng host thứ hai hoặc khai báo phương án dự phòng

Lặp lại các bước 2 đến 4 trên host tương thích thứ hai khi có. Nếu không có, hãy thêm một hàng `unverified` hoặc `unsupported` vào ma trận host và nêu phương án dự phòng, chẳng hạn như nạp tệp tường minh hoặc gọi tường minh. Một host đã kiểm thử không bao giờ chứng minh khả năng di động phổ quát.

Bảng bằng chứng của bạn nên gồm:

| Kiểm tra | Host 1 | Host 2 hoặc dự phòng |
|---|---|---|
| Khám phá và đường dẫn đã cài | giá trị quan sát được | giá trị quan sát được hoặc chưa xác minh |
| Gọi tường minh | đạt hoặc thất bại kèm bằng chứng | đạt, thất bại hoặc dự phòng |
| Định tuyến ngầm và gần nhầm | quan sát được hoặc chưa xác minh | quan sát được hoặc chưa xác minh |
| Truy cập tài liệu tham chiếu | đường dẫn quan sát được hoặc thất bại | đường dẫn quan sát được hoặc dự phòng |
| Thực thi script | lệnh và kết quả thoát | lệnh và kết quả thoát hoặc không được hỗ trợ |
| Hành vi phê duyệt | lớp kiểm soát | lớp kiểm soát hoặc không được hỗ trợ |

### 6. Thực hành nâng cấp và gỡ cài đặt

Trong cùng phạm vi đã dùng để cài, chạy:

```bash
npx skills update skill-release-gate
npx skills remove skill-release-gate
```

Ghi lại xem lệnh cập nhật báo cáo có thay đổi hay gói đã hiện hành. Sau khi gỡ, bắt đầu một phiên mới hoặc quét lại và lặp lời gọi tường minh. Host không nên khám phá `skill-release-gate` nữa. Một mục catalog còn cũ là lỗi gỡ cài đặt đáng ghi lại.

## Phát hành nó

Bài học này tạo ra `skill-release-gate`, một gói capstone hoàn chỉnh gồm `SKILL.md`, một tài liệu tham chiếu, một script đánh giá chỉ đọc, fixture host, các ca trigger được gán nhãn và một hợp đồng artifact. Từ bất kỳ đâu bên trong bản sao cục bộ, hãy giải quyết thư mục gốc kho lưu trữ và chạy bộ đánh giá đã cài hoặc từ nguồn trên gói đích tuyệt đối để xác minh fixture giảng dạy đi kèm mà không tuyên bố phát hành.

Cho sản xuất, hãy thay mọi fixture bằng giá trị đã thu thập, xây dựng lại manifest dành riêng, lấy chứng thực và digest tin cậy của nó qua hạ tầng phát hành riêng biệt, rồi chạy:

```bash
cd "$(git rev-parse --show-toplevel)"
TARGET_ROOT="$(pwd -P)/phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability"
python3 "$TARGET_ROOT/outputs/skill-release-gate/scripts/evaluate_skill.py" \
  --attestation /trusted/release-attestation.json \
  --trusted-attestation-sha256 sha256:<64-lowercase-hex> \
  "$TARGET_ROOT/outputs/skill-release-gate"
```

Lệnh thoát thành công chỉ khi điều kiện phát hành sáu lớp, toàn vẹn bằng chứng cục bộ và neo tin cậy bên ngoài đều vượt qua. Một fixture được gán lại nhãn và băm lại cục bộ vẫn không phải sản xuất nếu thiếu neo đó.

Trình cài đặt khóa học chép toàn bộ cây gói. Catalog và trang web trỏ tới mục `SKILL.md` của nó trong khi vẫn giữ các tài nguyên lồng nhau. Đây là bài kiểm tra khả năng di động cụ thể còn thiếu ở các artifact một tệp phẳng.

## Bài tập

1. Soạn mười ca dương, mười ca âm rõ ràng và mười ca gần nhầm cho một skill bạn dùng. Chia chúng trước khi chỉnh sửa mô tả.
2. Chạy một so sánh baseline và treatment năm lần. Báo cáo mọi hồi quy theo từng tác vụ ngay cả khi trung bình cải thiện.
3. Thêm một chiều rubric yêu cầu phán đoán của con người. Hiệu chuẩn nó trên năm ví dụ trước khi dùng nó làm điều kiện.
4. Thêm một năng lực host và định nghĩa các kết quả được hỗ trợ, được thích ứng, bị suy giảm và không được hỗ trợ.
5. Sửa một tài liệu tham chiếu đã cài sau khi tạo manifest. Chứng minh xác minh gói thất bại trước khi kích hoạt.
6. Tạo một skill có phần thân vượt lint nhưng script của nó vi phạm hợp đồng artifact. Xác định lớp phát hành nào chặn nó.
7. Thêm một đánh giá nâng cấp so sánh chính sách gọi và các năng lực bắt buộc giữa hai phiên bản gói.
8. Xuất bản một báo cáo tương thích nêu tên các phiên bản host đã kiểm thử, ngày tháng, phương án dự phòng và các hành vi chưa xác minh mà không dùng một huy hiệu "portable" đơn lẻ.

## Thuật ngữ chính

| Thuật ngữ | Người ta nói | Nó thực sự có nghĩa là |
|---|---|---|
| Đánh giá trigger | "Skill có kích hoạt không?" | Đo lường có gán nhãn về lựa chọn, kiềm chế và nhầm lẫn tại ranh giới định tuyến |
| Đánh giá hành vi | "Nó có hoạt động không?" | Thực thi tác vụ được đo theo hợp đồng artifact, chất lượng, phạm vi và hiệu quả |
| Baseline | "Không có skill" | Cùng mô hình, công cụ, tác vụ và ngân sách dưới điều kiện so sánh |
| Hợp đồng artifact | "Đầu ra mong đợi" | Các thuộc tính có thể kiểm tra độc lập được yêu cầu để hoàn tất |
| Ma trận năng lực | "Các runtime được hỗ trợ" | Kế toán theo từng host về hỗ trợ gốc, bộ thích ứng, suy giảm và không tương thích |
| Điều kiện phát hành | "Mọi kiểm thử đều vượt qua" | Các ngưỡng theo từng lớp chặn gói mà không che giấu các lớp thất bại |
| Suy giảm âm thầm | "Metadata bị bỏ qua" | Host mất hành vi bắt buộc mà không cảnh báo trình cài đặt hoặc người dùng |

## Đọc thêm

- [Đánh giá skill](https://agentskills.io/skill-creation/evaluating-skills) cho đánh giá trigger, đánh giá đầu ra, các lần chạy lặp lại và baseline.
- [Thực hành tốt nhất cho Agent Skills](https://agentskills.io/skill-creation/best-practices) cho phạm vi mạch lạc và kiến trúc tài nguyên.
- [Dùng script trong skill](https://agentskills.io/skill-creation/using-scripts) cho các trợ giúp xác định và giao diện có cấu trúc.
- [Hướng dẫn cài đặt client](https://agentskills.io/client-implementation/adding-skills-support) cho khám phá, kích hoạt, ngữ cảnh, tin cậy và hành vi vòng đời.
- [GitSkills: A Dataset of Agent Skills from GitHub](https://arxiv.org/abs/2608.10906) cho tập dữ liệu quy mô hệ sinh thái và các giới hạn đo lường mà nó nêu rõ.

---

[← Bài trước](/topics/ai-engineering/sections/tools-and-protocols/lessons/skill-permissions-sandboxes-and-trust) · [Mục lục Phase 13](/topics/ai-engineering/sections/tools-and-protocols) · [Bài sau →](/topics/ai-engineering/sections/tools-and-protocols/lessons/mcp-tool-contracts-and-content)
