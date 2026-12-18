FROM node:22-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# A relative URL lets one image run under any domain. Never copy deployment .env.
ENV NEXT_PUBLIC_API_URL=/api
RUN npm run build && node scripts/test-assets.mjs

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=builder --chown=node:node /app/.next/standalone ./
# Next's standalone trace can omit the platform-specific sharp and libvips binaries.
COPY --from=builder --chown=node:node /app/node_modules/@img ./node_modules/@img
RUN node -e "require('sharp')"
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
