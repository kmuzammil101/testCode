/**
 * rateLimiters.js
 * Targeted rate-limit strategies for sensitive endpoints.
 *
 * Usage:
 *   const { loginLimiter, sendOtpLimiter, sendMoneyLimiter } = require('../middlewares/rateLimiters');
 *   router.post('/login',    loginLimiter,    CustomerController.loginCustomer);
 */

'use strict';

const rateLimit = require('express-rate-limit');

// ── helper to build a limiter ──────────────────────────────────────────────

function buildLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders : true,   // RateLimit-* headers (RFC draft 7)
    legacyHeaders   : false,   // suppress X-RateLimit-* headers
    skipSuccessfulRequests: false,
    handler: (req, res) => {
      res.status(429).json({
        result  : 'error',
        code    : 429,
        desc    : message,
        retryAfter: Math.ceil(windowMs / 1000) + 's',
      });
    },
  });
}

// ── strategy presets ───────────────────────────────────────────────────────

/**
 * Login: 10 attempts per 10 minutes per IP.
 * Prevents brute-force wallet enumeration.
 */
const loginLimiter = buildLimiter({
  windowMs : 10 * 60 * 1000,   // 10 min
  max      : 10,
  message  : 'Too many login attempts. Please try again in 10 minutes.',
});

/**
 * Send OTP: 5 requests per 5 minutes per IP.
 * Prevents OTP flooding / email spam abuse.
 */
const sendOtpLimiter = buildLimiter({
  windowMs : 5 * 60 * 1000,    // 5 min
  max      : 5,
  message  : 'Too many OTP requests. Please try again in 5 minutes.',
});

/**
 * Send Money: 20 requests per 15 minutes per IP.
 * Prevents rapid transaction spam on the blockchain faucet.
 */
const sendMoneyLimiter = buildLimiter({
  windowMs : 15 * 60 * 1000,   // 15 min
  max      : 20,
  message  : 'Too many payment requests. Please slow down.',
});

module.exports = { loginLimiter, sendOtpLimiter, sendMoneyLimiter };
