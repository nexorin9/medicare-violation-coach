/**
 * 项目定额检测引擎
 * 检测高值耗材、特殊药品、检查项目等是否超标
 * 交通法规类比：超速行驶 (项目费用超支)
 */

const { SettlementRecord, QuotaStandard, ViolationRecord, ViolationType } = require('./quota-model');
const fs = require('fs');
const path = require('path');

/**
 * ItemQuotaChecker - 项目定额检测器
 * 聚合项目费用并与定额标准对比
 * 检测项目：高值耗材、特殊药品、CT/MRI等检查项目
 */
class ItemQuotaChecker {
  constructor() {
    this.name = 'ItemQuotaChecker';
    this.violations = [];
  }

  /**
   * 检查结算数据中项目是否超支
   * @param {SettlementRecord[]} settlementRecords - 结算记录列表
   * @param {QuotaStandard[]} itemQuotas - 项目定额配置
   * @param {string} period - 分析周期 (month/quarter/year)
   * @returns {ViolationRecord[]} 违章记录列表
   */
  check(settlementRecords, itemQuotas, period = 'month') {
    this.violations = [];

    // 1. 按项目和时间周期聚合费用
    const aggregated = this.aggregateByItemAndPeriod(settlementRecords, period);

    // 2. 对每个项目的每个周期检查是否超支
    for (const itemKey of Object.keys(aggregated)) {
      const itemData = aggregated[itemKey];
      const quota = this.findQuotaForItem(itemData.itemName, itemQuotas, period);

      if (quota && quota.active) {
        const totalAmount = itemData.totalAmount;
        const limitValue = quota.limitValue;

        // 计算超支
        if (totalAmount > limitValue) {
          const exceedAmount = totalAmount - limitValue;
          const exceedRatio = exceedAmount / limitValue;

          // 确定违章严重程度
          const severity = this.determineSeverity(exceedRatio);

          // 生成违章记录
          const violation = new ViolationRecord({
            id: `V_ITEM_${itemData.itemCode}_${quota.period}_${Date.now()}`,
            type: ViolationType.SPEEDING,
            typeName: '超速行驶 (项目费用超支)',
            driverId: itemData.itemCode,
            driverName: itemData.itemName,
            violationTime: itemData.periodKey,
            violationAmount: exceedAmount,
            limitValue: limitValue,
            exceedRatio: exceedRatio,
            severity: severity,
            description: `${itemData.itemName} ${quota.period}费用超支: 实际 ${this.formatAmount(totalAmount)} vs 定额 ${this.formatAmount(limitValue)} (超支 ${((exceedRatio * 100)).toFixed(2)}%)`,
            ruleViolated: `项目${quota.period}定额: ${this.formatAmount(limitValue)}`
          });

          this.violations.push(violation);
        }
      }
    }

    return this.violations;
  }

  /**
   * 按项目和时间周期聚合结算数据
   * @param {SettlementRecord[]} records - 结算记录
   * @param {string} period - 周期 (month/quarter/year)
   * @returns {Object} 聚合后的数据，key为 itemCode|period
   */
  aggregateByItemAndPeriod(records, period) {
    const aggregated = {};

    for (const record of records) {
      // 从结算记录中提取项目费用
      const items = this.extractItemsFromRecord(record);

      for (const item of items) {
        let periodKey;
        let itemKey;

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

        itemKey = `${item.code}|${periodKey}`;

        if (!aggregated[itemKey]) {
          aggregated[itemKey] = {
            itemCode: item.code,
            itemName: item.name,
            itemCategory: item.category,
            periodKey: periodKey,
            totalAmount: 0,
            usageCount: 0
          };
        }

        aggregated[itemKey].totalAmount += item.amount;
        aggregated[itemKey].usageCount += item.count || 1;
      }
    }

    return aggregated;
  }

  /**
   * 从结算记录中提取项目列表
   * @param {SettlementRecord} record - 结算记录
   * @returns {Object[]} 项目列表 [{code, name, category, amount, count}]
   */
  extractItemsFromRecord(record) {
    const items = [];

    // 检查项目（CT/MRI/DSA等）
    if (record.checkAmount > 0) {
      items.push({
        code: 'CHECK',
        name: '检查项目',
        category: 'check',
        amount: record.checkAmount,
        count: 1
      });
    }

    // 耗材项目（高值耗材）
    if (record.materialAmount > 0) {
      items.push({
        code: 'MATERIAL_HIGH',
        name: '高值耗材',
        category: 'material',
        amount: record.materialAmount,
        count: 1
      });
    }

    // 药品项目（特殊药品）
    if (record.drugAmount > 0) {
      items.push({
        code: 'DRUG_SPECIAL',
        name: '特殊药品',
        category: 'drug',
        amount: record.drugAmount,
        count: 1
      });
    }

    return items;
  }

  /**
   * 查找项目的定额标准
   * @param {string} itemName - 项目名称
   * @param {QuotaStandard[]} quotas - 定额列表
   * @param {string} period - 周期
   * @returns {QuotaStandard|undefined} 定额标准
   */
  findQuotaForItem(itemName, quotas, period) {
    return quotas.find(q =>
      q.type === 'item' &&
      q.active &&
      (
        // 匹配项目名称
        q.name === itemName ||
        itemName.includes(q.name) ||
        q.name.includes(itemName)
      ) &&
      q.period === period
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
      totalItems: 0,
      itemsWithViolations: 0,
      totalExceedAmount: 0,
      violationsBySeverity: {
        low: 0,
        medium: 0,
        high: 0,
        critical: 0
      },
      violationsByItem: {}
    };

    for (const violation of this.violations) {
      summary.totalItems += 1;
      summary.itemsWithViolations += 1;
      summary.totalExceedAmount += violation.violationAmount;
      summary.violationsBySeverity[violation.severity] += 1;

      const item = violation.driverId;
      if (!summary.violationsByItem[item]) {
        summary.violationsByItem[item] = {
          count: 0,
          totalExceed: 0,
          violations: []
        };
      }
      summary.violationsByItem[item].count += 1;
      summary.violationsByItem[item].totalExceed += violation.violationAmount;
      summary.violationsByItem[item].violations.push({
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
   * 生成项目违章报告 (CSV格式)
   * @param {string} outputPath - 输出文件路径
   * @returns {string} 文件路径
   */
  exportCSV(outputPath) {
    const headers = [
      '项目代码', '项目名称', '周期', '实际费用', '定额标准',
      '超支金额', '超支比例(%)', '严重程度', '违规描述'
    ];

    const rows = [headers.join(',')];

    for (const v of this.violations) {
      const row = [
        v.driverId,
        `"${v.driverName}"`,
        v.violationTime,
        (v.violationAmount + v.limitValue).toFixed(2),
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
 * 批量检测多个周期的项目定额
 */
class PeriodicItemChecker {
  constructor() {
    this.checker = new ItemQuotaChecker();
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
      itemsAtRisk: new Set()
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
        summary.itemsAtRisk.add(v.driverId);
      }
    }

    return {
      period: 'multi-period',
      generatedAt: new Date().toISOString(),
      summary: {
        ...summary,
        itemsAtRiskCount: summary.itemsAtRisk.size,
        itemsAtRisk: Array.from(summary.itemsAtRisk)
      },
      violationsByPeriod: summary.violationsByPeriod
    };
  }
}

/**
 * 项目驾驶评分辅助函数
 * 基于违章记录计算项目"驾驶评分"
 */
function calculateItemScore(violations) {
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
  ItemQuotaChecker,
  PeriodicItemChecker,
  calculateItemScore
};
