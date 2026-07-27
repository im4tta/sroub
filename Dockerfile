# ---- deps & build ----
FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY . .
RUN npx prisma generate
RUN npm run build

# ---- runtime ----
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# yt-dlp needs python3 + ffmpeg for merging/audio extraction
RUN apk add --no-cache python3 py3-pip ffmpeg curl \
  && curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp \
  && chmod a+rx /usr/local/bin/yt-dlp

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

VOLUME ["/config", "/downloads"]
EXPOSE 8945

ENV DATABASE_URL="file:/config/Sroub.db"
ENV DOWNLOADS_ROOT="/downloads"
ENV PORT=8945

CMD ["sh", "-c", "npx prisma db push --schema=./prisma/schema.prisma && node server.js"]
