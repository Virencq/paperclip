# Paperclip JCode adapter

Native local adapter for the [JCode](https://github.com/1jehuang/jcode) Rust coding-agent CLI.

The adapter is designed around JCode's scriptable `jcode run --ndjson` command. It must preserve the local Paperclip execution workspace as the source of truth across heartbeats; it must never rely on a git remote or push changes itself.

## Requirements

- JCode installed and available as `jcode` on the runtime host.
- A provider account configured in JCode on that same runtime host.
- Paperclip's supported Node.js runtime.

## Intended configuration

- `command`: JCode executable, default `jcode`.
- `cwd`: optional working-directory fallback; Paperclip's resolved workspace takes precedence.
- `model`: optional JCode model override.
- `provider`: optional JCode provider override.
- `effort`: optional reasoning effort.
- `promptTemplate`: optional Paperclip prompt template.
- `extraArgs`: additional explicitly configured JCode arguments.
- `env`: environment overrides.
- `timeoutSec` / `graceSec`: execution limits.

Authentication is intentionally delegated to JCode's own login/configuration. Do not put provider credentials in prompts or command-line arguments.

## Runtime behavior

The adapter uses JCode's non-interactive run mode, requests newline-delimited JSON for transcript parsing, and persists the JCode session identifier for subsequent Paperclip heartbeats. It does not launch the interactive TUI.

JCode is a separate runtime choice. Existing Paperclip adapters remain unchanged.
