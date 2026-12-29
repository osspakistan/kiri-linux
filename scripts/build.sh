#!/bin/sh
# Builds dist-app/Kiri-x86_64.AppImage inside Docker (Ubuntu 24.04, so it also runs on newer systems).
# Nothing is installed on this computer.
set -e
root=$(cd "$(dirname "$0")/.." && pwd)
docker image inspect kiri-linux-build >/dev/null 2>&1 || docker build -t kiri-linux-build "$root/scripts"
mkdir -p "$root/.cache/cargo" "$root/.cache/npm" "$root/.cache/tauri"
docker run --rm -u "$(id -u):$(id -g)" -v "$root:/app" -w /app \
  -e HOME=/app/.cache -e CARGO_HOME=/app/.cache/cargo -e CARGO_TARGET_DIR=/app/.cache/target \
  -e npm_config_cache=/app/.cache/npm -e XDG_CACHE_HOME=/app/.cache \
  -e APPIMAGE_EXTRACT_AND_RUN=1 -e NO_STRIP=true kiri-linux-build sh -c '
    set -e
    npm ci --no-audit --no-fund
    npm run build
    cargo test --release --locked --manifest-path src-tauri/Cargo.toml
    npx tauri build
    mkdir -p dist-app && cp .cache/target/release/bundle/appimage/*.AppImage dist-app/Kiri-x86_64.AppImage'
