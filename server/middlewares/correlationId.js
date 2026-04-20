/**
 * correlationId.js
 * Injects a unique X-Correlation-Id (trace id) into every request.
 *
 * - Reads from incoming header `x-correlation-id` if provided by a gateway/client.
 * - Otherwise generates a fresh UUID-like id using crypto.randomUUID().
 * - Exposes the value as:
 *     req.correlationId        – for use in controllers / services
 *     res.setHeader(...)       – echoed back to the caller
 */

'use strict';

const { randomUUID } = require('crypto');

/**
 * Express middleware.
 */
function correlationId(req, res, next) {
  const id =
    (req.headers['x-correlation-id'] ||
      req.headers['x-request-id'] ||
      randomUUID())
      .toString()
      .slice(0, 64); // guard against absurdly long incoming values

  req.correlationId = id;
  res.setHeader('X-Correlation-Id', id);

  next();
}

module.exports = correlationId;
