# ---- Build stage ----
FROM node:22-slim AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---- Runtime stage ----
# Playwright's official image ships with Chromium + all system browser deps pre-installed
FROM mcr.microsoft.com/playwright:v1.58.0-noble AS runner

WORKDIR /app

# Copy package files and install production deps only
COPY package*.json ./
RUN npm ci --omit=dev

# Copy compiled output from builder
COPY --from=builder /app/dist ./dist

# Playwright browsers are already baked into the base image.
# Install them for the specific playwright version we depend on.
RUN npx playwright install chromium

# Install claude code and the gh CLI
RUN npm install -g @anthropic-ai/claude-code && \
    curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg | dd of=/usr/share/keyrings/githubcli-archive-keyring.gpg && \
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" > /etc/apt/sources.list.d/github-cli.list && \
    apt-get update && apt-get install -y --no-install-recommends gh && \
    rm -rf /var/lib/apt/lists/*

# Setup non-root user (required for --dangerously-skip-permissions)
RUN useradd -m appuser && chown -R appuser /app && \
    mkdir /workspace && chown appuser /workspace

# Git identity required for commits made by the agent
RUN git config --system user.name "Peregrine Agent" && \
    git config --system user.email "agent@peregrine"

USER appuser

EXPOSE 9000

ENV NODE_ENV=production

CMD ["node", "dist/main"]
