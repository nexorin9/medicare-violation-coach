/**
 * CSV 解析模块
 * 使用 csv-parse 库解析医保结算数据
 */

const { parse } = require('csv-parse/sync');

/**
 * CSV 解析选项默认值
 */
const DEFAULT_CSV_OPTIONS = {
  columns: true,
  skip_empty_lines: true,
  trim: true,
  cast: true,
  cast_date: true,
  on_record: undefined,
  relax_column_count: true
};

/**
 * 解析 CSV 字符串
 * @param {string} csvContent - CSV 内容
 * @param {Object} options - 解析选项
 * @returns {Array} 解析后的 SettlementRecord 数组
 */
function parseCSV(csvContent, options = {}) {
  try {
    const parsed = parse(csvContent, {
      ...DEFAULT_CSV_OPTIONS,
      ...options
    });

    // 转换为 SettlementRecord 实例
    const { SettlementRecord } = require('../engine/quota-model');
    return parsed.map(record => {
      // 创建 SettlementRecord 实例以获得 monthKey、quarterKey 等 getter
      return new SettlementRecord(record);
    });
  } catch (error) {
    console.error('CSV 解析错误:', error.message);
    throw error;
  }
}

/**
 * 从文件读取并解析 CSV
 * @param {string} filePath - 文件路径
 * @param {Object} options - 解析选项
 * @returns {Array} 解析后的记录数组
 */
function parseCSVFile(filePath, options = {}) {
  const fs = require('fs');

  if (!fs.existsSync(filePath)) {
    throw new Error(`文件不存在: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  return parseCSV(content, options);
}

/**
 * 验证 CSV 格式
 * @param {string} csvContent - CSV 内容
 * @returns {Object} 验证结果 {valid, columns, error}
 */
function validateCSVFormat(csvContent) {
  try {
    const records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true
    });

    if (records.length === 0) {
      return {
        valid: false,
        columns: [],
        error: 'CSV 文件为空'
      };
    }

    const requiredColumns = [
      'id', 'department', 'departmentName', 'doctorId', 'doctorName',
      'patientId', 'drgCode', 'drgName', 'settlementDate', 'totalAmount'
    ];

    const columns = Object.keys(records[0]);
    const missingColumns = requiredColumns.filter(c => !columns.includes(c));

    if (missingColumns.length > 0) {
      return {
        valid: false,
        columns,
        error: `缺少必要字段: ${missingColumns.join(', ')}`
      };
    }

    return {
      valid: true,
      columns,
      recordCount: records.length,
      error: null
    };
  } catch (error) {
    return {
      valid: false,
      columns: [],
      error: error.message
    };
  }
}

// 导出
module.exports = {
  parseCSV,
  parseCSVFile,
  validateCSVFormat,
  DEFAULT_CSV_OPTIONS
};
