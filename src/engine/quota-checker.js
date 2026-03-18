/**
 * 科室定额检测引擎
 * 检测科室费用是否超过定额
 * 交通法规类比：超速行驶 (费用超支)
 */

const { SettlementRecord, QuotaStandard, ViolationRecord, ViolationType, Driver } = require('./quota-model');
const fs = require('fs');
const path = require('path');

/**
 * 科室定额检测器
 * 聚合科室费用并与定额标准对比
 */
class DepartmentQuotaChecker {
  constructor() {
    this.name = 'DepartmentQuotaChecker';
    this.violations = [];
  }

  /**
   * 检查结算数据中科室是否超支
   * @param {SettlementRecord[]} settlementRecords - 结算记录列表
   * @param {QuotaStandard[]} departmentQuotas - 科室定额配置
   * @param {string} period - 分析周期 (month/quarter/year)
   * @returns {ViolationRecord[]} 违章记录列表
   */
  check(settlementRecords, departmentQuotas, period = 'month') {
    this.violations = [];

    // 1. 按科室和时间周期聚合费用
    const aggregated = this.aggregateByDepartmentAndPeriod(settlementRecords, period);

    // 2. 对每个科室的每个周期检查是否超支
    for (const deptKey of Object.keys(aggregated)) {
      const deptData = aggregated[deptKey];
      const quota = this.findQuotaForDepartment(deptData.department, departmentQuotas, period);

      if (quota && quota.active) {
        const totalAmount = deptData.totalAmount;
        const limitValue = quota.limitValue;

        if (totalAmount > limitValue) {
          const exceedAmount = totalAmount - limitValue;
          const exceedRatio = exceedAmount / limitValue;

          // 确定违章严重程度
          const severity = this.determineSeverity(exceedRatio);

          // 生成违章记录
          const violation = new ViolationRecord({
            id: `V_DEPT_${deptData.department}_${quota.period}_${Date.now()}`,
            type: ViolationType.SPEEDING,
            typeName: '超速行驶 (费用超支)',
            driverId: deptData.department,
            driverName: deptData.departmentName || deptData.department,
            violationTime: deptData.periodKey,
            violationAmount: exceedAmount,
            limitValue: limitValue,
            exceedRatio: exceedRatio,
            severity: severity,
            description: `${deptData.departmentName || deptData.department} ${quota.period}费用超支: 实际 ${this.formatAmount(totalAmount)} vs 定额 ${this.formatAmount(limitValue)} (超支 ${((exceedRatio * 100)).toFixed(2)}%)`,
            ruleViolated: `科室${quota.period}定额: ${this.formatAmount(limitValue)}`
          });

          this.violations.push(violation);
        }
      }
    }

    return this.violations;
  }

  /**
   * 按科室和时间周期聚合结算数据
   * @param {SettlementRecord[]} records - 结算记录
   * @param {string} period - 周期 (month/quarter/year)
   * @returns {Object} 聚合后的数据，key为 department|period
   */
  aggregateByDepartmentAndPeriod(records, period) {
    const aggregated = {};

    for (const record of records) {
      let periodKey;
      let departmentKey;

      switch (period) {
        case 'quarter':
          periodKey = record.quarterKey;
          break;
        case 'year':
          periodKey = record.yearKey;
          break;
        case 'month':
        default:
          periodKey = record.monthKey;
          break;
      }

      departmentKey = `${record.department}|${periodKey}`;

      if (!aggregated[departmentKey]) {
        aggregated[departmentKey] = {
          department: record.department,
          departmentName: record.departmentName,
          periodKey: periodKey,
          totalAmount: 0,
          drugAmount: 0,
          materialAmount: 0,
          checkAmount: 0,
          surgeryAmount: 0,
          otherAmount: 0,
          count: 0
        };
      }

      aggregated[departmentKey].totalAmount += record.totalAmount;
      aggregated[departmentKey].drugAmount += record.drugAmount;
      aggregated[departmentKey].materialAmount += record.materialAmount;
      aggregated[departmentKey].checkAmount += record.checkAmount;
      aggregated[departmentKey].surgeryAmount += record.surgeryAmount;
      aggregated[departmentKey].otherAmount += record.otherAmount;
      aggregated[departmentKey].count += 1;
    }

    return aggregated;
  }

  /**
   * 查找科室的定额标准
   * @param {string} departmentCode - 科室代码
   * @param {QuotaStandard[]} quotas - 定额列表
   * @param {string} period - 周期
   * @returns {QuotaStandard|undefined} 定额标准
   */
  findQuotaForDepartment(departmentCode, quotas, period) {
    return quotas.find(q =>
      q.type === 'department' &&
      q.code === departmentCode &&
      q.period === period &&
      q.active
    );
  }

  /**
   * 确定违章严重程度
   * @param {number} exceedRatio - 超支比例
   * @returns {string} 严重程度 (low/medium/high/critical)
   */
  determineSeverity(exceedRatio) {
    if (exceedRatio <= 0) return 'low';

    // 超支比例分级
    if (exceedRatio > 1.0) return 'critical';  // 超支100%以上
    if (exceedRatio > 0.5) return 'high';      // 超支50%-100%
    if (exceedRatio > 0.2) return 'medium';    // 超支20%-50%
    return 'low';                                // 超支0%-20%
  }

  /**
   * 格式化金额
   * @param {number} amount - 金额
   * @returns {string} 格式化后的金额 (如 "12,345.67元")
   */
  formatAmount(amount) {
    return new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' }).format(amount);
  }

  /**
   * 获取违章报告摘要
   * @returns {Object} 违章报告
   */
  getReport() {
    const summary = {
      totalDepartments: 0,
      departmentsWithViolations: 0,
      totalExceedAmount: 0,
      violationsBySeverity: {
        low: 0,
        medium: 0,
        high: 0,
        critical: 0
      },
      violationsByDepartment: {}
    };

    for (const violation of this.violations) {
      summary.totalDepartments += 1;
      summary.departmentsWithViolations += 1;
      summary.totalExceedAmount += violation.violationAmount;
      summary.violationsBySeverity[violation.severity] += 1;

      const dept = violation.driverId;
      if (!summary.violationsByDepartment[dept]) {
        summary.violationsByDepartment[dept] = {
          count: 0,
          totalExceed: 0,
          violations: []
        };
      }
      summary.violationsByDepartment[dept].count += 1;
      summary.violationsByDepartment[dept].totalExceed += violation.violationAmount;
      summary.violationsByDepartment[dept].violations.push({
        time: violation.violationTime,
        exceedAmount: violation.violationAmount,
        exceedRatio: violation.exceedRatio,
        severity: violation.severity
      });
    }

    return {
      checker: this.name,
      period: 'month', // 默认月度
      generatedAt: new Date().toISOString(),
      summary: summary,
      violations: this.violations.map(v => ({
        id: v.id,
        type: v.type,
        typeName: v.typeName,
        driverId: v.driverId,
        driverName: v.driverName,
        violationTime: v.violationTime,
        violationAmount: v.violationAmount,
        limitValue: v.limitValue,
        exceedRatio: parseFloat(v.exceedRatio.toFixed(4)),
        severity: v.severity,
        description: v.description
      }))
    };
  }

  /**
   * 生成科室违章报告 (CSV格式)
   * @param {string} outputPath - 输出文件路径
   * @returns {string} 文件路径
   */
  exportCSV(outputPath) {
    const headers = [
      '科室代码', '科室名称', '周期', '实际费用', '定额标准',
      '超支金额', '超支比例(%)', '严重程度', '违规描述'
    ];

    const rows = [headers.join(',')];

    for (const v of this.violations) {
      const row = [
        v.driverId,
        `"${v.driverName}"`,
        v.violationTime,
        v.violationAmount + v.limitValue,
        v.limitValue,
        v.violationAmount,
        (v.exceedRatio * 100).toFixed(2),
        v.severity,
        `"${v.description}"`
      ].join(',');
      rows.push(row);
    }

    const csvContent = rows.join('\n');
    fs.writeFileSync(outputPath, csvContent, 'utf8');

    return outputPath;
  }
}

/**
 * 批量检测多个周期的科室定额
 */
class PeriodicDepartmentChecker {
  constructor() {
    this.checker = new DepartmentQuotaChecker();
    this.results = {};
  }

  /**
   * 检测多个周期
   * @param {SettlementRecord[]} records - 结算记录
   * @param {QuotaStandard[]} quotas - 定额配置
   * @param {string[]} periods - 需要检测的周期数组
   * @returns {Object} 每个周期的检测结果
   */
  checkAllPeriods(records, quotas, periods = ['month', 'quarter', 'year']) {
    for (const period of periods) {
      this.results[period] = this.checker.check(records, quotas, period);
    }
    return this.results;
  }

  /**
   * 获取汇总报告
   * @returns {Object} 汇总报告
   */
  getSummaryReport() {
    const summary = {
      totalViolations: 0,
      totalExceedAmount: 0,
      criticalViolations: 0,
      highViolations: 0,
      violationsByPeriod: {},
      departmentsAtRisk: new Set()
    };

    for (const [period, violations] of Object.entries(this.results)) {
      summary.violationsByPeriod[period] = {
        count: violations.length,
        violations: violations.map(v => ({
          id: v.id,
          driverId: v.driverId,
          driverName: v.driverName,
          violationTime: v.violationTime,
          exceedAmount: v.violationAmount,
          exceedRatio: v.exceedRatio,
          severity: v.severity
        }))
      };

      summary.totalViolations += violations.length;
      summary.totalExceedAmount += violations.reduce((sum, v) => sum + v.violationAmount, 0);

      for (const v of violations) {
        if (v.severity === 'critical') summary.criticalViolations += 1;
        if (v.severity === 'high') summary.highViolations += 1;
        summary.departmentsAtRisk.add(v.driverId);
      }
    }

    return {
      period: 'multi-period',
      generatedAt: new Date().toISOString(),
      summary: {
        ...summary,
        departmentsAtRiskCount: summary.departmentsAtRisk.size,
        departmentsAtRisk: Array.from(summary.departmentsAtRisk)
      },
      violationsByPeriod: summary.violationsByPeriod
    };
  }
}

/**
 * 科室驾驶评分辅助函数
 * 基于违章记录计算科室"驾驶评分"
 */
function calculateDepartmentScore(violations) {
  let score = 12; // 满分12分

  for (const v of violations) {
    // 根据严重程度扣分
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

  score = Math.max(0, score);

  // 确定驾照状态
  let licenseStatus = 'good';
  if (score < 3) {
    licenseStatus = 'revoked'; // 吊销
  } else if (score < 6) {
    licenseStatus = 'suspended'; // 暂扣
  } else if (score < 9) {
    licenseStatus = 'warning'; // 警告
  }

  return { score, licenseStatus };
}

// 导出
module.exports = {
  DepartmentQuotaChecker,
  PeriodicDepartmentChecker,
  calculateDepartmentScore
};
