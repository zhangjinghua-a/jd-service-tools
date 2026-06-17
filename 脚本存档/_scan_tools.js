const fs = require('fs');
const path = require('path');

const desktop = 'C:/Users/Administrator/Desktop';
const claudeDir = 'C:/Users/Administrator/.claude';
const projectsDir = 'C:/Users/Administrator/.claude/projects';

// Known files I created (from session memory + scanning)
const myFiles = [];

// Scan desktop
const desktopFiles = fs.readdirSync(desktop);
desktopFiles.forEach(f => {
  const full = path.join(desktop, f);
  try {
    const stat = fs.statSync(full);
    if (stat.isFile()) {
      const ext = path.extname(f).toLowerCase();
      if (['.html', '.js', '.bat', '.xlsx', '.csv', '.txt', '.ps1', '.md', '.json'].includes(ext)) {
        // Skip known system/temp/trash files
        if (f.startsWith('~$') || f.startsWith('._')) return;
        myFiles.push({ dir: '桌面', name: f, size: stat.size, path: full, ext: ext });
      }
    }
  } catch(e) {}
});

// Scan CLAUDE.md
try {
  const s = fs.statSync('C:/Users/Administrator/CLAUDE.md');
  myFiles.push({ dir: '用户目录', name: 'CLAUDE.md', size: s.size, path: 'C:/Users/Administrator/CLAUDE.md', ext: '.md' });
} catch(e) {}

// Scan .claude/memory
try {
  const memDir = 'C:/Users/Administrator/.claude/memory';
  const memFiles = fs.readdirSync(memDir);
  memFiles.forEach(f => {
    const full = path.join(memDir, f);
    const s = fs.statSync(full);
    if (s.isFile()) {
      myFiles.push({ dir: '.claude/memory', name: f, size: s.size, path: full, ext: path.extname(f) });
    }
  });
} catch(e) {}

// Scan .claude for skills
try {
  function scanDir(dir, label, depth) {
    if (depth > 4) return;
    try {
      const items = fs.readdirSync(dir);
      items.forEach(f => {
        const full = path.join(dir, f);
        try {
          const s = fs.statSync(full);
          if (s.isDirectory()) {
            scanDir(full, label + '/' + f, depth + 1);
          } else {
            const ext = path.extname(f).toLowerCase();
            if (['.md', '.json', '.yml', '.yaml', '.js', '.ts', '.py', '.sh'].includes(ext) || f === 'settings.json') {
              myFiles.push({ dir: label, name: f, size: s.size, path: full, ext: ext });
            }
          }
        } catch(e) {}
      });
    } catch(e) {}
  }
  scanDir(claudeDir, '.claude', 0);
} catch(e) {}

// ===== Categorize =====
const categories = {
  '分流比分析工具': [],
  'QA数据生成': [],
  '知识库文件': [],
  'Agent配置/提示词': [],
  'CLAUDE.md及记忆': [],
  '数据文件': [],
  '临时/工具脚本': [],
  '其他': [],
};

myFiles.forEach(f => {
  const n = f.name.toLowerCase();
  const d = f.dir.toLowerCase();
  const full = (f.dir + '/' + f.name).toLowerCase();

  if (n.includes('分流比') || n.includes('diversion')) {
    categories['分流比分析工具'].push(f);
  } else if (n.includes('qa') || n.includes('_gen_') || n.includes('数据上传模板')) {
    categories['QA数据生成'].push(f);
  } else if (n.includes('知识库') || n.includes('kb') || d.includes('知识库') || n.includes('链接')) {
    categories['知识库文件'].push(f);
  } else if (n.includes('agent') || n.includes('提示词') || n.includes('prompt') || d.includes('agent')) {
    categories['Agent配置/提示词'].push(f);
  } else if (n.includes('claude.md') || d.includes('memory') || n.includes('journal')) {
    categories['CLAUDE.md及记忆'].push(f);
  } else if (['.csv', '.xlsx'].includes(f.ext) && !n.includes('qa') && !n.includes('数据上传')) {
    categories['数据文件'].push(f);
  } else if (['.js', '.bat', '.ps1'].includes(f.ext) && !n.startsWith('_')) {
    categories['临时/工具脚本'].push(f);
  } else {
    categories['其他'].push(f);
  }
});

// Print results
console.log('========================================');
console.log('  桌面及.claude 文件分类汇总');
console.log('========================================\n');

let totalSize = 0;
for (const [cat, files] of Object.entries(categories)) {
  if (files.length === 0) continue;
  const catSize = files.reduce((s, f) => s + f.size, 0);
  totalSize += catSize;
  console.log('【' + cat + '】(' + files.length + '个文件, ' + formatSize(catSize) + ')');
  files.forEach(f => {
    console.log('  ' + f.name + '  ' + formatSize(f.size) + '  (' + f.dir + ')');
  });
  console.log('');
}

console.log('总计: ' + myFiles.length + ' 个文件, ' + formatSize(totalSize));

// Recommend storage path
console.log('\n========================================');
console.log('  推荐存储方案');
console.log('========================================');
console.log('');
console.log('建议在桌面创建: C:\\Users\\Administrator\\Desktop\\京东服务工具集\\');
console.log('  ├── 分流比分析\\');
console.log('  ├── QA数据\\');
console.log('  ├── 知识库\\');
console.log('  └── 数据文件\\');
console.log('');
console.log('原因: 桌面路径最方便访问，且这些工具都关联京东服务工作');

function formatSize(bytes) {
  if (bytes < 1024) return bytes + 'B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + 'KB';
  return (bytes / 1048576).toFixed(1) + 'MB';
}
