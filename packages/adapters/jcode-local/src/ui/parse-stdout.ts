export function parseJCodeStdoutLine(line: string, ts: string) {
  try {
    const event = JSON.parse(line) as Record<string, unknown>;
    const type = typeof event.type === "string" ? event.type : typeof event.event === "string" ? event.event : "";
    const text = event.text ?? event.content ?? event.message;
    if (typeof text === "string") {
      if (/tool.*start|tool_call/i.test(type)) return [{ kind: "tool_call" as const, ts, name: String(event.name ?? event.tool ?? "tool"), input: event.input ?? {} }];
      if (/tool.*(end|result)/i.test(type)) return [{ kind: "tool_result" as const, ts, toolUseId: String(event.tool_use_id ?? event.id ?? ""), content: text, isError: event.is_error === true }];
      if (/error/i.test(type)) return [{ kind: "stderr" as const, ts, text }];
      return [{ kind: "assistant" as const, ts, text }];
    }
    if (type) return [{ kind: "system" as const, ts, text: type }];
  } catch {
    // Preserve non-JSON output in the run viewer.
  }
  return [{ kind: "stdout" as const, ts, text: line }];
}
