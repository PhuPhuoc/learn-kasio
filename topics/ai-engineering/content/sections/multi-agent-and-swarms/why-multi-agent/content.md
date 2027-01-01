---
schema: 1
id: why-multi-agent
legacyId: phase-16-multi-agent-and-swarms/01-why-multi-agent
title: Khi nào nên dùng nhiều tác nhân?
order: 1
numLabel: "01"
durationMin: 60
type: Tìm hiểu
language: TypeScript
prereq: Phase 14 (Agent Engineering).
summary: Một tác nhân có giới hạn về ngữ cảnh, chuyên môn và tốc độ xử lý. Khi
  tác vụ chia được, nhiều tác nhân chuyên trách có thể vượt qua giới hạn đó.
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/16-multi-agent-and-swarms/01-why-multi-agent/docs/en.md
---

## Mục tiêu học tập

- Nhận diện giới hạn một tác nhân *(chú thích: chương trình dùng LLM để lập kế hoạch và gọi công cụ (agent))*, gồm tràn ngữ cảnh, nhiều vai trò lẫn nhau và nút thắt tuần tự. Giải thích khi nào nên chia việc.
- So pipeline, fan-out song song, supervisor và phân cấp. Chọn cấu trúc phù hợp tác vụ.
- Thiết kế hệ đa tác nhân có ranh giới vai trò, trạng thái chia sẻ và hợp đồng trao đổi rõ.
- Cân độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)*, chi phí và độ khó debug với sự đơn giản của một tác nhân.

## Vấn đề

Ở Phase 14, bạn đã xây một tác nhân đọc tệp, chạy lệnh, gọi API và suy luận trên kết quả. Giờ giao cho nó codebase 200 tệp, ba ngôn ngữ, test phụ thuộc hạ tầng và yêu cầu tìm hiểu API ngoài trước khi viết code.

Việc vượt sức của một vòng lặp. Nội dung tệp lấp đầy ngữ cảnh. Tác nhân quên dữ liệu đọc từ 40 lời gọi trước. Nó nghiên cứu, viết mã và review cùng lúc, khiến chất lượng cả ba giảm.

Giới hạn này hiện rõ khi tác vụ có:

- **Ngữ cảnh lớn hơn một cửa sổ.** Ví dụ 50 tệp có thể vượt 200.000 token *(chú thích: mảnh văn bản nhỏ (từ/phần từ/dấu câu) mô hình xử lý)*.
- **Chuyên môn khác giữa các giai đoạn.** Nghiên cứu cần prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)* khác sinh mã.
- **Phần có thể chạy song song.** Ba tệp độc lập có thể được đọc cùng lúc.

## Khái niệm

### Giới hạn của một tác nhân

Một tác nhân có một vòng, một cửa sổ ngữ cảnh *(chú thích: giới hạn token mô hình nhìn thấy mỗi lượt)* và một system prompt.

| Thành phần của một tác nhân | Giới hạn khi làm nhiều việc |
| --- | --- |
| Cửa sổ ngữ cảnh duy nhất | Ghi chú nghiên cứu, code, kết quả test, phản hồi review và tài liệu API cùng chiếm chỗ. Dữ kiện cần thiết có thể bị lấn mất. |
| Một system prompt | Cùng một prompt phải bao quát nghiên cứu, viết code, review và kiểm thử. |
| Một vòng xử lý | Các lượt gọi công cụ lần lượt dùng chung ngữ cảnh và ngân sách. |

Ba điểm dễ hỏng.

1. **Bão hòa ngữ cảnh.** Đến lượt 30, nội dung tệp, đầu ra lệnh và suy luận trước đó có thể chiếm 150.000 token. Chi tiết ở lượt 5 dễ bị bỏ sót.
2. **Lẫn vai trò.** Prompt cùng lúc giao nghiên cứu, lập trình, review và kiểm thử có thể để từng phần dở dang.
3. **Nút thắt tuần tự.** Đọc A, rồi B, rồi C cần ba lần gọi mô hình và công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* nối tiếp.

### Giải pháp đa tác nhân

Chia việc để mỗi tác nhân có một nhiệm vụ, cửa sổ ngữ cảnh và system prompt được tinh chỉnh cho nhiệm vụ đó.

![Chia việc xây REST API quản lý người dùng](assets/01-why-multi-agent-2.png)

Mỗi tác nhân nhận prompt tập trung, chẳng hạn reviewer chỉ tìm lỗi. Giữ cửa sổ ngữ cảnh riêng. Định nghĩa hợp đồng đầu vào và đầu ra, ví dụ nhận ghi chú nghiên cứu và xuất mã.

### Ví dụ hệ thống thực tế

- **Subagent Claude Code.** Khi gọi `Task` theo mô tả của bài gốc, tác nhân cha tạo tác nhân con có phạm vi rõ, rồi nhận tóm tắt để giữ ngữ cảnh cha gọn.
- **Devin.** Planner chia bước, coder viết mã, tác nhân trình duyệt tìm tài liệu. Mỗi bên giữ ngữ cảnh riêng.
- **Nhóm lập trình ở SWE-bench.** Những hệ đạt cao mà bài dẫn dùng researcher đọc repo, planner thiết kế cách sửa và coder thực hiện. Kết quả phụ thuộc mô hình, scaffold và benchmark.
- **ChatGPT Deep Research.** Chạy các nhánh tìm kiếm song song để khảo sát nhiều hướng rồi tổng hợp.

### Các mức tổ chức tác nhân

| Từ đơn giản đến phức tạp | Cách truyền việc và trạng thái |
| --- | --- |
| Một tác nhân | Một vòng xử lý, một ngữ cảnh. |
| Tác nhân con | Tác nhân cha giao việc hẹp cho tác nhân con. |
| Pipeline | Mỗi chặng dùng đầu ra chặng trước. |
| Nhóm | Vai trò tường minh với đường truyền thông điệp chung. |
| Bầy | Nhiều tác nhân ngang hàng dùng trạng thái chung, có thể cho hành vi tự phát. |

- **Một tác nhân.** Một vòng và một prompt, hợp việc đơn giản.
- **Tác nhân con.** Cha giữ kế hoạch, giao việc hẹp cho con và nhận kết quả, như Claude Code.
- **Pipeline.** Đầu ra của A là đầu vào của B. Hợp luồng nghiên cứu, viết code, review và test.
- **Nhóm.** Nhiều vai trò chạy song song với bus tin nhắn chung, có điều phối viên. Hợp việc cần nhiều kỹ năng cùng lúc.
- **Bầy tác nhân.** Các tác nhân giống hoặc gần giống nhau nhận việc từ hàng đợi với trạng thái chung. Không có điều phối viên cố định. Hợp tác vụ song song thông lượng *(chú thích: lượng xử lý được trong một đơn vị thời gian)* cao.

### Bốn mẫu đa tác nhân

#### Mẫu 1 · Pipeline

| Chặng | Xử lý | Bàn giao |
| --- | --- | --- |
| A | Nghiên cứu yêu cầu và tài liệu | Ghi chú nghiên cứu |
| B | Viết code theo kết quả A | Code cần duyệt |
| C | Rà soát kết quả của B | Đầu ra đã review |

Mỗi tác nhân biến đổi dữ liệu rồi chuyển tiếp. Luồng dễ theo dõi. Một bước hỏng chặn các bước sau.

#### Mẫu 2 · Fan-out rồi fan-in

![Tách nhánh song song rồi hợp nhất](assets/01-why-multi-agent-5.png)

Chia việc độc lập cho các tác nhân làm song song rồi gộp kết quả.

#### Mẫu 3 · Điều phối viên và worker

Điều phối viên giao phần việc riêng cho Worker A và Worker B, theo dõi kết quả rồi tổng hợp. Mỗi worker xử lý trong ngữ cảnh của mình.

Tác nhân điều phối quyết định việc cần làm, giao cho worker và tổng hợp. Nó có công cụ tạo worker vì bản thân cũng là tác nhân.

#### Mẫu 4 · Bầy ngang hàng

![Bầy tác nhân và trạng thái chung](assets/01-why-multi-agent-7.png)

Tác nhân trao đổi ngang hàng. Quyết định hình thành qua tương tác. Kiểu này có thể mở rộng số tác nhân và khó debug hơn.

### Khi một tác nhân đã đủ

Mỗi tin nhắn thêm một điểm có thể lỗi. Khi debug, cần xem trace giữa nhiều tác nhân thay vì lịch sử của một tác nhân.

Giữ một tác nhân khi ngữ cảnh làm việc vừa cửa sổ, khoảng dưới 100.000 token theo quy tắc kinh nghiệm trong bài, các bước có thể dùng cùng prompt, tốc độ tuần tự đủ nhanh và chi phí chia việc lớn hơn lợi ích.

Ranh giới tác nhân là bước nén có mất thông tin. Logic giao việc và thứ tự có thể phát sinh lỗi. Các bước phụ thuộc làm tăng số lần gọi LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* nối tiếp, đặc biệt khi phải phản hồi qua lại. Các tác nhân cũng tiêu ngân sách token riêng.

Mốc tham khảo của bài là dưới 20 lần gọi công cụ và vừa 100.000 token, khi đó ưu tiên thử một tác nhân.

![Từ vai trò riêng đến hệ đa tác nhân](assets/01-why-multi-agent.png)

## Thực hành xây dựng

### Bước 1 · Tác nhân đơn bị quá tải

Ví dụ một tác nhân làm mọi việc với system prompt lớn và cửa sổ chứa cả nghiên cứu, code và review.

```typescript
type AgentResult = {
  content: string;
  tokensUsed: number;
  toolCalls: number;
};

async function singleAgentApproach(task: string): Promise<AgentResult> {
  const systemPrompt = `You are a full-stack developer. You must:
1. Research the requirements
2. Write the code
3. Review the code for bugs
4. Write tests
Do ALL of these in a single conversation.`;

  const contextWindow: string[] = [];
  let totalTokens = 0;
  let totalToolCalls = 0;

  const research = await fakeLLMCall(systemPrompt, `Research: ${task}`);
  contextWindow.push(research.output);
  totalTokens += research.tokens;
  totalToolCalls += research.calls;

  const code = await fakeLLMCall(
    systemPrompt,
    `Given this research:\n${contextWindow.join("\n")}\n\nNow write code for: ${task}`
  );
  contextWindow.push(code.output);
  totalTokens += code.tokens;
  totalToolCalls += code.calls;

  const review = await fakeLLMCall(
    systemPrompt,
    `Given all previous context:\n${contextWindow.join("\n")}\n\nReview the code.`
  );
  contextWindow.push(review.output);
  totalTokens += review.tokens;
  totalToolCalls += review.calls;

  return {
    content: contextWindow.join("\n---\n"),
    tokensUsed: totalTokens,
    toolCalls: totalToolCalls,
  };
}
```

Ngữ cảnh phình qua các bước. Khi review, nó đã chứa ghi chú nghiên cứu, mã và suy luận trước đó. Prompt chung khó tối ưu theo từng bước. Luồng này chạy tuần tự.

### Bước 2 · Tác nhân chuyên trách

Giao mỗi tác nhân một việc.

```typescript
type SpecialistAgent = {
  name: string;
  systemPrompt: string;
  run: (input: string) => Promise<AgentResult>;
};

function createSpecialist(name: string, systemPrompt: string): SpecialistAgent {
  return {
    name,
    systemPrompt,
    run: async (input: string) => {
      const result = await fakeLLMCall(systemPrompt, input);
      return {
        content: result.output,
        tokensUsed: result.tokens,
        toolCalls: result.calls,
      };
    },
  };
}

const researcher = createSpecialist(
  "researcher",
  "You are a technical researcher. Read documentation, find patterns, and summarize findings. Output only the facts needed for implementation."
);

const coder = createSpecialist(
  "coder",
  "You are a senior TypeScript developer. Given requirements and research notes, write clean, tested code. Nothing else."
);

const reviewer = createSpecialist(
  "reviewer",
  "You are a code reviewer. Find bugs, security issues, and logic errors. Be specific. Cite line numbers."
);
```

Mỗi bên có prompt riêng và nhận lượng dữ liệu vừa đủ.

### Bước 3 · Điều phối bằng thông điệp

Nối các chuyên gia bằng truyền thông điệp tường minh.

```typescript
type AgentMessage = {
  from: string;
  to: string;
  content: string;
  timestamp: number;
};

async function multiAgentApproach(task: string): Promise<AgentResult> {
  const messages: AgentMessage[] = [];
  let totalTokens = 0;
  let totalToolCalls = 0;

  const researchResult = await researcher.run(task);
  messages.push({
    from: "researcher",
    to: "coder",
    content: researchResult.content,
    timestamp: Date.now(),
  });
  totalTokens += researchResult.tokensUsed;
  totalToolCalls += researchResult.toolCalls;

  const coderInput = messages
    .filter((m) => m.to === "coder")
    .map((m) => `[From ${m.from}]: ${m.content}`)
    .join("\n");

  const codeResult = await coder.run(coderInput);
  messages.push({
    from: "coder",
    to: "reviewer",
    content: codeResult.content,
    timestamp: Date.now(),
  });
  totalTokens += codeResult.tokensUsed;
  totalToolCalls += codeResult.toolCalls;

  const reviewerInput = messages
    .filter((m) => m.to === "reviewer")
    .map((m) => `[From ${m.from}]: ${m.content}`)
    .join("\n");

  const reviewResult = await reviewer.run(reviewerInput);
  messages.push({
    from: "reviewer",
    to: "orchestrator",
    content: reviewResult.content,
    timestamp: Date.now(),
  });
  totalTokens += reviewResult.tokensUsed;
  totalToolCalls += reviewResult.toolCalls;

  return {
    content: messages.map((m) => `[${m.from} -> ${m.to}]: ${m.content}`).join("\n\n"),
    tokensUsed: totalTokens,
    toolCalls: totalToolCalls,
  };
}
```

Mỗi tác nhân nhận đúng tin gửi cho mình. 50.000 token tài liệu của researcher không cần đi vào ngữ cảnh reviewer.

### Bước 4 · So sánh

```typescript
async function compare() {
  const task = "Build a rate limiter middleware for an Express.js API";

  console.log("=== Single Agent ===");
  const single = await singleAgentApproach(task);
  console.log(`Tokens: ${single.tokensUsed}`);
  console.log(`Tool calls: ${single.toolCalls}`);

  console.log("\n=== Multi-Agent ===");
  const multi = await multiAgentApproach(task);
  console.log(`Tokens: ${multi.tokensUsed}`);
  console.log(`Tool calls: ${multi.toolCalls}`);
}
```

Ví dụ đa tác nhân dùng nhiều token tổng hơn vì ba lần gọi mô hình riêng, đổi lại ngữ cảnh từng tác nhân gọn và prompt đúng chuyên môn.

## Áp dụng

[`outputs/prompt-multi-agent-decision.md`](/api/resources/ai-engineering/multi-agent-and-swarms/why-multi-agent/outputs/prompt-multi-agent-decision.md) là mẫu prompt để cân nhắc cấu trúc phù hợp. Demo TypeScript trong [`code/single_vs_multi.ts`](/api/resources/ai-engineering/multi-agent-and-swarms/why-multi-agent/code/single_vs_multi.ts) in token và lượt gọi công cụ mô phỏng để đối chiếu.

## Bài tập

1. Thêm chuyên gia kiểm thử. Cho nó nhận mã từ coder và phản hồi từ reviewer, sau đó viết test.
2. Sửa pipeline để reviewer có thể gửi phản hồi lại cho coder chỉnh sửa, với tối đa hai vòng phản hồi.
3. Đổi pipeline tuần tự thành fan-out ở đầu. Chạy researcher và bộ phân tích yêu cầu song song, rồi gộp kết quả trước khi gửi cho coder.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa trong bài |
|---|---|---|
| Swarm | Bầy tác nhân | Tác nhân ngang hàng dùng trạng thái chung, không có lãnh đạo cố định. Hành vi hình thành từ tương tác cục bộ |
| Orchestrator | Tác nhân điều phối | Lập kế hoạch và giao việc, có công cụ tạo và quản lý worker |
| Coordinator | Bộ điều phối | Thành phần định tuyến thông điệp theo luật, thường là code |
| Consensus | Đồng thuận | Giao thức để nhiều tác nhân thống nhất trước khi tiếp tục |
| Emergent behavior | Hành vi nổi lên | Mẫu ở cấp hệ thống sinh ra từ tương tác, có thể hữu ích hoặc gây lỗi |
| Fan-out / fan-in | Chia và gộp | Chia tác vụ cho nhiều tác nhân song song rồi kết hợp đầu ra |
| Message passing | Truyền thông điệp | Dữ liệu có cấu trúc gửi giữa tác nhân, mỗi bên giữ cửa sổ ngữ cảnh riêng |

## Đọc thêm

- Khảo sát các mẫu thiết kế đa tác nhân. [The Landscape of Emerging AI Agent Architectures](https://arxiv.org/abs/2409.02977)
- Framework của Microsoft cho hội thoại đa tác nhân. [AutoGen: Enabling Next-Gen LLM Applications](https://arxiv.org/abs/2308.08155)
- Cách Claude Code giao việc qua Task. [Claude Code subagents documentation](https://docs.anthropic.com/en/docs/claude-code)
- Framework đa tác nhân theo vai trò. [CrewAI documentation](https://docs.crewai.com/)

---

[Mục lục Phase 16](/topics/ai-engineering/sections/multi-agent-and-swarms) · [Bài sau →](/topics/ai-engineering/sections/multi-agent-and-swarms/lessons/fipa-acl-heritage)
