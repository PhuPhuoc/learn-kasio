---
schema: 1
id: hierarchical-architecture
legacyId: phase-16-multi-agent-and-swarms/06-hierarchical-architecture
title: Kiến trúc phân cấp và sai lệch khi chia việc
order: 6
numLabel: "06"
durationMin: 60
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 16 · 05 (Supervisor).
summary: Phân cấp là supervisor lồng nhau. Manager cấp trên điều phối manager
  con, rồi đến worker. CrewAI `Process.hierarchical` dùng `manager_llm` để giao
  và xác minh đầu ra. LangGraph có thể lồng đồ thị supervisor. Cấu trúc hợp việc
  có nhiều nhóm độc lập và dễ phát sinh vòng tái giao, hiểu lệch đầu ra hay bất
  đồng kéo dài.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/06-hierarchical-architecture/docs/en.md
---

## Vấn đề

Hệ tổ chức lớn có nhóm con. Kiến trúc phân cấp dùng tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* quản lý cho mỗi cấp. Quản lý con người có hiểu biết ổn định về đội ngũ, còn LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* suy ra lại cách tổ chức mỗi lượt từ ngữ cảnh được cấp. Sai lệch ngữ cảnh nhỏ có thể phân bổ việc sai cả cây.

## Khái niệm

### Hình dạng phân cấp

![Cây giám sát ba tầng](assets/06-hierarchical-architecture-1.png)

Node trong lập kế hoạch, giao việc và tổng hợp. Worker ở lá thực thi.

### Khi cấu trúc phù hợp

- **Phân nhóm thực rõ.** Chẳng hạn pháp lý, tài chính và kỹ thuật review cùng tài liệu rồi gửi lãnh đạo.
- **Tóm tắt cục bộ.** Manager con tổng hợp đầu ra của đội. Manager trên chỉ cần ba tóm tắt thay vì mười lăm kết quả rời.

### Kiểu lỗi ở phân cấp

1. **Giao sai việc.** Manager suy ra cấu trúc sai và chọn nhầm nhóm. Manager con làm đúng việc được giao. Lỗi có thể chỉ lộ khi tổng hợp cuối.
2. **Hiểu sai đầu ra.** “Chưa đủ bằng chứng để kiểm tuyên bố X” bị tóm thành “tuyên bố X không đúng”. Cần giữ mức bất định qua tầng.
3. **Vòng hòa giải.** Hai nhóm bất đồng, lead yêu cầu hòa giải, manager con giao lại, worker chạy thêm, kết quả chỉ đổi chút rồi lặp. CrewAI dùng giới hạn bước. Số bước tối đa trở thành tham số cần chọn.

### Điều kiện chọn phân cấp

Dùng pipeline tuần tự nếu một phần cần đầu ra của phần trước. Khi có nhiều đội độc lập thật sự, có thể dùng phân cấp với quy tắc giải quyết bất đồng và ngân sách vòng lặp rõ.

### Hiện thực theo vai trò

`Process.hierarchical` trong CrewAI đặt manager LLM trên các nhóm chuyên trách. Manager nhận mục tiêu cấp cao, chia và giao tác vụ, đánh giá đầu ra rồi quyết định chấp nhận, giao lại hay lặp. [Tài liệu CrewAI](https://docs.crewai.com/en/introduction).

### Hiện thực theo đồ thị

Có thể lồng supervisor trong LangGraph. Supervisor trong có đồ thị riêng, còn cấp ngoài gọi như một node. Trace từng đồ thị hỗ trợ debug. Đổi hình dạng cây lúc chạy cần thiết kế thêm. [Tài liệu LangGraph supervisor](https://reference.langchain.com/python/langgraph-supervisor).

![Một lỗi phân rã lan xuống cây quản lý](assets/06-hierarchical-architecture.png)

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/hierarchical-architecture/code/main.py) có ba lớp: manager trên tách kỹ thuật và pháp lý; manager kỹ thuật gọi worker frontend và backend; manager pháp lý gọi một worker. Demo so đường đúng với ca manager gán pháp lý thành tài chính. Nhánh con làm tài chính, báo cáo cuối chứa tài chính và bỏ sót câu hỏi pháp lý.

```
python3 code/main.py
```

Đầu ra đặt câu hỏi ban đầu cạnh kết quả thật của hai ca.

## Áp dụng

[`outputs/skill-hierarchy-fitness.md`](/api/resources/ai-engineering/multi-agent-and-swarms/hierarchical-architecture/outputs/skill-hierarchy-fitness.md) nhận mô tả tác vụ, sơ đồ tổ chức và ngân sách hòa giải để gợi ý tuần tự, supervisor phẳng hay phân cấp, kèm kiểu lỗi cần canh.

## Đưa vào dự án

- Giới hạn số tầng điều phối, gợi ý khoảng hai bên trên tầng thực thi để giữ trace dễ kiểm.
- Đặt ngân sách hòa giải rõ, thường hai vòng theo bài.
- Giữ nguồn gốc ở mọi tóm tắt để truy về worker lá.
- Log cách phân rã mỗi lượt và so với yêu cầu. Cảnh báo khi phạm vi không còn bao phủ mục tiêu.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/hierarchical-architecture/code/main.py) và so sánh ca bình thường với ca lệch. Qua bao nhiêu cấp bàn giao giữa các quản lý thì đầu ra cấp trên lệch hẳn khỏi câu hỏi ban đầu?
2. Thêm tầng manager con nữa trước worker. Đo khi nào nhánh sai tự sửa và khi nào lệch hẳn.
3. Thêm một worker canary cho mỗi quản lý cấp dưới, luôn nhận nguyên văn câu hỏi của người dùng. Dùng kết quả canary để phát hiện trôi khi phân rã. Quản lý nên làm gì khi kết quả đó khác bản tổng hợp?
4. Đọc tài liệu `Process.hierarchical`. Chọn biện pháp giới hạn bước hoặc cấu hình manager, rồi mô tả kiểu lỗi được kiểm.
5. So supervisor lồng trong LangGraph với CrewAI Hierarchical. Cách nào phát hiện vòng hòa giải ít tốn công hơn?

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Hierarchical | Mẫu sơ đồ tổ chức | Supervisor lồng nhau, worker lá thực thi |
| Manager LLM | Tác nhân quản lý | Chia việc, phân công và xác minh ở node trong |
| Decomposition drift | Trôi phân rã | Cách chia ở cấp trên còn thiếu mục tiêu gốc |
| Reconciliation loop | Vòng hòa giải | Tái giao và chạy lại để xử lý bất đồng đến khi hết ngân sách |
| Depth-2 ceiling | Giới hạn độ sâu hai tầng | Quy tắc kinh nghiệm để trace còn dễ xem |
| Canary question | Câu hỏi đối chiếu | Worker luôn nhận nguyên câu hỏi gốc để bắt sai lệch |
| Provenance chain | Dấu vết nguồn | Liên kết tóm tắt từng tầng với đầu ra ở lá |

## Đọc thêm

- Điều phối phân cấp với LLM quản lý. [CrewAI introduction — Process.hierarchical](https://docs.crewai.com/en/introduction)
- Giám sát lồng nhau bằng create_supervisor. [LangGraph supervisor reference](https://reference.langchain.com/python/langgraph-supervisor)
- Lý do Anthropic chọn giám sát phẳng. [Anthropic engineering — Research system](https://www.anthropic.com/engineering/multi-agent-research-system)
- Phân loại MAST và lỗi trôi khi phân rã công việc. [Cemri et al. — Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/supervisor-orchestrator-pattern) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/society-of-mind-debate)
