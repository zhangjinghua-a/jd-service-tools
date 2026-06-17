const XLSX = require('xlsx');

// ===== 1. 读取 统一 sheet 构建查找表 =====
const wbMap = XLSX.readFile('C:/Users/Administrator/Desktop/服务家技能组映射关系0610.xlsx');
const tyData = XLSX.utils.sheet_to_json(wbMap.Sheets['统一'], { header: 1 });

// Store definitions: {name, venderId, colSpan: [start, end], row4中售后/售前位置}
// From row 4: 售后@6,12,18,24,31 / 售前@10,15,21,27,34
const storeDefs = [
  { name: '自营店', venderId: '1000089641', span: [6, 11], afterCol: 6, preCol: 10, labelRow: 1 },
  { name: '安装旗舰店', venderId: '10115876', span: [12, 17], afterCol: 12, preCol: 15, labelRow: 1 },
  { name: '维修旗舰店', venderId: '20355021', span: [18, 23], afterCol: 18, preCol: 21, labelRow: 1 },
  { name: '京至店', venderId: '1000372406', span: [24, 29], afterCol: 24, preCol: 27, labelRow: 1 },
  { name: 'JD service', venderId: '1000088467', span: [31, 36], afterCol: 31, preCol: 34, labelRow: 1 },
];

// Build lookup: key = venderId|skillGroupId → {品类D, 服务类型E, store, 售前/售后}
const sgLookup = {};

// Forward-fill merged cells (cols A-E)
let lastA = '', lastB = '', lastC = '', lastD = '', lastE = '';

tyData.slice(3).forEach(row => {  // data starts at row 4 (index 3)
  if (!row) return;

  // Forward-fill for merged cells
  if (row[0] && String(row[0]).trim()) lastA = String(row[0]).trim();
  else row[0] = lastA;
  if (row[1] && String(row[1]).trim()) lastB = String(row[1]).trim();
  else row[1] = lastB;
  if (row[2] != null && String(row[2]).trim()) lastC = String(row[2]).trim();
  else row[2] = lastC;
  if (row[3] != null && String(row[3]).trim()) lastD = String(row[3]).trim();
  else row[3] = lastD;
  if (row[4] != null && String(row[4]).trim()) lastE = String(row[4]).trim();
  else row[4] = lastE;

  // Skip sub-header rows: rows where store columns contain header text not IDs
  const isHeaderRow =
    String(row[0] || '') === '规则' ||
    String(row[0] || '') === '识别逻辑' ||
    String(row[6] || '') === '技能组ID' ||
    String(row[6] || '') === '客服管家后台';
  if (isHeaderRow) return;

  const categoryD = String(row[3] || '').trim();
  const serviceTypeE = String(row[4] || '').trim();

  if (!categoryD && !serviceTypeE) return;

  storeDefs.forEach(store => {
    const [start, end] = store.span;
    for (let c = start; c <= end; c++) {
      const val = row[c];
      if (val == null || String(val).trim() === '') continue;
      const sgId = String(val).trim();
      // Determine 售后/售前 based on position
      const isPre = (c >= store.preCol && c <= end);
      const isAfter = (c >= start && c < store.preCol);
      const psType = isPre ? '售前' : (isAfter ? '售后' : '');

      // Official columns (客服管家后台): G=6, L=11, M=12, P=15, S=18, V=21, Y=24, AB=27, AF=31, AI=34
      const officialCols = new Set([6, 11, 12, 15, 18, 21, 24, 27, 31, 34]);
      const isOfficial = officialCols.has(c);

      const key = `${store.venderId}|${sgId}`;
      if (!sgLookup[key]) {
        sgLookup[key] = {
          sgId,
          storeName: store.name,
          venderId: store.venderId,
          categoryD,
          serviceTypeE,
          psType,
          isOfficial,
          matchedCol: c,
        };
      }
      // Also add global key (without vender) for fallback
      const globalKey = `*|${sgId}`;
      if (!sgLookup[globalKey]) {
        sgLookup[globalKey] = {
          sgId,
          storeName: store.name,
          venderId: store.venderId,
          categoryD,
          serviceTypeE,
          psType,
          isOfficial,
          matchedCol: c,
        };
      }
    }
  });
});

console.log('统一sheet 技能组查找条目:', Object.keys(sgLookup).filter(k => k.startsWith('1')).length);

// ===== 2. 读取 技能组传输 =====
const wbTrans = XLSX.readFile('C:/Users/Administrator/Desktop/技能组传输.xlsx');
const raw = XLSX.utils.sheet_to_json(wbTrans.Sheets['技能组传输'], { header: 1 });

// ===== 3. 匹配函数 =====
function matchSg(sgId, vendorId) {
  if (!sgId || String(sgId).trim() === '') return null;
  const sid = String(sgId).trim();
  const vid = vendorId ? String(vendorId).trim() : '';

  // First try: venderId + sgId
  if (vid) {
    const key = `${vid}|${sid}`;
    if (sgLookup[key]) return sgLookup[key];
  }
  // Fallback: global match
  const globalKey = `*|${sid}`;
  if (sgLookup[globalKey]) return sgLookup[globalKey];

  return null; // not matched
}

// ===== 4. 构建三张表 =====
const consultRows = [];
const transferInRows = [];
const receiveRows = [];

let totalSessions = 0;
let noTransfer = 0;

// Match stats
const consultUnmatched = {};
const transferInUnmatched = {};
const receiveUnmatched = {};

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
  const dt = row[0];

  const hasConsult = consultSgId != null && String(consultSgId).trim() !== '';
  const hasTransferIn = transferInSgId != null && String(transferInSgId).trim() !== '';
  const hasReceive = receiveSgId != null && String(receiveSgId).trim() !== '';

  if (!transferSessionId && !hasConsult && !hasTransferIn && !hasReceive) {
    noTransfer++;
    return;
  }

  const baseRow = [
    dt,
    sessionId,
    transferSessionId || '',
    entry || '',
    navType || '',
    isMachine || '',
    intent || '',
    subintent || '',
    vendorId || '',
    presale || '',
  ];

  function buildRow(sgId, match) {
    if (!match) {
      return [
        String(sgId).trim(),
        '未匹配', '未匹配', '未匹配', '未匹配', '', // store, catD, catE, psType, 备注
        ...baseRow,
      ];
    }
    const remark = match.isOfficial ? '' : '人工环节(转接环节列匹配)';
    return [
      String(sgId).trim(),
      match.storeName,
      match.categoryD,
      match.serviceTypeE,
      match.psType,
      remark,
      ...baseRow,
    ];
  }

  if (hasConsult) {
    const m = matchSg(consultSgId, vendorId);
    if (!m) {
      const k = String(consultSgId).trim();
      consultUnmatched[k] = (consultUnmatched[k] || 0) + 1;
    }
    consultRows.push(buildRow(consultSgId, m));
  }

  if (hasTransferIn) {
    const m = matchSg(transferInSgId, vendorId);
    if (!m) {
      const k = String(transferInSgId).trim();
      transferInUnmatched[k] = (transferInUnmatched[k] || 0) + 1;
    }
    transferInRows.push(buildRow(transferInSgId, m));
  }

  if (hasReceive) {
    const m = matchSg(receiveSgId, vendorId);
    if (!m) {
      const k = String(receiveSgId).trim();
      receiveUnmatched[k] = (receiveUnmatched[k] || 0) + 1;
    }
    receiveRows.push(buildRow(receiveSgId, m));
  }
});

// ===== 5. 生成 Excel =====
const headerRow = ['技能组ID', '店铺', '品类(D列)', '服务类型(E列)', '售前/售后', '备注', 'dt', 'session_id', '转人工会话ID', 'entry', '应答导航', '是否纯机', '核心意图', '核心子意图', 'vender_id', '售前售后(原始)'];

const wb = XLSX.utils.book_new();

const ws1 = XLSX.utils.aoa_to_sheet([headerRow, ...consultRows]);
XLSX.utils.book_append_sheet(wb, ws1, '咨询技能组');

const ws2 = XLSX.utils.aoa_to_sheet([headerRow, ...transferInRows]);
XLSX.utils.book_append_sheet(wb, ws2, '转入技能组');

const ws3 = XLSX.utils.aoa_to_sheet([headerRow, ...receiveRows]);
XLSX.utils.book_append_sheet(wb, ws3, '承接技能组');

// ===== 6. 汇总统计 Sheet =====
function unmatchedSummary(unmatchedMap, label) {
  const rows = [[label + ' - 未匹配技能组ID', '条数']];
  const sorted = Object.entries(unmatchedMap).sort((a, b) => b[1] - a[1]);
  sorted.forEach(([id, count]) => rows.push([id, count]));
  rows.push(['合计未匹配', sorted.reduce((s, [, c]) => s + c, 0)]);
  rows.push([]);
  return rows;
}

const summaryRows = [
  ['指标', '数量'],
  ['总会话数', totalSessions],
  ['未转人工(忽略)', noTransfer],
  ['', ''],
  ['咨询技能组(条)', consultRows.length],
  ['咨询技能组(种类)', new Set(consultRows.map(r => r[0])).size],
  ['咨询-已匹配', consultRows.filter(r => r[2] !== '未匹配').length],
  ['咨询-未匹配', consultRows.filter(r => r[2] === '未匹配').length],
  ['', ''],
  ['转入技能组(条)', transferInRows.length],
  ['转入技能组(种类)', new Set(transferInRows.map(r => r[0])).size],
  ['转入-已匹配', transferInRows.filter(r => r[2] !== '未匹配').length],
  ['转入-未匹配', transferInRows.filter(r => r[2] === '未匹配').length],
  ['', ''],
  ['承接技能组(条)', receiveRows.length],
  ['承接技能组(种类)', new Set(receiveRows.map(r => r[0])).size],
  ['承接-已匹配', receiveRows.filter(r => r[2] !== '未匹配').length],
  ['承接-未匹配', receiveRows.filter(r => r[2] === '未匹配').length],
  ['', ''],
  ...unmatchedSummary(consultUnmatched, '咨询'),
  ...unmatchedSummary(transferInUnmatched, '转入'),
  ...unmatchedSummary(receiveUnmatched, '承接'),
];

const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
XLSX.utils.book_append_sheet(wb, wsSummary, '汇总统计');

// ===== 7. 技能组汇总透视 Sheet =====
function pivotSheet(rows, label) {
  const pivot = {};
  rows.forEach(r => {
    const key = `${r[0]}|${r[1]}|${r[2]}|${r[3]}|${r[4]}|${r[5]}`;
    if (!pivot[key]) pivot[key] = { sgId: r[0], store: r[1], catD: r[2], catE: r[3], psType: r[4], remark: r[5], count: 0, intents: {} };
    pivot[key].count++;
    const intent = r[11] || '(空)';
    pivot[key].intents[intent] = (pivot[key].intents[intent] || 0) + 1;
  });

  const pivotRows = [['技能组ID', '店铺', '品类(D列)', '服务类型(E列)', '售前/售后', '备注', '条数', 'Top意图']];
  Object.values(pivot).sort((a, b) => b.count - a.count).forEach(p => {
    const topIntents = Object.entries(p.intents).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([i, c]) => `${i}(${c})`).join('; ');
    pivotRows.push([p.sgId, p.store, p.catD, p.catE, p.psType, p.remark, p.count, topIntents]);
  });
  return pivotRows;
}

const wsConsultPivot = XLSX.utils.aoa_to_sheet(pivotSheet(consultRows, '咨询'));
XLSX.utils.book_append_sheet(wb, wsConsultPivot, '咨询-技能组汇总');

const wsTransferPivot = XLSX.utils.aoa_to_sheet(pivotSheet(transferInRows, '转入'));
XLSX.utils.book_append_sheet(wb, wsTransferPivot, '转入-技能组汇总');

const wsReceivePivot = XLSX.utils.aoa_to_sheet(pivotSheet(receiveRows, '承接'));
XLSX.utils.book_append_sheet(wb, wsReceivePivot, '承接-技能组汇总');

const outPath = 'C:/Users/Administrator/Desktop/技能组传输_明细分析_v2.xlsx';
try {
  XLSX.writeFile(wb, outPath);
} catch(e) {
  // If locked, save with timestamp
  const altPath = 'C:/Users/Administrator/Desktop/技能组传输_明细分析_v3.xlsx';
  XLSX.writeFile(wb, altPath);
  console.log('⚠ v2被占用，已保存到: ' + altPath);
  process.exit(0);
}
console.log('✅ 已生成: ' + outPath);
console.log('   Sheet1 咨询技能组明细:', consultRows.length, '条');
console.log('   Sheet2 转入技能组明细:', transferInRows.length, '条');
console.log('   Sheet3 承接技能组明细:', receiveRows.length, '条');
console.log('   Sheet4 汇总统计');
console.log('   Sheet5 咨询-技能组汇总');
console.log('   Sheet6 转入-技能组汇总');
console.log('   Sheet7 承接-技能组汇总');

// Quick stats
console.log('\n📊 匹配率:');
console.log('  咨询:', consultRows.filter(r => r[2] !== '未匹配').length, '/', consultRows.length,
  '(' + (consultRows.filter(r => r[2] !== '未匹配').length / consultRows.length * 100).toFixed(1) + '%)');
console.log('  转入:', transferInRows.filter(r => r[2] !== '未匹配').length, '/', transferInRows.length,
  '(' + (transferInRows.filter(r => r[2] !== '未匹配').length / transferInRows.length * 100).toFixed(1) + '%)');
console.log('  承接:', receiveRows.filter(r => r[2] !== '未匹配').length, '/', receiveRows.length,
  '(' + (receiveRows.filter(r => r[2] !== '未匹配').length / receiveRows.length * 100).toFixed(1) + '%)');
