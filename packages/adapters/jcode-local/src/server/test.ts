import type { AdapterEnvironmentTestContext, AdapterEnvironmentTestResult } from "@paperclipai/adapter-utils";
import { asNumber, asString, parseObject, ensurePathInEnv } from "@paperclipai/adapter-utils/server-utils";
import {
  readAdapterExecutionTarget, resolveAdapterExecutionTargetCwd,
  ensureAdapterExecutionTargetCommandResolvable, runAdapterExecutionTargetProcess,
} from "@paperclipai/adapter-utils/execution-target";

export async function testEnvironment(ctx: AdapterEnvironmentTestContext): Promise<AdapterEnvironmentTestResult> {
  const config = parseObject(ctx.config);
  const command = asString(config.command, "jcode");
  const target = readAdapterExecutionTarget({ executionTarget: ctx.executionTarget });
  const cwd = resolveAdapterExecutionTargetCwd(target, asString(config.cwd, ""), process.cwd());
  const checks: AdapterEnvironmentTestResult["checks"] = [];
  const runId = "jcode-envtest-" + Date.now();
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(parseObject(config.env))) if (typeof value === "string") env[key] = value;
  try {
    const runtimeEnv = ensurePathInEnv({ ...process.env, ...env });
    await ensureAdapterExecutionTargetCommandResolvable(command, target, cwd, runtimeEnv);
    checks.push({ code: "jcode_command_available", level: "info", message: "JCode executable is available: " + command });
    const probe = await runAdapterExecutionTargetProcess(
      runId, target, command, ["--quiet", "--no-update", "--no-selfdev", "version", "--json"],
      { cwd, env, timeoutSec: asNumber(config.probeTimeoutSec, 20), graceSec: 5, onLog: async () => {} },
    );
    if (probe.timedOut) {
      checks.push({ code: "jcode_probe_timeout", level: "error", message: "JCode version probe timed out." });
    } else if ((probe.exitCode ?? 1) !== 0) {
      checks.push({
        code: "jcode_probe_failed", level: "error",
        message: probe.stderr.trim().split(/\r?\n/)[0] || "JCode exited with code " + (probe.exitCode ?? -1) + ".",
        hint: "Install JCode and configure a provider using jcode login on the execution host.",
      });
    } else {
      let version = "installed";
      try { version = String(JSON.parse(probe.stdout).version ?? version); } catch { /* tolerate text output */ }
      checks.push({ code: "jcode_version_ok", level: "info", message: "JCode is ready (" + version + ")." });
      const auth = await runAdapterExecutionTargetProcess(
        runId + "-auth", target, command, ["--quiet", "--no-update", "--no-selfdev", "auth", "status", "--json"],
        { cwd, env, timeoutSec: asNumber(config.probeTimeoutSec, 20), graceSec: 5, onLog: async () => {} },
      );
      let authAvailable: boolean | null = null;
      try {
        const status = JSON.parse(auth.stdout) as { any_available?: unknown };
        if (typeof status.any_available === "boolean") authAvailable = status.any_available;
      } catch { /* keep unknown when older builds use another shape */ }
      if (authAvailable === true) {
        checks.push({ code: "jcode_provider_auth", level: "info", message: "At least one JCode provider is authenticated." });
      } else {
        checks.push({
          code: "jcode_provider_auth_unknown",
          level: "warn",
          message: authAvailable === false ? "JCode is installed, but no authenticated provider was detected." : "JCode is installed, but provider authentication could not be verified.",
          hint: "Run jcode login as the same operating-system user that runs Paperclip, then test again.",
        });
      }
    }
  } catch (error) {
    checks.push({
      code: "jcode_command_missing", level: "error",
      message: error instanceof Error ? error.message : "JCode could not be started.",
      hint: "Install JCode on the Paperclip execution host and ensure it is on PATH.",
    });
  }
  return {
    adapterType: "jcode_local",
    status: checks.some((check) => check.level === "error") ? "fail" : "pass",
    testedAt: new Date().toISOString(),
    checks,
  };
}
