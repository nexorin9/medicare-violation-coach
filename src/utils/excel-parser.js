/**
 * Excel 解析模块
 * 使用 ExcelJS 解析医保定额标准等 Excel 文件
 */

const ExcelJS = require('exceljs');

/**
 * 解析 Excel 文件
 * @param {string} filePath - Excel 文件路径
 * @param {Object} options - 解析选项
 * @returns {Promise<Array>} 解析后的记录数组
 */
async function parseExcel(filePath, options = {}) {
  const workbook = new ExcelJS.Workbook();

  try {
    await workbook.xlsx.readFile(filePath);
    const worksheet = workbook.worksheets[0];

    if (!worksheet) {
      throw new Error('Excel 文件中没有工作表');
    }

    const records = [];
    const headers = [];

    // 读取表头
    const firstRow = worksheet.getRow(1);
    firstRow.eachCell((cell, colNumber) => {
      headers.push(cell.value ? cell.value.toString() : `col${colNumber}`);
    });

    // 读取数据行
    for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
      const row = worksheet.getRow(rowNumber);
      const record = {};

      headers.forEach((header, colIndex) => {
        const cell = row.getCell(colIndex + 1);
        record[header] = cell.value;
      });

      // 转换数字字段
      const numericFields = [
        'limitValue', 'upperLimit', 'warningLimit',
        'monthly', 'quarterly', 'yearly'
      ];

      for (const field of numericFields) {
        if (record[field] !== undefined && record[field] !== '') {
          const num = parseFloat(record[field]);
          record[field] = isNaN(num) ? 0 : num;
        }
      }

      // 只添加非空行
      const hasData = Object.values(record).some(v => v !== undefined && v !== '');
      if (hasData) {
        records.push(record);
      }
    }

    return records;
  } catch (error) {
    console.error('Excel 解析错误:', error.message);
    throw error;
  } finally {
    workbook.close();
  }
}

/**
 * 解析 Excel 文件中的特定工作表
 * @param {string} filePath - Excel 文件路径
 * @param {string} sheetName - 工作表名称
 * @param {Object} options - 解析选项
 * @returns {Promise<Array>} 解析后的记录数组
 */
async function parseExcelSheet(filePath, sheetName, options = {}) {
  const workbook = new ExcelJS.Workbook();

  try {
    await workbook.xlsx.readFile(filePath);
    const worksheet = workbook.getWorksheet(sheetName);

    if (!worksheet) {
      throw new Error(`工作表不存在: ${sheetName}`);
    }

    const records = [];
    const headers = [];

    // 读取表头
    const firstRow = worksheet.getRow(1);
    firstRow.eachCell((cell, colNumber) => {
      headers.push(cell.value ? cell.value.toString() : `col${colNumber}`);
    });

    // 读取数据行
    for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
      const row = worksheet.getRow(rowNumber);
      const record = {};

      headers.forEach((header, colIndex) => {
        const cell = row.getCell(colIndex + 1);
        record[header] = cell.value;
      });

      // 转换数字字段
      const numericFields = ['limitValue', 'upperLimit', 'warningLimit'];

      for (const field of numericFields) {
        if (record[field] !== undefined && record[field] !== '') {
          const num = parseFloat(record[field]);
          record[field] = isNaN(num) ? 0 : num;
        }
      }

      const hasData = Object.values(record).some(v => v !== undefined && v !== '');
      if (hasData) {
        records.push(record);
      }
    }

    return records;
  } catch (error) {
    console.error('Excel 工作表解析错误:', error.message);
    throw error;
  } finally {
    workbook.close();
  }
}

/**
 * 获取 Excel 文件的所有工作表名称
 * @param {string} filePath - Excel 文件路径
 * @returns {Promise<Array>} 工作表名称数组
 */
async function getExcelSheetNames(filePath) {
  const workbook = new ExcelJS.Workbook();

  try {
    await workbook.xlsx.readFile(filePath);
    return workbook.worksheets.map(ws => ws.name);
  } catch (error) {
    console.error('读取工作表名称错误:', error.message);
    throw error;
  } finally {
    workbook.close();
  }
}

/**
 * 导出数据为 Excel 文件
 * @param {string} filePath - 输出文件路径
 * @param {Array} data - 数据数组
 * @param {string} sheetName - 工作表名称
 * @returns {Promise<void>}
 */
async function exportToExcel(filePath, data, sheetName = 'Sheet1') {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(sheetName);

  if (data.length === 0) {
    await workbook.xlsx.writeFile(filePath);
    return;
  }

  // 添加表头
  const headers = Object.keys(data[0]);
  worksheet.addRow(headers);

  // 添加数据行
  for (const record of data) {
    const row = headers.map(h => record[h]);
    worksheet.addRow(row);
  }

  await workbook.xlsx.writeFile(filePath);
  workbook.close();
}

// 导出
module.exports = {
  parseExcel,
  parseExcelSheet,
  getExcelSheetNames,
  exportToExcel
};
