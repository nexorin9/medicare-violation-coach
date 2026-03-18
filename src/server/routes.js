/**
 * API 路由定义
 * 统一管理所有 API 端点
 */

const express = require('express');
const router = express.Router();
const path = require('path');

const {
  healthCheckHandler
} = require('./middleware');

// ==================== 健康检查 ====================
router.get('/health', healthCheckHandler);
router.get('/healthz', healthCheckHandler);

// ==================== API v1 ====================
const apiV1Router = require('./api/v1-routes');
router.use('/api/v1', apiV1Router);

// ==================== API v2 (预留) ====================
// const apiV2Router = require('./api/v2-routes');
// router.use('/api/v2', apiV2Router);

// ==================== 静态文件 (前端) ====================
// 托管 public 目录
router.use(express.static(path.join(__dirname, '../../public')));

// 404 处理（在所有路由之后）
router.use(require('./middleware').notFoundHandler);

// 导出路由
module.exports = router;
