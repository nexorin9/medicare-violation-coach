#!/usr/bin/env node

/**
 * 医保定额违章驾驶教练 - Web 服务器启动脚本
 */

require('dotenv').config();

const app = require('../src/server');
const PORT = process.env.PORT || 3000;

// 确保端口是有效数字
const port = parseInt(PORT, 10);
if (isNaN(port) || port < 0 || port > 65535) {
  console.error('[ERROR] Invalid PORT configuration. Must be a number between 0 and 65535.');
  process.exit(1);
}

// 启动服务器
app.listen(port, () => {
  console.log(`\n医保违章驾驶教练 Web 服务已启动`);
  console.log(`服务器地址: http://localhost:${port}`);
  console.log(`环境: ${process.env.NODE_ENV || 'development'}`);
  console.log(`启动时间: ${new Date().toISOString()}\n`);
});

module.exports = app;
