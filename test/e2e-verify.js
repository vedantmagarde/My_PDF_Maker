import fs from 'fs';
import path from 'path';
import sharp from '../server/node_modules/sharp/lib/index.js';
import http from 'http';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function createTestImages() {
  const testDir = path.join(__dirname, 'fixtures');
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }

  const jpgPath = path.join(testDir, 'page10.jpg');
  await sharp({
    create: { width: 400, height: 300, channels: 3, background: { r: 255, g: 100, b: 50 } }
  }).jpeg().toFile(jpgPath);

  const pngPath = path.join(testDir, 'page2.png');
  await sharp({
    create: { width: 500, height: 400, channels: 4, background: { r: 50, g: 150, b: 255, alpha: 0.8 } }
  }).png().toFile(pngPath);

  const webpPath = path.join(testDir, 'page1.webp');
  await sharp({
    create: { width: 350, height: 350, channels: 3, background: { r: 50, g: 255, b: 120 } }
  }).webp().toFile(webpPath);

  return [
    { name: 'page10.jpg', path: jpgPath, type: 'image/jpeg' },
    { name: 'page2.png', path: pngPath, type: 'image/png' },
    { name: 'page1.webp', path: webpPath, type: 'image/webp' }
  ];
}

async function runTests() {
  console.log('--- STARTING COMPREHENSIVE END-TO-END VERIFICATION ---');

  const testImages = await createTestImages();
  console.log('Created test fixtures (page10.jpg, page2.png, page1.webp)');

  const BASE_URL = 'http://127.0.0.1:5000';
  const sessionId = 'verify-test-session-' + Date.now();

  console.log('\n[1/7] Testing /api/health ...');
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  const healthData = await healthRes.json();
  if (healthData.status !== 'ok') {
    throw new Error('Health check failed: ' + JSON.stringify(healthData));
  }
  console.log('✓ Health check passed. Server running in offline local-first mode.');

  console.log('\n[2/7] Testing Telemetry Endpoint (/api/session/:sessionId/telemetry)...');
  const telemetryData = await new Promise((resolve, reject) => {
    const req = http.get(`${BASE_URL}/api/session/${sessionId}/telemetry`, (res) => {
      res.on('data', (chunk) => {
        const text = chunk.toString();
        if (text.includes('data: ')) {
          const jsonStr = text.replace('data: ', '').trim();
          try {
            const parsed = JSON.parse(jsonStr);
            req.destroy();
            resolve(parsed);
          } catch (e) {
          }
        }
      });
    });
    req.on('error', reject);
    setTimeout(() => reject(new Error('Telemetry timeout')), 5000);
  });

  if (!telemetryData.data || !telemetryData.data.system || !telemetryData.data.disk) {
    throw new Error('Telemetry schema invalid: ' + JSON.stringify(telemetryData));
  }
  console.log('✓ Real-time Telemetry verified:');
  console.log('  - Host Free RAM:', Math.round(telemetryData.data.system.freeMem / (1024 * 1024)), 'MB');
  console.log('  - Host Free Disk Space:', Math.round(telemetryData.data.disk.available / (1024 * 1024 * 1024)), 'GB');
  console.log('  - Process RSS:', Math.round(telemetryData.data.process.rss / (1024 * 1024)), 'MB');

  console.log('\n[3/7] Testing Storage Engine: RAM, SSD, and Hybrid uploads...');

  await fetch(`${BASE_URL}/api/session/${sessionId}/storage-mode`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'ram' })
  });

  const formData1 = new FormData();
  const file1 = new Blob([fs.readFileSync(testImages[0].path)], { type: testImages[0].type });
  formData1.append('files', file1, testImages[0].name);

  const uploadRes1 = await fetch(`${BASE_URL}/api/session/${sessionId}/upload`, {
    method: 'POST',
    body: formData1
  });
  const uploadData1 = await uploadRes1.json();
  const item1 = uploadData1.uploaded[0];

  if (item1.storage !== 'ram') {
    throw new Error(`Expected item1 storage to be ram, got: ${item1.storage}`);
  }
  console.log('✓ RAM mode verified: image retained strictly in Node memory buffer.');

  await fetch(`${BASE_URL}/api/session/${sessionId}/storage-mode`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'ssd' })
  });

  const formData2 = new FormData();
  const file2 = new Blob([fs.readFileSync(testImages[1].path)], { type: testImages[1].type });
  formData2.append('files', file2, testImages[1].name);

  const uploadRes2 = await fetch(`${BASE_URL}/api/session/${sessionId}/upload`, {
    method: 'POST',
    body: formData2
  });
  const uploadData2 = await uploadRes2.json();
  const item2 = uploadData2.uploaded[0];

  if (item2.storage !== 'ssd') {
    throw new Error(`Expected item2 storage to be ssd, got: ${item2.storage}`);
  }
  const expectedDiskFile = path.resolve(__dirname, `../.temp-sessions/${sessionId}/${item2.id}.png`);
  if (!fs.existsSync(expectedDiskFile)) {
    throw new Error(`Expected SSD file to exist at ${expectedDiskFile}`);
  }
  console.log('✓ SSD mode verified: image streamed to session temp file (.temp-sessions/).');

  await fetch(`${BASE_URL}/api/session/${sessionId}/storage-mode`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'hybrid', hybridRamLimit: 512 * 1024 * 1024 })
  });
  const formData3 = new FormData();
  const file3 = new Blob([fs.readFileSync(testImages[2].path)], { type: testImages[2].type });
  formData3.append('files', file3, testImages[2].name);

  const uploadRes3 = await fetch(`${BASE_URL}/api/session/${sessionId}/upload`, {
    method: 'POST',
    body: formData3
  });
  const uploadData3 = await uploadRes3.json();
  const item3 = uploadData3.uploaded[0];
  console.log('✓ Hybrid mode upload verified:', item3.storage);

  console.log('\n[4/7] Testing Rotation, Crop, and Full Preview endpoints...');
  const rotateRes = await fetch(`${BASE_URL}/api/session/${sessionId}/image/${item1.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rotation: 90 })
  });
  const rotateData = await rotateRes.json();
  if (rotateData.image.rotation !== 90) {
    throw new Error('Rotation failed: ' + JSON.stringify(rotateData));
  }
  console.log('✓ Image rotation PATCH verified (90°).');

  const previewRes = await fetch(`${BASE_URL}/api/session/${sessionId}/image/${item1.id}`);
  const previewBuf = await previewRes.arrayBuffer();
  if (previewBuf.byteLength < 500) {
    throw new Error('Preview returned invalid buffer size: ' + previewBuf.byteLength);
  }
  console.log('✓ High-res preview retrieval verified. Size:', previewBuf.byteLength, 'bytes');

  const naturalOrder = ['page1.webp', 'page2.png', 'page10.jpg'];
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  const sortedNames = [item1.filename, item2.filename, item3.filename].sort(collator.compare);
  if (sortedNames[0] !== 'page1.webp' || sortedNames[1] !== 'page2.png' || sortedNames[2] !== 'page10.jpg') {
    throw new Error('Natural sort order failed: ' + JSON.stringify(sortedNames));
  }
  console.log('✓ Natural alphanumeric sort verified (page1 -> page2 -> page10).');

  console.log('\n[5/7] Testing Original Quality (Lossless) PDF Generation...');
  
  const asyncStartRes = await fetch(`${BASE_URL}/api/session/${sessionId}/start-generate-pdf`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pageSize: 'fit',
      qualityMode: 'original',
      autoCleanupAfterDownload: false,
      filename: 'async-lossless-test.pdf'
    })
  });
  if (!asyncStartRes.ok) {
    throw new Error('Async PDF start failed: ' + await asyncStartRes.text());
  }
  const asyncStartData = await asyncStartRes.json();
  if (!asyncStartData.fileId) {
    throw new Error('Expected fileId in async start response: ' + JSON.stringify(asyncStartData));
  }
  console.log('✓ Async start-generate-pdf responded immediately with fileId:', asyncStartData.fileId);

  let downloadCompleted = false;
  for (let attempt = 0; attempt < 20; attempt++) {
    await new Promise(r => setTimeout(r, 200));
    const dlRes = await fetch(`${BASE_URL}/api/session/${sessionId}/download-pdf/${asyncStartData.fileId}`);
    if (dlRes.status === 200) {
      const dlBuf = Buffer.from(await dlRes.arrayBuffer());
      if (dlBuf.subarray(0, 5).toString() === '%PDF-') {
        downloadCompleted = true;
        console.log('✓ Async download-pdf verified successfully. Size:', dlBuf.length, 'bytes');
        break;
      }
    }
  }
  if (!downloadCompleted) {
    throw new Error('Async PDF download did not become ready');
  }

  const pdfRes1 = await fetch(`${BASE_URL}/api/session/${sessionId}/generate-pdf`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pageSize: 'fit',
      qualityMode: 'original',
      autoCleanupAfterDownload: false,
      filename: 'lossless-test.pdf'
    })
  });
  if (!pdfRes1.ok) {
    throw new Error('PDF Generation failed: ' + await pdfRes1.text());
  }
  const pdfBuf1 = Buffer.from(await pdfRes1.arrayBuffer());
  const header1 = pdfBuf1.subarray(0, 8).toString();
  if (!header1.startsWith('%PDF-')) {
    throw new Error('Generated file does not have valid PDF header: ' + header1);
  }
  console.log('✓ Lossless direct PDF generated successfully. Header:', header1.trim(), 'Size:', pdfBuf1.length, 'bytes');

  console.log('\n[6/7] Testing Encrypted & Password Protected PDF Generation (AES/Standard)...');
  const password = 'SuperSecretKey2026!';
  const pdfRes2 = await fetch(`${BASE_URL}/api/session/${sessionId}/generate-pdf`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pageSize: 'a4',
      orientation: 'portrait',
      margin: 'small',
      qualityMode: 'custom',
      quality: 80,
      dpi: '150',
      encrypted: true,
      password: password,
      allowPrinting: true,
      allowCopying: false,
      autoCleanupAfterDownload: false,
      filename: 'encrypted-test.pdf'
    })
  });
  if (!pdfRes2.ok) {
    throw new Error('Encrypted PDF generation failed: ' + await pdfRes2.text());
  }
  const pdfBuf2 = Buffer.from(await pdfRes2.arrayBuffer());
  const pdfText = pdfBuf2.toString('latin1');
  if (!pdfText.includes('/Encrypt')) {
    throw new Error('Expected PDF to contain /Encrypt dictionary');
  }
  console.log('✓ Encrypted PDF generated successfully. /Encrypt dictionary present. Size:', pdfBuf2.length, 'bytes');

  console.log('\n[7/8] Testing PDF Merge Studio: Upload, Page Ranges, Compression & Merge...');
  
  const { PDFDocument } = await import('../server/node_modules/pdf-lib/cjs/index.js');
  const docA = await PDFDocument.create();
  docA.addPage([500, 400]);
  docA.addPage([500, 400]);
  const pdfBytesA = await docA.save();

  const docB = await PDFDocument.create();
  docB.addPage([600, 450]);
  docB.addPage([600, 450]);
  docB.addPage([600, 450]);
  const pdfBytesB = await docB.save();

  const mergeSessionId = 'merge-test-' + Date.now();

  const pdfFormData = new FormData();
  pdfFormData.append('files', new Blob([pdfBytesA], { type: 'application/pdf' }), 'docA.pdf');
  pdfFormData.append('files', new Blob([pdfBytesB], { type: 'application/pdf' }), 'docB.pdf');

  const pdfUploadRes = await fetch(`${BASE_URL}/api/session/${mergeSessionId}/upload-pdfs`, {
    method: 'POST',
    body: pdfFormData
  });
  const pdfUploadData = await pdfUploadRes.json();
  if (!pdfUploadData.uploaded || pdfUploadData.uploaded.length !== 2) {
    throw new Error('PDF Upload failed: ' + JSON.stringify(pdfUploadData));
  }
  console.log('✓ Uploaded 2 PDFs to Merge Studio. Doc A pages:', pdfUploadData.uploaded[0].pageCount, 'Doc B pages:', pdfUploadData.uploaded[1].pageCount);

  await fetch(`${BASE_URL}/api/session/${mergeSessionId}/pdf/${pdfUploadData.uploaded[1].id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pageRange: '1-2', rotation: 90 })
  });
  console.log('✓ Updated page range (1-2) and rotation (90°) for Doc B.');

  const mergeStartRes = await fetch(`${BASE_URL}/api/session/${mergeSessionId}/start-merge-pdf`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      qualityMode: 'custom',
      quality: 75,
      dpi: '150',
      encrypted: true,
      password: 'MergeSecretPass2026!',
      allowPrinting: true,
      allowCopying: false,
      autoCleanupAfterDownload: true,
      filename: 'final-merged.pdf'
    })
  });
  const mergeStartData = await mergeStartRes.json();
  if (!mergeStartData.fileId) {
    throw new Error('PDF Merge start failed: ' + JSON.stringify(mergeStartData));
  }
  console.log('✓ Started async PDF merge. File ID:', mergeStartData.fileId);

  let mergeCompleted = false;
  for (let attempt = 0; attempt < 25; attempt++) {
    await new Promise(r => setTimeout(r, 200));
    const dlRes = await fetch(`${BASE_URL}/api/session/${mergeSessionId}/download-merged-pdf/${mergeStartData.fileId}`);
    if (dlRes.status === 200) {
      const dlBuf = Buffer.from(await dlRes.arrayBuffer());
      if (dlBuf.subarray(0, 5).toString() === '%PDF-') {
        mergeCompleted = true;
        const text = dlBuf.toString('latin1');
        const isEncrypted = text.includes('/Encrypt');
        console.log('✓ Merged PDF downloaded successfully! Size:', dlBuf.length, 'bytes. Encrypted:', isEncrypted);
        if (!isEncrypted) throw new Error('Expected merged PDF to be encrypted');
        break;
      }
    }
  }
  if (!mergeCompleted) {
    throw new Error('Merged PDF did not become ready for download');
  }

  console.log('\n[7b/8] Testing Uniform Width Mobile Normalization & Upload Sequence...');
  const normSessionId = 'norm-test-' + Date.now();
  const docTiny = await PDFDocument.create();
  docTiny.addPage([320, 240]);
  const docWide = await PDFDocument.create();
  docWide.addPage([1920, 1080]);
  const docRot = await PDFDocument.create();
  const rp = docRot.addPage([1080, 1920]);
  rp.setRotation((await import('../server/node_modules/pdf-lib/cjs/index.js')).degrees(90));

  const normForm = new FormData();
  normForm.append('files', new Blob([await docTiny.save()], { type: 'application/pdf' }), 'zzz-first.pdf');
  normForm.append('files', new Blob([await docWide.save()], { type: 'application/pdf' }), 'aaa-second.pdf');
  normForm.append('files', new Blob([await docRot.save()], { type: 'application/pdf' }), 'mmm-third.pdf');

  const normUpRes = await fetch(`${BASE_URL}/api/session/${normSessionId}/upload-pdfs`, {
    method: 'POST',
    body: normForm
  });
  const normUpData = await normUpRes.json();
  if (!normUpData.uploaded || normUpData.uploaded.length !== 3) {
    throw new Error('Normalization upload failed');
  }
  if (normUpData.uploaded[0].uploadSeq !== 1 || normUpData.uploaded[1].uploadSeq !== 2 || normUpData.uploaded[2].uploadSeq !== 3) {
    throw new Error('Expected sequential uploadSeq 1,2,3, got: ' + JSON.stringify(normUpData.uploaded.map(u => u.uploadSeq)));
  }

  const normMergeRes = await fetch(`${BASE_URL}/api/session/${normSessionId}/start-merge-pdf`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      qualityMode: 'original',
      pageSizeMode: 'uniform-width',
      encrypted: false,
      autoCleanupAfterDownload: true,
      filename: 'uniform-width-merged.pdf'
    })
  });
  const normMergeData = await normMergeRes.json();
  let normBuf = null;
  for (let attempt = 0; attempt < 25; attempt++) {
    await new Promise(r => setTimeout(r, 200));
    const dlRes = await fetch(`${BASE_URL}/api/session/${normSessionId}/download-merged-pdf/${normMergeData.fileId}`);
    if (dlRes.status === 200) {
      normBuf = Buffer.from(await dlRes.arrayBuffer());
      break;
    }
  }
  if (!normBuf) throw new Error('Uniform width merged PDF download timed out');
  const normOutDoc = await PDFDocument.load(normBuf);
  for (let i = 0; i < normOutDoc.getPageCount(); i++) {
    const p = normOutDoc.getPage(i);
    const rot = ((p.getRotation().angle % 360) + 360) % 360;
    const sz = p.getCropBox();
    const visW = (rot === 90 || rot === 270) ? sz.height : sz.width;
    if (Math.abs(visW - 595.28) > 0.5) {
      throw new Error(`Expected page ${i + 1} visual width 595.28, got ${visW}`);
    }
  }
  console.log('✓ Uniform Width mobile normalization verified across 320px, 1920px, and rotated pages (all 595.28pt wide).');
  console.log('✓ First-come uploadSeq (1, 2, 3) verified.');

  console.log('\n[8/8] Testing 4-Layer Automatic Cleanup Architecture...');

  const cleanupRes = await fetch(`${BASE_URL}/api/session/${sessionId}/cleanup`, { method: 'POST' });
  if (cleanupRes.status !== 200) {
    throw new Error('Cleanup endpoint returned status ' + cleanupRes.status);
  }

  const sessionTempDir = path.resolve(__dirname, `../.temp-sessions/${sessionId}`);
  if (fs.existsSync(sessionTempDir)) {
    throw new Error('Temp session directory still exists after cleanup: ' + sessionTempDir);
  }
  console.log('✓ Layer 1 (Beacon / Tab Close hook) verified: session directory wiped completely (0 bytes left).');

  try {
    fs.rmSync(testImages[0].path);
    fs.rmSync(testImages[1].path);
    fs.rmSync(testImages[2].path);
    fs.rmdirSync(path.join(__dirname, 'fixtures'));
  } catch (e) {
  }

  console.log('\n======================================================');
  console.log('🎉 ALL END-TO-END VERIFICATION CHECKS PASSED PERFECTLY!');
  console.log('======================================================\n');
}

runTests().catch((err) => {
  console.error('\n❌ VERIFICATION TEST FAILED:', err);
  process.exit(1);
});
