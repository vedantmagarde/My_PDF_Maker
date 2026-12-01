import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { config } from './config.js';
import { sessionManager } from './services/sessionManager.js';
import sessionRoutes from './routes/sessionRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import pdfRoutes from './routes/pdfRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    mode: 'offline-local-first',
    uptime: process.uptime(),
    memory: process.memoryUsage()
  });
});

app.use('/api/session', sessionRoutes);
app.use('/api/session', uploadRoutes);
app.use('/api/session', pdfRoutes);

const clientDistPath = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(clientDistPath, 'index.html'));
    }
  });
  console.log(`Static production client enabled from ${clientDistPath}`);
}

sessionManager.wipeAllTempSessions();

setInterval(() => {
  sessionManager.reapStaleSessions();
}, config.STALE_SESSION_SWEEP_INTERVAL_MS);

const shutdown = (signal) => {
  console.log(`\nReceived ${signal}. Cleaning up all ephemeral sessions and temp directories...`);
  sessionManager.wipeAllTempSessions();
  process.exit(0);
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

const server = app.listen(config.PORT, config.HOST, () => {
  console.log(`====================================================`);
  console.log(`  Local-First Offline Image-to-PDF Studio Server`);
  console.log(`  Running at: http://${config.HOST}:${config.PORT}`);
  console.log(`  Temp Sessions Directory: ${config.TEMP_BASE_DIR}`);
  console.log(`  100% Offline & Ephemeral Privacy Enforced`);
  console.log(`====================================================`);
});

server.timeout = 0;
server.requestTimeout = 0;
server.keepAliveTimeout = 300000;
server.headersTimeout = 300000;
