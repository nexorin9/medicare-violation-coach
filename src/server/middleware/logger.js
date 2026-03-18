/**
 * 日志中间件
 * 记录请求日志到文件和控制台
 */

const fs = require('fs');
const path = require('path');

// 项目根目录
function getProjectRoot() {
  return path.resolve(__dirname, '../../../');
}

// 日志目录
const LOG_DIR = path.join(getProjectRoot(), 'logs');

// 确保日志目录存在
if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

// 日志文件路径
const LOG_FILE = path.join(LOG_DIR, `server_${new Date().toISOString().slice(0, 10)}.log`);

/**
 * 获取日志级别
 */
function getLogLevel() {
  return process.env.LOG_LEVEL || 'info';
}

/**
 * 写入日志文件
 * @param {string} level - 日志级别
 * @param {string} message - 日志消息
 */
function writeLogToFile(level, message) {
  try {
    const timestamp = new Date().toISOString();
    const logLine = `[${timestamp}] [${level.toUpperCase()}] ${message}\n`;
    fs.appendFileSync(LOG_FILE, logLine);
  } catch (error) {
    console.error('Failed to write log file:', error.message);
  }
}

/**
 * 日志中间件 - 记录请求日志
 */
function requestLogger(req, res, next) {
  const start = Date.now();
  const requestId = require('uuid').v4();

  // 保存 requestId 到响应头
  res.setHeader('X-Request-ID', requestId);

  // 记录请求信息
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} ${requestId}`);

  // 记录响应信息
  res.on('finish', () => {
    const duration = Date.now() - start;
    const logLevel = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';

    const logMessage = `${req.method} ${req.path} ${res.statusCode} ${duration}ms ${requestId}`;
    console.log(`[${new Date().toISOString()}] ${logMessage}`);

    if (process.env.WRITE_LOG_FILE !== 'false') {
      writeLogToFile(logLevel, logMessage);
    }
  });

  next();
}

/**
 * 统一错误处理中间件
 */
function errorHandler(err, req, res, next) {
  const logLevel = err.statusCode >= 500 ? 'error' : 'warn';
  const logMessage = `ERROR: ${err.message} - ${req.method} ${req.path}`;

  console.error(`[${new Date().toISOString()}] [${logLevel.toUpperCase()}] ${logMessage}`);
  if (process.env.WRITE_LOG_FILE !== 'false') {
    writeLogToFile(logLevel, logMessage);
  }

  // 确定状态码
  const statusCode = err.statusCode || err.status || 500;

  // 响应格式
  res.status(statusCode).json({
    success: false,
    error: err.message || 'Internal Server Error',
    requestId: req.headers['x-request-id'] || require('uuid').v4(),
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
}

/**
 * 404 处理中间件
 */
function notFoundHandler(req, res, next) {
  const logMessage = `NOT FOUND: ${req.method} ${req.path}`;
  console.warn(`[${new Date().toISOString()}] [WARN] ${logMessage}`);

  if (process.env.WRITE_LOG_FILE !== 'false') {
    writeLogToFile('warn', logMessage);
  }

  res.status(404).json({
    success: false,
    error: 'Not Found',
    message: `The resource ${req.method} ${req.path} was not found`,
    requestId: req.headers['x-request-id'] || require('uuid').v4()
  });
}

/**
 * 获取日志文件路径
 */
function getLogFilePath() {
  return LOG_FILE;
}

/**
 * 获取日志目录路径
 */
function getLogDirPath() {
  return LOG_DIR;
}

// 导出
module.exports = {
  requestLogger,
  errorHandler,
  notFoundHandler,
  getLogFilePath,
  getLogDirPath
};
