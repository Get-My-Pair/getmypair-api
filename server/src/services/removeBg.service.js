/**
 * Footwear background removal via the Photoroom Remove Background API.
 * https://docs.photoroom.com/remove-background-api-basic-plan
 *
 * The API key stays on the server and is never shipped to the mobile app.
 *
 * Any problem on Photoroom's side or ours (not configured, no credits, rate limit,
 * timeout, outage) returns 503 so the mobile app keeps the original photo instead of
 * blocking the upload. Only unreadable images return 400.
 */

const config = require('../config/env');
const logger = require('../utils/logger');

const PHOTOROOM_ENDPOINT = 'https://sdk.photoroom.com/v1/segment';
const REQUEST_TIMEOUT_MS = 60_000;

function isConfigured() {
  return Boolean(config.PHOTOROOM_API_KEY && String(config.PHOTOROOM_API_KEY).trim());
}

function unavailable(message) {
  const err = new Error(message);
  err.statusCode = 503;
  return err;
}

function fileNameFor(mimeType) {
  const mime = String(mimeType || '').toLowerCase();
  if (mime.includes('png')) return 'footwear.png';
  if (mime.includes('webp')) return 'footwear.webp';
  return 'footwear.jpg';
}

/** Photoroom error bodies are JSON ({ detail } or { message }); fall back to raw text. */
async function readErrorDetail(response) {
  const text = await response.text().catch(() => '');
  try {
    const body = JSON.parse(text);
    return body.detail || body.message || body.error || text;
  } catch (_) {
    return text;
  }
}

/**
 * @param {Buffer} imageBuffer
 * @param {string} [mimeType]
 * @returns {Promise<Buffer>} PNG cutout bytes (transparent background)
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

  const form = new FormData();
  form.append('format', 'png');
  form.append('size', 'hd'); // 4 MP: plenty for the app, faster than 'full'
  form.append('crop', 'true'); // trim to the shoe so the preview fills the frame
  form.append(
    'image_file',
    new Blob([imageBuffer], { type: mimeType || 'image/jpeg' }),
    fileNameFor(mimeType),
  );

  let response;
  try {
    response = await fetch(PHOTOROOM_ENDPOINT, {
      method: 'POST',
      headers: {
        'x-api-key': String(config.PHOTOROOM_API_KEY).trim(),
        Accept: 'image/png, application/json',
      },
      body: form,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    logger.warn(`Photoroom request failed: ${err.message}`);
    throw unavailable('Background removal is temporarily unavailable');
  }

  if (!response.ok) {
    const detail = await readErrorDetail(response);
    logger.warn(`Photoroom HTTP ${response.status}: ${String(detail).slice(0, 300)}`);

    if (response.status === 400 || response.status === 413 || response.status === 422) {
      const err = new Error(
        response.status === 413 ? 'Image is too large' : 'Could not read this image',
      );
      err.statusCode = 400;
      throw err;
    }
    // 401/403 bad key, 402 out of credits, 429 rate limit, 5xx outage: not the user's fault.
    throw unavailable('Background removal is temporarily unavailable');
  }

  const png = Buffer.from(await response.arrayBuffer());
  const isPng =
    png.length >= 8 && png[0] === 0x89 && png[1] === 0x50 && png[2] === 0x4e && png[3] === 0x47;
  if (!isPng) {
    logger.warn(`Photoroom returned a non-PNG body (${response.headers.get('content-type')})`);
    throw unavailable('Background removal is temporarily unavailable');
  }
  return png;
}

module.exports = {
  isConfigured,
  removeBackground,
};
