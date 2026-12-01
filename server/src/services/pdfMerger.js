import fs from 'fs';
import zlib from 'zlib';
import { PDFDocument, degrees, PDFName, PDFRawStream } from 'pdf-lib';
import sharp from 'sharp';
import { encryptPDF } from '@pdfsmaller/pdf-encrypt';
import { StorageEngine } from './storageEngine.js';

function unfilterPNG(decompressed, width, height, channels, bpc = 8) {
  const bytesPerPixel = Math.ceil((channels * bpc) / 8);
  const rowBytes = width * bytesPerPixel;
  const stride = 1 + rowBytes;
  if (decompressed.length < height * stride) {
    throw new Error('Buffer too small for PNG predictor');
  }
  const out = Buffer.alloc(height * rowBytes);
  for (let y = 0; y < height; y++) {
    const filterType = decompressed[y * stride];
    const rowOffset = y * rowBytes;
    const srcRowOffset = y * stride + 1;
    for (let x = 0; x < rowBytes; x++) {
      const rawByte = decompressed[srcRowOffset + x];
      const left = x >= bytesPerPixel ? out[rowOffset + x - bytesPerPixel] : 0;
      const up = y > 0 ? out[(y - 1) * rowBytes + x] : 0;
      const upLeft = (y > 0 && x >= bytesPerPixel) ? out[(y - 1) * rowBytes + x - bytesPerPixel] : 0;
      let recon = rawByte;
      if (filterType === 1) {
        recon = (rawByte + left) & 0xff;
      } else if (filterType === 2) {
        recon = (rawByte + up) & 0xff;
      } else if (filterType === 3) {
        recon = (rawByte + Math.floor((left + up) / 2)) & 0xff;
      } else if (filterType === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        const pr = (pa <= pb && pa <= pc) ? left : (pb <= pc ? up : upLeft);
        recon = (rawByte + pr) & 0xff;
      }
      out[rowOffset + x] = recon;
    }
  }
  return out;
}

export class PdfMerger {
  static parsePageRange(rangeStr, totalPages) {
    if (!rangeStr || rangeStr.trim().toLowerCase() === 'all') {
      return Array.from({ length: totalPages }, (_, i) => i);
    }

    const indices = new Set();
    const parts = rangeStr.split(',');

    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;

      if (trimmed.includes('-')) {
        const [startStr, endStr] = trimmed.split('-');
        const start = parseInt(startStr, 10);
        const end = parseInt(endStr, 10);
        if (!isNaN(start) && !isNaN(end)) {
          const from = Math.max(1, Math.min(start, end));
          const to = Math.min(totalPages, Math.max(start, end));
          for (let p = from; p <= to; p++) {
            indices.add(p - 1);
          }
        }
      } else {
        const p = parseInt(trimmed, 10);
        if (!isNaN(p) && p >= 1 && p <= totalPages) {
          indices.add(p - 1);
        }
      }
    }

    const sorted = Array.from(indices).sort((a, b) => a - b);
    return sorted.length > 0 ? sorted : Array.from({ length: totalPages }, (_, i) => i);
  }

  static normalizePages(mergedDoc, pageSizeMode) {
    const TARGET_WIDTH = 595.28;
    const A4_HEIGHT = 841.89;

    for (const page of mergedDoc.getPages()) {
      try {
        const cropBox = page.getCropBox();
        if (!cropBox || cropBox.width <= 0 || cropBox.height <= 0) continue;

        const rot = ((page.getRotation().angle % 360) + 360) % 360;
        const swapped = rot === 90 || rot === 270;
        const visualW = swapped ? cropBox.height : cropBox.width;
        const visualH = swapped ? cropBox.width : cropBox.height;

        if (pageSizeMode === 'uniform-width') {
          const factor = TARGET_WIDTH / visualW;
          if (Math.abs(factor - 1) < 0.001 && cropBox.x === 0 && cropBox.y === 0) {
            continue;
          }

          if (cropBox.x !== 0 || cropBox.y !== 0) {
            page.translateContent(-cropBox.x, -cropBox.y);
          }
          page.scaleContent(factor, factor);
          page.scaleAnnotations(factor, factor);

          const newW = cropBox.width * factor;
          const newH = cropBox.height * factor;
          page.setMediaBox(0, 0, newW, newH);
          page.setCropBox(0, 0, newW, newH);
          if (page.node.BleedBox()) page.setBleedBox(0, 0, newW, newH);
          if (page.node.TrimBox()) page.setTrimBox(0, 0, newW, newH);
          if (page.node.ArtBox()) page.setArtBox(0, 0, newW, newH);
        } else if (pageSizeMode === 'a4') {
          const factor = Math.min(TARGET_WIDTH / visualW, A4_HEIGHT / visualH);
          const boxW = swapped ? A4_HEIGHT : TARGET_WIDTH;
          const boxH = swapped ? TARGET_WIDTH : A4_HEIGHT;
          const offsetX = (boxW - cropBox.width * factor) / 2;
          const offsetY = (boxH - cropBox.height * factor) / 2;

          if (cropBox.x !== 0 || cropBox.y !== 0) {
            page.translateContent(-cropBox.x, -cropBox.y);
          }
          page.scaleContent(factor, factor);
          page.scaleAnnotations(factor, factor);
          if (offsetX !== 0 || offsetY !== 0) {
            page.translateContent(offsetX, offsetY);
          }

          page.setMediaBox(0, 0, boxW, boxH);
          page.setCropBox(0, 0, boxW, boxH);
          if (page.node.BleedBox()) page.setBleedBox(0, 0, boxW, boxH);
          if (page.node.TrimBox()) page.setTrimBox(0, 0, boxW, boxH);
          if (page.node.ArtBox()) page.setArtBox(0, 0, boxW, boxH);
        }
      } catch (err) {
      }
    }
  }

  static async merge({
    session,
    options = {},
    onProgress = null,
    signal = null
  }) {
    const pdfItems = session.getOrderedPdfs();
    if (!pdfItems || pdfItems.length === 0) {
      throw new Error('No PDF files in session to merge');
    }

    const {
      qualityMode = 'original',
      quality = 80,
      dpi = 'original',
      pageSizeMode = 'uniform-width',
      title = '',
      author = '',
      encrypted = false,
      password = '',
      allowPrinting = true,
      allowCopying = true
    } = options;

    const mergedDoc = await PDFDocument.create();
    const totalFiles = pdfItems.length;
    let totalPagesMerged = 0;

    for (let i = 0; i < totalFiles; i++) {
      if (signal?.aborted) {
        throw new Error('PDF merge aborted by user');
      }

      const item = pdfItems[i];
      if (onProgress) {
        onProgress({
          status: 'merging',
          currentFile: i + 1,
          totalFiles,
          filename: item.filename,
          percent: Math.round(((i + 1) / totalFiles) * 80)
        });
      }

      const pdfBuffer = await StorageEngine.getPdfBuffer(item);
      const subDoc = await PDFDocument.load(pdfBuffer, { ignoreEncryption: true });
      const totalPagesInSub = subDoc.getPageCount();

      const pageIndices = this.parsePageRange(item.pageRange, totalPagesInSub);
      const copiedPages = await mergedDoc.copyPages(subDoc, pageIndices);

      for (const page of copiedPages) {
        if (item.rotation && item.rotation % 360 !== 0) {
          const currentRotation = page.getRotation().angle;
          page.setRotation(degrees((currentRotation + item.rotation) % 360));
        }
        mergedDoc.addPage(page);
        totalPagesMerged++;
      }
    }

    if (pageSizeMode === 'uniform-width' || pageSizeMode === 'a4') {
      this.normalizePages(mergedDoc, pageSizeMode);
    }

    if (title) mergedDoc.setTitle(title);
    if (author) mergedDoc.setAuthor(author);
    mergedDoc.setCreator('Local-First Offline Image-to-PDF Studio');
    mergedDoc.setProducer('Local-First Offline Image-to-PDF Studio');

    if (qualityMode === 'custom') {
      if (onProgress) {
        onProgress({
          status: 'compressing',
          percent: 85,
          message: 'Compressing embedded images...'
        });
      }

      const context = mergedDoc.context;
      const targetQuality = Math.max(10, Math.min(100, parseInt(quality, 10) || 80));

      let totalImages = 0;
      let compressedImages = 0;
      let bytesSaved = 0;

      for (const [ref, obj] of context.enumerateIndirectObjects()) {
        if (obj instanceof PDFRawStream) {
          const dict = obj.dict;
          const subtype = dict.lookup(PDFName.of('Subtype'));
          if (subtype?.toString() !== '/Image') continue;

          totalImages++;
          const filter = dict.lookup(PDFName.of('Filter'));
          const filterStr = filter ? filter.toString() : '';
          const isDCT = filterStr.includes('DCTDecode');
          const isFlate = filterStr.includes('FlateDecode');

          const widthObj = dict.lookup(PDFName.of('Width'));
          const heightObj = dict.lookup(PDFName.of('Height'));
          const origWidth = widthObj ? Number(widthObj.toString()) : null;
          const origHeight = heightObj ? Number(heightObj.toString()) : null;

          const hasSMask = dict.has(PDFName.of('SMask'));

          let maxDim = null;
          if (dpi && dpi !== 'original' && !hasSMask) {
            const targetDpi = parseInt(dpi, 10);
            if (!isNaN(targetDpi) && targetDpi > 0) {
              maxDim = targetDpi === 300 ? 3300 : (targetDpi === 150 ? 1650 : 1050);
            }
          }

          if (isDCT) {
            try {
              let pipeline = sharp(obj.contents);
              if (maxDim) {
                pipeline = pipeline.resize({ width: maxDim, height: maxDim, fit: 'inside', withoutEnlargement: true });
              }
              const { data: recompressed, info } = await pipeline
                .jpeg({ quality: targetQuality, mozjpeg: true })
                .toBuffer({ resolveWithObject: true });

              if (recompressed.length < obj.contents.length) {
                bytesSaved += (obj.contents.length - recompressed.length);
                obj.contents = recompressed;
                dict.set(PDFName.of('Length'), context.obj(recompressed.length));
                if (info.width && info.height) {
                  dict.set(PDFName.of('Width'), context.obj(info.width));
                  dict.set(PDFName.of('Height'), context.obj(info.height));
                }
                compressedImages++;
              }
            } catch (err) {
            }
          } else if (isFlate && origWidth && origHeight) {
            try {
              const csObj = dict.lookup(PDFName.of('ColorSpace'));
              const csStr = csObj ? csObj.toString() : '';
              let channels = 3;
              if (csStr.includes('Gray')) channels = 1;
              else if (csStr.includes('CMYK')) channels = 4;

              const bpcObj = dict.lookup(PDFName.of('BitsPerComponent'));
              const bpc = bpcObj ? Number(bpcObj.toString()) : 8;
              if (bpc !== 8) continue;

              const decompressed = zlib.inflateSync(obj.contents);
              let rawPixels = null;

              const expectedDirect = origWidth * origHeight * channels;
              const stride = 1 + origWidth * channels;
              const expectedPNG = origHeight * stride;

              if (decompressed.length === expectedDirect) {
                rawPixels = decompressed;
              } else if (decompressed.length >= expectedPNG) {
                rawPixels = unfilterPNG(decompressed, origWidth, origHeight, channels, bpc);
              }

              if (rawPixels) {
                let pipeline = sharp(rawPixels, {
                  raw: { width: origWidth, height: origHeight, channels }
                });

                if (channels === 4) {
                  pipeline = pipeline.toColorspace('srgb');
                }

                if (maxDim) {
                  pipeline = pipeline.resize({ width: maxDim, height: maxDim, fit: 'inside', withoutEnlargement: true });
                }

                const { data: recompressed, info } = await pipeline
                  .jpeg({ quality: targetQuality, mozjpeg: true })
                  .toBuffer({ resolveWithObject: true });

                if (recompressed.length < obj.contents.length) {
                  bytesSaved += (obj.contents.length - recompressed.length);
                  obj.contents = recompressed;
                  dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
                  dict.delete(PDFName.of('DecodeParms'));
                  dict.set(PDFName.of('ColorSpace'), channels === 1 ? PDFName.of('DeviceGray') : PDFName.of('DeviceRGB'));
                  dict.set(PDFName.of('Length'), context.obj(recompressed.length));
                  if (info.width && info.height) {
                    dict.set(PDFName.of('Width'), context.obj(info.width));
                    dict.set(PDFName.of('Height'), context.obj(info.height));
                  }
                  compressedImages++;
                }
              }
            } catch (err) {
            }
          }
        }
      }

      console.log(`[PdfMerger] Compressed ${compressedImages}/${totalImages} images. Saved ${(bytesSaved / 1024).toFixed(1)} KB.`);
    }

    if (onProgress) {
      onProgress({
        status: 'saving',
        percent: 95,
        message: 'Finalizing PDF output...'
      });
    }

    let mergedBytes = await mergedDoc.save({ useObjectStreams: true });

    if (encrypted && password && password.trim().length > 0) {
      if (onProgress) {
        onProgress({
          status: 'encrypting',
          percent: 98,
          message: 'Encrypting PDF...'
        });
      }

      const encryptedBytes = await encryptPDF(mergedBytes, password, {
        ownerPassword: password,
        permissions: {
          printing: allowPrinting ? 'highResolution' : false,
          modifying: false,
          copying: allowCopying === true
        }
      });
      mergedBytes = encryptedBytes;
    }

    return Buffer.from(mergedBytes);
  }
}
