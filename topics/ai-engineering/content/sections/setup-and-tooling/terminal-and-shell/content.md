---
schema: 1
id: terminal-and-shell
legacyId: phase-00-setup-and-tooling/10-terminal-and-shell
title: Terminal và shell
order: 10
numLabel: "10"
durationMin: 35
type: Kiến thức
language: ""
prereq: Phase 00, bài 01
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/00-setup-and-tooling/10-terminal-and-shell/docs/en.md
---

Terminal là giao diện để chạy huấn luyện, xem log, quản lý môi trường và kết nối máy từ xa. Shell là chương trình đọc lệnh bạn nhập trong đó.


**Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*** · Shell, tmux, SSH



## Mục tiêu học tập

- Ghép lệnh, chuyển hướng đầu ra và lọc log bằng `grep`.
- Tạo phiên tmux nhiều khung để huấn luyện và theo dõi GPU đồng thời.
- Xem tài nguyên hệ thống bằng `htop`, `nvtop` và `nvidia-smi`.
- Truyền tệp giữa các máy bằng SSH, `scp` và `rsync`.

## Vấn đề

Chạy huấn luyện, theo dõi GPU, xem log trực tiếp, kết nối máy bằng SSH và quản lý môi trường đều có bước dùng shell. Thành thạo những thao tác thường gặp giúp bạn tìm lỗi và kiểm tra kết quả nhanh hơn.

Bài này tập trung vào các mẫu lệnh cần dùng trong công việc AI.

## Khái niệm

![Một phiên tmux giữ ba khung chạy huấn luyện, theo dõi GPU và đọc log](assets/10-mot-phien-tmux.png)

<details>
<summary>Xem sơ đồ dưới dạng Mermaid</summary>

```mermaid
flowchart TD
    A["Phiên tmux trên máy chủ"]
    B["Khung 1 · python train.py"]
    C["Khung 2 · watch -n1 nvidia-smi"]
    D["Khung 3 · tail kèm grep để xem loss"]
    E["Khi SSH ngắt · Phiên ở máy chủ vẫn chạy"]
    A --> B
    A --> C
    A --> D
    A -->|"Tách khỏi phiên"| E
```

</details>

Ba việc có thể cùng chạy trong một phiên tmux. Bạn có thể tách khỏi phiên, ngắt SSH rồi kết nối lại và mở lại đúng phiên cũ. Tác vụ tiếp tục trên máy chủ miễn là máy và phiên tmux vẫn chạy.

## Thực hành

### Bước 1. Xác định shell

Kiểm tra shell đang dùng.

```bash
echo $SHELL
```

Nhiều hệ dùng `bash` hoặc `zsh`. Các lệnh của bài được minh họa theo hai shell này.

Những thao tác cần biết.

```bash
# Move around
cd ~/projects/ai-engineering-from-scratch
pwd
ls -la

# History search (most useful shortcut you'll learn)
# Ctrl+R then type part of a previous command
# Press Ctrl+R again to cycle through matches

# Clear terminal
clear   # or Ctrl+L

# Cancel a running command
# Ctrl+C

# Suspend a running command (resume with fg)
# Ctrl+Z
```

### Bước 2. Pipe và chuyển hướng

Pipe nối đầu ra của một lệnh với đầu vào của lệnh sau. Ví dụ, lệnh đầu đọc log và lệnh sau chỉ giữ những dòng có từ “loss *(chú thích: hàm mất mát: con số đo mức sai của dự đoán)*”.

```bash
# Count how many times "loss" appears in a log
cat train.log | grep "loss" | wc -l

# Extract just the loss values from training output
grep "loss:" train.log | awk '{print $NF}' > losses.txt

# Watch a log file update in real time, filtering for errors
tail -f train.log | grep --line-buffered "ERROR"

# Sort experiments by final accuracy
grep "final_accuracy" results/*.log | sort -t= -k2 -n -r

# Redirect stdout and stderr to separate files
python train.py > output.log 2> errors.log

# Redirect both to the same file
python train.py > train_full.log 2>&1
```

Bốn kiểu chuyển hướng và toán tử pipe.

| Ký hiệu | Tác dụng |
|---|---|
| `>` | Ghi đầu ra thường (stdout) vào tệp, thay nội dung cũ. |
| `>>` | Nối stdout vào cuối tệp. |
| `2>` | Ghi đầu ra lỗi (stderr) vào tệp. |
| `2>&1` | Đưa stderr về cùng đích với stdout. |
| \| | Dùng stdout của lệnh trước làm stdin, tức đầu vào của lệnh sau. |

### Bước 3. Chạy tiến trình trong nền

Huấn luyện có thể chạy hàng giờ. Dùng công cụ phù hợp để có thể đóng giao diện terminal trong lúc máy vẫn làm việc.

```bash
# Run in background (output still goes to terminal)
python train.py &

# Run in background, immune to hangup (closing terminal won't kill it)
nohup python train.py > train.log 2>&1 &

# Check what's running in background
jobs
ps aux | grep train.py

# Bring a background job to foreground
fg %1

# Kill a background process
kill %1
# or find its PID and kill that
kill $(pgrep -f "train.py")
```

Sự khác nhau giữa `&`, `nohup` và `screen` hoặc `tmux`.

| Cách dùng | Có tiếp tục khi đóng terminal? | Có vào lại giao diện phiên? |
|---|---|---|
| `command &` | Tùy shell và tín hiệu khi đóng phiên | Không có phiên để vào lại. |
| `nohup command &` | Tiếp tục khi chỉ nhận tín hiệu ngắt kết nối thông thường | Đọc log để xem tiến độ. |
| `screen` hoặc `tmux` | Có, khi máy và phiên vẫn chạy | Có. |

Khóa dùng tmux cho tác vụ kéo dài hoặc cần xem lại màn hình.

### Bước 4. Dùng tmux

Một phiên tmux có thể gồm nhiều cửa sổ và nhiều khung. Bạn có thể xem màn hình huấn luyện và GPU mà không cần mở nhiều phiên SSH riêng.

```bash
# Install
# macOS
brew install tmux
# Ubuntu
sudo apt install tmux

# Start a named session
tmux new -s training

# Split horizontally
# Ctrl+B then "

# Split vertically
# Ctrl+B then %

# Navigate between panes
# Ctrl+B then arrow keys

# Detach (session keeps running)
# Ctrl+B then d

# Reattach
tmux attach -t training

# List sessions
tmux ls

# Kill a session
tmux kill-session -t training
```

Ví dụ bố cục một phiên làm việc.

```bash
tmux new -s train

# Pane 1: start training
python train.py --epochs 100 --lr 1e-4

# Ctrl+B, " to split, then run GPU monitor
watch -n1 nvidia-smi

# Ctrl+B, % to split vertically, tail the logs
tail -f logs/experiment.log

# Now detach with Ctrl+B, d
# SSH out, go get coffee, come back
# tmux attach -t train
```

### Bước 5. Theo dõi với htop và nvtop

```bash
# System processes (better than top)
htop

# GPU processes (if you have NVIDIA GPU)
# Install: sudo apt install nvtop (Ubuntu) or brew install nvtop (macOS)
nvtop

# Quick GPU check without nvtop
nvidia-smi

# Watch GPU usage update every second
watch -n1 nvidia-smi

# See which processes are using the GPU
nvidia-smi --query-compute-apps=pid,name,used_memory --format=csv
```

Phím hữu ích trong `htop`.

- `F6` hoặc `>` để chọn cột sắp xếp, ví dụ cột bộ nhớ khi tìm tiến trình ngốn RAM.
- `F5` để bật hoặc tắt cây tiến trình.
- `F9` để gửi tín hiệu tới tiến trình đã chọn.
- `/` để tìm theo tên tiến trình.

### Bước 6. SSH vào máy GPU từ xa

Khi thuê GPU ở Lambda, RunPod hoặc Vast.ai, bạn có thể vào máy qua SSH.

```bash
# Basic connection
ssh user@gpu-box-ip

# With a specific key
ssh -i ~/.ssh/my_gpu_key user@gpu-box-ip

# Copy files to remote
scp model.pt user@gpu-box-ip:~/models/

# Copy files from remote
scp user@gpu-box-ip:~/results/metrics.json ./

# Sync a whole directory (faster for many files)
rsync -avz ./data/ user@gpu-box-ip:~/data/

# Port forward (access remote Jupyter/TensorBoard locally)
ssh -L 8888:localhost:8888 user@gpu-box-ip
# Now open localhost:8888 in your browser

# SSH config for convenience
# Add to ~/.ssh/config:
# Host gpu
#     HostName 192.168.1.100
#     User ubuntu
#     IdentityFile ~/.ssh/gpu_key
#
# Then just:
# ssh gpu
```

### Bước 7. Alias cho tác vụ thường dùng

Thêm lệnh gọi tắt vào `~/.bashrc` hoặc `~/.zshrc`.

```bash
source phases/00-setup-and-tooling/10-terminal-and-shell/code/shell_aliases.sh
```

Bạn cũng có thể chép riêng các alias cần dùng.

```bash
# GPU status at a glance
alias gpu='nvidia-smi --query-gpu=index,name,utilization.gpu,memory.used,memory.total,temperature.gpu --format=csv,noheader'

# Kill all Python training processes
alias killtraining='pkill -f "python.*train"'

# Quick virtual environment activate
alias ae='source .venv/bin/activate'

# Watch training loss
alias watchloss='tail -f logs/*.log | grep --line-buffered "loss"'
```

Danh sách đầy đủ nằm trong `code/shell_aliases.sh`.

### Bước 8. Một số mẫu lệnh AI thường gặp

Các ví dụ sau xử lý log, tài nguyên và kết quả thí nghiệm ngay trong terminal.

```bash
# Run training, log everything, notify when done
python train.py 2>&1 | tee train.log; echo "DONE" | mail -s "Training complete" you@email.com

# Compare two experiment logs side by side
diff <(grep "accuracy" exp1.log) <(grep "accuracy" exp2.log)

# Find the largest model files (clean up disk space)
find . -name "*.pt" -o -name "*.safetensors" | xargs du -h | sort -rh | head -20

# Download a model from Hugging Face
wget https://huggingface.co/model/resolve/main/model.safetensors

# Untar a dataset
tar xzf dataset.tar.gz -C ./data/

# Count lines in all Python files (see how big your project is)
find . -name "*.py" | xargs wc -l | tail -1

# Check disk space (training data fills disks fast)
df -h
du -sh ./data/*

# Environment variable check before training
env | grep -i cuda
env | grep -i torch
```

## Áp dụng

Khi nào khóa dùng từng công cụ?

| Công cụ | Lúc sử dụng |
|---|---|
| tmux | Chạy huấn luyện từ Phase 3 trở đi. |
| `tail -f` và `grep` | Xem và lọc log đang được ghi. |
| `nohup` và `&` | Chạy tác vụ trong nền. |
| `htop` và `nvtop` | Tìm nguyên nhân huấn luyện chậm hoặc hết bộ nhớ. |
| SSH và `rsync` | Làm việc với máy GPU đám mây. |
| Pipe và chuyển hướng | Xử lý hoặc lưu kết quả thí nghiệm. |
| Alias | Rút ngắn lệnh lặp lại. |

## Bài tập

1. Cài tmux và tạo ba khung. Chạy `htop`, `watch -n1 date` và một script Python ở ba khung. Tách khỏi phiên rồi vào lại.
2. Nạp các alias từ `code/shell_aliases.sh` vào cấu hình shell và chạy lại `source ~/.zshrc` hoặc `source ~/.bashrc`.
3. Tạo log giả bằng `for i in $(seq 1 100); do echo "epoch $i loss: $(echo "scale=4; 1/$i" | bc)"; sleep 0.1; done > fake_train.log`. Dùng `grep`, `tail` và `awk` để lấy các giá trị loss.
4. Tạo cấu hình SSH cho máy bạn có quyền truy cập hoặc dùng `localhost` để tập cú pháp.

### Gợi ý

**Bài 1.** Bắt đầu bằng `tmux new -s practice`. Dùng tiền tố `Ctrl+B`, sau đó dùng phím dấu nháy kép hoặc `%` để chia khung. Dùng tiền tố và phím mũi tên để di chuyển. Tách ra với `Ctrl+B` rồi `d`, kiểm tra `tmux ls`, vào lại bằng `tmux attach -t practice` và quan sát các tiến trình.

**Bài 2.** Chép dòng cần dùng vào cuối tệp cấu hình, rồi `source` tệp đó. Chạy `alias` hoặc `type <tên-alias>` để xác nhận shell đọc được.

**Bài 3.** Xem dạng dòng bằng `tail -5 fake_train.log`. Sau đó dùng `grep loss` và `awk '{print $NF}'` để lấy trường cuối. Kết quả cần có 100 giá trị và giảm dần, có thể trùng nhau vì làm tròn.

**Bài 4.** Chép khối `Host gpu` vào `~/.ssh/config`. Sửa `HostName` và `User`, sau đó chạy `ssh -G gpu` để in cấu hình hiệu lực. Nếu máy chủ chấp nhận kết nối của bạn, chạy `ssh gpu`.

## Thuật ngữ

| Thuật ngữ | Cách hiểu | Ý nghĩa |
|---|---|---|
| Shell | Trình đọc lệnh | Chương trình diễn giải lệnh, ví dụ bash, zsh hoặc fish. |
| tmux | Trình quản lý phiên terminal | Cho phép chia khung, tách phiên và kết nối lại. |
| Pipe | Đường nối lệnh | Toán tử nối đầu ra của một lệnh với đầu vào lệnh kế. |
| PID | Mã tiến trình | Số nhận diện tiến trình đang chạy, dùng để theo dõi hoặc gửi tín hiệu. |
| nohup | Bỏ qua tín hiệu ngắt kết nối | Chạy lệnh sao cho tín hiệu hangup thông thường không kết thúc nó. |
| SSH | Kết nối bảo mật | Giao thức mã hóa để chạy lệnh trên máy từ xa. |

---

[← Bài trước](/topics/ai-engineering/sections/setup-and-tooling/lessons/data-management) · [Mục lục Phase 00](/topics/ai-engineering/sections/setup-and-tooling) · [Bài sau →](/topics/ai-engineering/sections/setup-and-tooling/lessons/linux-for-ai)
