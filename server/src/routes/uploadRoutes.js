import express from 'express';
import multer from 'multer';
import crypto from 'crypto';
import { sessionManager } from '../services/sessionManager.js';
import { StorageEngine } from '../services/storageEngine.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024 * 1024
  }
});

router.post('/:sessionId/upload', upload.array('files'), async (req, res) => {
  const { sessionId } = req.params;
  const files = req.files;

  if (!files || files.length === 0) {
    return res.status(400).json({ error: 'No files uploaded' });
  }

  const session = sessionManager.getOrCreateSession(sessionId);
  const uploadedResults = [];
  const errors = [];

  for (const file of files) {
    try {
      const imageId = crypto.randomUUID();
      const imageItem = await StorageEngine.storeImage(session, {
        id: imageId,
        filename: file.originalname,
        mimetype: file.mimetype,
        originalBuffer: file.buffer,
        size: file.size
      });

      uploadedResults.push({
        id: imageItem.id,
        filename: imageItem.filename,
        size: imageItem.size,
        format: imageItem.format,
        width: imageItem.width,
        height: imageItem.height,
        storage: imageItem.storage,
        thumbnail: imageItem.thumbnail,
        rotation: imageItem.rotation,
        crop: imageItem.crop,
        hash: imageItem.hash,
        uploadedAt: imageItem.uploadedAt,
        uploadSeq: imageItem.uploadSeq
      });
    } catch (err) {
      console.error(`Error processing uploaded file ${file.originalname}:`, err);
      errors.push({
        filename: file.originalname,
        error: err.message
      });
    }
  }

  res.json({
    success: true,
    uploaded: uploadedResults,
    errors
  });
});

router.post('/:sessionId/upload-pdfs', upload.array('files'), async (req, res) => {
  const { sessionId } = req.params;
  const files = req.files;

  if (!files || files.length === 0) {
    return res.status(400).json({ error: 'No PDF files uploaded' });
  }

  const session = sessionManager.getOrCreateSession(sessionId);
  const uploadedResults = [];
  const errors = [];

  for (const file of files) {
    try {
      const pdfId = crypto.randomUUID();
      const pdfItem = await StorageEngine.storePdf(session, {
        id: pdfId,
        filename: file.originalname,
        originalBuffer: file.buffer,
        size: file.size
      });

      uploadedResults.push({
        id: pdfItem.id,
        filename: pdfItem.filename,
        size: pdfItem.size,
        pageCount: pdfItem.pageCount,
        pageRange: pdfItem.pageRange,
        rotation: pdfItem.rotation,
        storage: pdfItem.storage,
        uploadedAt: pdfItem.uploadedAt,
        uploadSeq: pdfItem.uploadSeq
      });
    } catch (err) {
      console.error(`Error processing uploaded PDF ${file.originalname}:`, err);
      errors.push({
        filename: file.originalname,
        error: err.message
      });
    }
  }

  res.json({
    success: true,
    uploaded: uploadedResults,
    errors
  });
});

export default router;
