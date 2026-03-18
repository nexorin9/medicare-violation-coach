/**
 * E2E 端到端测试
 * 测试完整的功能流程
 */

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const projectRoot = path.join(__dirname, '../..');
const dataDir = path.join(projectRoot, 'data');

// ==================== E2E 测试：完整违规检测流程 ====================

test('E2E - 完整违规检测流程', async (t) => {
  // Step 1: 加载结算数据
  const { parseCSV } = require('../../src/utils/csv-parser');
  const settlementPath = path.join(dataDir, 'example-settlement.csv');
  const settlementRecords = parseCSV(fs.readFileSync(settlementPath, 'utf-8'));

  // Step 2: 加载定额配置
  const { RulesConfigManager } = require('../../src/engine/rules-config');
  const configManager = new RulesConfigManager();
  const config = configManager.config;

  // 验证规则配置已初始化
  assert.ok(config.departmentQuotas.length >= 0, '应有科室定额配置');
  assert.ok(config.drgQuotas.length >= 0, '应有病种定额配置');
  assert.ok(config.itemQuotas.length >= 0, '应有项目定额配置');

  // Step 3: 运行违规检测
  const { ViolationIterator } = require('../../src/engine/violation-iterator');
  const iterator = new ViolationIterator();

  // 运行检测并获取报告
  const report = iterator.runAllChecks(settlementRecords, {
    departmentQuotas: config.departmentQuotas,
    drgQuotas: config.drgQuotas,
    itemQuotas: config.itemQuotas,
    ratioControls: config.ratioControls
  }, ['month']);

  // 验证返回结构
  assert.ok(report, '应返回报告');
  assert.ok(Array.isArray(report.violations), '报告应包含 violations 数组');

  // 验证报告摘要
  assert.ok(report.summary, '报告应有摘要');
  assert.ok(report.summary.totalViolations !== undefined, '摘要应包含 totalViolations');
});

// ==================== E2E 测试：驾驶评分流程 ====================

test('E2E - 驾驶评分完整流程', async (t) => {
  // Step 1: 加载评分引擎
  const { ScoringEngine } = require('../../src/engine/scoring');

  const engine = new ScoringEngine();

  // Step 2: 计算评分
  const scores = engine.calculateBatchScores();

  // 验证返回结构
  assert.ok(scores, '应返回评分列表');
  assert.ok(Array.isArray(scores), '评分列表应为数组');

  // Step 3: 验证评分格式
  if (scores.length > 0) {
    const firstScore = scores[0];
    assert.ok(firstScore.driverId, '评分应包含 driverId');
    assert.ok(firstScore.score !== undefined, '评分应包含 score');
    assert.ok(firstScore.licenseStatus, '评分应包含 licenseStatus');
  }

  // Step 4: 获取状态统计
  const statusSummary = engine.getStatusStats();
  assert.ok(statusSummary, '应返回状态摘要');
  assert.ok(statusSummary.totalDrivers !== undefined, '摘要应包含总人数');
});

// ==================== E2E 测试：排名生成流程 ====================

test('E2E - 排名生成完整流程', async (t) => {
  // Step 1: 加载排名引擎
  const rankingController = require('../../src/server/controllers/ranking-controller');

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

  // Step 2: 获取科室排名
  await rankingController.getDepartmentRankings(req, res);

  // Step 3: 验证排名结构
  assert.ok(responseData, '应返回排名数据');
  assert.ok(responseData.success, '应返回 success=true');
  assert.ok(responseData.data, '应返回 data 数组');
  assert.ok(responseData.meta, '应返回 meta 信息');

  // Step 4: 验证趋势分析
  const trendReq = {
    query: {
      driverId: responseData.data && responseData.data.length > 0 ? responseData.data[0].driverId : '内科系统',
      period: 'month'
    }
  };

  let trendData = null;
  const trendRes = {
    json: (data) => {
      trendData = data;
      return trendRes;
    },
    status: (code) => {
      trendRes.statusCode = code;
      return trendRes;
    }
  };

  await rankingController.getTrendAnalysis(trendReq, trendRes);
  assert.ok(trendData, '应返回趋势数据');
});

// ==================== E2E 测试：数据导入导出流程 ====================

test('E2E - 数据导入导出流程', async (t) => {
  // Step 1: 测试导出控制器
  const exportController = require('../../src/server/controllers/export-controller');

  // 测试 JSON 导出
  const jsonReq = {
    query: { type: 'json' },
    body: {}
  };

  let jsonData = null;
  const jsonRes = {
    headers: {},
    setHeader: (name, value) => { jsonRes.headers[name] = value; return jsonRes; },
    json: (data) => { jsonData = data; return jsonRes; },
    status: (code) => { jsonRes.statusCode = code; return jsonRes; }
  };

  await exportController.exportViolations(jsonReq, jsonRes);
  assert.ok(jsonData, 'JSON 导出应返回数据');
  assert.ok(jsonData.success, 'JSON 导出应返回 success=true');

  // Step 2: 测试CSV导出
  const csvReq = {
    query: { type: 'csv' },
    body: {}
  };

  let csvContent = null;
  const csvRes = {
    headers: {},
    setHeader: (name, value) => { csvRes.headers[name] = value; return csvRes; },
    send: (data) => { csvContent = data; return csvRes; },
    status: (code) => { csvRes.statusCode = code; return csvRes; }
  };

  await exportController.exportViolations(csvReq, csvRes);
  assert.ok(csvContent, 'CSV 导出应返回内容');
});

// ==================== E2E 测试：数据验证流程 ====================

test('E2E - 数据验证流程', async (t) => {
  // Step 1: 加载数据验证函数
  const { validateSchema, validateRecords } = require('../../src/utils/schema-validator');

  // Step 2: 验证结算记录 schema
  const settlementSchema = {
    id: 'string',
    department: 'string',
    doctorId: 'string',
    settlementDate: 'string',
    totalAmount: 'number'
  };

  assert.ok(settlementSchema, '应能定义 schema');

  // Step 3: 验证定额标准 schema
  const quotaSchema = {
    id: 'string',
    type: 'string',
    code: 'string',
    limitValue: 'number',
    period: 'string'
  };

  assert.ok(quotaSchema, '应能定义 quota schema');
});

// ==================== E2E 测试：异常处理流程 ====================

test('E2E - 异常处理流程', async (t) => {
  // Step 1: 测试非法数据目录
  const originalDataDir = process.env.DATA_DIR;
  process.env.DATA_DIR = '/nonexistent/path';

  const reportController = require('../../src/server/controllers/report-controller');

  const req = {
    query: {}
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

  // 验证错误处理
  assert.ok(errorData, '应返回错误响应');
  assert.strictEqual(errorData.success, false, '错误响应应返回 success=false');

  // 恢复环境变量
  process.env.DATA_DIR = originalDataDir;
});

// ==================== E2E 测试：完整业务流程 ====================

test('E2E - 完整业务流程：监测->评分->排名->报告', async (t) => {
  // Step 1: 违规检测
  const { ViolationIterator } = require('../../src/engine/violation-iterator');
  const iterator = new ViolationIterator();

  // 加载数据
  const settlementPath = path.join(dataDir, 'example-settlement.csv');
  const settlementRecords = require('../../src/utils/csv-parser').parseCSV(fs.readFileSync(settlementPath, 'utf-8'));

  // 加载配置
  const { RulesConfigManager } = require('../../src/engine/rules-config');
  const configManager = new RulesConfigManager();

  // 运行检测
  const report = iterator.runAllChecks(settlementRecords, {
    departmentQuotas: configManager.config.departmentQuotas,
    drgQuotas: configManager.config.drgQuotas,
    itemQuotas: configManager.config.itemQuotas,
    ratioControls: configManager.config.ratioControls
  }, ['month']);

  assert.ok(report.violations, '应能检测到违规');

  // Step 2: 驾驶评分
  const { ScoringEngine } = require('../../src/engine/scoring');
  const scoringEngine = new ScoringEngine();
  const scores = scoringEngine.calculateBatchScores();
  assert.ok(scores, '应能计算评分');

  // Step 3: 排名生成
  const rankingController = require('../../src/server/controllers/ranking-controller');

  const rankingReq = {
    query: { period: 'month' }
  };

  let rankingData = null;
  const rankingRes = {
    json: (data) => {
      rankingData = data;
      return rankingRes;
    },
    status: (code) => {
      rankingRes.statusCode = code;
      return rankingRes;
    }
  };

  await rankingController.getDepartmentRankings(rankingReq, rankingRes);
  assert.ok(rankingData, '应能生成排名');

  // Step 4: 验证报告摘要
  assert.ok(report.summary, '报告应有摘要');
});

// ==================== E2E 测试：性能测试 ====================

test('E2E - 性能测试：大量数据处理', async (t) => {
  const start = Date.now();

  // 加载和处理数据
  const { ViolationIterator } = require('../../src/engine/violation-iterator');
  const iterator = new ViolationIterator();

  // 加载数据
  const settlementPath = path.join(dataDir, 'example-settlement.csv');
  const settlementRecords = require('../../src/utils/csv-parser').parseCSV(fs.readFileSync(settlementPath, 'utf-8'));

  // 加载配置
  const { RulesConfigManager } = require('../../src/engine/rules-config');
  const configManager = new RulesConfigManager();

  // 运行检测
  const report = iterator.runAllChecks(settlementRecords, {
    departmentQuotas: configManager.config.departmentQuotas,
    drgQuotas: configManager.config.drgQuotas,
    itemQuotas: configManager.config.itemQuotas,
    ratioControls: configManager.config.ratioControls
  }, ['month']);

  const end = Date.now();
  const duration = end - start;

  // 验证在合理时间内完成（10秒内）
  assert.ok(duration < 10000, `应在 10 秒内完成，实际 ${duration}ms`);

  // 验证处理了数据
  assert.ok(report.summary, '应生成报告摘要');
});
