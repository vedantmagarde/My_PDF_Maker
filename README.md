# Local-First Offline Image-to-PDF Studio

A production-grade, 100% offline, privacy-hardened web application running on `localhost` that converts an unlimited number of images (any format) into customizable, optionally password-protected PDFs.

---

## Key Features & Architecture

### 1. 100% Offline & Ephemeral Privacy
- **Zero Network Outbound:** All libraries, fonts, and assets are locally bundled via npm. Operates with Wi-Fi completely turned off.
- **Strict Ephemeral Privacy Policy:** Zero image buffers, thumbnails, user passwords, or generated PDFs are stored in MongoDB or persistent databases. All data is tied to the browser tab session.
- **No Artificial Upload Limits:** Handles hundreds or thousands of high-resolution images and multi-gigabyte batches using chunked batch uploads and streaming PDF generation without Node.js Out-Of-Memory (OOM) errors.

### 2. Tri-Engine Storage Selector
Switch dynamically between storage modes to balance speed, RAM consumption, and disk usage:
- **RAM Only Mode:** Image buffers remain strictly in Node.js heap memory (`Map<sessionId, ...>`). Zero disk writes for maximum privacy and speed. Displays an alert if system free RAM drops below 15%.
- **SSD Only Mode:** Streams uploaded files directly to session-isolated temporary disk storage (`.temp-sessions/<sessionId>/`). Flat RAM footprint even for 1,000+ high-res images.
- **Hybrid Mode (RAM + SSD Spillover) [Default]:** Caches images in RAM up to a user-configurable limit (default: 512 MB). Once exceeded or if host RAM is low, automatically spills subsequent images over to SSD temporary storage.

### 3. Real-Time Resource Telemetry (Live HUD)
Persistent live HUD updated every second via Server-Sent Events (`/api/session/:sessionId/telemetry`):
- **RAM Consumption:** App Process RSS & Heap, Current Session Image Buffers in RAM, and host system RAM usage bar.
- **SSD / Temp Storage:** Current Session Temp Storage size (`.temp-sessions/<sessionId>/`) and available free disk space on host drive (`fs.statfs`).
- **Active Mode Badge:** Live status badge indicating current mode (`RAM`, `SSD`, or `Hybrid (Spilled X MB)`).
- **Manual "Wipe Session Now" Button:** Instantly clears session images, unlinks SSD temp files, flushes memory buffers, and resets metrics to 0 MB.

### 4. Universal Image Processing Pipeline
- **Formats Supported:** `.jpg`, `.jpeg`, `.png`, `.webp`, `.bmp`, `.tiff`, `.tif`, `.avif`, `.gif` (first frame), `.heic`/`.heif`, `.jfif`.
- **Decoding Engine:** `sharp` for high-speed local processing and EXIF auto-orientation (`rotate()`). Includes automatic fallback decoders (`heic-convert` and `jimp`) for exotic formats or platforms without native libheif binaries.
- **Optimized Upload UX:** Drag & drop zone, multi-file selector, and folder picker (`webkitdirectory`), with concurrency-limited batch uploading (5 concurrent files per chunk) to prevent browser freezes.

### 5. Sorting, Previews & Centered Lightbox Modal
- **Natural Alphanumeric Sorting:** `Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })` ensures natural ordering (`page2.png` before `page10.png`).
- **Sorting Options:** Name (A → Z, Z → A), Date Modified (Newest/Oldest), File Size (Largest/Smallest).
- **Drag-and-Drop Reordering:** Smooth thumbnail reordering using `@dnd-kit` with dynamic `Page 1`, `Page 2`, ... badges.
- **Bulk Actions:** Multi-select checkboxes, Select All / Deselect All, Bulk 90° Rotate, and Bulk Delete.
- **Duplicate Badge:** Warns if identical images (MD5 hash / filename) are uploaded.
- **Centered Lightbox Pop-Up Modal:**
  - High-resolution preview with zoom in/out (50% to 300%).
  - 90° CW / CCW rotation controls.
  - Interactive non-destructive crop tool.
  - Keyboard navigation (Left/Right arrows, `Esc` to close).
  - Quick image removal.

### 6. PDF Quality, Compression & Password Encryption
- **Quality Modes:**
  - **Original Quality (Lossless):** Embeds original raw JPEG bytes or lossless PNG directly without re-compression.
  - **Custom Compression Mode:** Quality slider (10% to 100%), DPI presets (Original, 300 High, 150 Balanced, 96 Compact), and dynamic estimated PDF size indicator.
- **Layout Geometry:**
  - Page Sizes: `Fit to Image (Auto)`, `A4`, `US Letter`, `Legal`.
  - Orientation: `Auto (Match each image)`, `Portrait`, `Landscape`.
  - Margins: `None (0px)`, `Small (0.25 in)`, `Medium (0.5 in)`, `Large (0.75 in)`.
  - Background Fill: White or Black.
- **Pre-Export Password Encryption:**
  - Strong PDF encryption (`userPassword`, `ownerPassword`, permissions, PDF 1.7) via `pdfkit`.
  - Show/hide password eye icon with live strength indicator.
  - Confirm password validation with mismatch warnings.
  - Permissions controls: Allow Printing, Allow Copying Text/Images.
- **Streaming Generation:** Streamed page-by-page directly into PDFKit with real-time SSE progress bar (`Processing image X of Y...`) and Cancel/Abort support.

### 7. PDF Merge & Compression Studio (Dual Mode Toggle)
Switch seamlessly using the header mode toggle between **Images to PDF** and **Merge PDFs**:
- **Unlimited PDF Merging:** Upload unlimited PDF documents with sequential drag-and-drop reordering.
- **Custom Page Ranges:** Select specific pages per document (e.g. `all` or `1-3, 5, 8-10`).
- **Batch Rotation:** Rotate pages in any document by 90° increments.
- **Merge Compression Modes:**
  - **Lossless / Fast Mode:** Preserves vector fonts, text, and original images with PDF object stream compression.
  - **Custom Compression Mode:** Re-compresses internal image streams using `sharp` based on selected Quality (10%-100%) and DPI presets (300, 150, 96 DPI), drastically reducing scanned PDF file sizes.
- **Merged PDF Encryption:** Optionally encrypt the merged document with AES-256 password protection and permissions.
- **Ephemeral Storage & Telemetry:** Full integration with RAM Only, SSD Only, and Hybrid spillover storage modes and live telemetry.

### 8. Guaranteed 4-Layer Automatic Cleanup (Zero Wasted Storage)
1. **Tab Close / Refresh Hook:** `pagehide` and `beforeunload` listeners trigger `navigator.sendBeacon('/api/session/<sessionId>/cleanup')`.
2. **SSE Connection Drop Detection:** Express detects tab close via `req.on('close')`. After a 3-second grace timer, automatically flushes RAM buffers and deletes `.temp-sessions/<sessionId>/`.
3. **Post-Download Auto-Cleanup Option:** Checkbox (enabled by default) to wipe temporary files and RAM buffers immediately after download stream completes.
4. **Server Startup & Graceful Shutdown Sweep:**
   - On server startup, wipes all stale `.temp-sessions/`.
   - Listens to `SIGINT` and `SIGTERM` to clean directories before exit.
   - Background reaper sweeps abandoned sessions every 5 minutes.

---

## Getting Started

### Prerequisites
- Node.js 18+ (tested on Node.js v24.16.0)
- npm 9+

### Installation
Dependencies are already installed. If starting from scratch:
```bash
npm install
npm install --prefix server
npm install --prefix client
```

### Running the Studio

#### 🚀 Instant Launch via Windows Search or Desktop Shortcut
1. Press the **Windows Key** on your keyboard.
2. Type **`PDF Studio`** or **`Offline Image-to-PDF Studio`**.
3. Hit **Enter** (or double-click the **Offline Image-to-PDF Studio** icon on your Desktop).
   - This automatically boots the backend & frontend servers and opens your browser directly to `http://localhost:5173`!
4. To stop the servers anytime, run **`Stop-PDF-Studio.bat`** or search **`Stop PDF Studio`** in Windows Search.

#### Manual Scripts:
- **`Launch-PDF-Studio.bat`**: Double-click to start both servers and launch browser.
- **`Stop-PDF-Studio.bat`**: Double-click to terminate processes on ports 5000 and 5173.

#### Development Mode (Terminal):
```bash
npm run dev
```
- Client: `http://localhost:5173`
- Backend API: `http://localhost:5000`

#### Production Standalone Mode (Single Process):
```bash
npm run build
npm start
```
- Open `http://localhost:5000` directly in any web browser. Express serves both the production client bundle and API endpoints.

#### Run Automated End-to-End Verification Tests:
```bash
npm test
```
Tests all 7 key flows:
1. Health check & 100% offline configuration.
2. Real-time Telemetry (RAM, disk free space, process metrics).
3. RAM Only, SSD Only, and Hybrid storage allocations.
4. Natural sorting (A-Z, Z-A), image rotation, crop coordinates, and full previews.
5. Lossless Original Quality PDF generation.
6. Encrypted & password-protected PDF export.
7. 4-Layer cleanup architecture (verifying `.temp-sessions/` is completely empty).
