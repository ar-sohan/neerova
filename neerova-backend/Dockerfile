# Neerova API container (Week 15). Two stages: the first compiles TypeScript with dev tools, the second
# contains only Node, the compiled JavaScript and runtime packages, so the image is small and has no
# compiler or test files in it.
#
#   docker build -t neerova-api ./neerova-backend
#   docker compose up        (from the repository root: API + PostgreSQL + Redis + MQTT broker)

# ---- stage 1: build ------------------------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
COPY test ./test
RUN npx tsc

# ---- stage 2: run --------------------------------------------------------------------------------
FROM node:22-alpine AS run
ENV NODE_ENV=production PORT=3000
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist/src ./dist/src
# Never run as root inside the container: the official image ships an unprivileged "node" user.
USER node
EXPOSE 3000
# Docker marks the container unhealthy if /health stops answering.
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Run node directly (not npm) so SIGTERM reaches our graceful-shutdown handler in main.ts.
CMD ["node", "dist/src/main.js"]
