/**
 * 驾驶评分引擎单元测试
 * 测试 ScoringEngine 类的功能
 */

const { ScoringEngine, PENALTY_RULES, LICENSE_STATUS, LICENSE_CLASSES } = require('../../src/engine/scoring');
const { Driver, ViolationRecord, ViolationType } = require('../../src/engine/quota-model');

// 创建测试违章记录的辅助函数
function createViolation(type, driverId, driverName, violationTime, violationAmount, limitValue, exceedRatio, severity) {
  return new ViolationRecord({
    id: `V_TEST_${Date.now()}`,
    type,
    typeName: type,
    driverId,
    driverName,
    violationTime,
    violationAmount,
    limitValue,
    exceedRatio,
    severity,
    description: `测试违章`,
    ruleViolated: '测试规则'
  });
}

// 创建测试驾驶员的辅助函数
function createDriver(id, name, type, violations = []) {
  return new Driver({
    id,
    name,
    type,
    violations
  });
}

/**
 * 测试违章扣分规则
 */
function testPenaltyRules() {
  console.log('测试: 违章扣分规则');

  const engine = new ScoringEngine();

  // 测试超速扣分
  console.log('  超速扣分测试:');
  const super10 = engine.calculateViolationPenalty(createViolation(
    ViolationType.SPEEDING,
    'dept_001', '内科', '2025-01-01', 1000, 10000, 0.05, 'low'
  ));
  console.log(`    超支5% (免责阈值内): ${super10}分 (预期: 0)`);

  const super20 = engine.calculateViolationPenalty(createViolation(
    ViolationType.SPEEDING,
    'dept_001', '内科', '2025-01-01', 2000, 10000, 0.20, 'medium'
  ));
  console.log(`    超支20%: ${super20}分 (预期: 5)`);

  const super50 = engine.calculateViolationPenalty(createViolation(
    ViolationType.SPEEDING,
    'dept_001', '内科', '2025-01-01', 5000, 10000, 0.50, 'high'
  ));
  console.log(`    超支50%: ${super50}分 (预期: 10)`);

  const super100 = engine.calculateViolationPenalty(createViolation(
    ViolationType.SPEEDING,
    'dept_001', '内科', '2025-01-01', 10000, 10000, 1.00, 'critical'
  ));
  console.log(`    超支100%: ${super100}分 (预期: 15)`);

  const super200 = engine.calculateViolationPenalty(createViolation(
    ViolationType.SPEEDING,
    'dept_001', '内科', '2025-01-01', 20000, 10000, 2.00, 'critical'
  ));
  console.log(`    超支200%: ${super200}分 (预期: 20)`);

  // 测试酒驾扣分 (固定20分)
  const drunk = engine.calculateViolationPenalty(createViolation(
    ViolationType.DRUNK_DRIVING,
    'dept_001', '内科', '2025-01-01', 0, 0, 0, 'critical'
  ));
  console.log(`    酒驾: ${drunk}分 (预期: 20)`);

  console.log('  违章扣分规则测试完成');
  console.log();
}

/**
 * 测试驾驶员评分计算
 */
function testDriverScoreCalculation() {
  console.log('测试: 驾驶员评分计算');

  const engine = new ScoringEngine();

  // 测试1: 无违章，满分
  console.log('  测试1: 无违章 (满分12分)');
  const driver1 = createDriver('dept_001', '内科1科', 'department', []);
  const score1 = engine.calculateDriverScore(driver1);
  console.log(`    评分: ${score1.score} 分 (预期: 12)`);
  console.log(`    状态: ${score1.licenseStatus} (预期: good)`);
  console.log(`    状态名称: ${score1.licenseStatusName} (预期: 良好)`);
  console.log();

  // 测试2: 1次轻微违章
  console.log('  测试2: 1次轻微违章 (超支20%)');
  const driver2 = createDriver('dept_002', '外科2科', 'department', [
    createViolation(ViolationType.SPEEDING, 'dept_002', '外科2科', '2025-01-01', 2000, 10000, 0.20, 'medium')
  ]);
  const score2 = engine.calculateDriverScore(driver2);
  console.log(`    评分: ${score2.score} 分 (预期: 7, 扣5分)`);
  console.log(`    状态: ${score2.licenseStatus} (预期: warning)`);
  console.log();

  // 测试3: 多次违章
  console.log('  测试3: 多次违章');
  const violations3 = [
    createViolation(ViolationType.SPEEDING, 'dept_003', '内科3科', '2025-01-01', 2000, 10000, 0.20, 'medium'),
    createViolation(ViolationType.SPEEDING, 'dept_003', '内科3科', '2025-02-01', 3000, 10000, 0.30, 'high'),
    createViolation(ViolationType.RUNNING_RED_LIGHT, 'dept_003', '内科3科', '2025-03-01', 5000, 10000, 0.50, 'critical')
  ];
  const driver3 = createDriver('dept_003', '内科3科', 'department', violations3);
  const score3 = engine.calculateDriverScore(driver3);
  console.log(`    评分: ${score3.score} 分 (预期: ~0, 扣5+10+15=30分)`);
  console.log(`    状态: ${score3.licenseStatus} (预期: revoked)`);
  console.log(`    状态名称: ${score3.licenseStatusName} (预期: 吊销)`);
  console.log();

  // 测试4: 酒驾 (直接吊销)
  console.log('  测试4: 酒驾 (20分处罚)');
  const driver4 = createDriver('dept_004', '急诊科', 'department', [
    createViolation(ViolationType.DRUNK_DRIVING, 'dept_004', '急诊科', '2025-01-01', 0, 0, 0, 'critical')
  ]);
  const score4 = engine.calculateDriverScore(driver4);
  console.log(`    评分: ${score4.score} 分 (预期: 0-2)`);
  console.log(`    状态: ${score4.licenseStatus} (预期: revoked)`);
  console.log();

  // 测试5: 详细处罚记录
  console.log('  测试5: 详细处罚记录');
  const driver5 = createDriver('dept_005', 'ICU', 'department', [
    createViolation(ViolationType.SPEEDING, 'dept_005', 'ICU', '2025-01-01', 5000, 10000, 0.50, 'high')
  ]);
  const score5 = engine.calculateDriverScore(driver5);
  console.log(`    评分: ${score5.score} 分`);
  console.log(`    扣分明细: ${score5.detailedPenalties.length} 条记录`);
  if (score5.detailedPenalties.length > 0) {
    console.log(`    第1条扣分: ${score5.detailedPenalties[0].penalty} 分`);
  }
  console.log();

  console.log('  驾驶员评分计算测试完成');
  console.log();
}

/**
 * 测试驾照状态判定
 */
function testLicenseStatus() {
  console.log('测试: 驾照状态判定');

  const engine = new ScoringEngine();

  const statusTests = [
    { score: 12, expected: 'good' },
    { score: 11, expected: 'good' },
    { score: 10, expected: 'good' },
    { score: 9, expected: 'good' },
    { score: 8, expected: 'warning' },
    { score: 7, expected: 'warning' },
    { score: 6, expected: 'warning' },
    { score: 5, expected: 'suspended' },
    { score: 4, expected: 'suspended' },
    { score: 3, expected: 'suspended' },
    { score: 2, expected: 'revoked' },
    { score: 1, expected: 'revoked' },
    { score: 0, expected: 'revoked' }
  ];

  for (const test of statusTests) {
    const status = engine.getLicenseStatus(test.score);
    const statusName = engine.getLicenseStatusName(status);
    const pass = status === test.expected ? 'pass' : 'fail';
    console.log(`    分数 ${test.score}: ${status} (${statusName}) - ${pass} (预期: ${test.expected})`);
  }

  console.log();
}

/**
 * 测试批量评分
 */
function testBatchScoring() {
  console.log('测试: 批量评分');

  const engine = new ScoringEngine();

  const drivers = [
    createDriver('dept_001', '内科1科', 'department', []),
    createDriver('dept_002', '外科2科', 'department', [
      createViolation(ViolationType.SPEEDING, 'dept_002', '外科2科', '2025-01-01', 2000, 10000, 0.20, 'medium')
    ]),
    createDriver('dept_003', 'ICU', 'department', [
      createViolation(ViolationType.DRUNK_DRIVING, 'dept_003', 'ICU', '2025-01-01', 0, 0, 0, 'critical')
    ])
  ];

  const scores = engine.calculateBatchScores(drivers);

  console.log(`    评分人数: ${scores.length}`);
  console.log(`    最高分: ${Math.max(...scores.map(s => s.score))}`);
  console.log(`    最低分: ${Math.min(...scores.map(s => s.score))}`);
  console.log();

  for (const score of scores) {
    console.log(`    ${score.driverName}: ${score.score}分 [${score.licenseStatusName}]`);
  }

  console.log('  批量评分测试完成');
  console.log();
}

/**
 * 测试评分报告生成
 */
function testScoreReportGeneration() {
  console.log('测试: 评分报告生成');

  const engine = new ScoringEngine();

  const drivers = [];

  // 创建10个科室
  for (let i = 0; i < 10; i++) {
    const violations = [];
    const randomViolations = Math.floor(Math.random() * 5);

    for (let j = 0; j < randomViolations; j++) {
      const exceedRatio = Math.random();
      const severity = exceedRatio > 0.5 ? 'critical' : exceedRatio > 0.2 ? 'high' : exceedRatio > 0.1 ? 'medium' : 'low';
      violations.push(createViolation(
        Math.random() > 0.8 ? ViolationType.DRUNK_DRIVING : ViolationType.SPEEDING,
        `dept_${i}`,
        `科室${i + 1}`,
        `2025-0${j + 1}-01`,
        exceedRatio * 10000,
        10000,
        exceedRatio,
        severity
      ));
    }

    drivers.push(createDriver(`dept_${i}`, `科室${i + 1}`, 'department', violations));
  }

  const report = engine.generateScoreReport(drivers);

  console.log(`    报告ID: ${report.reportId}`);
  console.log(`    生成时间: ${report.generatedAt}`);
  console.log(`    总评分人数: ${report.summary.totalDrivers}`);
  console.log(`    平均分数: ${report.summary.averageScore}`);
  console.log(`    优秀 (9-12分): ${report.summary.statusDistribution.good} 人`);
  console.log(`    警告 (6-8分): ${report.summary.statusDistribution.warning} 人`);
  console.log(`    暂扣 (3-5分): ${report.summary.statusDistribution.suspended} 人`);
  console.log(`    吊销 (0-2分): ${report.summary.statusDistribution.revoked} 人`);
  console.log();

  // 检查排名
  console.log('    排名前3:');
  for (let i = 0; i < 3; i++) {
    const item = report.rankedScores[i];
    console.log(`      ${i + 1}. ${item.driverName}: ${item.score}分 [${item.licenseStatusName}]`);
  }

  console.log('  评分报告生成测试完成');
  console.log();
}

/**
 * 测试驾照等级
 */
function testLicenseClass() {
  console.log('测试: 驾照等级');

  const engine = new ScoringEngine();

  // 测试不同分数和类型的等级
  const tests = [
    { type: 'department', score: 12, desc: '科室+满分' },
    { type: 'department', score: 6, desc: '科室+警告分' },
    { type: 'doctor', score: 12, desc: '医生+满分' },
    { type: 'doctor', score: 2, desc: '医生+吊销分' }
  ];

  for (const test of tests) {
    const driver = new Driver({
      id: 'test_driver',
      name: '测试医生',
      type: test.type,
      医医生资历年数: 8
    });
    driver.score = test.score;

    const grade = engine.getLicenseClass(driver, test.score);
    console.log(`    ${test.desc}: 等级 ${grade}`);
  }

  console.log('  驾照等级测试完成');
  console.log();
}

/**
 * 测试违章类型特定扣分
 */
function testViolationTypePenalties() {
  console.log('测试: 违章类型特定扣分');

  const engine = new ScoringEngine();

  const tests = [
    {
      type: ViolationType.SPEEDING,
      ratio: 0.30,
      name: '超速30%',
      expectedMin: 5,
      expectedMax: 10
    },
    {
      type: ViolationType.RUNNING_RED_LIGHT,
      ratio: 0.30,
      name: '闯红灯(一般)',
      expectedMin: 15,
      expectedMax: 20
    },
    {
      type: ViolationType.RUNNING_RED_LIGHT,
      ratio: 0.60,
      name: '闯红灯(严重)',
      expectedMin: 15,
      expectedMax: 20
    },
    {
      type: ViolationType.DRUNK_DRIVING,
      ratio: 0,
      name: '酒驾',
      expectedMin: 20,
      expectedMax: 20
    }
  ];

  for (const test of tests) {
    const penalty = engine.calculateViolationPenalty(createViolation(
      test.type,
      'test',
      '测试',
      '2025-01-01',
      1000,
      10000,
      test.ratio,
      'high'
    ));
    console.log(`    ${test.name}: ${penalty}分 (预期: ${test.expectedMin}-${test.expectedMax})`);
  }

  console.log('  违章类型特定扣分测试完成');
  console.log();
}

/**
 * 运行所有测试
 */
function runAllTests() {
  console.log('='.repeat(60));
  console.log('驾驶评分引擎测试套件');
  console.log('='.repeat(60));
  console.log();

  try {
    testPenaltyRules();
    testDriverScoreCalculation();
    testLicenseStatus();
    testBatchScoring();
    testScoreReportGeneration();
    testLicenseClass();
    testViolationTypePenalties();

    console.log('='.repeat(60));
    console.log('所有测试完成');
    console.log('='.repeat(60));
  } catch (error) {
    console.error(`测试失败: ${error.message}`);
    console.error(error.stack);
    process.exit(1);
  }
}

// 导出测试函数
module.exports = {
  runAllTests,
  testPenaltyRules,
  testDriverScoreCalculation,
  testLicenseStatus,
  testBatchScoring,
  testScoreReportGeneration,
  testLicenseClass,
  testViolationTypePenalties
};

// 如果直接运行，则执行所有测试
if (require.main === module) {
  runAllTests();
}
