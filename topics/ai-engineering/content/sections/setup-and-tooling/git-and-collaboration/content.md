---
schema: 1
id: git-and-collaboration
legacyId: phase-00-setup-and-tooling/02-git-and-collaboration
title: Git và làm việc nhóm
order: 2
numLabel: "02"
durationMin: 30
type: Kiến thức
language: Các lệnh Git
prereq: Phase 00, bài 01
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/00-setup-and-tooling/02-git-and-collaboration/docs/en.md
---

Dùng Git để lưu lại quá trình thay đổi mã, thí nghiệm và mô hình trong khóa học.





## Mục tiêu học tập

- Thiết lập tên và email cho Git, rồi dùng `add`, `commit`, `push` trong công việc hằng ngày.
- Tạo và hợp nhất nhánh để thử nghiệm độc lập với nhánh chính.
- Viết `.gitignore` để bỏ qua checkpoint mô hình và tệp nhị phân lớn.
- Dùng `git log` để đọc lịch sử thay đổi của dự án.

## Vấn đề

Qua 20 phase, bạn sẽ tạo hàng trăm tệp mã. Quản lý phiên bản giúp khôi phục phiên bản trước, xem thay đổi nào gây lỗi và phối hợp với người khác.

Git là công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* quản lý phiên bản trên máy. GitHub là nơi lưu kho mã trực tuyến. Kho mã, hay *repository* hoặc *repo*, gồm các tệp dự án và lịch sử do Git quản lý.

## Khái niệm

![Luồng Git qua thư mục làm việc, vùng chờ, kho cục bộ và GitHub](assets/02-luong-thay-doi-git.png)

Theo chiều ngược lại, `git fetch` tải lịch sử từ xa về kho cục bộ. `git pull` tải rồi tích hợp thay đổi vào nhánh đang làm việc.

<details>
<summary>Xem sơ đồ dưới dạng Mermaid</summary>

```mermaid
flowchart TD
    A["Thư mục làm việc · Các tệp đang sửa"]
    B["Vùng chờ · Các thay đổi được chọn"]
    C["Kho Git cục bộ · Lịch sử commit"]
    D["Kho GitHub · Bản từ xa"]
    A -->|"git add"| B
    B -->|"git commit"| C
    C -->|"git push"| D
```

</details>

Ba thói quen cần nhớ.

1. Lưu định kỳ bằng `git commit`.
2. Đưa thay đổi đã lưu lên kho từ xa bằng `git push`.
3. Tạo nhánh cho thử nghiệm bằng `git checkout -b experiment`.

## Thực hành

### Bước 1. Thiết lập Git

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

### Bước 2. Quy trình hằng ngày

```bash
git status
git add file.py
git commit -m "Add perceptron implementation"
git push origin main
```

### Bước 3. Tạo nhánh cho thử nghiệm

```bash
git checkout -b experiment/new-optimizer

# ... make changes, commit ...

git checkout main
git merge experiment/new-optimizer
```

### Bước 4. Làm việc với kho mã của khóa

Quyền ghi vào kho gốc thuộc về người bảo trì. Chọn **Fork** ở góc trên bên phải GitHub, rồi clone bản fork của bạn. Khi đó `origin` trỏ tới bản sao thuộc tài khoản của bạn.

```bash
git clone https://github.com/YOUR-USERNAME/ai-engineering-from-scratch.git
cd ai-engineering-from-scratch

git checkout -b my-progress
# work through lessons, commit your code
git push origin my-progress
```

## Áp dụng

Các lệnh cần dùng trong khóa này.

| Lệnh | Khi dùng |
|---|---|
| `git clone` | Tải kho mã về máy. |
| `git add` và `git commit` | Chọn thay đổi cần lưu và tạo một mốc trong lịch sử. |
| `git push` | Gửi các commit lên GitHub. |
| `git checkout -b` | Tạo và chuyển sang nhánh để thử nghiệm. |
| `git log --oneline` | Xem lịch sử ở dạng mỗi commit một dòng. |

Các thao tác trên đủ cho quy trình trong bài. Có thể học rebase, cherry-pick và submodule khi gặp tình huống cần chúng.

## Bài tập

1. Fork repo, clone bản fork, tạo nhánh `my-progress`, tạo một tệp, commit rồi push.
2. Tạo `.gitignore` cho tệp checkpoint có đuôi `.pt`, `.pth` và `.safetensors`.
3. Dùng `git log --oneline` để xem các bài học được bổ sung theo thời gian.

### Gợi ý

**Bài 1.** Chọn **Fork** trên GitHub, rồi chạy `git clone` với URL của bản fork. Sau `git push -u origin my-progress`, mở bản fork và kiểm tra nhánh cùng tệp vừa thêm có xuất hiện.

**Bài 2.** Thêm từng mẫu như `*.pt` vào `.gitignore` ở gốc repo. Tạo một tệp rỗng cho mỗi đuôi, sau đó dùng `git status` để kiểm tra chúng đã được bỏ qua.

**Bài 3.** Chạy `git log --oneline`, rồi chạy `git log --oneline -- phases/00-setup-and-tooling` để lọc commit có thay đổi Phase 00. Chọn một commit và dùng `git show --stat <hash>` để xem những tệp được thêm hoặc sửa.

## Thuật ngữ

| Thuật ngữ | Cách gọi dễ hiểu | Nghĩa trong Git |
|---|---|---|
| Commit | Mốc lưu | Ảnh chụp trạng thái dự án tại một thời điểm. |
| Branch | Nhánh | Tên trỏ tới một commit. Con trỏ tiến lên khi bạn tạo commit mới trên nhánh. |
| Merge | Hợp nhất | Tích hợp thay đổi từ một nhánh vào nhánh khác. |
| Remote | Kho ở nơi khác | Kho mã nằm ở một địa chỉ khác, chẳng hạn GitHub hoặc GitLab. |

---

[← Bài trước](/topics/ai-engineering/sections/setup-and-tooling/lessons/dev-environment) · [Mục lục Phase 00](/topics/ai-engineering/sections/setup-and-tooling) · [Bài sau →](/topics/ai-engineering/sections/setup-and-tooling/lessons/gpu-setup-and-cloud)
