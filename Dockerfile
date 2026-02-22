FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/runes ./runes
COPY --from=builder /app/package.json ./
RUN npm ci --omit=dev

# Install rune globally inside container
RUN npm link

# Config & auth mount point
VOLUME /root/.rune

ENTRYPOINT ["rune"]
CMD ["--help"]
