import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const config = {
  PORT: parseInt(process.env.PORT || '5000', 10),
  HOST: process.env.HOST || '127.0.0.1',
  TEMP_BASE_DIR: path.resolve(__dirname, '../../.temp-sessions'),
  DEFAULT_HYBRID_RAM_LIMIT: 512 * 1024 * 1024,
  TELEMETRY_INTERVAL_MS: 1000,
  DISCONNECT_GRACE_PERIOD_MS: 3000,
  STALE_SESSION_SWEEP_INTERVAL_MS: 5 * 60 * 1000,
  STALE_SESSION_MAX_INACTIVE_MS: 30 * 60 * 1000
};
