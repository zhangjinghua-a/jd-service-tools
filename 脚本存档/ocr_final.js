const Tesseract = require('tesseract.js');
const fs = require('fs');

const images = [
  { name: '111.jpg', path: 'C:/Users/Administrator/Desktop/111.jpg' },
  { name: '222.jpg', path: 'C:/Users/Administrator/Desktop/222.jpg' },
  { name: '333.jpg', path: 'C:/Users/Administrator/Desktop/333.jpg' },
];

(async () => {
  const worker = await Tesseract.createWorker('chi_sim');

  // Use PSM 6 for uniform text blocks, or PSM 3 for fully automatic
  await worker.setParameters({
    tessedit_pageseg_mode: '3',
  });

  for (const img of images) {
    console.log(`\n========== ${img.name} ==========`);
    try {
      const { data } = await worker.recognize(img.path);
      console.log(data.text);
      fs.writeFileSync(
        `C:/Users/Administrator/Desktop/${img.name.replace('.jpg', '_ocr.txt')}`,
        data.text,
        'utf-8'
      );
    } catch (err) {
      console.error(`${img.name} error:`, err.message);
    }
  }

  await worker.terminate();
  console.log('\n===== OCR 完成 =====');
})();
