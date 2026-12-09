import type { TranscriptEntry } from "@paperclipai/adapter-utils";

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
export function parseJCodeStdoutLine(line: string, ts: string): TranscriptEntry[] {
  let event: Record<string, unknown>;
  try { event = record(JSON.parse(line)); } catch { return [{ kind: "stdout", ts, text: line }]; }
  const type = typeof event.type === "string" ? event.type : "";
  if (type === "text_delta" || type === "text_replace") {
    const text = typeof event.text === "string" ? event.text : typeof event.delta === "string" ? event.delta : "";
    return text ? [{ kind: "assistant", ts, text }] : [];
  }
  if (type === "tool_start") {
    return [{ kind: "tool_call", ts, name: typeof event.name === "string" ? event.name : typeof event.tool_name === "string" ? event.tool_name : "tool", input: event.input ?? {} }];
  }
  if (type === "tool_done" || type === "tool_exec") {
    const output = event.output ?? event.result ?? event.text ?? "";
    return [{ kind: "tool_result", ts, toolUseId: String(event.tool_call_id ?? event.id ?? ""), content: typeof output === "string" ? output : JSON.stringify(output), isError: event.is_error === true }];
  }
  if (type === "error") {
    return [{ kind: "stdout", ts, text: typeof event.message === "string" ? event.message : "JCode error" }];
  }
  if (type === "done") {
    return typeof event.text === "string" && event.text ? [{ kind: "assistant", ts, text: event.text }] : [];
  }
  return [{ kind: "stdout", ts, text: line }];
}
