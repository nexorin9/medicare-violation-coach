/**
 * 医保定额违章驾驶教练 - Rankings 前端逻辑
 */

const API_BASE_URL = '/api/v1';
let currentTab = 'departments';

// 初始化页面
document.addEventListener('DOMContentLoaded', () => {
  loadRankings();
  bindEvents();
});

// 绑定事件
function bindEvents() {
  document.getElementById('orderBy').addEventListener('change', loadRankings);
  document.getElementById('period').addEventListener('change', loadRankings);
}

// 切换标签
function switchTab(tab) {
  currentTab = tab;

  // 更新标签样式
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  event.target.classList.add('active');

  // 加载对应数据
  loadRankings();
}

// 加载排名数据
async function loadRankings() {
  try {
    const orderBy = document.getElementById('orderBy').value;
    const period = document.getElementById('period').value;

    let url = `${API_BASE_URL}/rankings/departments?orderBy=${orderBy}&period=${period}&pageSize=100`;

    if (currentTab === 'doctors') {
      url = `${API_BASE_URL}/rankings/doctors?orderBy=${orderBy}&period=${period}&pageSize=100`;
    } else if (currentTab === 'trends') {
      url = `${API_BASE_URL}/rankings/trends?period=${period}`;
    }

    const response = await fetch(url);
    const data = await response.json();

    if (!data.success) {
      throw new Error('Failed to load rankings');
    }

    if (currentTab === 'trends') {
      renderTrendsChart(data.data?.trend || []);
    } else {
      const dataKey = currentTab === 'doctors' ? 'data' : 'data';
      renderScoreBarChart(data[dataKey] || []);
      renderSeverityDistribution(data.summary || {});
      renderRankingTable(data[dataKey] || []);
    }

  } catch (error) {
    console.error('Failed to load rankings:', error);
    document.getElementById('departmentTableBody').innerHTML = '<tr><td colspan="7" style="text-align:center;">加载失败</td></tr>';
  }
}

// 渲染得分柱状图
function renderScoreBarChart(data) {
  const chartDom = document.getElementById('departmentScoreChart');
  const myChart = echarts.init(chartDom);

  const sorted = [...data].sort((a, b) => b.score - a.score).slice(0, 10);

  const option = {
    tooltip: {
      trigger: 'axis',
      formatter: '{b}: {c} 分'
    },
    xAxis: {
      type: 'category',
      data: sorted.map(d => d.driverName),
      axisLabel: {
        interval: 0,
        rotate: 30
      }
    },
    yAxis: {
      type: 'value',
      name: '得分',
      min: 0,
      max: 12
    },
    series: [{
      data: sorted.map(d => ({
        value: d.score,
        itemStyle: {
          color: getColorByScore(d.score)
        }
      })),
      type: 'bar',
      label: {
        show: true,
        position: 'top',
        formatter: '{c}'
      }
    }]
  };

  myChart.setOption(option);
}

// 根据得分获取颜色
function getColorByScore(score) {
  if (score >= 9) return '#27ae60'; // 良好
  if (score >= 6) return '#f39c12'; // 警告
  return '#e74c3c'; // 问题
}

// 渲染严重程度分布
function renderSeverityDistribution(summary) {
  const chartDom = document.getElementById('severityDistributionChart');
  const myChart = echarts.init(chartDom);

  const data = [
    { value: summary?.statusDistribution?.good || 0, name: '良好 (9-12分)' },
    { value: summary?.statusDistribution?.warning || 0, name: '警告 (6-8分)' },
    { value: summary?.statusDistribution?.suspended || 0, name: '暂扣 (3-5分)' },
    { value: summary?.statusDistribution?.revoked || 0, name: '吊销 (0-2分)' }
  ];

  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)'
    },
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      data: data.filter(d => d.value > 0),
      label: {
        show: false
      }
    }]
  };

  myChart.setOption(option);
}

// 渲染排名表格
function renderRankingTable(data) {
  const tbody = document.getElementById('departmentTableBody');
  tbody.innerHTML = '';

  if (data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;">暂无数据</td></tr>';
    return;
  }

  data.forEach((d, index) => {
    let rankClass = '';
    if (index < 3) {
      rankClass = `rank-${index + 1}`;
    }

    // 获取驾照等级
    const licenseClassName = getLicenseClassName(d.licenseClass || getLicenseClassByScore(d.score));

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><span class="rank-cell ${rankClass}">${index + 1}</span></td>
      <td>${d.driverName}</td>
      <td>${d.totalViolations || 0}</td>
      <td>${formatCurrency(d.totalExceedAmount || 0)}</td>
      <td style="font-weight:bold; font-size:1.2em; color:${getColorByScore(d.score)}">${d.score}</td>
      <td><span class="license-badge license-${d.licenseStatus}">${d.licenseStatusName || d.licenseStatus}</span></td>
      <td>${licenseClassName}</td>
    `;
    tbody.appendChild(tr);
  });
}

// 根据得分获取License等级描述
function getLicenseClassByScore(score) {
  if (score >= 9) return 'A';
  if (score >= 6) return 'B';
  if (score >= 3) return 'C';
  return 'D';
}

// 获取等级中文名称
function getLicenseClassName(licenseClass) {
  const map = {
    'A': '科室主任/副主任医师',
    'B': '主治医师',
    'C': '住院医师',
    'D': '实习医师'
  };
  return map[licenseClass] || licenseClass;
}

// 渲染趋势图
function renderTrendsChart(data) {
  const chartDom = document.getElementById('departmentScoreChart');
  const myChart = echarts.init(chartDom);

  const option = {
    tooltip: {
      trigger: 'axis'
    },
    xAxis: {
      type: 'category',
      data: data.map(d => d.departmentName)
    },
    yAxis: {
      type: 'value',
      name: '得分',
      min: 0,
      max: 12
    },
    series: [{
      name: '违章次数',
      type: 'bar',
      data: data.map(d => d.totalViolations)
    }]
  };

  myChart.setOption(option);
}

// 格式化货币
function formatCurrency(amount) {
  return new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' }).format(amount || 0);
}
