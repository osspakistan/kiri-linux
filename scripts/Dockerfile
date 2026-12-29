FROM ubuntu:24.04
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl wget file xz-utils build-essential pkg-config patchelf desktop-file-utils xdg-utils \
    libwebkit2gtk-4.1-dev libgtk-3-dev librsvg2-dev libssl-dev libayatana-appindicator3-dev \
    git openssh-client xvfb xauth dbus-x11 imagemagick x11-apps xdotool squashfs-tools zsync
ENV RUSTUP_HOME=/opt/rustup CARGO_HOME=/opt/cargo PATH=/opt/cargo/bin:/opt/node/bin:$PATH
RUN curl -fsSL https://sh.rustup.rs | sh -s -- -y --profile minimal
RUN curl -fsSL https://nodejs.org/dist/v22.14.0/node-v22.14.0-linux-x64.tar.xz | tar -xJ -C /opt && mv /opt/node-v22.14.0-linux-x64 /opt/node
RUN chmod -R a+rwX /opt/rustup /opt/cargo
