export const APP = {
  NAME: "Awesome Local AI Studio",
  VERSION: "2.3.0",
  API_VERSION: "v2",
  DEFAULT_HOST: "127.0.0.1",
  DEFAULT_PORT: 9367,
  DEFAULT_OLLAMA_URL: "http://127.0.0.1:11434",
  DEFAULT_MODEL_PROFILE: "heavy",
  MAX_WORKSPACE_FILE_BYTES: 2_000_000,
  MAX_SEARCH_RESULTS: 200,
  MAX_LOG_LINES: 500,
} as const;

export const RESOURCE_TYPES = [
  "system-designs",
  "algorithms",
  "refactors",
] as const;

export type ResourceType = (typeof RESOURCE_TYPES)[number];
