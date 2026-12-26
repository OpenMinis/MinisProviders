# MicroTerm for Minis (unofficial)

**Type:** computer provider · **`static id`:** `io.github.xwl2256-commits.microterm-for-minis` · **Maintained at:** https://github.com/xwl2256-commits/microterm-for-minis

## What it shows

How a computer provider can run a whole Linux machine on the phone with no server. The file starts Alpine Linux (arm64) in an emulator inside a browser page that Minis hosts, and then gives each chat command its own stdout, stderr and exit code.

It demonstrates these provider features together:

- `static browser = true`, with `host.browser.open` hosting the emulator page;
- `phoneFiles`, `phoneCommands` and `phoneNetwork`, so the guest can use the chat's `/var/minis` folder, run the phone's `apple-*` and `minis-*` commands, and reach the network through the phone;
- `connect`, `exec`, `terminal`, `describe`, `stats` and `static mcp`, with `stop` and `persistentDisk` declared as capabilities (the app pauses the page when idle);
- an emulator package that the file downloads from a configurable address and checks against a SHA-256 manifest.

## Provenance and licensing

This provider adapts [MicroTerm](https://trylle.com/xlab/microterm) and [TinyARM](https://trylle.com/xlab/tinyarm) by xlab (Apache-2.0). It is an independent adaptation, not an official release of either project, and it is not endorsed by their authors. `provider.js` here is the same file as in the maintained repository; its header names both upstream projects.

The emulator binaries, guest root file system, third-party license texts, changes to upstream files, and the corresponding source for GPL and LGPL components are in the repository above, not in this one. Start with its `licenses/NOTICE.md`, `sources/README.md` and `v1.0.0` release. Third-party components keep their own licenses.

## Use it

1. In a compatible iOS build of Minis, open **Settings → Computers → + → Add a Custom Computer Provider** and import:

   ```text
   https://raw.githubusercontent.com/xwl2256-commits/microterm-for-minis/main/provider.js
   ```

2. Add a computer that uses it. **Turn on Phone Network for that computer before the first command**. It is off by default, and first setup installs bash and curl through it.
3. Run `cat /etc/alpine-release`. Add tools with `apk add python3 nodejs git`.

## Notes

- First start fetches about 14 MB from the maintained repository, then Alpine's minirootfs and packages from Alpine or a configured mirror. Use Wi-Fi.
- It is an emulated machine with up to 1 GB of memory. It is slower than real hardware, and large builds can take minutes.
- A computer provider can see every command and use the permissions you grant. Review the file before importing, and only change the source addresses to places you trust.
- Deleting the computer deletes its disk and everything installed on it.
- Public iOS beta build 30 has not been verified. Use a development build of Minis that includes custom computer providers.
