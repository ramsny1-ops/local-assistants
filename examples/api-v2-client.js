const BASE_URL = "http://127.0.0.1:9367/api/v2";

async function getHealth() {
  const response = await fetch(`${BASE_URL}/health`);
  if (!response.ok) throw new Error(`Health failed with ${response.status}`);
  const payload = await response.json();
  console.log(payload.data);
}

async function getSystem() {
  const response = await fetch(`${BASE_URL}/system`);
  if (!response.ok) throw new Error(`System failed with ${response.status}`);
  const payload = await response.json();
  console.log(payload.data.memory);
}

await getHealth();
await getSystem();
