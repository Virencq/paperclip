import type { CreateConfigValues } from "@paperclipai/adapter-utils";
import { buildAdapterEnvConfig } from "@paperclipai/adapter-utils";

export function buildJCodeLocalConfig(values: CreateConfigValues): Record<string, unknown> {
  const config: Record<string, unknown> = {
    command: values.command?.trim() || "jcode",
    timeoutSec: values.timeoutSec ?? 0,
    graceSec: 15,
  };
  if (values.cwd) config.cwd = values.cwd;
  if (values.model) config.model = values.model;
  const provider = values.adapterSchemaValues?.jcodeProvider;
  if (typeof provider === "string" && provider.trim()) config.provider = provider.trim();
  const env = buildAdapterEnvConfig(values.envBindings, values.envVars);
  if (Object.keys(env).length) config.env = env;
  return config;
}
