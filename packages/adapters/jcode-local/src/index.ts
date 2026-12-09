export const type = "jcode_local";
export const label = "JCode";

export const models: Array<{ id: string; label: string }> = [];

export const agentConfigurationDoc = `# jcode_local agent configuration

Adapter: jcode_local

Use when:
- You want Paperclip to execute the Rust-based JCode CLI locally.
- You want JCode's provider integrations and coding-agent runtime.
- You want JCode's low-overhead multi-session runtime.

Don't use when:
- JCode is not installed and authenticated on the execution host.
- You need a hosted API endpoint rather than a local CLI.
- You need the interactive terminal UI; Paperclip requires non-interactive execution.

Core fields:
- command (string, optional): JCode executable; defaults to "jcode".
- cwd (string, optional): absolute working directory fallback. Paperclip's resolved execution workspace takes precedence.
- provider (string, optional): JCode provider override.
- model (string, optional): model identifier understood by the selected JCode provider.
- effort (string, optional): reasoning effort passed to JCode.
- promptTemplate (string, optional): Paperclip prompt template.
- extraArgs (string[], optional): additional JCode arguments. Do not override Paperclip-managed run/session/output arguments.
- env (object, optional): environment variables for the JCode process. Secrets must be injected here, never into prompts.
- timeoutSec (number, optional): run timeout in seconds; zero uses the runtime default.
- graceSec (number, optional): SIGTERM grace period.

Authentication:
- Configure JCode with its own login flow on the runtime host (for example, "jcode login").
- Paperclip does not copy, inspect, or persist JCode provider credentials.

Session behavior:
- Paperclip resumes the JCode session associated with the task when the working directory matches.
- Workspace state must round-trip through Paperclip's local execution workspace. The adapter must never git-push.
`;
