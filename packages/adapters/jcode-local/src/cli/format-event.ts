import pc from "picocolors";

export function printJCodeStreamEvent(raw: string, debug: boolean): void {
  try {
    const event = JSON.parse(raw) as Record<string, unknown>;
    const type = typeof event.type === "string" ? event.type : typeof event.event === "string" ? event.event : "";
    const text = event.text ?? event.content ?? event.message;
    if (typeof text === "string" && text.trim()) {
      if (/tool/i.test(type)) process.stdout.write(pc.yellow(text) + "\n");
      else if (/error/i.test(type)) process.stdout.write(pc.red(text) + "\n");
      else process.stdout.write(text + "\n");
      return;
    }
    if (debug) process.stdout.write(pc.gray(raw) + "\n");
  } catch {
    if (debug) process.stdout.write(pc.gray(raw) + "\n");
  }
}
