<p align="center">
  <img src="assets/icon.png" width="96" height="96" alt="">
</p>

<h1 align="center">Kiri for Linux</h1>

<p align="center">A light text editor with notes that stay, a terminal and a preview.<br>
An unofficial Linux port of <a href="https://github.com/ErikHellman/kiri">Kiri</a> by Erik Hellman.</p>

<p align="center">
  <a href="https://github.com/osspakistan/kiri-linux/releases/latest/download/Kiri-x86_64.AppImage">
    <img src="https://img.shields.io/badge/Download-AppImage-a67c52?style=for-the-badge&logo=linux&logoColor=white" alt="Download for Linux" height="44">
  </a>
</p>

![An HTML file beside its live preview](docs/screenshots/preview.png)

> **State:** an experiment, version 0.1.0. It was built with an AI coding agent in one day.
> The features below ran in tests on a virtual screen. It has had little real use, so keep copies of important text.

## What it does

- **Notes stay.** Close the app without saving. Your untitled notes are there next time.
- **Edit** with tabs, multiple cursors, find and replace, and search in a folder.
- **Run** the current file with `F5`, in a built-in terminal.
- **Preview** HTML, Markdown, SVG, CSV and `localhost` addresses beside your code.
- **Git:** branch, changed files, change marks and blame.
- **Big logs** open read-only, with search, and follow new lines.
- **Six colour themes**, light and dark.

It is not an IDE. It has no plugins and no language server.

## Get it

1. Download the AppImage with the button above.
2. Make it executable: `chmod +x Kiri-x86_64.AppImage`
3. Run it: `./Kiri-x86_64.AppImage [file[:line] | folder]`

It is built on Ubuntu 24.04 for x86_64. Git features need `git`. `F5` uses the tools on your computer, such as `python3` or `node`.

## Keys

| Keys | Action |
|---|---|
| `Ctrl+N` / `Ctrl+O` / `Ctrl+Shift+O` | New note / open file / open folder |
| `Ctrl+S` / `Ctrl+W` | Save / close tab |
| `Ctrl+K` | Command palette |
| `Ctrl+F` / `Ctrl+Shift+F` | Find / search in folder |
| `F5` | Run or preview the file |
| ``Ctrl+` `` | Terminal |
| `Ctrl+\` | Split |

## Build

Needs [Rust](https://rustup.rs), Node 22 or newer and the [Tauri packages for Linux](https://tauri.app/start/prerequisites/).

```sh
npm ci
npm run build && npx tauri dev   # run it from source
scripts/build.sh     # release AppImage, built in Docker
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the layout of the code and [docs/RELEASING.md](docs/RELEASING.md) for releases.

## Not ported

PDF, video, audio and hex views, archives, SSH editing, Office documents, fonts, certificates, program symbols, calendar and mail previews, and Mermaid diagrams. The original Kiri for macOS has these.

## Licence

[MIT](LICENSE) or [Apache 2.0](LICENSE-APACHE). See [NOTICE](NOTICE) for credits.
