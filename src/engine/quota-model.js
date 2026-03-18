/**
 * 医保定额数据模型
 * 将医保定额规则比作交通法规，科室比作驾驶员
 * @module medicare-violation-coach/engine/quota-model
 */

'use strict';

// 1. 医保结算数据模型

/**
 * 医保结算记录
 * 表示一次医保结算的完整信息
 */
exports.SettlementRecord = class SettlementRecord {
  constructor(data) {
    this.id = data.id;
    this.department = data.department;
    this.departmentName = data.departmentName;
    this.doctorId = data.doctorId;
    this.doctorName = data.doctorName;
    this.patientId = data.patientId;
    this.drgCode = data.drgCode;
    this.drgName = data.drgName;
    this.settlementDate = data.settlementDate;
    this.totalAmount = data.totalAmount;
    this.drugAmount = data.drugAmount;
    this.materialAmount = data.materialAmount;
    this.checkAmount = data.checkAmount;
    this.surgeryAmount = data.surgeryAmount;
    this.otherAmount = data.otherAmount;
    this['医保报销金额'] = data['医保报销金额'];
    this.selfPayAmount = data.selfPayAmount;
    this.diagnosis = data.diagnosis;
    this.items = data.items || [];
  }

  // 计算药占比
  get drugRatio() {
    return this.totalAmount > 0 ? this.drugAmount / this.totalAmount : 0;
  }

  // 计算耗材占比
  get materialRatio() {
    return this.totalAmount > 0 ? this.materialAmount / this.totalAmount : 0;
  }

  // 计算检查占比
  get checkRatio() {
    return this.totalAmount > 0 ? this.checkAmount / this.totalAmount : 0;
  }

  // 月份键 (用于聚合)
  get monthKey() {
    const date = this.settlementDate instanceof Date ? this.settlementDate : new Date(this.settlementDate);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`; // YYYY-MM
  }

  // 季度键
  get quarterKey() {
    const date = this.settlementDate instanceof Date ? this.settlementDate : new Date(this.settlementDate);
    const quarter = Math.floor(date.getMonth() / 3) + 1;
    return `${date.getFullYear()}-Q${quarter}`;
  }

  // 年度键
  get yearKey() {
    const date = this.settlementDate instanceof Date ? this.settlementDate : new Date(this.settlementDate);
    return String(date.getFullYear());
  }
};

/**
 * 定额标准类型枚举
 */
exports.QuotaType = {
  DEPARTMENT: 'department',   // 科室定额
  DRG: 'drg',                 // 病种定额
  ITEM: 'item',               // 项目定额
  RATIO: 'ratio'              // 比例控制
};

/**
 * 定额标准模型
 */
exports.QuotaStandard = class QuotaStandard {
  constructor(data) {
    this.id = data.id;
    this.type = data.type;
    this.code = data.code;
    this.name = data.name;
    this.period = data.period;
    this.limitValue = data.limitValue;
    this.unit = data.unit;
    this.description = data.description;
    this.active = data.active !== false;
  }
};

/**
 * 比例控制模型 (药占比、耗材占比等)
 */
exports.RatioControl = class RatioControl {
  constructor(data) {
    this.id = data.id;
    this.name = data.name;
    this.code = data.code;
    this.upperLimit = data.upperLimit;
    this.warningLimit = data.warningLimit;
    this.description = data.description;
  }
};

/**
 * 违章类型枚举 (交通法规类比)
 */
exports.ViolationType = {
  // 超速 - 费用超支
  SPEEDING: 'speeding',
  // 闯红灯 - 明显违反规则
  RUNNING_RED_LIGHT: 'running_red_light',
  // 逆行 - 不合理诊疗
  DRIVING_AGAINST_LANE: 'driving_against_lane',
  // 无证驾驶 - 超范围执业
  DRIVING_UNLICENSED: 'driving_unlicensed',
  // 酒驾 - 严重违规
  DRUNK_DRIVING: 'drunk_driving',
  // 疲劳驾驶 - 过度医疗
  FATIGUE_DRIVING: 'fatigue_driving'
};

/**
 * 违章记录模型
 */
exports.ViolationRecord = class ViolationRecord {
  constructor(data) {
    this.id = data.id;
    this.type = data.type;
    this.typeName = data.typeName;
    this.driverId = data.driverId;
    this.driverName = data.driverName;
    this.violationTime = data.violationTime;
    this.violationAmount = data.violationAmount;
    this.limitValue = data.limitValue;
    this.exceedRatio = data.exceedRatio;
    this.severity = data.severity;
    this.description = data.description;
    this.ruleViolated = data.ruleViolated;
  }

  // 计算违章扣分 (交通法规类比)
  get penaltyPoints() {
    const severityPoints = {
      low: 3,
      medium: 5,
      high: 10,
      critical: 15
    };
    return severityPoints[this.severity] || 0;
  }
};

// 4. 科室/医生模型 (驾驶员)
/**
 * 驾驶员模型 (科室或医生)
 */
exports.Driver = class Driver {
  constructor(data) {
    this.id = data.id;
    this.name = data.name;
    this.type = data.type;
    this.score = data.score !== undefined ? data.score : 12;
    this.licenseStatus = data.licenseStatus || 'good';
    this.licenseClass = data.licenseClass || 'A';
    this.issueDate = data.issueDate;
    this.expiryDate = data.expiryDate;
    this.violations = data.violations || [];
  }

  // 添加违章记录
  addViolation(violation) {
    this.violations.push(violation);
    this.score = Math.max(0, this.score - violation.penaltyPoints);

    // 更新驾照状态
    if (this.score < 3) {
      this.licenseStatus = 'revoked'; // 吊销
    } else if (this.score < 6) {
      this.licenseStatus = 'suspended'; // 暂扣
    } else if (this.score < 9) {
      this.licenseStatus = 'warning'; // 警告
    } else {
      this.licenseStatus = 'good';
    }
  }

  // 重置分数
  resetScore() {
    this.score = 12;
    this.licenseStatus = 'good';
    this.violations = [];
  }

  // 获取违章次数
  get violationCount() {
    return this.violations.length;
  }

  // 获取严重违章次数
  get severeViolationCount() {
    return this.violations.filter(v => v.severity === 'high' || v.severity === 'critical').length;
  }
};

// 5. 规则引擎接口
/**
 * 规则引擎接口
 * 所有检测器必须实现此接口
 */
class RuleChecker {
  constructor() {
    this.name = this.constructor.name;
  }

  /**
   * 检查结算数据是否违反规则
   * @param {SettlementRecord|SettlementRecord[]} data - 结算数据
   * @returns {ViolationRecord[]} 违章记录列表
   */
  check(data) {
    throw new Error('check() 方法必须被实现');
  }

  /**
   * 获取规则描述
   * @returns {string} 规则描述
   */
  getRuleDescription() {
    return '规则引擎';
  }
}

exports.RuleChecker = RuleChecker;

/**
 * 规则引擎配置
 * @typedef {Object} RulesConfig
 * @property {QuotaStandard[]} departmentQuotas - 科室定额
 * @property {QuotaStandard[]} drgQuotas - 病种定额
 * @property {QuotaStandard[]} itemQuotas - 项目定额
 * @property {RatioControl[]} ratioControls - 比例控制
 * @property {string} defaultPeriod - 默认分析周期 (month/quarter/year)
 */
exports.RulesConfig = class RulesConfig {
  constructor() {
    this.departmentQuotas = [];
    this.drgQuotas = [];
    this.itemQuotas = [];
    this.ratioControls = [];
    this.defaultPeriod = 'month';
  }

  // 添加科室定额
  addDepartmentQuota(quota) {
    this.departmentQuotas.push(quota);
  }

  // 添加病种定额
  addDrgQuota(quota) {
    this.drgQuotas.push(quota);
  }

  // 添加项目定额
  addItemQuota(quota) {
    this.itemQuotas.push(quota);
  }

  // 添加比例控制
  addRatioControl(control) {
    this.ratioControls.push(control);
  }

  // 获取所有 active 的规则
  getActiveRules() {
    return {
      departmentQuotas: this.departmentQuotas.filter(q => q.active),
      drgQuotas: this.drgQuotas.filter(q => q.active),
      itemQuotas: this.itemQuotas.filter(q => q.active),
      ratioControls: this.ratioControls
    };
  }
};

// BaseChecker 依赖于其他模型，延迟在最后导入
// 这避免循环依赖问题
const { BaseChecker } = require('./base-checker');

// 导出所有模型（包括 BaseChecker）
module.exports = {
  SettlementRecord: exports.SettlementRecord,
  QuotaStandard: exports.QuotaStandard,
  RatioControl: exports.RatioControl,
  ViolationRecord: exports.ViolationRecord,
  Driver: exports.Driver,
  RuleChecker: exports.RuleChecker,
  RulesConfig: exports.RulesConfig,
  BaseChecker: BaseChecker,
  QuotaType: exports.QuotaType,
  ViolationType: exports.ViolationType
};
