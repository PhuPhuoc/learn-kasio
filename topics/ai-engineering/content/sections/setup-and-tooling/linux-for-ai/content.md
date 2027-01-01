---
schema: 1
id: linux-for-ai
legacyId: phase-00-setup-and-tooling/11-linux-for-ai
title: Linux cho công việc AI
order: 11
numLabel: "11"
durationMin: 30
type: Kiến thức
language: ""
prereq: Phase 00, bài 01
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/00-setup-and-tooling/11-linux-for-ai/docs/en.md
---

Nhiều bài huấn luyện và máy GPU chạy Linux. Bài này cung cấp những thao tác bạn cần khi vào một máy Linux lần đầu.


**Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*** · Dòng lệnh Linux



## Mục tiêu học tập

- Di chuyển trong hệ tệp Linux và thao tác trên tệp bằng dòng lệnh.
- Hiểu quyền tệp và cách dùng `chmod`, `chown` khi hiện “Permission denied”.
- Cài gói hệ thống bằng `apt` và chuẩn bị máy GPU mới.
- Nhận biết khác biệt giữa macOS và Linux khi làm việc từ xa.

## Vấn đề

Bạn có thể dùng macOS hoặc Windows trên máy cá nhân, nhưng máy GPU đám mây thường mở ra một phiên Ubuntu qua SSH. Bạn sẽ thao tác bằng terminal để tìm đường dẫn, cài gói và xem tiến trình.

Các bước dưới đây đủ để chuẩn bị và sử dụng một máy Linux từ xa cho bài học.

## Cấu trúc hệ tệp

Mọi đường dẫn Linux nằm dưới thư mục gốc `/`. Sơ đồ cho thấy các thư mục bạn sẽ thường gặp.

![Từ gốc Linux truy cập các nhánh chứa dữ liệu người dùng, cấu hình hệ thống, log và thiết bị](assets/11-thu-muc-linux.png)

<details>
<summary>Xem sơ đồ dưới dạng Mermaid</summary>

```mermaid
flowchart TD
    A["Gốc hệ tệp /"]
    B["Dữ liệu người dùng · /home và /tmp"]
    C["Chương trình, cấu hình · /usr và /etc"]
    D["Log và ổ gắn ngoài · /var/log, /mnt hoặc /media"]
    E["Thông tin nhân và thiết bị · /proc và /sys"]
    A --> B
    A --> C
    A --> D
    A --> E
```

</details>

Thư mục cá nhân là `~`, trên Ubuntu thường tương ứng với `/home/tên-người-dùng`. Đây là nơi phù hợp để giữ code, dữ liệu và môi trường của riêng bạn.

## Các lệnh cơ bản

Bài gom những lệnh thường dùng trên máy GPU theo nhóm thao tác.

### Di chuyển giữa các thư mục

```bash
pwd                         # Where am I?
ls                          # What's here?
ls -la                      # What's here, including hidden files with details?
cd /path/to/dir             # Go there
cd ~                        # Go home
cd ..                       # Go up one level
```

### Tạo, sao chép, di chuyển và xóa

```bash
mkdir my-project            # Create a directory
mkdir -p a/b/c              # Create nested directories in one shot

cp file.txt backup.txt      # Copy a file
cp -r src/ src-backup/      # Copy a directory (recursive)

mv old.txt new.txt          # Rename a file
mv file.txt /tmp/           # Move a file

rm file.txt                 # Delete a file (no trash, it's gone)
rm -rf my-dir/              # Delete a directory and everything inside
```

`rm -rf` xóa ngay, kể cả thư mục con. Kiểm tra đường dẫn trước khi chạy.

### Đọc tệp

```bash
cat file.txt                # Print entire file
head -20 file.txt           # First 20 lines
tail -20 file.txt           # Last 20 lines
tail -f log.txt             # Follow a log file in real time (Ctrl+C to stop)
less file.txt               # Scroll through a file (q to quit)
```

### Tìm tệp và tìm nội dung

```bash
grep "error" training.log           # Find lines containing "error"
grep -r "learning_rate" .           # Search all files in current directory
grep -i "cuda" config.yaml          # Case-insensitive search

find . -name "*.py"                 # Find all Python files under current dir
find . -name "*.ckpt" -size +1G     # Find checkpoint files larger than 1GB
```

## Quyền truy cập

Mỗi tệp có chủ sở hữu và các quyền đọc, ghi hoặc thực thi. Quyền sai có thể làm script không chạy được hoặc từ chối việc tạo tệp trong thư mục.

```bash
ls -l train.py
# -rwxr-xr-- 1 user group 2048 Mar 19 10:00 train.py
#  ^^^             owner permissions: read, write, execute
#     ^^^          group permissions: read, execute
#        ^^        everyone else: read only
```

Một số cách sửa đúng loại quyền cần thiết.

```bash
chmod +x train.sh           # Make a script executable
chmod 755 deploy.sh         # Owner: full, others: read+execute
chmod 644 config.yaml       # Owner: read+write, others: read only

chown user:group file.txt   # Change who owns a file (needs sudo)
```

Khi gặp “Permission denied”, dùng `ls -l` để xem chủ sở hữu và quyền. Nếu script của bạn thiếu quyền thực thi, `chmod +x` là bước phù hợp. Dùng `sudo` cho tác vụ hệ thống cần quyền quản trị.

## Quản lý gói bằng apt

Ubuntu dùng `apt` để cài phần mềm cấp hệ thống.

```bash
sudo apt update             # Refresh the package list (always do this first)
sudo apt install -y htop    # Install a package (-y skips confirmation)
sudo apt install -y build-essential  # C compiler, make, etc. Needed by many Python packages
sudo apt install -y tmux    # Terminal multiplexer (keep sessions alive after disconnect)

apt list --installed        # What's installed?
sudo apt remove htop        # Uninstall
```

Các gói khóa thường dùng trên máy GPU mới.

```bash
sudo apt update && sudo apt install -y \
    build-essential \
    git \
    curl \
    wget \
    tmux \
    htop \
    unzip \
    python3-venv
```

## Người dùng và sudo

Khi đăng nhập bằng tài khoản thường, một số thao tác quản trị cần quyền root.

```bash
whoami                      # What user am I?
sudo command                # Run a single command as root
sudo su                     # Become root (exit to go back, use sparingly)
```

Máy GPU thuê riêng thường cấp `sudo` cho tài khoản của bạn. Dùng quyền quản trị theo từng thao tác cần thiết.

## Tiến trình và systemd

Khi nghi huấn luyện bị treo hoặc muốn biết chương trình nào đang chạy, dùng các lệnh sau.

```bash
htop                        # Interactive process viewer (q to quit)
ps aux | grep python        # Find running Python processes
kill 12345                  # Gracefully stop process with PID 12345
kill -9 12345               # Force kill (use when graceful doesn't work)
nvidia-smi                  # GPU processes and memory usage
```

systemd quản lý dịch vụ chạy nền. Bạn có thể gặp nó khi vận hành máy phục vụ mô hình.

```bash
sudo systemctl start nginx          # Start a service
sudo systemctl stop nginx           # Stop it
sudo systemctl restart nginx        # Restart it
sudo systemctl status nginx         # Check if it's running
sudo systemctl enable nginx         # Start automatically on boot
```

## Dung lượng đĩa

Trọng số mô hình, dataset *(chú thích: tập dữ liệu dùng để huấn luyện hoặc đánh giá)* và cache có thể nhanh chóng làm đầy đĩa máy GPU.

```bash
df -h                       # Disk usage for all mounted drives
df -h /home                 # Disk usage for /home specifically

du -sh *                    # Size of each item in current directory
du -sh ~/.cache             # Size of your cache (pip, huggingface models land here)
du -sh /data/checkpoints/   # Check how big your checkpoints are

# Find the biggest space hogs
du -h --max-depth=1 / 2>/dev/null | sort -hr | head -20
```

Các ví dụ để xem và dọn những phần có thể tải lại. Kiểm tra mục tiêu của lệnh xóa trước khi chạy.

```bash
# Clear pip cache
pip cache purge

# Clear apt cache
sudo apt clean

# Remove old checkpoints you don't need
rm -rf checkpoints/epoch_01/ checkpoints/epoch_02/
```

## Mạng

Dùng dòng lệnh để tải mô hình, truyền tệp hoặc thử API.

```bash
# Download files
wget https://example.com/model.bin                   # Download a file
curl -O https://example.com/data.tar.gz              # Same thing with curl
curl -s https://api.example.com/health | python3 -m json.tool  # Hit an API, pretty-print JSON

# Transfer files between machines
scp model.bin user@remote:/data/                     # Copy file to remote machine
scp user@remote:/data/results.csv .                  # Copy file from remote to local
scp -r user@remote:/data/checkpoints/ ./local-dir/   # Copy directory

# Sync directories (faster than scp for large transfers, resumes on failure)
rsync -avz --progress ./data/ user@remote:/data/
rsync -avz --progress user@remote:/results/ ./results/
```

Với tệp lớn, `rsync` có thể truyền phần thay đổi và tiếp tục hiệu quả sau khi kết nối bị gián đoạn với các tùy chọn phù hợp.

## Duy trì phiên bằng tmux

Khi SSH bị ngắt, chương trình gắn với phiên terminal có thể dừng theo. tmux giữ chương trình trong một phiên vẫn chạy trên máy chủ.

```bash
tmux new -s train           # Start a new session named "train"
# ... start your training, then:
# Ctrl+B, then D            # Detach (training keeps running)

tmux ls                     # List sessions
tmux attach -t train        # Reattach to session

# Inside tmux:
# Ctrl+B, then %            # Split pane vertically
# Ctrl+B, then "            # Split pane horizontally
# Ctrl+B, then arrow keys   # Switch between panes
```

Dùng tmux cho các đợt huấn luyện dài mà bạn muốn quay lại xem tiến độ.

## WSL2 cho người dùng Windows

WSL2 cung cấp môi trường Linux trên Windows để bạn dùng các lệnh trong bài.

```bash
# In PowerShell (admin)
wsl --install -d Ubuntu-24.04

# After restart, open Ubuntu from Start menu
sudo apt update && sudo apt upgrade -y
```

WSL2 chạy nhân Linux. Từ Ubuntu trong WSL, bạn thường thấy tệp cá nhân Windows ở `/mnt/c/Users/TênCủaBạn/`.

Để dùng GPU NVIDIA với WSL2, cài driver NVIDIA tương thích ở Windows. Các thư viện CUDA chạy bên trong WSL dùng giao diện GPU do Windows cung cấp.

## Khác biệt khi chuyển từ macOS sang Linux

Những thao tác quen thuộc có thể dùng lệnh hoặc đường dẫn khác.

| macOS | Linux | Ghi chú |
|---|---|---|
| `brew install` | `sudo apt install` | Tên gói có thể khác. `htop` giống nhau, trong khi `readline` trên Homebrew tương ứng gói phát triển `libreadline-dev` trong ví dụ Ubuntu. |
| `open file.txt` | `xdg-open file.txt` | Máy từ xa thường không có giao diện đồ họa. Xem văn bản bằng `cat` hoặc `less`. |
| `pbcopy` và `pbpaste` | Phụ thuộc môi trường đồ họa | Phiên SSH thông thường không dùng trực tiếp clipboard của Mac. |
| `~/.zshrc` | `~/.bashrc` | macOS thường dùng zsh, nhiều máy chủ Linux dùng bash. |
| `/opt/homebrew/` | `/usr/bin/`, `/usr/local/bin/` | Vị trí thực thi và thư viện khác nhau. |
| `sed -i '' 's/a/b/' file` | `sed -i 's/a/b/' file` | Phiên bản sed trên macOS cần chuỗi rỗng sau `-i` khi không tạo bản sao lưu. |
| Volume mặc định thường không phân biệt hoa thường | Hệ tệp thường phân biệt hoa thường | `Model.py` và `model.py` là hai tên khác nhau trên Linux thông thường. |
| Xuống dòng LF | Xuống dòng LF | Tệp từ Windows có thể dùng CRLF. Dùng `dos2unix` khi định dạng này làm script bash không chạy. |

## Bảng lệnh tra nhanh

| Việc cần làm | Lệnh |
|---|---|
| Di chuyển và tìm đường dẫn | `pwd`, `ls`, `cd`, `find` |
| Thao tác hoặc đọc tệp | `cp`, `mv`, `rm`, `mkdir`, `cat`, `head`, `tail`, `less` |
| Tìm kiếm | `grep`, `find` |
| Xem hoặc đổi quyền | `chmod`, `chown`, `sudo` |
| Quản lý gói | `apt update`, `apt install` |
| Theo dõi tiến trình | `htop`, `ps`, `kill`, `nvidia-smi` |
| Quản lý dịch vụ | `systemctl start`, `stop`, `restart`, `status` |
| Xem dung lượng đĩa | `df -h`, `du -sh` |
| Dùng mạng và chuyển tệp | `curl`, `wget`, `scp`, `rsync` |
| Quản lý phiên | `tmux new`, `attach`, `detach` |

## Bài tập

1. SSH vào máy Linux hoặc mở WSL2, vào thư mục cá nhân, tạo thư mục dự án và ba tệp rỗng bằng `touch`, sau đó dùng `ls -la`.
2. Cài `htop` bằng apt rồi tìm tiến trình dùng nhiều bộ nhớ nhất.
3. Mở tmux, chạy `sleep 300`, tách phiên, liệt kê phiên và kết nối lại.
4. Dùng `df -h` để xem dung lượng trống rồi tìm thứ chiếm chỗ trong `~/.cache` bằng `du -sh ~/.cache/*`.
5. Chuyển tệp tới máy từ xa bằng `scp`, sau đó bằng `rsync` và so sánh.

### Gợi ý

**Bài 1.** Chạy `cd ~`, tạo thư mục bằng `mkdir` rồi vào thư mục đó. Dùng `touch` với ba tên. Trong `ls -la`, kiểm tra tệp có kích thước 0 và chủ sở hữu là tài khoản của bạn.

**Bài 2.** Cài bằng `sudo apt install -y htop`, mở `htop`, bấm `F6` và chọn `MEM%`. Đọc tiến trình đứng đầu.

**Bài 3.** Dùng `tmux new -s train`, chạy `sleep 300` rồi bấm `Ctrl+B` và `d`. Dùng `tmux ls` và `tmux attach -t train`. Kiểm tra trong vòng 5 phút để thấy lệnh vẫn đang chạy.

**Bài 4.** Xem cột `Avail` của hệ tệp chứa thư mục cá nhân trong `df -h`. Dùng `du -sh ~/.cache/* | sort -h` để đưa mục lớn nhất xuống cuối.

**Bài 5.** Chép cùng tệp bằng `scp file.txt user@host:~/` và `rsync -avP file.txt user@host:~/`. Chạy `rsync` lần nữa. Nếu tệp không đổi, lượng dữ liệu chuyển sẽ rất ít.

---

[← Bài trước](/topics/ai-engineering/sections/setup-and-tooling/lessons/terminal-and-shell) · [Mục lục Phase 00](/topics/ai-engineering/sections/setup-and-tooling) · [Bài sau →](/topics/ai-engineering/sections/setup-and-tooling/lessons/debugging-and-profiling)
