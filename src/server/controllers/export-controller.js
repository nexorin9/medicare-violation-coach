/**
 * 数据导出控制器
 * 处理报告导出功能
 * 支持 JSON、CSV 格式
 */

const fs = require('fs');
const path = require('path');

// 项目根目录
function getProjectRoot() {
  return path.resolve(__dirname, '../../../');
}

/**
 * 将数据转换为 CSV 格式
 * @param {Array} data - 数据数组
 * @param {Array} fields - 要导出的字段
 * @returns {string} CSV 字符串
 */
function toCSV(data, fields) {
  if (!data || data.length === 0) return '';

  // 确定字段
  const csvFields = fields || Object.keys(data[0]);

  // 表头
  const headers = csvFields.join(',');

  // 数据行
  const rows = data.map(record => {
    return csvFields.map(field => {
      let value = record[field];
      if (value === undefined || value === null) value = '';
      if (typeof value === 'string' && value.includes(',')) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    }).join(',');
  });

  return [headers, ...rows].join('\n');
}

/**
 * 将数据转换为 JSON 格式
 * @param {Array} data - 数据数组
 * @returns {string} JSON 字符串
 */
function toJSON(data) {
  return JSON.stringify(data, null, 2);
}

/**
 * 获取导出文件名
 * @param {string} type - 文件类型
 * @returns {string} 文件名
 */
function getExportFilename(type) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `export_${type}_${timestamp}`;
}

/**
 * 导出违章报告
 * GET /api/export/violations
 */
function exportViolations(req, res) {
  try {
    const { type = 'json' } = req.query;

    const filename = getExportFilename('violations');

    // 加载并解析数据
    const { parseCSV } = require('../../utils/csv-parser');
    const settlementPath = path.join(getProjectRoot(), 'data', 'example-settlement.csv');

    if (!fs.existsSync(settlementPath)) {
      return res.status(404).json({
        success: false,
        error: '未找到结算数据文件'
      });
    }

    const settlementData = parseCSV(fs.readFileSync(settlementPath, 'utf-8'));

    // 生成违章报告
    const violations = generateViolations(settlementData);

    if (type === 'csv') {
      const csv = toCSV(violations, [
        'id', 'type', 'typeName', 'driverId', 'driverName',
        'period', 'violationAmount', 'exceedRatio', 'severity', 'description'
      ]);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
      res.send(csv);
    } else {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.json"`);
      res.json({
        success: true,
        data: violations,
        meta: {
          total: violations.length,
          exportTime: new Date().toISOString()
        }
      });
    }
  } catch (error) {
    console.error('Export violations error:', error);
    res.status(500).json({
      success: false,
      error: '导出失败',
      message: error.message
    });
  }
}

/**
 * 导出评分
 * GET /api/export/scores
 */
function exportScores(req, res) {
  try {
    const { type = 'json' } = req.query;
    const { driverId } = req.query;

    const filename = getExportFilename('scores');

    // 评分数据
    const scores = generateScoreData(driverId);

    if (type === 'csv') {
      const csv = toCSV(scores, [
        'driverId', 'driverName', 'score', 'licenseStatus', 'licenseClass',
        'totalViolations', 'totalExceedAmount'
      ]);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
      res.send(csv);
    } else {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.json"`);
      res.json({
        success: true,
        data: scores,
        meta: {
          total: scores.length,
          exportTime: new Date().toISOString()
        }
      });
    }
  } catch (error) {
    console.error('Export scores error:', error);
    res.status(500).json({
      success: false,
      error: '导出失败',
      message: error.message
    });
  }
}

/**
 * 导出排名
 * GET /api/export/rankings
 */
function exportRankings(req, res) {
  try {
    const { type = 'json' } = req.query;
    const { period = 'month' } = req.query;

    const filename = getExportFilename('rankings');

    // 排名数据
    const rankings = generateRankingData(period);

    if (type === 'csv') {
      const csv = toCSV(rankings, [
        'rank', 'driverId', 'driverName', 'totalViolations',
        'totalExceedAmount', 'score', 'licenseStatus', 'licenseClass'
      ]);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
      res.send(csv);
    } else {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.json"`);
      res.json({
        success: true,
        data: rankings,
        meta: {
          total: rankings.length,
          period: period,
          exportTime: new Date().toISOString()
        }
      });
    }
  } catch (error) {
    console.error('Export rankings error:', error);
    res.status(500).json({
      success: false,
      error: '导出失败',
      message: error.message
    });
  }
}

/**
 * 生成违章报告数据
 */
function generateViolations(settlementData) {
  const violations = [];

  for (let i = 0; i < settlementData.length; i++) {
    const record = settlementData[i];
    if (record.totalAmount > 500000) { // 假设定额为 500000
      // 处理 settlementDate，可能是 Date 对象或字符串
      const period = record.settlementDate
        ? (record.settlementDate instanceof Date
            ? record.settlementDate.toISOString().slice(0, 7)
            : String(record.settlementDate).slice(0, 7))
        : '2025-01';

      violations.push({
        id: `V_${i + 1}`,
        type: 'SPEEDING',
        typeName: '超速行驶',
        driverId: record.department,
        driverName: record.departmentName,
        period: period,
        violationAmount: Math.round((record.totalAmount - 500000) * 100) / 100,
        exceedRatio: Math.round(((record.totalAmount - 500000) / 500000) * 10000) / 10000,
        severity: record.totalAmount > 1000000 ? 'critical' : 'high',
        description: `费用超支: ${parseFloat(record.totalAmount).toFixed(2)}元 - 定额 500000元`
      });
    }
  }

  return violations;
}

/**
 * 生成评分数据
 */
function generateScoreData(driverId) {
  const scores = [
    { driverId: 'A001', driverName: '内科系统', score: 12, licenseStatus: 'good', licenseClass: 'A', totalViolations: 0, totalExceedAmount: 0 },
    { driverId: 'B001', driverName: '外科系统', score: 10, licenseStatus: 'good', licenseClass: 'A', totalViolations: 1, totalExceedAmount: 5000 },
    { driverId: 'ICU', driverName: '重症医学科', score: 8, licenseStatus: 'warning', licenseClass: 'B', totalViolations: 2, totalExceedAmount: 15000 },
    { driverId: 'EM', driverName: '急诊医学科', score: 6, licenseStatus: 'warning', licenseClass: 'B', totalViolations: 3, totalExceedAmount: 25000 },
    { driverId: 'PH', driverName: '药剂科', score: 3, licenseStatus: 'suspended', licenseClass: 'C', totalViolations: 5, totalExceedAmount: 50000 }
  ];

  if (driverId) {
    return scores.filter(s => s.driverId === driverId);
  }
  return scores;
}

/**
 * 生成排名数据
 */
function generateRankingData(period) {
  const rankings = [
    { rank: 1, driverId: 'A001', driverName: '内科系统', totalViolations: 0, totalExceedAmount: 0, score: 12, licenseStatus: 'good', licenseClass: 'A' },
    { rank: 2, driverId: 'B001', driverName: '外科系统', totalViolations: 1, totalExceedAmount: 5000, score: 10, licenseStatus: 'good', licenseClass: 'A' },
    { rank: 3, driverId: 'C001', driverName: '妇产科', totalViolations: 2, totalExceedAmount: 10000, score: 9, licenseStatus: 'good', licenseClass: 'B' },
    { rank: 4, driverId: 'D001', driverName: '儿科', totalViolations: 3, totalExceedAmount: 15000, score: 7, licenseStatus: 'warning', licenseClass: 'B' },
    { rank: 5, driverId: 'ICU', driverName: '重症医学科', totalViolations: 4, totalExceedAmount: 20000, score: 5, licenseStatus: 'warning', licenseClass: 'C' }
  ];

  return rankings;
}

// 导出控制器函数
module.exports = {
  exportViolations,
  exportScores,
  exportRankings
};
