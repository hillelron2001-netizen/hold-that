# The agents' mail: the MCP SDK and three files
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY box.mjs server.mjs cli.mjs ./
USER node
CMD ["node", "server.mjs"]
