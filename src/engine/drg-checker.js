/**
 * DRG/DIP 病种定额检测引擎
 * 检测病种费用是否超过定额
 * 交通法规类比：超速行驶 (病种费用超支)
 */

const { SettlementRecord, QuotaStandard, ViolationRecord, ViolationType } = require('./quota-model');
const fs = require('fs');
const path = require('path');

/**
 * DrgQuotaChecker - 病种定额检测器
 * 聚合病种费用并与定额标准对比
 */
class DrgQuotaChecker {
  constructor() {
    this.name = 'DrgQuotaChecker';
    this.violations = [];
  }

  /**
   * 检查结算数据中病种是否超支
   * @param {SettlementRecord[]} settlementRecords - 结算记录列表
   * @param {QuotaStandard[]} drgQuotas - 病种定额配置
   * @param {string} period - 分析周期 (month/quarter/year)
   * @returns {ViolationRecord[]} 违章记录列表
   */
  check(settlementRecords, drgQuotas, period = 'month') {
    this.violations = [];

    // 1. 按病种和时间周期聚合费用
    const aggregated = this.aggregateByDrgAndPeriod(settlementRecords, period);

    // 2. 对每个病种的每个周期检查是否超支
    for (const drgKey of Object.keys(aggregated)) {
      const drgData = aggregated[drgKey];
      const quota = this.findQuotaForDrg(drgData.drgCode, drgData.drgName, drgQuotas, period);

      if (quota && quota.active) {
        const totalAmount = drgData.totalAmount;
        const caseCount = drgData.caseCount;
        const limitValue = quota.limitValue;

        // 类型判断：定额是按"总量"还是按"单例均值"
        const isPerCase = quota.unit === '元/例' || quota.code.includes('复杂');
        let exceedAmount = 0;
        let exceedRatio = 0;

        if (isPerCase) {
          // 单例均值定额：比较总费用 / 案例数 与 定额
          const avgCost = caseCount > 0 ? totalAmount / caseCount : 0;
          if (avgCost > limitValue) {
            exceedAmount = avgCost - limitValue;
            exceedRatio = exceedAmount / limitValue;
          }
        } else {
          // 总量定额：比较总费用 与 定额
          if (totalAmount > limitValue) {
            exceedAmount = totalAmount - limitValue;
            exceedRatio = exceedAmount / limitValue;
          }
        }

        if (exceedRatio > 0) {
          // 确定违章严重程度
          const severity = this.determineSeverity(exceedRatio);

          // 生成违章记录
          const violation = new ViolationRecord({
            id: `V_DRG_${drgData.drgCode}_${quota.period}_${Date.now()}`,
            type: ViolationType.SPEEDING,
            typeName: '超速行驶 (病种费用超支)',
            driverId: drgData.drgCode,
            driverName: drgData.drgName,
            violationTime: drgData.periodKey,
            violationAmount: exceedAmount,
            limitValue: limitValue,
            exceedRatio: exceedRatio,
            severity: severity,
            description: `${drgData.drgName} ${quota.period}费用超支: 实际 ${this.formatAmount(totalAmount)} (${caseCount}例) vs 定额 ${this.formatAmount(limitValue)} (超支 ${((exceedRatio * 100)).toFixed(2)}%)`,
            ruleViolated: `病种${quota.period}定额: ${this.formatAmount(limitValue)}`
          });

          this.violations.push(violation);
        }
      }
    }

    return this.violations;
  }

  /**
   * 检查病种分解比（高成本病例占比）
   * 检测是否通过拆分病例规避定额
   * @param {SettlementRecord[]} settlementRecords - 结算记录
   * @param {QuotaStandard[]} drgQuotas - 病种定额配置
   * @param {string} period - 分析周期
   * @returns {ViolationRecord[]} 违章记录
   */
  checkCaseDecomposition(settlementRecords, drgQuotas, period = 'month') {
    const violations = [];
    const aggregated = this.aggregateByDrgAndPeriod(settlementRecords, period);

    for (const drgKey of Object.keys(aggregated)) {
      const drgData = aggregated[drgKey];
      const quota = this.findQuotaForDrg(drgData.drgCode, drgData.drgName, drgQuotas, period);

      if (quota && quota.active && drgData.caseCount > 2) {
        // 计算单例均值
        const avgCost = drgData.totalAmount / drgData.caseCount;

        // 查找简单和复杂病例的定额
        const simpleQuota = this.findQuotaForDrg(drgData.drgCode, drgData.drgName, drgQuotas, period, 'simple');
        const complexQuota = this.findQuotaForDrg(drgData.drgCode, drgData.drgName, drgQuotas, period, 'complex');

        // 如果只有简单病例定额，检查是否有大量接近复杂病例定额的病例
        if (simpleQuota && !complexQuota && avgCost > simpleQuota.limitValue * 1.5) {
          const exceedRatio = (avgCost - simpleQuota.limitValue * 1.5) / (simpleQuota.limitValue * 1.5);
          const severity = this.determineSeverity(exceedRatio);

          violations.push(new ViolationRecord({
            id: `V_DRG_DECOMP_${drgData.drgCode}_${quota.period}_${Date.now()}`,
            type: ViolationType.DRIVING_AGAINST_LANE,
            typeName: '逆向行驶 (病种分解)',
            driverId: drgData.drgCode,
            driverName: drgData.drgName,
            violationTime: drgData.periodKey,
            violationAmount: avgCost - simpleQuota.limitValue * 1.5,
            limitValue: simpleQuota.limitValue * 1.5,
            exceedRatio: exceedRatio,
            severity: severity,
            description: `${drgData.drgName} 存在高成本病例规避定额风险: 单例均值 ${this.formatAmount(avgCost)} vs 简单病例定额 ${this.formatAmount(simpleQuota.limitValue)}`,
            ruleViolated: '病种定额：不得通过分解病例规避单例费用限制'
          }));
        }
      }
    }

    return violations;
  }

  /**
   * 按病种和时间周期聚合结算数据
   * @param {SettlementRecord[]} records - 结算记录
   * @param {string} period - 周期 (month/quarter/year)
   * @returns {Object} 聚合后的数据，key为 drgCode|period
   */
  aggregateByDrgAndPeriod(records, period) {
    const aggregated = {};

    for (const record of records) {
      // 跳过无DRG编码的记录
      if (!record.drgCode || record.drgCode.trim() === '') continue;

      let periodKey;
      let drgKey;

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

      drgKey = `${record.drgCode}|${periodKey}`;

      if (!aggregated[drgKey]) {
        aggregated[drgKey] = {
          drgCode: record.drgCode,
          drgName: record.drgName || record.drgCode,
          periodKey: periodKey,
          totalAmount: 0,
          drugAmount: 0,
          materialAmount: 0,
          checkAmount: 0,
          surgeryAmount: 0,
          otherAmount: 0,
          caseCount: 0,
          simpleCases: 0,
          complexCases: 0
        };
      }

      aggregated[drgKey].totalAmount += record.totalAmount;
      aggregated[drgKey].drugAmount += record.drugAmount;
      aggregated[drgKey].materialAmount += record.materialAmount;
      aggregated[drgKey].checkAmount += record.checkAmount;
      aggregated[drgKey].surgeryAmount += record.surgeryAmount;
      aggregated[drgKey].otherAmount += record.otherAmount;
      aggregated[drgKey].caseCount += 1;

      // 判断简单/复杂病例（简化规则：费用低于定额50%视为简单，高于150%视为复杂）
      // 这里先简单计数，实际判断可在后续步骤中进行
    }

    return aggregated;
  }

  /**
   * 查找病种的定额标准
   * @param {string} drgCode - 病种代码
   * @param {string} drgName - 病种名称
   * @param {QuotaStandard[]} quotas - 定额列表
   * @param {string} period - 周期
   * @param {string} type - 类型 (simple/complex/any)
   * @returns {QuotaStandard|undefined} 定额标准
   */
  findQuotaForDrg(drgCode, drgName, quotas, period, type = 'any') {
    return quotas.find(q =>
      q.type === 'drg' &&
      q.active &&
      (
        // 匹配代码或名称
        q.code === drgCode ||
        q.code === drgName ||
        (q.name && q.name.includes(drgName)) ||
        (drgName && q.name && q.name.includes(drgName))
      ) &&
      q.period === period &&
      (
        type === 'any' ||
        (type === 'simple' && !q.name.includes('复杂')) ||
        (type === 'complex' && q.name.includes('复杂'))
      )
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
      totalDrgs: 0,
      drgsWithViolations: 0,
      totalExceedAmount: 0,
      violationsBySeverity: {
        low: 0,
        medium: 0,
        high: 0,
        critical: 0
      },
      violationsByDrg: {}
    };

    for (const violation of this.violations) {
      summary.totalDrgs += 1;
      summary.drgsWithViolations += 1;
      summary.totalExceedAmount += violation.violationAmount;
      summary.violationsBySeverity[violation.severity] += 1;

      const drg = violation.driverId;
      if (!summary.violationsByDrg[drg]) {
        summary.violationsByDrg[drg] = {
          count: 0,
          totalExceed: 0,
          violations: []
        };
      }
      summary.violationsByDrg[drg].count += 1;
      summary.violationsByDrg[drg].totalExceed += violation.violationAmount;
      summary.violationsByDrg[drg].violations.push({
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
   * 生成病种违章报告 (CSV格式)
   * @param {string} outputPath - 输出文件路径
   * @returns {string} 文件路径
   */
  exportCSV(outputPath) {
    const headers = [
      '病种代码', '病种名称', '周期', '实际费用', '案例数', '单例均值',
      '定额标准', '超支金额', '超支比例(%)', '严重程度', '违规描述'
    ];

    const rows = [headers.join(',')];

    for (const v of this.violations) {
      // 从描述中提取案例数和实际费用（简化处理）
      const actualAmount = v.limitValue + v.violationAmount;
      const avgCost = actualAmount; // 简化：单例定额场景

      const row = [
        v.driverId,
        `"${v.driverName}"`,
        v.violationTime,
        actualAmount.toFixed(2),
        '1', // 简化
        avgCost.toFixed(2),
        v.limitValue.toFixed(2),
        v.violationAmount.toFixed(2),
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
 * 批量检测多个周期的病种定额
 */
class PeriodicDrgChecker {
  constructor() {
    this.checker = new DrgQuotaChecker();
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
   * 检测病种分解比
   * @param {SettlementRecord[]} records - 结算记录
   * @param {QuotaStandard[]} quotas - 定额配置
   * @returns {ViolationRecord[]} 违章记录
   */
  checkDecomposition(records, quotas) {
    return this.checker.checkCaseDecomposition(records, quotas);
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
      drgsAtRisk: new Set()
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
        summary.drgsAtRisk.add(v.driverId);
      }
    }

    return {
      period: 'multi-period',
      generatedAt: new Date().toISOString(),
      summary: {
        ...summary,
        drgsAtRiskCount: summary.drgsAtRisk.size,
        drgsAtRisk: Array.from(summary.drgsAtRisk)
      },
      violationsByPeriod: summary.violationsByPeriod
    };
  }
}

/**
 * 病种驾驶评分辅助函数
 * 基于违章记录计算病种"驾驶评分"
 */
function calculateDrgScore(violations) {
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
  DrgQuotaChecker,
  PeriodicDrgChecker,
  calculateDrgScore
};
