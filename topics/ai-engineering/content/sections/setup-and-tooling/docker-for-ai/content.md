---
schema: 1
id: docker-for-ai
legacyId: phase-00-setup-and-tooling/07-docker-for-ai
title: Docker cho AI
order: 7
numLabel: "07"
durationMin: 60
type: Thực hành
language: ""
prereq: Phase 00, bài 01 và 03
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/00-setup-and-tooling/07-docker-for-ai/docs/en.md
---

Docker giúp bạn đóng gói cùng một môi trường để chạy trên máy mình, máy đồng nghiệp và máy chủ.


**Công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)*** · Docker



## Mục tiêu học tập

- Dùng Dockerfile để dựng image có CUDA, PyTorch và các thư viện AI.
- Gắn thư mục từ máy chủ vào container để giữ mã, dữ liệu và mô hình qua nhiều lần dựng.
- Cấu hình NVIDIA Container Toolkit để chương trình trong container truy cập được GPU.
- Dùng Docker Compose để khởi động các dịch vụ như máy phục vụ suy luận và cơ sở dữ liệu vector *(chú thích: kho lưu embedding để tìm theo độ tương đồng)*.

## Vấn đề

Bạn huấn luyện mô hình bằng Python 3.12, CUDA 12.4 và PyTorch 2.3. Máy đồng nghiệp dùng Python 3.10, CUDA 11.8 và PyTorch 2.1. Mã có thể hỏng ở máy thứ hai. Dockerfile giúp hai người dựng cùng một môi trường.

Dự án AI có thể cần Python, PyTorch, CUDA, cuDNN, thư viện C và gói như flash-attn phụ thuộc phiên bản compiler. Image gom thành phần phần mềm lại để tái sử dụng trên máy tương thích. Driver GPU của máy chủ vẫn phải hỗ trợ môi trường chạy GPU.

## Khái niệm

Docker đóng gói chương trình, bộ chạy, thư viện và công cụ hệ thống thành container cách ly. Container dùng chung nhân hệ điều hành với máy chủ Linux hoặc máy ảo Linux của Docker Desktop. Nhờ dùng chung nhân, container thường khởi động nhanh.

![Dockerfile tạo một image dùng chung để chạy trên các máy tương thích](assets/07-docker-dong-goi-moi-truong.png)

<details>
<summary>Xem sơ đồ dưới dạng Mermaid</summary>

```mermaid
flowchart TD
    A["Dockerfile · Python, CUDA, PyTorch, mã"]
    B["Image · Môi trường đã đóng gói"]
    C["Container trên máy bạn"]
    D["Container trên máy đồng nghiệp"]
    E["Container trên máy chủ"]
    A -->|"Dựng image"| B
    B -->|"Chạy"| C
    B -->|"Chạy"| D
    B -->|"Chạy"| E
```

</details>

### Vì sao Docker hữu ích cho AI?

1. **Tương thích GPU.** Container chứa bộ công cụ CUDA của ứng dụng. NVIDIA Container Toolkit đưa GPU và giao diện driver của máy chủ vào container. Driver của máy chủ cần tương thích với phiên bản mà ứng dụng sử dụng.
2. **Trọng số mô hình lớn.** Mô hình 7 tỉ tham số dùng khoảng 14 GB chỉ riêng trọng số fp16. Gắn một thư mục mô hình từ máy chủ để giữ bản tải giữa các lần tạo container.
3. **Ứng dụng nhiều dịch vụ.** Một hệ RAG *(chú thích: truy xuất tài liệu liên quan rồi đưa vào ngữ cảnh)* có thể có máy chạy mô hình, cơ sở dữ liệu vector *(chú thích: dãy số biểu diễn một điểm trong không gian nhiều chiều)* và giao diện web. Compose mô tả và khởi động chúng cùng nhau.

### Từ vựng cần biết

| Thuật ngữ | Ý nghĩa |
|---|---|
| Image | Mẫu chỉ đọc để tạo container. Dockerfile mô tả cách dựng image. |
| Container | Phiên bản đang chạy từ một image. |
| Dockerfile | Tập lệnh dựng image theo từng lớp. |
| Volume | Vùng lưu trữ tách khỏi vòng đời của container. |
| Docker Compose | Công cụ dùng YAML để khai báo ứng dụng gồm nhiều container. |

### Những cách dùng container thường gặp trong AI

| Loại container | Thành phần | Dùng khi |
|---|---|---|
| Phát triển | Bộ công cụ đầy đủ, trình gỡ lỗi, Jupyter và hỗ trợ trình soạn mã | Viết và thử chương trình. |
| Huấn luyện | Script huấn luyện và các gói cần để chạy | Chạy công việc trên cụm GPU. |
| Suy luận | Image gọn và khởi động nhanh | Phục vụ dự đoán, có thể đặt sau bộ cân bằng tải. |

## Thực hành

### Bước 1. Cài Docker

```bash
# macOS
brew install --cask docker
open /Applications/Docker.app

# Ubuntu
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# Log out and back in for group change to take effect
```

Kiểm tra Docker đã chạy được.

```bash
docker --version
docker run hello-world
```

### Bước 2. Cài NVIDIA Container Toolkit trên Linux có GPU NVIDIA

Toolkit cho phép container dùng GPU trên máy Linux. macOS và Windows/WSL2 dùng quy trình Docker Desktop khác. Trên Apple Silicon, phần CUDA trong bài chỉ chạy ở chế độ CPU khi dùng image này.

```bash
distribution=$(. /etc/os-release;echo $ID$VERSION_ID)
curl -fsSL https://nvidia.github.io/libnvidia-container/gpgkey | sudo gpg --dearmor -o /usr/share/keyrings/nvidia-container-toolkit-keyring.gpg
curl -s -L https://nvidia.github.io/libnvidia-container/$distribution/libnvidia-container.list | \
    sed 's#deb https://#deb [signed-by=/usr/share/keyrings/nvidia-container-toolkit-keyring.gpg] https://#g' | \
    sudo tee /etc/apt/sources.list.d/nvidia-container-toolkit.list

sudo apt-get update
sudo apt-get install -y nvidia-container-toolkit
sudo nvidia-ctk runtime configure --runtime=docker
sudo systemctl restart docker
```

Thử xem container có nhận ra GPU không.

```bash
docker run --rm --gpus all nvidia/cuda:12.4.1-base-ubuntu22.04 nvidia-smi
```

Nếu lệnh trong container trả thông tin GPU, bước kiểm tra đã thành công.

### Bước 3. Chọn base image

Chọn image nền theo nhu cầu, như dùng CPU, chạy CUDA hay biên dịch thư viện.

| Image nền | Có gì | Dùng khi | Dung lượng tham khảo của bài |
|---|---|---|---|
| `nvidia/cuda:12.4.1-devel-ubuntu22.04` | Bộ công cụ CUDA và compiler | Biên dịch gói cần `nvcc` | Khoảng 4 GB |
| `nvidia/cuda:12.4.1-runtime-ubuntu22.04` | Runtime CUDA | Chạy mã đã biên dịch | Khoảng 1,5 GB |
| `pytorch/pytorch:2.6.0-cuda12.4-cudnn9-runtime` | PyTorch dựng sẵn với CUDA | Bắt đầu từ một image đã cài PyTorch | Khoảng 6 GB |
| `python:3.12-slim` | Python cho CPU | Công cụ nhẹ hoặc suy luận trên CPU | Khoảng 150 MB |

### Bước 4. Viết Dockerfile cho môi trường AI

Đọc lần lượt các lệnh trong `code/Dockerfile` của bài.

```dockerfile
FROM --platform=linux/amd64 nvidia/cuda:12.4.1-devel-ubuntu22.04

ENV DEBIAN_FRONTEND=noninteractive
ENV PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    software-properties-common \
    git \
    curl \
    build-essential \
    && add-apt-repository -y ppa:deadsnakes/ppa \
    && apt-get update && apt-get install -y --no-install-recommends \
    python3.12 \
    python3.12-venv \
    python3.12-dev \
    && rm -rf /var/lib/apt/lists/*

RUN update-alternatives --install /usr/bin/python python /usr/bin/python3.12 1

RUN curl -sSL https://raw.githubusercontent.com/pypa/get-pip/3b73145063be545b649ad9ca83ea8da5fc915a4f/public/get-pip.py -o /tmp/get-pip.py \
    && echo "a341e1a43e38001c551a1508a73ff23636a11970b61d901d9a1cad2a18f57055  /tmp/get-pip.py" | sha256sum -c - \
    && python /tmp/get-pip.py \
    && rm /tmp/get-pip.py \
    && update-alternatives --install /usr/bin/pip pip /usr/local/bin/pip3.12 1

RUN python -m pip install --no-cache-dir --upgrade pip setuptools wheel

RUN python -m pip install --no-cache-dir \
    torch==2.6.0+cu124 \
    torchvision==0.21.0+cu124 \
    torchaudio==2.6.0+cu124 \
    --index-url https://download.pytorch.org/whl/cu124

RUN python -m pip install --no-cache-dir \
    numpy \
    pandas \
    scikit-learn \
    matplotlib \
    jupyter \
    transformers \
    datasets \
    accelerate \
    safetensors

WORKDIR /workspace

VOLUME ["/workspace", "/models"]

EXPOSE 8888

CMD ["python"]
```

Dựng image.

```bash
docker build -t ai-dev -f phases/00-setup-and-tooling/07-docker-for-ai/code/Dockerfile .
```

Lượt dựng đầu tải image CUDA và các thư viện nên có thể lâu. Lượt sau tái dùng lớp đã dựng nếu đầu vào của lớp ấy chưa đổi.

Trên Apple Silicon, `--platform=linux/amd64` ở dòng `FROM` buộc chọn bản x86_64. Image nền CUDA có biến thể arm64 nhưng gói PyTorch `cu124` mà bài ghim ở đây dùng x86_64. Nếu chọn arm64, lệnh cài có thể báo `No matching distribution found for torch==2.6.0+cu124`.

Đặt platform như trên khiến Mac dựng và chạy qua giả lập CPU, chậm hơn. Khi dùng Mac, bỏ `--gpus all` ở lệnh chạy. Để làm bài GPU trên Apple Silicon, chạy PyTorch MPS trực tiếp như bài 01. Image CUDA này phù hợp với Linux x86_64 có GPU NVIDIA.

Chạy container.

```bash
docker run --rm -it --gpus all \
    -v $(pwd):/workspace \
    -v ~/models:/models \
    ai-dev python -c "import torch; print(f'PyTorch {torch.__version__}, CUDA: {torch.cuda.is_available()}')"
```

Chạy Jupyter bên trong container.

```bash
docker run --rm -it --gpus all \
    -v $(pwd):/workspace \
    -v ~/models:/models \
    -p 8888:8888 \
    ai-dev jupyter notebook --ip=0.0.0.0 --port=8888 --no-browser --allow-root
```

### Bước 5. Gắn dữ liệu và mô hình vào container

Dùng mount để giữ dữ liệu và mô hình ở máy chủ. Khi xóa rồi tạo lại container, tệp trong thư mục đã gắn vẫn có thể đọc lại.

```bash
# Mount your code
-v $(pwd):/workspace

# Mount a shared models directory
-v ~/models:/models

# Mount datasets
-v ~/datasets:/data
```

Trong script huấn luyện, đọc từ vị trí mount trong container.

```python
from transformers import AutoModel

model = AutoModel.from_pretrained("/models/llama-7b")
```

Mô hình nằm trên hệ tệp máy chủ. Khi tạo lại container rồi gắn cùng thư mục, bạn có thể dùng lại mô hình.

### Bước 6. Dùng Docker Compose cho ứng dụng nhiều dịch vụ

Ví dụ của khóa đặt môi trường phát triển AI và Qdrant trong cùng cấu hình Compose. Đây là cách chuẩn bị các dịch vụ dùng chung mạng cho ứng dụng RAG.

Mở cấu hình `code/docker-compose.yml` của bài.

```yaml
services:
  ai-dev:
    build:
      context: .
      dockerfile: Dockerfile
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
    volumes:
      - ../../../:/workspace
      - ~/models:/models
      - ~/datasets:/data
    ports:
      - "8888:8888"
    stdin_open: true
    tty: true
    command: jupyter notebook --ip=0.0.0.0 --port=8888 --no-browser --allow-root

  qdrant:
    image: qdrant/qdrant:v1.12.5
    ports:
      - "6333:6333"
      - "6334:6334"
    volumes:
      - qdrant_data:/qdrant/storage

volumes:
  qdrant_data:
```

Khởi động các dịch vụ.

```bash
cd phases/00-setup-and-tooling/07-docker-for-ai/code
docker compose up -d
```

Container phát triển có thể gọi cơ sở dữ liệu vector ở `http://qdrant:6333`. Compose tự tạo mạng chung và dùng tên dịch vụ để các container tìm nhau.

Thử kết nối từ trong container AI.

```python
from qdrant_client import QdrantClient

client = QdrantClient(host="qdrant", port=6333)
print(client.get_collections())
```

Dừng các dịch vụ.

```bash
docker compose down
```

Thêm `-v` khi bạn muốn xóa cả volume Qdrant. Thao tác này xóa dữ liệu của volume thuộc cấu hình đó.

```bash
docker compose down -v
```

### Bước 7. Các lệnh Docker thường dùng khi làm AI

```bash
# List running containers
docker ps

# List all images and their sizes
docker images

# Remove unused images (reclaim disk space)
docker system prune -a

# Check GPU usage inside a running container
docker exec -it <container_id> nvidia-smi

# Copy a file from container to host
docker cp <container_id>:/workspace/results.csv ./results.csv

# View container logs
docker logs -f <container_id>
```

## Áp dụng

Dùng lại môi trường này trong các bài sau theo trình tự của khóa.

- Chạy `docker compose up` để mở môi trường phát triển cùng Qdrant.
- Mount mã, mô hình và dữ liệu để dùng lại khi tạo container mới.
- Khi cần gói Python mới, thêm nó vào Dockerfile rồi dựng lại image.
- Chia sẻ Dockerfile để người khác dựng môi trường theo cùng hướng dẫn.

### Chạy bằng CPU

Bỏ `--gpus all` và cấu hình NVIDIA trong Compose khi làm bài CPU. Trong mã có nhánh chọn thiết bị, `torch.cuda.is_available()` cho biết khi nào nên chọn CPU.

## Bài tập

1. Dựng image rồi chạy `python -c "import torch; print(torch.__version__)"` trong container.
2. Mở các dịch vụ Compose và từ container AI thử Qdrant qua `http://qdrant:6333/collections`.
3. Thêm `flask` vào Dockerfile, dựng lại, chạy một API nhỏ ở cổng 5000 và ánh xạ với `-p 5000:5000`.
4. Dùng `docker images` để đo kích thước. Đổi image nền từ `devel` sang `runtime` và so sánh.

### Gợi ý

**Bài 1.** Chạy `docker build -t ai-dev -f phases/00-setup-and-tooling/07-docker-for-ai/code/Dockerfile .`, rồi thử import qua `docker run --rm ai-dev`. Trên Mac, bỏ `--gpus all`. Bản dùng trong bài in phiên bản bắt đầu bằng `2.6.0`.

**Bài 2.** Chạy `docker compose up -d` từ thư mục `code/`, sau đó `docker compose exec ai-dev bash`. Trong container, chạy `curl http://qdrant:6333/collections`. Phản hồi JSON xác nhận tên dịch vụ hoạt động.

**Bài 3.** Thêm `RUN pip install flask`, dựng lại, rồi cho máy chủ Flask lắng nghe `host="0.0.0.0"` trong container. Mở `http://localhost:5000` trên máy chủ để thử ánh xạ.

**Bài 4.** Chạy `docker images ai-dev` và ghi cột SIZE. Chọn image nền `runtime`, dựng với tag mới rồi so kích thước. Image runtime lược bỏ compiler và tệp header, nên cần thử lại nếu Dockerfile phải biên dịch gói.

## Thuật ngữ

| Thuật ngữ | Cách hiểu | Ý nghĩa |
|---|---|---|
| Container | Tiến trình cách ly | Dùng nhân hệ điều hành máy chủ cùng hệ tệp và mạng được cách ly. |
| Image layer | Lớp được lưu đệm | Mỗi bước dựng phù hợp tạo một lớp có thể tái dùng khi không đổi. |
| NVIDIA Container Toolkit | GPU trong container | Tích hợp cho phép container truy cập GPU với tùy chọn như `--gpus`. |
| Volume mount | Vùng lưu trữ gắn vào container | Vị trí dữ liệu được ánh xạ vào hệ tệp container. |
| Base image | Image nền | Image ở dòng `FROM` quyết định những gì có sẵn lúc bắt đầu dựng. |

---

[← Bài trước](/topics/ai-engineering/sections/setup-and-tooling/lessons/python-environments) · [Mục lục Phase 00](/topics/ai-engineering/sections/setup-and-tooling) · [Bài sau →](/topics/ai-engineering/sections/setup-and-tooling/lessons/editor-setup)
