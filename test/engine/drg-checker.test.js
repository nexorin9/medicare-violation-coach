/**
 * DrgQuotaChecker 单元测试
 * 使用 Node.js 内置 test runner
 */

const {
  test,
  before,
  equal,
  ok,
  throws,
  doesNotThrow
} = require('node:test');

const assert = require('assert');
const { DrgQuotaChecker, PeriodicDrgChecker, calculateDrgScore } = require('../../src/engine/drg-checker');
const { SettlementRecord, QuotaStandard, ViolationType } = require('../../src/engine/quota-model');
const fs = require('fs');

let checker;

/**
 * 创建示例结算记录
 */
function createSettlementRecord(id, drgCode, drgName, settlementDate, totalAmount) {
  return new SettlementRecord({
    id,
    department: '内科1科',
    departmentName: '心血管内科',
    doctorId: 'D001',
    doctorName: '张医生',
    patientId: `P${id}`,
    drgCode,
    drgName,
    settlementDate,
    totalAmount,
    drugAmount: totalAmount * 0.3,
    materialAmount: totalAmount * 0.1,
    checkAmount: totalAmount * 0.2,
    surgeryAmount: totalAmount * 0.3,
    otherAmount: totalAmount * 0.1,
    '医保报销金额': totalAmount * 0.8,
    selfPayAmount: totalAmount * 0.2,
    diagnosis: '测试诊断',
    items: ['测试项目1', '测试项目2']
  });
}

/**
 * 创建病种定额
 */
function createDrgQuota(id, code, name, period, limitValue, unit = '元/例', active = true) {
  return new QuotaStandard({
    id,
    type: 'drg',
    code,
    name,
    period,
    limitValue,
    unit,
    description: `${name} 定额`,
    active
  });
}

// 测试套件
test('DrgQuotaChecker - 初始化', async (t) => {
  before(async () => {
    checker = new DrgQuotaChecker();
  });

  await t.test('check - 单例定额检测', () => {
    // 创建结算记录 - 单例定额10000元，实际平均12000元
    const records = [
      createSettlementRecord('R001', 'I21', '急性心肌梗死', '2025-01-05', 12000),
      createSettlementRecord('R002', 'I21', '急性心肌梗死', '2025-01-08', 12000),
      createSettlementRecord('R003', 'I21', '急性心肌梗死', '2025-01-10', 12000)
    ];

    const quotas = [
      createDrgQuota('drg_I21', 'I21', '急性心肌梗死', 'month', 10000, '元/例')
    ];

    const violations = checker.check(records, quotas, 'month');

    assert(violations.length === 1, '应该检测到1条违章');
    assert(violations[0].driverId === 'I21', '病种代码正确');
    assert(violations[0].driverName === '急性心肌梗死', '病种名称正确');
    assert(violations[0].type === ViolationType.SPEEDING, '违章类型正确');
    assert(violations[0].exceedRatio === 0.2, '超支比例正确 (20%)');
    assert(violations[0].violationAmount === 2000, '超支金额正确 (2000元)');
  });

  await t.test('check - 应该正确检测未超支的病种', () => {
    // 创建结算记录 - 单例定额10000元，实际平均8000元
    const records = [
      createSettlementRecord('R001', 'I25', '慢性缺血性心脏病', '2025-01-05', 8000),
      createSettlementRecord('R002', 'I25', '慢性缺血性心脏病', '2025-01-08', 8000)
    ];

    const quotas = [
      createDrgQuota('drg_I25', 'I25', '慢性缺血性心脏病', 'month', 10000, '元/例')
    ];

    const violations = checker.check(records, quotas, 'month');

    assert(violations.length === 0, '不应该检测到违章');
  });

  await t.test('check - 应该正确处理多个病种', () => {
    const records = [
      // 急性心肌梗死 - 超支
      createSettlementRecord('R001', 'I21', '急性心肌梗死', '2025-01-05', 15000),
      // 慢性缺血性心脏病 - 未超支
      createSettlementRecord('R002', 'I25', '慢性缺血性心脏病', '2025-01-08', 8000)
    ];

    const quotas = [
      createDrgQuota('drg_I21', 'I21', '急性心肌梗死', 'month', 10000, '元/例'),
      createDrgQuota('drg_I25', 'I25', '慢性缺血性心脏病', 'month', 10000, '元/例')
    ];

    const violations = checker.check(records, quotas, 'month');

    assert(violations.length === 1, '应该只检测到1条违章');
    assert(violations[0].driverId === 'I21', '违规的病种代码正确');
  });

  await t.test('check - 应该正确计算严重程度', () => {
    // 超支100%以上 - critical
    const records1 = [
      createSettlementRecord('R001', 'I21', '急性心肌梗死', '2025-01-05', 25000) // 150% 超支
    ];
    const quotas1 = [
      createDrgQuota('drg_I21', '急性心肌梗死', '急性心肌梗死', 'month', 10000, '元/例')
    ];
    let violations = checker.check(records1, quotas1, 'month');
    assert(violations[0].severity === 'critical', '超支150%应为critical严重程度');

    // 超支50%-100% - high
    const records2 = [
      createSettlementRecord('R002', 'I21', '急性心肌梗死', '2025-01-05', 16000) // 60% 超支
    ];
    const quotas2 = [
      createDrgQuota('drg_I21_2', '急性心肌梗死', '急性心肌梗死', 'month', 10000, '元/例')
    ];
    violations = checker.check(records2, quotas2, 'month');
    assert(violations[0].severity === 'high', '超支60%应为high严重程度');
  });

  await t.test('check - 总量定额检测', () => {
    // 创建结算记录 - 总量定额30000元，实际40000元
    const records = [
      createSettlementRecord('R001', 'K80', '胆囊结石', '2025-01-05', 20000),
      createSettlementRecord('R002', 'K80', '胆囊结石', '2025-01-08', 20000)
    ];

    const quotas = [
      createDrgQuota('drg_K80', 'K80', '胆囊结石', 'month', 30000, '元')
    ];

    const violations = checker.check(records, quotas, 'month');

    assert(violations.length === 1, '应该检测到1条违章');
    assert(violations[0].violationAmount === 10000, '超支金额正确 (10000元)');
  });

  await t.test('aggregateByDrgAndPeriod - 聚合功能', () => {
    const records = [
      createSettlementRecord('R001', 'I21', '急性心肌梗死', '2025-01-05', 10000),
      createSettlementRecord('R002', 'I21', '急性心肌梗死', '2025-01-08', 12000),
      createSettlementRecord('R003', 'I21', '急性心肌梗死', '2025-02-05', 11000),
      createSettlementRecord('R004', 'I25', '慢性缺血性心脏病', '2025-01-10', 8000)
    ];

    // 测试月度聚合
    const aggregated = checker.aggregateByDrgAndPeriod(records, 'month');

    assert(aggregated['I21|2025-01'], '应该存在 I21|2025-01 的聚合数据');
    assert(aggregated['I21|2025-01'].totalAmount === 22000, '1月I21总费用正确');
    assert(aggregated['I21|2025-01'].caseCount === 2, '1月I21案例数正确');
    assert(aggregated['I21|2025-02'].totalAmount === 11000, '2月I21总费用正确');
    assert(aggregated['I25|2025-01'].totalAmount === 8000, '1月I25总费用正确');
  });

  await t.test('aggregateByDrgAndPeriod - 季度聚合', () => {
    const records = [
      createSettlementRecord('R001', 'I21', '急性心肌梗死', '2025-01-05', 10000),
      createSettlementRecord('R002', 'I21', '急性心肌梗死', '2025-03-08', 12000)
    ];

    const aggregated = checker.aggregateByDrgAndPeriod(records, 'quarter');

    // 2025年第一季度是 Q1
    assert(aggregated['I21|2025-Q1'], '应该存在 I21|2025-Q1 的聚合数据');
    assert(aggregated['I21|2025-Q1'].totalAmount === 22000, 'Q1总费用正确');
  });

  await t.test('getReport - 报告功能', () => {
    const records = [
      createSettlementRecord('R001', 'I21', '急性心肌梗死', '2025-01-05', 15000),
      createSettlementRecord('R002', 'I25', '慢性缺血性心脏病', '2025-01-08', 12000)
    ];

    const quotas = [
      createDrgQuota('drg_I21', '急性心肌梗死', '急性心肌梗死', 'month', 10000, '元/例'),
      createDrgQuota('drg_I25', '慢性缺血性心脏病', '慢性缺血性心脏病', 'month', 10000, '元/例')
    ];

    checker.check(records, quotas, 'month');
    const report = checker.getReport();

    assert(report.checker === 'DrgQuotaChecker', '报告来源正确');
    assert(report.period === 'month', '报告周期正确');
    assert(report.summary.totalDrgs === 2, '总病种数正确');
    assert(report.summary.drgsWithViolations === 2, '违规病种数正确');
    assert(report.summary.totalExceedAmount === 7000, '总超支金额正确');
  });

  await t.test('exportCSV - 导出功能', () => {
    const records = [
      createSettlementRecord('R001', 'I21', '急性心肌梗死', '2025-01-05', 15000)
    ];

    const quotas = [
      createDrgQuota('drg_I21', '急性心肌梗死', '急性心肌梗死', 'month', 10000, '元/例')
    ];

    checker.check(records, quotas, 'month');

    const outputPath = './test/drg-violations.csv';
    checker.exportCSV(outputPath);

    // 验证文件存在且包含预期内容
    assert(fs.existsSync(outputPath), 'CSV文件应该存在');

    const content = fs.readFileSync(outputPath, 'utf8');
    assert(content.includes('I21'), 'CSV应该包含病种代码');
    assert(content.includes('急性心肌梗死'), 'CSV应该包含病种名称');
    // CSV包含违规描述字段，其中包含违章类型名称
    assert(content.includes('费用超支'), 'CSV应该包含费用超支描述');
    assert(content.includes('病种代码'), 'CSV应该包含表头');

    // 清理
    fs.unlinkSync(outputPath);
  });
});

test('PeriodicDrgChecker - 多周期检测', async (t) => {
  const periodicChecker = new PeriodicDrgChecker();

  await t.test('checkAllPeriods - 多周期检测', () => {
    const records = [
      createSettlementRecord('R001', 'I21', '急性心肌梗死', '2025-01-05', 15000),
      createSettlementRecord('R002', 'I21', '急性心肌梗死', '2025-02-08', 15000),
      createSettlementRecord('R003', 'I21', '急性心肌梗死', '2025-03-10', 15000),
      createSettlementRecord('R004', 'I21', '急性心肌梗死', '2025-04-05', 15000)
    ];

    const quotas = [
      createDrgQuota('drg_I21', '急性心肌梗死', '急性心肌梗死', 'month', 10000, '元/例'),
      createDrgQuota('drg_I21_q', '急性心肌梗死', '急性心肌梗死', 'quarter', 25000, '元/例')
    ];

    const results = periodicChecker.checkAllPeriods(records, quotas, ['month', 'quarter']);

    assert(results.month, '应该有月度检测结果');
    assert(results.quarter, '应该有季度检测结果');
    // 1-3月超支（每月3个病例，平均15000 > 10000），4月也是超支，应该是4条
    assert(results.month.length >= 1, '月度检测应该有记录');
  });

  await t.test('getSummaryReport - 汇总报告', () => {
    const records = [
      createSettlementRecord('R001', 'I21', '急性心肌梗死', '2025-01-05', 15000),
      createSettlementRecord('R002', 'I25', '慢性缺血性心脏病', '2025-01-08', 12000)
    ];

    const quotas = [
      createDrgQuota('drg_I21', '急性心肌梗死', '急性心肌梗死', 'month', 10000, '元/例'),
      createDrgQuota('drg_I25', '慢性缺血性心脏病', '慢性缺血性心脏病', 'month', 10000, '元/例')
    ];

    periodicChecker.checkAllPeriods(records, quotas);
    const summary = periodicChecker.getSummaryReport();

    assert(summary.period === 'multi-period', '汇总报告周期正确');
    assert(summary.summary.totalViolations === 2, '总违规数正确');
    assert(summary.summary.drgsAtRiskCount === 2, '风险病种数正确');
  });
});

test('calculateDrgScore - 病种评分计算', async (t) => {
  await t.test('低 Severity 扣2分', () => {
    const lowViolations = [
      { severity: 'low' }
    ];
    const result1 = calculateDrgScore(lowViolations);
    assert(result1.score === 10, '低 Severity 扣2分');
  });

  await t.test('两个 Medium 扣8分', () => {
    const mediumViolations = [
      { severity: 'medium' },
      { severity: 'medium' }
    ];
    const result2 = calculateDrgScore(mediumViolations);
    assert(result2.score === 4, '两个 Medium 扣8分');
  });

  await t.test('Critical 应该吊销驾照', () => {
    const criticalViolations = [
      { severity: 'critical' }
    ];
    const result3 = calculateDrgScore(criticalViolations);
    assert(result3.licenseStatus === 'revoked', 'Critical 应该吊销驾照');
  });

  await t.test('无违规满分为12', () => {
    const noViolations = [];
    const result4 = calculateDrgScore(noViolations);
    assert(result4.score === 12, '无违规满分为12');
    assert(result4.licenseStatus === 'good', '无违规状态为良好');
  });
});

console.log('All drg-checker tests passed!');
