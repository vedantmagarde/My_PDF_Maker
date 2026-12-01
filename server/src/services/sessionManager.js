import fs from 'fs';
import path from 'path';
import os from 'os';
import { config } from '../config.js';

class Session {
  constructor(id) {
    this.id = id;
    this.mode = 'hybrid';
    this.hybridRamLimit = config.DEFAULT_HYBRID_RAM_LIMIT;

    this.images = new Map();
    this.imageOrder = [];
    this.nextImageSeq = 1;

    this.pdfs = new Map();
    this.pdfOrder = [];
    this.nextPdfSeq = 1;

    this.createdAt = Date.now();
    this.lastActive = Date.now();
    this.tempDir = path.join(config.TEMP_BASE_DIR, id);
    this.disconnectTimer = null;
    this.activeSSE = null;
    this.isBuildingPdf = false;
    this.abortController = null;
    this.pdfOptions = null;
  }

  touch() {
    this.lastActive = Date.now();
  }

  setMode(mode, hybridRamLimit) {
    if (['ram', 'ssd', 'hybrid'].includes(mode)) {
      this.mode = mode;
    }
    if (typeof hybridRamLimit === 'number' && hybridRamLimit > 0) {
      this.hybridRamLimit = hybridRamLimit;
    }
    this.touch();
  }

  ensureTempDir() {
    if (!fs.existsSync(this.tempDir)) {
      fs.mkdirSync(this.tempDir, { recursive: true });
    }
  }

  addImage(imageItem) {
    if (imageItem.uploadSeq === undefined) {
      imageItem.uploadSeq = this.nextImageSeq++;
    }
    this.images.set(imageItem.id, imageItem);
    if (!this.imageOrder.includes(imageItem.id)) {
      this.imageOrder.push(imageItem.id);
    }
    this.touch();
  }

  removeImage(imageId) {
    const item = this.images.get(imageId);
    if (item) {
      if (item.filePath && fs.existsSync(item.filePath)) {
        try {
          fs.unlinkSync(item.filePath);
        } catch (err) {
          console.error(`Failed to unlink image ${item.filePath}:`, err.message);
        }
      }
      this.images.delete(imageId);
      this.imageOrder = this.imageOrder.filter(id => id !== imageId);
    }
    this.touch();
  }

  clearImages() {
    for (const [id, item] of this.images) {
      if (item.filePath && fs.existsSync(item.filePath)) {
        try {
          fs.unlinkSync(item.filePath);
        } catch (err) {
        }
      }
    }
    this.images.clear();
    this.imageOrder = [];
    this.touch();
  }

  reorderImages(newOrder) {
    if (Array.isArray(newOrder)) {
      const validIds = newOrder.filter(id => this.images.has(id));
      for (const id of this.imageOrder) {
        if (!validIds.includes(id) && this.images.has(id)) {
          validIds.push(id);
        }
      }
      this.imageOrder = validIds;
    }
    this.touch();
  }

  updateImage(imageId, updates) {
    const item = this.images.get(imageId);
    if (!item) return null;

    if (typeof updates.rotation === 'number') {
      item.rotation = (updates.rotation % 360 + 360) % 360;
    }
    if (updates.crop !== undefined) {
      item.crop = updates.crop;
    }
    this.touch();
    return item;
  }

  getOrderedImages() {
    return this.imageOrder
      .map(id => this.images.get(id))
      .filter(Boolean);
  }

  addPdf(pdfItem) {
    if (pdfItem.uploadSeq === undefined) {
      pdfItem.uploadSeq = this.nextPdfSeq++;
    }
    this.pdfs.set(pdfItem.id, pdfItem);
    if (!this.pdfOrder.includes(pdfItem.id)) {
      this.pdfOrder.push(pdfItem.id);
    }
    this.touch();
  }

  removePdf(pdfId) {
    const item = this.pdfs.get(pdfId);
    if (item) {
      if (item.filePath && fs.existsSync(item.filePath)) {
        try {
          fs.unlinkSync(item.filePath);
        } catch (err) {
          console.error(`Failed to unlink pdf ${item.filePath}:`, err.message);
        }
      }
      this.pdfs.delete(pdfId);
      this.pdfOrder = this.pdfOrder.filter(id => id !== pdfId);
    }
    this.touch();
  }

  clearPdfs() {
    for (const [id, item] of this.pdfs) {
      if (item.filePath && fs.existsSync(item.filePath)) {
        try {
          fs.unlinkSync(item.filePath);
        } catch (err) {
        }
      }
    }
    this.pdfs.clear();
    this.pdfOrder = [];
    this.touch();
  }

  reorderPdfs(newOrder) {
    if (Array.isArray(newOrder)) {
      const validIds = newOrder.filter(id => this.pdfs.has(id));
      for (const id of this.pdfOrder) {
        if (!validIds.includes(id) && this.pdfs.has(id)) {
          validIds.push(id);
        }
      }
      this.pdfOrder = validIds;
    }
    this.touch();
  }

  updatePdf(pdfId, updates) {
    const item = this.pdfs.get(pdfId);
    if (!item) return null;

    if (typeof updates.rotation === 'number') {
      item.rotation = (updates.rotation % 360 + 360) % 360;
    }
    if (typeof updates.pageRange === 'string') {
      item.pageRange = updates.pageRange.trim() || 'all';
    }
    this.touch();
    return item;
  }

  getOrderedPdfs() {
    return this.pdfOrder
      .map(id => this.pdfs.get(id))
      .filter(Boolean);
  }

  getRamUsage() {
    let bytes = 0;
    for (const item of this.images.values()) {
      if (item.storage === 'ram' && item.buffer) {
        bytes += item.buffer.length;
      }
    }
    for (const item of this.pdfs.values()) {
      if (item.storage === 'ram' && item.buffer) {
        bytes += item.buffer.length;
      }
    }
    return bytes;
  }

  getDiskUsage() {
    let bytes = 0;
    if (fs.existsSync(this.tempDir)) {
      try {
        const files = fs.readdirSync(this.tempDir);
        for (const file of files) {
          const filePath = path.join(this.tempDir, file);
          const stat = fs.statSync(filePath);
          if (stat.isFile()) {
            bytes += stat.size;
          }
        }
      } catch (err) {
      }
    }
    return bytes;
  }

  cleanup() {
    if (this.disconnectTimer) {
      clearTimeout(this.disconnectTimer);
      this.disconnectTimer = null;
    }
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.clearImages();
    this.clearPdfs();
    if (fs.existsSync(this.tempDir)) {
      try {
        fs.rmSync(this.tempDir, { recursive: true, force: true });
      } catch (err) {
      }
    }
    if (this.activeSSE) {
      try {
        this.activeSSE.end();
      } catch (e) {
      }
      this.activeSSE = null;
    }
  }
}

class SessionManager {
  constructor() {
    this.sessions = new Map();
    this.ensureBaseTempDir();
  }

  ensureBaseTempDir() {
    if (!fs.existsSync(config.TEMP_BASE_DIR)) {
      fs.mkdirSync(config.TEMP_BASE_DIR, { recursive: true });
    }
  }

  wipeAllTempSessions() {
    try {
      if (fs.existsSync(config.TEMP_BASE_DIR)) {
        fs.rmSync(config.TEMP_BASE_DIR, { recursive: true, force: true });
      }
      fs.mkdirSync(config.TEMP_BASE_DIR, { recursive: true });
      console.log('Cleaned and re-initialized temp sessions root directory');
    } catch (err) {
      console.error('Error wiping temp sessions directory:', err);
    }
  }

  getOrCreateSession(sessionId) {
    if (!sessionId) {
      sessionId = 'default-session';
    }
    let session = this.sessions.get(sessionId);
    if (!session) {
      session = new Session(sessionId);
      this.sessions.set(sessionId, session);
    }
    session.touch();
    return session;
  }

  getSession(sessionId) {
    return this.sessions.get(sessionId) || null;
  }

  destroySession(sessionId) {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.cleanup();
      this.sessions.delete(sessionId);
      console.log(`Destroyed session ${sessionId}`);
    }
  }

  handleSSEConnect(sessionId, res) {
    const session = this.getOrCreateSession(sessionId);
    if (session.disconnectTimer) {
      clearTimeout(session.disconnectTimer);
      session.disconnectTimer = null;
      console.log(`Cancelled disconnect timer for session ${sessionId} (reconnected)`);
    }
    session.activeSSE = res;
  }

  handleSSEDisconnect(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    session.activeSSE = null;
    console.log(`SSE disconnected for session ${sessionId}. Starting ${config.DISCONNECT_GRACE_PERIOD_MS}ms grace timer...`);

    if (session.disconnectTimer) {
      clearTimeout(session.disconnectTimer);
    }

    session.disconnectTimer = setTimeout(() => {
      console.log(`Grace period expired for session ${sessionId}. Executing cleanup.`);
      this.destroySession(sessionId);
    }, config.DISCONNECT_GRACE_PERIOD_MS);
  }

  reapStaleSessions() {
    const now = Date.now();
    for (const [id, session] of this.sessions.entries()) {
      if (now - session.lastActive > config.STALE_SESSION_MAX_INACTIVE_MS && !session.activeSSE) {
        console.log(`Reaping stale session ${id} (inactive for >30m)`);
        this.destroySession(id);
      }
    }
  }

  getTelemetry(sessionId) {
    const mem = process.memoryUsage();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const systemRamUsedPercent = Math.round(((totalMem - freeMem) / totalMem) * 100);
    const systemFreePercent = Math.round((freeMem / totalMem) * 100);
    const isLowRamWarning = systemFreePercent < 15;

    let sessionRamBytes = 0;
    let sessionDiskBytes = 0;
    let activeMode = 'hybrid';
    let spilledDiskBytes = 0;

    const session = this.sessions.get(sessionId);
    if (session) {
      sessionRamBytes = session.getRamUsage();
      sessionDiskBytes = session.getDiskUsage();
      activeMode = session.mode;

      if (session.mode === 'hybrid') {
        for (const item of session.images.values()) {
          if (item.storage === 'ssd') {
            spilledDiskBytes += item.size || 0;
          }
        }
        for (const item of session.pdfs.values()) {
          if (item.storage === 'ssd') {
            spilledDiskBytes += item.size || 0;
          }
        }
      }
    }

    let availableDiskBytes = 0;
    let totalDiskBytes = 0;
    try {
      const stats = fs.statfsSync(process.cwd());
      availableDiskBytes = stats.bavail * stats.bsize;
      totalDiskBytes = stats.blocks * stats.bsize;
    } catch (e) {
      availableDiskBytes = 50 * 1024 * 1024 * 1024;
      totalDiskBytes = 500 * 1024 * 1024 * 1024;
    }

    return {
      timestamp: Date.now(),
      process: {
        rss: mem.rss,
        heapTotal: mem.heapTotal,
        heapUsed: mem.heapUsed,
        external: mem.external
      },
      system: {
        totalMem,
        freeMem,
        usedPercent: systemRamUsedPercent,
        isLowRamWarning
      },
      disk: {
        available: availableDiskBytes,
        total: totalDiskBytes,
        usedPercent: totalDiskBytes ? Math.round(((totalDiskBytes - availableDiskBytes) / totalDiskBytes) * 100) : 0
      },
      session: {
        id: sessionId,
        mode: activeMode,
        ramBytes: sessionRamBytes,
        diskBytes: sessionDiskBytes,
        spilledDiskBytes: spilledDiskBytes,
        imageCount: session ? session.images.size : 0,
        pdfCount: session ? session.pdfs.size : 0
      }
    };
  }
}

export const sessionManager = new SessionManager();
