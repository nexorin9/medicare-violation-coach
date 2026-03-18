/**
 * 科室定额检测器单元测试
 * 使用 Node.js 内置 test runner
 */

const {
  test,
  deepEqual,
  throws,
  rejects,
  doesNotThrow
} = require('node:test');

const {
  DepartmentQuotaChecker,
  PeriodicDepartmentChecker,
  calculateDepartmentScore
} = require('../../src/engine/quota-checker');

const {
  SettlementRecord,
  QuotaStandard
} = require('../../src/engine/quota-model');

const fs = require('fs');
const path = require('path');

// 测试数据
const testSettlementRecords = [
  new SettlementRecord({
    id: 'S001', department: '内科系统', departmentName: '内科系统', doctorId: 'D001', doctorName: '张医生',
    patientId: 'P001', drgCode: 'I21', drgName: '急性心梗', settlementDate: '2025-01-05', totalAmount: 25000, drugAmount: 7500, materialAmount: 3000, checkAmount: 8000, surgeryAmount: 5000, otherAmount: 1500, insuranceAmount: 20000, selfPayAmount: 5000, diagnosis: '急性心梗', items: ['造影', '支架']
  }),
  new SettlementRecord({
    id: 'S002', department: '内科系统', departmentName: '内科系统', doctorId: 'D001', doctorName: '张医生',
    patientId: 'P002', drgCode: 'I21', drgName: '急性心梗', settlementDate: '2025-01-08', totalAmount: 28000, drugAmount: 8400, materialAmount: 3500, checkAmount: 9000, surgeryAmount: 5500, otherAmount: 2100, insuranceAmount: 22400, selfPayAmount: 5600, diagnosis: '急性心梗', items: ['造影', '支架']
  }),
  new SettlementRecord({
    id: 'S003', department: '内科系统', departmentName: '内科系统', doctorId: 'D002', doctorName: '李医生',
    patientId: 'P003', drgCode: 'I25', drgName: '慢性缺血', settlementDate: '2025-01-10', totalAmount: 15000, drugAmount: 4500, materialAmount: 2000, checkAmount: 5000, surgeryAmount: 2000, otherAmount: 1500, insuranceAmount: 12000, selfPayAmount: 3000, diagnosis: '慢性缺血', items: ['心电图', '超声']
  }),
  new SettlementRecord({
    id: 'S004', department: '外科系统', departmentName: '外科系统', doctorId: 'D003', doctorName: '王医生',
    patientId: 'P004', drgCode: 'K65', drgName: '急性腹膜炎', settlementDate: '2025-01-12', totalAmount: 35000, drugAmount: 7000, materialAmount: 8000, checkAmount: 5000, surgeryAmount: 13000, otherAmount: 2000, insuranceAmount: 28000, selfPayAmount: 7000, diagnosis: '急性腹膜炎', items: ['CT', '手术']
  }),
  new SettlementRecord({
    id: 'S005', department: '外科系统', departmentName: '外科系统', doctorId: 'D003', doctorName: '王医生',
    patientId: 'P005', drgCode: 'K80', drgName: '胆囊结石', settlementDate: '2025-01-15', totalAmount: 20000, drugAmount: 4000, materialAmount: 5000, checkAmount: 3000, surgeryAmount: 6000, otherAmount: 2000, insuranceAmount: 16000, selfPayAmount: 4000, diagnosis: '胆囊结石', items: ['超声', '手术']
  }),
  new SettlementRecord({
    id: 'S006', department: '外科系统', departmentName: '外科系统', doctorId: 'D004', doctorName: '赵医生',
    patientId: 'P006', drgCode: 'K80', drgName: '胆囊结石', settlementDate: '2025-01-18', totalAmount: 22000, drugAmount: 4400, materialAmount: 5500, checkAmount: 3500, surgeryAmount: 6500, otherAmount: 2100, insuranceAmount: 17600, selfPayAmount: 4400, diagnosis: '胆囊结石', items: ['CT', '手术']
  }),
  new SettlementRecord({
    id: 'S007', department: 'ICU', departmentName: '重症医学科', doctorId: 'D005', doctorName: '钱医生',
    patientId: 'P007', drgCode: 'R65', drgName: '严重脓毒症', settlementDate: '2025-01-20', totalAmount: 85000, drugAmount: 17000, materialAmount: 20000, checkAmount: 25000, surgeryAmount: 18000, otherAmount: 5000, insuranceAmount: 68000, selfPayAmount: 17000, diagnosis: '严重脓毒症', items: ['血培养', 'CRRT']
  }),
  new SettlementRecord({
    id: 'S008', department: 'ICU', departmentName: '重症医学科', doctorId: 'D005', doctorName: '钱医生',
    patientId: 'P008', drgCode: 'J96', drgName: '呼吸衰竭', settlementDate: '2025-01-22', totalAmount: 75000, drugAmount: 15000, materialAmount: 15000, checkAmount: 20000, surgeryAmount: 15000, otherAmount: 5000, insuranceAmount: 60000, selfPayAmount: 15000, diagnosis: '呼吸衰竭', items: ['血气', '机械通气']
  }),
  new SettlementRecord({
    id: 'S009', department: '急诊科', departmentName: '急诊医学科', doctorId: 'D006', doctorName: '孙医生',
    patientId: 'P009', drgCode: 'S06', drgName: '脑震荡', settlementDate: '2025-01-25', totalAmount: 8000, drugAmount: 2400, materialAmount: 1000, checkAmount: 3000, surgeryAmount: 1000, otherAmount: 600, insuranceAmount: 6400, selfPayAmount: 1600, diagnosis: '脑震荡', items: ['头部CT', '清创']
  }),
  new SettlementRecord({
    id: 'S010', department: '急诊科', departmentName: '急诊医学科', doctorId: 'D006', doctorName: '孙医生',
    patientId: 'P010', drgCode: 'S52', drgName: '桡骨骨折', settlementDate: '2025-01-26', totalAmount: 12000, drugAmount: 3600, materialAmount: 2000, checkAmount: 4000, surgeryAmount: 2000, otherAmount: 400, insuranceAmount: 9600, selfPayAmount: 2400, diagnosis: '桡骨骨折', items: ['X线', '复位']
  })
];

const testDepartmentQuotas = [
  new QuotaStandard({
    id: 'dept_001', type: 'department', code: '内科系统', name: '内科系统', period: 'month', limitValue: 500000, unit: '元', description: '内科系统月度费用定额', active: true
  }),
  new QuotaStandard({
    id: 'dept_002', type: 'department', code: '外科系统', name: '外科系统', period: 'quarter', limitValue: 1800000, unit: '元', description: '外科系统季度费用定额', active: true
  }),
  new QuotaStandard({
    id: 'dept_003', type: 'department', code: 'ICU', name: '重症医学科', period: 'month', limitValue: 800000, unit: '元', description: 'ICU月度费用定额', active: true
  }),
  new QuotaStandard({
    id: 'dept_004', type: 'department', code: '急诊科', name: '急诊医学科', period: 'month', limitValue: 300000, unit: '元', description: '急诊科月度费用定额', active: true
  }),
  new QuotaStandard({
    id: 'dept_005', type: 'department', code: '药剂科', name: '药剂科', period: 'month', limitValue: 150000, unit: '元', description: '药剂科月度费用定额', active: true
  })
];

// 测试套件
test('科室定额检测器 - 月度聚合', async (t) => {
  const checker = new DepartmentQuotaChecker();
  const aggregated = checker.aggregateByDepartmentAndPeriod(testSettlementRecords, 'month');

  // 验证内科系统1月聚合
  const key1 = '内科系统|2025-01';
  if (!aggregated[key1]) {
    throw new Error('Expected aggregated data for 内科系统|2025-01');
  }
  if (aggregated[key1].totalAmount !== 68000) {
    throw new Error(`Expected totalAmount 68000, got ${aggregated[key1].totalAmount}`);
  }

  // 验证ICU聚合
  const keyICU = 'ICU|2025-01';
  if (!aggregated[keyICU]) {
    throw new Error('Expected aggregated data for ICU|2025-01');
  }
  if (aggregated[keyICU].totalAmount !== 160000) {
    throw new Error(`Expected totalAmount 160000, got ${aggregated[keyICU].totalAmount}`);
  }
});

test('科室定额检测器 - 月度科室定额检测', async (t) => {
  const checker = new DepartmentQuotaChecker();

  // 创建超支数据 - 1月数据超过500000定额
  const highCostRecords = [
    new SettlementRecord({
      id: 'S011', department: '内科系统', departmentName: '内科系统', doctorId: 'D001', doctorName: '张医生',
      patientId: 'P011', drgCode: 'I21', drgName: '急性心梗', settlementDate: '2025-01-30', totalAmount: 500000, drugAmount: 150000, materialAmount: 15000, checkAmount: 100000, surgeryAmount: 80000, otherAmount: 55000, insuranceAmount: 400000, selfPayAmount: 100000, diagnosis: '急性心梗', items: ['造影', '支架']
    })
  ];

  const recordsWithViolation = [...testSettlementRecords, ...highCostRecords];
  // 现在1月内科系统总费用 = 68000 + 500000 = 568000 > 500000

  const violations = checker.check(recordsWithViolation, testDepartmentQuotas, 'month');
  const varInternalViolation = violations.find(v => v.driverId === '内科系统');

  if (!varInternalViolation) {
    throw new Error('Expected violation for 内科系统 (超支 > 500000)');
  }
  if (varInternalViolation.violationAmount <= 0) {
    throw new Error(`Expected positive violation amount, got ${varInternalViolation.violationAmount}`);
  }

  // 超支金额应为 568000 - 500000 = 68000
  if (varInternalViolation.violationAmount !== 68000) {
    throw new Error(`Expected violation amount 68000, got ${varInternalViolation.violationAmount}`);
  }
});

test('科室定额检测器 - 季度聚合', async (t) => {
  const checker = new DepartmentQuotaChecker();
  const aggregated = checker.aggregateByDepartmentAndPeriod(testSettlementRecords, 'quarter');

  // 第一季度应该包含所有测试数据
  const keyExternal = '外科系统|2025-Q1';
  if (!aggregated[keyExternal]) {
    throw new Error('Expected aggregated data for 外科系统|2025-Q1');
  }
  if (aggregated[keyExternal].totalAmount !== 77000) {
    throw new Error(`Expected totalAmount 77000, got ${aggregated[keyExternal].totalAmount}`);
  }
});

test('科室定额检测器 - 超支比例与严重程度', async (t) => {
  const checker = new DepartmentQuotaChecker();

  // 测试不同超支比例的严重程度
  if (checker.determineSeverity(0) !== 'low') {
    throw new Error('Expected low severity for 0% exceed');
  }
  if (checker.determineSeverity(0.1) !== 'low') {
    throw new Error('Expected low severity for 10% exceed');
  }
  if (checker.determineSeverity(0.25) !== 'medium') {
    throw new Error('Expected medium severity for 25% exceed');
  }
  if (checker.determineSeverity(0.6) !== 'high') {
    throw new Error('Expected high severity for 60% exceed');
  }
  if (checker.determineSeverity(1.2) !== 'critical') {
    throw new Error('Expected critical severity for 120% exceed');
  }
});

test('科室定额检测器 - 生成违章报告', async (t) => {
  const checker = new DepartmentQuotaChecker();

  // 添加超支数据
  const highCostRecords = [
    new SettlementRecord({
      id: 'S012', department: '内科系统', departmentName: '内科系统', doctorId: 'D001', doctorName: '张医生',
      patientId: 'P012', drgCode: 'I21', drgName: '急性心梗', settlementDate: '2025-01-31', totalAmount: 500000, drugAmount: 150000, materialAmount: 15000, checkAmount: 100000, surgeryAmount: 80000, otherAmount: 55000, insuranceAmount: 400000, selfPayAmount: 100000, diagnosis: '急性心梗', items: ['造影', '支架']
    })
  ];

  const recordsWithViolation = [...testSettlementRecords, ...highCostRecords];
  checker.check(recordsWithViolation, testDepartmentQuotas, 'month');
  const report = checker.getReport();

  if (report.checker !== 'DepartmentQuotaChecker') {
    throw new Error(`Expected checker name 'DepartmentQuotaChecker', got '${report.checker}'`);
  }
  if (!report.generatedAt) {
    throw new Error('Expected generatedAt timestamp');
  }
  if (!report.summary) {
    throw new Error('Expected summary in report');
  }
});

test('科室定额检测器 - 评分计算', async (t) => {
  // 无违章，满分12
  const score1 = calculateDepartmentScore([]);
  if (score1.score !== 12 || score1.licenseStatus !== 'good') {
    throw new Error('Expected score 12, good status');
  }

  // 低严重违章 (-2分)
  const score2 = calculateDepartmentScore([{ severity: 'low' }]);
  if (score2.score !== 10) {
    throw new Error('Expected score 10 for low severity');
  }

  // 中严重违章 (-4分)
  const score3 = calculateDepartmentScore([{ severity: 'medium' }]);
  if (score3.score !== 8) {
    throw new Error('Expected score 8 for medium severity');
  }

  // 高严重违章 (-8分)
  const score4 = calculateDepartmentScore([{ severity: 'high' }]);
  if (score4.score !== 4) {
    throw new Error('Expected score 4 for high severity');
  }
  if (score4.licenseStatus !== 'suspended') {
    throw new Error('Expected suspended status');
  }

  // 多个违章 - low low medium = 12 - 2 - 2 - 4 = 4
  const score5 = calculateDepartmentScore([
    { severity: 'low' },
    { severity: 'low' },
    { severity: 'medium' }
  ]);
  if (score5.score !== 4) {
    throw new Error('Expected score 4 for multiple violations, got ' + score5.score);
  }
});

test('科室定额检测器 - 周期检测器', async (t) => {
  const checker = new PeriodicDepartmentChecker();

  // 添加超支数据
  const highCostRecords = [
    new SettlementRecord({
      id: 'S011', department: '内科系统', departmentName: '内科系统', doctorId: 'D001', doctorName: '张医生',
      patientId: 'P011', drgCode: 'I21', drgName: '急性心梗', settlementDate: '2025-01-30', totalAmount: 500000, drugAmount: 150000, materialAmount: 15000, checkAmount: 100000, surgeryAmount: 80000, otherAmount: 55000, insuranceAmount: 400000, selfPayAmount: 100000, diagnosis: '急性心梗', items: ['造影', '支架']
    })
  ];

  const smallRecords = [...testSettlementRecords, ...highCostRecords];

  const quotas = [
    new QuotaStandard({
      id: 'dept_001', type: 'department', code: '内科系统', name: '内科系统', period: 'month', limitValue: 500000, unit: '元', description: '内科系统月度费用定额', active: true
    })
  ];

  const results = checker.checkAllPeriods(smallRecords, quotas, ['month']);
  const monthViolations = results.month;

  if (!monthViolations || monthViolations.length === 0) {
    throw new Error('Expected violations for month period');
  }
});

test('科室定额检测器 - 报告摘要验证', async (t) => {
  const checker = new DepartmentQuotaChecker();

  // ICU 1月数据: 85000 + 75000 = 160000
  // 添加一个大额ICU记录让其超支 (800000定额)
  const moreIcuRecords = [
    new SettlementRecord({
      id: 'S007', department: 'ICU', departmentName: '重症医学科', doctorId: 'D005', doctorName: '钱医生',
      patientId: 'P007', drgCode: 'R65', drgName: '严重脓毒症', settlementDate: '2025-01-20', totalAmount: 85000, drugAmount: 17000, materialAmount: 20000, checkAmount: 25000, surgeryAmount: 18000, otherAmount: 5000, insuranceAmount: 68000, selfPayAmount: 17000, diagnosis: '严重脓毒症', items: ['血培养', 'CRRT']
    }),
    new SettlementRecord({
      id: 'S008', department: 'ICU', departmentName: '重症医学科', doctorId: 'D005', doctorName: '钱医生',
      patientId: 'P008', drgCode: 'J96', drgName: '呼吸衰竭', settlementDate: '2025-01-22', totalAmount: 75000, drugAmount: 15000, materialAmount: 15000, checkAmount: 20000, surgeryAmount: 15000, otherAmount: 5000, insuranceAmount: 60000, selfPayAmount: 15000, diagnosis: '呼吸衰竭', items: ['血气', '机械通气']
    }),
    new SettlementRecord({
      id: 'S013', department: 'ICU', departmentName: '重症医学科', doctorId: 'D005', doctorName: '钱医生',
      patientId: 'P013', drgCode: 'R65', drgName: '严重脓毒症', settlementDate: '2025-01-28', totalAmount: 700000, drugAmount: 210000, materialAmount: 150000, checkAmount: 150000, surgeryAmount: 100000, otherAmount: 90000, insuranceAmount: 560000, selfPayAmount: 140000, diagnosis: '严重脓毒症', items: ['血培养', 'CRRT']
    })
  ];

  const icuQuotas = [
    new QuotaStandard({
      id: 'dept_003', type: 'department', code: 'ICU', name: '重症医学科', period: 'month', limitValue: 800000, unit: '元', description: 'ICU月度费用定额', active: true
    })
  ];

  checker.check(moreIcuRecords, icuQuotas, 'month');
  const report = checker.getReport();

  // ICU 超支: 160000 + 700000 = 860000 vs 800000 = 60000 (7.5%)
  const ICUViolation = report.violations.find(v => v.driverId === 'ICU');
  if (!ICUViolation) {
    throw new Error('Expected violation for ICU');
  }

  // 验证严重程度 (7.5% 应该是 low)
  if (ICUViolation.severity !== 'low') {
    throw new Error(`Expected low severity, got ${ICUViolation.severity}`);
  }
});

test('科室定额检测器 - CSV导出', async (t) => {
  const checker = new DepartmentQuotaChecker();

  // 添加超支数据
  const highCostRecords = [
    new SettlementRecord({
      id: 'S014', department: '内科系统', departmentName: '内科系统', doctorId: 'D001', doctorName: '张医生',
      patientId: 'P014', drgCode: 'I21', drgName: '急性心梗', settlementDate: '2025-01-31', totalAmount: 500000, drugAmount: 150000, materialAmount: 15000, checkAmount: 100000, surgeryAmount: 80000, otherAmount: 55000, insuranceAmount: 400000, selfPayAmount: 100000, diagnosis: '急性心梗', items: ['造影', '支架']
    })
  ];

  const recordsWithViolation = [...testSettlementRecords, ...highCostRecords];

  checker.check(recordsWithViolation, testDepartmentQuotas, 'month');

  const outputPath = path.join(__dirname, 'test-export.csv');
  checker.exportCSV(outputPath);

  if (!fs.existsSync(outputPath)) {
    throw new Error('CSV export file not created');
  }

  const content = fs.readFileSync(outputPath, 'utf8');
  if (!content.includes('内科系统')) {
    throw new Error('CSV content does not contain 内科系统');
  }

  // 确保内容包含超支描述
  if (!content.includes('超支')) {
    throw new Error('CSV content does not contain violation type keyword');
  }

  // 清理
  fs.unlinkSync(outputPath);
});

test('科室定额检测器 - 非活跃规则忽略', async (t) => {
  const checker = new DepartmentQuotaChecker();

  const activeQuotas = [
    new QuotaStandard({
      id: 'dept_001', type: 'department', code: '内科系统', name: '内科系统', period: 'month', limitValue: 500000, unit: '元', description: '内科系统月度费用定额', active: true
    })
  ];

  const inactiveQuotas = [
    new QuotaStandard({
      id: 'dept_001', type: 'department', code: '内科系统', name: '内科系统', period: 'month', limitValue: 500000, unit: '元', description: '内科系统月度费用定额', active: false
    })
  ];

  const highCostRecords = [
    new SettlementRecord({
      id: 'S011', department: '内科系统', departmentName: '内科系统', doctorId: 'D001', doctorName: '张医生',
      patientId: 'P011', drgCode: 'I21', drgName: '急性心梗', settlementDate: '2025-01-30', totalAmount: 500000, drugAmount: 150000, materialAmount: 15000, checkAmount: 100000, surgeryAmount: 80000, otherAmount: 55000, insuranceAmount: 400000, selfPayAmount: 100000, diagnosis: '急性心梗', items: ['造影', '支架']
    })
  ];

  const records = [...testSettlementRecords, ...highCostRecords];

  const violations1 = checker.check(records, activeQuotas, 'month');
  const violations2 = checker.check(records, inactiveQuotas, 'month');

  if (violations1.length === 0) {
    throw new Error('Expected violation with active quota');
  }
  if (violations2.length !== 0) {
    throw new Error(`Expected 0 violations with inactive quota, got ${violations2.length}`);
  }
});

test('科室定额检测器 - 格式化金额', async (t) => {
  const checker = new DepartmentQuotaChecker();
  const formatted = checker.formatAmount(123456.78);
  if (!formatted.includes('123,456.78')) {
    throw new Error(`Expected formatted amount with commas, got '${formatted}'`);
  }
});

test('科室定额检测器 - 超支金额和比例计算', async (t) => {
  const checker = new DepartmentQuotaChecker();

  const records = [
    new SettlementRecord({
      id: 'S001', department: '内科系统', departmentName: '内科系统', doctorId: 'D001', doctorName: '张医生',
      patientId: 'P001', drgCode: 'I21', drgName: '急性心梗', settlementDate: '2025-01-05', totalAmount: 600000, drugAmount: 180000, materialAmount: 18000, checkAmount: 120000, surgeryAmount: 96000, otherAmount: 81000, insuranceAmount: 480000, selfPayAmount: 120000, diagnosis: '急性心梗', items: ['造影', '支架']
    })
  ];

  const quotas = [
    new QuotaStandard({
      id: 'dept_001', type: 'department', code: '内科系统', name: '内科系统', period: 'month', limitValue: 500000, unit: '元', description: '内科系统月度费用定额', active: true
    })
  ];

  const violations = checker.check(records, quotas, 'month');
  const v = violations[0];

  if (!v) {
    throw new Error('Expected violation');
  }

  // 超支金额: 600000 - 500000 = 100000
  if (v.violationAmount !== 100000) {
    throw new Error(`Expected violation amount 100000, got ${v.violationAmount}`);
  }

  // 超支比例: 100000 / 500000 = 0.2
  if (Math.abs(v.exceedRatio - 0.2) > 0.001) {
    throw new Error(`Expected exceed ratio 0.2, got ${v.exceedRatio}`);
  }
});

console.log('All tests passed!');
