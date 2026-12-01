import sharp from 'sharp';
import crypto from 'crypto';
import heicConvert from 'heic-convert';
import { Jimp } from 'jimp';

export class ImageProcessor {
  static async normalizeBuffer(buffer, filename = '', mimetype = '') {
    const ext = filename.split('.').pop()?.toLowerCase() || '';
    const isHeic = ext === 'heic' || ext === 'heif' || mimetype.includes('heic') || mimetype.includes('heif');

    if (isHeic) {
      try {
        const outputBuffer = await heicConvert({
          buffer,
          format: 'JPEG',
          quality: 0.95
        });
        return { buffer: Buffer.from(outputBuffer), format: 'jpeg' };
      } catch (err) {
        console.warn(`heic-convert failed for ${filename}, trying sharp directly:`, err.message);
      }
    }

    try {
      const metadata = await sharp(buffer).metadata();
      return { buffer, format: metadata.format || ext };
    } catch (sharpError) {
      console.warn(`Sharp direct read failed for ${filename} (${sharpError.message}). Attempting Jimp fallback...`);

      try {
        const image = await Jimp.read(buffer);
        const pngBuffer = await image.getBuffer('image/png');
        return { buffer: pngBuffer, format: 'png' };
      } catch (jimpError) {
        console.error(`Jimp fallback also failed for ${filename}:`, jimpError.message);
        throw new Error(`Unsupported or corrupted image file: ${filename}`);
      }
    }
  }

  static async processNewImage(rawBuffer, filename, mimetype) {
    const hash = crypto.createHash('md5').update(rawBuffer).digest('hex');
    const { buffer: normalizedBuffer, format } = await this.normalizeBuffer(rawBuffer, filename, mimetype);

    const sharpInstance = sharp(normalizedBuffer).rotate();
    const metadata = await sharpInstance.metadata();

    const width = metadata.width || 800;
    const height = metadata.height || 600;

    const thumbBuffer = await sharp(normalizedBuffer)
      .rotate()
      .resize({ width: 300, withoutEnlargement: true })
      .toFormat('webp', { quality: 75 })
      .toBuffer();

    const thumbnail = `data:image/webp;base64,${thumbBuffer.toString('base64')}`;

    return {
      hash,
      normalizedBuffer,
      format,
      width,
      height,
      thumbnail
    };
  }

  static async transformForPdf(buffer, { rotation = 0, crop = null, qualityMode = 'original', quality = 85, dpi = 'original', imgFormat = null, imgWidth = null, imgHeight = null } = {}) {
    const hasTransforms = (rotation && rotation % 360 !== 0) || (crop && crop.width > 0);

    if (qualityMode === 'original' && !hasTransforms) {
      if (imgFormat === 'jpeg' || imgFormat === 'jpg') {
        return { buffer, format: 'jpeg', width: imgWidth, height: imgHeight };
      }
      if (imgFormat === 'png') {
        return { buffer, format: 'png', width: imgWidth, height: imgHeight };
      }

      const meta = await sharp(buffer).metadata();
      if (meta.format === 'jpeg') {
        return { buffer, format: 'jpeg', width: meta.width, height: meta.height };
      }
      if (meta.format === 'png') {
        return { buffer, format: 'png', width: meta.width, height: meta.height };
      }
    }

    let pipeline = sharp(buffer).rotate();

    if (rotation && rotation % 360 !== 0) {
      pipeline = pipeline.rotate(rotation);
    }

    if (crop && crop.width > 0 && crop.height > 0) {
      const meta = await pipeline.metadata();
      const imgW = meta.width || 1000;
      const imgH = meta.height || 1000;

      let left = Math.round(crop.isPercent ? (crop.x / 100) * imgW : crop.x);
      let top = Math.round(crop.isPercent ? (crop.y / 100) * imgH : crop.y);
      let width = Math.round(crop.isPercent ? (crop.width / 100) * imgW : crop.width);
      let height = Math.round(crop.isPercent ? (crop.height / 100) * imgH : crop.height);

      left = Math.max(0, Math.min(left, imgW - 1));
      top = Math.max(0, Math.min(top, imgH - 1));
      width = Math.min(width, imgW - left);
      height = Math.min(height, imgH - top);

      if (width > 5 && height > 5) {
        pipeline = pipeline.extract({ left, top, width, height });
      }
    }

    if (dpi && dpi !== 'original') {
      const targetDpi = parseInt(dpi, 10);
      if (!isNaN(targetDpi) && targetDpi > 0) {
        const maxDimension = targetDpi === 300 ? 3300 : (targetDpi === 150 ? 1650 : 1050);
        pipeline = pipeline.resize({
          width: maxDimension,
          height: maxDimension,
          fit: 'inside',
          withoutEnlargement: true
        });
      }
    }

    const q = Math.max(10, Math.min(100, parseInt(quality, 10) || 85));
    pipeline = pipeline.jpeg({ quality: q, mozjpeg: true });

    const finalBuffer = await pipeline.toBuffer();
    const finalMeta = await sharp(finalBuffer).metadata();

    return {
      buffer: finalBuffer,
      format: 'jpeg',
      width: finalMeta.width || 800,
      height: finalMeta.height || 600
    };
  }
}
