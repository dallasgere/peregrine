FROM node:22-slim

RUN npm install -g @playwright/mcp && \
    npx playwright install chromium --with-deps

EXPOSE 3001

CMD ["npx", "@playwright/mcp", \
     "--port", "3001", \
     "--host", "0.0.0.0", \
     "--allowed-hosts", "*", \
     "--browser", "chromium", \
     "--headless", \
     "--no-sandbox", \
     "--isolated"]
