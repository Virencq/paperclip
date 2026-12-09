export type JCodeEvent = Record<string, unknown>;

export function parseJCodeJsonl(output: string): {
  sessionId: string | null;
  summary: string | null;
  errorMessage: string | null;
  events: JCodeEvent[];
} {
  const events: JCodeEvent[] = [];
  let sessionId: string | null = null;
  let summary: string | null = null;
  let errorMessage: string | null = null;

  for (const line of output.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const value: unknown = JSON.parse(trimmed);
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const event = value as JCodeEvent;
      events.push(event);
      const candidate = event.session_id ?? event.sessionId ?? event.id;
      if (!sessionId && typeof candidate === "string" && candidate.trim()) sessionId = candidate.trim();
      const text = event.text ?? event.content ?? event.message;
      if (typeof text === "string" && text.trim()) summary = text.trim();
      if (event.type === "error" || event.error === true) {
        const detail = event.message ?? event.error_message ?? event.error;
        if (typeof detail === "string" && detail.trim()) errorMessage = detail.trim();
      }
    } catch {
      // Non-JSON lines are intentionally ignored by the structured parser;
      // the raw stream is still retained in Paperclip's run logs.
    }
  }
  return { sessionId, summary, errorMessage, events };
}

export function isJCodeUnknownSessionError(output: string): boolean {
  return /(?:unknown|missing|not found|does not exist).{0,40}session|session.{0,40}(?:unknown|missing|not found|does not exist)/i.test(output);
}
