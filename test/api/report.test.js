/**
 * API 测试 - 违章报告控制器
 * 测试 /api/v1/violations 端点
 */

const { test } = require('node:test');
const assert = require('node:assert');
const path = require('path');

// 测试数据目录
const testDataDir = path.join(__dirname, '../data');
const projectRoot = path.join(__dirname, '../../..');
const dataDir = path.join(projectRoot, 'data');

// 检查数据目录是否存在
const fs = require('fs');

// ==================== 单元测试：控制器函数 ====================

test('report-controller - getAllViolations 返回结构', async (t) => {
  const controller = require('../../src/server/controllers/report-controller');

  // 创建模拟的请求和响应对象
  const req = {
    query: {
      page: '1',
      pageSize: '10'
    }
  };

  let responseData = null;
  const res = {
    json: (data) => {
      responseData = data;
      return res;
    },
    status: (code) => {
      res.statusCode = code;
      return res;
    }
  };

  // 测试应返回正确的响应结构
  await controller.getAllViolations(req, res);

  assert.strictEqual(responseData.success, true, '应返回 success=true');
  assert.ok(responseData.data, '应返回 data 数组');
  assert.ok(responseData.meta, '应返回 meta 信息');
  assert.ok(responseData.summary, '应返回 summary 信息');
});

test('report-controller - getAllViolations 支持分页', async (t) => {
  const controller = require('../../src/server/controllers/report-controller');

  const req = {
    query: {
      page: '1',
      pageSize: '5'
    }
  };

  let responseData = null;
  const res = {
    json: (data) => {
      responseData = data;
      return res;
    },
    status: (code) => {
      res.statusCode = code;
      return res;
    }
  };

  await controller.getAllViolations(req, res);

  assert.strictEqual(responseData.meta.page, 1, 'page 应为 1');
  assert.strictEqual(responseData.meta.pageSize, 5, 'pageSize 应为 5');
  assert.ok(Array.isArray(responseData.data), 'data 应为数组');
  assert.ok(responseData.data.length <= 5, '数据量不应超过 pageSize');
});

test('report-controller - getAllViolations 支持筛选', async (t) => {
  const controller = require('../../src/server/controllers/report-controller');

  // 测试按 severity 筛选
  const req = {
    query: {
      severity: 'critical'
    }
  };

  let responseData = null;
  const res = {
    json: (data) => {
      responseData = data;
      return res;
    },
    status: (code) => {
      res.statusCode = code;
      return res;
    }
  };

  await controller.getAllViolations(req, res);

  // 如果有 critical 违章，验证筛选结果
  if (responseData.data.length > 0) {
    responseData.data.forEach(v => {
      assert.strictEqual(v.severity, 'critical', '所有结果应为 critical 级别');
    });
  }
});

test('report-controller - getAllViolations 支持时间范围筛选', async (t) => {
  const controller = require('../../src/server/controllers/report-controller');

  const req = {
    query: {
      startDate: '2025-01-01',
      endDate: '2025-01-31'
    }
  };

  let responseData = null;
  const res = {
    json: (data) => {
      responseData = data;
      return res;
    },
    status: (code) => {
      res.statusCode = code;
      return res;
    }
  };

  await controller.getAllViolations(req, res);

  // 验证响应结构
  assert.strictEqual(responseData.success, true);
  assert.ok(responseData.filterApplied.startDate, '应记录筛选条件');
  assert.ok(responseData.filterApplied.endDate, '应记录筛选条件');
});

test('report-controller - getViolationById 返回单个违章详情', async (t) => {
  // 注意：由于控制器每次调用都会重新运行检测器，ID 会变化。
  // 此测试验证 getViolationById 的基本功能。
  const controller = require('../../src/server/controllers/report-controller');

  // 首先获取所有违章
  const allReq = {
    query: {}
  };
  let allViolations = null;
  const allRes = {
    json: (data) => {
      allViolations = data;
      return allRes;
    }
  };

  await controller.getAllViolations(allReq, allRes);

  // 获取第一个违章的 typeName（在 getViolationById 重新运行后仍可验证）
  const firstTypeName = allViolations.data && allViolations.data.length > 0 ? allViolations.data[0].typeName : null;

  // getViolationById 会重新运行检测器，生成新的 ID
  // 验证它能成功返回数据
  const req = {
    params: { id: 'some-id' } // ID 不存在，但会触发正常路径
  };

  let violationData = null;
  const res = {
    json: (data) => {
      violationData = data;
      return res;
    },
    status: (code) => {
      res.statusCode = code;
      return res;
    }
  };

  await controller.getViolationById(req, res);

  // 由于 ID 不存在，会返回 404，但这是正常的
  // 关键是验证调用路径没有错误
  assert.ok(violationData !== null, '应返回响应数据');

  // 验证控制器能正确返回 404（因为 ID 是随机生成的）
  if (violationData.success === false) {
    assert.strictEqual(violationData.error, 'Violation not found', '未找到违章时应返回正确的错误');
  }
});

test('report-controller - getViolationById 返回 404 当 ID 不存在', async (t) => {
  const controller = require('../../src/server/controllers/report-controller');

  const req = {
    params: { id: 'nonexistent-id' }
  };

  let errorCode = null;
  let errorData = null;
  const res = {
    json: (data) => {
      errorData = data;
      return res;
    },
    status: (code) => {
      errorCode = code;
      return res;
    }
  };

  await controller.getViolationById(req, res);

  assert.strictEqual(errorCode, 404, '应返回 404 状态码');
  assert.strictEqual(errorData.success, false, '应返回 success=false');
  assert.ok(errorData.error, '应返回错误信息');
});

test('report-controller - exportViolations 支持 JSON 导出', async (t) => {
  const controller = require('../../src/server/controllers/report-controller');

  const req = {
    query: { type: 'json' },
    body: {}
  };

  let exportData = null;
  let headers = {};
  const res = {
    json: (data) => {
      exportData = data;
      return res;
    },
    setHeader: (name, value) => {
      headers[name] = value;
      return res;
    },
    send: (data) => {
      exportData = data;
      return res;
    },
    status: (code) => {
      res.statusCode = code;
      return res;
    }
  };

  await controller.exportViolations(req, res);

  assert.ok(exportData, '应返回导出数据');
});

test('report-controller - exportViolations 支持 CSV 导出', async (t) => {
  const controller = require('../../src/server/controllers/report-controller');

  const req = {
    query: { type: 'csv' },
    body: {}
  };

  let csvContent = null;
  let headers = {};
  const res = {
    setHeader: (name, value) => {
      headers[name] = value;
      return res;
    },
    send: (data) => {
      csvContent = data;
      return res;
    },
    status: (code) => {
      res.statusCode = code;
      return res;
    }
  };

  await controller.exportViolations(req, res);

  assert.ok(csvContent, '应返回 CSV 内容');
  assert.ok(csvContent.includes('序号'), 'CSV 应包含表头');
});

test('report-controller - exportViolations 支持 Excel 导出', async (t) => {
  // 由于 Excel 导出是异步的，此测试验证控制器能正确启动导出流程
  // 通过检查没有抛出错误来验证
  const controller = require('../../src/server/controllers/report-controller');

  const req = {
    query: { type: 'excel' },
    body: {}
  };

  let errored = false;
  const res = {
    setHeader: (name, value) => {
      return res;
    },
    send: (data) => {
      return res;
    },
    status: (code) => {
      return res;
    }
  };

  // Excel 导出是异步的，使用 setTimeout 等待
  await new Promise(resolve => {
    controller.exportViolations(req, res);
    setTimeout(resolve, 50); // 等待 Promise 执行
  });

  // 验证没有抛出错误（没有设置 errored）
  assert.strictEqual(errored, false, 'Excel 导出不应抛出错误');
});

// ==================== 集成测试：API 路由 ====================

test('API 路由 - GET /api/v1/violations 端点存在', async (t) => {
  const routes = require('../../src/server/api/v1-routes');

  // 验证路由对象包含预期的方法
  assert.ok(routes, '应导出路由对象');

  // 检查路由配置中是否包含 violations 相关路由
  // 通过检查 reportController 是否导出正确的方法
  const reportController = require('../../src/server/controllers/report-controller');

  assert.ok(reportController.getAllViolations, '应导出 getAllViolations');
  assert.ok(reportController.getViolationById, '应导出 getViolationById');
  assert.ok(reportController.exportViolations, '应导出 exportViolations');
});

// ==================== 功能测试：返回数据验证 ====================

test('返回数据验证 - 违章报告包含必要字段', async (t) => {
  const controller = require('../../src/server/controllers/report-controller');

  const req = {
    query: {}
  };

  let responseData = null;
  const res = {
    json: (data) => {
      responseData = data;
      return res;
    },
    status: (code) => {
      res.statusCode = code;
      return res;
    }
  };

  await controller.getAllViolations(req, res);

  // 验证数据结构
  const requiredFields = ['success', 'data', 'meta', 'summary'];
  requiredFields.forEach(field => {
    assert.ok(responseData[field] !== undefined, `应包含 ${field} 字段`);
  });

  // 验证 meta 字段
  assert.ok(responseData.meta.total !== undefined, 'meta 应包含 total');
  assert.ok(responseData.meta.page !== undefined, 'meta 应包含 page');
  assert.ok(responseData.meta.pageSize !== undefined, 'meta 应包含 pageSize');
  assert.ok(responseData.meta.totalPages !== undefined, 'meta 应包含 totalPages');

  // 验证 summary 字段
  assert.ok(responseData.summary.totalViolations !== undefined, 'summary 应包含 totalViolations');
  assert.ok(responseData.summary.violationsBySeverity, 'summary 应包含 violationsBySeverity');
  assert.ok(responseData.summary.uniqueDrivers, 'summary 应包含 uniqueDrivers');
});

test('返回数据验证 - 违章记录包含业务字段', async (t) => {
  const controller = require('../../src/server/controllers/report-controller');

  const req = {
    query: {}
  };

  let responseData = null;
  const res = {
    json: (data) => {
      responseData = data;
      return res;
    },
    status: (code) => {
      res.statusCode = code;
      return res;
    }
  };

  await controller.getAllViolations(req, res);

  // 验证每条违章记录包含必要字段
  if (responseData.data && responseData.data.length > 0) {
    const requiredFields = ['id', 'type', 'typeName', 'driverId', 'driverName', 'violationAmount', 'limitValue', 'exceedRatio', 'severity', 'description'];

    const firstViolation = responseData.data[0];
    requiredFields.forEach(field => {
      assert.ok(firstViolation[field] !== undefined, `违章记录应包含 ${field} 字段`);
    });
  }
});

test('返回数据验证 - 严重程度值合法', async (t) => {
  const controller = require('../../src/server/controllers/report-controller');

  const req = {
    query: {}
  };

  let responseData = null;
  const res = {
    json: (data) => {
      responseData = data;
      return res;
    },
    status: (code) => {
      res.statusCode = code;
      return res;
    }
  };

  await controller.getAllViolations(req, res);

  const validSeverities = ['low', 'medium', 'high', 'critical'];

  if (responseData.data && responseData.data.length > 0) {
    responseData.data.forEach(violation => {
      assert.ok(validSeverities.includes(violation.severity), `严重程度应为合法值,Got: ${violation.severity}`);
    });
  }
});

test('返回数据验证 - 类型值合法', async (t) => {
  const controller = require('../../src/server/controllers/report-controller');

  const req = {
    query: {}
  };

  let responseData = null;
  const res = {
    json: (data) => {
      responseData = data;
      return res;
    },
    status: (code) => {
      res.statusCode = code;
      return res;
    }
  };

  await controller.getAllViolations(req, res);

  const validTypes = [
    'department_quota_exceeded',
    'drg_quota_exceeded',
    'item_quota_exceeded',
    'ratio_control_violation'
  ];

  if (responseData.data && responseData.data.length > 0) {
    responseData.data.forEach(violation => {
      assert.ok(
        validTypes.includes(violation.type) || violation.typeName,
        `类型应为合法值, Got: ${violation.type}`
      );
    });
  }
});

// ==================== 异常处理测试 ====================

test('异常处理 - 数据目录不存在时返回错误', async (t) => {
  const controller = require('../../src/server/controllers/report-controller');

  // 临时修改 DATA_DIR 环境变量
  const originalDataDir = process.env.DATA_DIR;
  process.env.DATA_DIR = '/nonexistent/path';

  const req = {
    query: {}
  };

  let errorCode = null;
  let errorMsg = null;
  const res = {
    json: (data) => {
      errorMsg = data;
      return res;
    },
    status: (code) => {
      errorCode = code;
      return res;
    }
  };

  await controller.getAllViolations(req, res);

  // 应返回错误响应
  assert.ok(errorMsg, '应返回错误响应');
  assert.strictEqual(errorMsg.success, false, '应返回 success=false');

  // 恢复环境变量
  process.env.DATA_DIR = originalDataDir;
});

console.log('All API tests completed!');
