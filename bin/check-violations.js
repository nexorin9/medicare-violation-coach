#!/usr/bin/env node
/**
 * 违章检测 CLI 工具
 * 用法：node check-violations.js [options]
 *
 * 选项：
 *   -s, --settlement <file>   结算数据文件 (CSV/Excel)
 *   -q, --quotas <file>       定额配置文件 (JSON)
 *   -p, --periods <periods>   分析周期 (comma-separated: month,quarter,year)
 *   -o, --output <dir>        输出目录
 *   -f, --format <format>     输出格式 (json,csv,html) (默认: json)
 *   -v, --verbose             详细输出
 *   -h, --help                显示帮助
 */

const { Command } = require('commander');
const { DataLoader } = require('../src/utils/data-loader');
const { RulesConfigManager } = require('../src/engine/rules-config');
const { ViolationIterator } = require('../src/engine/violation-iterator');
const fs = require('fs');
const path = require('path');

const program = new Command();

program
  .name('check-violations')
  .description('医保违章检测工具 - 将医保定额规则比作交通法规')
  .version('1.0.0')
  .option('-s, --settlement <file>', '结算数据文件 (CSV/Excel)')
  .option('-q, --quotas <file>', '定额配置文件 (JSON)')
  .option('-p, --periods <periods>', '分析周期 (comma-separated: month,quarter,year)', 'month')
  .option('-o, --output <dir>', '输出目录', 'output')
  .option('-f, --format <format>', '输出格式 (json,csv,html)', /^(json|csv|html)$/i, 'json')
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
  const periods = (options.periods || 'month').split(',').map(p => p.trim());
  const outputDir = options.output || 'output';
  const outputFormat = (options.format || 'json').toLowerCase();
  const verbose = options.verbose || false;

  console.log('='.repeat(60));
  console.log('医保违章检测工具');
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

  // 2. 加载定额配置
  const configManager = new RulesConfigManager();
  if (verbose) console.log(`加载定额配置: ${quotasFile}`);

  try {
    const quotasData = JSON.parse(fs.readFileSync(quotasFile, 'utf8'));
    configManager.loadConfig(quotasData);

    const rulesSummary = configManager.getRulesSummary();
    console.log(`已加载规则配置:`);
    console.log(`  - 科室定额: ${rulesSummary.departmentQuotas} 个`);
    console.log(`  - 病种定额: ${rulesSummary.drgQuotas} 个`);
    console.log(`  - 项目定额: ${rulesSummary.itemQuotas} 个`);
    console.log(`  - 比例控制: ${rulesSummary.ratioControls} 个`);
  } catch (error) {
    console.error(`加载定额配置失败: ${error.message}`);
    process.exit(1);
  }

  console.log();
  console.log(`分析周期: ${periods.join(', ')}`);
  console.log();

  // 3. 运行违章检测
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
    periods
  );

  // 4. 输出结果
  console.log();
  console.log('='.repeat(60));
  console.log('检测结果摘要');
  console.log('='.repeat(60));
  console.log();

  console.log(`总违章次数: ${report.summary.totalViolations}`);
  console.log(`总超支金额: ${report.summary.totalExceedAmountFormatted}`);
  console.log();
  console.log('按严重程度统计:');
  console.log(`  - 严重 (critical): ${report.summary.violationsBySeverity.critical}`);
  console.log(`  - 较高 (high): ${report.summary.violationsBySeverity.high}`);
  console.log(`  - 中等 (medium): ${report.summary.violationsBySeverity.medium}`);
  console.log(`  - 轻微 (low): ${report.summary.violationsBySeverity.low}`);
  console.log();

  // 检查输出目录
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // 生成输出文件
  const baseName = `violation-report_${new Date().toISOString().slice(0, 10)}`;
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

  if (outputFormat === 'json') {
    const jsonFile = path.join(outputDir, `${baseName}_${timestamp}.json`);
    fs.writeFileSync(jsonFile, JSON.stringify(report, null, 2));
    console.log(`JSON 报告: ${jsonFile}`);
  } else if (outputFormat === 'csv') {
    const csvFile = path.join(outputDir, `${baseName}_${timestamp}.csv`);
    iterator.exportCSV(csvFile);
    console.log(`CSV 报告: ${csvFile}`);
  } else if (outputFormat === 'html') {
    const htmlFile = path.join(outputDir, `${baseName}_${timestamp}.html`);
    fs.writeFileSync(htmlFile, iterator.generateHTMLReport());
    console.log(`HTML 报告: ${htmlFile}`);
  }

  console.log();

  // 输出违章科室排名
  if (report.byDriver.length > 0) {
    console.log('='.repeat(60));
    console.log('违章科室排名 (Top 10)');
    console.log('='.repeat(60));
    console.log();

    console.log('排名  科室          违章次数   超支金额       状态      ');
    console.log('-'.repeat(60));

    const topCount = Math.min(10, report.byDriver.length);
    for (let i = 0; i < topCount; i++) {
      const driver = report.byDriver[i];
      console.log(
        String(i + 1).padEnd(5) +
        driver.driverName.padEnd(15) +
        String(driver.totalViolations).padEnd(10) +
        String(driver.totalExceedAmount.toFixed(2)).padEnd(15) +
        driver.licenseStatus.padEnd(10)
      );
    }

    console.log();
  }

  // 输出违章类型分布
  if (report.byType.length > 0) {
    console.log('='.repeat(60));
    console.log('违章类型分布');
    console.log('='.repeat(60));
    console.log();

    console.log('类型                         次数       超支金额       ');
    console.log('-'.repeat(60));

    for (const type of report.byType) {
      console.log(
        type.typeName.padEnd(30) +
        String(type.count).padEnd(10) +
        String(type.totalAmount.toFixed(2)).padEnd(15)
      );
    }

    console.log();
  }

  // 详细统计
  if (verbose) {
    console.log('='.repeat(60));
    console.log('详细检测统计');
    console.log('='.repeat(60));
    console.log();

    const stats = iterator.getCheckResults();
    for (const [key, result] of Object.entries(stats.byChecker)) {
      console.log(`${key}: ${result.count} 条违章`);
    }
  }

  console.log('='.repeat(60));
  console.log('检测完成');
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
