# `sources/` — inbox tài liệu gốc cho agent

Bỏ tài liệu gốc của **một chủ đề mới** vào một thư mục con trong đây, rồi giao
cho agent dùng skill `kasio-content-pipeline`. Agent sẽ đọc từ đây, trích xuất
vào `.kasio-work/<slug>/`, viết content package vào `topics/<slug>/` và chạy
validate.

## Cấu trúc

```text
sources/
  <topic-slug>/
    tai-lieu-chinh.pdf
    slide-01.pptx
    ghi-chu.md
    urls.txt            # tuỳ chọn: mỗi dòng một URL nguồn
    SOURCES.md          # tuỳ chọn: thứ tự đọc / ghi chú nguồn
```

- `<topic-slug>`: chữ thường, số, gạch ngang, ví dụ `aws-saa`, `kubernetes`,
  `terraform`. Đây cũng là slug topic sẽ tạo trong `topics/`.
- Có thể bỏ file trực tiếp trong `sources/<topic-slug>/` hoặc trong thư mục con
  (agent sẽ quét đệ quy). Giữ nguyên tên file gốc nếu được.
- Mỗi chủ đề một thư mục riêng; không trộn nhiều chủ đề vào một thư mục.
- Đừng đặt content đã viết (`topic.yaml`, `content.md`, …) hay file cấu hình
  web ở đây — content công bố thuộc về `topics/<slug>/`.
- Agent **không sửa/xoá** tài liệu gốc trong `sources/`; mọi bản trích xuất/ghi
  chú làm việc nằm trong `.kasio-work/<slug>/`.

## Ghi chú git

`git` bỏ qua nội dung tài liệu trong `sources/*` (trừ file `README.md` này) để
tránh commit nhầm file lớn hoặc tài liệu có bản quyền. Nếu bạn muốn version
control tài liệu nguồn, tự thêm ngoại lệ trong `.gitignore`.

## Định dạng hỗ trợ

- PDF (có text layer; bản scan cần OCR/vision), PPTX, DOCX, EPUB, HTML, TXT,
  Markdown, và URL trong `urls.txt` (agent tải nếu được phép).
- Ảnh/sơ đồ trong tài liệu được trích vào `media/` khi công cụ hỗ trợ; phần
  không đọc được sẽ được đánh dấu rõ để bạn/agent xem lại.
- Nếu PDF scan mờ, nên chuẩn bị bản text hoặc ảnh trang rõ hơn.

## Cách gọi agent

```text
Dùng kasio-content-pipeline để tạo topic "aws-saa" từ sources/aws-saa/
bằng tiếng Việt, chưa cần UI riêng.
```

Hoặc nếu đã bỏ sẵn thư mục và chỉ muốn trích xuất trước:

```text
Dùng kasio-content-ingest để trích xuất sources/aws-saa/ vào
.kasio-work/aws-saa/ và báo các phần cần xem lại.
```

Nếu tên thư mục chưa phải slug hợp lệ hoặc bạn muốn tiêu đề khác, nói rõ với
agent (ví dụ: *“slug là `aws-saa`, tiêu đề ‘AWS Solutions Architect’”*). Nếu
trong `sources/` có nhiều thư mục chủ đề, hãy chỉ đích danh thư mục cần dùng.
