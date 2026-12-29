FROM node:22-alpine
WORKDIR /app
COPY package.json server.mjs ./
COPY scripts ./scripts
COPY data ./data
COPY public ./public
ENV NODE_ENV=production
ENV PORT=8787
EXPOSE 8787
VOLUME ["/app/data"]
CMD ["node", "server.mjs"]
