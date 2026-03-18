/**
 * 科室排名控制器
 * 处理科室违章排名相关的 API 请求
 */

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
 * 违章严重程度排序
 */
const SEVERITY_ORDER = { critical: 4, high: 3, medium: 2, low: 1 };

/**
 * 获取科室排名
 */
function getDepartmentRankings(req, res) {
  const {
    page = 1,
    pageSize = 20,
    period = 'month',
    orderBy = 'violations',
    severityFilter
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

    // 获取科室分组数据
    let departments = report.byDriver || [];
    const summary = report.summary || {};

    // 应用严重程度筛选
    if (severityFilter) {
      departments = departments.filter(d =>
        Object.values(d.severities).some(count => {
          if (severityFilter === 'high-risk') {
            return d.severities.critical > 0 || d.severities.high > 0;
          }
          return d.severities[severityFilter] > 0;
        })
      );
    }

    // 排序
    if (orderBy === 'score') {
      // 按评分升序排序（评分低的排前面）
      departments.sort((a, b) => a.score - b.score);
    } else if (orderBy === 'amount') {
      // 按超支金额降序排序
      departments.sort((a, b) => b.totalExceedAmount - a.totalExceedAmount);
    } else {
      // 默认按违章数量降序排序
      departments.sort((a, b) => b.totalViolations - a.totalViolations);
    }

    // 添加排名
    departments = departments.map((d, index) => ({
      ...d,
      rank: index + 1
    }));

    // 分页
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedDepartments = departments.slice(startIndex, endIndex);

    // 计算分页信息
    const total = departments.length;

    res.json({
      success: true,
      data: paginatedDepartments,
      meta: {
        total,
        page: parseInt(page, 10),
        pageSize: parseInt(pageSize, 10),
        totalPages: Math.ceil(total / pageSize)
      },
      summary: {
        totalDepartments: summary.uniqueDrivers ? summary.uniqueDrivers.length : departments.length,
        totalViolations: summary.totalViolations || 0,
        totalExceedAmount: summary.totalExceedAmount || 0,
        criticalCount: summary.violationsBySeverity?.critical || 0,
        suspendedCount: departments.filter(d => d.licenseStatus === 'suspended').length,
        revokedCount: departments.filter(d => d.licenseStatus === 'revoked').length
      },
      paginationUrl: {
        next: total > endIndex ? `/api/v1/rankings/departments?page=${parseInt(page, 10) + 1}&pageSize=${pageSize}&orderBy=${orderBy}` : null,
        prev: page > 1 ? `/api/v1/rankings/departments?page=${parseInt(page, 10) - 1}&pageSize=${pageSize}&orderBy=${orderBy}` : null
      }
    });
  } catch (error) {
    console.error('[ERROR] Failed to get department rankings:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get department rankings',
      message: error.message
    });
  }
}

/**
 * 获取医生排名
 * 注意：当前示例数据中没有医生级别的明细，此接口返回科室负责人作为医生排名
 */
function getDoctorRankings(req, res) {
  const {
    page = 1,
    pageSize = 20,
    period = 'month',
    orderBy = 'violations'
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

    // 获取科室分组数据（暂时用科室数据代替医生数据）
    let doctors = report.byDriver || [];
    const summary = report.summary || {};

    // 添加虚拟的医生信息（以科室主任名义）
    doctors = doctors.map(d => ({
      doctorId: d.driverId,
      doctorName: `${d.driverName}主任`,
      department: d.driverName,
      totalViolations: d.totalViolations,
      totalExceedAmount: d.totalExceedAmount,
      score: d.score,
      licenseStatus: d.licenseStatus,
      licenseStatusName: d.licenseStatus === 'revoked' ? '吊销' : d.licenseStatus === 'suspended' ? '暂扣' : d.licenseStatus === 'warning' ? '警告' : '良好',
      severities: d.severities,
      violations: d.violations || []
    }));

    // 排序
    if (orderBy === 'score') {
      doctors.sort((a, b) => a.score - b.score);
    } else {
      doctors.sort((a, b) => b.totalViolations - a.totalViolations);
    }

    // 添加排名
    doctors = doctors.map((d, index) => ({
      ...d,
      rank: index + 1
    }));

    // 分页
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedDoctors = doctors.slice(startIndex, endIndex);

    // 计算分页信息
    const total = doctors.length;

    res.json({
      success: true,
      data: paginatedDoctors,
      meta: {
        total,
        page: parseInt(page, 10),
        pageSize: parseInt(pageSize, 10),
        totalPages: Math.ceil(total / pageSize)
      },
      summary: {
        totalDoctors: total,
        totalViolations: summary.totalViolations || 0,
        highRiskCount: doctors.filter(d => d.licenseStatus === 'suspended' || d.licenseStatus === 'revoked').length
      }
    });
  } catch (error) {
    console.error('[ERROR] Failed to get doctor rankings:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get doctor rankings',
      message: error.message
    });
  }
}

/**
 * 获取趋势分析
 * 分析科室违章趋势（按月、季度）
 */
function getTrendAnalysis(req, res) {
  const { departmentId, period: filterPeriod = 'month' } = req.query;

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
    const report = iterator.runAllChecks(settlementRecords, quotas, [filterPeriod]);

    // 获取所有科室的数据
    const allDepartments = report.byDriver || [];
    const summary = report.summary || {};

    // 如果指定了科室ID，只返回该科室的趋势
    let departments = allDepartments;
    if (departmentId) {
      departments = allDepartments.filter(d => d.driverId === departmentId);
    }

    // 为每个科室生成趋势数据（简化版：基于当前周期的数据）
    const trendData = departments.map(d => ({
      departmentId: d.driverId,
      departmentName: d.driverName,
      period: filterPeriod,
      totalViolations: d.totalViolations,
      totalExceedAmount: d.totalExceedAmount,
      score: d.score,
      licenseStatus: d.licenseStatus,
      violationsBySeverity: d.severities,
      violationDetails: (d.violations || []).map(v => ({
        type: v.typeName,
        amount: v.violationAmount,
        ratio: v.exceedRatio,
        severity: v.severity,
        time: v.violationTime
      }))
    }));

    // 统计趋势摘要
    const overallTrend = {
      totalDepartments: departments.length,
      departmentsWithViolations: departments.filter(d => d.totalViolations > 0).length,
      totalViolations: summary.totalViolations || 0,
      totalExceedAmount: summary.totalExceedAmount || 0,
      severityDistribution: summary.violationsBySeverity || { low: 0, medium: 0, high: 0, critical: 0 },
      licenseStatusDistribution: {
        good: departments.filter(d => d.licenseStatus === 'good').length,
        warning: departments.filter(d => d.licenseStatus === 'warning').length,
        suspended: departments.filter(d => d.licenseStatus === 'suspended').length,
        revoked: departments.filter(d => d.licenseStatus === 'revoked').length
      }
    };

    // 计算高风险科室列表
    const highRiskDepartments = departments
      .filter(d => d.licenseStatus === 'suspended' || d.licenseStatus === 'revoked')
      .map(d => ({
        departmentId: d.departmentId,
        departmentName: d.departmentName,
        score: d.score,
        licenseStatus: d.licenseStatus,
        violationCount: d.totalViolations,
        exceedAmount: d.totalExceedAmount
      }));

    res.json({
      success: true,
      data: {
        trend: trendData,
        summary: overallTrend,
        highRiskDepartments
      },
      filter: {
        departmentId,
        period: filterPeriod
      }
    });
  } catch (error) {
    console.error('[ERROR] Failed to get trend analysis:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get trend analysis',
      message: error.message
    });
  }
}

module.exports = {
  getDepartmentRankings,
  getDoctorRankings,
  getTrendAnalysis
};
