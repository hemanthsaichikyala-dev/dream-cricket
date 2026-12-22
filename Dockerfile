FROM node:22-slim

RUN apt-get update && apt-get install -y --no-install-recommends libcurl4 ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY server/package*.json ./
RUN npm install --omit=dev

COPY server/src ./src

ENV NODE_ENV=production
ENV PORT=7860

EXPOSE 7860

CMD ["node", "src/index.js"]
