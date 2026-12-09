export function buildJCodeLocalConfig(values: Record<string, unknown>): Record<string, unknown> {
  const config: Record<string, unknown> = { timeoutSec: 0, graceSec: 15 };
  for (const key of ["cwd", "command", "provider", "model", "effort", "promptTemplate"]) {
    if (typeof values[key] === "string" && values[key]) config[key] = values[key];
  }
  if (Array.isArray(values.extraArgs)) config.extraArgs = values.extraArgs.filter((v): v is string => typeof v === "string");
  if (values.env && typeof values.env === "object" && !Array.isArray(values.env)) config.env = values.env;
  return config;
}
