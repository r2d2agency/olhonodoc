# syntax=docker/dockerfile:1

# Estágios, do mais estável ao que muda a cada commit, para o cache do Docker
# reaproveitar o máximo possível:
#   base    -> imagem Node sem nenhuma lib de sistema
#   deps    -> npm ci (só refaz quando package-lock.json muda)
#   chrome  -> Chrome do Puppeteer (só refaz quando package-lock.json muda)
#   builder -> prisma generate + next build (refaz a cada mudança de código)
#   runner  -> imagem final; é o único estágio que precisa das libs do Chrome

FROM node:22-slim AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
ENV PUPPETEER_SKIP_DOWNLOAD=true
# Cache do npm persistido entre builds pelo BuildKit (quando o servidor mantém cache).
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

# Baixar o Chrome só depende das dependências, não do código. Fica num estágio
# próprio, antes do COPY . ., para não baixar ~150 MB a cada commit.
FROM deps AS chrome
ENV PUPPETEER_CACHE_DIR=/opt/puppeteer
# O @puppeteer/browsers precisa do unzip do sistema para extrair o Chrome.
RUN apt-get update && apt-get install -y --no-install-recommends unzip ca-certificates && rm -rf /var/lib/apt/lists/*
# deps define PUPPETEER_SKIP_DOWNLOAD=true; aqui o download é justamente o objetivo.
RUN env -u PUPPETEER_SKIP_DOWNLOAD npx puppeteer browsers install chrome

FROM base AS builder
# O prisma generate detecta a versão do OpenSSL para escolher o engine certo;
# sem ele no builder, o engine gerado pode não bater com o runner.
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
ARG BUILD_ID
ENV BUILD_ID=${BUILD_ID}
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# O script build já roda "prisma generate" antes do "next build".
RUN npm run build

FROM base AS runner
# Libs de sistema que o Chrome precisa em runtime. Ficam no topo do estágio
# para que essa camada seja cacheada independentemente do código.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates fonts-liberation libasound2 libatk-bridge2.0-0 libatk1.0-0 libc6 libcairo2 libcups2 libdbus-1-3 libdrm2 libgbm1 libglib2.0-0 libgtk-3-0 libnspr4 libnss3 libpango-1.0-0 libx11-6 libx11-xcb1 libxcb1 libxcomposite1 libxdamage1 libxext6 libxfixes3 libxrandr2 xdg-utils && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV NEXT_TELEMETRY_DISABLED=1
ENV PUPPETEER_CACHE_DIR=/opt/puppeteer

COPY --from=chrome /opt/puppeteer /opt/puppeteer
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
# node_modules completo: o entrypoint usa o Prisma CLI (db push) e o tsx (seed),
# que são devDependencies e não entram no output standalone.
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/package.json ./package.json
COPY --chmod=755 docker-entrypoint.sh ./docker-entrypoint.sh

EXPOSE 3000
CMD ["./docker-entrypoint.sh"]
