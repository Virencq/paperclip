export const type = "jcode_local";
export const label = "JCode";
export const models: Array<{ id: string; label: string }> = [];

export const agentConfigurationDoc = `# jcode_local agent configuration

Adapter: jcode_local

Use this adapter to run the Rust-based JCode coding agent through its supported non-interactive CLI.

Requirements:
- Install JCode on the Paperclip execution host (or selected execution target).
- Authenticate a provider on that same host using \`jcode login\`.
- Ensure the runtime user can resolve the \`jcode\` executable on PATH.

Configuration:
- command (string): executable name or absolute path; defaults to \`jcode\`.
- cwd (string): optional fallback working directory. Paperclip's resolved task workspace takes precedence.
- provider (string): optional JCode provider ID, such as \`openai\` or \`claude\`.
- model (string): optional model ID understood by the selected JCode provider.
- promptTemplate (string): optional Paperclip prompt template.
- env (object): optional process environment overrides. Do not put credentials in prompts.

Runtime:
- Runs \`jcode --quiet --no-update --no-selfdev run --ndjson\` (never launches the interactive TUI).
- Parses NDJSON text, tool events, final output, provider/model metadata and token usage.
- The headless one-shot run's session ID is retained for traceability. JCode's documented wrapper interface does not specify resuming a session through \`run\`; Paperclip supplies fresh-session handoff context on subsequent heartbeats.
- The resolved Paperclip workspace is the source of truth. The adapter never configures a git remote or pushes commits.
`;
