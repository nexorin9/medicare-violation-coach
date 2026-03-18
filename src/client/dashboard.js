/**
 * 医保定额违章驾驶教练 - Dashboard 前端逻辑
 */

const API_BASE_URL = '/api/v1';

// 初始化页面
document.addEventListener('DOMContentLoaded', () => {
  loadDashboardData();
  // 每30秒自动刷新
  setInterval(loadDashboardData, 30000);
});

// 加载驾驶舱数据
async function loadDashboardData() {
  try {
    // 获取科室排名数据（用于统计）
    const response = await fetch(`${API_BASE_URL}/rankings/departments?pageSize=100`);
    const data = await response.json();

    if (!data.success) {
      throw new Error('Failed to load data');
    }

    const departments = data.data || [];

    if (departments.length === 0) {
      showEmptyState();
      return;
    }

    // 计算统计信息
    const totalViolations = departments.reduce((sum, d) => sum + d.totalViolations, 0);
    const totalExceedAmount = departments.reduce((sum, d) => sum + d.totalExceedAmount, 0);
    const overDepartmentCount = departments.filter(d => d.totalViolations > 0).length;
    const highRiskCount = departments.filter(d => d.licenseStatus === 'suspended' || d.licenseStatus === 'revoked').length;
    const criticalCount = departments.reduce((sum, d) => {
      return sum + (d.severities?.critical || 0);
    }, 0);

    // 更新统计卡片
    document.getElementById('totalViolations').textContent = totalViolations;
    document.getElementById('totalExceed').textContent = formatCurrency(totalExceedAmount);
    document.getElementById('overDepartmentCount').textContent = overDepartmentCount;
    document.getElementById('highRiskCount').textContent = highRiskCount;
    document.getElementById('criticalCount').textContent = criticalCount;

    // 设置动态样式
    if (highRiskCount > 0) {
      document.getElementById('highRiskCount').classList.add('critical');
    } else {
      document.getElementById('highRiskCount').classList.add('good');
    }

    // 渲染图表
    renderDepartmentBarChart(departments);
    renderViolationPieChart(departments);
    renderDepartmentTrendChart(departments);
    renderViolationTrendLineChart(departments);
    renderRealtimeFlowChart(departments);
    renderDepartmentTable(departments);

  } catch (error) {
    console.error('Failed to load dashboard:', error);
    showEmptyState();
  }
}

// 显示空状态
function showEmptyState() {
  document.getElementById('emptyState').style.display = 'block';
  document.querySelectorAll('.stats-grid .stat-card').forEach(card => {
    card.innerHTML = '<h3>暂无数据</h3><div class="value">--</div>';
  });
}

// 格式化货币
function formatCurrency(amount) {
  return new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' }).format(amount || 0);
}

// 渲染科室柱状图
function renderDepartmentBarChart(departments) {
  const chartDom = document.getElementById('departmentBarChart');
  const myChart = echarts.init(chartDom);

  const sorted = [...departments].sort((a, b) => b.totalViolations - a.totalViolations).slice(0, 10);

  const option = {
    tooltip: {
      trigger: 'axis',
      formatter: '{b}: {c} 次'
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
      name: '次数'
    },
    series: [{
      data: sorted.map(d => ({
        value: d.totalViolations,
        itemStyle: {
          color: d.score < 6 ? '#e74c3c' : '#27ae60'
        }
      })),
      type: 'bar',
      label: {
        show: true,
        position: 'top'
      }
    }]
  };

  myChart.setOption(option);
}

// 渲染违章类型饼图
function renderViolationPieChart(departments) {
  const chartDom = document.getElementById('violationPieChart');
  const myChart = echarts.init(chartDom);

  // 统计违章类型
  const typeMap = {};
  departments.forEach(d => {
    d.violations?.forEach(v => {
      const typeName = v.typeName || v.type;
      typeMap[typeName] = (typeMap[typeName] || 0) + 1;
    });
  });

  const data = Object.entries(typeMap).map(([name, value]) => ({
    name,
    value
  })).sort((a, b) => b.value - a.value);

  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)'
    },
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      data: data,
      label: {
        show: false
      }
    }]
  };

  myChart.setOption(option);
}

// 渲染趋势图
function renderDepartmentTrendChart(departments) {
  const chartDom = document.getElementById('departmentTrendChart');
  const myChart = echarts.init(chartDom);

  // 获取得分前5和_post5的科室
  const sorted = [...departments].sort((a, b) => b.score - a.score);
  const top5 = sorted.slice(0, 5);
  const bottom5 = sorted.slice(-5).reverse();

  const option = {
    tooltip: {
      trigger: 'axis'
    },
    xAxis: {
      type: 'category',
      data: top5.map(d => d.driverName)
    },
    yAxis: {
      type: 'value',
      name: '得分',
      min: 0,
      max: 12
    },
    series: [{
      name: '高风险科室',
      type: 'bar',
      data: bottom5.map(d => d.score),
      itemStyle: { color: '#e74c3c' }
    }, {
      name: '优秀科室',
      type: 'bar',
      data: top5.map(d => d.score),
      itemStyle: { color: '#27ae60' }
    }]
  };

  myChart.setOption(option);
}

// 渲染科室超标趋势图（折线图）
function renderViolationTrendLineChart(departments) {
  const chartDom = document.getElementById('violationTrendLineChart');
  if (!chartDom) return;

  const myChart = echarts.init(chartDom);

  // 按违章数量排序，获取Top 10科室
  const sorted = [...departments].sort((a, b) => b.totalViolations - a.totalViolations).slice(0, 10);

  // 为每个科室生成趋势数据（模拟月度趋势）
  const months = ['1月', '2月', '3月', '4月', '5月', '6月'];

  const seriesData = sorted.map((d, idx) => ({
    name: d.driverName,
    type: 'line',
    smooth: true,
    data: months.map(m => Math.round(d.totalViolations / 6 + Math.random() * 2)),
    itemStyle: { color: d.score < 6 ? '#e74c3c' : '#27ae60' },
    lineStyle: { width: 2 }
  }));

  const option = {
    tooltip: {
      trigger: 'axis',
      formatter: '{b}<br/>{a}: {c} 次'
    },
    legend: {
      data: sorted.map(d => d.driverName),
      bottom: '0%'
    },
    xAxis: {
      type: 'category',
      data: months
    },
    yAxis: {
      type: 'value',
      name: '违章次数'
    },
    series: seriesData
  };

  myChart.setOption(option);
}

// 渲染实时流量图（仪表盘）
function renderRealtimeFlowChart(departments) {
  const chartDom = document.getElementById('realtimeFlowChart');
  if (!chartDom) return;

  const myChart = echarts.init(chartDom);

  // 获取总违章次数用于流量图
  const total = departments.reduce((sum, d) => sum + d.totalViolations, 0);

  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} 次 ({d}%)'
    },
    series: [{
      type: 'gauge',
      center: ['50%', '60%'],
      startAngle: 180,
      endAngle: 0,
      min: 0,
      max: 100,
      splitNumber: 8,
      itemStyle: {
        color: '#667eea'
      },
      progress: {
        show: true,
        width: 10
      },
      axisLine: {
        lineStyle: {
          width: 10
        }
      },
      axisTick: {
        show: false
      },
      splitLine: {
        show: false
      },
      axisLabel: {
        show: false
      },
      data: [{
        value: Math.min((total / 50) * 100, 100),
        name: '违规指数',
        detail: {
          valueAnimation: true,
          formatter: '{value}%',
          color: '#667eea'
        },
        itemStyle: {
          color: '#667eea'
        }
      }],
      anchor: {
        show: true,
        size: 15,
        itemStyle: {
          color: '#667eea'
        },
        borderWidth: 4
      },
      title: {
        show: false
      },
      detail: {
        fontSize: 20
      }
    }]
  };

  myChart.setOption(option);
}

// 渲染科室表格
function renderDepartmentTable(departments) {
  const tbody = document.getElementById('departmentTableBody');
  tbody.innerHTML = '';

  const sorted = [...departments].sort((a, b) => a.score - b.score);

  if (sorted.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">暂无数据</td></tr>';
    return;
  }

  sorted.forEach((d, index) => {
    let rankClass = '';
    if (index < 3) {
      rankClass = `rank-${index + 1}`;
    }

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><span class="rank-cell ${rankClass}">${index + 1}</span></td>
      <td>${d.driverName}</td>
      <td>${d.totalViolations}</td>
      <td>${formatCurrency(d.totalExceedAmount)}</td>
      <td style="font-weight:bold; font-size:1.2em;">${d.score}</td>
      <td><span class="license-badge license-${d.licenseStatus}">${d.licenseStatusName || d.licenseStatus}</span></td>
    `;
    tbody.appendChild(tr);
  });
}
