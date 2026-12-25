FROM node:22-bookworm-slim

ENV NODE_ENV=production
ENV PORT=10000
ENV DB_PATH=/data/chat.sqlite
WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY --chown=node:node . .
RUN mkdir -p /data && chown -R node:node /app /data

USER node
EXPOSE 10000
CMD ["npm","start"]
