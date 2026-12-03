FROM mcr.microsoft.com/devcontainers/javascript-node:22-bookworm

# Install Chrome and Firefox
RUN apt-get update && apt-get install -y --no-install-recommends chromium chromium-sandbox firefox-esr \
 && rm -rf /var/lib/apt/lists/*
