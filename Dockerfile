FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-fund --no-audit
COPY web ./web
COPY contracts ./contracts
COPY src ./src
RUN node src/build.js && mkdir -p /data && chown node:node /data
USER node
ENV REQUIRE_NETWORK=1 HOST=0.0.0.0 PORT=3000 DATA_DIR=/data DEPLOYMENT=/data/deployment.json
EXPOSE 3000
CMD ["node","src/server.js"]
