# Releasing

1. Set the version in `package.json`, `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json`.
2. Add the changes to `CHANGELOG.md`.
3. Run `scripts/build.sh`, and try `dist-app/Kiri-x86_64.AppImage`.
4. Commit, push and publish:

   ```sh
   gh release create v0.1.0 dist-app/Kiri-x86_64.AppImage --title "v0.1.0" --notes-file CHANGELOG.md
   ```
