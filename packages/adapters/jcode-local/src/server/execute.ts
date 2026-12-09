import type { AdapterExecutionContext, AdapterExecutionResult } from "@paperclipai/adapter-utils";
import os from "node:os";
import path from "node:path";
import { createProviderStoppedBoundary } from "@paperclipai/adapter-utils/provider-stopped-boundary";
import {
  asNumber, asString, parseObject, buildPaperclipEnv, renderTemplate,
  selectPaperclipPromptSections, selectInitialCommunicationGuidance, joinPromptSections,
  hydrateFreshSessionHandoff, DEFAULT_PAPERCLIP_AGENT_PROMPT_TEMPLATE,
  DEFAULT_PAPERCLIP_CONVERSATION_PROMPT_TEMPLATE, isForbiddenConfigEnvKey,
  isPaperclipRuntimeEnvKey, ensurePathInEnv, buildInvocationEnvForLogs,
} from "@paperclipai/adapter-utils/server-utils";
import {
  readAdapterExecutionTarget, resolveAdapterExecutionTargetCwd,
  resolveAdapterExecutionTargetCommandForLogs, runAdapterExecutionTargetProcess,
  ensureAdapterExecutionTargetCommandResolvable,
} from "@paperclipai/adapter-utils/execution-target";
import {
  parseLocalProcessFilesystemScope, parseLocalProcessSandboxExtraPaths,
  parseLocalProcessNetworkAllowlist, parseLocalProcessNetworkScope,
  type LocalProcessSandboxOptions,
} from "@paperclipai/adapter-utils/local-process-sandbox";
import { parseJCodeJsonl } from "./parse.js";

export async function execute(ctx: AdapterExecutionContext): Promise<AdapterExecutionResult> {
  const { runId, agent, runtime, config, context, onLog } = ctx;
  const command = asString(config.command, "jcode");
  const target = readAdapterExecutionTarget({
    executionTarget: ctx.executionTarget,
    legacyRemoteExecution: ctx.executionTransport?.remoteExecution,
  });
  const workspace = parseObject(context.paperclipWorkspace);
  const cwd = resolveAdapterExecutionTargetCwd(
    target,
    asString(workspace.cwd, asString(config.cwd, "")),
    process.cwd(),
  );

  const env: Record<string, string> = { ...buildPaperclipEnv(agent, ctx.agentIdentity) };
  for (const [key, value] of Object.entries(parseObject(config.env))) {
    if (typeof value !== "string" || isForbiddenConfigEnvKey(key)) continue;
    if (isPaperclipRuntimeEnvKey(key) && key in env) continue;
    env[key] = value;
  }
  if (ctx.authToken) env.PAPERCLIP_API_KEY = ctx.authToken;
  const runtimeEnv = ensurePathInEnv({ ...process.env, ...env });
  const filesystemScope = parseLocalProcessFilesystemScope(config.filesystemScope);
  const networkScope = parseLocalProcessNetworkScope(config.networkScope);
  const jcodeHome = asString(env.JCODE_HOME, path.join(os.homedir(), ".jcode"));
  const localProcessSandbox: LocalProcessSandboxOptions | null =
    (filesystemScope || networkScope) && target?.kind !== "remote"
      ? {
          workspaceDir: cwd,
          filesystemScope,
          managedPaths: [{ path: jcodeHome, access: "rw" }],
          extraPaths: parseLocalProcessSandboxExtraPaths(config.filesystemExtraPaths),
          homeDir: filesystemScope ? path.dirname(jcodeHome) : null,
          networkScope,
          networkAllowlist: parseLocalProcessNetworkAllowlist(config.networkAllowlist),
          networkTrustedUrls: [env.PAPERCLIP_API_URL].filter((value): value is string => typeof value === "string" && value.length > 0),
          command: asString(config.filesystemSandboxCommand, "bwrap"),
        }
      : null;
  if (localProcessSandbox) {
    await onLog("stdout", "[paperclip] Applying configured JCode filesystem/network sandbox scope.\\n");
  }
  await ensureAdapterExecutionTargetCommandResolvable(command, target, cwd, runtimeEnv);
  const resolvedCommand = await resolveAdapterExecutionTargetCommandForLogs(command, target, cwd, runtimeEnv);

  // JCode's documented headless 'run' command is one-shot. Paperclip's fresh
  // session handoff supplies prior task context; the TUI --resume option is
  // intentionally not passed to the non-interactive run subcommand.
  await hydrateFreshSessionHandoff(ctx, { resumedSession: false });
  const promptTemplate = asString(
    config.promptTemplate,
    context.conversationMode === true ? DEFAULT_PAPERCLIP_CONVERSATION_PROMPT_TEMPLATE : DEFAULT_PAPERCLIP_AGENT_PROMPT_TEMPLATE,
  );
  const { taskContextNote, wakePrompt } = selectPaperclipPromptSections(context, {
    resumedSession: false,
    includeCommunicationGuidance: false,
  });
  const prompt = joinPromptSections([
    selectInitialCommunicationGuidance(context, { resumedSession: false }),
    wakePrompt,
    asString(context.paperclipSessionHandoffMarkdown, "").trim(),
    taskContextNote,
    renderTemplate(promptTemplate, { ...context, agent, runtime, run: { id: runId } }),
  ]);
  if (!prompt.trim()) {
    return { exitCode: 1, signal: null, timedOut: false, errorMessage: "Paperclip produced an empty JCode prompt." };
  }

  // Flags and event names follow JCode's published wrapper/scripting guide.
  const args = ["--quiet", "--no-update", "--no-selfdev", "-C", cwd];
  const provider = asString(config.provider, "").trim();
  const model = asString(config.model, "").trim();
  if (provider) args.push("--provider", provider);
  if (model) args.push("--model", model);
  args.push("run", "--ndjson", prompt);

  const timeoutSec = asNumber(config.timeoutSec, 0);
  const graceSec = asNumber(config.graceSec, 15);
  await ctx.onMeta?.({
    adapterType: "jcode_local",
    command: resolvedCommand,
    commandArgs: args.map((arg) => arg === prompt ? "<prompt>" : arg),
    cwd,
    env: buildInvocationEnvForLogs(env, { runtimeEnv, includeRuntimeKeys: ["HOME"], resolvedCommand }),
    prompt,
    context,
  });
  ctx.onDispatch?.();
  const providerStop = createProviderStoppedBoundary(ctx.onProviderStopped);
  let proc: Awaited<ReturnType<typeof runAdapterExecutionTargetProcess>>;
  try {
    proc = await runAdapterExecutionTargetProcess(runId, target, command, args, {
      cwd, env, timeoutSec, graceSec, onLog, onSpawn: ctx.onSpawn,
      onRuntimeProgress: ctx.onRuntimeProgress,
      onProcessStopped: providerStop.beginInvocation(),
      localProcessSandbox,
    });
  } finally {
    await providerStop.collectBeforeRestore();
  }
  const parsed = parseJCodeJsonl(proc.stdout);
  if (proc.timedOut) {
    return {
      exitCode: proc.exitCode, signal: proc.signal, timedOut: true,
      errorMessage: timeoutSec > 0 ? "JCode timed out after " + timeoutSec + " seconds." : "JCode timed out.",
    };
  }
  const failed = (proc.exitCode ?? 1) !== 0 || Boolean(parsed.errorMessage);
  const stderrLine = proc.stderr.trim().split(/\r?\n/).find(Boolean);
  return {
    exitCode: proc.exitCode,
    signal: proc.signal,
    timedOut: false,
    ...(failed ? { errorMessage: parsed.errorMessage ?? stderrLine ?? "JCode exited with code " + (proc.exitCode ?? -1) + "." } : {}),
    ...(parsed.summary ? { summary: parsed.summary.slice(0, 4000) } : {}),
    ...(parsed.usage ? { usage: parsed.usage, usageBasis: "per_run" as const } : {}),
    provider: parsed.provider ?? (provider || null),
    model: parsed.model ?? (model || null),
    // Retain the session ID for traceability only; documented headless run
    // mode does not expose a supported session-resume option.
    sessionDisplayId: parsed.sessionId,
    resultJson: { sessionId: parsed.sessionId, events: parsed.events },
  };
}
