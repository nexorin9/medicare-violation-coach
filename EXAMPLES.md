# 示例数据

## 目录

- [示例数据包](#示例数据包)
- [CSV 示例](#csv-示例)
- [Excel 示例](#excel-示例)
- [JSON 示例](#json-示例)
- [数据验证](#数据验证)

---

## 示例数据包

### 数据包结构

```
data/sample/
├── hospital-config.json          # 医院配置
├── quotas/
│   ├── department-quotas.xlsx    # 科室定额
│   ├── drg-quotas.xlsx           # 病种定额
│   └── item-quotas.xlsx          # 项目定额
└── settlements/
    ├── 2025-01.csv               # 2025年1月结算数据
    ├── 2025-02.csv               # 2025年2月结算数据
    └── 2025-03.csv               # 2025年3月结算数据
```

### 下载示例数据包

示例数据位于 `data/sample/` 目录。如需重新生成，请使用以下命令：

```bash
node scripts/generate-sample-data.js
```

---

## CSV 示例

### 结算数据 CSV

**文件名：** `2025-01.csv`

```csv
serial_id,patient_id,dept_id,doctor_id,billing_date,item_code,item_name,item_type,quantity,unit_price,total_amount,diagnosis_code,diagnosis_name,insurance_type,pay_rate,patient_pay,insurance_pay
S2025010001,P10001,Dept_001,Dr_001,2025-01-05,I001,CT检查,检查,1,200.00,200.00,R00,头痛,医保,0.8,40.00,160.00
S2025010002,P10002,Dept_001,Dr_001,2025-01-06,I002,MRI检查,检查,1,800.00,800.00,R00,头痛,医保,0.8,160.00,640.00
S2025010003,P10003,Dept_002,Dr_002,2025-01-07,I003,血常规,检验,1,50.00,50.00,J06,上呼吸道感染,医保,0.8,10.00,40.00
S2025010004,P10004,Dept_002,Dr_002,2025-01-08,I004,抗生素,药品,5,120.00,600.00,J06,上呼吸道感染,医保,0.8,120.00,480.00
S2025010005,P10005,Dept_003,Dr_003,2025-01-09,I005,手术费,治疗,1,5000.00,5000.00,S62,骨折,医保,0.8,1000.00,4000.00
S2025010006,P10006,Dept_001,Dr_001,2025-01-10,I001,CT检查,检查,2,200.00,400.00,R00,头痛,医保,0.8,80.00,320.00
S2025010007,P10007,Dept_004,Dr_004,2025-01-11,I006,B超,检查,1,100.00,100.00,O26,妊娠,医保,0.8,20.00,80.00
S2025010008,P10008,Dept_004,Dr_004,2025-01-12,I006,B超,检查,5,100.00,500.00,O26,妊娠,医保,0.8,100.00,400.00
S2025010009,P10009,Dept_005,Dr_005,2025-01-13,I007,造影剂,药品,3,300.00,900.00,I21,心肌梗死,医保,0.8,180.00,720.00
S2025010010,P10010,Dept_005,Dr_005,2025-01-14,I008,心脏支架,耗材,1,20000.00,20000.00,I21,心肌梗死,医保,0.8,4000.00,16000.00
```

**字段说明：**

| 字段 | 类型 | 说明 | 示例 |
|------|------|------|------|
| `serial_id` | string | 结算流水号，必须唯一 | `S2025010001` |
| `patient_id` | string | 患者 ID | `P10001` |
| `dept_id` | string | 科室 ID（对应 hospital-config.json） | `Dept_001` |
| `doctor_id` | string | 医生 ID | `Dr_001` |
| `billing_date` | date | 结算日期，格式 YYYY-MM-DD | `2025-01-05` |
| `item_code` | string | 项目编码 | `I001` |
| `item_name` | string | 项目名称 | `CT检查` |
| `item_type` | string | 项目类型（检查/检验/药品/治疗/耗材） | `检查` |
| `quantity` | number | 数量 | `1` |
| `unit_price` | number | 单价 | `200.00` |
| `total_amount` | number | 总金额 | `200.00` |
| `diagnosis_code` | string | 诊断编码（ICD-10） | `R00` |
| `diagnosis_name` | string | 诊断名称 | `头痛` |
| `insurance_type` | string | 保险类型 | `医保` |
| `pay_rate` | number | 支付比例（0-1） | `0.8` |
| `patient_pay` | number | 患者支付金额 | `40.00` |
| `insurance_pay` | number | 医保支付金额 | `160.00` |

### 科室定额 CSV

**文件名：** `department-quotas.csv`

```csv
dept_id,dept_name,quota_type,limit_amount,warning_rate,critical_rate,valid_from,valid_to
Dept_001,内科,monthly,100000,0.8,0.95,2025-01-01,2025-12-31
Dept_002,外科,monthly,150000,0.8,0.95,2025-01-01,2025-12-31
Dept_003,妇产科,monthly,80000,0.8,0.95,2025-01-01,2025-12-31
Dept_004,儿科,monthly,60000,0.8,0.95,2025-01-01,2025-12-31
Dept_005,心内科,monthly,200000,0.8,0.95,2025-01-01,2025-12-31
```

### 项目定额 CSV

**文件名：** `item-quotas.csv`

```csv
item_code,item_name,item_type,limit_quantity,limit_amount,valid_from,valid_to
I001,CT检查,check,100,20000,2025-01-01,2025-12-31
I002,MRI检查,check,50,40000,2025-01-01,2025-12-31
I003,血常规,lab,200,10000,2025-01-01,2025-12-31
I004,抗生素,drug,500,60000,2025-01-01,2025-12-31
```

---

## Excel 示例

### 科室定额 Excel

**文件名：** `department-quotas.xlsx`

| A | B | C | D | E | F | G | H |
|---|---|---|---|---|---|---|---|
| 科室ID | 科室名称 | 定额类型 | 限额 | 警告阈值 | 紧急阈值 | 有效期从 | 有效期到 |
| Dept_001 | 内科 | monthly | 100000 | 0.8 | 0.95 | 2025-01-01 | 2025-12-31 |
| Dept_002 | 外科 | monthly | 150000 | 0.8 | 0.95 | 2025-01-01 | 2025-12-31 |
| Dept_003 | 妇产科 | monthly | 80000 | 0.8 | 0.95 | 2025-01-01 | 2025-12-31 |

### 病种定额 Excel

**文件名：** `drg-quotas.xlsx`

| A | B | C | D | E |
|---|---|---|---|---|
| DRG编码 | DRG名称 | 限额 | 有效期从 | 有效期到 |
| DRG001 | 肺炎 | 5000 | 2025-01-01 | 2025-12-31 |
| DRG002 | 心力衰竭 | 8000 | 2025-01-01 | 2025-12-31 |
| DRG003 | 心肌梗死 | 15000 | 2025-01-01 | 2025-12-31 |

---

## JSON 示例

### 医院配置

**文件名：** `hospital-config.json`

```json
{
  "hospital_name": "示例医院",
  "hospital_code": "HOSP001",
  "version": "1.0.0",
  "created_at": "2025-01-01T00:00:00.000Z",
  "updated_at": "2025-01-01T00:00:00.000Z",
  "rules": {
    "department_quota_enabled": true,
    "drg_quota_enabled": true,
    "item_quota_enabled": true,
    "ratio_control_enabled": true,
    "max_follow_up_days": 14
  },
  "warning_threshold": 0.8,
  "critical_threshold": 0.95,
  "departments": [
    {
      "dept_id": "Dept_001",
      "dept_name": "内科",
      "dept_type": "clinical",
      "parent_id": null,
      "enabled": true
    },
    {
      "dept_id": "Dept_002",
      "dept_name": "外科",
      "dept_type": "clinical",
      "parent_id": null,
      "enabled": true
    },
    {
      "dept_id": "Dept_003",
      "dept_name": "妇产科",
      "dept_type": "clinical",
      "parent_id": null,
      "enabled": true
    },
    {
      "dept_id": "Dept_004",
      "dept_name": "儿科",
      "dept_type": "clinical",
      "parent_id": null,
      "enabled": true
    },
    {
      "dept_id": "Dept_005",
      "dept_name": "心内科",
      "dept_type": "clinical",
      "parent_id": null,
      "enabled": true
    }
  ],
  "doctors": [
    {
      "doctor_id": "Dr_001",
      "doctor_name": "张医生",
      "dept_id": "Dept_001",
      "title": "主治医师",
      "enabled": true
    },
    {
      "doctor_id": "Dr_002",
      "doctor_name": "李医生",
      "dept_id": "Dept_002",
      "title": "主任医师",
      "enabled": true
    },
    {
      "doctor_id": "Dr_003",
      "doctor_name": "王医生",
      "dept_id": "Dept_003",
      "title": "副主任医师",
      "enabled": true
    }
  ],
  "drg_groups": [
    {
      "drg_code": "DRG001",
      "drg_name": "肺炎",
      "category": "呼吸系统疾病",
      "enabled": true
    },
    {
      "drg_code": "DRG002",
      "drg_name": "心力衰竭",
      "category": "心血管疾病",
      "enabled": true
    },
    {
      "drg_code": "DRG003",
      "drg_name": "心肌梗死",
      "category": "心血管疾病",
      "enabled": true
    }
  ],
  "items": [
    {
      "item_code": "I001",
      "item_name": "CT检查",
      "item_type": "check",
      "unit_price": 200,
      "enabled": true
    },
    {
      "item_code": "I002",
      "item_name": "MRI检查",
      "item_type": "check",
      "unit_price": 800,
      "enabled": true
    },
    {
      "item_code": "I003",
      "item_name": "血常规",
      "item_type": "lab",
      "unit_price": 50,
      "enabled": true
    }
  ]
}
```

### 定额配置

**文件名：** `quotas-config.json`

```json
{
  "quota_type": "monthly",
  "period": "2025-01-01",
  "departments": [
    {
      "dept_id": "Dept_001",
      "dept_name": "内科",
      "limit_amount": 100000,
      "used_amount": 75000,
      "remaining_amount": 25000,
      "warning_rate": 0.8,
      "critical_rate": 0.95,
      "status": "normal"
    },
    {
      "dept_id": "Dept_005",
      "dept_name": "心内科",
      "limit_amount": 200000,
      "used_amount": 192000,
      "remaining_amount": 8000,
      "warning_rate": 0.8,
      "critical_rate": 0.95,
      "status": "critical"
    }
  ],
  "drg_quotas": [
    {
      "drg_code": "DRG003",
      "drg_name": "心肌梗死",
      "limit_amount": 15000,
      "used_amount": 14500,
      "remaining_amount": 500,
      "warning_rate": 0.8,
      "critical_rate": 0.95,
      "status": "warning"
    }
  ],
  "item_quotas": [
    {
      "item_code": "I008",
      "item_name": "心脏支架",
      "limit_quantity": 10,
      "used_quantity": 8,
      "remaining_quantity": 2,
      "limit_amount": 200000,
      "used_amount": 160000,
      "remaining_amount": 40000,
      "status": "warning"
    }
  ]
}
```

### 违规报告

**文件名：** `violations-report.json`

```json
{
  "report_id": "VR20250115001",
  "generated_at": "2025-01-15T23:59:59.999Z",
  "period": {
    "start": "2025-01-01",
    "end": "2025-01-31"
  },
  "violations": [
    {
      "violation_id": "V001",
      "type": "department_quota_exceeded",
      "severity": "critical",
      "dept_id": "Dept_005",
      "dept_name": "心内科",
      "dept_type": "clinical",
      "doctor_id": "Dr_005",
      "doctor_name": "赵医生",
      "period": "2025-01",
      "limit_amount": 200000,
      "used_amount": 192000,
      "exceed_amount": 192000,
      "exceed_rate": 0.96,
      "violation_date": "2025-01-14",
      "related_patients": ["P10010", "P10009"],
      "related_settlements": ["S2025010010", "S2025010009"],
      "description": "心内科1月份定额使用率达到96%，超过95%紧急阈值",
      "status": "pending",
      "created_at": "2025-01-14T23:59:59.999Z"
    },
    {
      "violation_id": "V002",
      "type": "item_quota_exceeded",
      "severity": "high",
      "dept_id": "Dept_005",
      "dept_name": "心内科",
      "doctor_id": "Dr_005",
      "doctor_name": "赵医生",
      "period": "2025-01",
      "item_code": "I008",
      "item_name": "心脏支架",
      "limit_quantity": 10,
      "used_quantity": 8,
      "exceed_quantity": 8,
      "exceed_rate": 0.8,
      "violation_date": "2025-01-14",
      "related_patients": ["P10010"],
      "related_settlements": ["S2025010010"],
      "description": "心脏支架使用数量达到8个，超过80%警告阈值",
      "status": "pending",
      "created_at": "2025-01-14T23:59:59.999Z"
    },
    {
      "violation_id": "V003",
      "type": "drg_quota_exceeded",
      "severity": "medium",
      "dept_id": "Dept_002",
      "dept_name": "外科",
      "doctor_id": "Dr_002",
      "doctor_name": "李医生",
      "period": "2025-01",
      "drg_code": "DRG002",
      "drg_name": "心力衰竭",
      "limit_amount": 8000,
      "used_amount": 7200,
      "exceed_amount": 7200,
      "exceed_rate": 0.9,
      "violation_date": "2025-01-10",
      "related_patients": ["P10005"],
      "related_settlements": ["S2025010005"],
      "description": "心力衰竭DRG费用达到90%",
      "status": "pending",
      "created_at": "2025-01-10T23:59:59.999Z"
    }
  ],
  "summary": {
    "total_violations": 3,
    "by_severity": {
      "critical": 1,
      "high": 1,
      "medium": 1,
      "low": 0
    },
    "by_type": {
      "department_quota_exceeded": 1,
      "drg_quota_exceeded": 1,
      "item_quota_exceeded": 1,
      "ratio_control_violation": 0
    },
    "total_dept_affected": 2,
    "total_doctor_affected": 3,
    "total_exceed_amount": 271200
  }
}
```

---

## 数据验证

### CSV 验证规则

1. **必填字段验证**
   - `serial_id`：必须唯一，不能为空
   - `patient_id`：必须存在
   - `dept_id`：必须存在于医院配置
   - `billing_date`：必须是有效日期
   - `item_code`：必须存在于项目配置
   - `total_amount`：必须是数字

2. **数值范围验证**
   - `quantity`：大于 0
   - `unit_price`：大于等于 0
   - `total_amount`：大于等于 0
   - `pay_rate`：0 到 1 之间

3. **逻辑验证**
   - `total_amount` = `quantity` × `unit_price`
   - `insurance_pay` = `total_amount` × `pay_rate`
   - `patient_pay` = `total_amount` - `insurance_pay`

### Excel 验证规则

1. **工作表验证**
   - 第一行必须是表头
   - 列顺序必须正确
   - 数据类型必须匹配

2. **数据验证**
   - 日期格式：YYYY-MM-DD
   - 数值格式：保留两位小数
   - ID 格式：符合医院编码规则

### JSON 验证规则

1. **结构验证**
   - 必须是有效的 JSON 格式
   - 所有必填字段必须存在
   - 数据类型必须正确

2. **业务验证**
   - 日期范围必须有效
   - ID 必须存在于相关配置
   - 数值必须在合理范围内

---

## 示例数据生成脚本

使用以下脚本生成示例数据：

```javascript
// scripts/generate-sample-data.js
const fs = require('fs');
const path = require('path');

// 生成结算数据
function generateSettlements() {
  // 实现代码...
}

// 生成定额数据
function generateQuotas() {
  // 实现代码...
}

// 生成医院配置
function generateHospitalConfig() {
  // 实现代码...
}

// 运行生成
generateSettlements();
generateQuotas();
generateHospitalConfig();
```

---

## 常见数据问题

### 问题 1：CSV 编码问题

**症状：** 中文显示乱码

**解决方法：**
- 使用 UTF-8 编码保存 CSV
- Excel 打开时选择 UTF-8 编码

### 问题 2：日期格式错误

**症状：** 日期解析失败

**解决方法：**
- 使用 YYYY-MM-DD 格式
- 避免使用中文日期

### 问题 3：金额计算不一致

**症状：** `total_amount` ≠ `quantity` × `unit_price`

**解决方法：**
- 检查计算公式
- 四舍五入误差：允许 0.01 元误差

### 问题 4：ID 不存在

**症状：** 科室 ID 或医生 ID 不存在

**解决方法：**
- 检查医院配置文件
- 确保 ID 与配置文件中的 ID 匹配

---

## 数据备份

定期备份数据：

```bash
# 备份数据目录
cp -r data/ data.backup.2025-01-15/

# 导出结算数据
node bin/export-report.js --type settlements --format csv --output ./backup/
```
