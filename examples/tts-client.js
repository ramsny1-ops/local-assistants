const API = "http://127.0.0.1:9367/api/v2";

async function main() {
  const status = await fetch(`${API}/tts/status`).then((response) => response.json());
  console.log("TTS status:", status.data);

  const response = await fetch(`${API}/tts/synthesize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: "Hello from Awesome Local AI Studio.",
      voice: "en_US-lessac-medium",
      speed: 1.0,
    }),
  });

  if (!response.ok) throw new Error(await response.text());
  const audio = Buffer.from(await response.arrayBuffer());
  await Bun.write("./data/tts-example.wav", audio);
  console.log("Saved ./data/tts-example.wav");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
