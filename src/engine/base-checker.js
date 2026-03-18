/**
 * 基础检查器类
 * 提供通用功能，消除各检测器的重复代码
 * 所有具体的检查器（科室、病种、项目、比例）都继承自此基类
 */

/**
 * BaseChecker - 基础检查器
 * 提供以下通用功能：
 * - 通用的聚合方法 aggregateByEntityAndPeriod()
 * - 通用的严重程度判定 determineSeverity()
 * - 通用的金额/百分比格式化方法
 * - 通用的报告摘要生成 getSummary()
 * - 通用的 CSV 导出 exportCSV()
 */
class BaseChecker {
  constructor() {
    this.name = this.constructor.name;
    this.violations = [];
  }

  /**
   * 重置检查器状态
   */
  reset() {
    this.violations = [];
  }

  /**
   * 按时间和实体聚合数据（通用聚合方法）
   * @param {SettlementRecord[]} records - 结算记录
   * @param {string} period - 周期 (month/quarter/year)
   * @param {string} entityKey - 实体键名称 (department/drgCode/itemCode)
   * @param {Object} extraFields - 额外需要聚合的字段
   * @returns {Object} 聚合后的数据
   */
  aggregateByEntityAndPeriod(records, period, entityKey = 'department', extraFields = {}) {
    const aggregated = {};
    const additionalFieldKeys = Object.keys(extraFields);

    for (const record of records) {
      let periodKey;
      let entityValue;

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

      entityValue = record[entityKey] || record.department;

      if (!aggregated[entityValue]) {
        aggregated[entityValue] = {
          periodKey: periodKey,
          totalAmount: 0,
          count: 0,
          records: [],
          // 初始化额外字段
          ...Object.fromEntries(additionalFieldKeys.map(k => [k, 0]))
        };
      }

      aggregated[entityValue].totalAmount += record.totalAmount;
      aggregated[entityValue].count += 1;
      aggregated[entityValue].records.push(record);

      // 累加额外字段
      for (const key of additionalFieldKeys) {
        aggregated[entityValue][key] += record[key] || 0;
      }
    }

    return aggregated;
  }

  /**
   * 确定违章严重程度（通用方法）
   * @param {number} exceedRatio - 超支/超标比例
   * @returns {string} 严重程度 (low/medium/high/critical)
   */
  determineSeverity(exceedRatio) {
    if (exceedRatio <= 0) return 'low';
    if (exceedRatio > 1.0) return 'critical';
    if (exceedRatio > 0.5) return 'high';
    if (exceedRatio > 0.2) return 'medium';
    return 'low';
  }

  /**
   * 确定比例类违章的严重程度
   * @param {number} exceedRatio - 超标比例
   * @returns {string} 严重程度
   */
  determineRatioSeverity(exceedRatio) {
    if (exceedRatio <= 0) return 'low';
    if (exceedRatio > 0.5) return 'critical';
    if (exceedRatio > 0.2) return 'high';
    if (exceedRatio > 0.1) return 'medium';
    return 'low';
  }

  /**
   * 格式化金额
   * @param {number} amount - 金额
   * @returns {string} 格式化后的金额
   */
  formatAmount(amount) {
    return new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' }).format(amount);
  }

  /**
   * 格式化百分比
   * @param {number} ratio - 比例值 (0-1)
   * @param {number} decimals - 小数位数
   * @returns {string} 格式化后的百分比
   */
  formatRatio(ratio, decimals = 2) {
    return `${(ratio * 100).toFixed(decimals)}%`;
  }

  /**
   * 获取违章报告摘要
   * @returns {Object} 违章报告摘要
   */
  getSummary() {
    const summary = {
      totalEntities: 0,
      entitiesWithViolations: 0,
      totalExceedAmount: 0,
      violationsBySeverity: { low: 0, medium: 0, high: 0, critical: 0 },
      violationsByEntity: {}
    };

    for (const violation of this.violations) {
      summary.totalEntities += 1;
      summary.entitiesWithViolations += 1;
      summary.totalExceedAmount += violation.violationAmount;
      summary.violationsBySeverity[violation.severity] += 1;

      const entity = violation.driverId;
      if (!summary.violationsByEntity[entity]) {
        summary.violationsByEntity[entity] = { count: 0, totalExceed: 0, violations: [] };
      }
      summary.violationsByEntity[entity].count += 1;
      summary.violationsByEntity[entity].totalExceed += violation.violationAmount;
      summary.violationsByEntity[entity].violations.push({
        time: violation.violationTime,
        exceedAmount: violation.violationAmount,
        exceedRatio: violation.exceedRatio,
        severity: violation.severity
      });
    }

    return summary;
  }

  /**
   * 获取完整报告（包含摘要和详细记录）
   * @param {string} period - 检查周期
   * @returns {Object} 完整报告
   */
  getReport(period = 'month') {
    return {
      checker: this.name,
      period: period,
      generatedAt: new Date().toISOString(),
      summary: this.getSummary(),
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
        description: v.description,
        ruleViolated: v.ruleViolated
      }))
    };
  }

  /**
   * 生成CSV格式报告
   * @param {string} outputPath - 输出文件路径
   * @param {string[]} headers - CSV表头
   * @param {Function} rowCallback - 行数据回调函数
   * @returns {string} 文件路径
   */
  exportCSV(outputPath, headers, rowCallback) {
    const fs = require('fs');
    const path = require('path');

    const rows = [headers.join(',')];
    for (const v of this.violations) {
      rows.push(rowCallback(v).join(','));
    }
    const csvContent = rows.join('\n');
    fs.writeFileSync(outputPath, csvContent, 'utf8');
    return outputPath;
  }

  /**
   * 从聚合数据中查找定额标准
   * @param {string} entityValue - 实体值
   * @param {QuotaStandard[]} quotas - 定额列表
   * @param {string} type - 定额类型
   * @param {string} period - 周期
   * @returns {QuotaStandard|undefined} 定额标准
   */
  findQuotaForEntity(entityValue, quotas, type, period) {
    return quotas.find(q =>
      q.type === type &&
      q.active &&
      (
        q.code === entityValue ||
        q.name === entityValue ||
        (q.name && q.name.includes(entityValue)) ||
        (entityValue && q.name && q.name.includes(entityValue))
      ) &&
      q.period === period
    );
  }
}

// 导出
module.exports = {
  BaseChecker
};
