const BASE_URL = "http://127.0.0.1:9367/api/v2";
const MODEL = process.argv[2];

if (!MODEL) {
  console.error("Usage: bun examples/stream-chat.js <installed-model-name>");
  process.exit(1);
}

const response = await fetch(`${BASE_URL}/chat`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    model: MODEL,
    messages: [{ role: "user", content: "Write a tiny TypeScript health endpoint." }],
    options: {
      temperature: 0.2,
      num_ctx: 8192,
      num_predict: 1024
    },
    keepAlive: "10m",
    think: false
  })
});

if (!response.ok || !response.body) {
  throw new Error(`Chat failed with ${response.status}`);
}

const reader = response.body.getReader();
const decoder = new TextDecoder();
let buffer = "";

while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  buffer += decoder.decode(value, { stream: true });
  const lines = buffer.split("\n");
  buffer = lines.pop() ?? "";

  for (const line of lines) {
    if (!line.trim()) continue;
    const event = JSON.parse(line);
    if (event.type === "ollama") process.stdout.write(event.message?.content ?? "");
    if (event.type === "studio.done") {
      console.log(`\n\n${event.responseTokens} tokens in ${event.responseMs} ms`);
    }
  }
}
