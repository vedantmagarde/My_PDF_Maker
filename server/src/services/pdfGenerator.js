import PDFDocument from 'pdfkit';
import { StorageEngine } from './storageEngine.js';
import { ImageProcessor } from './imageProcessor.js';

const PAGE_SIZES = {
  a4: [595.28, 841.89],
  letter: [612.00, 792.00],
  legal: [612.00, 1008.00]
};

const MARGINS = {
  none: 0,
  small: 18,
  medium: 36,
  large: 54
};

export class PdfGenerator {
  static async generatePdf({
    session,
    outputStream,
    options = {},
    onProgress = null,
    signal = null
  }) {
    const images = session.getOrderedImages();
    if (!images || images.length === 0) {
      throw new Error('No images in session to generate PDF');
    }

    const {
      pageSize = 'fit',
      orientation = 'auto',
      margin = 'none',
      background = 'white',
      qualityMode = 'original',
      quality = 85,
      dpi = 'original',
      title = '',
      author = '',
      encrypted = false,
      password = '',
      allowPrinting = true,
      allowCopying = true
    } = options;

    const marginPt = MARGINS[margin] ?? 0;

    const docOptions = {
      autoFirstPage: false,
      info: {
        Title: title || 'Document',
        Author: author || 'Offline PDF Studio',
        Creator: 'Local-First Offline Image-to-PDF Studio'
      }
    };

    if (encrypted && password && password.trim().length > 0) {
      docOptions.userPassword = password;
      docOptions.ownerPassword = password;
      docOptions.permissions = {
        printing: allowPrinting ? 'highResolution' : false,
        modifying: false,
        copying: allowCopying === true,
        annotating: false
      };
      docOptions.pdfVersion = '1.7';
    }

    const doc = new PDFDocument(docOptions);
    doc.pipe(outputStream);

    const total = images.length;

    for (let i = 0; i < total; i++) {
      if (signal?.aborted) {
        doc.end();
        throw new Error('PDF Generation aborted by user');
      }

      const imgItem = images[i];

      if (onProgress) {
        onProgress({
          current: i + 1,
          total,
          percent: Math.round(((i + 1) / total) * 100),
          filename: imgItem.filename
        });
      }

      const rawBuffer = await StorageEngine.getImageBuffer(imgItem);

      const { buffer, format, width: imgW, height: imgH } =
        await ImageProcessor.transformForPdf(rawBuffer, {
          rotation: imgItem.rotation || 0,
          crop: imgItem.crop,
          qualityMode,
          quality,
          dpi,
          imgFormat: imgItem.format,
          imgWidth: imgItem.width,
          imgHeight: imgItem.height
        });

      let pageW = 0;
      let pageH = 0;
      let drawW = imgW;
      let drawH = imgH;

      if (pageSize === 'fit') {
        pageW = imgW + marginPt * 2;
        pageH = imgH + marginPt * 2;
        drawW = imgW;
        drawH = imgH;
        doc.addPage({
          size: [pageW, pageH],
          margins: { top: 0, bottom: 0, left: 0, right: 0 }
        });
      } else if (pageSize === 'uniform-width') {
        pageW = 595.28;
        const targetContentW = Math.max(10, pageW - marginPt * 2);
        const scale = targetContentW / imgW;
        drawW = targetContentW;
        drawH = imgH * scale;
        pageH = drawH + marginPt * 2;
        doc.addPage({
          size: [pageW, pageH],
          margins: { top: 0, bottom: 0, left: 0, right: 0 }
        });
      } else {
        const baseDim = PAGE_SIZES[pageSize.toLowerCase()] || PAGE_SIZES.a4;
        let [w, h] = baseDim;

        let effectiveOrientation = orientation;
        if (effectiveOrientation === 'auto') {
          effectiveOrientation = imgW > imgH ? 'landscape' : 'portrait';
        }

        if (effectiveOrientation === 'landscape') {
          pageW = Math.max(w, h);
          pageH = Math.min(w, h);
        } else {
          pageW = Math.min(w, h);
          pageH = Math.max(w, h);
        }

        doc.addPage({
          size: [pageW, pageH],
          margins: { top: 0, bottom: 0, left: 0, right: 0 }
        });
      }

      if (background === 'black') {
        doc.rect(0, 0, pageW, pageH).fill('#000000');
      } else {
        doc.rect(0, 0, pageW, pageH).fill('#ffffff');
      }

      const availW = pageW - marginPt * 2;
      const availH = pageH - marginPt * 2;

      if (pageSize !== 'fit' && pageSize !== 'uniform-width') {
        const scale = Math.min(availW / imgW, availH / imgH);
        drawW = imgW * scale;
        drawH = imgH * scale;
      }

      const drawX = marginPt + (availW - drawW) / 2;
      const drawY = marginPt + (availH - drawH) / 2;

      doc.image(buffer, drawX, drawY, {
        width: drawW,
        height: drawH
      });
    }

    doc.end();

    return new Promise((resolve, reject) => {
      outputStream.on('finish', resolve);
      outputStream.on('error', reject);
    });
  }
}
