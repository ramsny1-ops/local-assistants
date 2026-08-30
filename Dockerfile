FROM oven/bun:1.2.21
WORKDIR /app
COPY package.json ./
RUN bun install --production
COPY . .
ENV HOST=0.0.0.0 PORT=9367 OLLAMA_URL=http://host.docker.internal:11434 PIPER_URL=http://host.docker.internal:5000
EXPOSE 9367
CMD ["bun", "src/server.ts"]
