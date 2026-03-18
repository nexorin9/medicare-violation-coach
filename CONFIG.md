# 配置说明

## 目录

- [环境变量](#环境变量)
- [数据目录](#数据目录)
- [配置文件](#配置文件)
- [示例配置](#示例配置)

---

## 环境变量

### 服务器配置

| 变量名 | 默认值 | 说明 | 示例 |
|--------|--------|------|------|
| `PORT` | `3000` | 服务监听端口 | `3000`, `8080` |
| `HOST` | `localhost` | 服务监听主机 | `localhost`, `0.0.0.0` |
| `NODE_ENV` | `development` | 运行环境 | `development`, `production` |

**用法：**

```bash
# 在 .env 文件中
PORT=3000
HOST=localhost
NODE_ENV=development
```

### CORS 配置

| 变量名 | 默认值 | 说明 | 示例 |
|--------|--------|------|------|
| `ALLOWED_ORIGINS` | `http://localhost:3000,http://localhost:8080` | 允许的跨域来源 | `http://localhost:3000,http://example.com` |

**用法：**

```bash
# 允许多个域名
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:8080,https://example.com
```

### 日志配置

| 变量名 | 默认值 | 说明 | 示例 |
|--------|--------|------|------|
| `LOG_LEVEL` | `info` | 日志级别 | `debug`, `info`, `warn`, `error` |
| `WRITE_LOG_FILE` | `true` | 是否写入日志文件 | `true`, `false` |

**日志级别说明：**

| 级别 | 说明 |
|------|------|
| `debug` | 调试信息（详细） |
| `info` | 一般信息（默认） |
| `warn` | 警告信息 |
| `error` | 错误信息 |

**用法：**

```bash
# 详细日志
LOG_LEVEL=debug
WRITE_LOG_FILE=true

# 简洁日志
LOG_LEVEL=warn
WRITE_LOG_FILE=false
```

### 数据目录配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `DATA_DIR` | `./data` | 数据文件目录 |
| `LOG_DIR` | `./logs` | 日志文件目录 |

**用法：**

```bash
# 自定义数据目录
DATA_DIR=/var/data/medicare
LOG_DIR=/var/log/medicare
```

### API 配置（可选）

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `API_KEY` | - | API 访问密钥 |
| `REQUIRE_API_KEY` | `false` | 是否要求 API 密钥 |

**用法：**

```bash
# 启用 API 密钥认证
REQUIRE_API_KEY=true
API_KEY=your-secret-key-here
```

---

## 数据目录

### 目录结构

```
data/
├── sample/              # 示例数据
│   ├── hospital-config.json      # 医院配置
│   ├── quotas/
│   │   ├── department-quotas.xlsx  # 科室定额
│   │   ├── drg-quotas.xlsx         # 病种定额
│   │   └── item-quotas.xlsx        # 项目定额
│   └── settlements/
│       ├── 2025-01.csv  # 2025年1月结算数据
│       ├── 2025-02.csv  # 2025年2月结算数据
│       └── 2025-03.csv  # 2025年3月结算数据
├── uploads/             # 上传的文件
│   └── temp/            # 临时文件
└── exports/             # 导出的报告
```

### 目录权限

```bash
# Linux/Mac
chmod -R 755 data/
chmod -R 755 logs/

# Windows
# 确保运行用户有读写权限
```

---

## 配置文件

### .env 文件

项目根目录下的 `.env` 文件包含环境变量。

**示例：**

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

### hospital-config.json

医院配置文件，包含医院基本信息和规则参数。

```json
{
  "hospital_name": "示例医院",
  "hospital_code": "HOSP001",
  "rules": {
    "department_quota_enabled": true,
    "drg_quota_enabled": true,
    "item_quota_enabled": true,
    "ratio_control_enabled": true
  },
  "warning_threshold": 0.8,
  "critical_threshold": 0.95
}
```

---

## 示例配置

### 开发环境配置

```env
# 服务器配置
PORT=3000
HOST=localhost

# 环境配置
NODE_ENV=development

# CORS 配置（允许本地开发）
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:8080,http://localhost:3001

# 日志配置（详细）
LOG_LEVEL=debug
WRITE_LOG_FILE=true

# 数据目录
DATA_DIR=./data
LOG_DIR=./logs
```

### 生产环境配置

```env
# 服务器配置
PORT=8080
HOST=0.0.0.0

# 环境配置
NODE_ENV=production

# CORS 配置（限制来源）
ALLOWED_ORIGINS=https://hospital.example.com,https://admin.hospital.example.com

# 日志配置（简洁，写入文件）
LOG_LEVEL=warn
WRITE_LOG_FILE=true

# 数据目录
DATA_DIR=/var/data/medicare
LOG_DIR=/var/log/medicare

# API 认证
REQUIRE_API_KEY=true
API_KEY=your-secure-api-key
```

### Docker 环境配置

```env
# 服务器配置
PORT=3000
HOST=0.0.0.0

# 环境配置
NODE_ENV=production

# CORS 配置
ALLOWED_ORIGINS=https://hospital.example.com

# 日志配置
LOG_LEVEL=info
WRITE_LOG_FILE=false

# 数据目录（挂载卷）
DATA_DIR=/app/data
LOG_DIR=/app/logs
```

---

## 高级配置

### 自定义规则

在 `data/sample/hospital-config.json` 中添加自定义规则：

```json
{
  "custom_rules": [
    {
      "rule_id": "CUSTOM001",
      "rule_name": "抗菌药物使用限制",
      "rule_type": "ratio",
      "dept_id": "Dept_001",
      "max_ratio": 0.3,
      "enabled": true
    }
  ]
}
```

### 定额参数调整

```json
{
  "quota_params": {
    "department": {
      "default_limit": 100000,
      "warning_rate": 0.8,
      "critical_rate": 0.95
    },
    "drg": {
      "default_limit": 5000,
      "warning_rate": 0.85,
      "critical_rate": 0.95
    },
    "item": {
      "default_limit": 100,
      "warning_rate": 0.8,
      "critical_rate": 0.9
    }
  }
}
```

---

## 环境变量验证

启动服务时，系统会验证必要的环境变量：

```bash
[INFO] Initializing 医保违章驾驶教练...
[WARN] Missing environment variables: API_KEY
[WARN] Using default values.
```

必要变量：
- `PORT` - 必须设置

可选变量：
- `HOST` - 未设置时使用 `localhost`
- `NODE_ENV` - 未设置时使用 `development`

---

## 配置文件格式

### JSON 格式

```json
{
  "key": "value",
  "number": 123,
  "boolean": true,
  "array": [1, 2, 3],
  "object": {
    "nested": "value"
  }
}
```

### CSV 格式

```csv
key,value
name,example
count,100
enabled,true
```

---

## 验证配置

启动服务后，查看初始化日志以验证配置：

```bash
npm start
```

期望输出：

```
[INFO] Initializing 医保违章驾驶教练...
[INFO] Data directory: C:\path\to\data
[INFO] Log directory: C:\path\to\logs
[INFO] Log file: C:\path\to\logs\server_2025-01-15.log

╔════════════════════════════════════════════════════════════╗
║  医保定额违章驾驶教练 - Web 服务已启动                       ║
╠════════════════════════════════════════════════════════════╣
║  Server: http://localhost:3000                                ║
║  Environment: development                                                   ║
╚════════════════════════════════════════════════════════════╝
```

---

## 故障排查

### 端口冲突

**症状：** `EADDRINUSE: address already in use`

**解决方法：**

1. 修改 `.env` 中的 `PORT`
2. 或终止占用端口的进程

```bash
# Windows
taskkill //F //PID <pid>

# Linux/Mac
kill -9 <pid>
```

### 权限问题

**症状：** 无法写入日志或数据文件

**解决方法：**

```bash
# Linux/Mac
chmod -R 755 data/
chmod -R 755 logs/

# Windows
# 右键属性 → 安全 → 编辑权限
```

### CORS 错误

**症状：** 浏览器控制台显示 CORS 错误

**解决方法：**

在 `.env` 中添加允许的来源：

```env
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:8080
```

---

## 环境变量参考表

| 变量 | 必需 | 类型 | 示例值 | 默认值 |
|------|------|------|--------|--------|
| `PORT` | 是 | number | `3000` | `3000` |
| `HOST` | 否 | string | `localhost` | `localhost` |
| `NODE_ENV` | 否 | string | `production` | `development` |
| `ALLOWED_ORIGINS` | 否 | string | `http://localhost:3000` | `http://localhost:3000,http://localhost:8080` |
| `LOG_LEVEL` | 否 | string | `warn` | `info` |
| `WRITE_LOG_FILE` | 否 | boolean | `false` | `true` |
| `DATA_DIR` | 否 | string | `/var/data` | `./data` |
| `LOG_DIR` | 否 | string | `/var/log` | `./logs` |
| `API_KEY` | 否 | string | `secret123` | - |
| `REQUIRE_API_KEY` | 否 | boolean | `true` | `false` |
