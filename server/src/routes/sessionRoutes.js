import express from 'express';
import { sessionManager } from '../services/sessionManager.js';
import { StorageEngine } from '../services/storageEngine.js';

const router = express.Router();

router.get('/:sessionId/telemetry', (req, res) => {
  const { sessionId } = req.params;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  sessionManager.handleSSEConnect(sessionId, res);

  const initialData = sessionManager.getTelemetry(sessionId);
  res.write(`data: ${JSON.stringify({ type: 'telemetry', data: initialData })}\n\n`);

  const interval = setInterval(() => {
    try {
      const data = sessionManager.getTelemetry(sessionId);
      res.write(`data: ${JSON.stringify({ type: 'telemetry', data })}\n\n`);
    } catch (err) {
      clearInterval(interval);
    }
  }, 1000);

  req.on('close', () => {
    clearInterval(interval);
    sessionManager.handleSSEDisconnect(sessionId);
  });
});

router.post('/:sessionId/storage-mode', (req, res) => {
  const { sessionId } = req.params;
  const { mode, hybridRamLimit } = req.body;

  const session = sessionManager.getOrCreateSession(sessionId);
  session.setMode(mode, hybridRamLimit);

  res.json({
    success: true,
    mode: session.mode,
    hybridRamLimit: session.hybridRamLimit
  });
});

router.post('/:sessionId/wipe', (req, res) => {
  const { sessionId } = req.params;
  const session = sessionManager.getSession(sessionId);

  if (session) {
    session.clearImages();
    session.clearPdfs();
  }

  res.json({
    success: true,
    message: 'Session wiped completely'
  });
});

router.post('/:sessionId/cleanup', (req, res) => {
  const { sessionId } = req.params;
  sessionManager.destroySession(sessionId);
  res.status(200).send('Cleaned');
});

router.get('/:sessionId/images', (req, res) => {
  const { sessionId } = req.params;
  const session = sessionManager.getSession(sessionId);

  if (!session) {
    return res.json({ images: [] });
  }

  const images = session.getOrderedImages().map(img => ({
    id: img.id,
    filename: img.filename,
    size: img.size,
    format: img.format,
    width: img.width,
    height: img.height,
    storage: img.storage,
    thumbnail: img.thumbnail,
    rotation: img.rotation,
    crop: img.crop,
    hash: img.hash,
    uploadedAt: img.uploadedAt,
    uploadSeq: img.uploadSeq
  }));

  res.json({ images });
});

router.get('/:sessionId/image/:imageId', async (req, res) => {
  try {
    const { sessionId, imageId } = req.params;
    const session = sessionManager.getSession(sessionId);
    if (!session) {
      return res.status(404).send('Session not found');
    }

    const item = session.images.get(imageId);
    if (!item) {
      return res.status(404).send('Image not found');
    }

    const buffer = await StorageEngine.getImageBuffer(item);
    res.setHeader('Content-Type', item.mimetype || 'image/jpeg');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(buffer);
  } catch (err) {
    res.status(500).send('Error retrieving image: ' + err.message);
  }
});

router.post('/:sessionId/reorder', (req, res) => {
  const { sessionId } = req.params;
  const { order } = req.body;

  const session = sessionManager.getOrCreateSession(sessionId);
  session.reorderImages(order);

  res.json({
    success: true,
    order: session.imageOrder
  });
});

router.delete('/:sessionId/image/:imageId', (req, res) => {
  const { sessionId, imageId } = req.params;
  const session = sessionManager.getSession(sessionId);

  if (session) {
    session.removeImage(imageId);
  }

  res.json({
    success: true,
    deletedId: imageId
  });
});

router.patch('/:sessionId/image/:imageId', (req, res) => {
  const { sessionId, imageId } = req.params;
  const { rotation, crop } = req.body;

  const session = sessionManager.getSession(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const updated = session.updateImage(imageId, { rotation, crop });
  if (!updated) {
    return res.status(404).json({ error: 'Image not found' });
  }

  res.json({
    success: true,
    image: {
      id: updated.id,
      rotation: updated.rotation,
      crop: updated.crop
    }
  });
});

router.get('/:sessionId/pdfs', (req, res) => {
  const { sessionId } = req.params;
  const session = sessionManager.getSession(sessionId);

  if (!session) {
    return res.json({ pdfs: [] });
  }

  const pdfs = session.getOrderedPdfs().map(pdf => ({
    id: pdf.id,
    filename: pdf.filename,
    size: pdf.size,
    pageCount: pdf.pageCount,
    pageRange: pdf.pageRange,
    rotation: pdf.rotation,
    storage: pdf.storage,
    uploadedAt: pdf.uploadedAt,
    uploadSeq: pdf.uploadSeq
  }));

  res.json({ pdfs });
});

router.post('/:sessionId/reorder-pdfs', (req, res) => {
  const { sessionId } = req.params;
  const { order } = req.body;

  const session = sessionManager.getOrCreateSession(sessionId);
  session.reorderPdfs(order);

  res.json({
    success: true,
    order: session.pdfOrder
  });
});

router.delete('/:sessionId/pdf/:pdfId', (req, res) => {
  const { sessionId, pdfId } = req.params;
  const session = sessionManager.getSession(sessionId);

  if (session) {
    session.removePdf(pdfId);
  }

  res.json({
    success: true,
    deletedId: pdfId
  });
});

router.patch('/:sessionId/pdf/:pdfId', (req, res) => {
  const { sessionId, pdfId } = req.params;
  const { rotation, pageRange } = req.body;

  const session = sessionManager.getSession(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const updated = session.updatePdf(pdfId, { rotation, pageRange });
  if (!updated) {
    return res.status(404).json({ error: 'PDF not found' });
  }

  res.json({
    success: true,
    pdf: {
      id: updated.id,
      rotation: updated.rotation,
      pageRange: updated.pageRange
    }
  });
});

export default router;
