FROM node:22-slim

WORKDIR /app

# Copy server manifests and install production dependencies
COPY server/package*.json ./
RUN npm install --omit=dev

# Copy server source
COPY server/src ./src

ENV NODE_ENV=production
ENV PORT=7860

EXPOSE 7860

CMD ["node", "src/index.js"]
