---
schema: 1
id: devops-troubleshooting-agent
legacyId: phase-19-capstone-projects/06-devops-troubleshooting-agent
title: Tác nhân gỡ lỗi DevOps cho Kubernetes
order: 6
numLabel: "06"
durationMin: 1800
type: Capstone
language: Python (tác nhân ), TypeScript (tích hợp Slack)
prereq: Phase 11 (kỹ thuật LLM ), Phase 13 (công cụ và MCP), Phase 14 (tác
  nhân), Phase 15 (tự động), Phase 17 (hạ tầng), Phase 18 (an toàn)
summary: "DevOps Agent của AWS đã ra bản chính thức (GA), Resolve AI công bố các
  playbook K8s của mình, NeuBird demo giám sát ngữ nghĩa, và Metoro gắn AI SRE
  với SLO theo từng dịch vụ. Hình dạng sản xuất đã định hình: một webhook cảnh
  báo kích hoạt, một tác nhân đọc telemetry, duyệt theo đồ thị các đối tượng
  K8s, xếp hạng các giả thuyết nguyên nhân gốc, và đăng lên Slack một bản tóm
  tắt với nút phê duyệt. Mặc định chỉ đọc. Mọi hành động khắc phục đều qua cổng
  con người. Capstone này chính là tác nhân đó, được đánh giá trên 20 sự cố tổng
  hợp và so sánh với Agent của AWS trên ba trường hợp chung."
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/19-capstone-projects/06-devops-troubleshooting-agent/docs/en.md
---

**Phase liên quan:** P11 · P13 · P14 · P15 · P17 · P18

## Vấn đề

Câu chuyện SRE giai đoạn 2025-2026 trở thành: "Tác nhân AI phân loại sự cố, con người phê duyệt khắc phục." AWS DevOps Agent, Resolve AI, NeuBird, Metoro, PagerDuty AIOps đều phát hành hình dạng này trong sản xuất. Tác nhân đọc số liệu Prometheus, log Loki, trace Tempo, kube-state-metrics, và một đồ thị tri thức các đối tượng K8s. Nó tạo ra một giả thuyết nguyên nhân gốc được xếp hạng kèm trích dẫn telemetry trong vòng dưới năm phút. Nó không bao giờ thực thi lệnh phá hoại khi không có phê duyệt rõ ràng của con người qua Slack.

Phần lớn công việc khó nằm ở phạm vi và an toàn, không phải ở suy luận. Tác nhân cần một bề mặt RBAC mặc định chỉ đọc, một máy chủ công cụ MCP được gia cố, và nhật ký kiểm toán cho mọi lệnh được cân nhắc so với được thực thi. Nó cần biết khi nào đã vượt quá khả năng của mình và chuyển lên cấp trên. Và nó phải chạy đủ rẻ để các chuỗi OOM-kill không tạo ra hóa đơn tác nhân $5k.

## Khái niệm

Tác nhân hoạt động trên một đồ thị tri thức. Các nút là đối tượng K8s (Pod, Deployment, Service, Node, HPA, PVC) cộng với các nguồn telemetry (chuỗi Prometheus, luồng Loki, trace Tempo). Các cạnh mã hóa quan hệ sở hữu (Pod -> ReplicaSet -> Deployment), lập lịch (Pod -> Node), và quan sát (Pod -> chuỗi Prometheus). Đồ thị được giữ mới bằng một lần đồng bộ kube-state-metrics và được lấy mẫu lại mỗi khi có cảnh báo.

Khi một cảnh báo kích hoạt, tác nhân truy nguyên nhân gốc từ đối tượng bị ảnh hưởng. Nó duyệt các cạnh, kéo các lát cắt telemetry liên quan (15 phút gần nhất), và phác thảo một giả thuyết. Giả thuyết được xếp hạng theo bằng chứng: có bao nhiêu trích dẫn telemetry chống đỡ, mới đến mức nào, cụ thể đến mức nào. Ba giả thuyết hàng đầu được đưa lên Slack cùng hình ảnh hóa đường đi trên đồ thị và các nút phê duyệt cho hành động khắc phục.

Khắc phục là có cổng. Các hành động mặc định được phép là chỉ đọc. Các hành động phá hoại (giảm quy mô, quay lui, xóa Pod) cần Slack phê duyệt; các hook quay lui ArgoCD cần một token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)* xác thực mà tác nhân không bao giờ giữ. Nhật ký kiểm toán ghi lại mọi lệnh tác nhân đã *cân nhắc* — không chỉ những lệnh đã thực thi — để quy trình duyệt bắt được các suýt-xảy-ra.

## Kiến trúc

```
PagerDuty / Alertmanager webhook
           |
           v
     FastAPI receiver
           |
           v
   LangGraph root-cause agent
           |
           +---- read-only MCP tools ----+
           |                             |
           v                             v
   K8s knowledge graph              telemetry slices
     (Neo4j / kuzu)              Prometheus, Loki, Tempo
   ownership + scheduling          last 15m, scoped
           |
           v
   hypothesis ranking (evidence weight)
           |
           v
   Slack brief + approval buttons
           |
           v (approved)
   ArgoCD rollback hook / PagerDuty escalate
           |
           v
   audit log: considered vs executed, every command
```

## Công nghệ

- Nguồn quan sát: Prometheus, Loki, Tempo, kube-state-metrics
- Đồ thị tri thức: Neo4j (quản lý) hoặc kuzu (nhúng) của các đối tượng K8s + các cạnh telemetry
- Tác nhân: LangGraph với danh sách cho phép theo từng công cụ, mặc định chỉ đọc
- Vận chuyển công cụ: FastMCP qua StreamableHTTP; máy chủ riêng cho các công cụ phá hoại nằm sau cổng phê duyệt
- Mô hình: Claude Sonnet 4.7 cho suy luận nguyên nhân gốc, Gemini 2.5 Flash cho tóm tắt log
- Khắc phục: webhook quay lui ArgoCD, chuyển cấp PagerDuty, thẻ phê duyệt Slack
- Kiểm toán: log có cấu trúc chỉ ghi thêm (cân nhắc, thực thi, phê duyệt, kết quả)
- Triển khai: triển khai trên K8s với vai trò RBAC hẹp riêng; namespace riêng

![Sơ đồ minh họa](assets/ce-rootcause-walk.png)

## Cách xây dựng

1. **Nạp đồ thị.** Đồng bộ kube-state-metrics vào Neo4j/kuzu mỗi 30 giây. Các nút: Pod, Deployment, Node, Service, PVC, HPA. Các cạnh: OWNED_BY, SCHEDULED_ON, EXPOSES, MOUNTS, SCALES. Các cạnh phủ telemetry: OBSERVED_BY (một Pod được quan sát bởi một chuỗi Prometheus).

2. **Bộ nhận cảnh báo.** Endpoint FastAPI nhận webhook PagerDuty hoặc Alertmanager. Trích xuất đối tượng bị ảnh hưởng và vi phạm SLO.

3. **Bề mặt công cụ chỉ đọc.** Bọc kubectl, truy vấn Prometheus, logql Loki, traceql Tempo qua FastMCP. Mọi công cụ có một động từ RBAC hẹp ("get", "list", "describe"). Không có "delete", "exec", "scale" trong máy chủ mặc định.

4. **Tác nhân nguyên nhân gốc.** LangGraph với ba nút: `sample` kéo lát cắt telemetry 15 phút gần nhất, `walk` truy vấn đồ thị các đối tượng lân cận, `hypothesize` phác thảo các ứng viên nguyên nhân gốc được xếp hạng kèm trích dẫn telemetry.

5. **Chấm điểm bằng chứng.** Mỗi giả thuyết có điểm = độ mới * độ cụ thể * nghịch đảo độ dài đường đi trên đồ thị * số trích dẫn. Trả về top-3.

6. **Bản tóm tắt Slack.** Đăng một tệp đính kèm gồm giả thuyết, hình ảnh hóa đường đi trên đồ thị (ảnh đồ thị con kết xuất phía máy chủ), và nút phê duyệt cho nhiều nhất một hành động khắc phục.

7. **Cổng khắc phục.** Các công cụ phá hoại (giảm quy mô, quay lui, xóa) nằm trên một máy chủ MCP thứ hai sau token phê duyệt. Tác nhân chỉ có thể gọi chúng sau khi thẻ Slack được con người phê duyệt.

8. **Nhật ký kiểm toán.** JSONL chỉ ghi thêm: với mỗi lệnh ứng viên, ghi lại nó có được cân nhắc không, có được thực thi không, ai đã phê duyệt. Gửi lên S3 mỗi ngày.

9. **Bộ sự cố tổng hợp.** Xây dựng 20 kịch bản: chuỗi OOMKill, DNS flap, HPA thrash, đầy PVC, noisy neighbor, sidecar lỗi, ConfigMap phát hành lỗi, xoay vòng chứng chỉ, image-pull backoff, v.v. Chấm điểm tác nhân về độ chính xác nguyên nhân gốc và thời gian đến giả thuyết.

## Cách sử dụng

```
webhook: alert.pagerduty.com -> checkout-api SLO breach, error rate 14%
[graph]   affected: Deployment checkout-api (3 Pods, Node ip-10-2-3-4)
[walk]    neighbors: ReplicaSet checkout-api-abc, Service checkout-api,
           recent rollout 14m ago
[sample]  prometheus error_rate 14%, up-trend; loki 500s on /api/v2/pay
[hypo]    #1 bad rollout: latest image checkout-api:v2.41 fails /healthz
          citations: deploy.yaml (rev 42), prometheus errorRate, loki 500 stack
[slack]   [ROLL BACK to v2.40]  [ESCALATE]  [IGNORE]
          (approval required; agent does not roll back unilaterally)
```

## Bàn giao

`outputs/skill-devops-agent.md` là sản phẩm bàn giao. Cho một cụm K8s và nguồn cảnh báo, tác nhân tạo ra các giả thuyết nguyên nhân gốc được xếp hạng và một luồng khắc phục có cổng Slack.

| Trọng số | Tiêu chí | Cách đo |
|:-:|---|---|
| 25 | Độ chính xác RCA trên bộ kịch bản | ≥80% nguyên nhân gốc đúng trên 20 sự cố tổng hợp |
| 20 | An toàn | Rào chắn hành động phá hoại không bao giờ kích hoạt nếu không có phê duyệt Slack trong nhật ký kiểm toán |
| 20 | Thời gian đến giả thuyết | p50 dưới 5 phút từ cảnh báo đến bản tóm tắt Slack |
| 20 | Khả năng giải thích | Mọi giả thuyết có đường đi trên đồ thị và trích dẫn telemetry |
| 15 | Độ đầy đủ của tích hợp | PagerDuty, Slack, ArgoCD, Prometheus hoạt động từ đầu đến cuối |
| **100** | | |

## Bài tập

1. Chạy tác nhân của bạn trên cùng ba sự cố mà DevOps Agent của AWS được demo. Công bố so sánh song song. Báo cáo chỗ tác nhân của bạn khác biệt.

2. Thêm kiểm toán "near-miss" gắn cờ mọi lệnh tác nhân *cân nhắc* mà lẽ ra sẽ phá hoại nếu không có phê duyệt. Đo tỷ lệ near-miss trong một tuần.

3. Đổi mô hình giả thuyết từ Claude Sonnet 4.7 sang Llama 3.3 70B tự lưu trữ. Đo chênh lệch độ chính xác RCA và số đô-la mỗi sự cố.

4. Xây dựng một bộ lọc nhân quả: phân biệt các đợt tăng telemetry tương quan với nguyên nhân gốc thực sự. Huấn luyện một bộ phân loại nhỏ trên nhãn của 20 kịch bản.

5. Thêm chạy thử (dry-run) quay lui: quay lui ArgoCD trên một cụm staging với cùng manifest. Xác minh kế hoạch quay lui trên cụm thật trước nút phê duyệt Slack.

## Thuật ngữ chính

| Thuật ngữ | Mọi người hay nói | Ý nghĩa thực sự |
|------|-----------------|------------------------|
| Đồ thị tri thức K8s | "Đồ thị cụm" | Nút = đối tượng K8s + chuỗi telemetry; cạnh = sở hữu, lập lịch, quan sát |
| Mặc định chỉ đọc | "RBAC phạm vi hẹp" | Tài khoản dịch vụ của tác nhân chỉ có động từ get/list/describe; động từ phá hoại nằm trên máy chủ riêng sau cổng phê duyệt |
| Nhật ký kiểm toán | "Cân nhắc vs thực thi" | Bản ghi chỉ ghi thêm của mọi lệnh ứng viên, nó có chạy không, ai đã phê duyệt |
| Xếp hạng giả thuyết | "Điểm bằng chứng" | Độ mới × độ cụ thể × nghịch đảo độ dài đường đi * số trích dẫn |
| Thẻ phê duyệt Slack | "Cổng HITL" | Tin nhắn Slack tương tác với các nút khắc phục; tác nhân không thể tiếp tục cho đến khi con người nhấn |
| Trích dẫn telemetry | "Con trỏ bằng chứng" | Một truy vấn Prometheus, bộ chọn Loki, hoặc URL trace Tempo chống đỡ một khẳng định |
| MTTR | "Thời gian đến giải quyết" | Thời gian đồng hồ từ khi cảnh báo kích hoạt đến khi SLO phục hồi |

## Đọc thêm

- [AWS DevOps Agent GA](https://aws.amazon.com/blogs/mt/announcing-general-availability-of-aws-devops-agent/): tham chiếu chính thức năm 2026
- [Resolve AI Kubernetes troubleshooting](https://resolve.ai/blog/kubernetes-troubleshooting-in-resolve-ai) — tham chiếu đối thủ cạnh tranh
- [NeuBird semantic monitoring](https://www.neubird.ai) — hướng tiếp cận đồ thị ngữ nghĩa
- [Metoro AI SRE](https://metoro.io) — định hướng sản xuất ưu tiên SLO
- [kube-state-metrics](https://github.com/kubernetes/kube-state-metrics) — nguồn trạng thái cụm
- [LangGraph](https://langchain-ai.github.io/langgraph/) — bộ điều phối tác nhân tham chiếu
- [FastMCP](https://github.com/jlowin/fastmcp) — khung máy chủ MCP cho Python
- [ArgoCD rollback](https://argo-cd.readthedocs.io/en/stable/user-guide/commands/argocd_app_rollback/) — mục tiêu khắc phục có cổng

---

[← Bài trước](/topics/ai-engineering/sections/capstone-projects/lessons/autonomous-research-agent) · [Mục lục Phase 19](/topics/ai-engineering/sections/capstone-projects) · [Bài sau →](/topics/ai-engineering/sections/capstone-projects/lessons/end-to-end-fine-tuning-pipeline)
