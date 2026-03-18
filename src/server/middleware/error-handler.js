/**
 * 错误处理中间件
 * 统一错误响应格式
 */

/**
 * 错误处理中间件
 * @param {Error} err - 错误对象
 * @param {Object} req - 请求对象
 * @param {Object} res - 响应对象
 * @param {Function} next - 下一个中间件
 */
function errorHandler(err, req, res, next) {
  console.error(`[${new Date().toISOString()}] ERROR: ${err.message}`, err.stack);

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
  res.status(404).json({
    success: false,
    error: 'Not Found',
    message: `The resource ${req.method} ${req.path} was not found`,
    requestId: req.headers['x-request-id'] || require('uuid').v4()
  });
}

// 导出
module.exports = {
  errorHandler,
  notFoundHandler
};
