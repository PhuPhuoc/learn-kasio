---
schema: 1
id: function-calling
legacyId: phase-11-llm-engineering/09-function-calling
title: Gọi hàm và sử dụng công cụ
order: 9
numLabel: "09"
durationMin: 75
type: Thực hành xây dựng
language: Python
prereq: Bài 03
summary: ""
originalUrl: https://github.com/rohitg00/ai-engineering-from-scratch/blob/3f9715c62a3bedcffb68a260f1a65ee2dd9cc10a/phases/11-llm-engineering/09-function-calling/docs/en.md
---

**Code và kiểm thử kèm bài.** [function_calling.py](/api/resources/ai-engineering/llm-engineering/function-calling/code/function_calling.py) · [main.ts](/api/resources/ai-engineering/llm-engineering/function-calling/code/main.ts) · [tests/test_main.py](/api/resources/ai-engineering/llm-engineering/function-calling/code/tests/test_main.py)

> Mô hình sinh thông điệp. Code ứng dụng tra thời tiết, đọc dữ liệu hay gọi API. Function calling là hợp đồng để mô hình đề xuất thao tác bằng đối số có kiểu và để ứng dụng quyết định thực thi.

**Liên quan:** [Bài 14](/topics/ai-engineering/sections/llm-engineering/lessons/model-context-protocol) dùng MCP để chia sẻ công cụ *(chú thích: hàm/dịch vụ mô hình có thể gọi để đọc hoặc thao tác)* giữa nhiều host. Bài này tập trung vào lời gọi khai báo ngay trong ứng dụng.

## Mục tiêu học tập

- Khai báo schema, parse lời gọi, thực thi hàm và gửi kết quả về mô hình.
- Viết mô tả và đối số có kiểu để công cụ dễ được chọn đúng.
- Xây vòng agent nhiều lượt nối các lời gọi cho câu hỏi phức tạp.
- Xử lý gọi song song, truyền lỗi và giới hạn vòng lặp.

## Bài toán

Bạn hỏi chatbot “Tokyo bây giờ thời tiết thế nào?”. Câu “Theo mùa có lẽ khoảng 15°C” thiếu dữ liệu tức thời. Nhiệt độ đổi theo giờ, và dữ liệu huấn luyện không thể trả lời chắc chắn cho hiện tại. Ứng dụng có thể gọi OpenWeatherMap, nhưng cần biết mô hình muốn dùng công cụ gì và truyền tham số nào.

Khi dùng function calling, model trả JSON tên hàm và đối số. Ứng dụng gọi hàm rồi gửi kết quả trong hội thoại. Mô hình tổng hợp câu trả lời dựa trên dữ liệu vừa lấy, thay vì ước đoán.

## Khái niệm

### Vòng gọi công cụ

```mermaid
sequenceDiagram
    participant U as Người dùng
    participant A as Ứng dụng
    participant M as Mô hình
    participant T as Công cụ
    U->>A: Hỏi thời tiết Tokyo
    A->>M: Tin nhắn và định nghĩa tool
    M-->>A: Yêu cầu get_weather cho Tokyo
    A->>T: Kiểm tra đối số rồi gọi
    T-->>A: 18 độ C, nhiều mây
    A->>M: Kết quả kèm ID lời gọi
    M-->>A: Câu trả lời có căn cứ
    A-->>U: Trả kết quả
```

1. Người dùng đặt câu hỏi.
2. Ứng dụng gửi tin nhắn và schema công cụ cho mô hình.
3. Mô hình sinh yêu cầu có cấu trúc, ví dụ `get_weather(city="Tokyo")`.
4. Ứng dụng xác thực, thực thi và thu kết quả, ví dụ 18°C, nhiều mây.
5. Ứng dụng đưa kết quả vào hội thoại để mô hình trả lời.

Mô hình đề xuất lời gọi và đối số. Quyền kiểm tra, phê duyệt và thực thi thuộc code ứng dụng.

### Định nghĩa công cụ bằng JSON Schema

```json
{
  "type": "function",
  "function": {
    "name": "get_weather",
    "description": "Get current weather for a city. Returns temperature in Celsius and conditions.",
    "parameters": {
      "type": "object",
      "properties": {
        "city": {
          "type": "string",
          "description": "City name, e.g. 'Tokyo' or 'San Francisco'"
        },
        "units": {
          "type": "string",
          "enum": ["celsius", "fahrenheit"],
          "description": "Temperature units"
        }
      },
      "required": ["city"]
    }
  }
}
```

Schema mô tả tên, chức năng, tham số, kiểu và ràng buộc. `description` chính là chỉ dẫn chọn tool. “Lấy thời tiết hiện tại cho thành phố. Trả độ C và trạng thái bầu trời” rõ hơn tên ngắn “lấy thời tiết”.

### So sánh nhà cung cấp

| API | Khai báo | Dạng lời gọi | Song song | Buộc gọi |
|---|---|---|---|---|
| OpenAI (GPT-5, o4) | `tools` | `tool_calls[].function` | Nhiều lời gọi/lượt | `tool_choice="required"` |
| Anthropic (Claude 4.6/4.7) | `tools` | `content[].type="tool_use"` | Nhiều khối | `tool_choice={"type":"any"}` |
| Google (Gemini 3) | `function_declarations` | `functionCall` | Có | `function_calling_config` |
| Llama 4, Qwen3, DeepSeek-V3 | `tools` gốc trên Llama 4, mẫu Hermes hoặc ChatML tùy bản khác | Tùy mô hình | Tùy mô hình | Prompt hoặc `tool_choice` nếu có |

Theo phiên bản gốc, ba API thương mại đều chọn cách dựa trên JSON Schema. Llama 4 có cấu trúc gần OpenAI. Bản tinh chỉnh mở dùng nhiều quy ước, trong đó có Hermes của NousResearch. MCP giúp nhiều host dùng lại cùng server.

### Chế độ Auto, Required và chọn đích danh

- **Auto.** Mô hình quyết định trả lời ngay, như 2+2, hay gọi công cụ, như hỏi thời tiết.
- **Required.** Phải gọi ít nhất một công cụ. Dùng khi ý định đã biết cần dữ liệu thật.
- **Đích danh.** Buộc gọi hàm đã định tuyến ở tầng trước, ví dụ `tool_choice={"type":"function","function":{"name":"get_weather"}}`.

### Gọi song song

Hỏi thời tiết Tokyo và New York có thể nhận hai tool call trong cùng lượt.

```json
[
  {"name": "get_weather", "arguments": {"city": "Tokyo"}},
  {"name": "get_weather", "arguments": {"city": "New York"}}
]
```

Thực thi độc lập đồng thời, ghép đúng từng kết quả rồi tổng hợp một câu trả lời. Ví dụ giảm từ hai vòng khứ hồi còn một. Với 5–10 lời gọi, bản gốc nêu mức giảm độ trễ *(chú thích: thời gian chờ từ gửi yêu cầu đến nhận kết quả)* khoảng 60–80% khi các lời gọi độc lập.

### Đầu ra có cấu trúc và gọi hàm

Cả hai dùng JSON Schema. Với structured output, object như `{name, price, in_stock}` là sản phẩm cuối. Với function calling, object là yêu cầu thao tác trung gian, như `get_weather(city="Tokyo")`. Chọn theo việc ứng dụng cần dữ liệu trích trực tiếp hay cần thực hiện hành động ở hệ thống ngoài.

### Quy tắc an toàn

1. **CSDL.** Đưa bộ lọc và giá trị đã kiểm tra vào truy vấn tham số hóa. Không chuyển SQL do mô hình tạo trực tiếp. Giới hạn danh sách bảng, thao tác và quyền đọc/ghi.
2. **Danh sách công cụ cho phép.** Công bố đúng các hàm ứng dụng cần. Tránh công cụ gọi tùy ý theo tên.
3. **Kiểm tra đối số.** Đối chiếu kiểu, phạm vi và định dạng. Một trường tên thành phố có thể chứa dữ liệu giống lệnh SQL.
4. **Lọc kết quả.** Che API key, PII và lỗi nội bộ trước khi đưa về mô hình. Giá trị được trả có thể xuất hiện trong phản hồi người dùng.
5. **Chặn vòng lặp.** Giới hạn lời gọi, ví dụ 10–20 mỗi hội thoại, và có điều kiện dừng.

### Xử lý lỗi

API timeout, bảng không truy cập được hoặc tệp chưa tồn tại. Trả lỗi có cấu trúc với thông tin đủ để sửa tham số, thay cho trả rỗng hay thông báo chung chung.

```json
{
  "error": true,
  "message": "City 'Toky' not found. Did you mean 'Tokyo'?",
  "code": "CITY_NOT_FOUND"
}
```

Mô hình có thể đọc lỗi, đổi đối số và thử lại trong giới hạn.

### Giao thức ngữ cảnh mô hình (MCP)

Server MCP cung cấp công cụ qua một giao thức chung. Client trong Claude Code, Cursor hoặc ứng dụng của bạn khám phá và gọi. Ví dụ server Postgres biết cách truy vấn, server GitHub biết cách truy cập repo. Triển khai công cụ một lần rồi nhiều client tương thích dùng lại. Xem bài 14 về host, client, server và vận chuyển thông điệp.

![Ứng dụng kiểm tra trước khi thực thi công cụ](assets/mx-tool-call-loop.png)

*Ứng dụng kiểm tra trước khi thực thi công cụ*

## Tự xây dựng

### Bước 1. Registry công cụ

Lưu schema mô hình nhìn thấy cùng hàm Python mà runtime gọi.

```python
import ast
import json
import math
import time
import hashlib


TOOL_REGISTRY = {}


def register_tool(name, description, parameters, function):
    TOOL_REGISTRY[name] = {
        "definition": {
            "type": "function",
            "function": {
                "name": name,
                "description": description,
                "parameters": parameters,
            },
        },
        "function": function,
    }
```

### Bước 2. Cài năm công cụ

Máy tính, tra thời tiết, tìm web mô phỏng, đọc tệp và chạy code.

```python
def calculator(expression, precision=2):
    allowed = set("0123456789+-*/.() ")
    if not all(c in allowed for c in expression):
        return {"error": True, "message": f"Invalid characters in expression: {expression}"}
    try:
        result = eval(expression, {"__builtins__": {}}, {"math": math})
        return {"result": round(float(result), precision), "expression": expression}
    except Exception as e:
        return {"error": True, "message": str(e)}


WEATHER_DB = {
    "tokyo": {"temp_c": 18, "condition": "cloudy", "humidity": 72, "wind_kph": 14},
    "new york": {"temp_c": 22, "condition": "sunny", "humidity": 45, "wind_kph": 8},
    "london": {"temp_c": 12, "condition": "rainy", "humidity": 88, "wind_kph": 22},
    "san francisco": {"temp_c": 16, "condition": "foggy", "humidity": 80, "wind_kph": 18},
    "sydney": {"temp_c": 25, "condition": "sunny", "humidity": 55, "wind_kph": 10},
}


def get_weather(city, units="celsius"):
    key = city.lower().strip()
    if key not in WEATHER_DB:
        suggestions = [c for c in WEATHER_DB if c.startswith(key[:3])]
        return {
            "error": True,
            "message": f"City '{city}' not found.",
            "suggestions": suggestions,
            "code": "CITY_NOT_FOUND",
        }
    data = WEATHER_DB[key].copy()
    if units == "fahrenheit":
        data["temp_f"] = round(data["temp_c"] * 9 / 5 + 32, 1)
        del data["temp_c"]
    data["city"] = city
    return data


SEARCH_DB = {
    "python function calling": [
        {"title": "OpenAI Function Calling Guide", "url": "https://platform.openai.com/docs/guides/function-calling", "snippet": "Learn how to connect LLMs to external tools."},
        {"title": "Anthropic Tool Use", "url": "https://docs.anthropic.com/en/docs/tool-use", "snippet": "Claude can interact with external tools and APIs."},
    ],
    "MCP protocol": [
        {"title": "Model Context Protocol", "url": "https://modelcontextprotocol.io", "snippet": "An open standard for connecting AI models to data sources."},
    ],
    "weather API": [
        {"title": "OpenWeatherMap API", "url": "https://openweathermap.org/api", "snippet": "Free weather API with current, forecast, and historical data."},
    ],
}


def web_search(query, max_results=3):
    key = query.lower().strip()
    for db_key, results in SEARCH_DB.items():
        if db_key in key or key in db_key:
            return {"query": query, "results": results[:max_results], "total": len(results)}
    return {"query": query, "results": [], "total": 0}


FILE_SYSTEM = {
    "data/config.json": '{"model": "gpt-4o", "temperature": 0.7, "max_tokens": 4096}',
    "data/users.csv": "name,email,role\nAlice,alice@example.com,admin\nBob,bob@example.com,user",
    "README.md": "# My Project\nA tool-use agent built from scratch.",
}


def read_file(path):
    if ".." in path or path.startswith("/"):
        return {"error": True, "message": "Path traversal not allowed.", "code": "FORBIDDEN"}
    if path not in FILE_SYSTEM:
        available = list(FILE_SYSTEM.keys())
        return {"error": True, "message": f"File '{path}' not found.", "available_files": available, "code": "NOT_FOUND"}
    content = FILE_SYSTEM[path]
    return {"path": path, "content": content, "size_bytes": len(content), "lines": content.count("\n") + 1}


def run_code(code, language="python"):
    if language != "python":
        return {"error": True, "message": f"Language '{language}' not supported. Only 'python' is available."}
    try:
        tree = ast.parse(code)
    except SyntaxError as e:
        return {"error": True, "message": f"SyntaxError: {e}", "code": "SYNTAX_ERROR"}
    unsafe_names = {"exec", "eval", "compile", "__import__", "open", "globals", "locals", "vars", "getattr", "setattr", "delattr"}
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            return {"error": True, "message": "Forbidden operation: import is not allowed", "code": "SECURITY_VIOLATION"}
        if isinstance(node, ast.Attribute) and node.attr.startswith("__") and node.attr.endswith("__"):
            return {"error": True, "message": "Forbidden operation: dunder attribute access is not allowed", "code": "SECURITY_VIOLATION"}
        if isinstance(node, ast.Name) and node.id in unsafe_names:
            return {"error": True, "message": f"Forbidden operation: {node.id} is not allowed", "code": "SECURITY_VIOLATION"}
    try:
        local_vars = {}
        exec(code, {"__builtins__": {"print": print, "range": range, "len": len, "str": str, "int": int, "float": float, "list": list, "dict": dict, "sum": sum, "min": min, "max": max, "abs": abs, "round": round, "sorted": sorted, "enumerate": enumerate, "zip": zip, "map": map, "filter": filter, "math": math}}, local_vars)
        result = local_vars.get("result", None)
        return {"success": True, "result": result, "variables": {k: str(v) for k, v in local_vars.items() if not k.startswith("_")}}
    except Exception as e:
        return {"error": True, "message": f"{type(e).__name__}: {e}"}
```

Bộ lọc chuỗi bỏ sót cú pháp không trùng mẫu. Duyệt AST giúp nhận diện lệnh import, truy cập thuộc tính dunder và builtin không hợp lệ theo cấu trúc. Demo chỉ là bộ lọc giảng dạy. Khi xử lý code thiếu tin cậy trong production, dùng tiến trình quyền thấp, container, gVisor, Firecracker hoặc runner cô lập khác. Hạn chế dữ liệu, quyền và kết nối của tiến trình đó.

### Bước 3. Đăng ký công cụ

```python
def register_all_tools():
    register_tool(
        "calculator", "Evaluate a mathematical expression. Supports +, -, *, /, parentheses, and decimals. Returns the numeric result.",
        {"type": "object", "properties": {"expression": {"type": "string", "description": "Math expression, e.g. '(10 + 5) * 3'"}, "precision": {"type": "integer", "description": "Decimal places in result", "default": 2}}, "required": ["expression"]},
        calculator,
    )
    register_tool(
        "get_weather", "Get current weather for a city. Returns temperature, condition, humidity, and wind speed.",
        {"type": "object", "properties": {"city": {"type": "string", "description": "City name, e.g. 'Tokyo' or 'San Francisco'"}, "units": {"type": "string", "enum": ["celsius", "fahrenheit"], "description": "Temperature units, defaults to celsius"}}, "required": ["city"]},
        get_weather,
    )
    register_tool(
        "web_search", "Search the web for information. Returns a list of results with title, URL, and snippet.",
        {"type": "object", "properties": {"query": {"type": "string", "description": "Search query"}, "max_results": {"type": "integer", "description": "Maximum results to return", "default": 3}}, "required": ["query"]},
        web_search,
    )
    register_tool(
        "read_file", "Read the contents of a file. Returns the file content, size, and line count.",
        {"type": "object", "properties": {"path": {"type": "string", "description": "Relative file path, e.g. 'data/config.json'"}}, "required": ["path"]},
        read_file,
    )
    register_tool(
        "run_code", "Run a small Python snippet behind a static-analysis guard and a restricted interpreter. This is a teaching filter, not real isolation. Set a 'result' variable to return output.",
        {"type": "object", "properties": {"code": {"type": "string", "description": "Python code to execute"}, "language": {"type": "string", "enum": ["python"], "description": "Programming language"}}, "required": ["code"]},
        run_code,
    )
```

### Bước 4. Vòng gọi hàm

Mô phỏng mô hình chọn hàm, chạy và gửi kết quả trở lại.

```python
def simulate_model_decision(user_message, tools, conversation_history):
    msg = user_message.lower()

    if any(word in msg for word in ["weather", "temperature", "forecast"]):
        cities = []
        for city in WEATHER_DB:
            if city in msg:
                cities.append(city)
        if not cities:
            for word in msg.split():
                if word.capitalize() in [c.title() for c in WEATHER_DB]:
                    cities.append(word)
        if not cities:
            cities = ["tokyo"]
        calls = []
        for city in cities:
            calls.append({"name": "get_weather", "arguments": {"city": city.title()}})
        return calls

    if any(word in msg for word in ["calculate", "compute", "math", "what is", "how much"]):
        for token in msg.split():
            if any(c in token for c in "+-*/"):
                return [{"name": "calculator", "arguments": {"expression": token}}]
        if "+" in msg or "-" in msg or "*" in msg or "/" in msg:
            expr = "".join(c for c in msg if c in "0123456789+-*/.() ")
            if expr.strip():
                return [{"name": "calculator", "arguments": {"expression": expr.strip()}}]
        return [{"name": "calculator", "arguments": {"expression": "0"}}]

    if any(word in msg for word in ["search", "find", "look up", "google"]):
        query = msg.replace("search for", "").replace("look up", "").replace("find", "").strip()
        return [{"name": "web_search", "arguments": {"query": query}}]

    if any(word in msg for word in ["read", "file", "open", "cat", "show"]):
        for path in FILE_SYSTEM:
            if path.split("/")[-1].split(".")[0] in msg:
                return [{"name": "read_file", "arguments": {"path": path}}]
        return [{"name": "read_file", "arguments": {"path": "README.md"}}]

    if any(word in msg for word in ["run", "execute", "code", "python"]):
        return [{"name": "run_code", "arguments": {"code": "result = 'Hello from the sandbox!'", "language": "python"}}]

    return []


def execute_tool_call(tool_call):
    name = tool_call["name"]
    args = tool_call["arguments"]

    if name not in TOOL_REGISTRY:
        return {"error": True, "message": f"Unknown tool: {name}", "code": "UNKNOWN_TOOL"}

    tool = TOOL_REGISTRY[name]
    func = tool["function"]
    start = time.time()

    try:
        result = func(**args)
    except TypeError as e:
        result = {"error": True, "message": f"Invalid arguments: {e}"}

    elapsed_ms = round((time.time() - start) * 1000, 2)
    return {"tool": name, "result": result, "execution_time_ms": elapsed_ms}


def run_function_calling_loop(user_message, max_iterations=5):
    conversation = [{"role": "user", "content": user_message}]
    tool_definitions = [t["definition"] for t in TOOL_REGISTRY.values()]
    all_tool_results = []

    for iteration in range(max_iterations):
        tool_calls = simulate_model_decision(user_message, tool_definitions, conversation)

        if not tool_calls:
            break

        results = []
        for call in tool_calls:
            result = execute_tool_call(call)
            results.append(result)

        conversation.append({"role": "assistant", "content": None, "tool_calls": tool_calls})

        for result in results:
            conversation.append({"role": "tool", "content": json.dumps(result["result"]), "tool_name": result["tool"]})

        all_tool_results.extend(results)
        break

    return {"conversation": conversation, "tool_results": all_tool_results, "iterations": iteration + 1 if tool_calls else 0}
```

### Bước 5. Kiểm tra đối số

Đối chiếu JSON Schema trước khi thực thi.

```python
def validate_tool_arguments(tool_name, arguments):
    if tool_name not in TOOL_REGISTRY:
        return [f"Unknown tool: {tool_name}"]

    schema = TOOL_REGISTRY[tool_name]["definition"]["function"]["parameters"]
    errors = []

    if not isinstance(arguments, dict):
        return [f"Arguments must be an object, got {type(arguments).__name__}"]

    for required_field in schema.get("required", []):
        if required_field not in arguments:
            errors.append(f"Missing required argument: {required_field}")

    properties = schema.get("properties", {})
    for arg_name, arg_value in arguments.items():
        if arg_name not in properties:
            errors.append(f"Unknown argument: {arg_name}")
            continue

        prop_schema = properties[arg_name]
        expected_type = prop_schema.get("type")

        type_checks = {"string": str, "integer": int, "number": (int, float), "boolean": bool, "array": list, "object": dict}
        if expected_type in type_checks:
            if not isinstance(arg_value, type_checks[expected_type]):
                errors.append(f"Argument '{arg_name}': expected {expected_type}, got {type(arg_value).__name__}")

        if "enum" in prop_schema and arg_value not in prop_schema["enum"]:
            errors.append(f"Argument '{arg_name}': '{arg_value}' not in {prop_schema['enum']}")

    return errors
```

### Bước 6. Chạy demo

```python
def run_demo():
    register_all_tools()

    print("=" * 60)
    print("  Function Calling & Tool Use Demo")
    print("=" * 60)

    print("\n--- Registered Tools ---")
    for name, tool in TOOL_REGISTRY.items():
        desc = tool["definition"]["function"]["description"][:60]
        params = list(tool["definition"]["function"]["parameters"].get("properties", {}).keys())
        print(f"  {name}: {desc}...")
        print(f"    params: {params}")

    print(f"\n--- Argument Validation ---")
    validation_tests = [
        ("get_weather", {"city": "Tokyo"}, "Valid call"),
        ("get_weather", {}, "Missing required arg"),
        ("get_weather", {"city": "Tokyo", "units": "kelvin"}, "Invalid enum value"),
        ("calculator", {"expression": 123}, "Wrong type (int for string)"),
        ("unknown_tool", {"x": 1}, "Unknown tool"),
    ]
    for tool_name, args, label in validation_tests:
        errors = validate_tool_arguments(tool_name, args)
        status = "VALID" if not errors else f"ERRORS: {errors}"
        print(f"  {label}: {status}")

    print(f"\n--- Tool Execution ---")
    direct_tests = [
        {"name": "calculator", "arguments": {"expression": "(10 + 5) * 3 / 2"}},
        {"name": "get_weather", "arguments": {"city": "Tokyo"}},
        {"name": "get_weather", "arguments": {"city": "Mars"}},
        {"name": "web_search", "arguments": {"query": "python function calling"}},
        {"name": "read_file", "arguments": {"path": "data/config.json"}},
        {"name": "read_file", "arguments": {"path": "../etc/passwd"}},
        {"name": "run_code", "arguments": {"code": "result = sum(range(1, 101))"}},
        {"name": "run_code", "arguments": {"code": "import os; os.system('rm -rf /')"}},
    ]
    for call in direct_tests:
        result = execute_tool_call(call)
        print(f"\n  {call['name']}({json.dumps(call['arguments'])})")
        print(f"    -> {json.dumps(result['result'], indent=None)[:100]}")
        print(f"    time: {result['execution_time_ms']}ms")

    print(f"\n--- Full Function Calling Loop ---")
    test_queries = [
        "What's the weather in Tokyo?",
        "Calculate (100 + 250) * 0.15",
        "Search for MCP protocol",
        "Read the config file",
        "Run some Python code",
        "Tell me a joke",
    ]
    for query in test_queries:
        print(f"\n  User: {query}")
        result = run_function_calling_loop(query)
        if result["tool_results"]:
            for tr in result["tool_results"]:
                print(f"    Tool: {tr['tool']} ({tr['execution_time_ms']}ms)")
                print(f"    Result: {json.dumps(tr['result'], indent=None)[:90]}")
        else:
            print(f"    [No tool called -- direct response]")
        print(f"    Iterations: {result['iterations']}")

    print(f"\n--- Parallel Tool Calls ---")
    multi_city_query = "What's the weather in tokyo and london?"
    print(f"  User: {multi_city_query}")
    result = run_function_calling_loop(multi_city_query)
    print(f"  Tool calls made: {len(result['tool_results'])}")
    for tr in result["tool_results"]:
        city = tr["result"].get("city", "unknown")
        temp = tr["result"].get("temp_c", "N/A")
        print(f"    {city}: {temp}C, {tr['result'].get('condition', 'N/A')}")

    print(f"\n--- Security Checks ---")
    security_tests = [
        ("read_file", {"path": "../../etc/passwd"}),
        ("run_code", {"code": "import subprocess; subprocess.run(['ls'])"}),
        ("calculator", {"expression": "__import__('os').system('ls')"}),
    ]
    for tool_name, args in security_tests:
        result = execute_tool_call({"name": tool_name, "arguments": args})
        blocked = result["result"].get("error", False)
        print(f"  {tool_name}({list(args.values())[0][:40]}): {'BLOCKED' if blocked else 'ALLOWED'}")
```

## Đưa vào sử dụng

### Function calling của OpenAI

```python
# from openai import OpenAI
#
# client = OpenAI()
#
# tools = [{
#     "type": "function",
#     "function": {
#         "name": "get_weather",
#         "description": "Get current weather for a city",
#         "parameters": {
#             "type": "object",
#             "properties": {
#                 "city": {"type": "string"},
#                 "units": {"type": "string", "enum": ["celsius", "fahrenheit"]}
#             },
#             "required": ["city"]
#         }
#     }
# }]
#
# response = client.chat.completions.create(
#     model="gpt-4o",
#     messages=[{"role": "user", "content": "Weather in Tokyo?"}],
#     tools=tools,
#     tool_choice="auto",
# )
#
# tool_call = response.choices[0].message.tool_calls[0]
# args = json.loads(tool_call.function.arguments)
# result = get_weather(**args)
#
# final = client.chat.completions.create(
#     model="gpt-4o",
#     messages=[
#         {"role": "user", "content": "Weather in Tokyo?"},
#         response.choices[0].message,
#         {"role": "tool", "tool_call_id": tool_call.id, "content": json.dumps(result)},
#     ],
# )
# print(final.choices[0].message.content)
```

Đọc `response.choices[0].message.tool_calls`, lưu `id` theo lời gọi và gửi cùng kết quả. Có thể có nhiều lời gọi một lượt. Duyệt, kiểm tra và thực thi từng lời gọi hợp lệ.

### Tool use của Anthropic

```python
# import anthropic
#
# client = anthropic.Anthropic()
#
# response = client.messages.create(
#     model="claude-sonnet-5",
#     max_tokens=1024,
#     tools=[{
#         "name": "get_weather",
#         "description": "Get current weather for a city",
#         "input_schema": {
#             "type": "object",
#             "properties": {
#                 "city": {"type": "string"},
#                 "units": {"type": "string", "enum": ["celsius", "fahrenheit"]}
#             },
#             "required": ["city"]
#         }
#     }],
#     messages=[{"role": "user", "content": "Weather in Tokyo?"}],
# )
#
# tool_block = next(b for b in response.content if b.type == "tool_use")
# result = get_weather(**tool_block.input)
#
# final = client.messages.create(
#     model="claude-sonnet-5",
#     max_tokens=1024,
#     tools=[...],
#     messages=[
#         {"role": "user", "content": "Weather in Tokyo?"},
#         {"role": "assistant", "content": response.content},
#         {"role": "user", "content": [{"type": "tool_result", "tool_use_id": tool_block.id, "content": json.dumps(result)}]},
#     ],
# )
```

Claude trả content block `type: "tool_use"`. Gửi kết quả trong user message có block `type: "tool_result"`. Anthropic dùng `input_schema`, OpenAI dùng `parameters` cho tham số công cụ.

### Tích hợp MCP

```python
# MCP servers expose tools over a standardized protocol.
# Any MCP-compatible client can discover and call these tools.
#
# Example: connecting to a Postgres MCP server
#
# from mcp import ClientSession, StdioServerParameters
# from mcp.client.stdio import stdio_client
#
# server_params = StdioServerParameters(
#     command="npx",
#     args=["-y", "@modelcontextprotocol/server-postgres", "postgresql://localhost/mydb"],
# )
#
# async with stdio_client(server_params) as (read, write):
#     async with ClientSession(read, write) as session:
#         await session.initialize()
#         tools = await session.list_tools()
#         result = await session.call_tool("query", {"sql": "SELECT count(*) FROM users"})
```

MCP tách phần cài đặt công cụ khỏi nơi sử dụng. Agent khám phá và gọi. Server Postgres hay GitHub quản lý hiểu biết riêng về CSDL và API.

## Đóng gói sản phẩm

`outputs/prompt-tool-designer.md` nhận mô tả mong muốn và tạo tên, mô tả, kiểu, ràng buộc JSON Schema. `outputs/skill-function-calling-patterns.md` hướng dẫn thiết kế công cụ, xử lý lỗi, an toàn và khác biệt các nhà cung cấp.

**Mẫu thực hành kèm theo**

- [prompt-tool-designer.md](/api/resources/ai-engineering/llm-engineering/function-calling/outputs/prompt-tool-designer.md) — Nhận mô tả công cụ, người gọi, dữ liệu vào/ra và quyền. Đặt tên theo hành động, ghi khi nên dùng, kiểu, enum, giới hạn và lỗi. Trả JSON Schema dùng được, lời gọi hợp lệ và một ca phải bị validator chặn.
- [skill-function-calling-patterns.md](/api/resources/ai-engineering/llm-engineering/function-calling/outputs/skill-function-calling-patterns.md) — Chọn structured output cho dữ liệu cuối và tool calling cho thao tác giữa lượt. Đối chiếu OpenAI, Anthropic, Google và model mở. Giữ ID lời gọi, lỗi có kiểu, timeout và số vòng hữu hạn, song song khi độc lập, và kiểm quyền trước hành động.

## Bài tập

1. Thêm công cụ CSDL thứ sáu. Bảng nằm trong bộ nhớ. Nhận tên bảng và điều kiện thay cho SQL thô, chỉ cho bảng có trong danh sách và toán tử `=`, `>`, `<`, `>=`, `<=`. Trả JSON các hàng khớp.
2. Khi công cụ lỗi, ví dụ thành phố chưa có, đưa lỗi về hàm quyết định. Đếm số lần sửa và giới hạn ba lượt thử lại.
3. Xây agent nhiều bước đọc tệp cấu hình, xác định model rồi tìm giá. Chuyển kết quả tích lũy vào bước quyết định. Tối đa mười vòng.
4. Viết 30 truy vấn gán nhãn tên tool. Đo tỷ lệ chọn đúng và tìm ca dễ nhầm.
5. Cache cùng công cụ và đối số trong 60 giây bằng `(tool_name, frozenset(args.items()))` cho bộ đối số vô hướng của bài. Đo hit rate trên 20 truy vấn.

## Thuật ngữ

| Thuật ngữ | Cách gọi | Nghĩa cụ thể |
|---|---|---|
| Function calling | Gọi công cụ | Model khai báo tên và đối số, ứng dụng thực thi |
| Tool definition | Schema hàm | Tên, mục đích và tham số có kiểu |
| Tool choice | Chế độ gọi | Tùy chọn, bắt buộc hoặc gọi tên cụ thể |
| Parallel calling | Gọi nhiều công cụ | Nhiều lời gọi trong một lần model trả |
| Tool result | Kết quả hàm | Giá trị được đưa về mô hình |
| Argument validation | Kiểm tra đầu vào | Kiểm tra kiểu, phạm vi, ràng buộc trước lúc chạy |
| MCP | Giao thức tool | Chuẩn mở để công bố và gọi qua server/client |
| Agent loop | Vòng ReAct | Chọn, chạy, quan sát rồi tiếp tục |
| Tool poisoning | Chèn lệnh qua tool | Nội dung công cụ chứa chỉ dẫn làm lệch hành vi |
| Rate limiting | Ngân sách lời gọi | Hạn chế số lần gọi để chặn vòng và chi phí tăng |

## Đọc thêm

- [OpenAI Function Calling Guide](https://platform.openai.com/docs/guides/function-calling) — đối số, chế độ gọi và song song.
- [Anthropic Tool Use Guide](https://docs.anthropic.com/en/docs/tool-use) — `input_schema`, khối tool use và `tool_choice`.
- [Model Context Protocol Specification](https://modelcontextprotocol.io) — đặc tả MCP.
- [Schick et al., 2023 -- "Toolformer: Language Models Can Teach Themselves to Use Tools"](https://arxiv.org/abs/2302.04761) — huấn luyện LLM *(chú thích: mô hình ngôn ngữ lớn, học dự đoán token tiếp theo)* nhận biết lúc dùng công cụ.
- [Patil et al., 2023 -- "Gorilla: Large Language Model Connected with Massive APIs"](https://arxiv.org/abs/2305.15334) — chọn đúng lời gọi trên 1.645 API.
- [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html) — benchmark độ chính xác gọi hàm.
- [Yao et al., "ReAct: Synergizing Reasoning and Acting in Language Models" (ICLR 2023)](https://arxiv.org/abs/2210.03629) — vòng suy nghĩ, hành động, quan sát.
- [Anthropic — Building effective agents (Dec 2024)](https://www.anthropic.com/research/building-effective-agents) — nối prompt *(chú thích: câu lệnh hoặc đầu vào gửi cho mô hình ngôn ngữ)*, định tuyến, song song, điều phối–worker và đánh giá–tối ưu.

---

[← Bài trước](/topics/ai-engineering/sections/llm-engineering/lessons/fine-tuning-lora) · [Mục lục Phase 11](/topics/ai-engineering/sections/llm-engineering) · [Bài sau →](/topics/ai-engineering/sections/llm-engineering/lessons/evaluation)
