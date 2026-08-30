export interface GenerationOptions {
  temperature: number;
  top_p: number;
  top_k: number;
  num_ctx: number;
  num_predict: number;
  repeat_penalty: number;
  seed?: number;
}

export interface ModelProfile {
  name: "heavy" | "balanced" | "fast";
  options: GenerationOptions;
  keepAlive: string;
  think: boolean;
}

export interface OllamaModel {
  name: string;
  model?: string;
  size?: number;
  modified_at?: string;
  details?: Record<string, unknown>;
}
