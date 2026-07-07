# node 22 = active LTS (upstream pinned 18.18 — EOL since 2025-04, no security
# patches). npm ci over npm install: lockfile-only, no resolution, and
# --ignore-scripts keeps transitive postinstall scripts out of the build
# container. The cache mount persists npm's download cache across builds even
# when the lockfile changes.
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./

RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts

COPY . .

RUN npm run build


FROM node:22-alpine AS runner

WORKDIR /app

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

EXPOSE 3000

CMD ["node", "server.js"]
