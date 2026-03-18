/**
 * 测试数据文件
 */

exports.departmentQuotas = [
  {
    id: 'dept_001',
    type: 'department',
    code: '内科系统',
    name: '内科系统',
    period: 'month',
    limitValue: 500000,
    unit: '元',
    description: '内科系统月度费用定额',
    active: true
  },
  {
    id: 'dept_002',
    type: 'department',
    code: '外科系统',
    name: '外科系统',
    period: 'quarter',
    limitValue: 1800000,
    unit: '元',
    description: '外科系统季度费用定额',
    active: true
  }
];

exports.departmentRecords = [
  {
    id: 'S001',
    department: '内科系统',
    departmentName: '心血管内科',
    doctorId: 'D001',
    doctorName: '张医生',
    patientId: 'P001',
    drgCode: 'I21',
    drgName: '急性心肌梗死',
    settlementDate: '2025-01-05',
    totalAmount: 25000,
    drugAmount: 7500,
    materialAmount: 3000,
    checkAmount: 8000,
    surgeryAmount: 5000,
    otherAmount: 1500,
    医保报销金额: 20000,
    selfPayAmount: 5000,
    diagnosis: '急性心肌梗死',
    items: ['冠状动脉造影', '支架植入术']
  }
];
