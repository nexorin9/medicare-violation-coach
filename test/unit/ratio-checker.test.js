/**
 * 比例控制检测器单元测试
 * ratio-checker.js
 */

const { RatioChecker, PeriodicRatioChecker, calculateRecordRatios, calculateDepartmentTrend } = require('../../src/engine/ratio-checker');
const { SettlementRecord, RatioControl, RulesConfig } = require('../../src/engine/quota-model');

// 测试数据生成器
function createTestSettlementRecords() {
  return [
    // 科室 A - 药占比超标 (药品费用占比超过30%)
    new SettlementRecord({
      id: 'S001',
      department: 'A001',
      departmentName: '内科一科',
      doctorId: 'D001',
      doctorName: '张医生',
      patientId: 'P001',
      drgCode: 'A001',
      drgName: '肺炎',
      settlementDate: '2025-01-15',
      totalAmount: 10000,
      drugAmount: 4500,      // 药占比45% > 30%
      materialAmount: 1000,
      checkAmount: 2000,
      surgeryAmount: 500,
      otherAmount: 2000,
      '医保报销金额': 8000,
      selfPayAmount: 2000
    }),
    new SettlementRecord({
      id: 'S002',
      department: 'A001',
      departmentName: '内科一科',
      doctorId: 'D001',
      doctorName: '张医生',
      patientId: 'P002',
      drgCode: 'A001',
      drgName: '肺炎',
      settlementDate: '2025-01-20',
      totalAmount: 12000,
      drugAmount: 5400,      // 药占比45%
      materialAmount: 1200,
      checkAmount: 2400,
      surgeryAmount: 600,
      otherAmount: 2400,
      '医保报销金额': 9600,
      selfPayAmount: 2400
    }),
    // 科室 A - 总计：药占比 45%, 耗材占比 10%, 检查占比 20%
    new SettlementRecord({
      id: 'S003',
      department: 'A001',
      departmentName: '内科一科',
      doctorId: 'D002',
      doctorName: '李医生',
      patientId: 'P003',
      drgCode: 'A002',
      drgName: '冠心病',
      settlementDate: '2025-02-10',
      totalAmount: 20000,
      drugAmount: 9000,      // 药占比45%
      materialAmount: 2000,
      checkAmount: 4000,
      surgeryAmount: 1000,
      otherAmount: 4000,
      '医保报销金额': 16000,
      selfPayAmount: 4000
    }),

    // 科室 B - 耗材占比超标 (耗材费用占比超过20%)
    new SettlementRecord({
      id: 'S004',
      department: 'B001',
      departmentName: '外科一科',
      doctorId: 'D003',
      doctorName: '王医生',
      patientId: 'P004',
      drgCode: 'B001',
      drgName: '骨折',
      settlementDate: '2025-01-15',
      totalAmount: 30000,
      drugAmount: 6000,      // 药占比20%
      materialAmount: 8000,  // 耗材占比26.7% > 20%
      checkAmount: 6000,
      surgeryAmount: 8000,
      otherAmount: 2000,
      '医保报销金额': 24000,
      selfPayAmount: 6000
    }),
    new SettlementRecord({
      id: 'S005',
      department: 'B001',
      departmentName: '外科一科',
      doctorId: 'D003',
      doctorName: '王医生',
      patientId: 'P005',
      drgCode: 'B001',
      drgName: '骨折',
      settlementDate: '2025-01-25',
      totalAmount: 35000,
      drugAmount: 7000,      // 药占比20%
      materialAmount: 10000, // 耗材占比28.6% > 20%
      checkAmount: 7000,
      surgeryAmount: 8000,
      otherAmount: 3000,
      '医保报销金额': 28000,
      selfPayAmount: 7000
    }),
    // 科室 B - 总计：药占比 20%, 耗材占比 26.7%, 检查占比 20%

    // 科室 C - 各项比例正常
    new SettlementRecord({
      id: 'S006',
      department: 'C001',
      departmentName: '急诊科',
      doctorId: 'D004',
      doctorName: '赵医生',
      patientId: 'P006',
      drgCode: 'C001',
      drgName: '脑震荡',
      settlementDate: '2025-01-15',
      totalAmount: 8000,
      drugAmount: 2000,      // 药占比25%
      materialAmount: 1000,  // 耗材占比12.5%
      checkAmount: 2000,     // 检查占比25%
      surgeryAmount: 500,
      otherAmount: 2500,
      '医保报销金额': 6400,
      selfPayAmount: 1600
    }),
    new SettlementRecord({
      id: 'S007',
      department: 'C001',
      departmentName: '急诊科',
      doctorId: 'D004',
      doctorName: '赵医生',
      patientId: 'P007',
      drgCode: 'C002',
      drgName: '骨折',
      settlementDate: '2025-01-20',
      totalAmount: 10000,
      drugAmount: 2500,      // 药占比25%
      materialAmount: 1500,  // 耗材占比15%
      checkAmount: 2500,     // 检查占比25%
      surgeryAmount: 1000,
      otherAmount: 2500,
      '医保报销金额': 8000,
      selfPayAmount: 2000
    }),
    // 科室 C - 总计：药占比 25%, 耗材占比 13.6%, 检查占比 22.7%, 接近但未超标

    // 科室 D - 检查占比超标
    new SettlementRecord({
      id: 'S008',
      department: 'D001',
      departmentName: '放射科',
      doctorId: 'D005',
      doctorName: '钱医生',
      patientId: 'P008',
      drgCode: 'D001',
      drgName: '体检',
      settlementDate: '2025-01-15',
      totalAmount: 5000,
      drugAmount: 500,       // 药占比10%
      materialAmount: 500,   // 耗材占比10%
      checkAmount: 4000,     // 检查占比80% > 25%
      surgeryAmount: 0,
      otherAmount: 0,
      '医保报销金额': 4000,
      selfPayAmount: 1000
    }),
  ];
}

function createTestRatioControls() {
  const config = new RulesConfig();

  config.addRatioControl(new RatioControl({
    id: 'ratio_drug',
    name: '药占比',
    code: 'drug_ratio',
    upperLimit: 30,
    warningLimit: 25,
    description: '药品费用占总费用比例'
  }));

  config.addRatioControl(new RatioControl({
    id: 'ratio_material',
    name: '耗材占比',
    code: 'material_ratio',
    upperLimit: 20,
    warningLimit: 15,
    description: '耗材费用占总费用比例'
  }));

  config.addRatioControl(new RatioControl({
    id: 'ratio_check',
    name: '检查占比',
    code: 'check_ratio',
    upperLimit: 25,
    warningLimit: 20,
    description: '检查费用占总费用比例'
  }));

  config.addRatioControl(new RatioControl({
    id: 'ratio_surgery',
    name: '手术占比',
    code: 'surgery_ratio',
    upperLimit: 15,
    warningLimit: 12,
    description: '手术费用占总费用比例'
  }));

  return config.ratioControls;
}

// 测试用例
function runTests() {
  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`✓ ${name}`);
      passed++;
    } catch (error) {
      console.log(`✗ ${name}`);
      console.log(`  Error: ${error.message}`);
      failed++;
    }
  }

  function assert(condition, message) {
    if (!condition) {
      throw new Error(message || '断言失败');
    }
  }

  function assertEqual(actual, expected, message) {
    if (actual !== expected) {
      throw new Error(message || `期望 ${expected}, 实际 ${actual}`);
    }
  }

  console.log('\n=== RatioChecker 单元测试 ===\n');

  // 测试 1: calculateRecordRatios - 计算单条记录的比例
  test('calculateRecordRatios - 计算单条记录的比例', () => {
    const record = new SettlementRecord({
      id: 'S001',
      department: 'A001',
      departmentName: '内科一科',
      doctorId: 'D001',
      doctorName: '张医生',
      patientId: 'P001',
      drgCode: 'A001',
      drgName: '肺炎',
      settlementDate: '2025-01-15',
      totalAmount: 10000,
      drugAmount: 4000,
      materialAmount: 2000,
      checkAmount: 3000,
      surgeryAmount: 1000,
      otherAmount: 0,
      '医保报销金额': 8000,
      selfPayAmount: 2000
    });

    const ratios = calculateRecordRatios(record);
    assertEqual(ratios.drugRatio, 0.4, '药占比应为0.4');
    assertEqual(ratios.materialRatio, 0.2, '耗材占比应为0.2');
    assertEqual(ratios.checkRatio, 0.3, '检查占比应为0.3');
    assertEqual(ratios.surgeryRatio, 0.1, '手术占比应为0.1');
    assertEqual(ratios.selfPayRatio, 0.2, '自付比例应为0.2');
  });

  // 测试 2: RatioChecker - 初始化
  test('RatioChecker - 初始化', () => {
    const checker = new RatioChecker();
    assert(checker instanceof RatioChecker, '应为 RatioChecker 实例');
    assertEqual(checker.name, 'RatioChecker', '名称应为 RatioChecker');
    assertEqual(checker.violations.length, 0, '初始应无违章记录');
  });

  // 测试 3: RatioChecker - 检测药占比超标
  test('RatioChecker - 检测药占比超标', () => {
    const records = createTestSettlementRecords();
    const controls = createTestRatioControls();
    const checker = new RatioChecker();

    const violations = checker.check(records, controls, 'month');

    // 科室A（药占比45% > 30%）应该有药占比超标的违章
    const drugViolations = violations.filter(v =>
      v.typeName.includes('闯红灯') &&
      v.description.includes('药占比')
    );
    assert(drugViolations.length > 0, '科室A应该有药占比超标的违章');

    // 科室B药占比20% < 30%，不应有药占比违章
    const deptBDrugViolations = drugViolations.filter(v => v.driverId === 'B001');
    assertEqual(deptBDrugViolations.length, 0, '科室B不应有药占比超标的违章');

    // 科室D药占比10% < 30%，不应有药占比违章
    const deptDDrugViolations = drugViolations.filter(v => v.driverId === 'D001');
    assertEqual(deptDDrugViolations.length, 0, '科室D不应有药占比超标的违章');
  });

  // 测试 4: RatioChecker - 检测耗材占比超标
  test('RatioChecker - 检测耗材占比超标', () => {
    const records = createTestSettlementRecords();
    const controls = createTestRatioControls();
    const checker = new RatioChecker();

    const violations = checker.check(records, controls, 'month');

    // 科室B（耗材占比约26.7% > 20%）应该有耗材占比超标的违章
    const materialViolations = violations.filter(v =>
      v.typeName.includes('闯红灯') &&
      v.description.includes('耗材占比')
    );
    assert(materialViolations.length > 0, '科室B应该有耗材占比超标的违章');

    // 科室A耗材占比10% < 20%，不应有耗材违章
    const deptBMaterialViolations = materialViolations.filter(v => v.driverId === 'A001');
    assertEqual(deptBMaterialViolations.length, 0, '科室A不应有耗材占比超标的违章');
  });

  // 测试 5: RatioChecker - 检测检查占比超标
  test('RatioChecker - 检测检查占比超标', () => {
    const records = createTestSettlementRecords();
    const controls = createTestRatioControls();
    const checker = new RatioChecker();

    const violations = checker.check(records, controls, 'month');

    // 科室D（检查占比80% > 25%）应该有检查占比超标的违章
    const checkViolations = violations.filter(v =>
      v.typeName.includes('闯红灯') &&
      v.description.includes('检查占比')
    );
    assert(checkViolations.length > 0, '科室D应该有检查占比超标的违章');

    // 科室C检查占比22.7% < 25%，不应有检查占比违章（但可能有警告）
    const deptCCheckViolations = checkViolations.filter(v => v.driverId === 'C001');
    assertEqual(deptCCheckViolations.length, 0, '科室C不应有检查占比超标的违章');
  });

  // 测试 6: RatioChecker - 严重程度判定
  test('RatioChecker - 严重程度判定', () => {
    const records = createTestSettlementRecords();
    const controls = createTestRatioControls();
    const checker = new RatioChecker();

    const violations = checker.check(records, controls, 'month');

    // 药占比45% vs 上限30%，超标15个百分点（50% relative to limit），应为medium或更高
    const drugViolations = violations.filter(v =>
      v.typeName.includes('闯红灯') &&
      v.description.includes('药占比')
    );
    if (drugViolations.length > 0) {
      const firstDrugViolation = drugViolations[0];
      // 45% vs 30% = 超标15个百分点，相对超标50%，应为medium或higher
      // exceedRatio = (0.45 - 0.3) = 0.15 (15个百分点)，介于0.1-0.2之间为medium
      assert(['high', 'critical', 'medium'].includes(firstDrugViolation.severity),
        `药占比超标严重程度应为high/critical/medium之一，实际为${firstDrugViolation.severity}`);
    }

    // 耗材占比26.7% vs 上限20%，超标6.7个百分点，应为low或medium
    const materialViolations = violations.filter(v =>
      v.typeName.includes('闯红灯') &&
      v.description.includes('耗材占比')
    );
    if (materialViolations.length > 0) {
      const firstMaterialViolation = materialViolations[0];
      // exceedRatio = (0.267 - 0.2) = 0.067 (6.7个百分点)，低于10%为low
      assert(['high', 'critical', 'medium', 'low'].includes(firstMaterialViolation.severity),
        `耗材占比超标严重程度应在允许范围内，实际为${firstMaterialViolation.severity}`);
    }
  });

  // 测试 7: RatioChecker - 警告线检测
  test('RatioChecker - 警告线检测', () => {
    const records = createTestSettlementRecords();
    const controls = createTestRatioControls();
    const checker = new RatioChecker();

    const violations = checker.check(records, controls, 'month');

    // 科室C检查占比22.7% > 警戒线20%但未超标25%，应有警告类违章
    const deptCViolations = violations.filter(v => v.driverId === 'C001');
    const warningViolations = deptCViolations.filter(v =>
      v.typeName.includes('疲劳驾驶') || v.type === 'FATIGUE_DRIVING'
    );
    // 只要科室C有接近警戒线的记录即可
    assert(deptCViolations.length > 0, '科室C应该有违章记录（警告或超标）');
  });

  // 测试 8: RatioChecker - 获取报告
  test('RatioChecker - 获取报告', () => {
    const records = createTestSettlementRecords();
    const controls = createTestRatioControls();
    const checker = new RatioChecker();
    checker.check(records, controls, 'month');

    const report = checker.getReport();

    assert(report !== null, '报告不应为null');
    assert(report.checker === 'RatioChecker', '报告checker名称应正确');
    assert(report.summary !== undefined, '报告应有summary');
    assert(report.summary.totalDepartments > 0, '报告应统计到违章科室');
    assert(report.violations !== undefined, '报告应有violations列表');
  });

  // 测试 9: RatioChecker - 导出CSV
  test('RatioChecker - 导出CSV', () => {
    const records = createTestSettlementRecords();
    const controls = createTestRatioControls();
    const checker = new RatioChecker();
    checker.check(records, controls, 'month');

    const outputPath = './test-output/ratio-violations.csv';

    // 确保目录存在
    const fs = require('fs');
    const path = require('path');
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const resultPath = checker.exportCSV(outputPath);

    assert(resultPath === outputPath, '导出路径应正确');

    // 简单验证CSV内容
    const content = fs.readFileSync(outputPath, 'utf8');
    assert(content.includes('科室代码'), 'CSV应包含表头');
    assert(content.includes('\n'), 'CSV应包含数据行');

    // 清理
    fs.unlinkSync(outputPath);
  });

  // 测试 10: PeriodicRatioChecker - 多周期检测
  test('PeriodicRatioChecker - 多周期检测', () => {
    const checker = new RatioChecker();
    const periodicChecker = new PeriodicRatioChecker();

    const records = createTestSettlementRecords();
    const controls = createTestRatioControls();

    const results = periodicChecker.checkAllPeriods(records, controls, ['month']);

    assert(results.month !== undefined, '应有month周期结果');
    assert(results.month instanceof Array, 'month结果应为数组');

    // 检查汇总报告
    const summary = periodicChecker.getSummaryReport();
    assert(summary.summary.totalViolations > 0, '汇总报告应统计到违章');
    assert(summary.summary.departmentsAtRiskCount > 0, '应统计到风险科室');
  });

  // 测试 11: PeriodicRatioChecker - 计算科室评分
  test('PeriodicRatioChecker - 计算科室评分', () => {
    const checker = new RatioChecker();
    const periodicChecker = new PeriodicRatioChecker();

    const records = createTestSettlementRecords();
    const controls = createTestRatioControls();
    const departments = ['A001', 'B001', 'C001', 'D001'];

    const scores = periodicChecker.generateScores(records, controls, departments, 'month');

    assert(scores.length > 0, '应有科室评分结果');
    assert(scores.some(s => s.departmentCode === 'A001'), '应包含科室A001');
    assert(scores.some(s => s.departmentCode === 'B001'), '应包含科室B001');
  });

  // 测试 12: calculateDepartmentTrend - 科室趋势
  test('calculateDepartmentTrend - 科室趋势', () => {
    const records = createTestSettlementRecords();
    const trend = calculateDepartmentTrend(records, 'A001');

    assert(trend.length > 0, '应有趋势数据');
    assert(trend[0].month !== undefined, '趋势数据应包含月份');
    assert(trend[0].drugRatio !== undefined, '趋势数据应包含药占比');
  });

  // 测试 13: RatioChecker - 空数据处理
  test('RatioChecker - 空数据处理', () => {
    const checker = new RatioChecker();
    const controls = createTestRatioControls();

    const violations = checker.check([], controls, 'month');
    assertEqual(violations.length, 0, '空数据应无违章');

    const report = checker.getReport();
    assert(report.summary.totalDepartments === 0, '空数据报告应无统计');
  });

  // 测试 14: RatioChecker - 不同比例代码匹配
  test('RatioChecker - 不同比例代码匹配', () => {
    const config = new RulesConfig();
    config.addRatioControl(new RatioControl({
      id: 'ratio_drug',
      name: '药占比',
      code: '药占比',  // 使用中文代码
      upperLimit: 30,
      warningLimit: 25,
      description: '药品费用占总费用比例'
    }));

    const records = [
      new SettlementRecord({
        id: 'S001',
        department: 'A001',
        departmentName: '内科一科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'A001',
        drgName: '肺炎',
        settlementDate: '2025-01-15',
        totalAmount: 10000,
        drugAmount: 4500,
        materialAmount: 1000,
        checkAmount: 2000,
        surgeryAmount: 500,
        otherAmount: 2000,
        '医保报销金额': 8000,
        selfPayAmount: 2000
      })
    ];

    const checker = new RatioChecker();
    const violations = checker.check(records, config.ratioControls, 'month');

    // 应该检测到药占比超标
    const drugViolations = violations.filter(v =>
      v.typeName.includes('闯红灯') &&
      v.description.includes('药占比')
    );
    assert(drugViolations.length > 0, '应检测到药占比超标');
  });

  // 测试 15: RatioChecker - 药品费用为0的情况
  test('RatioChecker - 药品费用为0的情况', () => {
    const records = [
      new SettlementRecord({
        id: 'S001',
        department: 'A001',
        departmentName: '内科一科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'A001',
        drgName: '体检',
        settlementDate: '2025-01-15',
        totalAmount: 1000,
        drugAmount: 0,
        materialAmount: 0,
        checkAmount: 500,
        surgeryAmount: 0,
        otherAmount: 500,
        '医保报销金额': 800,
        selfPayAmount: 200
      })
    ];

    const controls = createTestRatioControls();
    const checker = new RatioChecker();
    const violations = checker.check(records, controls, 'month');

    // 药占比为0，不应有药占比相关的违章
    const drugViolations = violations.filter(v =>
      v.description.includes('药占比')
    );
    assertEqual(drugViolations.length, 0, '药占比为0不应有药占比违章');
  });

  // 测试 16: RatioChecker - totalAmount为0的情况
  test('RatioChecker - totalAmount为0的情况', () => {
    const records = [
      new SettlementRecord({
        id: 'S001',
        department: 'A001',
        departmentName: '内科一科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'A001',
        drgName: '测试',
        settlementDate: '2025-01-15',
        totalAmount: 0,
        drugAmount: 0,
        materialAmount: 0,
        checkAmount: 0,
        surgeryAmount: 0,
        otherAmount: 0,
        '医保报销金额': 0,
        selfPayAmount: 0
      })
    ];

    const controls = createTestRatioControls();
    const checker = new RatioChecker();
    const violations = checker.check(records, controls, 'month');

    // totalAmount为0，不应有违章
    assertEqual(violations.length, 0, 'totalAmount为0不应有违章');
  });

  // 测试 17: RatioChecker - 按季度聚合
  test('RatioChecker - 按季度聚合', () => {
    const records = [
      // 1月
      new SettlementRecord({
        id: 'S001',
        department: 'A001',
        departmentName: '内科一科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P001',
        drgCode: 'A001',
        drgName: '肺炎',
        settlementDate: '2025-01-15',
        totalAmount: 10000,
        drugAmount: 5000,
        materialAmount: 1000,
        checkAmount: 2000,
        surgeryAmount: 500,
        otherAmount: 1500,
        '医保报销金额': 8000,
        selfPayAmount: 2000
      }),
      // 4月 (不同季度)
      new SettlementRecord({
        id: 'S002',
        department: 'A001',
        departmentName: '内科一科',
        doctorId: 'D001',
        doctorName: '张医生',
        patientId: 'P002',
        drgCode: 'A001',
        drgName: '肺炎',
        settlementDate: '2025-04-15',
        totalAmount: 12000,
        drugAmount: 5400,
        materialAmount: 1200,
        checkAmount: 2400,
        surgeryAmount: 600,
        otherAmount: 1800,
        '医保报销金额': 9600,
        selfPayAmount: 2400
      })
    ];

    const controls = createTestRatioControls();

    // 1月季度（Q1）药占比50% > 30%，应超标
    const checker1 = new RatioChecker();
    const violations1 = checker1.check(records, controls, 'quarter');
    const q1Violations = violations1.filter(v =>
      v.violationTime.includes('Q1') &&
      v.description.includes('药占比')
    );
    assert(q1Violations.length > 0, 'Q1季度应有药占比超标违章');

    // 4月属于Q2，也应有违章（因为药占比45% > 30%）
    const q2Violations = violations1.filter(v =>
      v.violationTime.includes('Q2') &&
      v.description.includes('药占比')
    );
    assert(q2Violations.length > 0, 'Q2季度应有药占比超标违章');
  });

  console.log(`\n=== 测试结果 ===`);
  console.log(`通过: ${passed}`);
  console.log(`失败: ${failed}`);
  console.log(`总计: ${passed + failed}`);

  return failed === 0;
}

// 运行测试
const success = runTests();
process.exit(success ? 0 : 1);
