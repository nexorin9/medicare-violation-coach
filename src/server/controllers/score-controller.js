/**
 * 驾驶评分控制器
 * 处理驾驶评分相关的 API 请求
 */

const { ScoringEngine } = require('../../engine/scoring');
const { ViolationIterator } = require('../../engine/violation-iterator');
const fs = require('fs');
const path = require('path');

const { parseCSV } = require('../../utils/csv-parser');

/**
 * 获取项目根目录（相对于控制器文件）
 */
function getProjectRoot() {
  return path.resolve(__dirname, '../../../');
}

/**
 * 从 JSON 文件加载定额配置（同步）
 * @param {string} quotasPath - 定额配置文件路径
 * @returns {Object} 配置对象 { departmentQuotas, drgQuotas, itemQuotas, ratioControls }
 */
function loadQuotas(quotasPath) {
  const fullPath = path.resolve(quotasPath);
  const fileContent = fs.readFileSync(fullPath, 'utf-8');
  const data = JSON.parse(fileContent);

  return {
    departmentQuotas: data.departmentQuotas || [],
    drgQuotas: data.drgQuotas || [],
    itemQuotas: data.itemQuotas || [],
    ratioControls: data.ratioControls || []
  };
}

/**
 * 从 CSV 文件加载结算记录（同步）
 * @param {string} csvPath - CSV 文件路径
 * @returns {Array} 结算记录数组
 */
function loadSettlementCSV(csvPath) {
  const fullPath = path.resolve(csvPath);
  const fileContent = fs.readFileSync(fullPath, 'utf-8');
  return parseCSV(fileContent);
}

/**
 * 获取评分列表
 * 支持按类型筛选（driver/department/doctor/drg）
 */
function getScoreList(req, res) {
  const {
    page = 1,
    pageSize = 20,
    type = 'driver',
    period = 'month'
  } = req.query;

  const projectRoot = getProjectRoot();
  const dataDir = process.env.DATA_DIR || path.join(projectRoot, 'data');

  try {
    // 加载数据（同步方式）
    const settlementPath = path.join(dataDir, 'example-settlement.csv');
    const quotasPath = path.join(dataDir, 'example-quotas.json');

    const settlementRecords = loadSettlementCSV(settlementPath);
    const quotas = loadQuotas(quotasPath);

    // 运行违章检测
    const iterator = new ViolationIterator();
    const report = iterator.runAllChecks(settlementRecords, quotas, [period]);

    // 获取评分引擎
    const scoringEngine = new ScoringEngine();

    // 根据类型获取数据
    let drivers = [];
    let summary = {};

    if (type === 'department' || type === 'driver') {
      // 科室评分
      drivers = report.byDriver || [];
      drivers = drivers.map(d => ({
        driverId: d.driverId,
        driverName: d.driverName,
        driverType: 'department',
        score: d.score,
        licenseStatus: d.licenseStatus,
        licenseStatusName: d.licenseStatus === 'revoked' ? '吊销' : d.licenseStatus === 'suspended' ? '暂扣' : d.licenseStatus === 'warning' ? '警告' : '良好',
        violationCount: d.totalViolations,
        maxScore: 12,
        detailedPenalties: (d.violations || []).map(v => ({
          type: v.typeName,
          penalty: v.exceedRatio > 0.5 ? 15 : v.severity === 'critical' ? 12 : v.severity === 'high' ? 8 : v.severity === 'medium' ? 5 : 2,
          time: v.violationTime
        }))
      }));
      summary = {
        totalDrivers: drivers.length,
        averageScore: drivers.length > 0 ? Math.round(drivers.reduce((sum, d) => sum + d.score, 0) / drivers.length * 100) / 100 : 0,
        statusDistribution: {
          good: drivers.filter(d => d.licenseStatus === 'good').length,
          warning: drivers.filter(d => d.licenseStatus === 'warning').length,
          suspended: drivers.filter(d => d.licenseStatus === 'suspended').length,
          revoked: drivers.filter(d => d.licenseStatus === 'revoked').length
        }
      };
    } else if (type === 'doctor') {
      // 医生评分（基于科室数据）
      drivers = (report.byDriver || []).map(d => ({
        driverId: d.driverId,
        driverName: `${d.driverName}主任`,
        driverType: 'doctor',
        score: d.score,
        licenseStatus: d.licenseStatus,
        licenseStatusName: d.licenseStatus === 'revoked' ? '吊销' : d.licenseStatus === 'suspended' ? '暂扣' : d.licenseStatus === 'warning' ? '警告' : '良好',
        department: d.driverName,
        violationCount: d.totalViolations,
        maxScore: 12,
        detailedPenalties: (d.violations || []).map(v => ({
          type: v.typeName,
          penalty: v.exceedRatio > 0.5 ? 15 : v.severity === 'critical' ? 12 : v.severity === 'high' ? 8 : v.severity === 'medium' ? 5 : 2,
          time: v.violationTime
        }))
      }));
      summary = {
        totalDrivers: drivers.length,
        averageScore: drivers.length > 0 ? Math.round(drivers.reduce((sum, d) => sum + d.score, 0) / drivers.length * 100) / 100 : 0,
        statusDistribution: {
          good: drivers.filter(d => d.licenseStatus === 'good').length,
          warning: drivers.filter(d => d.licenseStatus === 'warning').length,
          suspended: drivers.filter(d => d.licenseStatus === 'suspended').length,
          revoked: drivers.filter(d => d.licenseStatus === 'revoked').length
        }
      };
    } else if (type === 'drg') {
      // 病种评分（暂未实现，返回空）
      drivers = [];
      summary = {
        totalDrivers: 0,
        averageScore: 0,
        statusDistribution: { good: 0, warning: 0, suspended: 0, revoked: 0 }
      };
    }

    // 按评分排序（升序，低分排前面）
    drivers.sort((a, b) => a.score - b.score);

    // 添加排名
    drivers = drivers.map((d, index) => ({
      ...d,
      rank: index + 1
    }));

    // 分页
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedDrivers = drivers.slice(startIndex, endIndex);

    res.json({
      success: true,
      data: paginatedDrivers,
      meta: {
        total: drivers.length,
        page: parseInt(page, 10),
        pageSize: parseInt(pageSize, 10),
        totalPages: Math.ceil(drivers.length / pageSize)
      },
      summary: summary,
      filter: { type, period }
    });
  } catch (error) {
    console.error('[ERROR] Failed to get score list:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get score list',
      message: error.message
    });
  }
}

/**
 * 获取单个驾驶员评分
 */
function getDriverScore(req, res) {
  const { driverId } = req.params;
  const { type = 'driver', period = 'month' } = req.query;

  const projectRoot = getProjectRoot();
  const dataDir = process.env.DATA_DIR || path.join(projectRoot, 'data');

  try {
    // 加载数据（同步方式）
    const settlementPath = path.join(dataDir, 'example-settlement.csv');
    const quotasPath = path.join(dataDir, 'example-quotas.json');

    const settlementRecords = loadSettlementCSV(settlementPath);
    const quotas = loadQuotas(quotasPath);

    // 运行违章检测
    const iterator = new ViolationIterator();
    const report = iterator.runAllChecks(settlementRecords, quotas, [period]);

    // 查找指定的驾驶员
    let driverData = null;

    if (type === 'doctor') {
      // 医生类型，查找对应的科室数据
      driverData = (report.byDriver || []).find(d => d.driverId === driverId || d.driverName === driverId.replace('主任', ''));
      if (driverData) {
        driverData = {
          driverId: driverData.driverId,
          driverName: `${driverData.driverName}主任`,
          driverType: 'doctor',
          department: driverData.driverName,
          score: driverData.score,
          licenseStatus: driverData.licenseStatus,
          licenseStatusName: driverData.licenseStatus === 'revoked' ? '吊销' : driverData.licenseStatus === 'suspended' ? '暂扣' : driverData.licenseStatus === 'warning' ? '警告' : '良好',
          violationCount: driverData.totalViolations,
          maxScore: 12,
          detailedPenalties: (driverData.violations || []).map(v => ({
            type: v.typeName,
            penalty: v.exceedRatio > 0.5 ? 15 : v.severity === 'critical' ? 12 : v.severity === 'high' ? 8 : v.severity === 'medium' ? 5 : 2,
            time: v.violationTime
          })),
          violations: driverData.violations || []
        };
      }
    } else {
      // 科室/驾驶员类型
      driverData = (report.byDriver || []).find(d => d.driverId === driverId || d.driverName === driverId);
      if (driverData) {
        driverData = {
          driverId: driverData.driverId,
          driverName: driverData.driverName,
          driverType: 'department',
          score: driverData.score,
          licenseStatus: driverData.licenseStatus,
          licenseStatusName: driverData.licenseStatus === 'revoked' ? '吊销' : driverData.licenseStatus === 'suspended' ? '暂扣' : driverData.licenseStatus === 'warning' ? '警告' : '良好',
          violationCount: driverData.totalViolations,
          maxScore: 12,
          detailedPenalties: (driverData.violations || []).map(v => ({
            type: v.typeName,
            penalty: v.exceedRatio > 0.5 ? 15 : v.severity === 'critical' ? 12 : v.severity === 'high' ? 8 : v.severity === 'medium' ? 5 : 2,
            time: v.violationTime
          })),
          violations: driverData.violations || []
        };
      }
    }

    if (!driverData) {
      return res.status(404).json({
        success: false,
        error: 'Driver not found',
        message: `Driver with id ${driverId} was not found`
      });
    }

    // 计算驾照等级
    const scoringEngine = new ScoringEngine();
    const licenseClass = scoringEngine.getLicenseClass(
      { type: driverData.driverType === 'doctor' ? 'doctor' : 'department', name: driverData.driverName },
      driverData.score
    );

    res.json({
      success: true,
      data: {
        ...driverData,
        licenseClass: licenseClass,
        licenseClassName: licenseClass === 'A' ? '科室主任/副主任医师' : licenseClass === 'B' ? '主治医师' : licenseClass === 'C' ? '住院医师' : '实习医师',
        resetDate: scoringEngine.calculateResetDate(driverData.violations)
      }
    });
  } catch (error) {
    console.error('[ERROR] Failed to get driver score:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get driver score',
      message: error.message
    });
  }
}

/**
 * 获取状态统计
 */
function getStatusStats(req, res) {
  const { type = 'driver', period = 'month' } = req.query;

  const projectRoot = getProjectRoot();
  const dataDir = process.env.DATA_DIR || path.join(projectRoot, 'data');

  try {
    // 加载数据（同步方式）
    const settlementPath = path.join(dataDir, 'example-settlement.csv');
    const quotasPath = path.join(dataDir, 'example-quotas.json');

    const settlementRecords = loadSettlementCSV(settlementPath);
    const quotas = loadQuotas(quotasPath);

    // 运行违章检测
    const iterator = new ViolationIterator();
    const report = iterator.runAllChecks(settlementRecords, quotas, [period]);

    // 获取评分引擎
    const scoringEngine = new ScoringEngine();

    // 根据类型统计
    let drivers = [];
    if (type === 'doctor') {
      drivers = (report.byDriver || []).map(d => ({
        driverId: d.driverId,
        driverName: `${d.driverName}主任`,
        score: d.score,
        licenseStatus: d.licenseStatus
      }));
    } else {
      drivers = (report.byDriver || []).map(d => ({
        driverId: d.driverId,
        driverName: d.driverName,
        score: d.score,
        licenseStatus: d.licenseStatus
      }));
    }

    // 计算状态分布
    const statusDistribution = {
      good: drivers.filter(d => d.licenseStatus === 'good').length,
      warning: drivers.filter(d => d.licenseStatus === 'warning').length,
      suspended: drivers.filter(d => d.licenseStatus === 'suspended').length,
      revoked: drivers.filter(d => d.licenseStatus === 'revoked').length
    };

    // 计算高风险科室（暂扣或吊销）
    const highRiskDrivers = drivers
      .filter(d => d.licenseStatus === 'suspended' || d.licenseStatus === 'revoked')
      .map(d => ({
        driverId: d.driverId,
        driverName: d.driverName,
        score: d.score,
        licenseStatus: d.licenseStatus
      }));

    // 获取驾照状态统计
    const licenseStats = {
      totalDrivers: drivers.length,
      averageScore: drivers.length > 0 ? Math.round(drivers.reduce((sum, d) => sum + d.score, 0) / drivers.length * 100) / 100 : 0,
      minScore: drivers.length > 0 ? Math.min(...drivers.map(d => d.score)) : 0,
      maxScore: drivers.length > 0 ? Math.max(...drivers.map(d => d.score)) : 0,
      statusDistribution,
      highRiskCount: highRiskDrivers.length,
      highRiskDrivers: highRiskDrivers
    };

    res.json({
      success: true,
      data: licenseStats,
      filter: { type, period }
    });
  } catch (error) {
    console.error('[ERROR] Failed to get status stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get status stats',
      message: error.message
    });
  }
}

module.exports = {
  getScoreList,
  getDriverScore,
  getStatusStats
};
