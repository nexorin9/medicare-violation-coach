/**
 * 医保定额违章驾驶教练 - Web 服务
 * Express 服务器主文件
 */

require('dotenv').config();

const express = require('express');
const path = require('path');
const { requestLogger, corsMiddleware, jsonBodyParser, errorHandler, notFoundHandler } = require('./server/middleware');
const { getLogFilePath, getLogDirPath } = require('./server/middleware/logger');

// ==================== 应用配置 ====================
const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || 'localhost';

// ==================== 中间件 ====================
// 记录请求日志
app.use(requestLogger);

// CORS 支持
app.use(corsMiddleware);

// 解析 JSON 请求体
app.use(jsonBodyParser);

// 解析 URL 编码的请求体
app.use(express.urlencoded({ extended: true }));

// ==================== 路由 ====================
// 主路由
const routes = require('./server/routes');
app.use(routes);

// ==================== 错误处理 ====================
// 404 处理（在路由之后）
app.use(notFoundHandler);

// 统一错误处理
app.use(errorHandler);

// ==================== 启动服务器 ====================
function startServer() {
  // 确保端口是有效数字
  const port = parseInt(PORT, 10);
  if (isNaN(port) || port < 0 || port > 65535) {
    console.error('[ERROR] Invalid PORT configuration. Must be a number between 0 and 65535.');
    process.exit(1);
  }

  const server = app.listen(port, HOST, () => {
    console.log(`
╔════════════════════════════════════════════════════════════╗
║  医保定额违章驾驶教练 - Web 服务已启动                       ║
╠════════════════════════════════════════════════════════════╣
║  Server: http://${HOST}:${port}                                ║
║  Environment: ${process.env.NODE_ENV || 'development'}                                                   ║
║  Timestamp: ${new Date().toISOString()}                              ║
╚════════════════════════════════════════════════════════════╝
    `);

    // 显示可用端点
    console.log('\n可用 API 端点:');
    console.log('  GET  /health              - 健康检查');
    console.log('  GET  /api/v1/violations   - 违章报告列表');
    console.log('  GET  /api/v1/rankings/departments - 科室排名');
    console.log('  GET  /api/v1/scores       - 驾驶评分');
    console.log('  POST /api/v1/import/settlement    - 导入结算数据');
    console.log('  POST /api/v1/import/quotas        - 导入定额标准');
    console.log('  GET  /api/v1/export/*     - 导出数据');
    console.log('  GET  /*                   - 前端页面');
  });

  // 优雅关闭
  process.on('SIGTERM', () => {
    console.log('\n[INFO] SIGTERM received. Shutting down gracefully...');
    server.close(() => {
      console.log('[INFO] Server closed. Exit.');
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.log('\n[INFO] SIGINT received. Shutting down gracefully...');
    server.close(() => {
      console.log('[INFO] Server closed. Exit.');
      process.exit(0);
    });
  });
}

// ==================== 初始化 ====================
function init() {
  console.log('[INFO] Initializing医保违章驾驶教练...');

  // 检查必要的环境变量
  const requiredEnv = ['PORT'];
  const missingEnv = requiredEnv.filter(key => !process.env[key]);

  if (missingEnv.length > 0) {
    console.warn('[WARN] Missing environment variables:', missingEnv.join(', '));
    console.warn('[WARN] Using default values.');
  }

  // 检查数据目录
  const dataDir = path.join(__dirname, '../data');
  console.log(`[INFO] Data directory: ${dataDir}`);

  // 检查日志目录
  const logDir = getLogDirPath();
  console.log(`[INFO] Log directory: ${logDir}`);
  console.log(`[INFO] Log file: ${getLogFilePath()}`);

  // 启动服务器
  startServer();
}

// 启动应用
init();

// 导出 app 用于测试
module.exports = app;
