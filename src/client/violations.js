/**
 * 医保定额违章驾驶教练 - Violations 前端逻辑
 */

const API_BASE_URL = '/api/v1';
let currentPage = 1;
let allViolations = [];
let totalPages = 1;

// 初始化页面
document.addEventListener('DOMContentLoaded', () => {
  loadViolations();
  loadDepartmentsForFilter();
});

// 加载违章报告
async function loadViolations() {
  try {
    const page = 1;
    const pageSize = 20;
    const period = document.getElementById('periodFilter').value;
    const driverId = document.getElementById('driverFilter').value;
    const type = document.getElementById('typeFilter').value;
    const severity = document.getElementById('severityFilter').value;

    let url = `${API_BASE_URL}/violations?page=${page}&pageSize=${pageSize}`;

    if (period) url += `&period=${period}`;
    if (driverId) url += `&driverId=${encodeURIComponent(driverId)}`;
    if (type) url += `&type=${type}`;
    if (severity) url += `&severity=${severity}`;

    const response = await fetch(url);
    const data = await response.json();

    if (!data.success) {
      throw new Error('Failed to load violations');
    }

    allViolations = data.data || [];
    totalPages = data.meta?.totalPages || 1;
    currentPage = data.meta?.page || 1;

    // 更新统计信息
    document.getElementById('totalViolations').textContent = data.meta?.total || 0;
    document.getElementById('totalAmount').textContent = formatCurrency(data.summary?.totalExceedAmount || 0);
    document.getElementById('highRiskCount').textContent = data.summary?.violationsBySeverity?.critical || 0;

    // 渲染表格
    renderViolationsTable(allViolations);

    // 更新分页
    updatePagination();

    // 检查空状态
    if (allViolations.length === 0) {
      document.getElementById('emptyState').style.display = 'block';
    } else {
      document.getElementById('emptyState').style.display = 'none';
    }

  } catch (error) {
    console.error('Failed to load violations:', error);
    document.getElementById('violationsTableBody').innerHTML = '<tr><td colspan="8" style="text-align:center;">加载失败</td></tr>';
  }
}

// 加载科室列表用于筛选
async function loadDepartmentsForFilter() {
  try {
    const response = await fetch(`${API_BASE_URL}/rankings/departments?pageSize=100`);
    const data = await response.json();

    if (!data.success) return;

    const select = document.getElementById('driverFilter');
    select.innerHTML = '<option value="">全部</option>';

    data.data.forEach(d => {
      const option = document.createElement('option');
      option.value = d.driverId;
      option.textContent = d.driverName;
      select.appendChild(option);
    });

  } catch (error) {
    console.error('Failed to load departments:', error);
  }
}

// 渲染违章表格
function renderViolationsTable(violations) {
  const tbody = document.getElementById('violationsTableBody');
  tbody.innerHTML = '';

  if (violations.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;">暂无违章记录</td></tr>';
    return;
  }

  violations.forEach((v, index) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${v.id || `V_${index + 1}`}</td>
      <td><i class="fas fa-exclamation-triangle"></i> ${v.typeName || v.type}</td>
      <td>${v.driverName || v.driverId}</td>
      <td>${v.violationTime ? new Date(v.violationTime).toLocaleDateString() : '-'}</td>
      <td style="color: #e74c3c;">${formatCurrency(v.violationAmount || 0)}</td>
      <td>${((v.exceedRatio || 0) * 100).toFixed(2)}%</td>
      <td><span class="severity-badge severity-${v.severity || 'low'}">${getSeverityName(v.severity)}</span></td>
      <td style="max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${v.description || ''}">${v.description || '-'}</td>
    `;
    tbody.appendChild(tr);
  });
}

// 获取严重程度中文名称
function getSeverityName(severity) {
  const map = {
    critical: '严重',
    high: '较高',
    medium: '中等',
    low: '轻微'
  };
  return map[severity] || severity;
}

// 更新分页
function updatePagination() {
  const pageInfo = document.getElementById('pageInfo');
  if (pageInfo) {
    pageInfo.textContent = `第 ${currentPage} / ${totalPages} 页，共 ${allViolations.length} 条记录`;
  }

  const buttons = document.querySelectorAll('.pagination button');
  if (buttons.length >= 2) {
    buttons[0].disabled = currentPage <= 1;
  }
  if (buttons.length >= 3) {
    buttons[1].disabled = currentPage >= totalPages;
  }
}

// 上一页
function prevPage() {
  if (currentPage > 1) {
    currentPage--;
    loadViolations();
  }
}

// 下一页
function nextPage() {
  if (currentPage < totalPages) {
    currentPage++;
    loadViolations();
  }
}

// 导出数据
function exportData() {
  const period = document.getElementById('periodFilter').value;
  const driverId = document.getElementById('driverFilter').value;
  const type = document.getElementById('typeFilter').value;
  const severity = document.getElementById('severityFilter').value;

  let url = `${API_BASE_URL}/violations/export?type=json`;

  if (period) url += `&period=${period}`;
  if (driverId) url += `&driverId=${encodeURIComponent(driverId)}`;
  if (type) url += `&type=${type}`;
  if (severity) url += `&severity=${severity}`;

  window.location.href = url;
}

// 格式化货币
function formatCurrency(amount) {
  return new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' }).format(amount || 0);
}

// 绑定筛选器 change 事件
document.getElementById('periodFilter').addEventListener('change', loadViolations);
document.getElementById('driverFilter').addEventListener('change', loadViolations);
document.getElementById('typeFilter').addEventListener('change', loadViolations);
document.getElementById('severityFilter').addEventListener('change', loadViolations);
