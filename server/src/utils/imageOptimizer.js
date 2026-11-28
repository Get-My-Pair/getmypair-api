/**
 * Server-side image resize/compress before upload to S3.
 * Never throws: if sharp is unavailable or the image cannot be decoded, the original is returned.
 */
const logger = require('./logger');

let sharp = null;
try {
  // eslint-disable-next-line global-require
  sharp = require('sharp');
  sharp.cache(false);
} catch (err) {
  logger.warn(`sharp not available, images will be stored unoptimized: ${err.message}`);
}

const DEFAULT_MAX_DIMENSION = 2000;
const DEFAULT_QUALITY = 80;

/** Only formats sharp can re-encode without losing animation/vector data. */
const OPTIMIZABLE = new Set(['image/jpeg', 'image/png', 'image/webp']);

/**
 * Read the size limit from a transformation option ([{ width, height, crop: 'limit', quality }]).
 */
const limitsFromTransformation = (transformation) => {
  const t = Array.isArray(transformation) ? transformation[0] : transformation;
  const width = Number(t?.width) || DEFAULT_MAX_DIMENSION;
  const height = Number(t?.height) || DEFAULT_MAX_DIMENSION;
  const quality = Number(t?.quality) || DEFAULT_QUALITY;
  return { width, height, quality };
};

/**
 * @param {Buffer} buffer
 * @param {String} contentType - image/jpeg | image/png | image/webp (others are passed through)
 * @param {Object|Array} [transformation] - size limit, e.g. [{ width: 500, height: 500 }]
 * @returns {Promise<{ buffer: Buffer, contentType: String, optimized: Boolean }>}
 */
const optimizeImage = async (buffer, contentType, transformation) => {
  if (!sharp || !OPTIMIZABLE.has(contentType)) {
    return { buffer, contentType, optimized: false };
  }

  const { width, height, quality } = limitsFromTransformation(transformation);

  try {
    let pipeline = sharp(buffer, { failOn: 'none' })
      .rotate()
      .resize({ width, height, fit: 'inside', withoutEnlargement: true });

    if (contentType === 'image/jpeg') {
      pipeline = pipeline.jpeg({ quality, mozjpeg: true, progressive: true });
    } else if (contentType === 'image/png') {
      pipeline = pipeline.png({ compressionLevel: 8, adaptiveFiltering: true });
    } else {
      pipeline = pipeline.webp({ quality });
    }

    const output = await pipeline.toBuffer();
    if (output.length >= buffer.length) {
      return { buffer, contentType, optimized: false };
    }
    return { buffer: output, contentType, optimized: true };
  } catch (err) {
    logger.warn(`Image optimization skipped: ${err.message}`);
    return { buffer, contentType, optimized: false };
  }
};

module.exports = { optimizeImage };
