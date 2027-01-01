---
schema: 1
id: ml-system-design
legacyId: phase-02-ml-fundamentals/19-ml-system-design
title: Thiết kế hệ thống ML từ bài toán đến triển khai
order: 19
numLabel: "19"
durationMin: 110
type: Thực hành
language: Python
prereq: Phase 02, bài 09 về đánh giá và bài 13 về pipeline ML.
summary: Mô hình chỉ là một phần của hệ thống. Thiết kế xác định dự đoán, người
  ra quyết định, chi phí và cách xử lý khi hệ thống hỏng.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/02-ml-fundamentals/19-ml-system-design/docs/en.md
---

## Mục tiêu học tập
- Chuyển mục tiêu kinh doanh thành bài toán ML gồm dự đoán, quyết định sử dụng dự đoán và lý do quy tắc hiện tại chưa đủ.
- Phân biệt chỉ số offline, online, kinh doanh và giới hạn. So mô hình với mốc đơn giản và quy tắc nghiệp vụ.
- Từ số liệu lưu lượng, ước lượng chi phí mỗi ngày, độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* và độ cũ của điểm khi chạy theo lô hoặc theo yêu cầu.
- Chọn shadow, canary hoặc A/B và hành động mặc định cho những dạng lỗi.
- Xác định vòng phản hồi mà mô hình làm thay đổi dữ liệu dùng cho phiên bản tiếp theo.
- Viết tài liệu thiết kế rồi chấm theo một checklist cố định.

## Vấn đề

Một hãng dịch vụ thuê bao yêu cầu mô hình dự đoán rời dịch vụ. Nhóm huấn luyện boosted trees, báo AUC 0.91. Ba tháng sau, không ai dùng mô hình.
Chưa ai xác định hành động ứng với điểm. Điểm đến mỗi tuần, trong khi nhóm giữ chân gọi từng ngày. Bảng nhãn hủy kèm lý do hủy nên một đặc trưng chứa đáp án. Nhóm cũng chưa so với quy tắc gọi người đã không hoạt động hai tuần.
Các lỗi nảy sinh trước huấn luyện. Tài liệu một trang giúp chốt các quyết định. Trong bài, ta xây công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* định giá hai cách phục vụ, so với mốc và duyệt thiết kế theo checklist.

## Khái niệm

### Từ mục tiêu kinh doanh tới bài toán ML

Chuyển mục tiêu kinh doanh thành bài toán ML bằng bốn câu hỏi.

1. Mô hình dự đoán gì cho đơn vị nào, như người dùng, giao dịch, cửa hàng hay sản phẩm?
2. Dự đoán phục vụ quyết định nào, và ai hoặc hệ thống nào đưa ra quyết định?
3. Khi nào cần dự đoán và thông tin nào có sẵn ở đúng lúc đó?
4. Dùng cách nào để biết quyết định đã cải thiện?

| Mục tiêu kinh doanh | Dự đoán | Quyết định | Bài toán |
|---|---|---|---|
| Giảm rời dịch vụ | Xác suất hủy trong 30 ngày | Gửi ưu đãi giữ chân cho 5% rủi ro cao nhất mỗi tối | Phân loại nhị phân |
| Giảm thiệt hại gian lận | Xác suất giao dịch gian lận | Duyệt, kiểm tra hoặc chặn trong 100 ms | Phân loại nhị phân |
| Duy trì tồn kho | Số bán mỗi cửa hàng mỗi ngày tuần tới | Đặt bao nhiêu hàng | Dự báo |
| Hiển thị mục phù hợp | Điểm phù hợp của cặp người dùng và mục | Xếp thứ tự feed | Xếp hạng |

Cột dự đoán cần ghi rõ khoảng thời gian, thực thể và mục đích. Ví dụ “xác suất *(chú thích: khả năng một biến cố xảy ra, từ 0 đến 1)* người dùng này hủy trong 30 ngày để tối nay chọn người nhận ưu đãi” rõ hơn “dự đoán churn”.

### Khi nào không nên dùng ML?

Quy tắc 1 của Google Rules of ML khuyến khích thử ra mắt bằng một quy tắc đơn giản khi phù hợp. Học máy cần dữ liệu và một heuristic có thể giải quyết được phần đáng kể nhu cầu.
- Một quy tắc ngắn đáp ứng được mục tiêu lâu dài. Quy tắc thường dễ chạy, kiểm tra và giải thích hơn.
- Chưa có nhãn và khó thu được nhãn.
- Không ai dùng dự đoán để hành động nên cải thiện dự đoán chưa đem lại kết quả.
- Không có tín hiệu cần thiết vào lúc dự đoán.
- Không thể chấp nhận lỗi và không có người kiểm tra.
- Chi phí xây và vận hành lớn hơn giá trị quyết định tốt hơn.
Khi quy tắc dài và khó bảo trì, mô hình học được có thể có lợi. Quy tắc 3 trong tài liệu Google ưu tiên ML trong trường hợp heuristic đã quá phức tạp.

### Ba lớp chỉ số và chỉ số giới hạn

Ba lớp chỉ số phản ánh ba giai đoạn, cùng nhóm giới hạn cần bảo vệ.

| Lớp | Khi đo | Ví dụ giữ chân |
|---|---|---|
| Offline | Trước triển khai trên dữ liệu quá khứ giữ riêng | F1 tại ngưỡng, precision trong top 5% |
| Online | Khi có lưu lượng thật | Tỷ lệ nhận ưu đãi, tỷ lệ người được chấm, phân phối điểm |
| Kinh doanh | Sau vài tuần, qua thử nghiệm | Tỷ lệ rời trong 30 ngày giữa nhóm can thiệp và nhóm giữ riêng |
| Giới hạn | Liên tục | Chi phí giữ được một người, tỷ lệ hủy nhận tin và p99 độ trễ |

```mermaid
flowchart TD
    A["Chỉ số offline · Dữ liệu giữ riêng"] --> B["Chỉ số online · Lưu lượng thật"]
    B --> C["Chỉ số kinh doanh · Kết quả thí nghiệm"]
    G["Chỉ số giới hạn · Không vượt mức cho phép"] -.-> B
    G -.-> C
```

Chỉ số offline dùng dữ liệu quá khứ, vốn chưa chịu tác động mô hình. Online phụ thuộc cách người dùng phản ứng. Chỉ số kinh doanh thường chậm và chịu nhiều nguồn nhiễu.
Chọn chỉ số offline đúng với hành động. Nếu gọi 5% người có điểm cao nhất, dùng precision trong top 5%. AUC tổng hợp cả ngưỡng không dùng. Quy tắc 2 gợi ý thiết kế các chỉ số sớm.

### Các mốc so sánh

F1 là 0.56 có thể tốt nếu mốc tốt nhất 0.30, và kém nếu quy tắc đơn giản đạt 0.60. Cần đối chiếu ba loại mốc.
- **Mốc đơn giản.** Luôn dự đoán lớp phổ biến hoặc trung bình tập học. Bài đánh giá đã dùng phương án này.
- **Heuristic.** Quy tắc theo kiến thức nghiệp vụ hoặc ngưỡng một đặc trưng học trên tập huấn luyện.
- **Hệ thống hiện tại.** Cách quyết định đang dùng, kể cả khi đó là một người dùng bảng tính.
Lift là chênh giữa điểm mô hình và mốc mạnh nhất. Đặt mức lợi ích tối thiểu trước khi xem kết quả, đủ để chi trả phần phức tạp và vận hành tăng thêm.

### Yêu cầu về dữ liệu và nhãn

Trước huấn luyện, trả lời các câu hỏi về dữ liệu.
- **Nguồn nhãn.** Bảng hay sự kiện nào xác định đích, và ai phụ trách?
- **Độ trễ nhãn.** Kết quả thật xuất hiện bao lâu sau dự đoán? Tranh chấp thanh toán có thể đến sau vài tuần, nhãn rời dịch vụ có sau cửa sổ 30 ngày.
- **Chất lượng nhãn.** Ai gán nhãn và nhãn sai thường xuyên ra sao?
- **Sẵn có lúc dự đoán.** Cột chỉ được ghi sau kết quả sẽ làm rò nhãn nếu đem vào huấn luyện.
- **Số mẫu từng lớp.** Chỉ 200 mẫu dương có thể giới hạn độ phức tạp mô hình phù hợp.
- **Chia theo thời gian.** Dùng nguyên tắc ở bài chuỗi thời gian để tránh đọc tương lai.

### Ngân sách độ trễ, thông lượng và chi phí

Ba đại lượng làm căn cứ chọn kiến trúc phục vụ.

- **Ngân sách độ trễ.** p99 là mốc mà khoảng 99% yêu cầu hoàn thành không muộn hơn. Kiểm tra thanh toán có thể cần 50 ms, báo cáo tối có thể đợi hàng giờ.
- **Thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* đỉnh.** Tính lưu lượng cho phút bận rộn, cùng cách tính QPS của tải cần phục vụ.
- **Ngân sách chi phí.** Tính USD trên ngày hoặc mỗi 1.000 dự đoán để so phương án.
Định luật Little nối lưu lượng, thời gian và số yêu cầu đang xử lý. 400 yêu cầu mỗi giây nhân 0.05 giây bằng khoảng 20 yêu cầu đồng thời nếu quy trình ổn định.

### So suy luận theo lô và suy luận trực tuyến

Hai cách phục vụ dự đoán cơ bản gồm

- **Suy luận theo lô.** Tác vụ định kỳ chấm từng thực thể, đưa điểm vào bảng hoặc kho khóa–giá trị. Khi có yêu cầu, ứng dụng tra điểm.
- **Suy luận trực tuyến.** Khi có yêu cầu, ứng dụng lấy đặc trưng và đợi dịch vụ mô hình trả điểm.

| Thuộc tính | Batch | Online |
|---|---|---|
| Độ mới | Tính từ lần chạy trước cộng thời gian xử lý | Dùng dữ liệu tại lúc yêu cầu |
| Độ trễ yêu cầu | Đọc từ kho khóa–giá trị trong vài ms | Lấy đặc trưng rồi chạy mô hình |
| Chi phí chính | Số thực thể nhân số lượt chạy mỗi ngày | Số bản phục vụ theo QPS đỉnh |
| Thực thể mới | Đợi lần chấm sau | Chấm ngay yêu cầu đầu |
| Khi gặp lỗi | Có thể đọc điểm cũ | Yêu cầu có thể lỗi hoặc hết thời gian chờ |

Chi phí lô tăng theo số thực thể và số lần chạy. Yêu cầu điểm mới hơn dẫn tới chạy thường xuyên hơn. Chi phí online theo mức lưu lượng đỉnh vì phải cấp đủ bản phục vụ. Tác vụ kéo dài một giờ không đáp ứng được hạn độ cũ dưới một giờ trong mô hình này.

Có thể thiết kế lai. Chấm đối tượng quen thuộc theo lô, đối tượng mới hoặc yêu cầu cần dữ liệu mới thì chấm online.

### Các cách triển khai

Mô hình mới tiếp cận lưu lượng thật qua từng giai đoạn.
1. **Shadow.** Nhận bản sao lưu lượng thật. Ghi điểm mới để so độ trễ, lỗi và phân phối điểm, giữ quyết định hiện tại.
2. **Canary.** Cho bản mới ra quyết định trên tỷ lệ nhỏ, ví dụ 1–5%. Mở rộng từng bước, quay lui nếu chỉ số giới hạn vượt ngưỡng.
3. **A/B.** Phân ngẫu nhiên người dùng giữa các nhóm, đo chỉ số kinh doanh và chọn đủ lưu lượng, thời gian để phân biệt hiệu ứng.
[shadow and canary lesson](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/phases/17-infrastructure-and-production/20-shadow-canary-progressive/docs/en.md) · Mỗi giai đoạn cần quay lui trong vài phút. Giữ phiên bản cũ sẵn sàng và chuyển lưu lượng qua cấu hình. Các bài hạ tầng về shadow, canary và A/B áp dụng những mẫu đó cho LLM.

### Vòng phản hồi

Quyết định hiện tại có thể thay đổi dữ liệu cho bản mô hình sau. Sculley và cộng sự xem vòng phản hồi trực tiếp và ẩn là một nguồn nợ kỹ thuật ML. Có ba tình huống phổ biến.
- **Can thiệp làm đổi nhãn.** Mô hình gửi ưu đãi và giữ được một số người. Tháng sau, người từng có nguy cơ cao lại có nhãn như nhóm trung thành. Nếu huấn luyện lại trực tiếp, mô hình có thể học sai tác dụng của đặc trưng trước can thiệp.
- **Giao dịch bị chặn không có kết quả thật.** Khi không cho thanh toán diễn ra, không quan sát được giao dịch đó có phát sinh tranh chấp hay không.
- **Hiển thị giới hạn phản hồi.** Hệ xếp hạng đưa mục đứng đầu lên feed, nên chủ yếu các mục đó được quan sát lượt nhấp.
Giữ một phần dữ liệu không bị ảnh hưởng bởi can thiệp. Có thể dùng nhóm giữ riêng phân ngẫu nhiên hoặc một lượng nhỏ quyết định khám phá phù hợp với bài toán. Ghi điểm và hành động để nhận biết mẫu chịu ảnh hưởng.

### Các dạng hỏng và hành động mặc định

Quyết định phương án mặc định cho lỗi ngay trong lúc thiết kế để khi sự cố xảy ra hệ thống biết phải làm gì.

| Sự cố | Nếu chưa có kế hoạch | Hành động mặc định |
|---|---|---|
| Dịch vụ mô hình quá thời gian | Yêu cầu thất bại | Dùng mốc heuristic |
| Tác vụ batch ban đêm hỏng | Mất hoặc cũ điểm | Dùng điểm tốt cuối trong thời gian giới hạn rồi chuyển quy tắc |
| Đặc trưng thiếu hoặc ngoài miền | Chấm đầu vào không hợp lệ | Dùng mặc định đã tài liệu hóa và ghi log |
| Thực thể mới chưa có lịch sử | Chưa có điểm | Dùng quy tắc hoặc trung bình tổng thể |
| Phân phối điểm đổi đột ngột | Nhiều quyết định sai | Tạm ngừng tự động và báo người xử lý |

Quy tắc heuristic có thể làm phương án dự phòng cho nhiều lỗi. Nên xây nó trước.

### Tài liệu thiết kế

Tài liệu thiết kế lưu quyết định từ trước huấn luyện. Công cụ trong bài chấm bản JSON. Có sáu yêu cầu bắt buộc khi duyệt.

| Mục | Câu hỏi | Yêu cầu bắt buộc |
|---|---|---|
| Bài toán | Dự đoán gì, quyết định nào dùng, vì sao quy tắc chưa đủ? | Nêu quyết định cụ thể |
| Chỉ số | Dùng chỉ số offline, online, kinh doanh và giới hạn nào? | Có chỉ số kinh doanh |
| Mốc | Dùng mốc đơn giản, heuristic, hệ thống hiện tại nào? | Có heuristic hoặc mốc hiện tại |
| Dữ liệu | Nhãn từ đâu, trễ bao lâu, đặc trưng có sẵn lúc dự đoán không? | Tránh rò rỉ |
| Phục vụ và ngân sách | Độ trễ, QPS, chi phí, độ cũ cho phép? | Không có yêu cầu chặn duyệt riêng |
| Triển khai | Shadow, canary, A/B và quay lui thế nào? | Có shadow hoặc canary, và có quay lui |
| Vòng phản hồi | Mô hình đổi dữ liệu tương lai thế nào, giữ mẫu sạch ra sao? | Không có yêu cầu chặn duyệt riêng |
| Dạng hỏng | Mặc định với mỗi lỗi ra sao? | Có phương án cho mọi lỗi |
| Giám sát | Theo dõi gì sau ra mắt? | Không có yêu cầu chặn duyệt riêng |

![Batch đổi độ mới lấy thời gian tra cứu ngắn. Online có dữ liệu mới hơn nhưng phải chịu chi phí phục vụ theo đỉnh lưu lượng.](assets/mlprod-serving-cost.png)

*Batch *(chú thích: nhóm mẫu xử lý cùng lúc)* đổi độ mới lấy thời gian tra cứu ngắn. Online có dữ liệu mới hơn nhưng phải chịu chi phí phục vụ theo đỉnh lưu lượng.*

## Thực hành

`code/main.py` dùng thư viện chuẩn. Ba thành phần là mô hình chi phí phục vụ, so sánh với các mốc và kiểm tra tài liệu thiết kế.

### Bước 1. Mô tả tải và đơn giá

Mô tả tải chứa các con số lưu lượng và ngân sách. Mô hình chi phí chứa các đơn giá minh họa, không phải báo giá nhà cung cấp.

```python
@dataclass(frozen=True)
class Workload:
    name: str
    entities: int
    requests_per_day: int
    peak_qps: float
    max_staleness_hours: float
    latency_budget_ms: float


@dataclass(frozen=True)
class CostModel:
    batch_dollars_per_million: float = 0.40
    batch_job_hours: float = 1.0
    lookup_dollars_per_million: float = 0.25
    lookup_latency_ms: float = 4.0
    replica_dollars_per_hour: float = 0.50
    replica_qps: float = 200.0
    min_replicas: int = 2
    online_latency_ms: float = 35.0
```

### Bước 2. Tính chi phí phục vụ batch và online

Tác vụ lô phải hoàn thành trước giới hạn độ cũ. Khoảng giữa các lượt là giới hạn đó trừ thời gian chạy. Mỗi lượt chấm mọi thực thể, kể cả những thực thể không được tra điểm.

```python
def batch_plan(workload: Workload, costs: CostModel) -> ServingPlan:
    refresh_hours = workload.max_staleness_hours - costs.batch_job_hours
    if refresh_hours <= 0:
        return ServingPlan(
            "batch", False, math.inf, costs.lookup_latency_ms, math.inf, 0.0,
            "staleness limit is shorter than one batch job",
        )
    runs_per_day = 24.0 / refresh_hours
    predictions = workload.entities * runs_per_day
    dollars = (
        predictions / 1e6 * costs.batch_dollars_per_million
        + workload.requests_per_day / 1e6 * costs.lookup_dollars_per_million
    )
    ...
```

Phục vụ online cần đủ bản sao cho đỉnh và dùng tối thiểu hai bản sao trong mô hình minh họa để tăng tính sẵn sàng.

```python
def online_plan(workload: Workload, costs: CostModel) -> ServingPlan:
    replicas = max(costs.min_replicas, math.ceil(workload.peak_qps / costs.replica_qps))
    dollars = replicas * costs.replica_dollars_per_hour * 24.0
    feasible = costs.online_latency_ms <= workload.latency_budget_ms
    ...
```

`choose_serving` lọc phương án đáp ứng độ trễ và độ cũ rồi chọn phương án rẻ nhất. Trả `None` khi chưa có phương án đáp ứng.

### Bước 3. So mô hình với các mốc

So mô hình và từng mốc theo cùng một thước đo, lấy lift từ mốc mạnh nhất.

```python
def compare_to_baselines(
    y_true: list,
    model_pred: list,
    baselines: dict[str, list],
    metric,
    metric_name: str,
    higher_is_better: bool = True,
    min_lift: float = 0.02,
) -> BaselineReport:
    if not baselines:
        raise ValueError("a model needs at least one baseline")
    scores = {name: metric(y_true, pred) for name, pred in baselines.items()}
    pick = max if higher_is_better else min
    best_name = pick(scores, key=scores.get)
    model_score = metric(y_true, model_pred)
    lift = model_score - scores[best_name] if higher_is_better else scores[best_name] - model_score
    return BaselineReport(metric_name, {"model": model_score, **scores}, best_name, lift, min_lift)
```

`fit_rule` thử mỗi giá trị của một đặc trưng làm ngưỡng rồi chọn F1 tốt nhất trên tập học. Ví dụ dựng hồi quy logistic trên dữ liệu rời dịch vụ giả lập và so với ba mốc.

### Bước 4. Chấm tài liệu thiết kế

Mỗi mục có khóa, trọng số, đánh dấu chặn duyệt, thông điệp và hàm kiểm tra.

```python
CheckItem("decision", 2, True, "name the action that uses each prediction", lambda d: _text(d, "problem.decision")),
CheckItem("baselines", 2, True, "add a heuristic or current-system baseline", check_baselines),
CheckItem("no_leakage", 2, True, "confirm every feature exists at prediction time",
          lambda d: get_path(d, "data.features_available_at_prediction_time") is True),
CheckItem("serving_fit", 1, False, "pick a serving mode that meets the staleness, latency, and cost budgets",
          check_serving_fit),
```

`check_serving_fit` định giá phương thức chọn theo khối lượng công việc. Nếu vượt độ cũ, độ trễ hoặc ngân sách ngày, kiểm tra không đạt. Ví dụ batch với hạn độ cũ ba phút có thể thất bại. Chế độ hybrid chưa có cho tới khi làm bài tập 1.
`review_design_doc` lấy tổng trọng số tiêu chí đạt chia tổng. Kết luận đủ để duyệt khi điểm từ 0.85 và đạt mọi yêu cầu bắt buộc.

### Bước 5. Chạy thử

```bash
python3 code/main.py
```

```console
nightly churn scores
  ok batch        $0.91/day      4 ms  1.0 runs per day over 2,000,000 entities
  ok online      $24.00/day     35 ms  2 replicas sized for 40 peak QPS
  choose: batch

feed ranking, 2-hour freshness
  ok batch       $48.50/day      4 ms  24.0 runs per day over 5,000,000 entities
  ok online      $24.00/day     35 ms  2 replicas sized for 120 peak QPS
  choose: online

=== Model versus baselines (churn, metric F1) ===
  model                    0.564
  days_idle > 12.8688      0.500
  random at base rate      0.232
  majority class           0.000
  model beats the strongest baseline (days_idle > 12.8688) by +0.064
```

Mốc lớp đa số đạt F1 bằng 0 vì không đoán rời dịch vụ. Quy tắc học theo ngưỡng mạnh hơn. Mô hình vượt quy tắc 0.064 trong ví dụ. Nếu đặc trưng yếu đi, quy tắc có thể là phương án tốt hơn.

Đoạn kiểm tra in thiết kế yếu với sáu lỗi chặn duyệt và thiết kế đủ với 1.00. Truyền đường dẫn tài liệu của bạn để thử.

```bash
python3 code/main.py my_design_doc.json
```

## Áp dụng

Có công cụ triển khai thực tế tương ứng với từng phần tự viết ở trên.

**Mốc dự đoán.** Các estimator đơn giản của scikit-learn ghép được vào pipeline để đối chiếu.

```python
from sklearn.dummy import DummyClassifier, DummyRegressor
from sklearn.metrics import f1_score

majority = DummyClassifier(strategy="most_frequent").fit(X_train, y_train)
base_rate = DummyClassifier(strategy="stratified", random_state=0).fit(X_train, y_train)
mean_value = DummyRegressor(strategy="mean").fit(X_train, y_reg_train)

print(f1_score(y_test, majority.predict(X_test)))
```

`most_frequent` và `majority_baseline` dùng lớp phổ biến. `stratified` và `base_rate_baseline` dựa trên phân phối lớp. Heuristic nghiệp vụ phải do nhóm tự định nghĩa.
**Batch.** Airflow hoặc Dagster chạy tác vụ định kỳ rồi ghi điểm vào kho dữ liệu hoặc Redis/DynamoDB.

**Online.** Model server như KServe, BentoML, Triton hay TorchServe đặt mô hình sau HTTP hoặc gRPC.
**Triển khai cuốn chiếu.** Argo Rollouts có thể chia lưu lượng canary. GrowthBook và Statsig hỗ trợ phân nhóm A/B và thống kê thí nghiệm.

**Duyệt thiết kế.** ML Test Score của Breck và cộng sự có 28 phép kiểm và yêu cầu giám sát. Công cụ nhỏ trong bài hỏi các câu thiết kế cần giải trước.

## Đầu ra của bài

`outputs/skill-ml-design-review.md` duyệt thiết kế theo từng mục và nêu lỗi chặn. Nó cũng kiểm tra cách chọn batch hoặc online dựa trên phép tính chi phí trong bài.

## Bài tập
1. Thêm phương án lai vào `choose_serving`. Chấm người dùng cũ theo lô và người mới trực tuyến. So chi phí mỗi ngày.
2. Thay đổi dữ liệu rời dịch vụ tới khi mô hình không còn hơn quy tắc. Báo độ đổi hệ số nhỏ nhất làm lợi thế biến mất.
3. Thêm `budgets.max_dollars_per_1k_predictions` vào checklist và viết kiểm thử thất bại nếu thiếu mục đó.
4. Viết JSON thiết kế bộ kiểm tra gian lận thanh toán. Chạy công cụ kiểm tra rồi sửa tất cả mục chặn duyệt.
5. Mô phỏng vòng phản hồi rời dịch vụ. Bỏ nhãn những người đã nhận ưu đãi, huấn luyện lại và đo thay đổi F1.

## Thuật ngữ

| Thuật ngữ | Cách nói thường gặp | Ý nghĩa |
|------|----------------|----------------------|
| Bài toán ML | Xây mô hình rời dịch vụ | Nêu đích dự đoán, thực thể, khoảng thời gian và quyết định. |
| Chỉ số offline | Điểm trước triển khai | Tính trên dữ liệu quá khứ giữ riêng. |
| Chỉ số online | Số liệu thực | Đo trên lưu lượng đang chạy. |
| Chỉ số kinh doanh | Kết quả mong muốn | Kết quả mà quyết định nhằm cải thiện, có thể đo bằng thử nghiệm. |
| Chỉ số giới hạn | Điều không được xấu đi | Ví dụ độ trễ hoặc chi phí tăng quá mức. |
| Baseline | Mốc đối chiếu | Dự đoán đơn giản, quy tắc nghiệp vụ hoặc hệ thống hiện tại. |
| Suy luận batch | Tính điểm trước | Chấm theo lịch và lưu điểm để tra. |
| Suy luận online | Chấm theo yêu cầu | Tính ngay khi có yêu cầu. |
| Shadow | Chạy ngầm | Mô hình mới nhận lưu lượng thật nhưng kết quả chưa tác động quyết định. |
| Canary | Thử một phần | Cho mô hình mới quyết định trên phần nhỏ lưu lượng rồi mở dần kèm khả năng quay lui. |
| Vòng phản hồi | Hành động đổi dữ liệu | Quyết định của mô hình đổi mẫu huấn luyện cho phiên bản kế tiếp. |

## Đọc thêm
- [Sculley et al., Hidden Technical Debt in Machine Learning Systems (NeurIPS 2015)](https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html) · Nợ kỹ thuật ML, vòng lặp phản hồi và các phụ thuộc giữa các thành phần.
- [Google, Rules of Machine Learning](https://developers.google.com/machine-learning/guides/rules-of-ml) · Quy tắc triển khai mô hình đầu tiên, chọn chỉ số và đồng nhất huấn luyện–phục vụ.
- [Breck et al., The ML Test Score (IEEE Big Data 2017)](https://research.google/pubs/the-ml-test-score-a-rubric-for-ml-production-readiness-and-technical-debt-reduction/) · Bộ 28 mục đánh giá độ sẵn sàng production cho ML.
- [Kohavi, Tang, and Xu, Trustworthy Online Controlled Experiments (Cambridge University Press, 2020)](https://experimentguide.com/) · Thiết kế và đo thử nghiệm A/B trực tuyến đáng tin cậy.
- [Sato, Wider, and Windheuser, Continuous Delivery for Machine Learning (2019)](https://martinfowler.com/articles/cd4ml.html) · Quản lý phiên bản dữ liệu, mô hình và pipeline triển khai.
- [Google Cloud, MLOps: Continuous delivery and automation pipelines in machine learning](https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning) · Các mức trưởng thành khi tự động hóa huấn luyện và triển khai.

---

[← Bài trước](/topics/ai-engineering/sections/ml-fundamentals/lessons/feature-selection) · [Mục lục Phase 02](/topics/ai-engineering/sections/ml-fundamentals) · [Bài sau →](/topics/ai-engineering/sections/ml-fundamentals/lessons/model-monitoring-and-drift)
