const XLSX = require('xlsx');

const wb = XLSX.readFile('C:/Users/Administrator/Desktop/服务家技能组映射关系0610.xlsx');

// ========== Helper ==========
function kv(arr) {
  const m = {};
  arr.forEach(([k, v]) => { if (k) m[k] = v; });
  return m;
}

// ========== 1. Sheet2: 意图 → 技能组 (most direct) ==========
console.log('='.repeat(70));
console.log('【Sheet2】意图 → 转人工技能组 映射表');
console.log('='.repeat(70));
const s2 = XLSX.utils.sheet_to_json(wb.Sheets['Sheet2'], { header: 1 });
const intentMap = {};
s2.slice(1).forEach(row => {
  const no = row[0], intent = row[1], sg = row[2];
  if (!intent || !sg) return;
  if (!intentMap[sg]) intentMap[sg] = [];
  intentMap[sg].push(intent);
});

const sgList = Object.entries(intentMap).sort((a, b) => a[0].localeCompare(b[0]));
sgList.forEach(([sg, intents]) => {
  console.log(`  技能组【${sg}】→ ${intents.length}个意图: ${intents.join(', ')}`);
});
console.log(`\n  共 ${sgList.length} 个技能组，${s2.length - 1} 条映射`);

// ========== 2. 统一 sheet: 店铺维度映射 (most comprehensive) ==========
console.log('\n' + '='.repeat(70));
console.log('【统一】店铺维度 技能组映射');
console.log('='.repeat(70));
const ty = XLSX.utils.sheet_to_json(wb.Sheets['统一'], { header: 1 });
// Parse header structure
const hdr3 = ty[3]; // skill group names/IDs row
// The structure repeats: 售后 columns, 售前 columns for each store
// 自营店-1000089641: cols 6-11 (售后:6-9, 售前:10-11)
// 安装旗舰店-10115876: cols 12-17 (售后:12-15, 售前:16-17)
// 维修旗舰店-20355021: cols 18-23
// 京至店-1000372406: cols 24-29
// JD service-1000088467: cols 31-34 (售后:31-32, 售前:33-34)

// Actually, the header structure:
// Row 1: store names (merged cells)
// Row 2: 售后/售前 labels
// Row 3: 技能组ID/技能组名称/目标服务商ID/技能组ID/技能组名称 for each store
// Row 4+: data

// Let me manually extract from row 3 and 4+
const storeDefs = [
  { name: '自营店-1000089641', colStart: 6 },
  { name: '安装旗舰店-10115876', colStart: 11 },
  { name: '维修旗舰店-20355021', colStart: 16 },
  { name: '京至店-1000372406', colStart: 21 },
  { name: 'JD service-1000088467', colStart: 29 },
];

// Collect all skill group mappings
const storeMap = {};

storeDefs.forEach(store => {
  // For each store: 售后 ID, Name, vendorID, preID, 售前 ID, Name
  // Based on row 3 pattern:
  // 售后: 技能组ID(col), 技能组名称(col+1), 目标服务商ID(col+2), 技能组ID(col+3)
  // 售前: 技能组ID(col+4), 技能组名称(col+5)
  const afterCols = { id: store.colStart, name: store.colStart + 1, vendorId: store.colStart + 2, preId: store.colStart + 3 };
  const preCols = { id: store.colStart + 4, name: store.colStart + 5 };

  ty.slice(3).forEach(row => {
    const sku = (row[0] || '').toString().trim();
    const cat = (row[1] || '').toString().trim();
    const keyword = (row[2] || '').toString().trim();
    const pinlei = (row[3] || '').toString().trim();
    if (!sku && !cat && !keyword && !pinlei) return;

    // 售后
    const afterId = row[afterCols.id];
    const afterName = row[afterCols.name];
    if (afterId && afterName) {
      const key = `${afterId}|${afterName}`;
      if (!storeMap[key]) storeMap[key] = { id: afterId, name: afterName, stores: [], type: '售后' };
      storeMap[key].stores.push(store.name);
    }

    // 售前
    const preId = row[preCols.id];
    const preName = row[preCols.name];
    if (preId && preName) {
      const key = `${preId}|${preName}`;
      if (!storeMap[key]) storeMap[key] = { id: preId, name: preName, stores: [], type: '售前' };
      storeMap[key].stores.push(store.name);
    }
  });
});

console.log('\n技能组 \t| 类型 | 对应店铺');
console.log('-'.repeat(60));
Object.values(storeMap).sort((a,b) => String(a.name||'').localeCompare(String(b.name||''))).forEach(sg => {
  const uniqStores = [...new Set(sg.stores)];
  console.log(`  ${sg.name} (ID:${sg.id}) | ${sg.type} | ${uniqStores.join(', ')}`);
});

// ========== 3. 最新-服务家（无服务单）V1.1-1117 ==========
console.log('\n' + '='.repeat(70));
console.log('【最新-服务家（无服务单）V1.1-1117】意图→技能组');
console.log('='.repeat(70));
const v1117 = XLSX.utils.sheet_to_json(wb.Sheets['最新-服务家（无服务单）V1.1-1117'], { header: 1 });
const v1117Map = {};
v1117.slice(1).forEach(row => {
  const no = row[0], scene = row[1], intent = row[2], clear = row[3], sgId = row[4], sgName = row[5];
  if (!intent) return;
  if (!sgId && !sgName) {
    if (!v1117Map['__NO_MATCH__']) v1117Map['__NO_MATCH__'] = [];
    v1117Map['__NO_MATCH__'].push({ intent, scene, reason: row[6] || '无技能组' });
    return;
  }
  const key = `${sgId}|${sgName}`;
  if (!v1117Map[key]) v1117Map[key] = [];
  v1117Map[key].push({ intent, scene });
});

const v1117Entries = Object.entries(v1117Map);
console.log(`\n  共 ${v1117Entries.length} 个分组\n`);
v1117Entries.forEach(([key, items]) => {
  if (key === '__NO_MATCH__') {
    console.log(`  ❌ 匹配不到技能组 (${items.length}条):`);
    items.forEach(it => console.log(`     - [${it.scene}] ${it.intent} → ${it.reason}`));
  } else {
    const [id, name] = key.split('|');
    console.log(`  ✅ ${name} (ID:${id}) → ${items.length}个意图:`);
    items.forEach(it => console.log(`     - [${it.scene}] ${it.intent}`));
  }
});

// ========== 4. 服务家（有服务单）转人工V1.1 ==========
console.log('\n' + '='.repeat(70));
console.log('【服务家（有服务单）转人工V1.1】服务单品类→技能组');
console.log('='.repeat(70));
const yv11 = XLSX.utils.sheet_to_json(wb.Sheets['服务家（有服务单）转人工V1.1'], { header: 1 });
const yv11Map = {};
yv11.slice(1).forEach(row => {
  const rule = row[0], cat = row[1], sgId = row[2], sgName = row[3], pinlei = row[4];
  if (!cat) return;
  if (!sgId && !sgName) {
    if (!yv11Map['__NO_MATCH__']) yv11Map['__NO_MATCH__'] = [];
    yv11Map['__NO_MATCH__'].push({ cat, pinlei });
    return;
  }
  const key = `${sgId}|${sgName}`;
  if (!yv11Map[key]) yv11Map[key] = [];
  yv11Map[key].push({ cat, pinlei });
});

const yv11Entries = Object.entries(yv11Map);
console.log(`\n  共 ${yv11Entries.length} 个分组\n`);
yv11Entries.forEach(([key, items]) => {
  if (key === '__NO_MATCH__') {
    console.log(`  ❌ 匹配不到技能组 (${items.length}条):`);
    items.forEach(it => console.log(`     - ${it.cat?.substring(0,60)} → ${it.pinlei}`));
  } else {
    const [id, name] = key.split('|');
    console.log(`  ✅ ${name} (ID:${id}) → ${items.length}个品类:`);
    items.forEach(it => console.log(`     - ${it.pinlei}`));
  }
});

// ========== 5. Comprehensive Summary ==========
console.log('\n' + '='.repeat(70));
console.log('📊 【总结】所有技能组汇总');
console.log('='.repeat(70));

// Collect all unique skill groups from all sheets
const allSGs = {}; // key: ID|Name → { id, name, sources: [], types: [] }

// From Sheet2
Object.entries(intentMap).forEach(([sg, intents]) => {
  // Sheet2 only has names, no IDs
  const key = `|${sg}`;
  if (!allSGs[key]) allSGs[key] = { id: '', name: sg, sources: ['Sheet2'], count: 0, intents: [] };
  allSGs[key].intents.push(...intents);
  allSGs[key].count += intents.length;
});

// From 统一
Object.values(storeMap).forEach(sg => {
  const key = `${sg.id}|${sg.name}`;
  if (!allSGs[key]) allSGs[key] = { id: sg.id, name: sg.name, sources: ['统一'], count: 0, intents: [], stores: [] };
  allSGs[key].sources.push('统一');
  allSGs[key].stores = [...new Set(sg.stores)];
  allSGs[key].type = sg.type;
});

// From v1.1.1-1117
Object.entries(v1117Map).forEach(([key, items]) => {
  if (key === '__NO_MATCH__') return;
  const [id, name] = key.split('|');
  const k = `${id}|${name}`;
  if (!allSGs[k]) allSGs[k] = { id, name, sources: ['V1.1-1117'], count: 0, intents: [] };
  allSGs[k].sources.push('V1.1-1117');
  allSGs[k].count += items.length;
  allSGs[k].intents.push(...items.map(it => `[${it.scene}]${it.intent}`));
});

// From 有服务单V1.1
Object.entries(yv11Map).forEach(([key, items]) => {
  if (key === '__NO_MATCH__') return;
  const [id, name] = key.split('|');
  const k = `${id}|${name}`;
  if (!allSGs[k]) allSGs[k] = { id, name, sources: ['有服务单V1.1'], count: 0, intents: [] };
  allSGs[k].sources.push('有服务单V1.1');
  allSGs[k].count += items.length;
});

console.log('\n技能组名称'.padEnd(22) + 'ID'.padEnd(14) + '条数'.padEnd(6) + '来源');
console.log('-'.repeat(70));

const sorted = Object.values(allSGs).sort((a, b) => {
  return String(a.name||'').localeCompare(String(b.name||''));
});

let totalWithId = 0, totalNoId = 0;
sorted.forEach(sg => {
  const srcs = [...new Set(sg.sources)].join(', ');
  const nm = String(sg.name || '(从Sheet2)').padEnd(20);
  const id = String(sg.id || '—').padEnd(12);
  console.log(`  ${nm} ${id} ${String(sg.count).padEnd(6)} ${srcs}`);
  if (sg.id) totalWithId++; else totalNoId++;
});

console.log(`\n  含ID技能组: ${totalWithId} 个`);
console.log(`  仅名称无ID: ${totalNoId} 个`);
console.log(`  总计: ${sorted.length} 个`);

// No-match summary
if (v1117Map['__NO_MATCH__']) {
  console.log(`\n  ⚠ 匹配不到技能组的意图(V1.1-1117): ${v1117Map['__NO_MATCH__'].length} 条`);
}
if (yv11Map['__NO_MATCH__']) {
  console.log(`  ⚠ 匹配不到技能组的品类(有服务单V1.1): ${yv11Map['__NO_MATCH__'].length} 条`);
}
