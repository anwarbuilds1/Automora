# Docker & Containerization Strategy: Automora

## 1. Multi-Stage Dockerfile Blueprint

Automora utilizes a lightweight, multi-stage Docker build targeting minimal image sizes and zero devDependencies in production.

```dockerfile
# Stage 1: Build & Prune
FROM node:20-alpine AS builder
WORKDIR /app
RUN npm install -g pnpm@12
COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile || pnpm install
COPY . .
RUN pnpm check-size
RUN pnpm build
RUN pnpm prune --prod

# Stage 2: Production Runner
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 automora && \
    adduser --system --uid 1001 automora
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
USER automora
EXPOSE 3000
CMD ["node", "dist/index.js"]
```

---

## 2. Local Development with Docker Compose

For local development, a `docker-compose.yml` provides PostgreSQL 16 and Redis:

```yaml
version: '3.8'
services:
  postgres:
    image: postgres:16-alpine
    container_name: automora-postgres
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgrespassword
      POSTGRES_DB: automora_dev
    ports:
      - '5432:5432'
    volumes:
      - pgdata:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    container_name: automora-redis
    ports:
      - '6379:6379'

volumes:
  pgdata:
```
