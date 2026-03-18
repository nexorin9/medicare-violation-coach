/**
 * 违章行为检测迭代器
 * 整合各类检测器，生成完整违章报告
 * 交通法规类比：将医保定额规则比作交通法规，科室比作驾驶员
 */

const { DepartmentQuotaChecker, PeriodicDepartmentChecker } = require('./quota-checker');
const { DrgQuotaChecker, PeriodicDrgChecker } = require('./drg-checker');
const { ItemQuotaChecker, PeriodicItemChecker } = require('./item-checker');
const { RatioChecker, PeriodicRatioChecker } = require('./ratio-checker');
const { ViolationRecord, ViolationType } = require('./quota-model');
const fs = require('fs');
const path = require('path');

/**
 * ViolationIterator - 违章检测迭代器
 * 整合所有检测器，统一输出违章报告
 */
class ViolationIterator {
  constructor() {
    this.departmentChecker = new DepartmentQuotaChecker();
    this.drgChecker = new DrgQuotaChecker();
    this.itemChecker = new ItemQuotaChecker();
    this.ratioChecker = new RatioChecker();
    this.allViolations = [];
    this.checkResults = {};
  }

  /**
   * 运行所有检测器
   * @param {SettlementRecord[]} settlementRecords - 结算记录
   * @param {Object} quotas - 定额配置 (departmentQuotas, drgQuotas, itemQuotas, ratioControls)
   * @param {string[]} periods - 分析周期数组
   * @returns {Object} 违章报告
   */
  runAllChecks(settlementRecords, quotas, periods = ['month']) {
    this.allViolations = [];
    this.checkResults = {};

    for (const period of periods) {
      // 1. 科室定额检测
      const deptViolations = this.departmentChecker.check(
        settlementRecords,
        quotas.departmentQuotas || [],
        period
      );
      this.checkResults[`department_${period}`] = {
        checker: 'DepartmentQuotaChecker',
        period: period,
        count: deptViolations.length,
        violations: deptViolations
      };
      this.allViolations.push(...deptViolations);

      // 2. 病种定额检测
      const drgViolations = this.drgChecker.check(
        settlementRecords,
        quotas.drgQuotas || [],
        period
      );
      this.checkResults[`drg_${period}`] = {
        checker: 'DrgQuotaChecker',
        period: period,
        count: drgViolations.length,
        violations: drgViolations
      };
      this.allViolations.push(...drgViolations);

      // 3. 项目定额检测
      const itemViolations = this.itemChecker.check(
        settlementRecords,
        quotas.itemQuotas || [],
        period
      );
      this.checkResults[`item_${period}`] = {
        checker: 'ItemQuotaChecker',
        period: period,
        count: itemViolations.length,
        violations: itemViolations
      };
      this.allViolations.push(...itemViolations);

      // 4. 比例控制检测
      const ratioViolations = this.ratioChecker.check(
        settlementRecords,
        quotas.ratioControls || [],
        period
      );
      this.checkResults[`ratio_${period}`] = {
        checker: 'RatioChecker',
        period: period,
        count: ratioViolations.length,
        violations: ratioViolations
      };
      this.allViolations.push(...ratioViolations);
    }

    // 5. 去重和汇总
    this.removeDuplicateViolations();
    this.enrichViolations();

    return this.generateReport();
  }

  /**
   * 去重违章记录
   * 同一科室在同一周期的同类违章去重，保留最严重的一条
   */
  removeDuplicateViolations() {
    const seen = new Map();

    this.allViolations = this.allViolations.filter(violation => {
      const key = `${violation.driverId}|${violation.type}|${violation.violationTime}`;

      if (!seen.has(key)) {
        seen.set(key, violation);
        return true;
      }

      // 如果已存在，保留严重程度更高的
      const existing = seen.get(key);
      if (this.getSeverityOrder(violation.severity) > this.getSeverityOrder(existing.severity)) {
        seen.set(key, violation);
        return true;
      }

      return false;
    });

    // 重新构建数组
    this.allViolations = Array.from(seen.values());
  }

  /**
   * 获取严重程度顺序（用于比较）
   */
  getSeverityOrder(severity) {
    const order = { critical: 4, high: 3, medium: 2, low: 1 };
    return order[severity] || 0;
  }

  /**
   * 丰富违章记录（添加额外信息）
   */
  enrichViolations() {
    // 按严重程度和金额排序
    this.allViolations.sort((a, b) => {
      const severityDiff = this.getSeverityOrder(b.severity) - this.getSeverityOrder(a.severity);
      if (severityDiff !== 0) return severityDiff;
      return b.violationAmount - a.violationAmount;
    });

    // 添加序号
    this.allViolations.forEach((v, index) => {
      v.sequence = index + 1;
    });
  }

  /**
   * 生成完整违章报告
   */
  generateReport() {
    const summary = this.aggregateSummary();
    const byDriver = this.groupByDriver();
    const byType = this.groupByType();

    return {
      reportId: `VR_${Date.now()}`,
      generatedAt: new Date().toISOString(),
      summary: summary,
      byDriver: byDriver,
      byType: byType,
      violations: this.allViolations.map(v => ({
        id: v.id,
        sequence: v.sequence,
        type: v.type,
        typeName: v.typeName,
        driverId: v.driverId,
        driverName: v.driverName,
        violationTime: v.violationTime,
        violationAmount: v.violationAmount,
        limitValue: v.limitValue,
        exceedRatio: parseFloat(v.exceedRatio.toFixed(4)),
        severity: v.severity,
        description: v.description,
        ruleViolated: v.ruleViolated
      }))
    };
  }

  /**
   * 汇总统计
   */
  aggregateSummary() {
    const summary = {
      totalViolations: this.allViolations.length,
      totalExceedAmount: 0,
      violationsBySeverity: {
        low: 0,
        medium: 0,
        high: 0,
        critical: 0
      },
      violationsByType: {},
      uniqueDrivers: new Set(),
      uniquePeriods: new Set()
    };

    for (const v of this.allViolations) {
      const amount = parseFloat(v.violationAmount) || 0;
      summary.totalExceedAmount += amount;
      summary.violationsBySeverity[v.severity] += 1;
      summary.uniqueDrivers.add(v.driverId);
      summary.uniquePeriods.add(v.violationTime);

      // 按类型统计
      const type = v.typeName;
      if (!summary.violationsByType[type]) {
        summary.violationsByType[type] = {
          count: 0,
          totalAmount: 0,
          severities: { low: 0, medium: 0, high: 0, critical: 0 }
        };
      }
      summary.violationsByType[type].count += 1;
      summary.violationsByType[type].totalAmount += amount;
      summary.violationsByType[type].severities[v.severity] += 1;
    }

    // 转换 Set 为数组
    summary.uniqueDrivers = Array.from(summary.uniqueDrivers);
    summary.uniquePeriods = Array.from(summary.uniquePeriods).sort();

    return {
      ...summary,
      criticalRate: summary.totalViolations > 0 ? (summary.violationsBySeverity.critical / summary.totalViolations * 100).toFixed(2) + '%' : '0.00%',
      totalExceedAmountFormatted: this.formatAmount(summary.totalExceedAmount)
    };
  }

  /**
   * 按驾驶员（科室）分组
   */
  groupByDriver() {
    const grouped = {};

    for (const v of this.allViolations) {
      const amount = parseFloat(v.violationAmount) || 0;
      if (!grouped[v.driverId]) {
        grouped[v.driverId] = {
          driverId: v.driverId,
          driverName: v.driverName,
          totalViolations: 0,
          totalExceedAmount: 0,
          violations: [],
          severities: { low: 0, medium: 0, high: 0, critical: 0 }
        };
      }

      grouped[v.driverId].totalViolations += 1;
      grouped[v.driverId].totalExceedAmount += amount;
      grouped[v.driverId].severities[v.severity] += 1;
      grouped[v.driverId].violations.push({
        id: v.id,
        type: v.type,
        typeName: v.typeName,
        violationTime: v.violationTime,
        violationAmount: amount,
        exceedRatio: v.exceedRatio,
        severity: v.severity,
        description: v.description
      });
    }

    // 计算每个驾驶员的总分（简化版）
    for (const [id, data] of Object.entries(grouped)) {
      data.score = this.calculateDriverScore(data.violations);
      data.licenseStatus = this.getLicenseStatus(data.score);
    }

    // 按违章数量排序
    return Object.values(grouped).sort((a, b) =>
      b.totalViolations - a.totalViolations
    );
  }

  /**
   * 按违章类型分组
   */
  groupByType() {
    const grouped = {};

    for (const v of this.allViolations) {
      const amount = parseFloat(v.violationAmount) || 0;
      if (!grouped[v.type]) {
        grouped[v.type] = {
          type: v.type,
          typeName: v.typeName,
          count: 0,
          totalAmount: 0,
          violations: []
        };
      }

      grouped[v.type].count += 1;
      grouped[v.type].totalAmount += amount;
      grouped[v.type].violations.push({
        driverId: v.driverId,
        driverName: v.driverName,
        violationTime: v.violationTime,
        violationAmount: amount,
        exceedRatio: v.exceedRatio,
        severity: v.severity
      });
    }

    // 按数量排序
    return Object.values(grouped).sort((a, b) => b.count - a.count);
  }

  /**
   * 计算驾驶员评分（12分制）
   */
  calculateDriverScore(violations) {
    let score = 12;

    for (const v of violations) {
      switch (v.severity) {
        case 'critical':
          score -= 12;
          break;
        case 'high':
          score -= 8;
          break;
        case 'medium':
          score -= 4;
          break;
        case 'low':
          score -= 2;
          break;
      }
    }

    return Math.max(0, score);
  }

  /**
   * 获取驾照状态
   */
  getLicenseStatus(score) {
    if (score < 3) return 'revoked'; // 吊销
    if (score < 6) return 'suspended'; // 暂扣
    if (score < 9) return 'warning'; // 警告
    return 'good'; // 良好
  }

  /**
   * 格式化金额
   */
  formatAmount(amount) {
    const num = parseFloat(amount);
    if (isNaN(num)) return '¥0.00';
    return new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' }).format(num);
  }

  /**
   * 获取检测结果统计
   */
  getCheckResults() {
    const stats = {
      totalViolations: this.allViolations.length,
      byChecker: {},
      byPeriod: {}
    };

    for (const [key, result] of Object.entries(this.checkResults)) {
      stats.byChecker[result.checker] = {
        count: result.count,
        period: result.period
      };

      if (!stats.byPeriod[result.period]) {
        stats.byPeriod[result.period] = 0;
      }
      stats.byPeriod[result.period] += result.count;
    }

    return stats;
  }

  /**
   * 导出为 JSON 文件
   */
  exportJSON(outputPath) {
    const report = this.generateReport();
    const jsonContent = JSON.stringify(report, null, 2);
    fs.writeFileSync(outputPath, jsonContent, 'utf8');
    return outputPath;
  }

  /**
   * 导出为 CSV 文件
   */
  exportCSV(outputPath) {
    const headers = [
      '序号', '违章类型', '驾驶员ID', '驾驶员名称', '违章时间',
      '实际费用', '定额标准', '超支金额', '超支比例(%)', '严重程度', '违规描述'
    ];

    const rows = [headers.join(',')];

    for (const v of this.allViolations) {
      const violationAmount = parseFloat(v.violationAmount) || 0;
      const limitValue = parseFloat(v.limitValue) || 0;
      const actualAmount = violationAmount + limitValue;
      const exceedRatio = parseFloat(v.exceedRatio) || 0;

      const row = [
        v.sequence,
        v.typeName,
        v.driverId,
        `"${v.driverName}"`,
        v.violationTime,
        actualAmount.toFixed(2),
        limitValue.toFixed(2),
        violationAmount.toFixed(2),
        (exceedRatio * 100).toFixed(2),
        v.severity,
        `"${v.description.replace(/"/g, '""')}"`
      ].join(',');
      rows.push(row);
    }

    const csvContent = rows.join('\n');
    fs.writeFileSync(outputPath, csvContent, 'utf8');
    return outputPath;
  }

  /**
   * 生成 HTML 报告
   */
  generateHTMLReport() {
    const report = this.generateReport();
    const periodStr = report.summary.uniquePeriods.join('、') || '多周期';
    const totalViolations = report.summary.totalViolations;
    const criticalCount = report.summary.violationsBySeverity.critical;
    const highCount = report.summary.violationsBySeverity.high;
    const totalExceed = report.summary.totalExceedAmountFormatted;

    const driverTableRows = report.byDriver.map(d => `
      <tr>
        <td>${d.driverId}</td>
        <td>${d.driverName}</td>
        <td>${d.totalViolations}</td>
        <td>${this.formatAmount(d.totalExceedAmount)}</td>
        <td>${this.getLicenseStatusColor(d.licenseStatus)}${this.getLicenseStatusName(d.licenseStatus)}</td>
      </tr>
    `).join('');

    const typeTableRows = report.byType.map(t => `
      <tr>
        <td>${t.typeName}</td>
        <td>${t.count}</td>
        <td>${this.formatAmount(t.totalAmount)}</td>
      </tr>
    `).join('');

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>医保违章驾驶报告 - ${periodStr}</title>
  <style>
    body { font-family: "Microsoft YaHei", sans-serif; margin: 20px; color: #333; }
    h1 { color: #2c3e50; border-bottom: 2px solid #3498db; padding-bottom: 10px; }
    h2 { color: #34495e; margin-top: 30px; }
    .summary { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
    .summary-item { display: inline-block; margin: 10px 20px; }
    .summary-value { font-size: 24px; font-weight: bold; color: #e74c3c; }
    .summary-label { font-size: 14px; color: #7f8c8d; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
    th { background: #3498db; color: white; }
    tr:nth-child(even) { background: #f9f9f9; }
    tr:hover { background: #f1f1f1; }
    .severity-critical { color: #e74c3c; font-weight: bold; }
    .severity-high { color: #e67e22; font-weight: bold; }
    .severity-medium { color: #f1c40f; }
    .severity-low { color: #2ecc71; }
    .license-revoked { color: #c0392b; }
    .license-suspended { color: #d35400; }
    .license-warning { color: #f39c12; }
    .license-good { color: #27ae60; }
    .timestamp { color: #95a5a6; font-size: 12px; text-align: right; margin-top: 30px; }
  </style>
</head>
<body>
  <h1>医保违章驾驶报告</h1>
  <p style="color: #7f8c8d;">${periodStr} 违章检测报告</p>

  <div class="summary">
    <h2>报告摘要</h2>
    <div class="summary-item">
      <div class="summary-value">${totalViolations}</div>
      <div class="summary-label">总违章次数</div>
    </div>
    <div class="summary-item">
      <div class="summary-value">${totalExceed}</div>
      <div class="summary-label">总超支金额</div>
    </div>
    <div class="summary-item">
      <div class="summary-value">${criticalCount}</div>
      <div class="summary-label">严重违章 (critical)</div>
    </div>
    <div class="summary-item">
      <div class="summary-value">${highCount}</div>
      <div class="summary-label">较高违章 (high)</div>
    </div>
    <div class="summary-item">
      <div class="summary-value">${report.summary.uniqueDrivers.length}</div>
      <div class="summary-label">涉及科室</div>
    </div>
  </div>

  <h2>按科室统计</h2>
  <table>
    <thead>
      <tr>
        <th>科室代码</th>
        <th>科室名称</th>
        <th>违章次数</th>
        <th>超支金额</th>
        <th>违章等级</th>
      </tr>
    </thead>
    <tbody>
      ${driverTableRows}
    </tbody>
  </table>

  <h2>按违章类型统计</h2>
  <table>
    <thead>
      <tr>
        <th>违章类型</th>
        <th>发生次数</th>
        <th>超支金额</th>
      </tr>
    </thead>
    <tbody>
      ${typeTableRows}
    </tbody>
  </table>

  <div class="timestamp">
    报告生成时间: ${report.generatedAt}
  </div>
</body>
</html>
    `;

    return html;
  }

  /**
   * 获取驾照状态名称
   */
  getLicenseStatusName(status) {
    const names = {
      revoked: '吊销',
      suspended: '暂扣',
      warning: '警告',
      good: '良好'
    };
    return names[status] || status;
  }

  /**
   * 获取驾照状态颜色类名
   */
  getLicenseStatusColor(status) {
    const colors = {
      revoked: 'license-revoked',
      suspended: 'license-suspended',
      warning: 'license-warning',
      good: 'license-good'
    };
    return `<span class="${colors[status] || ''}">${this.getLicenseStatusName(status)}</span>`;
  }
}

/**
 * 批量违章检测器
 * 支持处理多个医院或多个数据集
 */
class BatchViolationIterator {
  constructor() {
    this.results = {};
  }

  /**
   * 添加检测结果
   */
  addResult(hospitalId, hospitalName, report) {
    this.results[hospitalId] = {
      hospitalId: hospitalId,
      hospitalName: hospitalName,
      report: report,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * 获取所有医院的汇总报告
   */
  getSummaryReport() {
    const summary = {
      totalHospitals: Object.keys(this.results).length,
      totalViolations: 0,
      totalExceedAmount: 0,
      bySeverity: { low: 0, medium: 0, high: 0, critical: 0 },
      hospitals: []
    };

    for (const [id, data] of Object.entries(this.results)) {
      const report = data.report;
      summary.totalViolations += report.summary.totalViolations;
      summary.totalExceedAmount += report.summary.totalExceedAmount;
      summary.bySeverity.critical += report.summary.violationsBySeverity.critical;
      summary.bySeverity.high += report.summary.violationsBySeverity.high;
      summary.bySeverity.medium += report.summary.violationsBySeverity.medium;
      summary.bySeverity.low += report.summary.violationsBySeverity.low;

      summary.hospitals.push({
        hospitalId: id,
        hospitalName: data.hospitalName,
        totalViolations: report.summary.totalViolations,
        criticalCount: report.summary.violationsBySeverity.critical
      });
    }

    // 按违章数量排序
    summary.hospitals.sort((a, b) => b.totalViolations - a.totalViolations);

    return summary;
  }
}

// 导出
module.exports = {
  ViolationIterator,
  BatchViolationIterator
};
