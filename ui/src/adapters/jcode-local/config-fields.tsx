import { configFieldsForSection } from "../config-sections";
import type { AdapterConfigFieldsProps } from "../types";
import { Field, DraftInput } from "../../components/agent-config-primitives";

const inputClass = "w-full rounded-md border border-border px-2.5 py-1.5 bg-transparent outline-none text-sm font-mono placeholder:text-muted-foreground/40";

export function JCodeLocalConfigFields({ section, isCreate, values, set, config, eff, mark }: AdapterConfigFieldsProps) {
  const provider = isCreate
    ? String(values!.adapterSchemaValues?.jcodeProvider ?? "")
    : eff("adapterConfig", "provider", String(config.provider ?? ""));
  const command = isCreate
    ? values!.command || "jcode"
    : eff("adapterConfig", "command", String(config.command ?? "jcode"));
  return configFieldsForSection(section, (
    <>
      <Field configSection="adapter" label="JCode provider" hint="Optional provider ID configured in JCode, for example openai, claude, openrouter, or copilot. Leave blank to use JCode's current default.">
        <DraftInput
          value={provider}
          onCommit={(value) => isCreate
            ? set!({ adapterSchemaValues: { ...(values!.adapterSchemaValues ?? {}), jcodeProvider: value } })
            : mark("adapterConfig", "provider", value.trim() || undefined)}
          immediate
          className={inputClass}
          placeholder="e.g. openai"
        />
      </Field>
      <Field configSection="advanced" label="JCode executable" hint="Executable name on PATH or an absolute path on the Paperclip execution host.">
        <DraftInput
          value={command}
          onCommit={(value) => isCreate
            ? set!({ command: value })
            : mark("adapterConfig", "command", value.trim() || "jcode")}
          immediate
          className={inputClass}
          placeholder="jcode"
        />
      </Field>
    </>
  ));
}
