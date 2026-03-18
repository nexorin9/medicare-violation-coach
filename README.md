# 医保违章驾驶教练 (Medicare Violation Coach)

将医保定额规则比作交通法规，科室比作驾驶员，生成"违章驾驶报告"，帮助医院避免医保罚款。

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D16-brightgreen.svg)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/express-%5E4.18.2-brightgreen.svg)](https://expressjs.com/)

## 项目介绍

医保违章驾驶教练是一个创新的医院医保合规管理工具，采用"交通法规"隐喻模型：

- **交通法规 = 医保定额规则**：红绿灯、限速、禁行路线等
- **驾驶员 = 科室/医生**：遵守规则的执行者
- **违章行为 = 超支/违规**：闯红灯（突破红线）、超速（超支比例）、逆行（不合规操作）
- **驾驶评分 = 合规.score**：积分制管理，警告→吊销执照

### 核心功能

- **违章检测**：科室定额、病种定额(DRG/DIP)、项目定额、比例控制检测
- **驾驶评分**：动态评分系统，实时更新科室/医生合规状态
- **科室排名**：违章次数、超支金额、罚款风险排名
- **数据导入/导出**：CSV/Excel 数据加载与报告导出
- **Web 可视化**：驾驶舱、违章报告、排名 Dashboard

### 技术亮点

- 🚀 快速部署：纯 Node.js 实现，无外部依赖
- 📊 实时可视化：基于 ECharts 的数据仪表盘
- 📁 灵活导入：支持 CSV/Excel/JSON 多格式
- 🔒 安全可控：CORS 配置、API 密钥认证（可选）
- 📝 完善日志：请求日志、错误日志、文件日志
- 📈 趋势分析：违规趋势、评分变化、科室排名

## 文档

| 文档 | 说明 |
|------|------|
| [安装指南](INSTALL.md) | 系统要求、安装步骤、Docker 部署 |
| [使用指南](USAGE.md) | Web 界面使用、CLI 工具、常见场景 |
| [配置说明](CONFIG.md) | 环境变量、目录结构、示例配置 |
| [API 文档](API.md) | RESTful API、错误码、SDK 示例 |
| [示例数据](EXAMPLES.md) | CSV/Excel/JSON 示例、数据验证 |

## 技术栈

- **后端**：Node.js + Express
- **前端**：原生 JavaScript + ECharts + Ant Design
- **数据处理**：csv-parse, exceljs
- **构建工具**：npm

## 快速开始

### 安装依赖

```bash
cd medicare-violation-coach
npm install
```

### 配置环境变量

```bash
cp .env.example .env
# 编辑 .env 填写配置
```

### 启动服务

```bash
npm start
```

访问 http://localhost:3000

### Docker 部署

```bash
# 构建镜像
docker build -t medicare-violation-coach .

# 运行容器
docker run -p 3000:3000 -v $(pwd)/data:/app/data medicare-violation-coach
```

## 项目结构

```
medicare-violation-coach/
├── src/
│   ├── server/          # Web 服务（路由、中间件、控制器）
│   └── utils/           # 工具函数（数据解析、验证）
├── public/              # 静态文件（HTML、CSS、JS）
│   ├── css/             # 样式文件
│   └── js/              # 前端 JavaScript
├── data/                # 数据文件（示例数据、上传数据）
│   └── sample/          # 示例数据包
├── logs/                # 日志文件
├── tmp/                 # 临时文件
├── bin/                 # CLI 工具脚本
├── test/                # 单元测试
├── package.json
├── .gitignore
├── INSTALL.md           # 安装指南
├── USAGE.md             # 使用指南
├── CONFIG.md            # 配置说明
├── API.md               # API 文档
├── EXAMPLES.md          # 示例数据
└── README.md
```

## 使用方法

### CLI 工具

```bash
# 加载数据
node bin/load-data.js --file data/sample/settlements/2025-01.csv

# 检测违章
node bin/check-violations.js

# 生成评分
node bin/score-driver.js --driver-id Dept_001

# 导出报告
node bin/export-report.js --type violations --format csv
```

### Web 界面

启动服务后访问：

| 页面 | 地址 | 说明 |
|------|------|------|
| 仪表盘 | http://localhost:3000/dashboard.html | 查看整体运行状态和趋势 |
| 违章报告 | http://localhost:3000/violations.html | 查看所有违章记录 |
| 科室排名 | http://localhost:3000/rankings.html | 查看科室/医生排名 |
| 管理后台 | http://localhost:3000/admin.html | 导入数据和系统配置 |

## API 快速入门

### 健康检查

```bash
curl http://localhost:3000/api/v1/health
```

### 获取违章报告

```bash
curl "http://localhost:3000/api/v1/violations?page=1&page_size=20"
```

### 导出报告

```bash
curl -o violations.csv "http://localhost:3000/api/v1/export/violations?format=csv"
```

## 示例数据

项目提供完整的示例数据包：

- **医院配置** (hospital-config.json)
- **科室定额** (department-quotas.xlsx)
- **病种定额** (drg-quotas.xlsx)
- **项目定额** (item-quotas.xlsx)
- **结算数据** (2025-01.csv ~ 2025-03.csv)

## API 文档

详见 [API.md](API.md)

## 配置说明

详见 [CONFIG.md](CONFIG.md)

## 常见问题

详见 [INSTALL.md](INSTALL.md#常见问题)

## 运行环境

- Node.js 16.x 或更高版本
- npm 8.x 或更高版本
- 至少 512MB 可用内存
- 磁盘空间：约 100MB

## 许可证

MIT License - 见 [LICENSE](LICENSE) 文件

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
