---
schema: 1
id: editor-setup
legacyId: phase-00-setup-and-tooling/08-editor-setup
title: Thiết lập trình soạn mã
order: 8
numLabel: "08"
durationMin: 20
type: Thực hành
language: ""
prereq: Phase 00, bài 01
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/00-setup-and-tooling/08-editor-setup/docs/en.md
---

Trình soạn mã là nơi bạn viết, chạy, kiểm tra và chỉnh sửa chương trình. Cấu hình trước giúp các thao tác đó dễ lặp lại.


**Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*** · VS Code và các tiện ích



## Mục tiêu học tập

- Cài VS Code và tiện ích cần dùng cho Python, Jupyter, kiểm tra mã và SSH.
- Bật định dạng khi lưu, kiểm tra kiểu và cuộn kết quả notebook.
- Dùng Remote SSH để sửa và gỡ lỗi mã trên máy GPU từ xa.
- Hiểu các lựa chọn Cursor, Windsurf và Neovim trong quy trình làm AI.

## Vấn đề

Bạn sẽ thường xuyên viết Python, chạy notebook, gỡ lỗi vòng lặp huấn luyện và kết nối máy GPU. Nếu trình soạn mã chưa cấu hình, gợi ý mã, báo lỗi tại dòng, định dạng và terminal đều phải xử lý thủ công.

Khoảng thời gian thiết lập ban đầu giúp tránh lặp lại các thao tác ấy qua mỗi buổi học.

## Khái niệm

Môi trường soạn mã của bài có năm lớp.

![Năm lớp cấu hình từ VS Code đến kết nối máy GPU bằng SSH](assets/08-nam-lop-trinh-soan-ma.png)

<details>
<summary>Xem sơ đồ dưới dạng Mermaid</summary>

```mermaid
flowchart TD
    A["VS Code · Trình soạn mã"]
    B["Tiện ích · Python, Jupyter, Pylance"]
    C["Thiết lập · Định dạng, kiểm tra kiểu"]
    D["Terminal · Chạy mã, theo dõi GPU"]
    E["Remote SSH · Làm việc trên máy khác"]
    A --> B
    B --> C
    C --> D
    D --> E
```

</details>

## Thực hành

### Bước 1. Cài VS Code

Khóa dùng VS Code vì chạy trên các hệ điều hành phổ biến, có tiện ích Jupyter và hỗ trợ môi trường Python.

Tải tại [trang VS Code](https://code.visualstudio.com/).

Kiểm tra từ terminal.

```bash
code --version
```

Nếu macOS chưa tìm được lệnh `code`, mở VS Code, bấm `Cmd+Shift+P`, tìm **Shell Command** rồi chọn **Install 'code' command in PATH**.

### Bước 2. Cài các tiện ích chính

Mở terminal tích hợp của VS Code bằng tổ hợp Ctrl và phím dấu huyền, rồi cài các tiện ích sau.

```bash
code --install-extension ms-python.python
code --install-extension ms-python.vscode-pylance
code --install-extension ms-toolsai.jupyter
code --install-extension eamodio.gitlens
code --install-extension ms-vscode-remote.remote-ssh
code --install-extension ms-python.debugpy
code --install-extension ms-python.black-formatter
code --install-extension charliermarsh.ruff
```

Vai trò của từng tiện ích.

| Tiện ích | Dùng để |
|---|---|
| Python | Nhận diện môi trường ảo, chạy và gỡ lỗi Python. |
| Pylance | Kiểm tra kiểu, tự động hoàn thành và tìm thư viện import. |
| Jupyter | Chạy notebook trong VS Code và xem biến. |
| GitLens | Xem ai đã thay đổi dòng mã và lịch sử liên quan. |
| Remote SSH | Mở thư mục dự án trên máy GPU từ xa. |
| Debugpy | Dừng và chạy từng bước khi gỡ lỗi Python. |
| Black Formatter | Định dạng Python khi lưu. |
| Ruff | Kiểm tra nhanh mã và báo những lỗi phổ biến. |

Tệp `code/vscode/extensions.json` chứa danh sách của khóa. Sao chép vào `.vscode/extensions.json` trong dự án để VS Code gợi ý cài khi mở thư mục đó.

### Bước 3. Chỉnh thiết lập

Sao chép `code/vscode/settings.json` hoặc mở **Settings → Open Settings (JSON)** để áp dụng từng khóa.

Ví dụ các thiết lập chính.

```jsonc
{
    "python.analysis.typeCheckingMode": "basic",
    "editor.formatOnSave": true,
    "editor.rulers": [88, 120],
    "notebook.output.scrolling": true,
    "files.autoSave": "afterDelay"
}
```

Ý nghĩa của các thiết lập.

- **Type checking basic.** Báo một số lỗi kiểu trước khi chạy, ví dụ truyền đối số sai kiểu. Kích thước tensor vẫn cần được kiểm tra ở chỗ tính toán.
- **Format on save.** Tự chạy trình định dạng như Black mỗi lần lưu.
- **Thước dọc 88 và 120.** Mốc 88 theo độ dài dòng mặc định của Black. Mốc 120 giúp phát hiện docstring và chú thích quá dài.
- **Cuộn kết quả notebook.** Giữ ô kết quả gọn khi vòng lặp huấn luyện in nhiều dòng.
- **Tự động lưu.** Giảm khả năng chạy tệp cũ vì quên lưu thay đổi.

### Bước 4. Terminal tích hợp

Dùng terminal của VS Code để chạy script, theo dõi GPU và quản lý môi trường.

Ví dụ cách thiết lập terminal.

```jsonc
{
    "terminal.integrated.defaultProfile.osx": "zsh",
    "terminal.integrated.defaultProfile.linux": "bash",
    "terminal.integrated.fontSize": 13,
    "terminal.integrated.scrollback": 10000
}
```

Một số phím tắt trong cấu hình của bài.

| Thao tác | macOS | Linux/Windows |
|---|---|---|
| Bật hoặc ẩn terminal | Ctrl + phím dấu huyền | Ctrl + phím dấu huyền |
| Mở terminal mới | Ctrl + Shift + phím dấu huyền | Ctrl + Shift + phím dấu huyền |
| Chia terminal | `Cmd + Backslash` | `Ctrl+Shift+5` |

Chia terminal để một bên chạy script, bên kia theo dõi GPU bằng `nvidia-smi -l 1` hoặc `watch -n 1 nvidia-smi`.

### Bước 5. Làm việc từ xa bằng SSH

Huấn luyện có thể chạy trên máy ảo đám mây hoặc máy GPU của phòng lab. Remote SSH cho phép mở hệ tệp, sửa mã, dùng terminal và gỡ lỗi trên máy từ xa ngay trong VS Code.

Cách kết nối.

1. Cài Remote SSH như ở bước 2.
2. Bấm `Ctrl+Shift+P` hoặc `Cmd+Shift+P`, chọn **Remote-SSH: Connect to Host**.
3. Nhập `user@your-gpu-box-ip` bằng tên người dùng và địa chỉ thật.
4. VS Code tự thiết lập thành phần máy chủ ở máy từ xa khi kết nối thành công.

Dùng khóa SSH nếu muốn xác thực mà không nhập lại mật khẩu máy từ xa.

```bash
ssh-keygen -t ed25519 -C "your-email@example.com"
ssh-copy-id user@your-gpu-box-ip
```

Thêm cấu hình máy vào `~/.ssh/config` để kết nối bằng tên ngắn.

```text
Host gpu-box
    HostName 203.0.113.50
    User ubuntu
    IdentityFile ~/.ssh/id_ed25519
    ForwardAgent yes
```

Sau đó chọn **Remote-SSH: Connect to Host → gpu-box**.

## Công cụ thay thế

### Cursor

[Cursor](https://cursor.com/) dựa trên VS Code và tích hợp tính năng sinh mã bằng AI. Có thể dùng lại định dạng `settings.json` và `extensions.json` trong bài.

### Windsurf

[Windsurf](https://windsurf.com/) cũng dựa trên hệ sinh thái VS Code. Nếu dùng Windsurf, đối chiếu các tiện ích, thiết lập và kết nối từ xa tương ứng trong phiên bản đang dùng.

### Vim hoặc Neovim

Nếu bạn đã quen Vim hoặc Neovim, khóa đưa ra các thành phần cơ bản cho Python.

- Pyright hoặc pylsp để kiểm tra kiểu, qua Mason hoặc cài thủ công.
- nvim-lspconfig để kết nối trình chủ ngôn ngữ.
- jupyter-vim hoặc molten-nvim để chạy theo ô.
- telescope.nvim để tìm tệp và ký hiệu.
- none-ls.nvim kết hợp Black và Ruff để định dạng, kiểm tra mã.

Nếu mới bắt đầu và chưa dùng Vim, bài dùng VS Code để bạn học Python và AI trước.

## Áp dụng

Quy trình làm việc hằng ngày với cấu hình này.

1. Mở thư mục dự án trong VS Code hoặc kết nối tới máy GPU bằng Remote SSH.
2. Viết Python và xem gợi ý mã, kiểu dữ liệu và lỗi theo dòng.
3. Chạy notebook ngay trong VS Code.
4. Dùng terminal để chạy huấn luyện, `uv pip install` và theo dõi GPU.
5. Xem lại thay đổi bằng GitLens trước khi commit.

## Bài tập

1. Cài VS Code và các tiện ích ở bước 2.
2. Áp dụng `settings.json` của bài cho VS Code.
3. Mở một tệp Python để kiểm tra gợi ý kiểu của Pylance và định dạng tự động của Black.
4. Nếu có máy từ xa, thiết lập Remote SSH rồi mở một thư mục trên máy đó.

### Gợi ý

**Bài 1.** Cài từng tiện ích trong bảng hoặc từng ID trong `code/vscode/extensions.json` bằng `code --install-extension <id>`. Dùng `code --list-extensions` để đối chiếu.

**Bài 2.** Mở **Settings → Open Settings (JSON)** rồi chép nội dung `code/vscode/settings.json`. Nếu đã có cấu hình, ghép từng khóa vào tệp để JSON vẫn hợp lệ.

**Bài 3.** Viết hàm có chú thích kiểu rồi rê chuột lên lời gọi để xem kiểu Pylance suy ra. Thêm khoảng trắng thừa ở một dòng, lưu và quan sát Black chỉnh lại.

**Bài 4.** Thêm máy chủ vào `~/.ssh/config` rồi thử `ssh <host>` trong terminal. Sau đó thử Remote SSH và xem tên máy trong thanh trạng thái.

## Thuật ngữ

| Thuật ngữ | Cách hiểu | Ý nghĩa |
|---|---|---|
| LSP | Giao thức hỗ trợ viết mã | Chuẩn cho trình soạn mã nhận thông tin kiểu, đề xuất và chẩn đoán từ trình chủ ngôn ngữ. |
| Pylance | Công cụ phân tích Python | Trình chủ ngôn ngữ của Microsoft dùng Pyright cho gợi ý và kiểm tra kiểu. |
| Remote SSH | Làm việc trên máy từ xa | Tiện ích chạy thành phần nhẹ ở máy từ xa và kết nối với VS Code trên máy bạn. |
| Format on save | Định dạng khi lưu | Mỗi lần lưu, trình soạn mã gọi công cụ như Black hoặc Ruff để chuẩn hóa cách trình bày. |

---

[← Bài trước](/topics/ai-engineering/sections/setup-and-tooling/lessons/docker-for-ai) · [Mục lục Phase 00](/topics/ai-engineering/sections/setup-and-tooling) · [Bài sau →](/topics/ai-engineering/sections/setup-and-tooling/lessons/data-management)
