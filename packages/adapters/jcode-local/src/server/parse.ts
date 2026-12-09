export type JCodeEvent = Record<string, unknown>;
export interface JCodeRunResult {
  sessionId: string | null;
  summary: string | null;
  errorMessage: string | null;
  provider: string | null;
  model: string | null;
  usage?: { inputTokens: number; outputTokens: number; cachedInputTokens?: number };
  events: JCodeEvent[];
}
function object(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function string(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
function number(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
}
export function parseJCodeJsonl(output: string): JCodeRunResult {
  const events: JCodeEvent[] = [];
  let sessionId: string | null = null, summary: string | null = null, errorMessage: string | null = null;
  let provider: string | null = null, model: string | null = null;
  let usage: JCodeRunResult["usage"];
  for (const line of output.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let event: JCodeEvent;
    try { event = object(JSON.parse(trimmed)); } catch { continue; }
    events.push(event);
    const type = string(event.type) ?? string(event.event) ?? "";
    sessionId = sessionId ?? string(event.session_id) ?? string(event.sessionId);
    provider = string(event.provider) ?? provider;
    model = string(event.model) ?? model;
    if (type === "text_delta") { const delta = string(event.text) ?? string(event.delta); if (delta) summary = (summary ?? "") + delta; }
    if (type === "text_replace" && typeof event.text === "string") summary = event.text;
    if (type === "done" || type === "result") {
      summary = string(event.text) ?? summary;
      const rawUsage = object(event.usage);
      const input = number(rawUsage.input_tokens) ?? number(rawUsage.inputTokens);
      const outputTokens = number(rawUsage.output_tokens) ?? number(rawUsage.outputTokens);
      const cached = number(rawUsage.cache_read_input_tokens) ?? number(rawUsage.cached_input_tokens);
      if (input !== undefined || outputTokens !== undefined || cached !== undefined) {
        usage = { inputTokens: input ?? 0, outputTokens: outputTokens ?? 0, ...(cached !== undefined ? { cachedInputTokens: cached } : {}) };
      }
    }
    if (type === "error") {
      const err = object(event.error);
      errorMessage = string(event.message) ?? string(err.message) ?? string(event.error) ?? "JCode reported an error.";
    }
  }
  return { sessionId, summary, errorMessage, provider, model, usage, events };
}
