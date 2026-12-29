# Architecture

A Tauri 2 app. The Rust backend does all work on the disk. The interface in the web view only shows it, and calls the backend with `invoke`.

```
src/                    interface (TypeScript)
  main.ts               start-up and window events
  state.ts  types.ts    shared state and types
  files.ts              open, save, close, reload
  session.ts            keeps tabs and unsaved notes
  panes.ts              the one or two sides of the editor
  editor/               CodeMirror setup, gutters, languages
  viewers/              large files and images
  preview/              Markdown, HTML, localhost and CSV table
  ui/                   top bar, sidebar, palette, dialogs, settings
  commands/             commands, key bindings, F5
  terminal/             the terminal panel
  styles/  themes.json  look
src-tauri/src/          backend (Rust)
  text.rs               encodings, line endings, open and save
  folder.rs             folder listing and search
  large.rs              memory-mapped large files
  git.rs                status, committed text, blame
  session.rs            the session file
  term.rs               the shell on a pseudo-terminal
  preview.rs            serves previewed HTML files
  markdown.rs  cli.rs   Markdown to HTML, command line
```

## Rules that keep it safe

- A previewed HTML page runs in a sandboxed frame with its own origin. It cannot call the backend.
- `preview.rs` serves only the folders of files that you previewed.
- The terminal removes the AppImage's library paths before it starts your shell.
- Markdown drops raw HTML.
