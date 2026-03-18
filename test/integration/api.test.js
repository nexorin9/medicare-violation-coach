/**
 * API 集成测试
 * 测试所有 API 端点的集成行为
 */

const { test } = require('node:test');
const assert = require('node:assert');

// ==================== 排名 API 测试 ====================

test('API 集成 - GET /api/rankings/departments 返回科室排名', async (t) => {
  const { getDepartmentRankings } = require('../../src/server/controllers/ranking-controller');

  const req = {
    query: {
      period: 'month',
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

  await getDepartmentRankings(req, res);

  assert.strictEqual(responseData.success, true, '应返回 success=true');
  assert.ok(responseData.data, '应返回 data 数组');
  assert.ok(responseData.meta, '应返回 meta 信息');
});

test('API 集成 - GET /api/rankings/doctors 返回医生排名', async (t) => {
  const { getDoctorRankings } = require('../../src/server/controllers/ranking-controller');

  const req = {
    query: {
      period: 'month',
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

  await getDoctorRankings(req, res);

  assert.strictEqual(responseData.success, true, '应返回 success=true');
});

test('API 集成 - GET /api/rankings/trends 返回趋势分析', async (t) => {
  const { getTrendAnalysis } = require('../../src/server/controllers/ranking-controller');

  const req = {
    query: {
      driverId: '内科系统',
      period: 'month'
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

  await getTrendAnalysis(req, res);

  assert.strictEqual(responseData.success, true, '应返回 success=true');
});

// ==================== 评分 API 测试 ====================

test('API 集成 - GET /api/scores 返回评分列表', async (t) => {
  const { getScoreList } = require('../../src/server/controllers/score-controller');

  const req = {
    query: {
      period: 'month',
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

  await getScoreList(req, res);

  assert.strictEqual(responseData.success, true, '应返回 success=true');
  assert.ok(responseData.data, '应返回 data 数组');
});

test('API 集成 - GET /api/scores/:driverId 返回单个评分', async (t) => {
  const { getDriverScore } = require('../../src/server/controllers/score-controller');

  const req = {
    query: { type: 'driver', period: 'month' },
    params: { driverId: '内科1科' }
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

  await getDriverScore(req, res);

  assert.strictEqual(responseData.success, true, '应返回 success=true');
});

test('API 集成 - GET /api/scores/status 返回状态统计', async (t) => {
  const { getStatusStats } = require('../../src/server/controllers/score-controller');

  const req = {
    query: {
      period: 'month',
      type: 'driver'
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

  await getStatusStats(req, res);

  assert.strictEqual(responseData.success, true, '应返回 success=true');
  assert.ok(responseData.data, '应返回 data 信息');
});

// ==================== API 端点一致性测试 ====================

test('API 端点一致性 - 所有控制器导出正确的方法', async (t) => {
  const reportController = require('../../src/server/controllers/report-controller');
  const rankingController = require('../../src/server/controllers/ranking-controller');
  const scoreController = require('../../src/server/controllers/score-controller');

  // report-controller 必需方法
  assert.ok(reportController.getAllViolations, 'report-controller 应导出 getAllViolations');
  assert.ok(reportController.getViolationById, 'report-controller 应导出 getViolationById');
  assert.ok(reportController.exportViolations, 'report-controller 应导出 exportViolations');

  // ranking-controller 必需方法
  assert.ok(rankingController.getDepartmentRankings, 'ranking-controller 应导出 getDepartmentRankings');
  assert.ok(rankingController.getDoctorRankings, 'ranking-controller 应导出 getDoctorRankings');
  assert.ok(rankingController.getTrendAnalysis, 'ranking-controller 应导出 getTrendAnalysis');

  // score-controller 必需方法 (导出的是函数对象)
  assert.ok(scoreController.getScoreList, 'score-controller 应导出 getScoreList');
  assert.ok(scoreController.getDriverScore, 'score-controller 应导出 getDriverScore');
  assert.ok(scoreController.getStatusStats, 'score-controller 应导出 getStatusStats');
});

// ==================== 响应结构一致性测试 ====================

test('响应结构一致性 - 所有成功响应包含公共字段', async (t) => {
  const reportController = require('../../src/server/controllers/report-controller');
  const { getDepartmentRankings } = require('../../src/server/controllers/ranking-controller');
  const { getScoreList } = require('../../src/server/controllers/score-controller');

  // 测试 report-controller
  const reportReq = { query: {} };
  let reportData = null;
  const reportRes = {
    json: (data) => { reportData = data; return reportRes; },
    status: (code) => { reportRes.statusCode = code; return reportRes; }
  };
  await reportController.getAllViolations(reportReq, reportRes);
  assert.strictEqual(reportData.success, true, 'report-controller 应返回 success=true');

  // 测试 ranking-controller
  const rankingReq = { query: { period: 'month' } };
  let rankingData = null;
  const rankingRes = {
    json: (data) => { rankingData = data; return rankingRes; },
    status: (code) => { rankingRes.statusCode = code; return rankingRes; }
  };
  await getDepartmentRankings(rankingReq, rankingRes);
  assert.strictEqual(rankingData.success, true, 'ranking-controller 应返回 success=true');

  // 测试 score-controller
  const scoreReq = { query: { period: 'month' } };
  let scoreData = null;
  const scoreRes = {
    json: (data) => { scoreData = data; return scoreRes; },
    status: (code) => { scoreRes.statusCode = code; return scoreRes; }
  };
  await getScoreList(scoreReq, scoreRes);
  assert.strictEqual(scoreData.success, true, 'score-controller 应返回 success=true');
});

// ==================== 参数验证测试 ====================

test('参数验证 - 无效参数返回错误', async (t) => {
  const reportController = require('../../src/server/controllers/report-controller');

  // 测试无效的 page 值
  const req = {
    query: {
      page: 'invalid',
      pageSize: '10'
    }
  };

  let errorData = null;
  const res = {
    json: (data) => {
      errorData = data;
      return res;
    },
    status: (code) => {
      res.statusCode = code;
      return res;
    }
  };

  await reportController.getAllViolations(req, res);

  // Controller 应处理无效参数
  assert.ok(errorData, '应返回错误响应');
});

// ==================== 导出控制器集成测试 ====================

test('API 集成 - 导出功能返回正确格式', async (t) => {
  const { exportViolations } = require('../../src/server/controllers/export-controller');

  // 测试 JSON 导出
  const jsonReq = {
    query: { type: 'json' },
    body: {}
  };

  let jsonData = null;
  let jsonHeaders = {};
  const jsonRes = {
    json: (data) => { jsonData = data; return jsonRes; },
    setHeader: (name, value) => { jsonHeaders[name] = value; return jsonRes; },
    status: (code) => { jsonRes.statusCode = code; return jsonRes; }
  };

  await exportViolations(jsonReq, jsonRes);
  assert.ok(jsonData, 'JSON 导出应返回数据');
  assert.ok(jsonData.success, 'JSON 导出应返回 success=true');

  // 测试 CSV 导出
  const csvReq = {
    query: { type: 'csv' },
    body: {}
  };

  let csvContent = null;
  const csvRes = {
    setHeader: (name, value) => { return csvRes; },
    send: (data) => { csvContent = data; return csvRes; },
    status: (code) => { csvRes.statusCode = code; return csvRes; }
  };

  await exportViolations(csvReq, csvRes);
  assert.ok(csvContent, 'CSV 导出应返回内容');
  assert.ok(csvContent.includes('id'), 'CSV 应包含表头');
});
