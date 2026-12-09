# Paperclip JCode adapter

Built-in adapter for the Rust-based [JCode](https://github.com/1jehuang/jcode) coding-agent CLI.

## Requirements

- JCode installed on the Paperclip execution host or selected execution target.
- A provider authenticated on that same host with `jcode login`.
- JCode available on the runtime user's PATH (or set `command` to its absolute path).

## Configuration

- `command`: executable, defaults to `jcode`.
- `cwd`: fallback working directory; Paperclip's resolved task workspace takes precedence.
- `provider`: optional JCode provider ID.
- `model`: optional model ID for the selected provider.
- `promptTemplate`: optional Paperclip prompt template.
- `env`: optional process environment overrides. Credentials should be managed by JCode's own login/configuration, not embedded in prompts.

## Runtime

Uses JCode's documented non-interactive wrapper command:

```sh
jcode --quiet --no-update --no-selfdev -C <workspace> [--provider <id>] [--model <id>] run --ndjson "<prompt>"
```

The adapter parses NDJSON text/tool events, final response, provider/model metadata and token usage. It does not launch the interactive TUI.

JCode's published wrapper guide documents a one-shot `run` command but does not document session resumption for that subcommand. The returned session ID is retained for traceability; Paperclip supplies its fresh-session handoff context on later heartbeats. Do not assume the JCode TUI's `--resume` flag applies to headless `run`.

The adapter uses Paperclip's execution-target process runner and resolved workspace. It never configures a git remote or pushes changes.
