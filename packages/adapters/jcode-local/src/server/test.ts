import type { AdapterEnvironmentTestContext, AdapterEnvironmentTestResult } from "@paperclipai/adapter-utils";
import { asString, parseObject } from "@paperclipai/adapter-utils/server-utils";
import { ensureAdapterExecutionTargetCommandResolvable, resolveAdapterExecutionTargetCwd } from "@paperclipai/adapter-utils/execution-target";

export async function testEnvironment(ctx: AdapterEnvironmentTestContext): Promise<AdapterEnvironmentTestResult> {
  const config = parseObject(ctx.config);
  const command = asString(config.command, "jcode");
  const cwd = resolveAdapterExecutionTargetCwd(ctx.executionTarget ?? null, asString(config.cwd, ""), process.cwd());
  const checks: AdapterEnvironmentTestResult["checks"] = [];
  try {
    await ensureAdapterExecutionTargetCommandResolvable(command, ctx.executionTarget ?? null, cwd, {});
    checks.push({ code: "jcode_command_available", level: "info", message: `JCode executable is available: ${command}` });
  } catch (error) {
    checks.push({
      code: "jcode_command_missing",
      level: "error",
      message: error instanceof Error ? error.message : "JCode executable could not be resolved.",
      detail: command,
      hint: "Install JCode from https://jcode.sh and ensure the executable is on PATH for the Paperclip runtime user.",
    });
  }
  return {
    adapterType: "jcode_local",
    status: checks.some((check) => check.level === "error") ? "fail" : "pass",
    testedAt: new Date().toISOString(),
    checks,
  };
}
