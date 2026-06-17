const fs = require('fs');
const iconv = require('iconv-lite');

const inputPath = 'C:\\Users\\Administrator\\Desktop\\语音咨询测试语料.csv';
const outputPath = 'C:\\Users\\Administrator\\Desktop\\语音咨询测试语料_过滤结果.csv';

// Read raw bytes
const raw = fs.readFileSync(inputPath);

// Decode GBK
const text = iconv.decode(raw, 'gbk');

// Split into lines
const lines = text.split(/\r?\n/).filter(l => l.trim());

// Parse CSV (handle quoted fields)
function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function isPureNumber(str) {
  return /^\d+$/.test(str.trim());
}

function isPureEnglish(str) {
  const t = str.trim();
  // Pure ASCII (letters + digits + common symbols), but not pure digits (already caught above)
  // Matches if the string contains only ASCII chars and has non-digit chars
  return /^[a-zA-Z\d\s\-\/\.\,\!\?\@\#\$\%\^\&\*\(\)\_\+\=\:\;\'\"\[\]\{\}\|\\\~\`]+$/.test(t) && /[a-zA-Z]/.test(t);
}

function hasChinese(str) {
  return /[一-鿿]/.test(str);
}

let outputCount = 0;
let skipBlank = 0;
let skipNumber = 0;
let skipEnglish = 0;

// Build output
const outputLines = [];

// Header row
if (lines.length > 0) {
  const header = parseCSVLine(lines[0]);
  const gHeader = header[6] || 'G';
  const iHeader = header[8] || 'I';
  const jHeader = header[9] || 'J';
  outputLines.push(`${gHeader},${iHeader},${jHeader}`);
}

// Process data rows
for (let i = 1; i < lines.length; i++) {
  const cols = parseCSVLine(lines[i]);
  const g = (cols[6] || '').trim();
  const iVal = (cols[8] || '').trim();
  const jVal = (cols[9] || '').trim();

  if (!g) {
    skipBlank++;
    continue;
  }
  if (isPureNumber(g)) {
    skipNumber++;
    continue;
  }
  if (isPureEnglish(g)) {
    skipEnglish++;
    continue;
  }

  // Escape CSV fields
  const escapeCsv = (s) => {
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  outputLines.push(`${escapeCsv(g)},${escapeCsv(iVal)},${escapeCsv(jVal)}`);
  outputCount++;
}

// Write output as UTF-8 with BOM for Excel compatibility
const outputText = '﻿' + outputLines.join('\n');
fs.writeFileSync(outputPath, outputText, 'utf-8');

console.log(`处理完成！`);
console.log(`总行数（不含表头）: ${lines.length - 1}`);
console.log(`跳过 - 空白: ${skipBlank}`);
console.log(`跳过 - 纯数字: ${skipNumber}`);
console.log(`跳过 - 纯英文/ASCII: ${skipEnglish}`);
console.log(`保留行数: ${outputCount}`);
console.log(`输出文件: ${outputPath}`);
