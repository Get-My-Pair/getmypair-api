/**
 * Public file fetch for objects stored in S3 (or local uploads in development).
 * Image.network on the phone does not send an auth header, and the bucket is private,
 * so this route streams the object with the server's own credentials.
 */
const express = require('express');
const logger = require('../utils/logger');
const { isSafeStorageKey, openStoredObject } = require('../config/storage');

const router = express.Router();

router.get(/.*/, async (req, res) => {
  const marker = '/api/media/';
  const pathOnly = String(req.originalUrl || '').split('?')[0];
  const at = pathOnly.indexOf(marker);
  if (at === -1) return res.status(404).end();
  let key = pathOnly.slice(at + marker.length);
  try {
    key = decodeURIComponent(key);
  } catch {
    return res.status(400).end();
  }
  if (!isSafeStorageKey(key)) return res.status(404).end();

  try {
    const file = await openStoredObject(key);
    if (!file) return res.status(404).end();

    res.setHeader('Content-Type', file.contentType || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    if (file.contentLength != null) {
      res.setHeader('Content-Length', String(file.contentLength));
    }

    const stream = file.stream;
    stream.on('error', (err) => {
      logger.error(`Media stream error (${key}): ${err.message}`);
      if (!res.headersSent) res.status(404).end();
      else res.destroy();
    });
    return stream.pipe(res);
  } catch (err) {
    const missing = err.name === 'NoSuchKey' || err.$metadata?.httpStatusCode === 404;
    if (!missing) logger.error(`Media fetch error (${key}): ${err.message}`);
    if (!res.headersSent) return res.status(missing ? 404 : 502).end();
    return undefined;
  }
});

module.exports = router;
