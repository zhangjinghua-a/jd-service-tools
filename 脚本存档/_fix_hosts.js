const fs = require('fs');
const hostsPath = 'C:/Windows/System32/drivers/etc/hosts';

let hosts = fs.readFileSync(hostsPath, 'utf8');

const githubEntries = `
# GitHub - 国内加速
20.205.243.166 github.com
20.205.243.166 www.github.com
140.82.113.4 api.github.com
`;

if (hosts.includes('github.com')) {
  console.log('Hosts 已有 GitHub 条目，跳过');
  console.log('---');
  hosts.split('\n').filter(l => l.includes('github')).forEach(l => console.log(l));
} else {
  hosts += githubEntries;
  fs.writeFileSync(hostsPath, hosts, 'utf8');
  console.log('Hosts 已添加 GitHub IP 映射');
  console.log(githubEntries);
}
