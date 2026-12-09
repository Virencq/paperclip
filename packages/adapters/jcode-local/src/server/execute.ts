import path from "node:path";
import type { AdapterExecutionContext, AdapterExecutionResult } from "@paperclipai/adapter-utils";
import {
  asNumber, asString, asStringArray, parseObject, buildPaperclipEnv,
  ensurePathInEnv, renderTemplate, DEFAULT_PAPERCLIP_AGENT_PROMPT_TEMPLATE,
  DEFAULT_PAPERCLIP_CONVERSATION_PROMPT_TEMPLATE, runChildProcess,
} from "@paperclipai/adapter-utils/server-utils";
import { readAdapterExecutionTarget } from "@paperclipai/adapter-utils/execution-target";
import { parseJCodeJsonl, isJCodeUnknownSessionError } from "./parse.js";

export async function execute(ctx: AdapterExecutionContext): Promise<AdapterExecutionResult> {
  const { runId, agent, runtime, config, context, onLog, onMeta, onSpawn, authToken } = ctx;
  const command = asString(config.command, "jcode");
  const workspace = parseObject(context.paperclipWorkspace);
  const cwd = asString(workspace.cwd, asString(config.cwd, process.cwd()));
  const promptTemplate = asString(
    config.promptTemplate,
    context.conversationMode === true ? DEFAULT_PAPERCLIP_CONVERSATION_PROMPT_TEMPLATE : DEFAULT_PAPERCLIP_AGENT_PROMPT_TEMPLATE,
  );
  const prompt = renderTemplate(promptTemplate, {
    agentId: agent.id, companyId: agent.companyId, runId, agent, run: { id: runId }, context,
  });
  const envConfig = parseObject(config.env);
  const env: Record<string, string> = {
    ...buildPaperclipEnv(agent, ctx.agentIdentity),
    ...Object.fromEntries(Object.entries(envConfig).filter((entry): entry is [string, string] => typeof entry[1] === "string")),
    PAPERCLIP_RUN_ID: runId,
  };
  if (authToken && !env.PAPERCLIP_API_KEY) env.PAPERCLIP_API_KEY = authToken;

  const prior = runtime.sessionParams && typeof runtime.sessionParams === "object"
    ? runtime.sessionParams as Record<string, unknown> : {};
  const priorSession = typeof prior.sessionId === "string" ? prior.sessionId : runtime.sessionId ?? "";
  const priorCwd = typeof prior.cwd === "string" ? prior.cwd : "";
  const canResume = Boolean(priorSession) && (!priorCwd || path.resolve(priorCwd) === path.resolve(cwd));

  const args = ["--no-update", "--quiet", "-C", cwd];
  const provider = asString(config.provider, "").trim();
  const model = asString(config.model, "").trim();
  const effort = asString(config.effort, "").trim();
  if (provider) args.push("--provider", provider);
  if (model) args.push("--model", model);
  if (canResume) args.push("--resume", priorSession);
  args.push("run");
  if (effort) args.push("--effort", effort);
  args.push("--ndjson", ...asStringArray(config.extraArgs), prompt);

  await onMeta?.({
    adapterType: "jcode_local",
    command,
    args: args.map((arg) => arg === prompt ? "<prompt>" : arg),
    cwd,
    env: { ...env, ...(env.PAPERCLIP_API_KEY ? { PAPERCLIP_API_KEY: "[REDACTED]" } : {}) },
  });

  const target = readAdapterExecutionTarget({
    executionTarget: ctx.executionTarget,
    legacyRemoteExecution: ctx.executionTransport?.remoteExecution,
  });
  const result = await runChildProcess(runId, command, args, {
    cwd,
    env: ensurePathInEnv({ ...process.env, ...env }) as Record<string, string>,
    timeoutSec: asNumber(config.timeoutSec, 0),
    graceSec: asNumber(config.graceSec, 15),
    onLog,
    onSpawn,
    remoteExecution: target?.kind === "remote" ? target : null,
  });

  const parsed = parseJCodeJsonl(result.stdout);
  const exitCode = result.exitCode;
  const failed = result.timedOut || (exitCode ?? 1) !== 0;
  if (canResume && failed && !result.timedOut && isJCodeUnknownSessionError(result.stderr + "\n" + result.stdout)) {
    return { exitCode, signal: result.signal, timedOut: false, errorMessage: "Stored JCode session is no longer available. Retry this task to start a fresh session.", clearSession: true };
  }
  return {
    exitCode,
    signal: result.signal,
    timedOut: result.timedOut,
    ...(failed ? { errorMessage: result.timedOut ? "JCode execution timed out." : parsed.errorMessage ?? result.stderr.trim() || "JCode exited unsuccessfully." } : {}),
    sessionId: parsed.sessionId ?? (canResume ? priorSession : null),
    sessionParams: parsed.sessionId || canResume ? { sessionId: parsed.sessionId ?? priorSession, cwd } : null,
    sessionDisplayId: parsed.sessionId ?? (canResume ? priorSession : null),
    provider: provider || null,
    model: model || null,
    summary: parsed.summary,
    resultJson: { events: parsed.events },
  };
}
