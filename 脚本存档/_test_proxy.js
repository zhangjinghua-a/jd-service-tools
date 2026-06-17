const { execSync } = require('child_process');
const http = require('http');

// 1. 检查 FastGithub 代理端口是否在监听
console.log('1. 检查 FastGithub 代理端口 38457...');
try {
  const netstat = execSync('netstat -ano | findstr 38457', { encoding: 'utf8', timeout: 5000 });
  console.log(netstat || '(空)');
} catch(e) {
  console.log('端口 38457 未监听！FastGithub 代理可能未启动');
}

// 2. 通过 FastGithub 代理访问 GitHub
console.log('\n2. 通过 http://127.0.0.1:38457 代理访问 GitHub...');
const options = {
  host: '127.0.0.1',
  port: 38457,
  path: 'https://github.com',
  method: 'GET',
  headers: { 'Host': 'github.com' },
  timeout: 10000,
};

const req = http.request(options, (res) => {
  console.log('状态码: ' + res.statusCode);
  let data = '';
  res.on('data', chunk => data += chunk.toString().substring(0, 200));
  res.on('end', () => console.log('响应: ' + data.substring(0, 200)));
});
req.on('error', (e) => console.log('连接失败: ' + e.message));
req.on('timeout', () => { console.log('超时'); req.destroy(); });
req.end();

// 3. 检查 FastGithub 日志
console.log('\n3. FastGithub 运行目录:');
try {
  const dir = execSync('dir "C:\\Users\\Administrator\\Desktop\\京东服务工具集\\工具\\FastGithub"', { encoding: 'utf8', timeout: 5000 });
  console.log(dir.substring(0, 500));
} catch(e) {
  console.log('读取目录失败');
}
