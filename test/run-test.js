import { spawn } from 'child_process';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const ok = await new Promise((resolve) => {
        const req = http.get(url, (res) => {
          resolve(res.statusCode === 200);
        });
        req.on('error', (err) => {
          resolve(false);
        });
      });
      if (ok) return true;
    } catch (e) {
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function main() {
  console.log('Spawning backend server...');
  const serverProc = spawn('node', ['server/src/index.js'], {
    stdio: 'inherit',
    cwd: path.resolve(__dirname, '..')
  });

  serverProc.on('error', (err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });

  const isReady = await waitForServer('http://127.0.0.1:5000/api/health');
  if (!isReady) {
    console.error('Server did not become ready within timeout');
    serverProc.kill();
    process.exit(1);
  }

  console.log('Server is healthy! Running e2e-verify.js...');
  const testProc = spawn('node', ['test/e2e-verify.js'], {
    stdio: 'inherit',
    cwd: path.resolve(__dirname, '..')
  });

  testProc.on('close', (code) => {
    console.log(`Verification tests finished with code ${code}. Stopping server...`);
    serverProc.kill();
    process.exit(code);
  });
}

main();
