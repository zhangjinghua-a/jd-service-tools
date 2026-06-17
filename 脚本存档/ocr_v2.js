const Tesseract = require('tesseract.js');
const sharp = require('sharp');
const fs = require('fs');

const images = [
  { name: '111.jpg', path: 'C:/Users/Administrator/Desktop/111.jpg' },
  { name: '222.jpg', path: 'C:/Users/Administrator/Desktop/222.jpg' },
  { name: '333.jpg', path: 'C:/Users/Administrator/Desktop/333.jpg' },
];

async function preprocess(inputPath, outputPath) {
  await sharp(inputPath)
    .grayscale()
    .normalize()
    .sharpen()
    .resize({ width: 2000, withoutEnlargement: true })
    .toFile(outputPath);
}

async function ocrImage(img) {
  console.log(`\n========== ${img.name} ==========`);
  const preprocessed = `C:/Users/Administrator/Desktop/${img.name.replace('.jpg', '_pp.jpg')}`;

  try {
    await preprocess(img.path, preprocessed);
    console.log('预处理完成');

    // Try with chi_sim
    const { data } = await Tesseract.recognize(preprocessed, 'chi_sim', {
      tessedit_pageseg_mode: '6', // Assume uniform block of text
    });

    console.log(data.text);
    return data.text;
  } catch (err) {
    console.error(`Error: ${err.message}`);
    // Try fallback
    try {
      const { data } = await Tesseract.recognize(preprocessed, 'eng', {
        tessedit_pageseg_mode: '6',
      });
      console.log('English OCR:\n' + data.text);
      return data.text;
    } catch (err2) {
      console.error(`Fallback error: ${err2.message}`);
      return '';
    }
  }
}

async function main() {
  for (const img of images) {
    const text = await ocrImage(img);
    const outPath = `C:/Users/Administrator/Desktop/${img.name.replace('.jpg', '_ocr.txt')}`;
    fs.writeFileSync(outPath, text, 'utf-8');
  }
  console.log('\n===== OCR 完成 =====');
}

main();
