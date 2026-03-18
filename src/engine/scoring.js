/**
 * 驾驶评分算法模块
 * 根据违章记录计算科室/医生"驾驶评分"
 * 交通法规类比：
 * - 满分12分制
 * - 超速扣分：10%-20%扣5分，20%-50%扣10分，50%-100%扣15分，>100%扣20分
 * - 闯红灯：15-20分
 * - 逆行：12-18分
 * - 酒驾：20分（吊销驾照）
 */

const { ViolationRecord, ViolationType, Driver } = require('./quota-model');

/**
 * 违章扣分规则配置
 * 类比交通法规的扣分标准
 */
const PENALTY_RULES = {
  /**
   * 超速行驶 (费用超支) - 按超支比例扣分
   */
  speeding: {
    getPoints(exceedRatio) {
      if (exceedRatio <= 0) return 0;
      if (exceedRatio <= 0.1) return 0; // 免责阈值
      if (exceedRatio <= 0.2) return 5;
      if (exceedRatio <= 0.5) return 10;
      if (exceedRatio <= 1.0) return 15;
      return 20; // 超支100%以上
    },
    description: '超速行驶 (费用超支)'
  },

  /**
   * 闯红灯 (明显违规) - 固定扣分
   */
  running_red_light: {
    basic: 15,
    severe: 20,
    description: '闯红灯 (明显违规)'
  },

  /**
   * 逆向行驶 (不合理诊疗) - 按严重程度扣分
   */
  driving_against_lane: {
    basic: 12,
    severe: 18,
    description: '逆向行驶 (不合理诊疗)'
  },

  /**
   * 无证驾驶 (超范围执业) - 按严重程度扣分
   */
  driving_unlicensed: {
    basic: 10,
    severe: 15,
    description: '无证驾驶 (超范围执业)'
  },

  /**
   * 酒驾 (严重违规) - 直接吊销驾照
   */
  drunk_driving: {
    points: 20,
    immediateSuspension: true,
    description: '酒驾 (严重违规)'
  },

  /**
   * 疲劳驾驶 (过度医疗) - 按疲劳程度扣分
   */
  fatigue_driving: {
    light: 3,
    moderate: 6,
    severe: 10,
    description: '疲劳驾驶 (过度医疗)'
  },

  /**
   * 事故逃逸 (数据造假) - 最严重处罚
   */
  hit_and_run: {
    points: 24,
    revocation: true,
    description: '事故逃逸 (数据造假)'
  },

  /**
   * 无照驾驶 (无资质执业) - 吊销
   */
  unregistered_driving: {
    points: 24,
    revocation: true,
    description: '无照驾驶 (无资质执业)'
  }
};

/**
 * 违章严重程度与扣分映射
 */
const SEVERITY_PENALTIES = {
  low: 2,      // 轻微违章
  medium: 5,   // 一般违章
  high: 10,    // 严重违章
  critical: 15 // 极严重违章
};

/**
 * 驾照状态定义
 */
const LICENSE_STATUS = {
  GOOD: 'good',       // 良好 (9-12分)
  WARNING: 'warning', // 警告 (6-8分)
  SUSPENDED: 'suspended', // 暂扣 (3-5分)
  REVOKED: 'revoked'  // 吊销 (0-2分)
};

/**
 * 驾照等级
 */
const LICENSE_CLASSES = {
  A: 'A',  // 科室主任/副主任医师
  B: 'B',  // 主治医师
  C: 'C',  // 住院医师
  D: 'D'   // 实习医师
};

/**
 * 评分引擎类
 * 计算科室/医生的"驾驶评分"
 */
class ScoringEngine {
  constructor() {
    this.maxScore = 12; // 满分12分
  }

  /**
   * 计算单个违章的扣分
   * @param {ViolationRecord} violation - 违章记录
   * @returns {number} 扣分值
   */
  calculateViolationPenalty(violation) {
    if (!violation) return 0;

    const type = violation.type;
    const exceedRatio = violation.exceedRatio || 0;
    const severity = violation.severity || 'low';

    // 1. 特殊违章类型直接扣分
    if (type === ViolationType.DRUNK_DRIVING) {
      return PENALTY_RULES.drunk_driving.points;
    }

    if (type === ViolationType.RUNNING_RED_LIGHT) {
      return exceedRatio > 0.5 ? PENALTY_RULES.running_red_light.severe : PENALTY_RULES.running_red_light.basic;
    }

    if (type === ViolationType.DRIVING_AGAINST_LANE) {
      return exceedRatio > 0.5 ? PENALTY_RULES.driving_against_lane.severe : PENALTY_RULES.driving_against_lane.basic;
    }

    if (type === ViolationType.DRIVING_UNLICENSED) {
      return exceedRatio > 0.5 ? PENALTY_RULES.driving_unlicensed.severe : PENALTY_RULES.driving_unlicensed.basic;
    }

    if (type === ViolationType.FATIGUE_DRIVING) {
      if (exceedRatio > 1.0) return PENALTY_RULES.fatigue_driving.severe;
      if (exceedRatio > 0.5) return PENALTY_RULES.fatigue_driving.moderate;
      return PENALTY_RULES.fatigue_driving.light;
    }

    if (type === ViolationType.SPEEDING) {
      return PENALTY_RULES.speeding.getPoints(exceedRatio);
    }

    // 2. 默认按严重程度扣分
    return SEVERITY_PENALTIES[severity] || 0;
  }

  /**
   * 计算驾驶员（科室/医生）的总评分
   * @param {Driver|Object} driver - 驾驶员对象，包含 violations 数组
   * @param {Object} options - 选项
   * @returns {Object} 评分结果
   */
  calculateDriverScore(driver, options = {}) {
    const {
      maxScore = this.maxScore,
      includeHistory = false,
      timeWeighted = false
    } = options;

    let score = maxScore;
    const detailedPenalties = [];

    // 获取违章记录
    const violations = driver.violations || [];

    // 按时间排序（最新的在前）
    const sortedViolations = [...violations].sort((a, b) => {
      return new Date(b.violationTime) - new Date(a.violationTime);
    });

    for (let i = 0; i < sortedViolations.length; i++) {
      const violation = sortedViolations[i];
      const penalty = this.calculateViolationPenalty(violation);
      const weight = timeWeighted ? (1 - i * 0.1) : 1; // 越近的违章权重越高
      const weightedPenalty = Math.round(penalty * weight * 100) / 100;

      score -= weightedPenalty;
      detailedPenalties.push({
        violationId: violation.id,
        type: violation.typeName || violation.type,
        penalty: weightedPenalty,
        weight: weight,
        time: violation.violationTime
      });

      // 如果分数已归零，停止计算
      if (score <= 0) break;
    }

    // 确保分数在有效范围内
    score = Math.max(0, Math.min(maxScore, score));

    // 确定驾照状态
    const licenseStatus = this.getLicenseStatus(score);

    // 确定驾照等级
    const licenseClass = this.getLicenseClass(driver, score);

    // 计算resetDate（驾照重置日期，满12个月后）
    const resetDate = this.calculateResetDate(violations);

    return {
      score: Math.round(score * 100) / 100,
      maxScore: maxScore,
      licenseStatus: licenseStatus,
      licenseClass: licenseClass,
      violationCount: violations.length,
      detailedPenalties: detailedPenalties,
      licenseStatusName: this.getLicenseStatusName(licenseStatus),
      resetDate: resetDate,
      isRevoked: licenseStatus === LICENSE_STATUS.REVOKED,
      isSuspended: licenseStatus === LICENSE_STATUS.SUSPENDED,
      isWarning: licenseStatus === LICENSE_STATUS.WARNING,
      isGood: licenseStatus === LICENSE_STATUS.GOOD
    };
  }

  /**
   * 批量计算多个驾驶员的评分
   * @param {Driver[]} drivers - 驾驶员数组（可选，为空时返回空数组）
   * @param {Object} options - 选项
   * @returns {Object[]} 评分结果数组
   */
  calculateBatchScores(drivers, options = {}) {
    if (!Array.isArray(drivers) || drivers.length === 0) {
      return [];
    }
    return drivers.map(driver => ({
      driverId: driver.id,
      driverName: driver.name,
      driverType: driver.type,
      ...this.calculateDriverScore(driver, options)
    }));
  }

  /**
   * 根据评分确定驾照状态
   * @param {number} score - 当前分数
   * @returns {string} 状态 (good/warning/suspended/revoked)
   */
  getLicenseStatus(score) {
    if (score >= 9) return LICENSE_STATUS.GOOD;
    if (score >= 6) return LICENSE_STATUS.WARNING;
    if (score >= 3) return LICENSE_STATUS.SUSPENDED;
    return LICENSE_STATUS.REVOKED;
  }

  /**
   * 根据驾照状态获取中文名称
   * @param {string} status - 状态代码
   * @returns {string} 中文名称
   */
  getLicenseStatusName(status) {
    const names = {
      [LICENSE_STATUS.GOOD]: '良好',
      [LICENSE_STATUS.WARNING]: '警告',
      [LICENSE_STATUS.SUSPENDED]: '暂扣',
      [LICENSE_STATUS.REVOKED]: '吊销'
    };
    return names[status] || status;
  }

  /**
   * 根据驾驶员情况确定驾照等级
   * @param {Driver} driver - 驾驶员对象
   * @param {number} score - 当前分数
   * @returns {string} 等级 (A/B/C/D)
   */
  getLicenseClass(driver, score) {
    const { type,医医生资历年数 = 0 } = driver;

    // 默认等级
    let baseClass = LICENSE_CLASSES.C;

    // 根据类型确定基础等级
    if (type === 'department') {
      baseClass = LICENSE_CLASSES.A; // 科室高级
    } else if (type === 'doctor') {
      // 根据资历调整
      if (driver.医医生资历年数 >= 10) {
        baseClass = LICENSE_CLASSES.A;
      } else if (driver.医医生资历年数 >= 5) {
        baseClass = LICENSE_CLASSES.B;
      } else {
        baseClass = LICENSE_CLASSES.C;
      }
    }

    // 根据当前分数调整等级
    if (score < 6) {
      // 降一级
      if (baseClass === LICENSE_CLASSES.A) return LICENSE_CLASSES.B;
      if (baseClass === LICENSE_CLASSES.B) return LICENSE_CLASSES.C;
      if (baseClass === LICENSE_CLASSES.C) return LICENSE_CLASSES.D;
    }

    if (score < 3) {
      // 降两级
      if (baseClass === LICENSE_CLASSES.A) return LICENSE_CLASSES.C;
      if (baseClass === LICENSE_CLASSES.B) return LICENSE_CLASSES.D;
      return LICENSE_CLASSES.D;
    }

    // 高分奖励（升级）
    if (score === 12 && baseClass === LICENSE_CLASSES.C) {
      return LICENSE_CLASSES.B;
    }
    if (score >= 12 && baseClass === LICENSE_CLASSES.B) {
      return LICENSE_CLASSES.A;
    }

    return baseClass;
  }

  /**
   * 计算驾照重置日期
   * @param {ViolationRecord[]} violations - 违章记录
   * @returns {string|null} 重置日期 (YYYY-MM-DD)
   */
  calculateResetDate(violations) {
    if (!violations || violations.length === 0) {
      return null;
    }

    // 找到最早的违章日期
    const dates = violations
      .map(v => new Date(v.violationTime))
      .filter(d => !isNaN(d.getTime()));

    if (dates.length === 0) return null;

    const earliestDate = new Date(Math.min(...dates));
    const resetDate = new Date(earliestDate);

    // 加12个月（医保年度）
    resetDate.setMonth(resetDate.getMonth() + 12);

    return resetDate.toISOString().split('T')[0];
  }

  /**
   * 批量评分并按等级排序
   * @param {Driver[]} drivers - 驾驶员数组
   * @returns {Object[]} 排序后的评级结果
   */
  rankDrivers(drivers) {
    const scores = this.calculateBatchScores(drivers);

    // 按分数降序排序
    scores.sort((a, b) => b.score - a.score);

    return scores.map((item, index) => ({
      rank: index + 1,
      ...item
    }));
  }

  /**
   * 生成驾驶评分报告
   * @param {Driver[]} drivers - 驾驶员数组
   * @param {Object} options - 选项
   * @returns {Object} 报告对象
   */
  generateScoreReport(drivers, options = {}) {
    const scores = this.calculateBatchScores(drivers, options);

    // 统计
    const summary = {
      totalDrivers: scores.length,
      averageScore: 0,
      minScore: 12,
      maxScore: 0,
      statusDistribution: {
        [LICENSE_STATUS.GOOD]: 0,
        [LICENSE_STATUS.WARNING]: 0,
        [LICENSE_STATUS.SUSPENDED]: 0,
        [LICENSE_STATUS.REVOKED]: 0
      },
      highestRisk: [],
      perfectScore: 0
    };

    let totalScore = 0;

    for (const item of scores) {
      totalScore += item.score;

      // 状态分布
      summary.statusDistribution[item.licenseStatus]++;

      // 最小/最大值
      if (item.score < summary.minScore) {
        summary.minScore = item.score;
      }
      if (item.score > summary.maxScore) {
        summary.maxScore = item.score;
      }

      // 记录高风险科室
      if (item.licenseStatus === LICENSE_STATUS.SUSPENDED ||
          item.licenseStatus === LICENSE_STATUS.REVOKED) {
        summary.highestRisk.push({
          driverId: item.driverId,
          driverName: item.driverName,
          score: item.score,
          licenseStatus: item.licenseStatus,
          licenseStatusName: item.licenseStatusName
        });
      }

      // 完美分数
      if (item.score >= 12) {
        summary.perfectScore++;
      }
    }

    summary.averageScore = scores.length > 0 ? Math.round(totalScore / scores.length * 100) / 100 : 0;

    // 排名
    const rankedScores = this.rankDrivers(drivers);

    return {
      reportId: `SCORE_REPORT_${Date.now()}`,
      generatedAt: new Date().toISOString(),
      summary: summary,
      rankedScores: rankedScores,
      statusDetails: this.generateStatusDetails(scores)
    };
  }

  /**
   * 生成状态详细信息
   * @param {Object[]} scores - 评分结果
   * @returns {Object} 状态详情
   */
  generateStatusDetails(scores) {
    const statusDetails = {
      [LICENSE_STATUS.GOOD]: {
        count: 0,
        totalScore: 0,
        drivers: []
      },
      [LICENSE_STATUS.WARNING]: {
        count: 0,
        totalScore: 0,
        drivers: []
      },
      [LICENSE_STATUS.SUSPENDED]: {
        count: 0,
        totalScore: 0,
        drivers: []
      },
      [LICENSE_STATUS.REVOKED]: {
        count: 0,
        totalScore: 0,
        drivers: []
      }
    };

    for (const item of scores) {
      const status = item.licenseStatus;
      statusDetails[status].count++;
      statusDetails[status].totalScore += item.score;
      statusDetails[status].drivers.push({
        driverId: item.driverId,
        driverName: item.driverName,
        score: item.score
      });
    }

    // 计算平均分
    for (const status of Object.keys(statusDetails)) {
      const detail = statusDetails[status];
      if (detail.count > 0) {
        detail.averageScore = Math.round(detail.totalScore / detail.count * 100) / 100;
      }
    }

    return statusDetails;
  }

  /**
   * 检查驾照是否有效
   * @param {Object} licenseStatus - 驾照状态
   * @returns {boolean} 是否有效
   */
  isLicenseValid(licenseStatus) {
    return licenseStatus === LICENSE_STATUS.GOOD;
  }

  /**
   * 获取评分等级（A/B/C/D/F）
   * @param {number} score - 分数
   * @returns {string} 等级
   */
  getScoreGrade(score) {
    if (score >= 11) return 'A';
    if (score >= 9) return 'B';
    if (score >= 7) return 'C';
    if (score >= 4) return 'D';
    return 'F';
  }

  /**
   * 获取评分等级描述
   * @param {string} grade - 等级
   * @returns {string} 描述
   */
  getGradeDescription(grade) {
    const descriptions = {
      A: '优秀 (Excellent)',
      B: '良好 (Good)',
      C: '中等 (Fair)',
      D: '较差 (Poor)',
      F: '不合格 (Fail)'
    };
    return descriptions[grade] || grade;
  }

  /**
   * 获取状态统计
   * @param {Object[]} scores - 评分结果数组（可选，不传则返回空统计）
   * @returns {Object} 状态摘要
   */
  getStatusStats(scores) {
    const stats = {
      totalDrivers: 0,
      byStatus: {
        good: 0,
        warning: 0,
        suspended: 0,
        revoked: 0
      },
      averageScore: 0,
      highestScore: 0,
      lowestScore: 12
    };

    if (!Array.isArray(scores) || scores.length === 0) {
      return stats;
    }

    let totalScore = 0;

    for (const item of scores) {
      stats.totalDrivers++;
      totalScore += item.score;

      if (item.licenseStatus in stats.byStatus) {
        stats.byStatus[item.licenseStatus]++;
      }

      if (item.score > stats.highestScore) {
        stats.highestScore = item.score;
      }
      if (item.score < stats.lowestScore) {
        stats.lowestScore = item.score;
      }
    }

    stats.averageScore = Math.round(totalScore / stats.totalDrivers * 100) / 100;

    return stats;
  }
}

/**
 * 科室评分辅助函数
 * @param {Array} violations - 违章记录数组
 * @param {Object} options - 选项
 * @returns {Object} 评分结果
 */
function calculateDepartmentScore(violations, options = {}) {
  const engine = new ScoringEngine();
  const driver = new Driver({
    id: 'dept_summary',
    name: '科室汇总',
    type: 'department',
    violations: violations || []
  });
  return engine.calculateDriverScore(driver, options);
}

/**
 * 医生评分辅助函数
 * @param {Array} violations - 违章记录数组
 * @param {Object} options - 选项
 * @returns {Object} 评分结果
 */
function calculateDoctorScore(violations, options = {}) {
  const engine = new ScoringEngine();
  const driver = new Driver({
    id: 'doctor_summary',
    name: '医生汇总',
    type: 'doctor',
    violations: violations || []
  });
  return engine.calculateDriverScore(driver, options);
}

/**
 * 病种评分辅助函数
 * @param {Array} violations - 违章记录数组
 * @param {Object} options - 选项
 * @returns {Object} 评分结果
 */
function calculateDrgScore(violations, options = {}) {
  const engine = new ScoringEngine();
  const driver = new Driver({
    id: 'drg_summary',
    name: '病种汇总',
    type: 'drg',
    violations: violations || []
  });
  return engine.calculateDriverScore(driver, options);
}

// 导出
module.exports = {
  ScoringEngine,
  PENALTY_RULES,
  SEVERITY_PENALTIES,
  LICENSE_STATUS,
  LICENSE_CLASSES,
  calculateDepartmentScore,
  calculateDoctorScore,
  calculateDrgScore,
  // 便利函数
  calculateViolationPenalty: (v) => new ScoringEngine().calculateViolationPenalty(v),
  getLicenseStatus: (score) => new ScoringEngine().getLicenseStatus(score),
  getLicenseStatusName: (status) => new ScoringEngine().getLicenseStatusName(status)
};
