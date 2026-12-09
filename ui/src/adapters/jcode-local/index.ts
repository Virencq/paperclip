import type { UIAdapterModule } from "../types";
import { parseJCodeStdoutLine, buildJCodeLocalConfig } from "@paperclipai/adapter-jcode-local/ui";
import { JCodeLocalConfigFields } from "./config-fields";

export const jcodeLocalUIAdapter: UIAdapterModule = {
  type: "jcode_local",
  label: "JCode",
  parseStdoutLine: parseJCodeStdoutLine,
  ConfigFields: JCodeLocalConfigFields,
  buildAdapterConfig: buildJCodeLocalConfig,
};
