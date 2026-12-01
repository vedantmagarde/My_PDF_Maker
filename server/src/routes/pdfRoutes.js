import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { sessionManager } from '../services/sessionManager.js';
import { PdfGenerator } from '../services/pdfGenerator.js';
import { PdfMerger } from '../services/pdfMerger.js';

const router = express.Router();

router.post('/:sessionId/start-generate-pdf', async (req, res) => {
  const { sessionId } = req.params;
  const options = req.body || {};

  const session = sessionManager.getSession(sessionId);
  if (!session || session.images.size === 0) {
    return res.status(400).json({ error: 'No images available in session' });
  }

  const abortController = new AbortController();
  session.abortController = abortController;
  session.isBuildingPdf = true;
  session.pdfOptions = options;

  const outFilename = (options.filename || `document-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16)}.pdf`)
    .replace(/[^\w.-]/g, '_');

  const fileId = crypto.randomUUID();
  session.ensureTempDir();
  const tempPdfPath = path.join(session.tempDir, `output-${fileId}.pdf`);
  const fileWriteStream = fs.createWriteStream(tempPdfPath);

  const sendProgress = (progress) => {
    if (session.activeSSE) {
      try {
        session.activeSSE.write(`data: ${JSON.stringify({ type: 'pdf-progress', ...progress })}\n\n`);
      } catch (e) {
      }
    }
  };

  res.json({
    success: true,
    message: 'PDF generation started',
    fileId,
    filename: outFilename
  });

  try {
    sendProgress({ status: 'starting', current: 0, total: session.images.size, percent: 0 });

    await PdfGenerator.generatePdf({
      session,
      outputStream: fileWriteStream,
      options,
      onProgress: (p) => {
        sendProgress({ status: 'building', ...p });
      },
      signal: abortController.signal
    });

    const downloadUrl = `/api/session/${sessionId}/download-pdf/${fileId}?filename=${encodeURIComponent(outFilename)}`;
    sendProgress({
      status: 'completed',
      percent: 100,
      downloadUrl,
      filename: outFilename
    });
  } catch (err) {
    console.error('PDF Generation failed:', err);
    try {
      if (fs.existsSync(tempPdfPath)) {
        fs.unlinkSync(tempPdfPath);
      }
    } catch (e) {
    }
    sendProgress({ status: 'error', error: err.message });
  } finally {
    session.isBuildingPdf = false;
    session.abortController = null;
  }
});

router.post('/:sessionId/start-merge-pdf', async (req, res) => {
  const { sessionId } = req.params;
  const options = req.body || {};

  const session = sessionManager.getSession(sessionId);
  if (!session || session.pdfs.size === 0) {
    return res.status(400).json({ error: 'No PDF files available in session to merge' });
  }

  const abortController = new AbortController();
  session.abortController = abortController;
  session.isBuildingPdf = true;
  session.pdfOptions = options;

  const outFilename = (options.filename || `merged-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16)}.pdf`)
    .replace(/[^\w.-]/g, '_');

  const fileId = crypto.randomUUID();
  session.ensureTempDir();
  const tempPdfPath = path.join(session.tempDir, `merged-output-${fileId}.pdf`);

  const sendProgress = (progress) => {
    if (session.activeSSE) {
      try {
        session.activeSSE.write(`data: ${JSON.stringify({ type: 'pdf-progress', ...progress })}\n\n`);
      } catch (e) {
      }
    }
  };

  res.json({
    success: true,
    message: 'PDF merge started',
    fileId,
    filename: outFilename
  });

  try {
    sendProgress({ status: 'starting', current: 0, total: session.pdfs.size, percent: 0, message: 'Starting PDF merge...' });

    const mergedBuffer = await PdfMerger.merge({
      session,
      options,
      onProgress: (p) => {
        sendProgress({ status: 'building', ...p });
      },
      signal: abortController.signal
    });

    await fs.promises.writeFile(tempPdfPath, mergedBuffer);

    const downloadUrl = `/api/session/${sessionId}/download-merged-pdf/${fileId}?filename=${encodeURIComponent(outFilename)}`;
    sendProgress({
      status: 'completed',
      percent: 100,
      downloadUrl,
      filename: outFilename
    });
  } catch (err) {
    console.error('PDF Merge failed:', err);
    try {
      if (fs.existsSync(tempPdfPath)) {
        fs.unlinkSync(tempPdfPath);
      }
    } catch (e) {
    }
    sendProgress({ status: 'error', error: err.message });
  } finally {
    session.isBuildingPdf = false;
    session.abortController = null;
  }
});

router.get('/:sessionId/download-pdf/:fileId', (req, res) => {
  const { sessionId, fileId } = req.params;
  const filename = req.query.filename || 'document.pdf';

  const session = sessionManager.getSession(sessionId);
  if (!session) {
    return res.status(404).send('Session expired or not found');
  }

  const tempPdfPath = path.join(session.tempDir, `output-${fileId}.pdf`);
  if (!fs.existsSync(tempPdfPath)) {
    return res.status(404).send('Generated PDF file not found or already downloaded');
  }

  const stat = fs.statSync(tempPdfPath);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', stat.size);

  const readStream = fs.createReadStream(tempPdfPath);
  readStream.pipe(res);

  readStream.on('close', () => {
    try {
      if (fs.existsSync(tempPdfPath)) {
        fs.unlinkSync(tempPdfPath);
      }
    } catch (err) {
    }

    if (session.pdfOptions?.autoCleanupAfterDownload) {
      console.log(`Auto-cleanup triggered post-download for session ${sessionId}`);
      session.clearImages();
    }
  });
});

router.get('/:sessionId/download-merged-pdf/:fileId', (req, res) => {
  const { sessionId, fileId } = req.params;
  const filename = req.query.filename || 'merged-document.pdf';

  const session = sessionManager.getSession(sessionId);
  if (!session) {
    return res.status(404).send('Session expired or not found');
  }

  const tempPdfPath = path.join(session.tempDir, `merged-output-${fileId}.pdf`);
  if (!fs.existsSync(tempPdfPath)) {
    return res.status(404).send('Merged PDF file not found or already downloaded');
  }

  const stat = fs.statSync(tempPdfPath);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', stat.size);

  const readStream = fs.createReadStream(tempPdfPath);
  readStream.pipe(res);

  readStream.on('close', () => {
    try {
      if (fs.existsSync(tempPdfPath)) {
        fs.unlinkSync(tempPdfPath);
      }
    } catch (err) {
    }

    if (session.pdfOptions?.autoCleanupAfterDownload) {
      console.log(`Auto-cleanup triggered post-merge-download for session ${sessionId}`);
      session.clearPdfs();
    }
  });
});

router.post('/:sessionId/generate-pdf', async (req, res) => {
  req.setTimeout(0);
  res.setTimeout(0);

  const { sessionId } = req.params;
  const options = req.body || {};

  const session = sessionManager.getSession(sessionId);
  if (!session || session.images.size === 0) {
    return res.status(400).json({ error: 'No images available in session' });
  }

  const abortController = new AbortController();
  session.abortController = abortController;
  session.isBuildingPdf = true;

  const outFilename = (options.filename || `document-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16)}.pdf`)
    .replace(/[^\w.-]/g, '_');

  session.ensureTempDir();
  const tempPdfPath = path.join(session.tempDir, `output-${crypto.randomUUID()}.pdf`);
  const fileWriteStream = fs.createWriteStream(tempPdfPath);

  const sendProgress = (progress) => {
    if (session.activeSSE) {
      try {
        session.activeSSE.write(`data: ${JSON.stringify({ type: 'pdf-progress', ...progress })}\n\n`);
      } catch (e) {
      }
    }
  };

  try {
    sendProgress({ status: 'starting', current: 0, total: session.images.size, percent: 0 });

    await PdfGenerator.generatePdf({
      session,
      outputStream: fileWriteStream,
      options,
      onProgress: (p) => {
        sendProgress({ status: 'building', ...p });
      },
      signal: abortController.signal
    });

    sendProgress({ status: 'completed', percent: 100 });

    const stat = fs.statSync(tempPdfPath);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${outFilename}"`);
    res.setHeader('Content-Length', stat.size);

    const readStream = fs.createReadStream(tempPdfPath);
    readStream.pipe(res);

    readStream.on('close', () => {
      try {
        if (fs.existsSync(tempPdfPath)) {
          fs.unlinkSync(tempPdfPath);
        }
      } catch (err) {
      }

      if (options.autoCleanupAfterDownload) {
        session.clearImages();
      }
    });

  } catch (err) {
    console.error('PDF Generation failed:', err);
    try {
      if (fs.existsSync(tempPdfPath)) {
        fs.unlinkSync(tempPdfPath);
      }
    } catch (e) {
    }

    sendProgress({ status: 'error', error: err.message });

    if (!res.headersSent) {
      res.status(500).json({ error: err.message });
    }
  } finally {
    session.isBuildingPdf = false;
    session.abortController = null;
  }
});

router.post('/:sessionId/cancel-pdf', (req, res) => {
  const { sessionId } = req.params;
  const session = sessionManager.getSession(sessionId);

  if (session && session.abortController) {
    session.abortController.abort();
    session.isBuildingPdf = false;
    return res.json({ success: true, message: 'PDF Generation or Merge cancelled' });
  }

  res.json({ success: true, message: 'No active generation to cancel' });
});

export default router;
