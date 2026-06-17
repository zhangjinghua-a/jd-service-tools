const Tesseract = require('tesseract.js');
const path = require('path');

const images = [
  { name: '111.jpg', path: 'C:/Users/Administrator/Desktop/111.jpg' },
  { name: '222.jpg', path: 'C:/Users/Administrator/Desktop/222.jpg' },
  { name: '333.jpg', path: 'C:/Users/Administrator/Desktop/333.jpg' },
];

async function ocrImage(img) {
  console.log(`\n========== ${img.name} ==========`);
  try {
    const { data } = await Tesseract.recognize(img.path, 'chi_sim+eng', {
      logger: m => {
        if (m.status === 'recognizing text') {
          process.stdout.write(`\r${img.name}: ${Math.round(m.progress * 100)}%`);
        }
      },
    });
    console.log('\n' + data.text);
    return data.text;
  } catch (err) {
    console.error(`Error: ${err.message}`);
    return '';
  }
}

async function main() {
  for (const img of images) {
    await ocrImage(img);
  }
  console.log('\n===== OCR 完成 =====');
}

main();
