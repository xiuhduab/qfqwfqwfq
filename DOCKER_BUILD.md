# Docker 构建说明

## 前提条件

在构建 Docker 镜像之前，请确保已安装 Docker：

- **Windows**: 安装 [Docker Desktop for Windows](https://www.docker.com/products/docker-desktop)
- **Linux**: 安装 Docker Engine
- **macOS**: 安装 [Docker Desktop for Mac](https://www.docker.com/products/docker-desktop)

## 构建 Docker 镜像

在项目根目录下运行以下命令：

```bash
docker build -t aiclient-2-api:latest .
```

## 运行 Docker 容器

### 基本运行

```bash
docker run -d \
  --name aiclient-2-api \
  -p 3000:3000 \
  -p 8085:8085 \
  -p 8086:8086 \
  aiclient-2-api:latest
```

### 使用环境变量配置

```bash
docker run -d \
  --name aiclient-2-api \
  -p 3000:3000 \
  -p 8085:8085 \
  -p 8086:8086 \
  -e GEMINI_OAUTH_CLIENT_ID="your-client-id" \
  -e GEMINI_OAUTH_CLIENT_SECRET="your-client-secret" \
  -e ARGS="--api-key your-api-key --port 3000" \
  aiclient-2-api:latest
```

### 挂载配置文件

```bash
docker run -d \
  --name aiclient-2-api \
  -p 3000:3000 \
  -p 8085:8085 \
  -p 8086:8086 \
  -v $(pwd)/configs:/app/configs \
  -v $(pwd)/.env:/app/.env \
  aiclient-2-api:latest
```

## 使用 Docker Compose

创建 `docker-compose.yml` 文件：

```yaml
version: '3.8'

services:
  aiclient-2-api:
    build: .
    container_name: aiclient-2-api
    ports:
      - "3000:3000"
      - "8085:8085"
      - "8086:8086"
    environment:
      - GEMINI_OAUTH_CLIENT_ID=${GEMINI_OAUTH_CLIENT_ID}
      - GEMINI_OAUTH_CLIENT_SECRET=${GEMINI_OAUTH_CLIENT_SECRET}
      - ANTIGRAVITY_OAUTH_CLIENT_ID=${ANTIGRAVITY_OAUTH_CLIENT_ID}
      - ANTIGRAVITY_OAUTH_CLIENT_SECRET=${ANTIGRAVITY_OAUTH_CLIENT_SECRET}
    volumes:
      - ./configs:/app/configs
      - ./logs:/app/logs
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "node", "healthcheck.js"]
      interval: 30s
      timeout: 3s
      retries: 3
      start_period: 5s
```

运行：

```bash
docker-compose up -d
```

## 推送到 Docker Hub（可选）

```bash
# 登录 Docker Hub
docker login

# 标记镜像
docker tag aiclient-2-api:latest your-username/aiclient-2-api:latest

# 推送镜像
docker push your-username/aiclient-2-api:latest
```

## 健康检查

容器包含健康检查功能，每 30 秒检查一次服务状态。

查看健康状态：

```bash
docker ps
docker inspect --format='{{.State.Health.Status}}' aiclient-2-api
```

## 日志查看

```bash
# 查看实时日志
docker logs -f aiclient-2-api

# 查看最近 100 行日志
docker logs --tail 100 aiclient-2-api
```

## 停止和删除容器

```bash
# 停止容器
docker stop aiclient-2-api

# 删除容器
docker rm aiclient-2-api

# 删除镜像
docker rmi aiclient-2-api:latest
```
