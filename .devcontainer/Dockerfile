FROM mcr.microsoft.com/devcontainers/javascript-node:26-bookworm

RUN npm install --global yarn@1.22.22

# Install Chrome and Firefox
RUN apt-get update && apt-get install -y --no-install-recommends chromium chromium-sandbox firefox-esr \
 && rm -rf /var/lib/apt/lists/*

COPY --chmod=0755 chromium-for-karma /usr/local/bin/chromium-for-karma
