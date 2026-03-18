/**
 * API v1 路由
 * 包含所有业务相关端点
 */

const express = require('express');
const router = express.Router();

// 违章报告相关
const reportController = require('../controllers/report-controller');
router.get('/violations', reportController.getAllViolations);
router.get('/violations/:id', reportController.getViolationById);
router.post('/violations/export', reportController.exportViolations);

// 科室排名相关
const rankingController = require('../controllers/ranking-controller');
router.get('/rankings/departments', rankingController.getDepartmentRankings);
router.get('/rankings/doctors', rankingController.getDoctorRankings);
router.get('/rankings/trends', rankingController.getTrendAnalysis);

// 驾驶评分相关
const scoreController = require('../controllers/score-controller');
router.get('/scores', scoreController.getScoreList);
router.get('/scores/status', scoreController.getStatusStats);
router.get('/scores/:driverId', scoreController.getDriverScore);

// 数据导入相关
const importController = require('../controllers/import-controller');
router.post('/import/settlement', importController.importSettlement);
router.post('/import/quotas', importController.importQuotas);

// 数据导出相关
const exportController = require('../controllers/export-controller');
router.get('/export/violations', exportController.exportViolations);
router.get('/export/scores', exportController.exportScores);
router.get('/export/rankings', exportController.exportRankings);

// 配置相关（预留）
// const configController = require('../controllers/config-controller');
// router.get('/config', configController.getConfig);
// router.post('/config', configController.updateConfig);

// 统计汇总
router.get('/summary', (req, res) => {
  res.json({
    message: 'Summary endpoint - to be implemented',
    endpoints: {
      violations: '/api/v1/violations',
      rankings: '/api/v1/rankings/departments',
      scores: '/api/v1/scores'
    }
  });
});

module.exports = router;
