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

# Install claude code
RUN npm install -g @anthropic-ai/claude-code

# Setup non root user to use claude
# Add to docker group so appuser can spawn the GitHub MCP server via the socket
RUN groupadd -f docker && useradd -m -G docker appuser && chown -R appuser /app && \
    mkdir /workspace && chown appuser /workspace

# Git identity required for commits made by the agent
RUN git config --system user.name "Peregrine Agent" && \
    git config --system user.email "agent@peregrine"

USER appuser

EXPOSE 9000

ENV NODE_ENV=production

CMD ["node", "dist/main"]

