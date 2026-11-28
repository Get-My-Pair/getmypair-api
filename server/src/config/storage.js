/**
 * File storage for uploads (images, documents, videos).
 *
 * - AWS_S3_BUCKET set → Amazon S3 (served via CloudFront when AWS_S3_PUBLIC_URL is set)
 * - Not set (development only) → server/uploads on local disk, served at /uploads
 *
 * Production refuses to start without AWS_S3_BUCKET (see config/env.js).
 * Upload results are { secure_url, public_id } — public_id is the storage key.
 */
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { createReadStream } = require('fs');
const config = require('./env');
const logger = require('../utils/logger');
const { optimizeImage } = require('../utils/imageOptimizer');

const driver = config.AWS_S3_BUCKET ? 's3' : 'local';

const s3 = driver === 's3' ? new S3Client({ region: config.AWS_REGION }) : null;
const s3DirectBaseUrl = `https://${config.AWS_S3_BUCKET}.s3.${config.AWS_REGION}.amazonaws.com`;
const s3PublicBaseUrl = config.AWS_S3_PUBLIC_URL || s3DirectBaseUrl;

const LOCAL_UPLOAD_DIR = path.resolve(__dirname, '../../uploads');
const localPublicBaseUrl = `${String(config.API_PUBLIC_BASE_URL).replace(/\/+$/, '')}/uploads`;
/**
 * URL the phone can actually load. cdn.getmypair.com is not in DNS, and the
 * bucket blocks public reads, so clients fetch bytes from this API instead.
 */
const clientMediaBaseUrl = `${String(config.API_PUBLIC_BASE_URL).replace(/\/+$/, '')}/api/media`;

/** Keys contain a timestamp/uuid and are never overwritten, so they can be cached forever. */
const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

if (driver === 's3') {
  logger.info(`File storage: S3 (${config.AWS_S3_BUCKET}, ${s3PublicBaseUrl})`);
} else {
  logger.warn(`File storage: local disk (${LOCAL_UPLOAD_DIR}) — set AWS_S3_BUCKET to use S3`);
}

const EXTENSION_BY_TYPE = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/tiff': 'tiff',
  'image/bmp': 'bmp',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/avif': 'avif',
  'image/x-icon': 'ico',
  'application/pdf': 'pdf',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
  'video/3gpp': '3gp',
  'video/x-msvideo': 'avi',
};

const normalizeMime = (mime) => {
  const m = String(mime || '').trim().toLowerCase();
  return m === 'image/jpg' ? 'image/jpeg' : m;
};

/** Detect type from file signature; clients often send application/octet-stream. */
const sniffContentType = (buffer) => {
  if (!buffer || buffer.length < 12) return '';
  const ascii = (start, end) => buffer.toString('latin1', start, end);
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png';
  if (ascii(0, 4) === 'GIF8') return 'image/gif';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 11) === 'AVI') return 'video/x-msvideo';
  if (ascii(0, 4) === '%PDF') return 'application/pdf';
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) return 'video/webm';
  if (ascii(4, 8) === 'ftyp') {
    const brand = ascii(8, 12);
    if (['heic', 'heix', 'hevc', 'hevx'].includes(brand)) return 'image/heic';
    if (['mif1', 'msf1'].includes(brand)) return 'image/heif';
    if (['avif', 'avis'].includes(brand)) return 'image/avif';
    if (brand === 'qt  ') return 'video/quicktime';
    if (brand.startsWith('3g')) return 'video/3gpp';
    return 'video/mp4';
  }
  const head = ascii(0, Math.min(buffer.length, 256)).trimStart();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) return 'image/svg+xml';
  if (buffer[0] === 0x49 && buffer[1] === 0x49 && buffer[2] === 0x2a) return 'image/tiff';
  if (buffer[0] === 0x4d && buffer[1] === 0x4d && buffer[2] === 0x00) return 'image/tiff';
  if (buffer[0] === 0x42 && buffer[1] === 0x4d) return 'image/bmp';
  return '';
};

const resolveContentType = (buffer, declared) =>
  sniffContentType(buffer) || normalizeMime(declared) || 'application/octet-stream';

const safeSegment = (value) =>
  String(value || '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^[-.]+|-+$/g, '')
    .slice(0, 150);

const buildKey = (folder, publicId, ext) => {
  const dir = String(folder || 'getmypair')
    .split('/')
    .map(safeSegment)
    .filter(Boolean)
    .join('/');
  const name = safeSegment(publicId) || `${Date.now()}-${crypto.randomUUID()}`;
  return `${dir}/${name}${ext ? `.${ext}` : ''}`;
};

const encodeKey = (key) => key.split('/').map(encodeURIComponent).join('/');

/** Absolute path inside LOCAL_UPLOAD_DIR, or null if the key escapes it. */
const localPathForKey = (key) => {
  const target = path.resolve(LOCAL_UPLOAD_DIR, key);
  return target.startsWith(LOCAL_UPLOAD_DIR + path.sep) ? target : null;
};

const putObject = async (key, body, contentType) => {
  if (driver === 's3') {
    try {
      await s3.send(
        new PutObjectCommand({
          Bucket: config.AWS_S3_BUCKET,
          Key: key,
          Body: body,
          ContentType: contentType,
          CacheControl: IMMUTABLE_CACHE_CONTROL,
        })
      );
    } catch (error) {
      logger.error(`S3 upload error (${key}): ${error.message}`);
      throw error;
    }
    return `${s3PublicBaseUrl}/${encodeKey(key)}`;
  }

  const target = localPathForKey(key);
  if (!target) throw new Error('Invalid storage key');
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, body);
  return `${localPublicBaseUrl}/${encodeKey(key)}`;
};

/**
 * Upload a file buffer.
 * @param {Buffer} fileBuffer
 * @param {Object} options
 * @param {String} options.folder - e.g. 'getmypair/profiles'
 * @param {String} [options.public_id] - file name without extension
 * @param {String} [options.resource_type] - 'image' | 'video' | 'raw' | 'auto' ('raw' skips image optimization)
 * @param {Array}  [options.transformation] - [{ width, height, quality }] size limit for images
 * @param {String} [options.contentType] - multer req.file.mimetype (sniffed from bytes when missing)
 * @returns {Promise<{ secure_url: String, public_id: String }>}
 */
const uploadFile = async (fileBuffer, options = {}) => {
  if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length === 0) {
    throw new Error('Empty file');
  }

  let body = fileBuffer;
  let contentType = resolveContentType(fileBuffer, options.contentType);

  if (contentType.startsWith('image/') && options.resource_type !== 'raw') {
    const result = await optimizeImage(body, contentType, options.transformation);
    body = result.buffer;
    contentType = result.contentType;
  }

  const ext = EXTENSION_BY_TYPE[contentType] || '';
  const key = buildKey(options.folder, options.public_id, ext);
  const url = await putObject(key, body, contentType);

  return {
    secure_url: url,
    url,
    public_id: key,
    key,
    bytes: body.length,
    format: ext,
    content_type: contentType,
    resource_type: contentType.startsWith('application/') ? 'raw' : contentType.split('/')[0],
    provider: driver,
  };
};

/** Storage key for a URL we issued (S3, CDN, API media, or local /uploads), else null. */
const getStorageKeyFromUrl = (url) => {
  if (!url) return null;
  const value = String(url);
  const bases = [
    clientMediaBaseUrl,
    config.AWS_S3_PUBLIC_URL,
    'https://cdn.getmypair.com',
    s3DirectBaseUrl,
    localPublicBaseUrl,
  ];
  const base = bases.find((prefix) => prefix && value.startsWith(`${prefix}/`));
  if (!base) return null;
  try {
    return decodeURIComponent(value.slice(base.length + 1).split(/[?#]/)[0]) || null;
  } catch {
    return null;
  }
};

/** Only keys this app writes. Rejects traversal and other buckets' paths. */
const isSafeStorageKey = (key) =>
  typeof key === 'string' &&
  key.startsWith('getmypair/') &&
  !key.includes('..') &&
  !key.includes('\\') &&
  /^getmypair\/[a-zA-Z0-9._/-]+$/.test(key);

/**
 * Turn a stored S3/CDN/local URL into a URL on this API.
 * Unknown strings (external links, data URLs) are left unchanged.
 */
const rewriteFileUrls = (value) => {
  if (typeof value === 'string') {
    const key = getStorageKeyFromUrl(value);
    if (!key || !isSafeStorageKey(key)) return value;
    return `${clientMediaBaseUrl}/${encodeKey(key)}`;
  }
  if (Array.isArray(value)) return value.map(rewriteFileUrls);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = rewriteFileUrls(v);
    return out;
  }
  return value;
};

/**
 * Open a stored object for streaming to the client.
 * @returns {Promise<{ stream: import('stream').Readable, contentType: string, contentLength: number|null }|null>}
 */
const openStoredObject = async (key) => {
  if (!isSafeStorageKey(key)) return null;

  if (driver === 's3') {
    const out = await s3.send(new GetObjectCommand({ Bucket: config.AWS_S3_BUCKET, Key: key }));
    return {
      stream: out.Body,
      contentType: out.ContentType || 'application/octet-stream',
      contentLength: out.ContentLength ?? null,
    };
  }

  const target = localPathForKey(key);
  if (!target) return null;
  try {
    await fs.access(target);
  } catch {
    return null;
  }
  const ext = path.extname(target).slice(1).toLowerCase();
  const contentType =
    Object.entries(EXTENSION_BY_TYPE).find(([, e]) => e === ext)?.[0] || 'application/octet-stream';
  const stat = await fs.stat(target);
  return {
    stream: createReadStream(target),
    contentType,
    contentLength: stat.size,
  };
};

/** Delete a previously uploaded file by its public URL. Unknown URLs (data URLs, external links) are ignored. */
const deleteFileByUrl = async (url) => {
  const key = getStorageKeyFromUrl(url);
  if (!key) return { result: 'skipped' };

  if (driver === 's3') {
    try {
      await s3.send(new DeleteObjectCommand({ Bucket: config.AWS_S3_BUCKET, Key: key }));
      logger.info(`S3 delete: ${key}`);
      return { result: 'ok' };
    } catch (error) {
      logger.error(`S3 delete error (${key}): ${error.message}`);
      throw error;
    }
  }

  const target = localPathForKey(key);
  if (!target) return { result: 'skipped' };
  await fs.unlink(target).catch((err) => {
    if (err.code !== 'ENOENT') throw err;
  });
  return { result: 'ok' };
};

/** Turn a base64 data URL (data:image/png;base64,...) into a stored file. */
const uploadDataUrl = async (dataUrl, options = {}) => {
  const match = String(dataUrl || '').match(/^data:([a-zA-Z0-9.+/-]+);base64,(.+)$/s);
  if (!match) throw new Error('Invalid data URL');
  const buffer = Buffer.from(match[2].replace(/\s/g, ''), 'base64');
  return uploadFile(buffer, { contentType: match[1], ...options });
};

/**
 * Store a data URL and return its file URL. On any failure the data URL itself is returned,
 * so a storage outage never blocks a submission.
 */
const persistDataUrl = async (dataUrl, options = {}) => {
  const value = String(dataUrl || '');
  if (!value.startsWith('data:')) return value;
  try {
    const uploaded = await uploadDataUrl(value, options);
    return uploaded.secure_url || value;
  } catch (err) {
    logger.warn(`Data URL kept inline (${options.folder || 'getmypair'}): ${err.message}`);
    return value;
  }
};

module.exports = {
  driver,
  uploadFile,
  uploadDataUrl,
  persistDataUrl,
  deleteFileByUrl,
  getStorageKeyFromUrl,
  isSafeStorageKey,
  rewriteFileUrls,
  openStoredObject,
  sniffContentType,
};
