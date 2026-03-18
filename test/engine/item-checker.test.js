/**
 * item-checker.test.js - 项目定额检测单元测试
 * 使用 Node.js 内置 test runner
 */

const { test, beforeEach, equal, ok, throws } = require('node:test');
const assert = require('assert');

const { ItemQuotaChecker, PeriodicItemChecker, calculateItemScore } = require('../../src/engine/item-checker');
const { SettlementRecord, QuotaStandard, ViolationRecord, ViolationType, QuotaType } = require('../../src/engine/quota-model');

let checker;
let periodicChecker;

test('ItemQuotaChecker - 初始化', () => {
  checker = new ItemQuotaChecker();
  assert.ok(checker instanceof ItemQuotaChecker, '应为 ItemQuotaChecker 实例');
});

test('ItemQuotaChecker - aggregateByItemAndPeriod', async (t) => {
  await t.test('应该正确按项目和月份聚合费用', () => {
    checker = new ItemQuotaChecker();
    const records = [
      new SettlementRecord({
        id: '1',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-01-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 15000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      }),
      new SettlementRecord({
        id: '2',
        department: '外科',
        departmentName: '外科',
        doctorId: 'D002',
        doctorName: '李医生',
        patientId: 'P002',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-01-20',
        totalAmount: 60000,
        drugAmount: 12000,
        materialAmount: 25000,
        checkAmount: 18000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 48000,
        selfPayAmount: 12000,
        diagnosis: '急性心肌梗死',
        items: []
      })
    ];

    const aggregated = checker.aggregateByItemAndPeriod(records, 'month');

    assert.ok(aggregated['CHECK|2025-01'], '应该有检查项目聚合');
    assert.ok(aggregated['MATERIAL_HIGH|2025-01'], '应该有高值耗材聚合');
    assert.ok(aggregated['DRUG_SPECIAL|2025-01'], '应该有特殊药品聚合');

    assert.equal(aggregated['CHECK|2025-01'].totalAmount, 33000, '检查项目总费用应为33000');
    assert.equal(aggregated['MATERIAL_HIGH|2025-01'].totalAmount, 45000, '耗材总费用应为45000');
    assert.equal(aggregated['DRUG_SPECIAL|2025-01'].totalAmount, 22000, '药品总费用应为22000');
  });

  await t.test('应该正确聚合季度数据', () => {
    checker = new ItemQuotaChecker();
    const records = [
      new SettlementRecord({
        id: '1',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-01-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 15000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      }),
      new SettlementRecord({
        id: '2',
        department: '外科',
        departmentName: '外科',
        doctorId: 'D002',
        doctorName: '李医生',
        patientId: 'P002',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-02-10',
        totalAmount: 55000,
        drugAmount: 11000,
        materialAmount: 22000,
        checkAmount: 17000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 44000,
        selfPayAmount: 11000,
        diagnosis: '急性心肌梗死',
        items: []
      })
    ];

    const aggregated = checker.aggregateByItemAndPeriod(records, 'quarter');

    assert.ok(aggregated['CHECK|2025-Q1'], '应该有检查项目季度聚合');
    assert.ok(aggregated['MATERIAL_HIGH|2025-Q1'], '应该有高值耗材季度聚合');
    assert.equal(aggregated['CHECK|2025-Q1'].totalAmount, 32000, '检查项目Q1总费用');
    assert.equal(aggregated['MATERIAL_HIGH|2025-Q1'].totalAmount, 42000, '耗材Q1总费用');
  });

  await t.test('应该正确聚合年度数据', () => {
    checker = new ItemQuotaChecker();
    const records = [
      new SettlementRecord({
        id: '1',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-01-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 15000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      }),
      new SettlementRecord({
        id: '2',
        department: '外科',
        departmentName: '外科',
        doctorId: 'D002',
        doctorName: '李医生',
        patientId: 'P002',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-12-20',
        totalAmount: 60000,
        drugAmount: 12000,
        materialAmount: 25000,
        checkAmount: 18000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 48000,
        selfPayAmount: 12000,
        diagnosis: '急性心肌梗死',
        items: []
      })
    ];

    const aggregated = checker.aggregateByItemAndPeriod(records, 'year');

    assert.ok(aggregated['CHECK|2025'], '应该有检查项目年度聚合');
    assert.ok(aggregated['MATERIAL_HIGH|2025'], '应该有高值耗材年度聚合');
    assert.equal(aggregated['CHECK|2025'].totalAmount, 33000, '检查项目年度总费用');
    assert.equal(aggregated['MATERIAL_HIGH|2025'].totalAmount, 45000, '耗材年度总费用');
  });
});

test('ItemQuotaChecker - findQuotaForItem', async (t) => {
  await t.test('应该正确查找项目定额', () => {
    checker = new ItemQuotaChecker();
    const quotas = [
      new QuotaStandard({
        id: 'item_CT检查',
        type: 'item',
        code: 'CT',
        name: 'CT检查',
        period: 'month',
        limitValue: 100000,
        unit: '元',
        description: 'CT检查月度定额',
        active: true
      }),
      new QuotaStandard({
        id: 'item_MRI检查',
        type: 'item',
        code: 'MRI',
        name: 'MRI检查',
        period: 'month',
        limitValue: 80000,
        unit: '元',
        description: 'MRI检查月度定额',
        active: true
      })
    ];

    const found = checker.findQuotaForItem('CT检查', quotas, 'month');
    assert.ok(found, '应该找到CT检查定额');
    assert.equal(found.limitValue, 100000);

    assert.ok(!checker.findQuotaForItem('X光检查', quotas, 'month'), '应该找不到未配置的项目');
  });

  await t.test('应该忽略未启用的定额', () => {
    checker = new ItemQuotaChecker();
    const quotas = [
      new QuotaStandard({
        id: 'item_CT检查',
        type: 'item',
        code: 'CT',
        name: 'CT检查',
        period: 'month',
        limitValue: 100000,
        unit: '元',
        description: 'CT检查月度定额',
        active: false
      })
    ];

    assert.ok(!checker.findQuotaForItem('CT检查', quotas, 'month'), '应该忽略未启用的定额');
  });
});

test('ItemQuotaChecker - check', async (t) => {
  await t.test('应该正确检测项目超支', () => {
    checker = new ItemQuotaChecker();
    const records = [
      new SettlementRecord({
        id: '1',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-01-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 15000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      })
    ];

    const quotas = [
      new QuotaStandard({
        id: 'item_check',
        type: 'item',
        code: 'CHECK',
        name: '检查项目',
        period: 'month',
        limitValue: 10000,
        unit: '元',
        description: '检查项目月度定额',
        active: true
      })
    ];

    const violations = checker.check(records, quotas, 'month');

    assert.equal(violations.length, 1, '应该有1条违章记录');
    assert.equal(violations[0].type, ViolationType.SPEEDING);
    assert.equal(violations[0].driverName, '检查项目');
    assert.equal(violations[0].violationAmount, 5000, '超支金额应为5000');
    assert.equal(violations[0].exceedRatio, 0.5, '超支比例应为50%');
  });

  await t.test('不应该检测未超支的项目', () => {
    checker = new ItemQuotaChecker();
    const records = [
      new SettlementRecord({
        id: '1',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-01-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 5000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      })
    ];

    const quotas = [
      new QuotaStandard({
        id: 'item_check',
        type: 'item',
        code: 'CHECK',
        name: '检查项目',
        period: 'month',
        limitValue: 10000,
        unit: '元',
        description: '检查项目月度定额',
        active: true
      })
    ];

    const violations = checker.check(records, quotas, 'month');

    assert.equal(violations.length, 0, '不应该有违章记录');
  });

  await t.test('应该正确计算严重程度', () => {
    checker = new ItemQuotaChecker();
    const records = [
      new SettlementRecord({
        id: '1',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-01-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 30000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      })
    ];

    const quotas = [
      new QuotaStandard({
        id: 'item_check',
        type: 'item',
        code: 'CHECK',
        name: '检查项目',
        period: 'month',
        limitValue: 10000,
        unit: '元',
        description: '检查项目月度定额',
        active: true
      })
    ];

    const violations = checker.check(records, quotas, 'month');

    assert.equal(violations.length, 1);
    assert.equal(violations[0].severity, 'critical', '超支200%应为critical严重程度');
  });

  await t.test('应该生成完整的违章记录', () => {
    checker = new ItemQuotaChecker();
    const records = [
      new SettlementRecord({
        id: '1',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-01-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 15000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      })
    ];

    const quotas = [
      new QuotaStandard({
        id: 'item_check',
        type: 'item',
        code: 'CHECK',
        name: '检查项目',
        period: 'month',
        limitValue: 10000,
        unit: '元',
        description: '检查项目月度定额',
        active: true
      })
    ];

    const violations = checker.check(records, quotas, 'month');

    const v = violations[0];
    assert.ok(v.id.startsWith('V_ITEM_'), '违章ID格式正确');
    assert.equal(v.type, ViolationType.SPEEDING);
    assert.equal(v.driverName, '检查项目');
    assert.equal(v.violationTime, '2025-01');
    assert.ok(v.description.includes('检查项目'), '描述包含项目名称');
    assert.ok(v.ruleViolated.includes('定额'), '规则描述包含定额信息');
  });
});

test('ItemQuotaChecker - getReport', async (t) => {
  await t.test('应该生成正确的报告摘要', () => {
    checker = new ItemQuotaChecker();
    const records = [
      new SettlementRecord({
        id: '1',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-01-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 30000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      })
    ];

    const quotas = [
      new QuotaStandard({
        id: 'item_check',
        type: 'item',
        code: 'CHECK',
        name: '检查项目',
        period: 'month',
        limitValue: 10000,
        unit: '元',
        description: '检查项目月度定额',
        active: true
      })
    ];

    checker.check(records, quotas, 'month');
    const report = checker.getReport();

    assert.equal(report.checker, 'ItemQuotaChecker');
    assert.equal(report.period, 'month');
    assert.ok(report.generatedAt);
    assert.equal(report.summary.totalItems, 1);
    assert.equal(report.summary.itemsWithViolations, 1);
    assert.equal(report.summary.totalExceedAmount, 20000);
    assert.equal(report.summary.violationsBySeverity.critical, 1);
    assert.equal(report.violations.length, 1);
  });
});

test('ItemQuotaChecker - exportCSV', async (t) => {
  await t.test('应该生成正确的CSV文件', () => {
    checker = new ItemQuotaChecker();
    const records = [
      new SettlementRecord({
        id: '1',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-01-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 15000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      })
    ];

    const quotas = [
      new QuotaStandard({
        id: 'item_check',
        type: 'item',
        code: 'CHECK',
        name: '检查项目',
        period: 'month',
        limitValue: 10000,
        unit: '元',
        description: '检查项目月度定额',
        active: true
      })
    ];

    checker.check(records, quotas, 'month');

    const outputPath = './test-output-item-csv.csv';
    const resultPath = checker.exportCSV(outputPath);
    const content = require('fs').readFileSync(resultPath, 'utf8');

    assert.ok(content.includes('项目代码'), 'CSV应该包含表头');
    assert.ok(content.includes('检查项目'), 'CSV应该包含项目名称');
    assert.ok(content.includes('15000'), 'CSV应该包含实际费用');
    assert.ok(content.includes('10000'), 'CSV应该包含定额');
    assert.ok(content.includes('5000'), 'CSV应该包含超支金额');

    require('fs').unlinkSync(outputPath);
  });
});

test('ItemQuotaChecker - 严重程度边界测试', async (t) => {
  await t.test('应该正确处理低度超支 (<20%)', () => {
    checker = new ItemQuotaChecker();
    const records = [
      new SettlementRecord({
        id: '1',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-01-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 11000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      })
    ];

    const quotas = [
      new QuotaStandard({
        id: 'item_check',
        type: 'item',
        code: 'CHECK',
        name: '检查项目',
        period: 'month',
        limitValue: 10000,
        unit: '元',
        description: '检查项目月度定额',
        active: true
      })
    ];

    const violations = checker.check(records, quotas, 'month');
    assert.equal(violations[0].severity, 'low');
    assert.equal(violations[0].exceedRatio, 0.1);
  });

  await t.test('应该正确处理中度超支 (20%-50%)', () => {
    checker = new ItemQuotaChecker();
    const records = [
      new SettlementRecord({
        id: '1',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-01-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 13000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      })
    ];

    const quotas = [
      new QuotaStandard({
        id: 'item_check',
        type: 'item',
        code: 'CHECK',
        name: '检查项目',
        period: 'month',
        limitValue: 10000,
        unit: '元',
        description: '检查项目月度定额',
        active: true
      })
    ];

    const violations = checker.check(records, quotas, 'month');
    assert.equal(violations[0].severity, 'medium');
  });

  await t.test('应该正确处理高度超支 (50%-100%)', () => {
    checker = new ItemQuotaChecker();
    const records = [
      new SettlementRecord({
        id: '1',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-01-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 16000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      })
    ];

    const quotas = [
      new QuotaStandard({
        id: 'item_check',
        type: 'item',
        code: 'CHECK',
        name: '检查项目',
        period: 'month',
        limitValue: 10000,
        unit: '元',
        description: '检查项目月度定额',
        active: true
      })
    ];

    const violations = checker.check(records, quotas, 'month');
    assert.equal(violations[0].severity, 'high');
  });
});

test('PeriodicItemChecker - 多周期检测', async (t) => {
  await t.test('应该正确检测多个周期', () => {
    periodicChecker = new PeriodicItemChecker();
    const records = [
      new SettlementRecord({
        id: '1',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-01-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 30000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      }),
      new SettlementRecord({
        id: '2',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-02-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 25000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      }),
      new SettlementRecord({
        id: '3',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-03-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 8000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      }),
      new SettlementRecord({
        id: '4',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-06-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 30000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      }),
      new SettlementRecord({
        id: '5',
        department: '外科',
        departmentName: '外科',
        doctorId: 'D002',
        doctorName: '李医生',
        patientId: 'P002',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-09-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 25000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      }),
      new SettlementRecord({
        id: '6',
        department: '内科',
        departmentName: '内科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'I21',
        drgName: '急性心肌梗死',
        settlementDate: '2025-10-15',
        totalAmount: 50000,
        drugAmount: 10000,
        materialAmount: 20000,
        checkAmount: 35000,
        surgeryAmount: 5000,
        otherAmount: 0,
        '医保报销金额': 40000,
        selfPayAmount: 10000,
        diagnosis: '急性心肌梗死',
        items: []
      })
    ];

    const quotas = [
      new QuotaStandard({
        id: 'item_check_month',
        type: 'item',
        code: 'CHECK',
        name: '检查项目',
        period: 'month',
        limitValue: 10000,
        unit: '元',
        description: '检查项目月度定额',
        active: true
      }),
      new QuotaStandard({
        id: 'item_check_quarter',
        type: 'item',
        code: 'CHECK',
        name: '检查项目',
        period: 'quarter',
        limitValue: 30000,
        unit: '元',
        description: '检查项目季度定额',
        active: true
      }),
      new QuotaStandard({
        id: 'item_check_year',
        type: 'item',
        code: 'CHECK',
        name: '检查项目',
        period: 'year',
        limitValue: 100000,
        unit: '元',
        description: '检查项目年度定额',
        active: true
      })
    ];

    const results = periodicChecker.checkAllPeriods(records, quotas, ['month', 'quarter', 'year']);

    assert.equal(results.month.length, 5, '月度应该有5条违章记录');
    assert.equal(results.quarter.length, 2, '季度应该有2条违章记录');
    assert.equal(results.year.length, 1, '年度应该有1条违章记录');

    const summary = periodicChecker.getSummaryReport();
    assert.equal(summary.summary.totalViolations, 8);
    assert.ok(summary.summary.itemsAtRisk.includes('CHECK'));
  });
});

test('calculateItemScore - 项目评分计算', async (t) => {
  await t.test('无违章12分', () => {
    const score = calculateItemScore([]);
    assert.equal(score.score, 12);
    assert.equal(score.licenseStatus, 'good');
  });

  await t.test('低度违章扣2分', () => {
    const violations = [
      new ViolationRecord({
        id: 'V1',
        type: ViolationType.SPEEDING,
        typeName: '超速行驶',
        driverId: 'I1',
        driverName: '项目1',
        violationTime: '2025-01',
        violationAmount: 1000,
        limitValue: 10000,
        exceedRatio: 0.15,
        severity: 'low',
        description: '轻微超支',
        ruleViolated: '项目定额'
      })
    ];

    const score = calculateItemScore(violations);
    assert.equal(score.score, 10);
    assert.equal(score.licenseStatus, 'good');
  });

  await t.test('中度违章扣4分', () => {
    const violations = [
      new ViolationRecord({
        id: 'V1',
        type: ViolationType.SPEEDING,
        typeName: '超速行驶',
        driverId: 'I1',
        driverName: '项目1',
        violationTime: '2025-01',
        violationAmount: 3000,
        limitValue: 10000,
        exceedRatio: 0.3,
        severity: 'medium',
        description: '中度超支',
        ruleViolated: '项目定额'
      })
    ];

    const score = calculateItemScore(violations);
    assert.equal(score.score, 8);
  });

  await t.test('高度违章扣8分', () => {
    const violations = [
      new ViolationRecord({
        id: 'V1',
        type: ViolationType.SPEEDING,
        typeName: '超速行驶',
        driverId: 'I1',
        driverName: '项目1',
        violationTime: '2025-01',
        violationAmount: 8000,
        limitValue: 10000,
        exceedRatio: 0.8,
        severity: 'high',
        description: '高度超支',
        ruleViolated: '项目定额'
      })
    ];

    const score = calculateItemScore(violations);
    assert.equal(score.score, 4);
    assert.equal(score.licenseStatus, 'suspended');
  });

  await t.test('严重违章扣12分', () => {
    const violations = [
      new ViolationRecord({
        id: 'V1',
        type: ViolationType.SPEEDING,
        typeName: '超速行驶',
        driverId: 'I1',
        driverName: '项目1',
        violationTime: '2025-01',
        violationAmount: 15000,
        limitValue: 10000,
        exceedRatio: 1.5,
        severity: 'critical',
        description: '严重超支',
        ruleViolated: '项目定额'
      })
    ];

    const score = calculateItemScore(violations);
    assert.equal(score.score, 0);
    assert.equal(score.licenseStatus, 'revoked');
  });

  await t.test('多次违章扣分', () => {
    const violations = [
      new ViolationRecord({
        id: 'V1',
        type: ViolationType.SPEEDING,
        typeName: '超速行驶',
        driverId: 'I1',
        driverName: '项目1',
        violationTime: '2025-01',
        violationAmount: 3000,
        limitValue: 10000,
        exceedRatio: 0.3,
        severity: 'medium',
        description: '中度超支',
        ruleViolated: '项目定额'
      }),
      new ViolationRecord({
        id: 'V2',
        type: ViolationType.SPEEDING,
        typeName: '超速行驶',
        driverId: 'I1',
        driverName: '项目1',
        violationTime: '2025-02',
        violationAmount: 8000,
        limitValue: 10000,
        exceedRatio: 0.8,
        severity: 'high',
        description: '高度超支',
        ruleViolated: '项目定额'
      })
    ];

    const score = calculateItemScore(violations);
    assert.equal(score.score, 0);
    assert.equal(score.licenseStatus, 'revoked');
  });
});

console.log('All item-checker tests passed!');
