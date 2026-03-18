# 安装指南

## 系统要求

- Node.js 16.x 或更高版本
- npm 8.x 或更高版本
- 至少 512MB 可用内存
- 磁盘空间：约 100MB

## 安装步骤

### 1. 克隆或下载项目

```bash
cd medicare-violation-coach
```

### 2. 安装依赖

```bash
npm install
```

依赖项包括：
- express: Web 服务器框架
- csv-parse: CSV 文件解析
- exceljs: Excel 文件处理
- uuid: 请求 ID 生成
- dotenv: 环境变量管理

### 3. 配置环境变量

复制示例配置文件：

```bash
cp .env.example .env
```

编辑 `.env` 文件：

```env
# 服务器配置
PORT=3000
HOST=localhost

# 环境配置
NODE_ENV=development

# CORS 配置
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:8080

# 日志配置
LOG_LEVEL=info
WRITE_LOG_FILE=true

# 数据目录
DATA_DIR=./data
LOG_DIR=./logs
```

### 4. 验证安装

```bash
# 运行健康检查
npm run start &
curl http://localhost:3000/health
```

## Docker 安装（可选）

### 构建 Docker 镜像

```bash
docker build -t medicare-violation-coach .
```

### 运行容器

```bash
docker run -p 3000:3000 -v $(pwd)/data:/app/data -e PORT=3000 medicare-violation-coach
```

## 常见问题

### 1. Node.js 版本过低

检查版本：
```bash
node --version
```

建议使用 Node.js 16.x LTS 或更高版本。

### 2. 端口被占用

修改 `.env` 中的 `PORT` 配置：
```env
PORT=8080
```

### 3. 权限问题

确保项目目录有读写权限：
```bash
# Linux/Mac
chmod -R 755 medicare-violation-coach

# Windows
# 以管理员身份运行 PowerShell
```

## 下一步

安装完成后，请参考 [USAGE.md](USAGE.md) 了解如何使用本项目。
