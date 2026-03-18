#!/usr/bin/env node
/**
 * 驾驶评分 CLI 工具
 * 用法：node score-driver.js [options]
 *
 * 选项：
 *   -s, --settlement <file>   结算数据文件 (CSV/Excel)
 *   -q, --quotas <file>       定额配置文件 (JSON)
 *   -o, --output <dir>        输出目录
 *   -f, --format <format>     输出格式 (json,csv) (默认: json)
 *   -t, --type <type>         评分类型 (driver,department,doctor,drg) (默认: driver)
 *   -v, --verbose             详细输出
 *   -h, --help                显示帮助
 */

const { Command } = require('commander');
const { DataLoader } = require('../src/utils/data-loader');
const { RulesConfigManager } = require('../src/engine/rules-config');
const { ViolationIterator } = require('../src/engine/violation-iterator');
const { ScoringEngine } = require('../src/engine/scoring');
const { Driver } = require('../src/engine/quota-model');
const fs = require('fs');
const path = require('path');

const program = new Command();

program
  .name('score-driver')
  .description('医保驾驶评分工具 - 计算科室/医生的"驾驶评分"')
  .version('1.0.0')
  .option('-s, --settlement <file>', '结算数据文件 (CSV/Excel)')
  .option('-q, --quotas <file>', '定额配置文件 (JSON)')
  .option('-o, --output <dir>', '输出目录', 'output')
  .option('-f, --format <format>', '输出格式 (json,csv)', /^(json|csv)$/i, 'json')
  .option('-t, --type <type>', '评分类型 (driver,department,doctor,drg)', /^(driver|department|doctor|drg)$/i, 'driver')
  .option('-v, --verbose', '详细输出')
  .helpOption('-h, --help', '显示帮助');

/**
 * 主函数
 */
async function main() {
  // 解析命令行参数
  program.parse(process.argv);
  const options = program.opts();

  // 检查必需参数
  if (!options.settlement || !options.quotas) {
    console.error('错误: 需要提供 -s (settlement) 和 -q (quotas) 参数');
    program.help();
    process.exit(1);
  }

  const settlementFile = options.settlement;
  const quotasFile = options.quotas;
  const outputDir = options.output || 'output';
  const outputFormat = (options.format || 'json').toLowerCase();
  const scoreType = (options.type || 'driver').toLowerCase();
  const verbose = options.verbose || false;

  console.log('='.repeat(60));
  console.log('医保驾驶评分工具');
  console.log('='.repeat(60));
  console.log();

  // 加载数据
  const dataLoader = new DataLoader();

  // 1. 加载结算数据
  if (verbose) console.log(`加载结算数据: ${settlementFile}`);
  let settlementRecords;
  try {
    if (settlementFile.endsWith('.csv')) {
      settlementRecords = await dataLoader.loadCSV(settlementFile);
    } else if (settlementFile.endsWith('.xlsx') || settlementFile.endsWith('.xls')) {
      settlementRecords = await dataLoader.loadExcel(settlementFile);
    } else {
      settlementRecords = await dataLoader.loadJSON(settlementFile);
    }
    console.log(`已加载 ${settlementRecords.length} 条结算记录`);
  } catch (error) {
    console.error(`加载结算数据失败: ${error.message}`);
    process.exit(1);
  }

  console.log();

  // 2. 加载定额配置并运行违章检测
  const configManager = new RulesConfigManager();
  if (verbose) console.log(`加载定额配置: ${quotasFile}`);

  try {
    const quotasData = JSON.parse(fs.readFileSync(quotasFile, 'utf8'));
    configManager.loadConfig(quotasData);
  } catch (error) {
    console.error(`加载定额配置失败: ${error.message}`);
    process.exit(1);
  }

  // 3. 运行违章检测以获取违章记录
  if (verbose) console.log('运行违章检测...');

  const iterator = new ViolationIterator();
  const report = iterator.runAllChecks(
    settlementRecords,
    {
      departmentQuotas: configManager.config.departmentQuotas,
      drgQuotas: configManager.config.drgQuotas,
      itemQuotas: configManager.config.itemQuotas,
      ratioControls: configManager.config.ratioControls
    },
    ['month']
  );

  console.log(`检测到 ${report.summary.totalViolations} 条违章记录`);
  console.log();

  // 4. 获取评分对象
  const scoringEngine = new ScoringEngine();

  // 5. 根据类型生成驾驶员对象
  let drivers = [];

  if (scoreType === 'driver' || scoreType === 'department') {
    // 按科室评分
    const deptViolations = {};
    for (const v of report.violations) {
      if (!deptViolations[v.driverId]) {
        deptViolations[v.driverId] = {
          driverId: v.driverId,
          driverName: v.driverName,
          type: 'department',
          violations: []
        };
      }
      deptViolations[v.driverId].violations.push(v);
    }

    drivers = Object.values(deptViolations).map(d => new Driver({
      id: d.driverId,
      name: d.driverName,
      type: d.type,
      violations: d.violations
    }));
  } else if (scoreType === 'doctor') {
    // 按医生评分
    const doctorViolations = {};
    for (const v of report.violations) {
      // 从driverId提取医生ID (格式: dept_id_doctor_id)
      const parts = v.driverId.split('_');
      const doctorId = parts.length > 2 ? parts[parts.length - 1] : v.driverId;

      if (!doctorViolations[doctorId]) {
        doctorViolations[doctorId] = {
          driverId: doctorId,
          driverName: v.driverName,
          type: 'doctor',
          violations: []
        };
      }
      doctorViolations[doctorId].violations.push(v);
    }

    drivers = Object.values(doctorViolations).map(d => new Driver({
      id: d.driverId,
      name: d.driverName,
      type: d.type,
      violations: d.violations
    }));
  } else if (scoreType === 'drg') {
    // 按病种评分
    const drgViolations = {};
    for (const v of report.violations) {
      if (!drgViolations[v.driverId]) {
        drgViolations[v.driverId] = {
          driverId: v.driverId,
          driverName: v.driverName,
          type: 'drg',
          violations: []
        };
      }
      drgViolations[v.driverId].violations.push(v);
    }

    drivers = Object.values(drgViolations).map(d => new Driver({
      id: d.driverId,
      name: d.driverName,
      type: d.type,
      violations: d.violations
    }));
  }

  // 6. 计算评分
  if (verbose) console.log('计算驾驶评分...');

  const scoreReport = scoringEngine.generateScoreReport(drivers);

  // 7. 输出结果
  console.log();
  console.log('='.repeat(60));
  console.log('评分结果摘要');
  console.log('='.repeat(60));
  console.log();

  console.log(`参评人数: ${scoreReport.summary.totalDrivers}`);
  console.log(`平均分数: ${scoreReport.summary.averageScore}`);
  console.log();

  console.log('分数分布:');
  console.log(`  - 优秀 (9-12分): ${scoreReport.summary.statusDistribution.good || 0} 人`);
  console.log(`  - 警告 (6-8分):  ${scoreReport.summary.statusDistribution.warning || 0} 人`);
  console.log(`  - 暂扣 (3-5分):  ${scoreReport.summary.statusDistribution.suspended || 0} 人`);
  console.log(`  - 吊销 (0-2分):  ${scoreReport.summary.statusDistribution.revoked || 0} 人`);
  console.log();

  // 输出排名
  console.log('='.repeat(60));
  console.log('驾驶评分排名 (Top 10)');
  console.log('='.repeat(60));
  console.log();

  console.log('排名  驾驶员            分数   等级  状态      违章次数');
  console.log('-'.repeat(60));

  const topCount = Math.min(10, scoreReport.rankedScores.length);
  for (let i = 0; i < topCount; i++) {
    const item = scoreReport.rankedScores[i];
    const grade = scoringEngine.getScoreGrade(item.score);
    console.log(
      String(i + 1).padEnd(5) +
      item.driverName.padEnd(18) +
      String(item.score).padEnd(6) +
      grade.padEnd(5) +
      item.licenseStatusName.padEnd(9) +
      String(item.violationCount).padEnd(10)
    );
  }

  console.log();

  // 检查输出目录
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // 8. 生成输出文件
  const baseName = `driver-score_${new Date().toISOString().slice(0, 10)}`;
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

  if (outputFormat === 'json') {
    const jsonFile = path.join(outputDir, `${baseName}_${timestamp}.json`);
    fs.writeFileSync(jsonFile, JSON.stringify(scoreReport, null, 2));
    console.log(`JSON 报告: ${jsonFile}`);
  } else if (outputFormat === 'csv') {
    const csvFile = path.join(outputDir, `${baseName}_${timestamp}.csv`);
    // 生成 CSV
    const headers = ['排名', '驾驶员ID', '驾驶员名称', '类型', '分数', '等级', '状态', '违章次数', '驾照状态'];
    const rows = [headers.join(',')];

    for (let i = 0; i < scoreReport.rankedScores.length; i++) {
      const item = scoreReport.rankedScores[i];
      const grade = scoringEngine.getScoreGrade(item.score);
      const row = [
        i + 1,
        item.driverId,
        `"${item.driverName}"`,
        item.driverType,
        item.score,
        grade,
        item.licenseStatus,
        item.violationCount,
        item.licenseStatusName
      ].join(',');
      rows.push(row);
    }

    fs.writeFileSync(csvFile, rows.join('\n'), 'utf8');
    console.log(`CSV 报告: ${csvFile}`);
  }

  console.log();

  // 高风险科室/医生
  const highRiskCount = scoreReport.summary.highestRisk.length;
  if (highRiskCount > 0) {
    console.log('='.repeat(60));
    console.log(`高风险驾驶员 (${highRiskCount} 人)`);
    console.log('='.repeat(60));
    console.log();

    for (const item of scoreReport.summary.highestRisk) {
      console.log(`  - ${item.driverName} (${item.driverId}): ${item.score}分 [${item.licenseStatusName}]`);
    }

    console.log();
  }

  // 详细统计
  if (verbose) {
    console.log('='.repeat(60));
    console.log('详细评分统计');
    console.log('='.repeat(60));
    console.log();

    // 按状态详细信息
    for (const [status, info] of Object.entries(scoreReport.statusDetails)) {
      console.log(`${status}: ${info.count} 人, 平均分: ${info.averageScore}`);
      for (const driver of info.drivers) {
        console.log(`  - ${driver.driverName}: ${driver.score}分`);
      }
    }
  }

  console.log('='.repeat(60));
  console.log('评分完成');
  console.log('='.repeat(60));
}

// 执行
if (require.main === module) {
  main().catch(err => {
    console.error(`错误: ${err.message}`);
    process.exit(1);
  });
}

module.exports = { main };
