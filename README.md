<p align="center">
  <img src="assets/icon.png" width="96" height="96" alt="">
</p>

<h1 align="center">Kiri for Linux</h1>

<h3 align="center">Why open a whole IDE just to change one line?</h3>

<p align="center">A light editor for quick edits, rough notes and small scripts. Your unsaved notes stay, and a terminal and a preview are one key away.</p>

<p align="center">
  <a href="https://github.com/osspakistan/kiri-linux/releases/latest/download/Kiri-x86_64.AppImage">
    <img src="https://img.shields.io/badge/Download-for%20Linux-a67c52?style=for-the-badge&logo=linux&logoColor=white" alt="Download for Linux" height="44">
  </a>
</p>

<p align="center">An unofficial Linux port of <a href="https://github.com/ErikHellman/kiri">Kiri</a>, Erik Hellman's editor for macOS.</p>

![An HTML file beside its live preview](docs/screenshots/preview.png)

> **This is an experiment (0.1.0).** It was built with an AI coding agent in one day. It passed tests on a virtual screen and has had little real use, so keep copies of important text.

## You just want to change one line

A config file has a wrong value. A script needs one more `echo`. Someone says something in a meeting and you need a place to type it, now.

An IDE is a lot to open for that. A plain text editor opens fast, but then you go to another window to run the script, and another to see the page.

Kiri sits between the two. Open, type, press `F5`, close. If you did not save your note, it is still there next time.

## What it does

- **Notes stay.** Close the app without saving. Untitled notes and unsaved changes come back.
- **Edit properly.** Tabs, multiple cursors, find and replace, search in a folder, and syntax colours.
- **Run the file.** `F5` runs Python, JavaScript, shell, Go, Rust, C and more in the built-in terminal, with the tools on your computer.
- **See the page.** Preview HTML, Markdown, SVG and CSV beside your code, or point the preview at a `localhost` port.
- **See what changed.** Git branch, changed files, change marks and blame.
- **Open huge logs.** Large files open read-only, with search, and new lines appear as they are written.
- **Keep your files as they are.** A save keeps the encoding and line endings.
- **Pick a look.** Six colour themes, light and dark.
- **Install one file.** An AppImage, with nothing to install first.

## What else is out there

| Tool | Good at | Where Kiri differs |
| --- | --- | --- |
| Sublime Text | Speed, and keeping unsaved tabs | Kiri has a terminal and a preview built in |
| VS Code | A full workshop for projects | Kiri is for the small job, and has no extensions |
| GNOME Text Editor | Simple editing, already installed | Kiri adds folders, Git, a terminal and previews |
| [Kiri for macOS](https://github.com/ErikHellman/kiri) | The original, with far more file types | It runs on macOS only |

This project started as a question: can an app made for macOS be rebuilt for Linux? [The story is here.](https://alwaisy.dev/blog/i-ported-kiri-to-linux/)

## A look around

| Code and Git marks | Run with F5 |
| --- | --- |
| ![A Python file with a change mark in the gutter](docs/screenshots/editor.png) | ![A shell script and its output in the terminal](docs/screenshots/terminal.png) |

| Markdown preview | CSV as a table |
| --- | --- |
| ![Markdown beside its preview](docs/screenshots/markdown.png) | ![A CSV file shown as a table with filters](docs/screenshots/table.png) |

| Notes that come back | Large logs |
| --- | --- |
| ![An untitled note restored after a restart](docs/screenshots/notes.png) | ![A log with three million lines](docs/screenshots/large-log.png) |

## Get it

1. **Download** the AppImage with the button above.
2. Open its **Properties** and allow it to **run as a program**.
3. **Double-click** it.

Or from a terminal:

```sh
chmod +x Kiri-x86_64.AppImage
./Kiri-x86_64.AppImage notes.md          # a file
./Kiri-x86_64.AppImage script.py:42      # a file at a line
./Kiri-x86_64.AppImage ~/project         # a folder
```

It is built on Ubuntu 24.04 for x86_64. Git features need `git` installed. [Checksums](https://github.com/osspakistan/kiri-linux/releases/latest/download/SHA256SUMS) come with the release.

## Shortcuts

| Keys | Action |
| --- | --- |
| `Ctrl+N` / `Ctrl+O` / `Ctrl+Shift+O` | New note / open file / open folder |
| `Ctrl+S` / `Ctrl+Shift+S` | Save / save as |
| `Ctrl+W` / `Ctrl+Shift+T` | Close tab / reopen it |
| `Ctrl+K` | Command palette. `>` for commands, `:` for a line |
| `Ctrl+F` / `Ctrl+Shift+F` | Find and replace / search in folder |
| `Ctrl+D` | Select the next match |
| `F5` | Run or preview the file |
| ``Ctrl+` `` | Terminal |
| `Ctrl+\` / `Ctrl+Alt+P` | Split / preview to the side |
| `Ctrl+Shift+B` | Git blame |
| `Ctrl+B` / `Ctrl+,` | Sidebar / settings |

## What it is made of

| Part | What we use |
| --- | --- |
| App shell | [Tauri 2](https://tauri.app), with the system's WebKit |
| Backend | [Rust](https://www.rust-lang.org) |
| Interface | TypeScript, without a UI framework |
| Editor | [CodeMirror 6](https://codemirror.net) |
| Terminal | [xterm.js](https://xtermjs.org) and portable-pty |
| Markdown | [Comrak](https://github.com/kivikakk/comrak) |
| Packaging | AppImage, built in Docker |

## How it fits together

```
   you type or click
          │
   interface (src/)          tabs, editor, preview, terminal panel
          │  invoke
   backend (src-tauri/)      files, search, large logs, Git, shell, session
          │
      your disk
```

```
kiri-linux/
├── src/                  Interface
│   ├── editor/               CodeMirror setup, gutters, languages
│   ├── viewers/              Large files and images
│   ├── preview/              Markdown, HTML, localhost, CSV
│   ├── ui/                   Top bar, sidebar, palette, settings
│   ├── commands/             Commands, keys, F5
│   ├── terminal/             Terminal panel
│   └── styles/               Look
├── src-tauri/src/        Backend
│   ├── text.rs               Open and save, encodings
│   ├── large.rs              Memory-mapped large files
│   ├── folder.rs             Folders and search
│   ├── git.rs                Status and blame
│   ├── session.rs            Notes and tabs across restarts
│   ├── term.rs               Shell
│   └── preview.rs            Serves previewed pages
├── scripts/              Release build in Docker
└── docs/                 Architecture, releasing, screenshots
```

**Three rules behind it**

1. Your unsaved text is written to the session file, never over your file.
2. A previewed page is sandboxed and cannot reach your files through the app.
3. The interface never touches the disk. It asks the backend.

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run it from source

You need [Rust](https://rustup.rs) and Node 22 or newer. On Ubuntu or Debian:

```sh
sudo apt install build-essential libwebkit2gtk-4.1-dev libgtk-3-dev librsvg2-dev libssl-dev libayatana-appindicator3-dev

git clone https://github.com/osspakistan/kiri-linux
cd kiri-linux
npm ci
npm run build && npx tauri dev
```

The first build takes a while.

## Check your changes

```sh
npm run build                    # type check and bundle
cd src-tauri && cargo test       # backend tests
```

To build the AppImage, with Docker:

```sh
scripts/build.sh
```

Releases are described in [docs/RELEASING.md](docs/RELEASING.md).

## What it cannot do yet

| Gap | For now |
| --- | --- |
| One terminal only | Use `tmux` inside it |
| No `kiri -w` for Git commit messages | Keep your current `EDITOR` |
| No plugins or language server | Use an IDE for that |
| No PDF, video, audio, hex or archive views | Your system has apps for these |
| No SSH file editing | Run `ssh` in the terminal |
| Office files, fonts, certificates, mail, calendar, Mermaid | The macOS original has these |
| No auto-update | Download the new release |
| Not yet tried much on a real Wayland desktop | Please report what breaks |

Kiri for Linux is made for Linux only.

## Credits and licence

The design, themes, icon and many ideas come from [Kiri](https://github.com/ErikHellman/kiri) by Erik Hellman. This project is not made or supported by its authors. See [NOTICE](NOTICE).

[MIT](LICENSE) or [Apache 2.0](LICENSE-APACHE). Made by [OSS Pakistan](https://github.com/osspakistan).
