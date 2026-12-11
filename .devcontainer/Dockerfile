FROM mcr.microsoft.com/devcontainers/javascript-node:26-bookworm

RUN npm install --global yarn@1.22.22

# Install the system libraries Playwright's Chromium and Firefox need.
# The browsers themselves are installed by `postCreateCommand`.
RUN npx --yes playwright@1.65.2 install-deps chromium firefox \
 && rm -rf /var/lib/apt/lists/*
