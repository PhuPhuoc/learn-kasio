---
schema: 1
id: society-of-mind-debate
legacyId: phase-16-multi-agent-and-swarms/07-society-of-mind-debate
title: Society of Mind và tranh luận nhiều tác nhân
order: 7
numLabel: "07"
durationMin: 60
type: Tìm hiểu + Thực hành
language: Python (thư viện chuẩn)
prereq: Phase 16 · 04 (Bốn thành phần cơ bản).
summary: Minsky (1986) xem trí thông minh như một cộng đồng chuyên gia. Du và
  cộng sự năm 2023 hiện thực ý tưởng bằng nhiều LLM đề xuất đáp án, đọc và phản
  biện nhau rồi cập nhật. Qua nhiều vòng, thí nghiệm báo cáo kết quả cao hơn
  zero-shot CoT và phản tư trên sáu tác vụ suy luận và độ đúng dữ kiện. Cả việc
  thêm tác nhân và thêm vòng đều đóng góp.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/07-society-of-mind-debate/docs/en.md
---

## Vấn đề

Self-consistency lấy nhiều mẫu từ một mô hình rồi chọn đáp án đa số. Đây là cách rẻ để cải thiện suy luận, nhưng lợi ích giảm nhanh khi tiếp tục tăng số mẫu.

Tranh luận cho N tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))* đọc và sửa theo lời giải của nhau. Các đáp án không còn độc lập và nhận được tín hiệu khác với bỏ phiếu một lần. Kết quả có thể sửa lỗi chung mà việc tăng số mẫu đơn thuần khó sửa.

## Khái niệm

### Thuật toán Du và cộng sự (2023)

Theo arXiv:2305.14325, ICML 2024:

1. Mỗi tác nhân trong N tác nhân sinh đáp án đầu tiên.
2. Từ vòng $r=2 $ tới $ R $, đưa cho mỗi tác nhân đáp án vòng $ r-1$ của các bên khác và yêu cầu cập nhật.
3. Sau $R$ vòng, bỏ phiếu đa số trên đáp án cuối.

Bài nghiên cứu thử trên MMLU, GSM8K, bài tiểu sử, MATH và benchmark độ đúng dữ kiện. Theo chương này, tranh luận cải thiện so với CoT và tự phản tư trong các thiết lập được dẫn.

### Đóng góp của số tác nhân và số vòng

- **Chỉ tăng tác nhân.** Một vòng và lấy đa số thường vượt tác nhân đơn, sau đó bão hòa.
- **Chỉ tăng vòng.** Một tác nhân đọc lại suy luận của mình, lợi ích thường nhỏ.
- **Tăng cả hai.** Nhiều tác nhân có nhiều vòng để trao đổi tạo mức tăng lớn hơn trong ablation của bài.

### Vì sao trao đổi có thể giúp

1. **Thấy quan điểm khác.** Khi lời giải dẫn tới kết luận khác, tác nhân cần bổ sung căn cứ hoặc cập nhật. Ngữ cảnh vòng sau phong phú hơn.
2. **Giảm lỗi tương quan.** Các mẫu cùng họ mô hình có thể sai giống nhau. Họ mô hình hoặc seed khác tạo tín hiệu đa dạng hơn. Việc tranh luận có thể bổ sung phản chứng, dù cũng có thể làm tác nhân bắt chước nhau.

### Tranh luận không đồng nhất

A-HMAD và các công trình tiếp nối trộn mô hình nền. Các họ như Llama, Claude và GPT có thể mắc lỗi khác nhau, giảm nguy cơ đồng nhất hóa (xem bài 23 về monoculture). Mô hình yếu cũng có thể kéo nhóm theo lời giải sai. Bài “Should we be going MAD?” là tài liệu để xem đánh đổi.

### NLSOM với 129 tác nhân

Zhuge và cộng sự (arXiv:2305.17066) thử cộng đồng 129 tác nhân trao đổi qua ngôn ngữ. Báo cáo các mẫu chuyên môn hóa, tự tổ chức và cải thiện ở một số tác vụ như hỏi đáp hình ảnh.

### Các kiểu lỗi thường thấy

- **Dây chuyền xu nịnh.** Các bên theo người diễn đạt tự tin nhất. Có thể giao vai trò phản biện để bảo đảm xuất hiện quan điểm đối lập.
- **Trôi chủ đề.** Nhiều vòng dễ lệch câu hỏi. Đưa lại câu hỏi gốc ở mỗi vòng.
- **Chi phí tăng.** $N\times R$ lượt gọi với ngữ cảnh tăng dần. Năm tác nhân qua năm vòng cần 25 lượt gọi và có thể tốn hơn 10 lần một lượt CoT.

![Các tác nhân tiến dần về cùng một ước lượng](assets/07-society-of-mind-debate.png)

Ví dụ trong sơ đồ gốc. Chênh lệch cực đại giảm qua các vòng từ 13,0 xuống 2,45, 0,44 và 0,09. Cần kiểm chứng độ đúng của giá trị đã hội tụ.

## Thực hành xây dựng

[`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/society-of-mind-debate/code/main.py) mô phỏng ba tác nhân và ba vòng ở một bài toán. Mỗi phần có đáp án khởi tạo có thể sai. Policy cập nhật từ giá trị láng giềng và trọng số tin cậy, rồi in log hội tụ từng vòng.

Một lượt trao đổi có thể kéo đáp án về gần đúng, và những vòng sau vòng hai thường có lợi ích giảm trong thiết lập minh họa.

```
python3 code/main.py
```

## Áp dụng

[`outputs/skill-debate-configurator.md`](/api/resources/ai-engineering/multi-agent-and-swarms/society-of-mind-debate/outputs/skill-debate-configurator.md) chọn số tác nhân, số vòng, mức đa dạng mô hình và cách giao vai trò. Mẫu cũng ước lượng token trước khi chạy.

## Đưa vào dự án

Bài gốc gợi ý bắt đầu ở ba vòng và tối đa năm tác nhân để cân chi phí. Thử ít nhất hai họ mô hình nếu phù hợp. Có thể dành một vai phản biện để tránh đồng thuận quá sớm, và ghi mỗi vòng để debug hay audit.

## Bài tập

1. Chạy [`code/main.py`](/api/resources/ai-engineering/multi-agent-and-swarms/society-of-mind-debate/code/main.py), sau đó tăng lên năm vòng. Xác định khi nào hội tụ không cải thiện thêm.
2. Thêm tác nhân thứ tư có vai phản biện, luôn bất đồng với đa số. Quan sát tác động lên hội tụ.
3. In hoặc vẽ tỷ lệ tác nhân cùng đáp án đa số sau mỗi vòng. Khi nào đạt 1,0? Đối chiếu với đáp án chuẩn.
4. Đọc ablation mục 4 của Du và cộng sự, rồi mô phỏng ba cách chỉ thêm tác nhân, chỉ thêm vòng và kết hợp.
5. Đọc “Should we be going MAD?” (arXiv:2311.17371). Liệt kê hai biến thể ngoài xoay lượt, như có trọng tài, chuỗi tranh luận hoặc phản biện đối kháng.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Society of Mind | Ý tưởng của Minsky | Trí thông minh xuất hiện từ các chuyên gia tương tác |
| Multi-agent debate | Tranh luận đa tác nhân | Đề xuất, phản biện, sửa qua R vòng và bỏ phiếu |
| Consensus | Mức đồng thuận | Tỷ lệ theo đa số, có thể cao dù đáp án sai |
| Round | Một vòng trao đổi | Mỗi tác nhân đọc các bên khác và cập nhật một lần |
| Heterogeneous debate | Trộn họ mô hình | Dùng nhiều mô hình nền để giảm lỗi tương quan |
| Sycophancy cascade | Dây chuyền xu nịnh | Các bên theo người có vẻ tự tin dù thiếu căn cứ |
| NLSOM | Cộng đồng 129 tác nhân | Natural-language society of mind của Zhuge và cộng sự |
| Correlated error | Lỗi tương quan | Cùng mô hình có thể lặp cùng lỗi qua nhiều mẫu |

## Đọc thêm

- Bài báo tham chiếu, ICML 2024. [Du et al. — Improving Factuality and Reasoning in Language Models through Multiagent Debate](https://arxiv.org/abs/2305.14325)
- NLSOM với 129 tác nhân. [Zhuge et al. — Mindstorms in Natural Language-Based Societies of Mind](https://arxiv.org/abs/2305.17066)
- So sánh các biến thể tranh luận. [Should we be going MAD? A Look at Multi-Agent Debate Strategies for LLMs](https://arxiv.org/abs/2311.17371)
- Mã, demo và phân tích loại bỏ từng thành phần của Du và cộng sự. [Debate project page](https://composable-models.github.io/llm_debate/)

---

[← Bài trước](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/hierarchical-architecture) · [Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/role-specialization)
