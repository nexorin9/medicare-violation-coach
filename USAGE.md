# 使用指南

## 目录

- [快速开始](#快速开始)
- [Web 界面使用](#web-界面使用)
- [CLI 工具使用](#cli-工具使用)
- [数据导入](#数据导入)
- [数据导出](#数据导出)
- [违规处理](#违规处理)
- [常见场景](#常见场景)

---

## 快速开始

### 启动服务

```bash
# 安装依赖（首次运行）
npm install

# 启动服务
npm start
```

默认配置下，服务将在 `http://localhost:3000` 启动。

### 访问界面

启动服务后，在浏览器中访问以下地址：

| 页面 | 地址 | 说明 |
|------|------|------|
| 仪表盘 | http://localhost:3000/dashboard.html | 查看整体运行状态和趋势 |
| 违章报告 | http://localhost:3000/violations.html | 查看所有违章记录 |
| 科室排名 | http://localhost:3000/rankings.html | 查看科室/医生排名 |
| 管理后台 | http://localhost:3000/admin.html | 导入数据和系统配置 |

---

## Web 界面使用

### 仪表盘 (Dashboard)

仪表盘是系统的首页，提供整体运行状况的概览。

#### 功能模块

1. **热词云**
   - 显示高频违规科室或医生
   - 点击可筛选违章报告

2. **实时流量图**
   - 显示当前违规严重程度分布
   - 等效于交通流量，红色表示高风险

3. **违章趋势图**
   - 显示近 30 天的违章趋势
   - 支持时间范围筛选

4. **运行状态**
   - 显示当前检查的科室数量
   - 预警科室数量实时更新

#### 操作说明

- 页面自动刷新，每 30 秒更新数据
- 可以点击图表进行联动筛选
- 鼠标悬停在图表上可查看详细数据

### 违章报告 (Violations)

违章报告页面显示所有已识别的违规行为。

#### 筛选条件

| 过滤器 | 说明 |
|--------|------|
| 违章类型 | 按分类筛选（超支、超比例、不合规等） |
| 科室 | 按科室筛选 |
| 医生 | 按医生筛选 |
| 时间范围 | 按发生时间筛选 |
| 严重程度 | 按严重程度筛选（紧急、高、中、低） |

#### 操作

1. **查看详情**
   - 点击行或"详情"按钮
   - 查看违规的具体信息
   - 查看相关结算记录

2. **导出报告**
   - 点击"导出"按钮
   - 选择格式（CSV/JSON）
   - 下载当前筛选结果

3. **处理违章**
   - 点击"处理"按钮
   - 记录处理结果
   - 更新处理状态

#### 严重程度说明

| 图标 | 颜色 | 说明 | 处理时限 |
|------|------|------|----------|
| ![](http://cdn.icon(scary)) | 红色 | 紧急 - 立即处理 | 24 小时 |
| ![](http://cdn.icon(urgent)) | 黄色 | 高 - 尽快处理 | 72 小时 |
| ![](http://cdn.icon(warning)) | 蓝色 | 中 - 定期处理 | 7 天 |
| ![](http://cdn.icon(info)) | 绿色 | 低 - 注意 | 30 天 |

### 科室排名 (Rankings)

科室排名页面显示各部门的合规情况排名。

#### 功能

1. **科室排名**
   - 按违规次数排序
   - 按超支金额排序
   - 按违章率排序

2. **医生排名**
   - 按个人违规次数
   - 按患者投诉次数
   - 按与标准偏差程度

3. **趋势分析**
   - 违章趋势变化
   - 改善/恶化情况

#### 排名说明

| 排名 | 奖牌 | 评分范围 | 说明 |
|------|------|----------|------|
| 1 | 金牌 | 90-100 | 优秀，完全合规 |
| 2 | 银牌 | 80-89 | 良好，基本合规 |
| 3 | 铜牌 | 70-79 | 合格，需注意 |
| 4 | 黄牌 | 60-69 | 警告，需改进 |
| 5 | 红牌 | <60 | 严重警告，需整改 |

#### 操作

- 点击列标题可排序
- 点击科室名称查看详细记录
- 点击"查看"按钮查看具体违章

### 管理后台 (Admin)

管理后台用于数据导入和系统配置。

#### 功能模块

1. **数据导入**
   - 结算数据导入
   - 定额标准导入
   - 批量导入支持

2. **配置管理**
   - 科室信息配置
   - 定额参数配置
   - 系统参数配置

3. **数据管理**
   - 查看已导入文件
   - 清理历史数据
   - 数据验证

#### 导入流程

1. 点击"选择文件"按钮
2. 选择本地文件（CSV/Excel/JSON）
3. 点击"上传"按钮
4. 等待系统处理
5. 查看导入结果

---

## CLI 工具使用

CLI 工具提供命令行方式操作。

### 文件列表

```
bin/
├── load-data.js       # 数据加载工具
├── check-violations.js # 违规检测工具
├── score-driver.js    # 评分工具
└── export-report.js   # 报告导出工具
```

### load-data.js - 数据加载

加载结算数据到系统中。

**用法：**

```bash
# 加载 CSV 文件
node bin/load-data.js --file data/sample/settlements/2025-01.csv

# 加载 Excel 文件
node bin/load-data.js --file data/sample/quotas/dept-quotas.xlsx --type quotas

# 加载目录下所有文件
node bin/load-data.js --dir data/sample/settlements/

# 指定科室 ID
node bin/load-data.js --file data/sample/settlements/2025-01.csv --dept Dept_001

# 查看帮助
node bin/load-data.js --help
```

**选项：**

| 选项 | 说明 | 示例 |
|------|------|------|
| `--file` | 指定文件路径 | `--file data/sample/2025-01.csv` |
| `--dir` | 指定目录路径 | `--dir data/sample/` |
| `--type` | 数据类型（settlements/quotas） | `--type quotas` |
| `--dept` | 科室 ID | `--dept Dept_001` |
| `--format` | 文件格式（csv/excel/json） | `--format csv` |

### check-violations.js - 违规检测

检查已加载数据中的违规行为。

**用法：**

```bash
# 检查所有数据
node bin/check-violations.js

# 检查指定科室
node bin/check-violations.js --dept Dept_001

# 检查指定时间范围
node bin/check-violations.js --start 2025-01-01 --end 2025-03-31

# 输出详细报告
node bin/check-violations.js --verbose

# 查看帮助
node bin/check-violations.js --help
```

**选项：**

| 选项 | 说明 | 示例 |
|------|------|------|
| `--dept` | 科室 ID | `--dept Dept_001` |
| `--start` | 开始日期 | `--start 2025-01-01` |
| `--end` | 结束日期 | `--end 2025-03-31` |
| `--verbose` | 详细输出 | `--verbose` |
| `--format` | 输出格式 | `--format json` |

### score-driver.js - 评分工具

为科室/医生生成评分。

**用法：**

```bash
# 为指定科室评分
node bin/score-driver.js --driver-id Dept_001

# 为所有科室评分
node bin/score-driver.js --all

# 查看帮助
node bin/score-driver.js --help
```

**选项：**

| 选项 | 说明 | 示例 |
|------|------|------|
| `--driver-id` | 驾驶员 ID | `--driver-id Dept_001` |
| `--all` | 为所有驾驶员评分 | `--all` |

### export-report.js - 报告导出

导出违规报告。

**用法：**

```bash
# 导出所有违规报告
node bin/export-report.js --type violations

# 导出为 CSV
node bin/export-report.js --type violations --format csv

# 导出为 JSON
node bin/export-report.js --type violations --format json

# 导出到指定目录
node bin/export-report.js --type violations --output ./reports/

# 查看帮助
node bin/export-report.js --help
```

**选项：**

| 选项 | 说明 | 示例 |
|------|------|------|
| `--type` | 报告类型 | `--type violations` |
| `--format` | 输出格式 | `--format csv` |
| `--output` | 输出目录 | `--output ./reports/` |

---

## 数据导入

### 支持的格式

| 文件类型 | 扩展名 | 说明 |
|----------|--------|------|
| CSV | `.csv` | 逗号分隔值 |
| Excel | `.xlsx` | Excel 工作簿 |
| JSON | `.json` | JSON 格式 |

### 数据格式

#### 结算数据格式

```csv
serial_id,patient_id,dept_id,doctor_id,billing_date,item_code,item_name,item_type,quantity,unit_price,total_amount,diagnosis_code,diagnosis_name,insurance_type,pay_rate,patient_pay,insurance_pay
S001,P001,Dept_001,Dr_001,2025-01-05,I001,CT检查,检查,1,200.00,200.00,R00,头痛,医保,0.8,40.00,160.00
```

**字段说明：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| serial_id | string | 是 | 结算流水号 |
| patient_id | string | 是 | 患者 ID |
| dept_id | string | 是 | 科室 ID |
| doctor_id | string | 是 | 医生 ID |
| billing_date | date | 是 | 结算日期 |
| item_code | string | 是 | 项目编码 |
| item_name | string | 是 | 项目名称 |
| item_type | string | 是 | 项目类型 |
| quantity | number | 是 | 数量 |
| unit_price | number | 是 | 单价 |
| total_amount | number | 是 | 总金额 |
| diagnosis_code | string | 是 | 诊断编码 |
| diagnosis_name | string | 是 | 诊断名称 |
| insurance_type | string | 是 | 保险类型 |
| pay_rate | number | 是 | 支付比例 |
| patient_pay | number | 是 | 患者支付 |
| insurance_pay | number | 是 | 医保支付 |

#### 定额标准格式

```json
{
  "department_quotas": [
    {
      "dept_id": "Dept_001",
      "dept_name": "内科",
      "quota_type": "monthly",
      "limit_amount": 100000,
      "warning_rate": 0.8,
      "critical_rate": 0.95,
      "valid_from": "2025-01-01",
      "valid_to": "2025-12-31"
    }
  ],
  "drg_quotas": [
    {
      "drg_code": "DRG001",
      "drg_name": "肺炎",
      "limit_amount": 5000,
      "valid_from": "2025-01-01",
      "valid_to": "2025-12-31"
    }
  ],
  "item_quotas": [
    {
      "item_code": "I001",
      "item_name": "CT检查",
      "limit_quantity": 100,
      "valid_from": "2025-01-01",
      "valid_to": "2025-12-31"
    }
  ]
}
```

### 导入步骤

1. **准备数据**
   - 确保数据格式符合要求
   - 检查必填字段
   - 确保编码一致

2. **上传文件**
   - 登录管理后台
   - 选择"数据导入"
   - 选择文件

3. **验证数据**
   - 系统自动验证
   - 查看验证结果
   - 修正错误

4. **完成导入**
   - 点击"确认导入"
   - 等待处理完成
   - 查看导入统计

---

## 数据导出

### 导出类型

| 类型 | 说明 | 数据内容 |
|------|------|----------|
| violations | 违规报告 | 所有违规记录 |
| scores | 评分报告 | 科室/医生评分 |
| rankings | 排名报告 | 科室/医生排名 |
| summary | 汇总报告 | 统计汇总数据 |

### 导出格式

| 格式 | 扩展名 | 说明 |
|------|--------|------|
| CSV | `.csv` | 适合 Excel 打开 |
| JSON | `.json` | 适合程序处理 |
| Excel | `.xlsx` | 适合打印 |

### 导出操作

1. 进入对应页面（违章报告、科室排名等）
2. 应用筛选条件
3. 点击"导出"按钮
4. 选择导出格式
5. 下载文件

---

## 违规处理

### 处理流程

1. **识别违规**
   - 系统自动检测
   - 发现超标行为

2. **记录处理**
   - 查看违规详情
   - 记录处理意见
   - 更新处理状态

3. **发送通知**
   - 通知科室负责人
   - 通知相关医生
   - 记录通知情况

4. **整改验证**
   - 检查整改措施
   - 验证整改效果
   - 更新违规状态

### 处理状态

| 状态 | 说明 |
|------|------|
| pending | 待处理 |
| in_progress | 处理中 |
| resolved | 已解决 |
| escalated | 已升级 |
| ignored | 已忽略 |

---

## 常见场景

### 场景 1：月度合规检查

1. 登录系统
2. 进入"违章报告"页面
3. 设置时间范围（本月）
4. 筛选严重程度（高/紧急）
5. 导出报告
6. 提交给管理层

### 场景 2：科室排名分析

1. 进入"科室排名"页面
2. 查看综合排名
3. 分析排名靠后科室
4. 导出排名数据
5. 制定改进计划

### 场景 3：季度违规统计

1. 进入"仪表盘"
2. 查看趋势图
3. 筛选季度时间范围
4. 导出详细数据
5. 生成统计报表

### 场景 4：新科室设置

1. 进入"管理后台"
2. 配置科室信息
3. 设置定额标准
4. 导入历史数据
5. 启用检测规则

---

## 疑难解答

### 问题 1：数据导入失败

**症状：** 上传文件后显示错误

**可能原因：**
- 文件格式不正确
- 必填字段缺失
- 编码不一致

**解决方法：**
1. 检查文件格式
2. 参考示例数据
3. 查看错误详情

### 问题 2：图表不显示

**症状：** 页面加载后图表不显示

**可能原因：**
- 数据未加载
- 浏览器兼容性
- 网络问题

**解决方法：**
1. 检查控制台日志
2. 刷新页面
3. 更换浏览器

### 问题 3：排名不更新

**症状：** 排名数据长时间不变

**可能原因：**
- 数据未重新检测
- 缓存问题
- 系统故障

**解决方法：**
1. 手动触发检测
2. 清除浏览器缓存
3. 重启服务

---

## 反馈与支持

如有问题或建议，请联系系统管理员。
