import type { AdapterSessionCodec } from "@paperclipai/adapter-utils";

function nonEmpty(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export const sessionCodec: AdapterSessionCodec = {
  deserialize(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const value = raw as Record<string, unknown>;
    const sessionId = nonEmpty(value.sessionId);
    if (!sessionId) return null;
    const cwd = nonEmpty(value.cwd);
    return { sessionId, ...(cwd ? { cwd } : {}) };
  },
  serialize(params) {
    if (!params) return null;
    const sessionId = nonEmpty(params.sessionId);
    if (!sessionId) return null;
    const cwd = nonEmpty(params.cwd);
    return { sessionId, ...(cwd ? { cwd } : {}) };
  },
  getDisplayId(params) {
    return params ? nonEmpty(params.sessionId) : null;
  },
};
