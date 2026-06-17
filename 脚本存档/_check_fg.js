const { execSync } = require('child_process');

// Check if fastgithub is running
try {
  const result = execSync('tasklist /FI "IMAGENAME eq fastgithub*" /FO CSV', { encoding: 'utf8', timeout: 5000 });
  console.log('FastGithub 进程:');
  console.log(result);
} catch(e) {
  console.log('检查进程出错:', e.message);
}

// Check proxy settings
try {
  const proxy = execSync('reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings" /v ProxyEnable', { encoding: 'utf8' });
  console.log('\n系统代理设置:');
  console.log(proxy);
} catch(e) {
  console.log('代理未设置或检查出错');
}

// Test GitHub connectivity
console.log('\n测试 GitHub 连通性...');
try {
  const ping = execSync('ping -n 1 github.com', { encoding: 'utf8', timeout: 5000 });
  console.log(ping);
} catch(e) {
  console.log('GitHub ping 失败:', e.message.substring(0, 100));
}
