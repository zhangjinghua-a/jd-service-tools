const XLSX = require('xlsx');
const readline = require('readline');

// ===== 加载映射数据 =====
const wbMap = XLSX.readFile('C:/Users/Administrator/Desktop/服务家技能组映射关系0610.xlsx');
const tyData = XLSX.utils.sheet_to_json(wbMap.Sheets['统一'], { header: 1 });

const storeDefs = [
  { name: '自营店', venderId: '1000089641', span: [6, 11] },
  { name: '安装旗舰店', venderId: '10115876', span: [12, 17] },
  { name: '维修旗舰店', venderId: '20355021', span: [18, 23] },
  { name: '京至店', venderId: '1000372406', span: [24, 29] },
  { name: 'JD service', venderId: '1000088467', span: [31, 36] },
];

// Official columns: 客服管家后台
const officialCols = new Set([6, 11, 12, 15, 18, 21, 24, 27, 31, 34]);

// Column labels from row 2 (index 2) for reference
const colLabels = tyData[2] || []; // "识别逻辑","SKU商品目录",...,"客服管家后台",null,"转接环节",...

// Build lookup: {sgId} → [{store, catD, catE, psType, isOfficial, col, colLabel}]
const sgLookup = {};
let lastA = '', lastB = '', lastC = '', lastD = '', lastE = '';

tyData.slice(3).forEach(row => {
  if (!row) return;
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

  if (String(row[0] || '') === '规则' || String(row[0] || '') === '识别逻辑') return;
  if (String(row[6] || '') === '技能组ID' || String(row[6] || '') === '客服管家后台') return;
  if (!lastD && !lastE) return;

  storeDefs.forEach(store => {
    const [start, end] = store.span;
    for (let c = start; c <= end; c++) {
      const val = row[c];
      if (val == null || String(val).trim() === '') continue;
      const sgId = String(val).trim();
      if (!/^\d+$/.test(sgId)) continue; // skip non-numeric (names, not IDs)

      const isOfficial = officialCols.has(c);
      const colLabel = String(colLabels[c] || '').trim();
      const psType = c >= (store.span[0] + (store.name === '自营店' ? 4 : store.name === 'JD service' ? 3 : 3))
        ? '售前' : '售后';
      // Better psType detection: check col label and surrounding context
      let psType2 = '';
      // Row 1 (index 1) has 售后/售前 labels at specific positions
      const psLabels = tyData[1] || [];
      if (psLabels[c] === '售后') psType2 = '售后';
      else if (psLabels[c] === '售前') psType2 = '售前';
      // Fallback: check nearby columns
      if (!psType2) {
        for (let scan = c; scan >= start; scan--) {
          if (psLabels[scan] === '售后') { psType2 = '售后'; break; }
          if (psLabels[scan] === '售前') { psType2 = '售前'; break; }
        }
      }

      if (!sgLookup[sgId]) sgLookup[sgId] = [];
      // Avoid duplicates
      const dup = sgLookup[sgId].find(e => e.store === store.name && e.catD === lastD && e.isOfficial === isOfficial);
      if (!dup) {
        sgLookup[sgId].push({
          store: store.name,
          venderId: store.venderId,
          catD: lastD,
          catE: lastE,
          psType: psType2,
          isOfficial,
          col: c,
          colExcel: c < 26 ? String.fromCharCode(65 + c) : String.fromCharCode(65 + Math.floor(c/26) - 1) + String.fromCharCode(65 + (c % 26)),
          colLabel,
          skuCat: lastB,
        });
      }
    }
  });
});

console.log(`已加载 ${Object.keys(sgLookup).length} 个技能组映射\n`);

// ===== 查询函数 =====
function lookup(sgId) {
  const entries = sgLookup[sgId];
  if (!entries || entries.length === 0) {
    console.log(`\n❌ 技能组 ${sgId} 未在统一sheet中找到映射\n`);
    return;
  }

  console.log(`\n🔍 技能组 ${sgId} 映射结果 (${entries.length}条):`);
  console.log('─'.repeat(70));

  entries.forEach((e, i) => {
    const type = e.isOfficial
      ? '✅ 客服管家后台'
      : '⚠ 人工转接环节';
    const colLetter = e.colExcel || `col${e.col}`;
    console.log(`\n${i + 1}. ${type}`);
    console.log(`   店铺: ${e.store} (vender: ${e.venderId})`);
    console.log(`   品类: ${e.catD || '(空)'}`);
    console.log(`   服务: ${e.catE || '(空)'}`);
    console.log(`   售前/售后: ${e.psType || '(未识别)'}`);
    console.log(`   所在列: ${colLetter}列 | 列标签: ${e.colLabel || '(空)'}`);
    console.log(`   SKU目录: ${e.skuCat || '(空)'}`);
  });
  console.log('');
}

// ===== 交互式查询 =====
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

console.log('═══════════════════════════════════');
console.log('  京东服务 · 技能组查询工具');
console.log('═══════════════════════════════════');
console.log('  输入技能组ID查询，输入 q 退出');
console.log('  示例: 10378962  或  129779402');
console.log('');

function ask() {
  rl.question('请输入技能组ID > ', (input) => {
    const trimmed = input.trim();
    if (trimmed === 'q' || trimmed === 'quit' || trimmed === 'exit') {
      console.log('再见！');
      rl.close();
      return;
    }
    if (!trimmed) {
      ask();
      return;
    }
    lookup(trimmed);
    ask();
  });
}

// Support command-line arg too
const cliArg = process.argv[2];
if (cliArg && cliArg !== '--interactive') {
  lookup(cliArg);
  rl.close();
} else {
  ask();
}
