/**
 * Footwear background removal via the GetMyPair rembg service (bgremover/).
 *
 * Production: the service runs on the same EC2 box under PM2 and listens only on
 * 127.0.0.1:8001, so BG_REMOVER_URL=http://127.0.0.1:8001. The shared key stays on
 * the server and is never shipped to the mobile app.
 *
 * Any infrastructure problem (not configured, unreachable, timeout) returns 503 so
 * the mobile app keeps the original photo instead of blocking the upload.
 * Bad images return 400.
 */

const config = require('../config/env');
const logger = require('../utils/logger');

// Queueing behind other cutouts + processing. Mobile waits 90s; Nginx allows 120s.
const REQUEST_TIMEOUT_MS = 80_000;

function isConfigured() {
  return Boolean(
    String(config.BG_REMOVER_URL || '').trim() && String(config.BG_REMOVER_KEY || '').trim(),
  );
}

function unavailable(message) {
  const err = new Error(message);
  err.statusCode = 503;
  return err;
}

/**
 * @param {Buffer} imageBuffer
 * @param {string} [mimeType]
 * @returns {Promise<Buffer>} PNG cutout bytes
 */
async function removeBackground(imageBuffer, mimeType = 'image/jpeg') {
  if (!isConfigured()) {
    throw unavailable('Background removal is not configured on the server');
  }
  if (!imageBuffer || !Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
    const err = new Error('Image file is required');
    err.statusCode = 400;
    throw err;
  }

  const baseUrl = String(config.BG_REMOVER_URL).trim().replace(/\/+$/, '');

  let response;
  try {
    response = await fetch(`${baseUrl}/remove`, {
      method: 'POST',
      headers: {
        'Content-Type': mimeType || 'image/jpeg',
        'X-Service-Key': config.BG_REMOVER_KEY,
      },
      body: imageBuffer,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    logger.warn(`Background remover unreachable: ${err.message}`);
    throw unavailable('Background removal is temporarily unavailable');
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    logger.warn(`Background remover HTTP ${response.status}: ${text.slice(0, 200)}`);

    if (response.status === 400 || response.status === 413) {
      const err = new Error(response.status === 413 ? 'Image is too large' : 'Could not read this image');
      err.statusCode = 400;
      throw err;
    }
    // 401/403 = service key mismatch (misconfiguration); 5xx = service trouble.
    throw unavailable('Background removal is temporarily unavailable');
  }

  const png = Buffer.from(await response.arrayBuffer());
  const isPng = png.length >= 8 && png[0] === 0x89 && png[1] === 0x50 && png[2] === 0x4e && png[3] === 0x47;
  if (!isPng) {
    logger.warn('Background remover returned a non-PNG body');
    throw unavailable('Background removal is temporarily unavailable');
  }
  return png;
}

module.exports = {
  isConfigured,
  removeBackground,
};
