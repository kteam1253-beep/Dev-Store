FROM node:20-alpine AS deps
WORKDIR /app
ENV NODE_ENV=development
RUN apk add --no-cache openssl
COPY package*.json ./
COPY server/package.json server/package.json
COPY client/package.json client/package.json
RUN npm ci --include=dev --workspaces --include-workspace-root

FROM node:20-alpine AS builder
WORKDIR /app
ENV NODE_ENV=development
RUN apk add --no-cache openssl
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/client/node_modules ./client/node_modules
COPY . .
RUN npm run prisma:generate
RUN test -x client/node_modules/.bin/vite
RUN npm run build -w client

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache openssl
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/server ./server
COPY --from=builder /app/client/dist ./client/dist
RUN node -e "import('express').then(() => import('@prisma/client')).then(() => console.log('Runtime dependencies available'))"
EXPOSE 4000
CMD ["sh", "-c", "npm run prisma:migrate -w server && node server/src/index.js"]
