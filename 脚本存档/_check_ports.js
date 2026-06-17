const { execSync } = require('child_process');

console.log('=== 所有 FastGithub 相关进程 ===');
try {
  const tasklist = execSync('tasklist /FO CSV /FI "IMAGENAME eq fastgithub*"', { encoding: 'utf8' });
  console.log(tasklist);
} catch(e) {}

console.log('=== 所有 TCP 端口监听 ===');
try {
  const netsh = execSync('netstat -ano -p TCP | findstr LISTENING', { encoding: 'utf8', timeout: 5000 });
  // Filter for interesting ports
  const lines = netsh.split('\n').filter(l => l.includes('127.0.0.1') || l.includes('0.0.0.0'));
  console.log('本地监听端口:');
  lines.forEach(l => {
    const parts = l.trim().split(/\s+/);
    if (parts.length >= 2) console.log('  ' + parts[1] + ' (PID:' + parts[parts.length-1] + ')');
  });
} catch(e) {}

console.log('\n=== FastGithub 进程 PID ===');
try {
  // Check PID 3428 (from previous output) and fastgithub.exe
  const netstat2 = execSync('netstat -ano | findstr "3428"', { encoding: 'utf8', timeout: 5000 });
  console.log(netstat2);
} catch(e) {
  console.log('PID 3428 没有网络连接');
}

console.log('\n=== 检查 fastgithub.exe 配置 ===');
try {
  const dir = execSync('dir "C:\\Users\\Administrator\\Desktop\\京东服务工具集\\工具\\FastGithub\\appsettings"', { encoding: 'utf8' });
  console.log(dir);
} catch(e) {}
