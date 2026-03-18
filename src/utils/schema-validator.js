/**
 * Schema 验证模块
 * 验证医保结算数据格式
 */

const fs = require('fs');

/**
 * 验证结算记录 Schema
 * @param {Object} record - 待验证记录
 * @param {number} rowNumber - 行号（用于错误定位）
 * @returns {Object} 验证结果 {valid, errors}
 */
function validateSchema(record, rowNumber) {
  const errors = [];

  // 检查必需字段
  const requiredFields = [
    'id', 'department', 'departmentName', 'doctorId', 'doctorName',
    'patientId', 'settlementDate', 'totalAmount'
  ];

  for (const field of requiredFields) {
    if (record[field] === undefined || record[field] === null || record[field] === '') {
      errors.push({
        field,
        row: rowNumber,
        message: `缺少必需字段: ${field}`
      });
    }
  }

  // 验证字段类型
  if (record.totalAmount !== undefined) {
    const amount = parseFloat(record.totalAmount);
    if (isNaN(amount) || amount < 0) {
      errors.push({
        field: 'totalAmount',
        row: rowNumber,
        message: 'totalAmount 必须是非负数字'
      });
    }
  }

  if (record.drugAmount !== undefined) {
    const amount = parseFloat(record.drugAmount);
    if (isNaN(amount) || amount < 0) {
      errors.push({
        field: 'drugAmount',
        row: rowNumber,
        message: 'drugAmount 必须是非负数字'
      });
    }
  }

  if (record.materialAmount !== undefined) {
    const amount = parseFloat(record.materialAmount);
    if (isNaN(amount) || amount < 0) {
      errors.push({
        field: 'materialAmount',
        row: rowNumber,
        message: 'materialAmount 必须是非负数字'
      });
    }
  }

  if (record.checkAmount !== undefined) {
    const amount = parseFloat(record.checkAmount);
    if (isNaN(amount) || amount < 0) {
      errors.push({
        field: 'checkAmount',
        row: rowNumber,
        message: 'checkAmount 必须是非负数字'
      });
    }
  }

  // 验证日期格式 (YYYY-MM-DD) - 接受字符串或 Date 对象
  if (record.settlementDate !== undefined && record.settlementDate !== '') {
    if (record.settlementDate instanceof Date) {
      // Date 对象是有效的
    } else {
      const datePattern = /^\d{4}-\d{2}-\d{2}$/;
      if (!datePattern.test(record.settlementDate)) {
        errors.push({
          field: 'settlementDate',
          row: rowNumber,
          message: 'settlementDate 格式错误，应为 YYYY-MM-DD'
        });
      }
    }
  }

  // 验证科室代码格式（可选）
  if (record.department !== undefined && record.department !== '') {
    const deptPattern = /^[\u4e00-\u9fa5a-zA-Z0-9]+$/;
    if (!deptPattern.test(record.department)) {
      errors.push({
        field: 'department',
        row: rowNumber,
        message: `科室代码格式错误: ${record.department}`
      });
    }
  }

  // 验证 DRG 病种代码格式（如存在）
  if (record.drgCode !== undefined && record.drgCode !== '') {
    const drgPattern = /^[A-Z0-9.]+$/;
    if (!drgPattern.test(record.drgCode)) {
      errors.push({
        field: 'drgCode',
        row: rowNumber,
        message: `DRG 病种代码格式错误: ${record.drgCode}`
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    record
  };
}

/**
 * 批量验证记录
 * @param {Array} records - 待验证记录数组
 * @returns {Object} 验证结果 {valid, validRecords, invalidRecords, errors}
 */
function validateRecords(records) {
  const validRecords = [];
  const invalidRecords = [];
  const allErrors = [];

  for (let i = 0; i < records.length; i++) {
    const result = validateSchema(records[i], i + 1);

    if (result.valid) {
      validRecords.push(records[i]);
    } else {
      invalidRecords.push({
        row: i + 1,
        record: records[i],
        errors: result.errors
      });
      allErrors.push(...result.errors);
    }
  }

  return {
    valid: invalidRecords.length === 0,
    validRecords,
    invalidRecords,
    errors: allErrors,
    total: records.length,
    validCount: validRecords.length,
    invalidCount: invalidRecords.length
  };
}

/**
 * 内存中数据验证（对已加载数据的二次验证）
 * @param {Array} records - 数据记录
 * @returns {Object} 验证结果
 */
function validateLoadedData(records) {
  const errors = [];

  // 检查重复 ID
  const idMap = new Map();
  for (const record of records) {
    if (idMap.has(record.id)) {
      errors.push({
        field: 'id',
        row: record.id,
        message: `重复的记录 ID: ${record.id}`
      });
    }
    idMap.set(record.id, true);
  }

  // 检查科室代码格式
  const deptPattern = /^[\u4e00-\u9fa5a-zA-Z0-9]+$/;
  for (const record of records) {
    if (record.department && !deptPattern.test(record.department)) {
      errors.push({
        field: 'department',
        row: record.id,
        message: `科室代码格式错误: ${record.department}`
      });
    }
  }

  // 检查 DRG 病种代码格式（如存在）
  const drgPattern = /^[A-Z0-9.]+$/;
  for (const record of records) {
    if (record.drgCode && !drgPattern.test(record.drgCode)) {
      errors.push({
        field: 'drgCode',
        row: record.id,
        message: `DRG 病种代码格式错误: ${record.drgCode}`
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    total: records.length
  };
}

// 导出
module.exports = {
  validateSchema,
  validateRecords,
  validateLoadedData
};
