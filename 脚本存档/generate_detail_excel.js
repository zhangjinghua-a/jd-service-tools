const XLSX = require('xlsx');

// ===== 1. 读取传输数据 =====
const wbTrans = XLSX.readFile('C:/Users/Administrator/Desktop/技能组传输.xlsx');
const raw = XLSX.utils.sheet_to_json(wbTrans.Sheets['技能组传输'], { header: 1 });
const header = raw[0]; // ["dt","session_id","转人工会话ID","咨询的技能组ID","转入的技能组ID","承接技能组ID","entry","应答导航","核心意图","核心子意图","是否纯机","vender_id","售前售后"]

// ===== 2. 构建技能组ID→名称 映射 (所有来源) =====
const sgIdToName = {};
const wbMap = XLSX.readFile('C:/Users/Administrator/Desktop/服务家技能组映射关系0610.xlsx');

function addFromSheet(sheetName, idCol, nameCol, startRow) {
  if (!wbMap.Sheets[sheetName]) return;
  const data = XLSX.utils.sheet_to_json(wbMap.Sheets[sheetName], { header: 1 });
  for (let i = startRow || 1; i < data.length; i++) {
    const r = data[i];
    if (!r) continue;
    const id = r[idCol];
    const name = r[nameCol];
    if (id != null && String(id).trim() !== '' && name != null && String(name).trim() !== '') {
      sgIdToName[String(id).trim()] = String(name).trim();
    }
  }
}

// From all mapping sheets
addFromSheet('最新-服务家（无服务单）V1.1-1117', 4, 5, 1);
addFromSheet('最新-服务家（无服务单）V1.0-1115 (2)', 4, 11, 2);
addFromSheet('服务家（有服务单）转人工V1.1', 2, 3, 1);
addFromSheet('服务家（有服务单）转人工V1.0', 2, 3, 1);
addFromSheet('服务家（无服务单）V1.0', 6, 7, 1);

// 统一 sheet
const ty = XLSX.utils.sheet_to_json(wbMap.Sheets['统一'], { header: 1 });
ty.slice(3).forEach(r => {
  if (!r) return;
  const pairs = [[6,7],[9,10],[11,12],[15,16],[16,17],[21,22],[21,22],[26,27],[31,32],[33,34]];
  pairs.forEach(([i,n]) => {
    if (r[i] != null && r[n] != null && String(r[i]).trim() && String(r[n]).trim()) {
      sgIdToName[String(r[i]).trim()] = String(r[n]).trim();
    }
  });
});

// 售后-京东洗衣旗舰店-零售 / 售前-京东洗衣旗舰店 -零售
['售后-京东洗衣旗舰店-零售', '售前-京东洗衣旗舰店 -零售'].forEach(sn => {
  if (!wbMap.Sheets[sn]) return;
  const data = XLSX.utils.sheet_to_json(wbMap.Sheets[sn], { header: 1 });
  data.slice(2).forEach(r => {
    if (r && r[6] != null && r[7] != null && String(r[6]).trim() && String(r[7]).trim()) {
      sgIdToName[String(r[6]).trim()] = String(r[7]).trim();
    }
  });
});

// 售-x sheets
['售-京东洗衣旗舰店 -零售 (3)', '售前-京东洗衣旗舰店 -零售 (2)'].forEach(sn => {
  if (!wbMap.Sheets[sn]) return;
  const data = XLSX.utils.sheet_to_json(wbMap.Sheets[sn], { header: 1 });
  data.slice(2).forEach(r => {
    if (!r) return;
    if (r[2] != null && r[0] != null && String(r[2]).trim() && String(r[0]).trim()) {
      sgIdToName[String(r[2]).trim()] = String(r[0]).trim();
    }
    if (r[4] != null && r[0] != null && String(r[4]).trim() && String(r[0]).trim()) {
      sgIdToName[String(r[4]).trim()] = String(r[0]).trim();
    }
  });
});

// Sheet2: jdfw codes, self-map
const s2 = XLSX.utils.sheet_to_json(wbMap.Sheets['Sheet2'], { header: 1 });
s2.slice(1).forEach(r => { if (r && r[2]) sgIdToName[String(r[2]).trim()] = String(r[2]).trim(); });

// 服务单品类
addFromSheet('服务单品类', 0, 1, 1);

// 京东搬家旗舰店-物流
const bjMove = XLSX.utils.sheet_to_json(wbMap.Sheets['京东搬家旗舰店-物流'], { header: 1 });
bjMove.slice(2).forEach(r => { if (r && r[2] != null && r[0] != null) sgIdToName[String(r[2]).trim()] = String(r[0]).trim(); });

console.log('技能组ID→名称映射总数:', Object.keys(sgIdToName).length);

// ===== 3. vender_id → 店铺 =====
const vendorMap = {
  '1000089641': '自营店',
  '10115876': '安装旗舰店',
  '20355021': '维修旗舰店',
  '1000372406': '京至店',
  '1000088467': 'JD service',
  '19020321': '京东搬家旗舰店',
  '11680034': '京东洗衣旗舰店',
  '10': '物流',
  '1': 'pop/零售',
};

// ===== 4. 分类数据 =====
const consultRows = [];   // 咨询技能组
const transferInRows = []; // 转入技能组
const receiveRows = [];   // 承接技能组

let totalSessions = 0;
let noTransfer = 0;

raw.slice(1).forEach(row => {
  const sessionId = row[1];
  if (!sessionId) return;
  totalSessions++;

  const consultSgId = row[3];
  const transferInSgId = row[4];
  const receiveSgId = row[5];
  const vendorId = row[11];
  const presale = row[12];
  const intent = row[8];
  const subintent = row[9];
  const entry = row[6];
  const navType = row[7];
  const isMachine = row[10];
  const transferSessionId = row[2];

  const hasConsult = consultSgId != null && String(consultSgId).trim() !== '';
  const hasTransferIn = transferInSgId != null && String(transferInSgId).trim() !== '';
  const hasReceive = receiveSgId != null && String(receiveSgId).trim() !== '';

  if (!transferSessionId && !hasConsult && !hasTransferIn && !hasReceive) {
    noTransfer++;
    return;
  }

  const consultName = hasConsult ? (sgIdToName[String(consultSgId).trim()] || '未匹配') : '';
  const transferInName = hasTransferIn ? (sgIdToName[String(transferInSgId).trim()] || '未匹配') : '';
  const receiveName = hasReceive ? (sgIdToName[String(receiveSgId).trim()] || '未匹配') : '';
  const vendorName = vendorId ? (vendorMap[String(vendorId).trim()] || String(vendorId)) : '';

  const baseRow = [
    row[0],                          // dt
    sessionId,                       // session_id
    transferSessionId || '',         // 转人工会话ID
    entry || '',                     // entry
    navType || '',                   // 应答导航
    isMachine || '',                 // 是否纯机
    intent || '',                    // 核心意图
    subintent || '',                 // 核心子意图
    vendorName,                      // 店铺名称
    vendorId || '',                  // vender_id
    presale || '',                   // 售前售后
  ];

  if (hasConsult) {
    consultRows.push([
      String(consultSgId).trim(),    // 咨询的技能组ID
      consultName,                    // 技能组名称(匹配)
      ...baseRow,
    ]);
  }

  if (hasTransferIn) {
    transferInRows.push([
      String(transferInSgId).trim(), // 转入的技能组ID
      transferInName,                 // 技能组名称(匹配)
      ...baseRow,
    ]);
  }

  if (hasReceive) {
    receiveRows.push([
      String(receiveSgId).trim(),   // 承接技能组ID
      receiveName,                    // 技能组名称(匹配)
      ...baseRow,
    ]);
  }
});

// ===== 5. 生成 Excel =====
const consultHeader = ['咨询的技能组ID', '技能组名称(匹配)', 'dt', 'session_id', '转人工会话ID', 'entry', '应答导航', '是否纯机', '核心意图', '核心子意图', '店铺名称', 'vender_id', '售前售后'];
const transferInHeader = ['转入的技能组ID', '技能组名称(匹配)', 'dt', 'session_id', '转人工会话ID', 'entry', '应答导航', '是否纯机', '核心意图', '核心子意图', '店铺名称', 'vender_id', '售前售后'];
const receiveHeader = ['承接技能组ID', '技能组名称(匹配)', 'dt', 'session_id', '转人工会话ID', 'entry', '应答导航', '是否纯机', '核心意图', '核心子意图', '店铺名称', 'vender_id', '售前售后'];

const wb = XLSX.utils.book_new();

const ws1 = XLSX.utils.aoa_to_sheet([consultHeader, ...consultRows]);
XLSX.utils.book_append_sheet(wb, ws1, '咨询技能组');

const ws2 = XLSX.utils.aoa_to_sheet([transferInHeader, ...transferInRows]);
XLSX.utils.book_append_sheet(wb, ws2, '转入技能组');

const ws3 = XLSX.utils.aoa_to_sheet([receiveHeader, ...receiveRows]);
XLSX.utils.book_append_sheet(wb, ws3, '承接技能组');

// Summary sheet
const summaryRows = [
  ['指标', '数量'],
  ['总会话数', totalSessions],
  ['未转人工(忽略)', noTransfer],
  ['咨询技能组(条)', consultRows.length],
  ['咨询技能组(种类)', new Set(consultRows.map(r => r[0])).size],
  ['转入技能组(条)', transferInRows.length],
  ['转入技能组(种类)', new Set(transferInRows.map(r => r[0])).size],
  ['承接技能组(条)', receiveRows.length],
  ['承接技能组(种类)', new Set(receiveRows.map(r => r[0])).size],
  ['', ''],
  ['技能组ID→名称 映射总数', Object.keys(sgIdToName).length],
];
const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
XLSX.utils.book_append_sheet(wb, wsSummary, '汇总统计');

XLSX.writeFile(wb, 'C:/Users/Administrator/Desktop/技能组传输_明细分析.xlsx');
console.log('\n✅ 已生成: C:/Users/Administrator/Desktop/技能组传输_明细分析.xlsx');
console.log('   Sheet1 咨询技能组:', consultRows.length, '条');
console.log('   Sheet2 转入技能组:', transferInRows.length, '条');
console.log('   Sheet3 承接技能组:', receiveRows.length, '条');
console.log('   Sheet4 汇总统计');
