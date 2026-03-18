/**
 * Web 服务中间件模块
 * 包含错误处理、日志记录、CORS 等中间件
 */

const { v4: uuidv4 } = require('uuid');

/**
 * 请求日志中间件
 * 记录每个请求的基本信息
 */
function requestLogger(req, res, next) {
  const start = Date.now();
  const requestId = uuidv4();

  // 记录请求信息
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} ${requestId}`);

  // 保存 requestId 到响应头
  res.setHeader('X-Request-ID', requestId);

  // 记录响应信息
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} ${res.statusCode} ${duration}ms ${requestId}`);
  });

  next();
}

/**
 * CORS 中间件
 * 配置跨域访问
 */
function corsMiddleware(req, res, next) {
  const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000', 'http://127.0.0.1:3000'];

  const origin = req.headers.origin || '*';
  const isAllowed = allowedOrigins.includes(origin) || allowedOrigins.includes('*');

  res.setHeader('Access-Control-Allow-Origin', isAllowed ? origin : allowedOrigins[0]);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Request-ID');
  res.setHeader('Access-Control-Max-Age', '86400'); // 24 小时

  // 预检请求直接返回
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  next();
}

/**
 * JSON body 解析中间件（增强版）
 * 处理各种格式的请求体
 */
function jsonBodyParser(req, res, next) {
  if (req.method === 'POST' || req.method === 'PUT') {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', () => {
      if (body) {
        try {
          req.body = JSON.parse(body);
        } catch (e) {
          // 如果不是 JSON，保持原样
          req.body = body;
        }
      } else {
        req.body = {};
      }
      next();
    });
  } else {
    next();
  }
}

/**
 * 请求验证中间件
 * 验证必需的请求参数
 */
function validateParams(rules) {
  return (req, res, next) => {
    const errors = [];

    for (const [key, rule] of Object.entries(rules)) {
      const value = req.params[key] || req.body[key] || req.query[key];

      if (rule.required && (value === undefined || value === null || value === '')) {
        errors.push(`${key} is required`);
      }

      if (value !== undefined && value !== null && rule.type) {
        if (rule.type === 'uuid' && !uuidv4.test(value)) {
          errors.push(`${key} must be a valid UUID`);
        }
        if (rule.type === 'date' && isNaN(Date.parse(value))) {
          errors.push(`${key} must be a valid date (YYYY-MM-DD)`);
        }
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: errors
      });
    }

    next();
  };
}

/**
 * 错误处理中间件
 * 统一错误响应格式
 */
function errorHandler(err, req, res, next) {
  console.error(`[${new Date().toISOString()}] ERROR: ${err.message}`, err.stack);

  // 确定状态码
  const statusCode = err.statusCode || err.status || 500;

  // 响应
  res.status(statusCode).json({
    success: false,
    error: err.message || 'Internal Server Error',
    requestId: req.headers['x-request-id'] || uuidv4(),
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
    requestId: req.headers['x-request-id'] || uuidv4()
  });
}

/**
 * 身份验证中间件 (可选)
 * 检查 API key 或 token
 */
function authMiddleware(req, res, next) {
  // 如果配置了 API key 要求
  if (process.envrequ.requireApiKey) {
    const apiKey = req.headers['x-api-key'] || req.query.apiKey;
    const validKey = process.env.API_KEY;

    if (!apiKey || apiKey !== validKey) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Valid API key is required'
      });
    }
  }

  // 如果配置了 JWT
  if (process.env.requireJwt) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Valid token is required'
      });
    }
  }

  next();
}

/**
 * 速率限制中间件
 * 防止 API 滥用
 */
function rateLimitMiddleware(options = {}) {
  const {
    windowMs = 60000, // 1 分钟
    maxRequests = 100
  } = options;

  const requests = new Map();

  return (req, res, next) => {
    const clientId = req.ip || req.connection.remoteAddress;
    const now = Date.now();

    // 清理过期记录
    for (const [key, value] of requests.entries()) {
      if (now - value.timestamp > windowMs) {
        requests.delete(key);
      }
    }

    // 检查请求数
    const clientRequests = requests.get(clientId) || { count: 0, timestamp: now };

    if (clientRequests.count >= maxRequests) {
      return res.status(429).json({
        success: false,
        error: 'Too Many Requests',
        message: `Rate limit exceeded. Maximum ${maxRequests} requests per ${windowMs / 1000}s.`,
        retryAfter: Math.ceil((clientRequests.timestamp + windowMs - now) / 1000)
      });
    }

    clientRequests.count++;
    clientRequests.timestamp = now;
    requests.set(clientId, clientRequests);

    // 添加速率限制信息到响应头
    res.setHeader('X-RateLimit-Limit', maxRequests);
    res.setHeader('X-RateLimit-Remaining', maxRequests - clientRequests.count);
    res.setHeader('X-RateLimit-Reset', Math.ceil((clientRequests.timestamp + windowMs) / 1000));

    next();
  };
}

/**
 * 健康检查端点
 */
function healthCheckHandler(req, res) {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage()
  });
}

// 导出所有中间件
module.exports = {
  requestLogger,
  corsMiddleware,
  jsonBodyParser,
  validateParams,
  errorHandler,
  notFoundHandler,
  authMiddleware,
  rateLimitMiddleware,
  healthCheckHandler
};
