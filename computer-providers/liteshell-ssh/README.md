# LiteShell SSH (Lightweight JS)

**Type:** computer provider · **`static id`:** `io.github.kosette.liteshell-ssh` · **Version:** `1.3.5` · **Maintained at:** https://github.com/Kosette/liteshell-provider

Everything in [`liteshell`](../liteshell) (pure-JSCore POSIX-subset shell, 45+ coreutils, `/var/minis` WebDAV, `apple-*`/`minis-*` phone commands, `curl`, opt-in `js`/`node`), **plus** lazy SSH execution (`ssh`), bidirectional file transfer (`scp`), an interactive SSH terminal (`terminal()`), single-RTT remote search pushdown (`find` / `rg` / GNU `grep -r`), and a hardened `/remote/*` filesystem mount — reusing an SSH computer you already saved in **Settings → Computers** (the provider never sees passwords or private keys).

## Highlights

- **Zero credential handling**: Connects exclusively via `host.ssh.connect({ computer: ctx.config.sshComputer })`.
- **Works with any remote login shell**: All remote helpers run via `/bin/sh -s` or a zero-quote/zero-backslash `/bin/sh -c` wrapper, so remote hosts using `fish`, `zsh`, `tcsh`, `bash`, or `nushell` work without changing the default shell.
- **Lazy & battery-friendly**: Zero SSH sockets are opened for local commands; existing connections are reused and closed cleanly on `suspend()` and `close()`.
- **Hardened `/remote/*` VFS**:
  - Strict POSIX symlink containment jail inside `sshRoot` (`EACCES` on escape, sentinel-safe for filenames with trailing newlines, 40-hop BSD/macOS fallback when `readlink -f` is unavailable; `rm`/`mv`/`rmdir` act on leaf symlinks rather than their targets).
  - Atomic writes via same-directory `.liteshell.tmp.<uuid>` under `umask 077` with `trap` cleanup and permission preservation (`chmod --reference` / `stat`).
  - `cp -PR` uses a zero-`grep`, fail-closed `find -P` symlink guard before overwriting existing destination directories; `find /`, `rg /`, and `du /` skip `/remote` unless explicitly targeted.
  - Active remote process-group (`-$P`) + child cleanup on Stop or `req.timeout`.
- **Single-RTT remote search**: `find /remote/...`, `rg /remote/...`, and verified GNU `grep -r /remote/...` execute in a single SSH call (`find -P`, `rg --no-follow` skipped for POSIX BRE `grep -r`, `grep -r -I`) with `8 MB` output capping, byte-safe UTF-8 line framing, `/remote/...` path rewriting, and automatic fallback to local VFS scanning for `-exec`, `--json`, `-o`/`()`, or BusyBox/BSD `grep`.
- **Interactive SSH terminal**: Opens the remote host's login shell via `conn.shell({ cols, rows, signal })` (automatically disabled when `sshReadOnly` is enabled).

## Settings (`fields`)

| Field | Key | Default | Description |
|---|---|---|---|
| **Default Working Directory** | `defaultCwd` | `/var/minis/workspace` | Initial working directory for each command. |
| **In-Memory FS Limit (MB)** | `maxMemoryMB` | `32` | Per-chat memory cap for ephemeral `/tmp` and `/root` files (1–128 MB). |
| **Allow Network by Default** | `allowFetchWithoutPhoneNetwork` | `true` | Allows `curl` and `js` `fetch()` out of the box. |
| **Allow JavaScript Execution** | `allowJs` | `false` | Disabled by default. Enables `js`/`node` with full provider JSCore privileges (automatically disabled when `sshReadOnly` is enabled). |
| **SSH Computer** | `sshComputer` | *(none)* | Select an existing SSH computer from **Settings → Computers**. |
| **Remote Root Path (/remote)** | `sshRoot` | `~` | Remote directory mapped to `/remote`. All `/remote/*` operations are jailed inside it. |
| **Read-Only Remote Mode** | `sshReadOnly` | `false` | Strict read-only mode: blocks all `/remote/*` writes/edits/moves/deletes, `scp` uploads, `ssh "<cmd>"`, `js`/`node`, and interactive terminal while allowing `/remote/*` reads, downloads, and remote search. |

## Install & Test

1. First add your remote server as a normal SSH computer in **Settings → Computers**.
2. Open **Settings → Computers → + → Add a Custom Computer Provider** and import `provider.js` (or use the raw URL):

   ```text
   https://raw.githubusercontent.com/Kosette/liteshell-provider/main/dist/provider-ssh.js
   ```

3. Add a computer using **LiteShell SSH (Lightweight JS)** and pick your saved SSH computer in **SSH Computer**, then run **Test**.
4. Quick verification commands:

   ```sh
   ssh "uname -a && pwd"
   ls -la /remote
   echo "hello" > /remote/liteshell-test.txt && sed -i "s/hello/world/" /remote/liteshell-test.txt && cat /remote/liteshell-test.txt
   scp /var/minis/workspace/sample.bin remote:sample.bin
   rg -i "world" /remote/liteshell-test.txt
   rm -f /remote/liteshell-test.txt
   ```

## Limitations & Security

- **`persistentDisk: false`**: Local `/tmp` and `/root` are ephemeral in-memory mounts; `/var/minis` persists on the phone and `/remote/*` persists on the remote SSH host.
- **`background: false`**: Local LiteShell does not run background daemons.
- **Trust boundary**: When `sshReadOnly` is enabled, all remote write and arbitrary-execution surfaces are closed (`/remote/*` writes/edits/deletes, `scp` uploads, `ssh "<cmd>"`, `js`/`node`, and `terminal()`), allowing only jailed `/remote/*` reads, downloads, and remote search. When `sshReadOnly` is off, `sshRoot` confines `/remote/*` and `scp` (while explicit `ssh "<cmd>"` runs under the remote SSH account's own permissions). `js`/`node` is disabled by default (`allowJs: false`) and runs in the provider's JSCore realm with full provider privileges (not a security sandbox).
- Because this provider declares a `computer` field, Minis prompts for confirmation on `minis-config set computers.<id>.run` as expected. If you do not need SSH, use the pure local [`liteshell`](../liteshell) edition instead.
