---
schema: 1
id: paper-writer
legacyId: phase-19-capstone-projects/54-paper-writer
title: Trình viết bài báo
order: 52
numLabel: "54"
durationMin: 90
type: Xây dựng
language: Python
prereq: Phase 19 bài 50-53
summary: Một khung xương LaTeX là hợp đồng giữa nhà nghiên cứu và thợ sắp chữ.
  Nếu hợp đồng bị phá, tài liệu không biên dịch được, và lỗi hiện ra rõ ràng.
  Hãy xây khung xương trước, rồi mới điền vào.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/54-paper-writer/docs/en.md
---

## Mục tiêu học tập

- Xem một bài báo nghiên cứu như một hiện vật có cấu trúc với đồ thị các mục đã biết, không phải một tài liệu tự do.
- Sinh ra một khung xương LaTeX khai báo phần tóm tắt, các mục, các vị trí hình và các khóa thư mục trước khi viết bất kỳ văn xuôi nào.
- Chèn hình từ đầu ra thí nghiệm (đường dẫn và chú thích) vào khung xương qua một cơ chế vị trí xác định.
- Nối một bộ sinh văn xuôi giả lập điền vào từng mục từ một dàn ý có cấu trúc để khung điều khiển (harness) có thể kiểm thử mà không cần mô hình.
- Xuất ra một `paper.tex` duy nhất cùng một `references.bib` và một manifest liệt kê mọi hình được tham chiếu và mọi trích dẫn được dùng.

![Sơ đồ minh họa](assets/ch-paper-skeleton.png)

## Vì sao khung xương trước

Một bản nháp bắt đầu bằng văn xuôi tích lũy món nợ cấu trúc. Phần mở đầu phình ra ba đoạn lẽ ra thuộc công trình liên quan. Một hình được tham chiếu trước khi nó được định nghĩa. Thư mục kết thúc với ba khóa cho cùng một bài báo. Đến lúc tác giả nhận ra, chi phí viết lại đã cao hơn chi phí viết ban đầu.

Một khung xương đảo ngược điều đó. Cấu trúc được khai báo ngay từ đầu dưới dạng dữ liệu. Các mục là những vị trí có tên và thứ tự. Các hình là những vị trí có id và chú thích. Các khóa thư mục được khai báo ở đầu cùng với các mục mà chúng trỏ tới. Văn xuôi được sinh vào các vị trí đó lần lượt từng cái một. Khung điều khiển có thể kiểm tra, trước khi viết bất kỳ văn xuôi nào, rằng mọi hình đều có vị trí, mọi trích dẫn đều có mục, và mọi mục đều xuất hiện trong mục lục.

Đây là cùng kỷ luật mà các bài học trước đã áp dụng cho kế hoạch, lời gọi công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* và dấu vết. Cấu trúc là hợp đồng.

## Hình dạng Paper

```mermaid
flowchart TB
    Paper[Paper] --> Meta[metadata]
    Paper --> Sections[sections list]
    Paper --> Figures[figures list]
    Paper --> Bib[bibliography list]
    Meta --> Title[title]
    Meta --> Authors[authors]
    Meta --> Abstract[abstract]
    Sections --> Sec1[Section: id, title, body, cites]
    Figures --> Fig1[Figure: id, path, caption, label]
    Bib --> Entry1[BibEntry: key, fields]
```

Mọi trường đều là dữ liệu Python thuần. Trình kết xuất là một hàm thuần khiết từ `Paper` sang chuỗi LaTeX. Khung điều khiển có thể nội quan bài báo trước khi kết xuất: đếm số mục, liệt kê các tệp hình bị thiếu, kiểm tra rằng mọi `\cite{key}` có một `BibEntry` khớp.

## Hợp đồng kết xuất

Trình kết xuất bảo đảm ba tính chất. Thứ nhất, mọi vị trí hình trong khung xương xuất ra một khối `\begin{figure}` với nhãn ổn định có dạng `fig:<id>`. Thứ hai, mọi mục xuất ra một `\section{}` với nhãn ổn định có dạng `sec:<id>` để các tham chiếu chéo hoạt động. Thứ ba, thư mục xuất ra một khối `\bibliography` với `references.bib` chứa đúng các mục được khai báo trên bài báo, không hơn không kém.

Vi phạm bất kỳ điều nào trong số này là lỗi kết xuất, không phải cảnh báo. Khung xương là hợp đồng; một lần kết xuất âm thầm bỏ một hình là phá vỡ hợp đồng.

## Chèn hình từ thí nghiệm

Các bài học trước trong track này tạo ra đầu ra thí nghiệm dưới dạng manifest JSON. Mỗi manifest mang một danh sách hiện vật với đường dẫn và chú thích ngắn. Trình viết bài báo đọc manifest đó và tạo ra các bản ghi `Figure`.

```mermaid
flowchart LR
    Exp[experiment.json] --> Reader[read_experiment_manifest]
    Reader --> Figs[Figure list]
    Figs --> Paper[Paper.figures]
    Paper --> Render[render_latex]
    Render --> Out[paper.tex]
```

Việc chèn là xác định. Id của hình được phái sinh từ tên thí nghiệm cộng một bộ đếm đơn điệu. Chú thích đến từ manifest. Đường dẫn được chuẩn hóa tương đối so với thư mục đầu ra của bài báo để LaTeX biên dịch được ngay cả khi đầu ra thí nghiệm nằm ở chỗ khác trên đĩa.

## Bộ sinh văn xuôi giả lập

Bài học không gọi mô hình. Một `MockProseGenerator` đọc hình dạng dàn ý và sinh văn xuôi một cách xác định. Hình dạng dàn ý là một chuỗi ngắn cho mỗi mục. Bộ sinh mở rộng chuỗi đó thành hai đoạn ngắn có đan tiêu đề mục vào. Văn xuôi được sinh nhắc tên hình và trích dẫn đúng khi dàn ý khai báo chúng.

Như vậy đủ để kiểm thử mọi hành vi của trình viết. Một hiện thực thật sẽ thay bộ sinh bằng một lời gọi mô hình. Khung điều khiển xung quanh nó không thay đổi. Đó là giá trị của việc khai báo bộ sinh văn xuôi như một callable: kiểm thử thay vào một bộ sinh xác định, production thay vào một bộ sinh mô hình, phần còn lại của pipeline giống hệt nhau.

## Đầu ra manifest

Trình viết xuất ba tệp vào thư mục đầu ra.

```mermaid
flowchart TB
    Writer[PaperWriter.write] --> Tex[paper.tex]
    Writer --> Bib[references.bib]
    Writer --> Man[manifest.json]
    Man --> F[figures referenced]
    Man --> C[citations used]
    Man --> S[sections rendered]
```

Manifest là thứ mà một bộ đánh giá hạ nguồn hoặc vòng lặp phê bình đọc. Nó không phân tích LaTeX; nó đọc manifest. Bài học tiếp theo, vòng lặp phê bình, lấy manifest này làm đầu vào và tạo ra một danh sách phản hồi. Đó là lý do manifest là một phần của hợp đồng còn LaTeX thì không.

## Các cổng kiểm tra

Trình viết chạy bốn cổng trước khi ghi bất kỳ tệp nào.

1. Mọi id hình là duy nhất trong bài báo.
2. Trường `cites` của mọi mục tham chiếu tới một khóa thư mục được khai báo trên bài báo.
3. Phần tóm tắt không rỗng.
4. Tiêu đề không rỗng.

Một cổng thất bại ném `PaperValidationError` với lý do chính xác. Khung điều khiển hiển thị lý do đó như chế độ thất bại. Không có ghi dở dang: hoặc cả ba tệp được xuất, hoặc không tệp nào.

## Cách đọc mã nguồn

`code/main.py` định nghĩa `Paper`, `Section`, `Figure`, `BibEntry`, `PaperValidationError`, `MockProseGenerator`, `PaperWriter` và một hàm `render_latex`. Phương thức `write` nhận một thư mục đầu ra và xuất `paper.tex`, `references.bib` và `manifest.json`. Hàm trợ giúp `read_experiment_manifest` chuyển một danh sách manifest thí nghiệm thành các bản ghi `Figure`.

`code/tests/test_paper_writer.py` bao phủ: kết xuất khung xương không có mục nào, kết xuất đầy đủ với hai mục và hai hình, cổng trích dẫn bị thiếu, cổng id hình trùng lặp, nội dung manifest, và hợp đồng chuỗi LaTeX (mỗi mục xuất ra một `\section{}`, mỗi hình xuất ra một `\begin{figure}`).

## Đi xa hơn

Hai phần mở rộng mà một hiện thực thật sẽ muốn có. Thứ nhất, kết xuất đa định dạng: cùng một hình dạng `Paper` biên dịch thành Markdown cho bài blog và HTML cho bản xem trước. Trình kết xuất trở thành một chiến lược trên `Paper`. Thứ hai, làm giàu trích dẫn: trình viết lấy các mục BibTeX từ một khóa trích dẫn, được cấp một bộ nhớ đệm cục bộ các DOI. Cả hai đều thêm giá trị, cả hai đều có thể được thêm mà không chạm vào hợp đồng khung xương.

Khung xương là cược chính. Các mục, hình và trích dẫn được khai báo dưới dạng dữ liệu, văn xuôi được sinh vào các vị trí, manifest được xuất cùng với LaTeX. Mọi cải thiện khác đều ghép lên trên.

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/result-evaluator) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/critic-loop)
