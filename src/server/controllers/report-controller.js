/**
 * 违章报告控制器
 * 处理违章报告相关的 API 请求
 */

const { ViolationIterator } = require('../../engine/violation-iterator');
const fs = require('fs');
const path = require('path');

const { parseCSV } = require('../../utils/csv-parser');

/**
 * 加载定额配置文件（直接读取 JSON，返回配置对象）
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
 * 获取项目根目录（相对于控制器文件）
 */
function getProjectRoot() {
  return path.resolve(__dirname, '../../../');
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
 * 获取所有违章报告（支持分页和筛选）
 */
function getAllViolations(req, res) {
  const {
    page = 1,
    pageSize = 20,
    driverId,
    type,
    severity,
    startDate,
    endDate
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
    const report = iterator.runAllChecks(settlementRecords, quotas, ['month']);

    // 筛选违章记录
    let violations = report.violations || [];

    if (driverId) {
      violations = violations.filter(v => v.driverId === driverId);
    }
    if (type) {
      violations = violations.filter(v => v.type === type || v.typeName === type);
    }
    if (severity) {
      violations = violations.filter(v => v.severity === severity);
    }
    if (startDate) {
      violations = violations.filter(v => v.violationTime >= startDate);
    }
    if (endDate) {
      violations = violations.filter(v => v.violationTime <= endDate);
    }

    // 分页
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedViolations = violations.slice(startIndex, endIndex);

    // 计算分页信息
    const total = violations.length;

    res.json({
      success: true,
      data: paginatedViolations,
      meta: {
        total,
        page: parseInt(page, 10),
        pageSize: parseInt(pageSize, 10),
        totalPages: Math.ceil(total / pageSize)
      },
      summary: report.summary,
      filterApplied: {
        driverId,
        type,
        severity,
        startDate,
        endDate
      }
    });
  } catch (error) {
    console.error('[ERROR] Failed to get violations:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get violations',
      message: error.message
    });
  }
}

/**
 * 获取单个违章报告详情
 */
function getViolationById(req, res) {
  const { id } = req.params;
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
    const report = iterator.runAllChecks(settlementRecords, quotas, ['month']);

    // 查找指定 ID 的违章
    const violation = (report.violations || []).find(v => v.id === id);
    const index = (report.violations || []).findIndex(v => v.id === id);

    if (!violation) {
      return res.status(404).json({
        success: false,
        error: 'Violation not found',
        message: `Violation with id ${id} was not found`
      });
    }

    res.json({
      success: true,
      data: {
        ...violation,
        index,
        reportId: report.reportId,
        generatedAt: report.generatedAt
      }
    });
  } catch (error) {
    console.error('[ERROR] Failed to get violation by id:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get violation',
      message: error.message
    });
  }
}

/**
 * 导出违章报告
 */
function exportViolations(req, res) {
  const { type = 'json' } = req.query;
  const { driverId, type: filterType, severity, startDate, endDate } = req.body || req.query;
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
    const report = iterator.runAllChecks(settlementRecords, quotas, ['month']);

    // 筛选违章记录
    let violations = report.violations || [];

    if (driverId) {
      violations = violations.filter(v => v.driverId === driverId);
    }
    if (filterType) {
      violations = violations.filter(v => v.type === filterType || v.typeName === filterType);
    }
    if (severity) {
      violations = violations.filter(v => v.severity === severity);
    }
    if (startDate) {
      violations = violations.filter(v => v.violationTime >= startDate);
    }
    if (endDate) {
      violations = violations.filter(v => v.violationTime <= endDate);
    }

    const timestamp = new Date().toISOString().slice(0, 10);
    const filenameBase = `violation_report_${timestamp}`;

    if (type === 'csv') {
      // 导出 CSV
      const headers = [
        '序号', '违章类型', '驾驶员ID', '驾驶员名称', '违章时间',
        '实际费用', '定额标准', '超支金额', '超支比例(%)', '严重程度', '违规描述'
      ];

      const rows = [headers.join(',')];

      violations.forEach((v, i) => {
        const violationAmount = parseFloat(v.violationAmount) || 0;
        const limitValue = parseFloat(v.limitValue) || 0;
        const actualAmount = violationAmount + limitValue;
        const exceedRatio = parseFloat(v.exceedRatio) || 0;

        const row = [
          i + 1,
          v.typeName,
          v.driverId,
          `"${v.driverName}"`,
          v.violationTime,
          actualAmount.toFixed(2),
          limitValue.toFixed(2),
          violationAmount.toFixed(2),
          (exceedRatio * 100).toFixed(2),
          v.severity,
          `"${(v.description || '').replace(/"/g, '""')}"`
        ].join(',');

        rows.push(row);
      });

      const csvContent = rows.join('\n');

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.csv"`);
      res.send(csvContent);
    } else if (type === 'excel') {
      // 导出 Excel (使用已加载的 ExcelJS)
      const { Workbook } = require('exceljs');

      const workbook = new Workbook();
      const worksheet = workbook.addWorksheet('违章报告');

      // 添加表头
      worksheet.columns = [
        { header: '序号', key: 'sequence', width: 8 },
        { header: '违章类型', key: 'typeName', width: 20 },
        { header: '驾驶员ID', key: 'driverId', width: 15 },
        { header: '驾驶员名称', key: 'driverName', width: 20 },
        { header: '违章时间', key: 'violationTime', width: 15 },
        { header: '实际费用', key: 'actualAmount', width: 15 },
        { header: '定额标准', key: 'limitValue', width: 15 },
        { header: '超支金额', key: 'violationAmount', width: 15 },
        { header: '超支比例(%)', key: 'exceedRatio', width: 15 },
        { header: '严重程度', key: 'severity', width: 12 },
        { header: '违规描述', key: 'description', width: 50 }
      ];

      // 添加数据行
      violations.forEach((v, i) => {
        const violationAmount = parseFloat(v.violationAmount) || 0;
        const limitValue = parseFloat(v.limitValue) || 0;
        worksheet.addRow({
          sequence: i + 1,
          typeName: v.typeName,
          driverId: v.driverId,
          driverName: v.driverName,
          violationTime: v.violationTime,
          actualAmount: (violationAmount + limitValue).toFixed(2),
          limitValue: limitValue.toFixed(2),
          violationAmount: violationAmount.toFixed(2),
          exceedRatio: (parseFloat(v.exceedRatio) * 100).toFixed(2),
          severity: v.severity,
          description: v.description || ''
        });
      });

      // 设置样式
      worksheet.getRow(1).font = { bold: true };
      worksheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF3498DB' }
      };

      // 导出 - 异步写入 buffer
      workbook.xlsx.writeBuffer().then(buffer => {
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.xlsx"`);
        res.send(buffer);
      }).catch(err => {
        console.error('[ERROR] Excel export failed:', err);
        res.status(500).json({
          success: false,
          error: 'Excel export failed',
          message: err.message
        });
      });
    } else {
      // 默认导出 JSON
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.json"`);
      res.json({
        success: true,
        reportId: report.reportId,
        generatedAt: report.generatedAt,
        summary: report.summary,
        violations
      });
    }
  } catch (error) {
    console.error('[ERROR] Failed to export violations:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export violations',
      message: error.message
    });
  }
}

module.exports = {
  getAllViolations,
  getViolationById,
  exportViolations
};
