import fs from 'fs';
import path from 'path';
import os from 'os';
import { PDFDocument } from 'pdf-lib';
import { ImageProcessor } from './imageProcessor.js';

export class StorageEngine {
  static async storeImage(session, { id, filename, mimetype, originalBuffer, size }) {
    const { hash, normalizedBuffer, format, width, height, thumbnail } =
      await ImageProcessor.processNewImage(originalBuffer, filename, mimetype);

    const bufferSize = normalizedBuffer.length;
    let targetStorage = 'ram';

    if (session.mode === 'ssd') {
      targetStorage = 'ssd';
    } else if (session.mode === 'ram') {
      targetStorage = 'ram';
    } else {
      const currentSessionRam = session.getRamUsage();
      const projectedRam = currentSessionRam + bufferSize;

      const freeMem = os.freemem();
      const totalMem = os.totalmem();
      const freePercent = (freeMem / totalMem) * 100;

      if (projectedRam > session.hybridRamLimit || freePercent < 15) {
        targetStorage = 'ssd';
      } else {
        targetStorage = 'ram';
      }
    }

    let filePath = null;
    let storedBuffer = null;

    if (targetStorage === 'ssd') {
      session.ensureTempDir();
      const safeExt = format || 'bin';
      filePath = path.join(session.tempDir, `${id}.${safeExt}`);
      await fs.promises.writeFile(filePath, normalizedBuffer);
    } else {
      storedBuffer = normalizedBuffer;
    }

    const imageItem = {
      id,
      filename,
      mimetype,
      size: bufferSize,
      format,
      width,
      height,
      storage: targetStorage,
      buffer: storedBuffer,
      filePath,
      thumbnail,
      hash,
      rotation: 0,
      crop: null,
      uploadedAt: Date.now()
    };

    session.addImage(imageItem);
    return imageItem;
  }

  static async storePdf(session, { id, filename, originalBuffer, size }) {
    let pageCount = 1;
    try {
      const pdfDoc = await PDFDocument.load(originalBuffer, { ignoreEncryption: true });
      pageCount = pdfDoc.getPageCount();
    } catch (e) {
      console.warn(`Could not read page count for ${filename}:`, e.message);
    }

    const bufferSize = originalBuffer.length;
    let targetStorage = 'ram';

    if (session.mode === 'ssd') {
      targetStorage = 'ssd';
    } else if (session.mode === 'ram') {
      targetStorage = 'ram';
    } else {
      const currentSessionRam = session.getRamUsage();
      const projectedRam = currentSessionRam + bufferSize;

      const freeMem = os.freemem();
      const totalMem = os.totalmem();
      const freePercent = (freeMem / totalMem) * 100;

      if (projectedRam > session.hybridRamLimit || freePercent < 15) {
        targetStorage = 'ssd';
      } else {
        targetStorage = 'ram';
      }
    }

    let filePath = null;
    let storedBuffer = null;

    if (targetStorage === 'ssd') {
      session.ensureTempDir();
      filePath = path.join(session.tempDir, `${id}.pdf`);
      await fs.promises.writeFile(filePath, originalBuffer);
    } else {
      storedBuffer = originalBuffer;
    }

    const pdfItem = {
      id,
      filename,
      size: bufferSize,
      pageCount,
      pageRange: 'all',
      rotation: 0,
      storage: targetStorage,
      buffer: storedBuffer,
      filePath,
      uploadedAt: Date.now()
    };

    session.addPdf(pdfItem);
    return pdfItem;
  }

  static async getImageBuffer(imageItem) {
    if (imageItem.storage === 'ram' && imageItem.buffer) {
      return imageItem.buffer;
    }
    if (imageItem.filePath && fs.existsSync(imageItem.filePath)) {
      return await fs.promises.readFile(imageItem.filePath);
    }
    throw new Error(`Image buffer for ${imageItem.id} not found in ${imageItem.storage}`);
  }

  static async getPdfBuffer(pdfItem) {
    if (pdfItem.storage === 'ram' && pdfItem.buffer) {
      return pdfItem.buffer;
    }
    if (pdfItem.filePath && fs.existsSync(pdfItem.filePath)) {
      return await fs.promises.readFile(pdfItem.filePath);
    }
    throw new Error(`PDF buffer for ${pdfItem.id} not found in ${pdfItem.storage}`);
  }
}
