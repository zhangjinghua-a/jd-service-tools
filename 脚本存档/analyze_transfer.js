const XLSX = require('xlsx');

// ===== 1. 读取传输数据 =====
const wbTrans = XLSX.readFile('C:/Users/Administrator/Desktop/技能组传输.xlsx');
const raw = XLSX.utils.sheet_to_json(wbTrans.Sheets['技能组传输'], { header: 1 });
const header = raw[0];
console.log('传输数据总行数:', raw.length - 1);

// ===== 2. 从映射文件构建技能组ID→名称的查找表 =====
const wbMap = XLSX.readFile('C:/Users/Administrator/Desktop/服务家技能组映射关系0610.xlsx');
const sgIdToName = {};

// From all sheets that have skill group ID + name
// Sheet: 最新-服务家（无服务单）V1.1-1117
const v1117 = XLSX.utils.sheet_to_json(wbMap.Sheets['最新-服务家（无服务单）V1.1-1117'], { header: 1 });
v1117.slice(1).forEach(r => { if (r[4] && r[5]) sgIdToName[String(r[4])] = String(r[5]); });

// 服务家（有服务单）转人工V1.1
const yv11 = XLSX.utils.sheet_to_json(wbMap.Sheets['服务家（有服务单）转人工V1.1'], { header: 1 });
yv11.slice(1).forEach(r => { if (r[2] && r[3]) sgIdToName[String(r[2])] = String(r[3]); });

// 服务家（无服务单）V1.0
const v10 = XLSX.utils.sheet_to_json(wbMap.Sheets['服务家（无服务单）V1.0'], { header: 1 });
v10.slice(1).forEach(r => { if (r[6] && r[7]) sgIdToName[String(r[6])] = String(r[7]); });

// 统一 sheet - parse more carefully
const ty = XLSX.utils.sheet_to_json(wbMap.Sheets['统一'], { header: 1 });
ty.slice(3).forEach(r => {
  // Store 1: cols 6-11 (售后:6-9, 售前:10-11)
  if (r[6] && r[7]) sgIdToName[String(r[6])] = String(r[7]);
  if (r[9] && r[10]) sgIdToName[String(r[9])] = String(r[10]);
  // Store 2: cols 11-17
  if (r[11] && r[12]) sgIdToName[String(r[11])] = String(r[12]);
  if (r[15] && r[16]) sgIdToName[String(r[15])] = String(r[16]);
  // Store 3: cols 16-23
  if (r[16] && r[17]) sgIdToName[String(r[16])] = String(r[17]);
  if (r[21] && r[22]) sgIdToName[String(r[21])] = String(r[22]);
  // Store 4: cols 21-29
  if (r[21] && r[22]) sgIdToName[String(r[21])] = String(r[22]);
  if (r[26] && r[27]) sgIdToName[String(r[26])] = String(r[27]);
  // Store 5: cols 29-34
  if (r[31] && r[32]) sgIdToName[String(r[31])] = String(r[32]);
  if (r[33] && r[34]) sgIdToName[String(r[33])] = String(r[34]);
});

// 售后-京东洗衣旗舰店-零售 & 售前 sheets
const afterLaundry = XLSX.utils.sheet_to_json(wbMap.Sheets['售后-京东洗衣旗舰店-零售'], { header: 1 });
afterLaundry.slice(2).forEach(r => { if (r[6] && r[7]) sgIdToName[String(r[6])] = String(r[7]); });

const preLaundry = XLSX.utils.sheet_to_json(wbMap.Sheets['售前-京东洗衣旗舰店 -零售'], { header: 1 });
preLaundry.slice(2).forEach(r => { if (r[6] && r[7]) sgIdToName[String(r[6])] = String(r[7]); });

// 最新-服务家（无服务单）V1.0-1115 (2) - has complex structure
const v1115 = XLSX.utils.sheet_to_json(wbMap.Sheets['最新-服务家（无服务单）V1.0-1115 (2)'], { header: 1 });
v1115.slice(2).forEach(r => {
  // Multiple skill group columns per row
  if (r[4] && r[11]) sgIdToName[String(r[4])] = String(r[11]);
  if (r[6] && r[11]) sgIdToName[String(r[6])] = String(r[11]);
  if (r[8] && r[11]) sgIdToName[String(r[8])] = String(r[11]);
});

// Sheet2
const s2 = XLSX.utils.sheet_to_json(wbMap.Sheets['Sheet2'], { header: 1 });
s2.slice(1).forEach(r => { if (r[2]) sgIdToName[String(r[2])] = r[2]; }); // jdfw3c etc self-map

// 售-京东洗衣旗舰店 sheets
const saleSheets = ['售-京东洗衣旗舰店 -零售 (3)', '售前-京东洗衣旗舰店 -零售 (2)'];
saleSheets.forEach(sn => {
  if (!wbMap.Sheets[sn]) return;
  const data = XLSX.utils.sheet_to_json(wbMap.Sheets[sn], { header: 1 });
  data.slice(2).forEach(r => {
    if (r[2] && r[0]) sgIdToName[String(r[2])] = String(r[0]);
    if (r[4] && r[0]) sgIdToName[String(r[4])] = String(r[0]);
  });
});

console.log('技能组ID→名称映射数:', Object.keys(sgIdToName).length);

// ===== 3. vender_id → 店铺名称映射 =====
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

// ===== 4. 解析传输数据 =====
// Cols: dt, session_id, 转人工会话ID, 咨询的技能组ID, 转入的技能组ID, 承接技能组ID, entry, 应答导航, 核心意图, 核心子意图, 是否纯机, vender_id, 售前售后

let totalRows = 0;
let noTransfer = 0; // 转人工会话ID为空 → 未转人工

// Counters for each column
const consultCount = {}; // {sgId: {count, vendors: {}, presale: {}, intents: {}, subintents: {}}}
const transferInCount = {};
const receiveCount = {};

raw.slice(1).forEach(row => {
  const sessionId = row[1];
  const transferSessionId = row[2];
  const consultSgId = row[3];
  const transferInSgId = row[4];
  const receiveSgId = row[5];
  const vendorId = row[11];
  const presale = row[12];
  const intent = row[8];
  const subintent = row[9];
  const isPureMachine = row[10];

  if (!sessionId) return; // skip empty rows
  totalRows++;

  // If all three skill group IDs are empty → no transfer, skip
  const hasConsult = consultSgId != null && String(consultSgId).trim() !== '';
  const hasTransferIn = transferInSgId != null && String(transferInSgId).trim() !== '';
  const hasReceive = receiveSgId != null && String(receiveSgId).trim() !== '';

  if (!transferSessionId && !hasConsult && !hasTransferIn && !hasReceive) {
    noTransfer++;
    return; // 未转人工，忽略
  }

  function addCount(map, sgId) {
    if (sgId == null || String(sgId).trim() === '') return;
    const key = String(sgId).trim();
    if (!map[key]) map[key] = { count: 0, vendors: {}, presales: {}, intents: {}, subintents: {} };
    map[key].count++;
    if (vendorId) {
      const vk = String(vendorId).trim();
      map[key].vendors[vk] = (map[key].vendors[vk] || 0) + 1;
    }
    if (presale) {
      const pk = String(presale).trim();
      map[key].presales[pk] = (map[key].presales[pk] || 0) + 1;
    }
    if (intent) {
      const ik = String(intent).trim();
      map[key].intents[ik] = (map[key].intents[ik] || 0) + 1;
    }
    if (subintent) {
      const sk = String(subintent).trim();
      map[key].subintents[sk] = (map[key].subintents[sk] || 0) + 1;
    }
  }

  addCount(consultCount, consultSgId);
  addCount(transferInCount, transferInSgId);
  addCount(receiveCount, receiveSgId);
});

// ===== 5. Output =====
function printSummary(title, countMap) {
  console.log('\n' + '='.repeat(80));
  console.log('【' + title + '】');
  console.log('='.repeat(80));

  const sorted = Object.entries(countMap).sort((a, b) => b[1].count - a[1].count);
  let total = 0;

  sorted.forEach(([sgId, data]) => {
    total += data.count;
    const name = sgIdToName[sgId] || '(未匹配名称)';
    const vendorStr = Object.entries(data.vendors).sort((a,b) => b[1]-a[1]).map(([v,c]) => `${vendorMap[v]||v}(${c})`).join(', ');
    const presaleStr = Object.entries(data.presales).sort((a,b) => b[1]-a[1]).map(([p,c]) => `${p||'未知'}(${c})`).join(', ');
    const topIntents = Object.entries(data.intents).sort((a,b) => b[1]-a[1]).slice(0,5).map(([i,c]) => `${i}(${c})`).join(', ');

    console.log(`\n  ID:${sgId} | ${name} | 共 ${data.count} 条`);
    console.log(`    店铺: ${vendorStr || '无'}`);
    console.log(`    售前/售后: ${presaleStr || '无'}`);
    console.log(`    核心意图(Top5): ${topIntents || '无'}`);
  });

  console.log(`\n  📊 合计: ${sorted.length} 个技能组, ${total} 条会话`);
}

printSummary('咨询的技能组ID (咨询技能组)', consultCount);
printSummary('转入的技能组ID (转入技能组)', transferInCount);
printSummary('承接技能组ID (承接技能组)', receiveCount);

// ===== 6. No-match summary =====
console.log('\n' + '='.repeat(80));
console.log('【汇总统计】');
console.log('='.repeat(80));
console.log(`  总session数: ${totalRows}`);
console.log(`  未转人工(三个技能组全空): ${noTransfer} 条 → 已忽略`);
console.log(`  咨询技能组: ${Object.keys(consultCount).length} 个, ${Object.values(consultCount).reduce((s,v)=>s+v.count,0)} 条`);
console.log(`  转入技能组: ${Object.keys(transferInCount).length} 个, ${Object.values(transferInCount).reduce((s,v)=>s+v.count,0)} 条`);
console.log(`  承接技能组: ${Object.keys(receiveCount).length} 个, ${Object.values(receiveCount).reduce((s,v)=>s+v.count,0)} 条`);

// Find IDs without name mapping
['咨询'].forEach((label, idx) => {
  const maps = [consultCount, transferInCount, receiveCount];
  const labels = ['咨询技能组', '转入技能组', '承接技能组'];
  const map = maps[idx];
  const unmapped = Object.keys(map).filter(id => !sgIdToName[id]);
  if (unmapped.length > 0) {
    console.log(`\n  ⚠ ${labels[idx]}中匹配不到名称的ID (${unmapped.length}个):`);
    unmapped.forEach(id => {
      console.log(`     ID:${id} → ${map[id].count} 条`);
    });
  }
});
