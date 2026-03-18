# Medicare Violation Coach

Treating医保 fixed-amount rules as traffic regulations, departments as drivers, generating "violations driving reports" to help hospitals avoid医保 fines.

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D16-brightgreen.svg)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/express-%5E4.18.2-brightgreen.svg)](https://expressjs.com/)

## Project Introduction

Medicare Violation Coach is an innovative hospital医保compliance management tool using a "traffic regulations" metaphor model:

- **Traffic regulations = 医保 fixed-amount rules**: Red lights, green lights, speed limits, no-entry routes, etc.
- **Drivers = Departments/doctors**: Rule-following executors
- **Violations = Over-spending/rules violations**: Running red lights (exceeding red lines), speeding (over-spending ratio), reverse driving (non-compliant operations)
- **Driving scores = Compliance score**: Points-based management, warnings → license suspension

### Core Features

- **Violation detection**: Department quotas, disease-type quotas (DRG/DIP), item quotas, ratio control detection
- **Driving scores**: Dynamic scoring system, real-time updates of department/doctor compliance status
- **Department rankings**: Violation counts, over-spending amounts, fine risk rankings
- **Data import/export**: CSV/Excel data loading and report export
- **Web visualization**: Dashboard, violation reports, rankings dashboard

### Technical Highlights

- 🚀 Fast deployment: Pure Node.js implementation, no external dependencies
- 📊 Real-time visualization: Data dashboard based on ECharts
- 📁 Flexible import: Support for multiple formats (CSV/Excel/JSON)
- 🔒 Secure control: CORS configuration, API key authentication (optional)
- 📝 Comprehensive logging: Request logs, error logs, file logs
- 📈 Trend analysis: Violation trends, score changes, department rankings

## Documentation

| Document | Description |
|----------|-------------|
| [Installation Guide](INSTALL_EN.md) | System requirements, installation steps, Docker deployment |
| [Usage Guide](USAGE_EN.md) | Web interface usage, CLI tools, common scenarios |
| [Configuration Guide](CONFIG_EN.md) | Environment variables, directory structure, example configurations |
| [API Documentation](API_EN.md) | RESTful API, error codes, SDK examples |
| [Example Data](EXAMPLES_EN.md) | CSV/Excel/JSON examples, data validation |

## Tech Stack

- **Backend**: Node.js + Express
- **Frontend**: Vanilla JavaScript + ECharts + Ant Design
- **Data processing**: csv-parse, exceljs
- **Build tool**: npm

## Quick Start

### Install Dependencies

```bash
cd medicare-violation-coach
npm install
```

### Configure Environment Variables

```bash
cp .env.example .env
# Edit .env to fill in configuration
```

### Start Server

```bash
npm start
```

Access http://localhost:3000

### Docker Deployment

```bash
# Build image
docker build -t medicare-violation-coach .

# Run container
docker run -p 3000:3000 -v $(pwd)/data:/app/data medicare-violation-coach
```

## Project Structure

```
medicare-violation-coach/
├── src/
│   ├── server/          # Web server (routes, middleware, controllers)
│   └── utils/           # Utility functions (data parsing, validation)
├── public/              # Static files (HTML, CSS, JS)
│   ├── css/             # Stylesheets
│   └── js/              # Frontend JavaScript
├── data/                # Data files (example data, uploaded data)
│   └── sample/          # Example data package
├── logs/                # Log files
├── tmp/                 # Temporary files
├── bin/                 # CLI tool scripts
├── test/                # Unit tests
├── package.json
├── .gitignore
├── INSTALL_EN.md        # Installation Guide
├── USAGE_EN.md          # Usage Guide
├── CONFIG_EN.md         # Configuration Guide
├── API_EN.md            # API Documentation
├── EXAMPLES_EN.md       # Example Data
└── README_EN.md
```

## Usage

### CLI Tools

```bash
# Load data
node bin/load-data.js --file data/sample/settlements/2025-01.csv

# Check violations
node bin/check-violations.js

# Generate scores
node bin/score-driver.js --driver-id Dept_001

# Export report
node bin/export-report.js --type violations --format csv
```

### Web Interface

After starting the server, access:

| Page | URL | Description |
|------|-----|-------------|
| Dashboard | http://localhost:3000/dashboard.html | View overall status and trends |
| Violations Report | http://localhost:3000/violations.html | View all violation records |
| Department Rankings | http://localhost:3000/rankings.html | View department/doctor rankings |
| Admin Panel | http://localhost:3000/admin.html | Import data and system configuration |

## API Quick Start

### Health Check

```bash
curl http://localhost:3000/api/v1/health
```

### Get Violation Report

```bash
curl "http://localhost:3000/api/v1/violations?page=1&page_size=20"
```

### Export Report

```bash
curl -o violations.csv "http://localhost:3000/api/v1/export/violations?format=csv"
```

## Example Data

The project provides complete example data packages:

- **Hospital configuration** (hospital-config.json)
- **Department quotas** (department-quotas.xlsx)
- **Disease-type quotas** (drg-quotas.xlsx)
- **Item quotas** (item-quotas.xlsx)
- **Settlement data** (2025-01.csv ~ 2025-03.csv)

## API Documentation

See [API_EN.md](API_EN.md) for details.

## Configuration Guide

See [CONFIG_EN.md](CONFIG_EN.md) for details.

## FAQ

See [INSTALL_EN.md](INSTALL_EN.md#faq) for details.

## Runtime Environment

- Node.js 16.x or higher
- npm 8.x or higher
- At least 512MB available memory
- Disk space: approximately 100MB

## License

MIT License - see [LICENSE](LICENSE) file.

---

## Support the Author

If you find this project helpful, please consider supporting!

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Cryptocurrency | Address |
|----------------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
