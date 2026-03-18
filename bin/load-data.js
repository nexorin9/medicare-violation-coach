#!/usr/bin/env node
/**
 * 数据加载 CLI 工具
 * 用于测试数据加载功能
 */

const { program } = require('commander');
const { DataLoader } = require('../src/utils/data-loader');
const path = require('path');
const fs = require('fs');

program
  .name('load-data')
  .description('加载医保结算数据或定额标准')
  .version('0.1.0');

program
  .option('-c, --csv <filepath>', '加载 CSV 文件', false)
  .option('-e, --excel <filepath>', '加载 Excel 文件', false)
  .option('-j, --json <filepath>', '加载 JSON 文件', false)
  .option('-d, --directory <path>', '加载目录中的所有文件', false)
  .option('-o, --output <filepath>', '输出到文件')
  .option('-v, --validate', '启用数据验证', false)
  .option('-s, --skip-invalid', '跳过无效记录', false)
  .option('-f, --format <type>', '输出格式: json|csv', 'json');

program
  .command('preview')
  .description('预览数据文件格式')
  .argument('<filepath>', '文件路径')
  .action(async (filepath) => {
    try {
      const fullPath = path.resolve(filepath);
      const stats = fs.statSync(fullPath);

      console.log(`\n文件信息:`);
      console.log(`  路径: ${fullPath}`);
      console.log(`  类型: ${stats.isDirectory() ? '目录' : '文件'}`);
      console.log(`  大小: ${(stats.size / 1024).toFixed(2)} KB`);

      if (stats.isFile()) {
        const ext = path.extname(filepath).toLowerCase();
        if (ext === '.csv') {
          const content = fs.readFileSync(fullPath, 'utf-8');
          const lines = content.split('\n').slice(0, 5);
          console.log(`\n前 5 行内容:`);
          lines.forEach((line, i) => console.log(`  ${i + 1}: ${line.substring(0, 100)}${line.length > 100 ? '...' : ''}`));
        } else if (ext === '.xlsx' || ext === '.xls') {
          const ExcelJS = require('exceljs');
          const workbook = new ExcelJS.Workbook();
          await workbook.xlsx.readFile(fullPath);
          console.log(`\n工作表列表:`);
          workbook.worksheets.forEach((ws, i) => {
            console.log(`  ${i + 1}. ${ws.name} (${ws.rowCount} 行)`);
          });
          workbook.close();
        } else if (ext === '.json') {
          const data = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
          console.log(`\nJSON 内容结构:`);
          console.log(`  类型: ${Array.isArray(data) ? '数组' : '对象'}`);
          if (!Array.isArray(data)) {
            console.log(`  字段: ${Object.keys(data).join(', ')}`);
            for (const key of Object.keys(data)) {
              if (Array.isArray(data[key])) {
                console.log(`  ${key}: ${data[key].length} 条记录`);
              }
            }
          }
        }
      }
      process.exit(0);
    } catch (error) {
      console.error(`错误: ${error.message}`);
      process.exit(1);
    }
  });

program
  .command('load')
  .description('加载数据文件')
  .argument('<filepath>', '文件或目录路径')
  .option('-o, --output <filepath>', '输出文件路径')
  .option('-v, --validate', '启用数据验证', false)
  .option('-s, --skip-invalid', '跳过无效记录', false)
  .option('-f, --format <type>', '输出格式: json|csv', 'json')
  .action(async (filepath, options) => {
    const loader = new DataLoader();

    try {
      const fullPath = path.resolve(filepath);

      if (fs.existsSync(fullPath)) {
        const stats = fs.statSync(fullPath);

        if (stats.isDirectory()) {
          console.log(`正在加载目录: ${fullPath}`);
          await loader.loadDirectory(fullPath, { validate: options.validate });
        } else {
          console.log(`正在加载文件: ${fullPath}`);
          const ext = path.extname(filepath).toLowerCase();
          if (ext === '.csv') {
            await loader.loadCSV(fullPath, { validate: options.validate });
          } else if (ext === '.xlsx' || ext === '.xls') {
            await loader.loadExcel(fullPath, { validate: options.validate });
          } else if (ext === '.json') {
            await loader.loadJSON(fullPath, { validate: options.validate });
          } else {
            console.error(`不支持的文件格式: ${ext}`);
            process.exit(1);
          }
        }

        const data = loader.getData();
        const errors = loader.getErrors();

        console.log(`\n加载完成:`);
        console.log(`  成功: ${data.length} 条记录`);
        console.log(`  失败: ${errors.length} 条错误`);

        if (errors.length > 0) {
          console.log(`\n错误详情:`);
          errors.slice(0, 10).forEach((err, i) => {
            console.log(`  ${i + 1}. 行 ${err.row}: ${err.errors.map(e => e.message).join(', ')}`);
          });
        }

        // 输出
        if (options.output) {
          const outputPath = path.resolve(options.output);
          const outputContent = options.format === 'csv'
            ? loader.toCSV()
            : loader.toJSON();

          fs.writeFileSync(outputPath, outputContent);
          console.log(`\n已输出到: ${outputPath}`);
        } else {
          console.log(`\n输出:`);
          console.log(loader.toJSON());
        }
      } else {
        console.error(`路径不存在: ${fullPath}`);
        process.exit(1);
      }
    } catch (error) {
      console.error(`错误: ${error.message}`);
      if (error.stack) {
        console.error(error.stack);
      }
      process.exit(1);
    }
  });

program.parse();
