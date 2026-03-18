/**
 * 比例控制检测引擎
 * 检测药占比、耗材占比、检查占比等比例指标是否超标
 * 交通法规类比：闯红灯 (比例超标)
 */

const { SettlementRecord, QuotaStandard, ViolationRecord, ViolationType, Driver } = require('./quota-model');
const fs = require('fs');
const path = require('path');

/**
 * RatioChecker - 比例控制检测器
 * 检测药占比、耗材占比、检查占比等比例指标
 * 交通法规类比：闯红灯 - 明显违反比例控制规则
 */
class RatioChecker {
  constructor() {
    this.name = 'RatioChecker';
    this.violations = [];
  }

  /**
   * 检查结算数据中比例是否超标
   * @param {SettlementRecord[]} settlementRecords - 结算记录列表
   * @param {RatioControl[]} ratioControls - 比例控制配置
   * @param {string} period - 分析周期 (month/quarter/year)
   * @returns {ViolationRecord[]} 违章记录列表
   */
  check(settlementRecords, ratioControls, period = 'month') {
    this.violations = [];

    // 1. 按科室和时间周期聚合费用（用于计算比例）
    const aggregated = this.aggregateByDepartmentAndPeriod(settlementRecords, period);

    // 2. 对每个科室的每个周期检查各类比例指标
    for (const deptKey of Object.keys(aggregated)) {
      const deptData = aggregated[deptKey];

      // 检查各类比例控制
      for (const control of ratioControls) {
        // 跳过未激活的控制，如果 active 字段不存在则默认为 true
        if (control.active === false) continue;

        const currentRatio = this.calculateRatio(deptData, control.code);
        const limitRatio = control.upperLimit / 100; // 转换为小数
        const warningRatio = control.warningLimit / 100;

        // 检查是否超过上限
        if (currentRatio > limitRatio) {
          const exceedRatio = currentRatio - limitRatio;

          // 确定违章严重程度
          const severity = this.determineSeverity(exceedRatio);

          // 生成违章记录
          const violation = new ViolationRecord({
            id: `V_RATIO_${deptData.department}_${control.code}_${period}_${Date.now()}`,
            type: ViolationType.RUNNING_RED_LIGHT,
            typeName: '闯红灯 (比例超标)',
            driverId: deptData.department,
            driverName: deptData.departmentName || deptData.department,
            violationTime: deptData.periodKey,
            violationAmount: (currentRatio * 100).toFixed(2),
            limitValue: control.upperLimit,
            exceedRatio: exceedRatio,
            severity: severity,
            description: `${deptData.departmentName || deptData.department} ${period}${control.name}超标: 当前 ${(currentRatio * 100).toFixed(2)}% vs 上限 ${control.upperLimit}% (超标 ${(exceedRatio * 100).toFixed(2)}个百分点)`,
            ruleViolated: `${control.name}控制: 上限 ${control.upperLimit}%`
          });

          this.violations.push(violation);
        }
        // 检查是否超过警告线（但未超标）
        else if (currentRatio > warningRatio && currentRatio <= limitRatio) {
          // 警告类违章（扣分较少）
          const warningExceedRatio = currentRatio - warningRatio;

          const violation = new ViolationRecord({
            id: `V_RATIO_WARN_${deptData.department}_${control.code}_${period}_${Date.now()}`,
            type: ViolationType.FATIGUE_DRIVING,
            typeName: '疲劳驾驶 (接近警戒线)',
            driverId: deptData.department,
            driverName: deptData.departmentName || deptData.department,
            violationTime: deptData.periodKey,
            violationAmount: (currentRatio * 100).toFixed(2),
            limitValue: control.warningLimit,
            exceedRatio: warningExceedRatio,
            severity: 'low',
            description: `${deptData.departmentName || deptData.department} ${period}${control.name}接近警戒线: 当前 ${(currentRatio * 100).toFixed(2)}% vs 警戒线 ${control.warningLimit}%`,
            ruleViolated: `${control.name}控制: 警戒线 ${control.warningLimit}%`
          });

          this.violations.push(violation);
        }
      }
    }

    return this.violations;
  }

  /**
   * 计算科室的比例指标
   * @param {Object} deptData - 科室聚合数据
   * @param {string} ratioCode - 比例指标代码 (药占比/耗材占比/检查占比/手术占比/自费项目比例)
   * @returns {number} 比例值 (0-1)
   */
  calculateRatio(deptData, ratioCode) {
    const totalAmount = deptData.totalAmount;
    if (totalAmount === 0) return 0;

    switch (ratioCode) {
      case '药占比':
      case 'drug_ratio':
        return deptData.drugAmount / totalAmount;

      case '耗材占比':
      case 'material_ratio':
        return deptData.materialAmount / totalAmount;

      case '检查占比':
      case 'check_ratio':
        return deptData.checkAmount / totalAmount;

      case '手术占比':
      case 'surgery_ratio':
        return deptData.surgeryAmount / totalAmount;

      case '自费项目比例':
      case 'self_pay_ratio':
        return deptData.selfPayAmount / totalAmount;

      default:
        return 0;
    }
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
          selfPayAmount: 0,
          count: 0
        };
      }

      aggregated[departmentKey].totalAmount += record.totalAmount;
      aggregated[departmentKey].drugAmount += record.drugAmount;
      aggregated[departmentKey].materialAmount += record.materialAmount;
      aggregated[departmentKey].checkAmount += record.checkAmount;
      aggregated[departmentKey].surgeryAmount += record.surgeryAmount;
      aggregated[departmentKey].otherAmount += record.otherAmount;
      aggregated[departmentKey].selfPayAmount += record.selfPayAmount;
      aggregated[departmentKey].count += 1;
    }

    return aggregated;
  }

  /**
   * 确定违章严重程度
   * @param {number} exceedRatio - 超标的比例（超出上限的部分）
   * @returns {string} 严重程度 (low/medium/high/critical)
   */
  determineSeverity(exceedRatio) {
    if (exceedRatio <= 0) return 'low';

    // 超标比例分级
    if (exceedRatio > 0.5) return 'critical';   // 超标50%以上（如药占比50% vs 上限30%）
    if (exceedRatio > 0.2) return 'high';       // 超标20%-50%
    if (exceedRatio > 0.1) return 'medium';     // 超标10%-20%
    return 'low';                                 // 超标0%-10%
  }

  /**
   * 格式化百分比
   * @param {number} ratio - 比例值 (0-1)
   * @returns {string} 格式化后的百分比 (如 "30.50%")
   */
  formatRatio(ratio) {
    return `${(ratio * 100).toFixed(2)}%`;
  }

  /**
   * 获取违章报告摘要
   * @returns {Object} 违章报告
   */
  getReport() {
    const summary = {
      totalDepartments: 0,
      departmentsWithViolations: 0,
      violationsBySeverity: {
        low: 0,
        medium: 0,
        high: 0,
        critical: 0
      },
      violationsByRatioType: {},
      violationsByDepartment: {}
    };

    for (const violation of this.violations) {
      summary.totalDepartments += 1;
      summary.departmentsWithViolations += 1;
      summary.violationsBySeverity[violation.severity] += 1;

      // 按比例类型统计
      const ratioType = violation.typeName.includes('炮红灯') ? '闯红灯(超标)' : '疲劳驾驶(警告)';
      if (!summary.violationsByRatioType[ratioType]) {
        summary.violationsByRatioType[ratioType] = { count: 0, violations: [] };
      }
      summary.violationsByRatioType[ratioType].count += 1;
      summary.violationsByRatioType[ratioType].violations.push({
        department: violation.driverId,
        time: violation.violationTime,
        value: violation.violationAmount,
        severity: violation.severity
      });

      // 按科室统计
      const dept = violation.driverId;
      if (!summary.violationsByDepartment[dept]) {
        summary.violationsByDepartment[dept] = {
          count: 0,
          violations: []
        };
      }
      summary.violationsByDepartment[dept].count += 1;
      summary.violationsByDepartment[dept].violations.push({
        ratioType: violation.typeName,
        time: violation.violationTime,
        value: violation.violationAmount,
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
   * 生成比例违章报告 (CSV格式)
   * @param {string} outputPath - 输出文件路径
   * @returns {string} 文件路径
   */
  exportCSV(outputPath) {
    const headers = [
      '科室代码', '科室名称', '周期', '比例指标', '当前值(%)', '控制上限(%)',
      '超标百分点', '严重程度', '违规描述'
    ];

    const rows = [headers.join(',')];

    for (const v of this.violations) {
      const row = [
        v.driverId,
        `"${v.driverName}"`,
        v.violationTime,
        v.typeName === '闯红灯 (比例超标)' ? v.ruleViolated.match(/控制: 上限 (\d+)%/)?.[1] || '' : '',
        v.violationAmount,
        v.limitValue,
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

  /**
   * 计算科室驾驶评分（基于比例超标情况）
   * @param {string} departmentCode - 科室代码
   * @param {SettlementRecord[]} records - 结算记录
   * @param {RatioControl[]} ratioControls - 比例控制配置
   * @param {string} period - 分析周期
   * @returns {Object} 评分结果 {score, licenseStatus, violations}
   */
  calculateDepartmentScore(departmentCode, records, ratioControls, period = 'month') {
    // 过滤该科室的记录
    const deptRecords = records.filter(r => r.department === departmentCode);

    // 检查
    const violations = this.check(deptRecords, ratioControls, period);

    // 计算分数
    let score = 12; // 满分12分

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

    return { score, licenseStatus, violations, violationCount: violations.length };
  }
}

/**
 * 批量检测多个周期的比例控制
 */
class PeriodicRatioChecker {
  constructor() {
    this.checker = new RatioChecker();
    this.results = {};
  }

  /**
   * 检测多个周期
   * @param {SettlementRecord[]} records - 结算记录
   * @param {RatioControl[]} controls - 比例控制配置
   * @param {string[]} periods - 需要检测的周期数组
   * @returns {Object} 每个周期的检测结果
   */
  checkAllPeriods(records, controls, periods = ['month', 'quarter', 'year']) {
    for (const period of periods) {
      this.results[period] = this.checker.check(records, controls, period);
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
      criticalViolations: 0,
      highViolations: 0,
      violationsByPeriod: {},
      violationsByRatioType: {},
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
          violationAmount: v.violationAmount,
          exceedRatio: v.exceedRatio,
          severity: v.severity
        }))
      };

      summary.totalViolations += violations.length;

      for (const v of violations) {
        if (v.severity === 'critical') summary.criticalViolations += 1;
        if (v.severity === 'high') summary.highViolations += 1;
        summary.departmentsAtRisk.add(v.driverId);

        // 按比例类型统计
        const ratioType = v.type;
        if (!summary.violationsByRatioType[ratioType]) {
          summary.violationsByRatioType[ratioType] = { count: 0, violations: [] };
        }
        summary.violationsByRatioType[ratioType].count += 1;
        summary.violationsByRatioType[ratioType].violations.push(v);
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
      violationsByPeriod: summary.violationsByPeriod,
      violationsByRatioType: summary.violationsByRatioType
    };
  }

  /**
   * 生成整体驾驶评分
   * @param {SettlementRecord[]} records - 结算记录
   * @param {RatioControl[]} controls - 比例控制配置
   * @param {string[]} departments - 科室代码列表
   * @param {string} period - 分析周期
   * @returns {Object} 科室评分列表
   */
  generateScores(records, controls, departments, period = 'month') {
    const scores = [];

    for (const deptCode of departments) {
      const deptRecords = records.filter(r => r.department === deptCode);
      if (deptRecords.length === 0) continue;

      const result = this.checker.calculateDepartmentScore(deptCode, records, controls, period);
      scores.push({
        departmentCode: deptCode,
        departmentName: deptRecords[0]?.departmentName || deptCode,
        score: result.score,
        licenseStatus: result.licenseStatus,
        violationCount: result.violationCount,
        violations: result.violations
      });
    }

    // 按分数排序
    scores.sort((a, b) => a.score - b.score);

    return scores;
  }
}

/**
 * 比例控制助手函数
 */

/**
 * 计算单条结算记录的比例
 * @param {SettlementRecord} record - 结算记录
 * @returns {Object} 各比例指标
 */
function calculateRecordRatios(record) {
  const total = record.totalAmount;
  if (total === 0) {
    return {
      drugRatio: 0,
      materialRatio: 0,
      checkRatio: 0,
      surgeryRatio: 0,
      selfPayRatio: 0
    };
  }

  return {
    drugRatio: record.drugAmount / total,
    materialRatio: record.materialAmount / total,
    checkRatio: record.checkAmount / total,
    surgeryRatio: record.surgeryAmount / total,
    selfPayRatio: record.selfPayAmount / total
  };
}

/**
 * 计算科室的比例趋势
 * @param {SettlementRecord[]} records - 结算记录
 * @param {string} departmentCode - 科室代码
 * @returns {Object} 按月份的比例趋势
 */
function calculateDepartmentTrend(records, departmentCode) {
  const deptRecords = records.filter(r => r.department === departmentCode);
  const monthly = {};

  // 按月聚合
  for (const record of deptRecords) {
    const month = record.monthKey;
    if (!monthly[month]) {
      monthly[month] = {
        month: month,
        totalAmount: 0,
        drugAmount: 0,
        materialAmount: 0,
        checkAmount: 0,
        surgeryAmount: 0,
        selfPayAmount: 0
      };
    }
    monthly[month].totalAmount += record.totalAmount;
    monthly[month].drugAmount += record.drugAmount;
    monthly[month].materialAmount += record.materialAmount;
    monthly[month].checkAmount += record.checkAmount;
    monthly[month].surgeryAmount += record.surgeryAmount;
    monthly[month].selfPayAmount += record.selfPayAmount;
  }

  // 计算每月比例
  const trend = [];
  for (const month of Object.keys(monthly).sort()) {
    const data = monthly[month];
    const ratios = calculateRecordRatios({
      totalAmount: data.totalAmount,
      drugAmount: data.drugAmount,
      materialAmount: data.materialAmount,
      checkAmount: data.checkAmount,
      surgeryAmount: data.surgeryAmount,
      selfPayAmount: data.selfPayAmount
    });
    trend.push({
      month: month,
      ...ratios
    });
  }

  return trend;
}

// 导出
module.exports = {
  RatioChecker,
  PeriodicRatioChecker,
  calculateRecordRatios,
  calculateDepartmentTrend
};
