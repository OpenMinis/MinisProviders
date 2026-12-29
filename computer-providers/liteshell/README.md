# LiteShell (Lightweight JS)

**Type:** computer provider · **`static id`:** `io.github.kosette.liteshell` · **Version:** `1.3.4` · **Maintained at:** https://github.com/Kosette/liteshell-provider

An ultra-lightweight, power-efficient POSIX-subset shell running natively inside Minis's embedded JavaScriptCore (JSCore) runtime — with **zero Linux VM, zero WebView, zero external downloads, and zero SSH permissions**. Ideal for fast local text/data processing, file operations on `/var/minis`, HTTP requests via `curl`, and native `apple-*` / `minis-*` phone command pipelines with minimal battery drain.

## Included Capabilities

- **POSIX-subset shell engine**: quoting (`'..."`, `$'...'`, `\`), parameter expansion (`${VAR:-def}`, `${#VAR}`, `#`, `%`, `/`), pure-JS `$((...))` arithmetic and `(( ... ))` commands, `[[ ... ]]` compound conditionals (quoting-aware glob & `=~` regex matching), pipelines `|`, `&&` / `||`, redirections & heredocs, globs (with trailing `/` for directories), `if` / `for` / `while` / `case`, functions (`local`, `return`), POSIX `set -e`/`-u`/`-o pipefail`, isolated subshell (`sh -c`/`eval`/`source`) syntax errors, and `.sh` / `.js` scripts.
- **45+ built-in commands**: `cat`, `ls`, `find`, `rg`, `grep` (POSIX BRE default, `-E` ERE), `sed` (BRE default, `s///N`, strict `-i`), `awk` (fail-loud on unsupported statements/functions), `jq` (with `as $var`, `"\(.expr)"`, `try/catch`, `@csv/@tsv/@uri/@base64/@json`, `first/last/nth/limit/isempty`, `index/rindex/indices/inside`, `del`, `range`, `sub/gsub`, `now/todate/fromdate`, `-S`), `head`, `tail`, `wc`, `sort`, `uniq`, `cut`, `tr`, `diff`, `mkdir`, `cp`, `mv`, `rm`, `rmdir`, `stat`, `touch`, `tee`, `dirname`, `basename`, `realpath`, `mktemp`, `du`, `df`, `base64`, `sha256sum`, `date`, `env`, `printenv`, `echo`, `printf`, `seq`, `xargs`, `nl`, `rev`, `paste`, `yes`, `sleep`, `curl` (strict TLS; rejects `-k`/`--insecure`), and opt-in `js` / `node` (disabled by default via `allowJs: false`; native JSCore scripting with `stdin`, async `fs`, Web-style binary `fetch`, `TextEncoder`/`TextDecoder`, `atob`/`btoa`). Every command supports `help <cmd>` / `<cmd> --help` and actionable error hints on unsupported flags.
- **Native phone integration**: `/var/minis` mounted via WebDAV over `host.phone.connect()` with strict `readOnly` enforcement (including read-only subtree checks and RFC 9112 truncated-response protection); `apple-*` / `minis-*` phone commands callable directly on `PATH` and inside shell pipelines.

## Settings (`fields`)

| Field | Key | Default | Description |
|---|---|---|---|
| **Default Working Directory** | `defaultCwd` | `/var/minis/workspace` | Initial working directory for each command (falls back to `/root` if `/var/minis` is unavailable). |
| **In-Memory FS Limit (MB)** | `maxMemoryMB` | `32` | Per-chat memory cap for ephemeral `/tmp` and `/root` files (1–128 MB). |
| **Allow Network by Default** | `allowFetchWithoutPhoneNetwork` | `true` | Allows `curl` and `js` `fetch()` out of the box. Turn off to require the computer's **Phone Network** toggle. |
| **Allow JavaScript Execution** | `allowJs` | `false` | Disabled by default. When enabled, `js`/`node` runs in the provider JSCore context with full provider privileges (not isolated from host APIs). |

## Install & Test

1. In Minis (iOS/macOS, Minis / Minis Bot 1.17+), open **Settings → Computers → + → Add a Custom Computer Provider** and import `provider.js` (or use the raw URL):

   ```text
   https://raw.githubusercontent.com/Kosette/liteshell-provider/main/dist/provider.js
   ```

   Or install via `minis-config`:

   ```sh
   minis-config add computerProviders '{"url":"https://raw.githubusercontent.com/Kosette/liteshell-provider/main/dist/provider.js"}'
   minis-config add computers '{"provider":"io.github.kosette.liteshell","name":"LiteShell","config":{}}'
   minis-config set computers.<id>.test true
   ```

2. Quick verification commands:

   ```sh
   echo a; echo b >&2; exit 3
   ls -la /var/minis/workspace
   apple-device --help | head -n 5
   echo '[1,2,3,4]' | jq 'add'
   ```

## Limitations & Security

- **`persistentDisk: false`**: Only `/var/minis` persists on the phone. `/tmp` and `/root` are bounded in-memory filesystems cleared when idle or restarted.
- **`background: false`**: No background daemon processes.
- **No Linux binaries or local stdio MCP**: No `apt`, `apk`, `python3`, or `git` (HTTP MCP servers still work via the phone).
- **No SSH access**: This pure local build contains zero `host.ssh` references and no `computer` field. If you also want SSH, `scp`, interactive SSH terminal, and `/remote/*`, see [`liteshell-ssh`](../liteshell-ssh).
- **Review before importing**: Like all computer providers, this file sees commands executed on it and authorized chat files. `js`/`node` is opt-in (`allowJs: false` by default) and runs in the provider's JSCore realm with full provider privileges (not a security sandbox).
