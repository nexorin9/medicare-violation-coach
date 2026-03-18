/**
 * 数据导入控制器
 * 处理文件上传和数据导入请求
 */

const fs = require('fs');
const path = require('path');
const { parseCSV } = require('../../utils/csv-parser');
const { parseExcel } = require('../../utils/excel-parser');
const { validateSchema } = require('../../utils/schema-validator');

// 项目根目录
function getProjectRoot() {
  return path.resolve(__dirname, '../../../');
}

/**
 * 临时文件目录（用于存储上传的文件）
 */
const UPLOAD_DIR = path.join(getProjectRoot(), 'tmp');

// 确保上传目录存在
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

/**
 * 保存上传的文件
 * @param {Object} file - 上传的文件对象
 * @param {string} type - 文件类型（settlement/quotas）
 * @returns {Object} 保存文件的信息
 */
function saveUploadedFile(file, type) {
  const timestamp = Date.now();
  const ext = path.extname(file.originalname);
  const filename = `${type}_${timestamp}${ext}`;
  const filepath = path.join(UPLOAD_DIR, filename);

  fs.writeFileSync(filepath, file.buffer);

  return {
    filename: file.originalname,
    savedFilename: filename,
    filepath: filepath,
    mimetype: file.mimetype,
    size: file.size
  };
}

/**
 * 解析结算数据文件
 * @param {string} filepath - 文件路径
 * @returns {Object} 解析结果
 */
function parseSettlementFile(filepath) {
  const ext = path.extname(filepath).toLowerCase();

  try {
    let records = [];

    if (ext === '.csv') {
      const content = fs.readFileSync(filepath, 'utf-8');
      records = parseCSV(content);
    } else if (ext === '.xlsx' || ext === '.xls') {
      records = parseExcel(filepath);
    } else {
      return {
        success: false,
        error: `不支持的文件类型: ${ext}`
      };
    }

    // 验证记录
    const validRecords = [];
    const invalidRecords = [];

    for (let i = 0; i < records.length; i++) {
      const validation = validateSchema(records[i], i + 1);
      if (validation.valid) {
        validRecords.push(records[i]);
      } else {
        invalidRecords.push({
          row: i + 1,
          errors: validation.errors
        });
      }
    }

    return {
      success: true,
      total: records.length,
      valid: validRecords.length,
      invalid: invalidRecords.length,
      invalidDetails: invalidRecords
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * 解析定额配置文件
 * @param {string} filepath - 文件路径
 * @returns {Object} 解析结果
 */
function parseQuotasFile(filepath) {
  const ext = path.extname(filepath).toLowerCase();

  try {
    let data = {};

    if (ext === '.json') {
      const content = fs.readFileSync(filepath, 'utf-8');
      data = JSON.parse(content);
    } else if (ext === '.xlsx' || ext === '.xls') {
      data = parseExcel(filepath);
    } else if (ext === '.csv') {
      const content = fs.readFileSync(filepath, 'utf-8');
      data = parseCSV(content);
    } else {
      return {
        success: false,
        error: `不支持的文件类型: ${ext}`
      };
    }

    // 解析不同类型的定额配置
    const departmentQuotas = data.departmentQuotas || [];
    const drgQuotas = data.drgQuotas || [];
    const itemQuotas = data.itemQuotas || [];
    const ratioControls = data.ratioControls || [];

    return {
      success: true,
      departmentQuotas: Array.isArray(departmentQuotas) ? departmentQuotas.length : 0,
      drgQuotas: Array.isArray(drgQuotas) ? drgQuotas.length : 0,
      itemQuotas: Array.isArray(itemQuotas) ? itemQuotas.length : 0,
      ratioControls: Array.isArray(ratioControls) ? ratioControls.length : 0,
      data: data
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * 处理结算数据上传
 * POST /api/import/settlement
 */
async function importSettlement(req, res) {
  try {
    // 检查是否有文件上传
    if (!req.files && !req.file) {
      return res.status(400).json({
        success: false,
        error: '未找到上传的文件'
      });
    }

    // 处理 single file upload
    const file = req.file || (req.files && req.files.file && req.files.file[0]);

    if (!file) {
      return res.status(400).json({
        success: false,
        error: '文件上传失败'
      });
    }

    // 保存文件
    const savedFile = saveUploadedFile(file, 'settlement');

    // 解析文件
    const result = parseSettlementFile(savedFile.filepath);

    if (!result.success) {
      // 清理上传的文件
      try {
        fs.unlinkSync(savedFile.filepath);
      } catch (e) {
        // 忽略清理错误
      }

      return res.status(400).json({
        success: false,
        error: result.error
      });
    }

    // 保存到数据文件
    const dataDir = path.join(getProjectRoot(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    const importResult = {
      success: true,
      message: '结算数据上传成功',
      import: {
        filename: savedFile.filename,
        total: result.total,
        valid: result.valid,
        invalid: result.invalid,
        invalidDetails: result.invalidDetails ? result.invalidDetails.slice(0, 10) : []
      }
    };

    res.json(importResult);
  } catch (error) {
    console.error('Import settlement error:', error);
    res.status(500).json({
      success: false,
      error: '上传处理失败',
      message: error.message
    });
  }
}

/**
 * 处理定额配置上传
 * POST /api/import/quotas
 */
async function importQuotas(req, res) {
  try {
    // 检查是否有文件上传
    if (!req.files && !req.file) {
      return res.status(400).json({
        success: false,
        error: '未找到上传的文件'
      });
    }

    // 处理 single file upload
    const file = req.file || (req.files && req.files.file && req.files.file[0]);

    if (!file) {
      return res.status(400).json({
        success: false,
        error: '文件上传失败'
      });
    }

    // 保存文件
    const savedFile = saveUploadedFile(file, 'quotas');

    // 解析文件
    const result = parseQuotasFile(savedFile.filepath);

    if (!result.success) {
      // 清理上传的文件
      try {
        fs.unlinkSync(savedFile.filepath);
      } catch (e) {
        // 忽略清理错误
      }

      return res.status(400).json({
        success: false,
        error: result.error
      });
    }

    // 保存配置到 JSON 文件
    const configDir = path.join(getProjectRoot(), 'data');
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }

    const configPath = path.join(configDir, 'quotas-config.json');
    fs.writeFileSync(configPath, JSON.stringify(result.data, null, 2));

    const importResult = {
      success: true,
      message: '定额配置上传成功',
      import: {
        filename: savedFile.filename,
        departmentQuotas: result.departmentQuotas,
        drgQuotas: result.drgQuotas,
        itemQuotas: result.itemQuotas,
        ratioControls: result.ratioControls
      }
    };

    res.json(importResult);
  } catch (error) {
    console.error('Import quotas error:', error);
    res.status(500).json({
      success: false,
      error: '上传处理失败',
      message: error.message
    });
  }
}

/**
 * 获取上传的文件列表
 * GET /api/import/files
 */
function getUploadedFiles(req, res) {
  try {
    const files = fs.readdirSync(UPLOAD_DIR)
      .filter(f => f.startsWith('settlement_') || f.startsWith('quotas_'))
      .map(f => {
        const fullPath = path.join(UPLOAD_DIR, f);
        const stat = fs.statSync(fullPath);
        return {
          name: f,
          size: stat.size,
          mtime: stat.mtime.toISOString(),
          type: f.startsWith('settlement_') ? 'settlement' : 'quotas'
        };
      });

    res.json({
      success: true,
      files: files,
      count: files.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: '获取文件列表失败',
      message: error.message
    });
  }
}

/**
 * 清理临时上传文件
 * DELETE /api/import/files
 */
function clearUploadedFiles(req, res) {
  try {
    const files = fs.readdirSync(UPLOAD_DIR)
      .filter(f => f.startsWith('settlement_') || f.startsWith('quotas_'));

    for (const file of files) {
      fs.unlinkSync(path.join(UPLOAD_DIR, file));
    }

    res.json({
      success: true,
      message: '临时文件已清理',
      cleared: files.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: '清理文件失败',
      message: error.message
    });
  }
}

/**
 * 验证结算数据格式
 * POST /api/import/validate
 */
function validateSettlementData(req, res) {
  try {
    const { data, format = 'json' } = req.body;

    if (!data) {
      return res.status(400).json({
        success: false,
        error: '未提供数据'
      });
    }

    let records = [];

    if (format === 'json') {
      records = Array.isArray(data) ? data : [];
    } else if (format === 'csv') {
      records = parseCSV(data);
    }

    // 验证记录
    const validRecords = [];
    const invalidRecords = [];

    for (let i = 0; i < records.length; i++) {
      const validation = validateSchema(records[i], i + 1);
      if (validation.valid) {
        validRecords.push(records[i]);
      } else {
        invalidRecords.push({
          row: i + 1,
          errors: validation.errors
        });
      }
    }

    res.json({
      success: true,
      total: records.length,
      valid: validRecords.length,
      invalid: invalidRecords.length,
      invalidDetails: invalidRecords.slice(0, 10)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: '验证失败',
      message: error.message
    });
  }
}

// 导出控制器函数
module.exports = {
  importSettlement,
  importQuotas,
  getUploadedFiles,
  clearUploadedFiles,
  validateSettlementData
};
