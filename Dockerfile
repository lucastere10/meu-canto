FROM oven/bun:1.4.5-slim AS construcao
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build && bun scripts/compactar.ts

# O build já leva as bibliotecas do servidor: aqui não há node_modules.
FROM oven/bun:1.4.5-slim
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080
COPY --from=construcao /app/dist ./dist
COPY servidor.ts ./
USER bun
EXPOSE 8080
# O arquivo vem do Secret Manager, montado pelo Cloud Run.
CMD ["bun", "--env-file=/secrets/meucanto.env", "servidor.ts"]
