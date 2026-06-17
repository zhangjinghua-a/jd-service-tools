const https = require('https');
const fs = require('fs');
const path = require('path');

const downloadDir = 'C:\\Users\\Administrator\\Desktop\\京东服务工具集\\工具';

// First, fetch the download page to find the actual download link
function fetchPage(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { timeout: 15000 }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        // Follow redirect
        fetchPage(res.headers.location).then(resolve).catch(reject);
        return;
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

async function main() {
  console.log('Fetching Watt Toolkit download page...');
  try {
    const html = await fetchPage('https://steampp.net/download');

    // Look for Windows download links
    const patterns = [
      /https?:\/\/[^"'\s]+?steam[^"'\s]*?\.exe/gi,
      /https?:\/\/[^"'\s]+?SteamTools[^"'\s]*?\.exe/gi,
      /https?:\/\/[^"'\s]+?Watt[^"'\s]*?\.exe/gi,
      /https?:\/\/[^"'\s]+?\.exe/gi,
    ];

    const allExes = [];
    for (const pattern of patterns) {
      const matches = html.match(pattern);
      if (matches) allExes.push(...matches.map(m => m.toLowerCase().includes('http') ? m : 'https:' + m));
    }

    // Also look for generic download URLs
    const dlPattern = /href="([^"]+\.(?:exe|zip|msix|appx)[^"]*)"/gi;
    let match;
    while ((match = dlPattern.exec(html)) !== null) {
      let url = match[1];
      if (url.startsWith('/')) url = 'https://steampp.net' + url;
      if (!url.startsWith('http')) url = 'https://' + url;
      allExes.push(url);
    }

    // Deduplicate
    const unique = [...new Set(allExes)];
    console.log('Found download URLs:');
    unique.forEach((u, i) => console.log(`  [${i}] ${u}`));

    if (unique.length > 0) {
      // Try to download the first one that looks like a Windows installer
      const winUrl = unique.find(u =>
        u.includes('win') || u.includes('Setup') || u.includes('setup') ||
        u.includes('x64') || u.includes('x86') || u.includes('.exe')
      ) || unique[0];

      console.log('\nDownloading: ' + winUrl);

      const fileName = winUrl.split('/').pop().split('?')[0] || 'WattToolkitSetup.exe';
      const filePath = path.join(downloadDir, fileName);

      const file = fs.createWriteStream(filePath);

      await new Promise((resolve, reject) => {
        https.get(winUrl, { timeout: 120000 }, (res) => {
          if (res.statusCode >= 300 && res.statusCode < 400) {
            console.log('Redirect to: ' + res.headers.location);
            https.get(res.headers.location, (res2) => {
              res2.pipe(file);
              file.on('finish', () => { file.close(); resolve(); });
              file.on('error', reject);
            });
            return;
          }
          const total = parseInt(res.headers['content-length'] || '0');
          let downloaded = 0;
          res.on('data', chunk => {
            downloaded += chunk.length;
            if (total > 0) process.stdout.write('\r  ' + Math.round(downloaded/total*100) + '%');
          });
          res.pipe(file);
          file.on('finish', () => { file.close(); console.log('\nDone!'); resolve(); });
          file.on('error', reject);
        }).on('error', reject);
      });

      console.log('Saved to: ' + filePath);
    } else {
      console.log('No download links found.');
      // Print the page structure to debug
      console.log('\n--- Page snippet ---');
      console.log(html.substring(0, 3000));
    }
  } catch(e) {
    console.log('Error: ' + e.message);
    // Fallback: try known download URLs
    console.log('\nTrying known download URLs...');
    const fallbackUrls = [
      'https://steampp.net/steampp_setup.exe',
      'https://github.com/BeyondDimension/SteamTools/releases/latest/download/Steam++_win_x64.exe',
      'https://gitee.com/rmbgame/SteamTools/attach_files',
    ];
    for (const url of fallbackUrls) {
      console.log('  ' + url);
    }
  }
}

main();
