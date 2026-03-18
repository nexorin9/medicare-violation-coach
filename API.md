# API 文档

## 目录

- [API 概述](#api-概述)
- [认证](#认证)
- [通用响应格式](#通用响应格式)
- [错误码](#错误码)
- [API 端点](#api-端点)

---

## API 概述

医保违章驾驶教练提供 RESTful API，用于：

- 获取违章报告
- 获取科室排名
- 获取驾驶评分
- 导入数据
- 导出数据

### 基本信息

- **Base URL**: `http://localhost:3000`
- **API Version**: v1
- **API Base Path**: `/api/v1`
- **Content Type**: `application/json`

### 版本历史

| 版本 | 状态 | 说明 |
|------|------|------|
| v1 | 当前 | 主要 API 版本 |

---

## 认证

### API 密钥认证（可选）

如果启用了 API 密钥认证，在请求头中添加：

```
X-API-Key: your-api-key
```

或者在 URL 参数中：

```
GET /api/v1/violations?api_key=your-api-key
```

### JWT 认证（可选）

如果启用了 JWT 认证，在请求头中添加：

```
Authorization: Bearer your-jwt-token
```

---

## 通用响应格式

### 成功响应

```json
{
  "success": true,
  "data": {},
  "timestamp": "2025-01-15T12:00:00.000Z",
  "request_id": "550e8400-e29b-41d4-a716-446655440000"
}
```

### 错误响应

```json
{
  "success": false,
  "error": "Error message",
  "request_id": "550e8400-e29b-41d4-a716-446655440000",
  "stack": "Error stack trace (development only)"
}
```

### 分页响应

```json
{
  "success": true,
  "data": [],
  "pagination": {
    "page": 1,
    "page_size": 20,
    "total": 100,
    "total_pages": 5
  }
}
```

---

## 错误码

| 状态码 | 错误码 | 说明 |
|--------|--------|------|
| 400 | BAD_REQUEST | 请求参数错误 |
| 401 | UNAUTHORIZED | 未授权 |
| 403 | FORBIDDEN | 禁止访问 |
| 404 | NOT_FOUND | 资源不存在 |
| 429 | TOO_MANY_REQUESTS | 请求过多 |
| 500 | INTERNAL_SERVER_ERROR | 服务器内部错误 |
| 503 | SERVICE_UNAVAILABLE | 服务不可用 |

### 详细错误说明

| 错误码 | HTTP 状态 | 说明 |
|--------|-----------|------|
| `INVALID_PARAMETER` | 400 | 参数格式或值无效 |
| `VALIDATION_ERROR` | 400 | 数据验证失败 |
| `FILE_UPLOAD_FAILED` | 400 | 文件上传失败 |
| `UNAUTHORIZED` | 401 | 未提供有效的认证信息 |
| `FORBIDDEN` | 403 | 无权限访问此资源 |
| `NOT_FOUND` | 404 | 请求的资源不存在 |
| `METHOD_NOT_ALLOWED` | 405 | 请求方法不支持 |
| `CONTENT_TYPE_ERROR` | 415 | 不支持的 Content-Type |
| `RATE_LIMIT_EXCEEDED` | 429 | 请求频率超出限制 |
| `INTERNAL_ERROR` | 500 | 服务器内部错误 |
| `SERVICE_UNAVAILABLE` | 503 | 服务暂时不可用 |

---

## API 端点

---

### 健康检查

#### GET `/health`

检查服务健康状态。

**响应：**

```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": "2025-01-15T12:00:00.000Z",
    "uptime": 3600.5,
    "memory": {
      "rss": 52428800,
      "heapTotal": 31457280,
      "heapUsed": 15728640,
      "external": 102400
    }
  }
}
```

---

### API v1 端点

---

#### 违章报告

##### GET `/api/v1/violations`

获取违章报告列表。

**Query Parameters:**

| 参数 | 类型 | 必填 | 说明 | 示例 |
|------|------|------|------|------|
| page | integer | 否 | 页码 | `1` |
| page_size | integer | 否 | 每页数量 | `20` |
| severity | string | 否 | 严重程度 | `critical,high` |
| type | string | 否 | 违章类型 | `department_quota_exceeded` |
| dept_id | string | 否 | 科室 ID | `Dept_001` |
| doctor_id | string | 否 | 医生 ID | `Dr_001` |
| start_date | string | 否 | 开始日期 | `2025-01-01` |
| end_date | string | 否 | 结束日期 | `2025-01-31` |

**响应：**

```json
{
  "success": true,
  "data": [
    {
      "violation_id": "V001",
      "type": "department_quota_exceeded",
      "severity": "critical",
      "dept_id": "Dept_005",
      "dept_name": "心内科",
      "doctor_id": "Dr_005",
      "doctor_name": "赵医生",
      "period": "2025-01",
      "limit_amount": 200000,
      "used_amount": 192000,
      "exceed_amount": 192000,
      "exceed_rate": 0.96,
      "violation_date": "2025-01-14",
      "description": "心内科1月份定额使用率达到96%",
      "status": "pending",
      "created_at": "2025-01-14T23:59:59.999Z"
    }
  ],
  "pagination": {
    "page": 1,
    "page_size": 20,
    "total": 1,
    "total_pages": 1
  }
}
```

##### GET `/api/v1/violations/:id`

获取单个违章报告详情。

**Path Parameters:**

| 参数 | 类型 | 说明 | 示例 |
|------|------|------|------|
| id | string | 违章 ID | `V001` |

**响应：**

```json
{
  "success": true,
  "data": {
    "violation_id": "V001",
    "type": "department_quota_exceeded",
    "severity": "critical",
    "dept_id": "Dept_005",
    "dept_name": "心内科",
    "doctor_id": "Dr_005",
    "doctor_name": "赵医生",
    "period": "2025-01",
    "limit_amount": 200000,
    "used_amount": 192000,
    "exceed_amount": 192000,
    "exceed_rate": 0.96,
    "violation_date": "2025-01-14",
    "description": "心内科1月份定额使用率达到96%",
    "status": "pending",
    "related_settlements": [
      {
        "serial_id": "S2025010010",
        "patient_id": "P10010",
        "item_code": "I008",
        "item_name": "心脏支架",
        "total_amount": 20000
      }
    ],
    "created_at": "2025-01-14T23:59:59.999Z",
    "updated_at": "2025-01-14T23:59:59.999Z"
  }
}
```

##### POST `/api/v1/violations/export`

导出违章报告。

**Request Body:**

```json
{
  "format": "csv",
  "filters": {
    "severity": ["critical", "high"],
    "start_date": "2025-01-01",
    "end_date": "2025-01-31"
  }
}
```

**Response Headers:**

```
Content-Type: text/csv
Content-Disposition: attachment; filename="violations_2025-01-15.csv"
```

---

#### 科室排名

##### GET `/api/v1/rankings/departments`

获取科室排名列表。

**Query Parameters:**

| 参数 | 类型 | 必填 | 说明 | 示例 |
|------|------|------|------|------|
| sort_by | string | 否 | 排序字段 | `violation_count` |
| sort_order | string | 否 | 排序方向 | `desc` |
| page | integer | 否 | 页码 | `1` |
| page_size | integer | 否 | 每页数量 | `20` |

**排序字段：**

- `violation_count` - 违章次数
- `exceed_amount` - 超支金额
- `violation_rate` - 违章率
- `score` - 评分

**响应：**

```json
{
  "success": true,
  "data": [
    {
      "rank": 1,
      "dept_id": "Dept_001",
      "dept_name": "内科",
      "violation_count": 2,
      "exceed_amount": 5000,
      "violation_rate": 0.05,
      "score": 95,
      "status": "normal",
      "last_check_date": "2025-01-15"
    },
    {
      "rank": 2,
      "dept_id": "Dept_005",
      "dept_name": "心内科",
      "violation_count": 5,
      "exceed_amount": 192000,
      "violation_rate": 0.96,
      "score": 60,
      "status": "critical",
      "last_check_date": "2025-01-15"
    }
  ],
  "pagination": {
    "page": 1,
    "page_size": 20,
    "total": 5,
    "total_pages": 1
  }
}
```

##### GET `/api/v1/rankings/doctors`

获取医生排名列表。

**Query Parameters:**

| 参数 | 类型 | 必填 | 说明 | 示例 |
|------|------|------|------|------|
| dept_id | string | 否 | 科室 ID | `Dept_001` |
| sort_by | string | 否 | 排序字段 | `violation_count` |
| sort_order | string | 否 | 排序方向 | `desc` |

**响应：**

```json
{
  "success": true,
  "data": [
    {
      "rank": 1,
      "doctor_id": "Dr_001",
      "doctor_name": "张医生",
      "dept_id": "Dept_001",
      "dept_name": "内科",
      "violation_count": 0,
      "score": 100,
      "status": "excellent"
    },
    {
      "rank": 2,
      "doctor_id": "Dr_005",
      "doctor_name": "赵医生",
      "dept_id": "Dept_005",
      "dept_name": "心内科",
      "violation_count": 5,
      "score": 60,
      "status": "critical"
    }
  ]
}
```

##### GET `/api/v1/rankings/trends`

获取排名趋势分析。

**Query Parameters:**

| 参数 | 类型 | 必填 | 说明 | 示例 |
|------|------|------|------|------|
| dept_id | string | 否 | 科室 ID | `Dept_001` |
| start_date | string | 否 | 开始日期 | `2025-01-01` |
| end_date | string | 否 | 结束日期 | `2025-01-31` |

**响应：**

```json
{
  "success": true,
  "data": [
    {
      "date": "2025-01-01",
      "dept_id": "Dept_001",
      "violation_count": 0,
      "exceed_amount": 0,
      "score": 100
    },
    {
      "date": "2025-01-02",
      "dept_id": "Dept_001",
      "violation_count": 1,
      "exceed_amount": 5000,
      "score": 95
    }
  ]
}
```

---

#### 驾驶评分

##### GET `/api/v1/scores`

获取评分列表。

**Query Parameters:**

| 参数 | 类型 | 必填 | 说明 | 示例 |
|------|------|------|------|------|
| status | string | 否 | 状态 | `warning,critical` |
| dept_id | string | 否 | 科室 ID | `Dept_001` |

**响应：**

```json
{
  "success": true,
  "data": [
    {
      "driver_id": "Dept_001",
      "driver_name": "内科",
      "driver_type": "department",
      "score": 95,
      "status": "normal",
      "violation_count": 2,
      "last_check_date": "2025-01-15",
      "score_history": [
        {"date": "2025-01-01", "score": 98},
        {"date": "2025-01-02", "score": 95}
      ]
    }
  ]
}
```

##### GET `/api/v1/scores/status`

获取评分状态统计。

**响应：**

```json
{
  "success": true,
  "data": {
    "total_drivers": 100,
    "by_status": {
      "excellent": 40,
      "good": 30,
      "normal": 20,
      "warning": 6,
      "critical": 4
    },
    "average_score": 85.5
  }
}
```

##### GET `/api/v1/scores/:driverId`

获取指定驾驶员的评分详情。

**Path Parameters:**

| 参数 | 类型 | 说明 | 示例 |
|------|------|------|------|
| driverId | string | 驾驶员 ID | `Dept_001` |

**响应：**

```json
{
  "success": true,
  "data": {
    "driver_id": "Dept_001",
    "driver_name": "内科",
    "driver_type": "department",
    "score": 95,
    "status": "normal",
    "violation_count": 2,
    "score_details": {
      "quota_compliance": 90,
      "ratio_compliance": 95,
      "item_usage": 98
    },
    "score_history": [
      {"date": "2025-01-01", "score": 98, "change": 0},
      {"date": "2025-01-02", "score": 95, "change": -3}
    ],
    "last_check_date": "2025-01-15"
  }
}
```

---

#### 数据导入

##### POST `/api/v1/import/settlement`

导入结算数据。

**Request Headers:**

```
Content-Type: multipart/form-data
```

**Request Body (form-data):**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| file | file | 是 | 结算数据文件（CSV/Excel/JSON） |
| dept_id | string | 否 | 科室 ID |
| period | string | 否 | 期间（如 2025-01） |

**响应：**

```json
{
  "success": true,
  "data": {
    "import_id": "IMP20250115001",
    "filename": "settlements_2025-01.csv",
    "total_records": 1000,
    "imported_records": 998,
    "failed_records": 2,
    "errors": [
      {"row": 10, "error": "Invalid department ID"},
      {"row": 25, "error": "Invalid date format"}
    ],
    "imported_at": "2025-01-15T12:00:00.000Z"
  }
}
```

##### POST `/api/v1/import/quotas`

导入定额数据。

**Request Headers:**

```
Content-Type: multipart/form-data
```

**Request Body (form-data):**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| file | file | 是 | 定额数据文件（Excel/JSON） |
| quota_type | string | 是 | 定额类型（department/drg/item） |

**响应：**

```json
{
  "success": true,
  "data": {
    "import_id": "IMP20250115002",
    "filename": "quotas_2025.xlsx",
    "quota_type": "department",
    "imported_records": 5,
    "imported_at": "2025-01-15T12:00:00.000Z"
  }
}
```

---

#### 数据导出

##### GET `/api/v1/export/violations`

导出违章报告。

**Query Parameters:**

| 参数 | 类型 | 必填 | 说明 | 示例 |
|------|------|------|------|------|
| format | string | 否 | 输出格式 | `csv,json` |
| filters | string | 否 | 筛选条件（JSON） | `{"severity":"critical"}` |

**响应（CSV）：**

```
Content-Type: text/csv
Content-Disposition: attachment; filename="violations_2025-01-15.csv"

violation_id,type,severity,dept_id,dept_name,doctor_id,doctor_name,period,limit_amount,used_amount,exceed_amount,exceed_rate,violation_date,description,status
V001,department_quota_exceeded,critical,Dept_005,心内科,Dr_005,赵医生,2025-01,200000,192000,192000,0.96,2025-01-14,超额96%,pending
```

##### GET `/api/v1/export/scores`

导出评分报告。

**响应（示例）：**

```json
{
  "success": true,
  "data": {
    "filename": "scores_2025-01-15.csv",
    "content": "driver_id,driver_name,driver_type,score,status,violation_count\nDept_001,内科,department,95,normal,2\n"
  }
}
```

##### GET `/api/v1/export/rankings`

导出排名报告。

**Query Parameters:**

| 参数 | 类型 | 必填 | 说明 | 示例 |
|------|------|------|------|------|
| format | string | 否 | 输出格式 | `csv,json` |
| type | string | 否 | 排名类型 | `department,doctor` |

---

#### 统汇总

##### GET `/api/v1/summary`

获取统计汇总。

**响应：**

```json
{
  "success": true,
  "data": {
    "total_settlements": 10000,
    "total_settlement_amount": 5000000,
    "total_violations": 25,
    "critical_violations": 5,
    "high_violations": 10,
    "medium_violations": 8,
    "low_violations": 2,
    "total_dept_count": 100,
    "violated_dept_count": 15,
    "average_score": 85.5,
    "generated_at": "2025-01-15T12:00:00.000Z"
  }
}
```

---

### API v2（预留）

预留的 API v2 端点，当前未实现。

---

## SDK 示例

### JavaScript/Node.js

```javascript
const axios = require('axios');

const API_BASE_URL = 'http://localhost:3000/api/v1';

async function getViolations() {
  try {
    const response = await axios.get(`${API_BASE_URL}/violations`, {
      params: {
        page: 1,
        page_size: 20,
        severity: 'critical,high'
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error:', error.response?.data || error.message);
  }
}

async function checkHealth() {
  try {
    const response = await axios.get(`${API_BASE_URL}/health`);
    return response.data;
  } catch (error) {
    console.error('Health check failed:', error.message);
  }
}

// 使用示例
checkHealth().then(console.log);
getViolations().then(console.log);
```

### Python

```python
import requests

API_BASE_URL = 'http://localhost:3000/api/v1'

def get_violations():
    params = {
        'page': 1,
        'page_size': 20,
        'severity': 'critical,high'
    }
    response = requests.get(f'{API_BASE_URL}/violations', params=params)
    return response.json()

def check_health():
    response = requests.get(f'{API_BASE_URL}/health')
    return response.json()

# 使用示例
print(check_health())
print(get_violations())
```

### cURL

```bash
# 健康检查
curl http://localhost:3000/api/v1/health

# 获取违章报告
curl "http://localhost:3000/api/v1/violations?page=1&page_size=20&severity=critical,high"

# 导出违章报告
curl -o violations.csv "http://localhost:3000/api/v1/export/violations?format=csv"
```

---

## Webhook（预留）

预留的 Webhook 功能，用于实时通知。

---

## 速率限制

默认速率限制：

- **窗口大小**：60 秒
- **最大请求**：100 次/分钟

**响应头：**

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 99
X-RateLimit-Reset: 1736947200
```

---

## 示例项目

### 完整的 Node.js 客户端

```javascript
const axios = require('axios');

class MedicareViolationClient {
  constructor(baseUrl = 'http://localhost:3000/api/v1', apiKey = null) {
    this.baseUrl = baseUrl;
    this.apiKey = apiKey;
    this_HEADERS = {
      'Content-Type': 'application/json'
    };
    if (apiKey) {
      this_HEADERS['X-API-Key'] = apiKey;
    }
  }

  async getViolations(params = {}) {
    return this._get('/violations', params);
  }

  async getDepartmentsRanking(params = {}) {
    return this._get('/rankings/departments', params);
  }

  async checkHealth() {
    return this._get('/health');
  }

  async _get(endpoint, params = {}) {
    try {
      const response = await axios.get(`${this.baseUrl}${endpoint}`, {
        params,
        headers: this._HEADERS
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
}

// 使用示例
const client = new MedicareViolationClient();
client.checkHealth().then(console.log);
```

---

## 更新日志

### v1.0.0 (当前)

- 首个稳定版本
- 实现所有核心 API
- 支持数据导入/导出
- 提供详细的错误处理

---

## 支持

如有问题，请查看 [USAGE.md](USAGE.md) 或 [CONFIG.md](CONFIG.md)。
