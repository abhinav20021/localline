FROM node:24-bookworm-slim

ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_PATH=/var/lib/localline/localline.sqlite

WORKDIR /app
COPY . .
RUN mkdir -p dist /var/lib/localline \
    && chown node:node dist /var/lib/localline

USER node
EXPOSE 3000
CMD ["node", "local.mjs"]
