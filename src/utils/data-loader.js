/**
 * 统一数据加载接口
 * 支持 CSV、Excel 和 JSON 格式的数据加载
 */

const fs = require('fs');
const path = require('path');

const { parseCSV } = require('./csv-parser');
const { parseExcel } = require('./excel-parser');
const { validateSchema } = require('./schema-validator');

/**
 * 数据加载器类
 */
class DataLoader {
  constructor() {
    this.data = [];
    this.errors = [];
    this.loadingOptions = {
      skipInvalid: true,
      validate: true
    };
  }

  /**
   * 加载 CSV 文件
   * @param {string} filePath - CSV 文件路径
   * @param {Object} options - 加载选项
   * @returns {Promise<Array>} 解析后的记录数组
   */
  async loadCSV(filePath, options = {}) {
    const fullPath = path.resolve(filePath);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`文件不存在: ${fullPath}`);
    }

    const fileContent = fs.readFileSync(fullPath, 'utf-8');
    const records = parseCSV(fileContent);
    const validatedRecords = this.validateRecords(records, options);

    this.data.push(...validatedRecords);
    return validatedRecords;
  }

  /**
   * 加载 Excel 文件
   * @param {string} filePath - Excel 文件路径
   * @param {Object} options - 加载选项
   * @returns {Promise<Array>} 解析后的记录数组
   */
  async loadExcel(filePath, options = {}) {
    const fullPath = path.resolve(filePath);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`文件不存在: ${fullPath}`);
    }

    const records = await parseExcel(fullPath);
    const validatedRecords = this.validateRecords(records, options);

    this.data.push(...validatedRecords);
    return validatedRecords;
  }

  /**
   * 加载 JSON 文件(用于定额配置等)
   * @param {string} filePath - JSON 文件路径
   * @param {Object} options - 加载选项
   * @returns {Promise<Array>} 解析后的记录数组
   */
  async loadJSON(filePath, options = {}) {
    const fullPath = path.resolve(filePath);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`文件不存在: ${fullPath}`);
    }

    const fileContent = fs.readFileSync(fullPath, 'utf-8');
    const data = JSON.parse(fileContent);

    // 支持两种格式：直接数组或包含数据字段的对象
    let records = Array.isArray(data) ? data : [];
    if (data.departmentQuotas) records = records.concat(data.departmentQuotas);
    if (data.drgQuotas) records = records.concat(data.drgQuotas);
    if (data.itemQuotas) records = records.concat(data.itemQuotas);
    if (data.ratioControls) records = records.concat(data.ratioControls);

    const validatedRecords = this.validateRecords(records, options);
    this.data.push(...validatedRecords);
    return validatedRecords;
  }

  /**
   * 批量加载目录中的所有支持文件
   * @param {string} dirPath - 目录路径
   * @param {Object} options - 加载选项
   * @returns {Promise<Array>} 解析后的记录数组
   */
  async loadDirectory(dirPath, options = {}) {
    const fullPath = path.resolve(dirPath);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`目录不存在: ${fullPath}`);
    }

    const files = fs.readdirSync(fullPath)
      .filter(f => f.endsWith('.csv') || f.endsWith('.xlsx') || f.endsWith('.xls') || f.endsWith('.json'));

    for (const file of files) {
      const filePath = path.join(fullPath, file);
      if (file.endsWith('.csv')) {
        await this.loadCSV(filePath, options);
      } else if (file.endsWith('.json')) {
        await this.loadJSON(filePath, options);
      } else {
        await this.loadExcel(filePath, options);
      }
    }

    return this.data;
  }

  /**
   * 验证记录Schema
   * @param {Array} records - 待验证记录
   * @param {Object} options - 验证选项
   * @returns {Array} 通过验证的记录
   */
  validateRecords(records, options = {}) {
    const {
      skipInvalid = this.loadingOptions.skipInvalid,
      validate = this.loadingOptions.validate
    } = options;

    if (!validate) {
      return records;
    }

    const validRecords = [];
    this.errors = [];

    for (let i = 0; i < records.length; i++) {
      const record = records[i];
      const validation = validateSchema(record, i + 1);

      if (validation.valid) {
        validRecords.push(record);
      } else if (!skipInvalid) {
        this.errors.push({
          row: i + 1,
          record,
          errors: validation.errors
        });
      }
    }

    return validRecords;
  }

  /**
   * 获取已加载的数据
   * @returns {Array} 数据数组
   */
  getData() {
    return this.data;
  }

  /**
   * 获取加载错误
   * @returns {Array} 错误数组
   */
  getErrors() {
    return this.errors;
  }

  /**
   * 清空数据
   */
  clear() {
    this.data = [];
    this.errors = [];
  }

  /**
   * 导出为 JSON 格式
   * @returns {string} JSON 字符串
   */
  toJSON() {
    return JSON.stringify(this.data, null, 2);
  }

  /**
   * 导出为 CSV 格式
   * @returns {string} CSV 字符串
   */
  toCSV() {
    if (this.data.length === 0) return '';

    const headers = Object.keys(this.data[0]);
    const lines = [headers.join(',')];

    for (const record of this.data) {
      const values = headers.map(h => {
        const val = record[h];
        if (typeof val === 'string' && val.includes(',')) {
          return `"${val.replace(/"/g, '""')}"`;
        }
        return val;
      });
      lines.push(values.join(','));
    }

    return lines.join('\n');
  }
}

// 导出
module.exports = {
  DataLoader
};
