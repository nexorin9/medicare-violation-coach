/**
 * 医保定额检测规则配置
 * 提供可配置化的违章检测规则
 */

const { RulesConfig, QuotaStandard, RatioControl } = require('./quota-model');

/**
 * 默认的科室定额配置
 * 单位：元/月
 */
const DEFAULT_DEPARTMENT_QUOTAS = {
  '内科系统': { monthly: 500000, quarterly: 1500000, yearly: 6000000 },
  '外科系统': { monthly: 600000, quarterly: 1800000, yearly: 7200000 },
  '急诊科': { monthly: 300000, quarterly: 900000, yearly: 3600000 },
  'ICU': { monthly: 800000, quarterly: 2400000, yearly: 9600000 },
  '检查科室': { monthly: 200000, quarterly: 600000, yearly: 2400000 },
  '药剂科': { monthly: 150000, quarterly: 450000, yearly: 1800000 }
};

/**
 * 默认的病种定额配置 (DRG/DIP)
 * 单位：元/例
 */
const DEFAULT_DRG_QUOTAS = {
  '肺炎': { simple: 5000, complex: 10000 },
  '阑尾炎': { simple: 8000, complex: 15000 },
  '骨折': { simple: 12000, complex: 20000 },
  '冠心病': { simple: 15000, complex: 25000 },
  '脑卒中': { simple: 20000, complex: 35000 },
  '肿瘤化疗': { simple: 18000, complex: 30000 }
};

/**
 * 默认的项目定额配置
 * 单位：元/月
 */
const DEFAULT_ITEM_QUOTAS = {
  'CT检查': { monthly: 100000, times: 500 },
  'MRI检查': { monthly: 80000, times: 300 },
  'DSA造影': { monthly: 60000, times: 100 },
  '高值耗材': { monthly: 200000, type: 'material' },
  '特殊药品': { monthly: 100000, type: 'drug' }
};

/**
 * 默认的比例控制配置
 * 单位：百分比
 */
const DEFAULT_RATIO_CONTROLS = {
  '药占比': { upperLimit: 0.30, warningLimit: 0.25 },
  '耗材占比': { upperLimit: 0.20, warningLimit: 0.15 },
  '检查占比': { upperLimit: 0.25, warningLimit: 0.20 },
  '手术占比': { upperLimit: 0.15, warningLimit: 0.12 },
  '自费项目比例': { upperLimit: 0.10, warningLimit: 0.08 }
};

/**
 * 违章扣分规则 (交通法规类比)
 * 超速 - 费用超支
 * 闯红灯 - 明显违规
 * 逆行 - 不合理诊疗
 * 无证驾驶 - 超范围执业
 * 酒驾 - 严重违规
 * 疲劳驾驶 - 过度医疗
 */
const VIOLATION_PENALTY_POINTS = {
  // 超速 - 费用超支比例
  speeding: {
    '10%-20%': 5,    // 超支10-20%
    '20%-50%': 10,   // 超支20-50%
    '50%-100%': 15,  // 超支50-100%
    '>100%': 20      // 超支100%以上
  },
  // 闯红灯 - 明显违反规则
  running_red_light: {
    basic: 15,
    severe: 20
  },
  // 逆行 - 不合理诊疗
  driving_against_lane: {
    basic: 12,
    severe: 18
  },
  // 无证驾驶 - 超范围执业
  driving_unlicensed: {
    basic: 10,
    severe: 15
  },
  // 酒驾 - 严重违规
  drunk_driving: {
    basic: 20,
    severe: 24 // 吊销驾照
  },
  // 疲劳驾驶 - 过度医疗
  fatigue_driving: {
    '轻度': 3,
    '中度': 6,
    '重度': 10
  }
};

/**
 * 违章严重程度判定
 */
function determineSeverity(exceedRatio, type) {
  if (exceedRatio <= 0) return 'low';

  if (type === 'drunk_driving' || type === 'running_red_light') {
    return exceedRatio > 0.5 ? 'critical' : 'high';
  }

  if (exceedRatio > 1.0) return 'critical';
  if (exceedRatio > 0.5) return 'high';
  if (exceedRatio > 0.2) return 'medium';
  return 'low';
}

/**
 * 违章类型名称映射
 */
const VIOLATION_TYPE_NAMES = {
  speeding: '超速行驶 (费用超支)',
  running_red_light: '闯红灯 (明显违规)',
  driving_against_lane: '逆向行驶 (不合理诊疗)',
  driving_unlicensed: '无证驾驶 (超范围执业)',
  drunk_driving: '酒驾 (严重违规)',
  fatigue_driving: '疲劳驾驶 (过度医疗)'
};

/**
 * 规则配置管理器
 * 支持动态加载和管理各类规则
 */
class RulesConfigManager {
  constructor() {
    this.config = new RulesConfig();
    this.rules = [];
    this.initDefaultRules();
  }

  /**
   * 初始化默认规则
   */
  initDefaultRules() {
    // 初始化科室定额
    for (const [dept, limits] of Object.entries(DEFAULT_DEPARTMENT_QUOTAS)) {
      this.config.addDepartmentQuota(new QuotaStandard({
        id: `dept_${dept}`,
        type: 'department',
        code: dept,
        name: dept,
        period: 'month',
        limitValue: limits.monthly,
        unit: '元',
        description: `${dept} 月度费用定额`,
        active: true
      }));

      // 季度定额
      this.config.addDepartmentQuota(new QuotaStandard({
        id: `dept_${dept}_quarter`,
        type: 'department',
        code: dept,
        name: dept,
        period: 'quarter',
        limitValue: limits.quarterly,
        unit: '元',
        description: `${dept} 季度费用定额`,
        active: true
      }));

      // 年度定额
      this.config.addDepartmentQuota(new QuotaStandard({
        id: `dept_${dept}_year`,
        type: 'department',
        code: dept,
        name: dept,
        period: 'year',
        limitValue: limits.yearly,
        unit: '元',
        description: `${dept} 年度费用定额`,
        active: true
      }));
    }

    // 初始化病种定额
    for (const [drg, limits] of Object.entries(DEFAULT_DRG_QUOTAS)) {
      this.config.addDrgQuota(new QuotaStandard({
        id: `drg_${drg}`,
        type: 'drg',
        code: drg,
        name: drg,
        period: 'month',
        limitValue: limits.simple,
        unit: '元/例',
        description: `${drg} (简单病例) 定额`,
        active: true
      }));

      this.config.addDrgQuota(new QuotaStandard({
        id: `drg_${drg}_complex`,
        type: 'drg',
        code: drg,
        name: `${drg}(复杂)`,
        period: 'month',
        limitValue: limits.complex,
        unit: '元/例',
        description: `${drg} (复杂病例) 定额`,
        active: true
      }));
    }

    // 初始化项目定额
    for (const [item, limits] of Object.entries(DEFAULT_ITEM_QUOTAS)) {
      this.config.addItemQuota(new QuotaStandard({
        id: `item_${item}`,
        type: 'item',
        code: item,
        name: item,
        period: 'month',
        limitValue: limits.monthly,
        unit: '元',
        description: `${item} 月度定额`,
        active: true
      }));
    }

    // 初始化比例控制
    for (const [ratio, limits] of Object.entries(DEFAULT_RATIO_CONTROLS)) {
      this.config.addRatioControl(new RatioControl({
        id: `ratio_${ratio}`,
        name: ratio,
        code: ratio.toLowerCase(),
        upperLimit: limits.upperLimit * 100, // 转为百分比值
        warningLimit: limits.warningLimit * 100,
        description: `${ratio} 控制标准`
      }));
    }

    // 添加违章检测规则
    this.rules = [
      {
        id: 'rule_department_quota',
        name: '科室定额检测',
        type: 'quota',
        checker: 'quota-checker',
        severity: determineSeverity
      },
      {
        id: 'rule_drg_quota',
        name: '病种定额检测',
        type: 'quota',
        checker: 'drg-checker',
        severity: determineSeverity
      },
      {
        id: 'rule_item_quota',
        name: '项目定额检测',
        type: 'quota',
        checker: 'item-checker',
        severity: determineSeverity
      },
      {
        id: 'rule_ratio_control',
        name: '比例控制检测',
        type: 'ratio',
        checker: 'ratio-checker',
        severity: (ratio, type) => {
          if (ratio > 1.0) return 'critical';
          if (ratio > 0.5) return 'high';
          if (ratio > 0.2) return 'medium';
          return 'low';
        }
      }
    ];
  }

  /**
   * 动态添加科室定额
   */
  addDepartmentQuota(deptName, monthlyLimit, quarterlyLimit, yearlyLimit) {
    this.config.addDepartmentQuota(new QuotaStandard({
      id: `dept_${deptName}`,
      type: 'department',
      code: deptName,
      name: deptName,
      period: 'month',
      limitValue: monthlyLimit,
      unit: '元',
      description: `${deptName} 月度费用定额`,
      active: true
    }));

    this.config.addDepartmentQuota(new QuotaStandard({
      id: `dept_${deptName}_quarter`,
      type: 'department',
      code: deptName,
      name: deptName,
      period: 'quarter',
      limitValue: quarterlyLimit,
      unit: '元',
      description: `${deptName} 季度费用定额`,
      active: true
    }));

    this.config.addDepartmentQuota(new QuotaStandard({
      id: `dept_${deptName}_year`,
      type: 'department',
      code: deptName,
      name: deptName,
      period: 'year',
      limitValue: yearlyLimit,
      unit: '元',
      description: `${deptName} 年度费用定额`,
      active: true
    }));
  }

  /**
   * 动态添加病种定额
   */
  addDrgQuota(drgName, simpleLimit, complexLimit) {
    this.config.addDrgQuota(new QuotaStandard({
      id: `drg_${drgName}`,
      type: 'drg',
      code: drgName,
      name: drgName,
      period: 'month',
      limitValue: simpleLimit,
      unit: '元/例',
      description: `${drgName} 简单病例定额`,
      active: true
    }));

    this.config.addDrgQuota(new QuotaStandard({
      id: `drg_${drgName}_complex`,
      type: 'drg',
      code: drgName,
      name: `${drgName}(复杂)`,
      period: 'month',
      limitValue: complexLimit,
      unit: '元/例',
      description: `${drgName} 复杂病例定额`,
      active: true
    }));
  }

  /**
   * 动态添加比例控制
   */
  addRatioControl(ratioName, upperLimit, warningLimit) {
    this.config.addRatioControl(new RatioControl({
      id: `ratio_${ratioName}`,
      name: ratioName,
      code: ratioName.toLowerCase(),
      upperLimit: upperLimit * 100,
      warningLimit: warningLimit * 100,
      description: `${ratioName} 控制标准`
    }));
  }

  /**
   * 加载外部规则配置
   */
  loadConfig(configData) {
    if (configData.departmentQuotas) {
      this.config.departmentQuotas = [];
      for (const q of configData.departmentQuotas) {
        this.config.addDepartmentQuota(new QuotaStandard(q));
      }
    }

    if (configData.drgQuotas) {
      this.config.drgQuotas = [];
      for (const q of configData.drgQuotas) {
        this.config.addDrgQuota(new QuotaStandard(q));
      }
    }

    if (configData.itemQuotas) {
      this.config.itemQuotas = [];
      for (const q of configData.itemQuotas) {
        this.config.addItemQuota(new QuotaStandard(q));
      }
    }

    if (configData.ratioControls) {
      this.config.ratioControls = [];
      for (const c of configData.ratioControls) {
        this.config.addRatioControl(new RatioControl(c));
      }
    }
  }

  /**
   * 获取规则摘要
   */
  getRulesSummary() {
    return {
      departmentQuotas: this.config.departmentQuotas.filter(q => q.active).length,
      drgQuotas: this.config.drgQuotas.filter(q => q.active).length,
      itemQuotas: this.config.itemQuotas.filter(q => q.active).length,
      ratioControls: this.config.ratioControls.length,
      totalRules: this.config.departmentQuotas.length + this.config.drgQuotas.length +
        this.config.itemQuotas.length + this.config.ratioControls.length
    };
  }

  /**
   * 导出规则配置为 JSON
   */
  exportConfig() {
    return {
      departmentQuotas: this.config.departmentQuotas.map(q => ({
        id: q.id,
        type: q.type,
        code: q.code,
        name: q.name,
        period: q.period,
        limitValue: q.limitValue,
        unit: q.unit,
        description: q.description,
        active: q.active
      })),
      drgQuotas: this.config.drgQuotas.map(q => ({
        id: q.id,
        type: q.type,
        code: q.code,
        name: q.name,
        period: q.period,
        limitValue: q.limitValue,
        unit: q.unit,
        description: q.description,
        active: q.active
      })),
      itemQuotas: this.config.itemQuotas.map(q => ({
        id: q.id,
        type: q.type,
        code: q.code,
        name: q.name,
        period: q.period,
        limitValue: q.limitValue,
        unit: q.unit,
        description: q.description,
        active: q.active
      })),
      ratioControls: this.config.ratioControls.map(c => ({
        id: c.id,
        name: c.name,
        code: c.code,
        upperLimit: c.upperLimit,
        warningLimit: c.warningLimit,
        description: c.description
      }))
    };
  }
}

// 导出
module.exports = {
  RulesConfig: require('./quota-model').RulesConfig,
  RulesConfigManager,
  DEFAULT_DEPARTMENT_QUOTAS,
  DEFAULT_DRG_QUOTAS,
  DEFAULT_ITEM_QUOTAS,
  DEFAULT_RATIO_CONTROLS,
  VIOLATION_PENALTY_POINTS,
  VIOLATION_TYPE_NAMES,
  determineSeverity
};
