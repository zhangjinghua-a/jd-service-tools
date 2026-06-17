const https = require('https');
const fs = require('fs');
const path = require('path');

const downloadDir = 'C:\\Users\\Administrator\\Desktop\\京东服务工具集\\工具';

function fetchPage(url, host) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: host || new URL(url).hostname,
      path: new URL(url).pathname + new URL(url).search,
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml',
      },
      timeout: 15000,
    };
    const req = https.request(options, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        console.log('Redirect to: ' + res.headers.location);
        fetchPage(res.headers.location).then(resolve).catch(reject);
        return;
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.end();
  });
}

function downloadFile(url, filePath) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const options = {
      hostname: u.hostname,
      path: u.pathname + u.search,
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      },
      timeout: 300000,
    };
    const req = https.request(options, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        console.log('Download redirect to: ' + res.headers.location);
        downloadFile(res.headers.location, filePath).then(resolve).catch(reject);
        return;
      }
      const total = parseInt(res.headers['content-length'] || '0');
      const file = fs.createWriteStream(filePath);
      let downloaded = 0;
      let lastPct = -1;
      res.on('data', chunk => {
        downloaded += chunk.length;
        if (total > 0) {
          const pct = Math.round(downloaded / total * 100);
          if (pct > lastPct) { lastPct = pct; process.stdout.write('\r  ' + pct + '% (' + (downloaded/1024/1024).toFixed(1) + 'MB)'); }
        }
      });
      res.pipe(file);
      file.on('finish', () => { file.close(); console.log('\nDownload complete!'); resolve(filePath); });
      file.on('error', reject);
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
    req.end();
  });
}

async function main() {
  // Step 1: Try to get Gitee releases page
  console.log('Fetching Gitee releases page...');
  try {
    const html = await fetchPage('https://gitee.com/rmbgame/SteamTools/releases');

    // Look for download links in the page
    const linkPatterns = [
      /https?:\/\/[^"'\s]+?Steam\+\+[^"'\s]*?_win[^"'\s]*?\.exe/gi,
      /https?:\/\/[^"'\s]+?Steam\+\+[^"'\s]*?_win[^"'\s]*?\.7z/gi,
      /href="(\/rmbgame\/SteamTools\/attach_files\/[^"]+)"[^>]*>([^<]+\.(?:exe|7z))/gi,
      /href="(\/rmbgame\/SteamTools\/releases\/download\/[^"]+)"[^>]*>/gi,
    ];

    let downloadUrl = null;

    for (const pattern of linkPatterns) {
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(html)) !== null) {
        let u = match[1] || match[0];
        if (u && u.includes('win') && (u.includes('.exe') || u.includes('.7z'))) {
          if (u.startsWith('/')) u = 'https://gitee.com' + u;
          downloadUrl = u;
          console.log('Found: ' + u);
          break;
        }
      }
      if (downloadUrl) break;
    }

    if (!downloadUrl) {
      // Try to find any attach_files links
      const attachPattern = /\/rmbgame\/SteamTools\/attach_files\/\d+\/download/g;
      const attachMatches = html.match(attachPattern);
      if (attachMatches) {
        console.log('Found attach links:', attachMatches.length);
        // Try each one to see if it's the right file
        for (const u of attachMatches) {
          console.log('  ' + u);
        }
        // Try the first few
        for (let i = 0; i < Math.min(attachMatches.length, 5); i++) {
          downloadUrl = 'https://gitee.com' + attachMatches[i];
          console.log('\nTrying: ' + downloadUrl);
          try {
            // Just check headers
            await new Promise((res, rej) => {
              const u2 = new URL(downloadUrl);
              const req2 = https.request({
                hostname: u2.hostname,
                path: u2.pathname,
                method: 'HEAD',
                headers: { 'User-Agent': 'Mozilla/5.0' },
                timeout: 10000,
              }, (r) => {
                console.log('  Status: ' + r.statusCode + ', Content-Type: ' + r.headers['content-type'] + ', Size: ' + r.headers['content-length']);
                if (r.statusCode === 200 && r.headers['content-length'] > 1000000) {
                  res(downloadUrl);
                } else {
                  rej('not right');
                }
              });
              req2.on('error', rej);
              req2.end();
            });
            break;
          } catch(e) {}
        }
      }
    }

    if (downloadUrl) {
      console.log('\n=== Downloading from: ' + downloadUrl + ' ===');
      const fileName = downloadUrl.split('/').pop().split('?')[0] || 'Steam++_setup.exe';
      const filePath = path.join(downloadDir, fileName);
      await downloadFile(downloadUrl, filePath);
      console.log('File saved: ' + filePath);
    } else {
      console.log('Could not find download link via Gitee HTML scraping.');

      // Fallback: try known patterns
      console.log('\nTrying known URL patterns...');
      const patterns = [
        'https://gitee.com/rmbgame/SteamTools/releases/download/v3.1.0/Steam++_v3.1.0_win_x64.exe',
        'https://gitee.com/rmbgame/SteamTools/releases/download/v3.0.0/Steam++_v3.0.0_win_x64.exe',
        'https://gitee.com/rmbgame/SteamTools/releases/download/v2.9.0/Steam++_v2.9.0_win_x64.exe',
      ];
      for (const u of patterns) {
        console.log('  Trying ' + u + '...');
        try {
          const filePath = path.join(downloadDir, 'Steam++_setup.exe');
          await downloadFile(u, filePath);
          console.log('SUCCESS! File saved: ' + filePath);
          return;
        } catch(e) {
          console.log('  Failed: ' + e.message);
        }
      }
      console.log('All known patterns failed.');
    }
  } catch(e) {
    console.log('Error fetching page: ' + e.message);

    // Direct download attempt
    console.log('\nTrying direct downloads...');
    const patterns = [
      'https://gitee.com/rmbgame/SteamTools/releases/download/v3.1.0/Steam++_v3.1.0_win_x64.exe',
      'https://gitee.com/rmbgame/SteamTools/releases/download/v3.0.0/Steam++_v3.0.0_win_x64.exe',
    ];
    for (const u of patterns) {
      console.log('  Trying ' + u + '...');
      try {
        const filePath = path.join(downloadDir, 'Steam++_setup.exe');
        await downloadFile(u, filePath);
        console.log('SUCCESS! ' + filePath);
        return;
      } catch(e2) {
        console.log('  Failed: ' + e2.message);
      }
    }
  }
}

main();
