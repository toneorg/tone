# Imagem da API no Fly. Construída da raiz do repo (o bundle inclui os pacotes do workspace):
#   docker build -f apps/api/Dockerfile -t tone-api .
# O build da API inclui o do Widget (apps/widget, servido em /w/).
# Adaptado de toneorg/extension@3169641:apps/server/Dockerfile.
FROM node:24-slim AS build
WORKDIR /repo
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --filter @tone/api... && pnpm --filter @tone/api build

FROM node:24-slim
WORKDIR /app
ARG VERSAO=dev
ENV NODE_ENV=production VERSAO=$VERSAO
COPY --from=build /repo/apps/api/dist ./
USER node
EXPOSE 8080
CMD ["node", "--enable-source-maps", "main.js"]
