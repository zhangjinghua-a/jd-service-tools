const https = require('https');
const { execSync } = require('child_process');

const TOKEN = process.env.GH_TOKEN || 'YOUR_GITHUB_TOKEN_HERE';

function apiRequest(method, path, body) {
  return new Promise((resolve, reject) => {
    const opts = {
      hostname: 'api.github.com',
      path: path,
      method: method,
      rejectUnauthorized: false,
      headers: {
        'Authorization': 'Bearer ' + TOKEN,
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'nodejs',
        'Content-Type': 'application/json',
      },
    };
    const req = https.request(opts, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch(e) { resolve(data); }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function main() {
  console.log('=== Step 1: Create GitHub repository ===');
  const repo = await apiRequest('POST', '/user/repos', {
    name: 'jd-service-tools',
    private: false,
    auto_init: false,
    description: '京东服务工具集 - 分流比分析、QA生成、工具脚本等',
  });

  if (repo.full_name) {
    console.log('Repo created: ' + repo.html_url);
    console.log('Clone URL: ' + repo.clone_url);
  } else {
    console.log('Response:', JSON.stringify(repo).substring(0, 300));
    // Maybe repo already exists? Try to get it
    console.log('\nTrying to get existing repo...');
    const existing = await apiRequest('GET', '/repos/zhangjinghua-a/jd-service-tools');
    if (existing.full_name) {
      console.log('Repo already exists: ' + existing.html_url);
    }
  }

  // Step 2: Configure git remote
  console.log('\n=== Step 2: Configure git ===');
  const git = 'C:\\Program Files\\Git\\bin\\git.exe';
  const repoUrl = 'https://zhangjinghua-a:' + TOKEN + '@github.com/zhangjinghua-a/jd-service-tools.git';

  // Initialize git in the tools directory
  const workDir = 'C:\\Users\\Administrator\\Desktop\\京东服务工具集';

  try {
    // Check if already a git repo
    execSync('"' + git + '" rev-parse --is-inside-work-tree', { cwd: workDir, encoding: 'utf8' });
    console.log('Already a git repo, just setting remote...');
  } catch(e) {
    console.log('Initializing git repo...');
    execSync('"' + git + '" init', { cwd: workDir, encoding: 'utf8' });
  }

  // Set remote (remove if exists)
  try { execSync('"' + git + '" remote remove origin', { cwd: workDir, encoding: 'utf8' }); } catch(e) {}
  execSync('"' + git + '" remote add origin "' + repoUrl + '"', { cwd: workDir, encoding: 'utf8' });
  console.log('Remote set: origin -> jd-service-tools');

  // Create .gitignore to NOT upload sensitive data
  const fs = require('fs');
  const gitignore = `# 敏感数据 - 不上传
数据/
*.rar
*.zip
*.tgz

# 不工作的工具
工具/FastGithub/
工具/WattToolkit_Setup*.exe

# 临时文件
*.lnk
*_out.txt
`;
  fs.writeFileSync(workDir + '\\.gitignore', gitignore, 'utf8');
  console.log('.gitignore created (excluding 数据/, FastGithub, installers)');

  console.log('\n=== Done! Ready to push. ===');
  console.log('Run: git add -A && git commit -m "init" && git push -u origin master');
}

main();
