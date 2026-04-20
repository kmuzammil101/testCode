/**
 * validate.js
 * Lightweight request-body / query validation middleware.
 * No extra npm dependencies – pure JS rule descriptors.
 *
 * Usage:
 *   const { validate, rules } = require('../middlewares/validate');
 *   router.post('/create', validate(rules.createCustomer), CustomerController.createCustomer);
 */

'use strict';

// ─── helpers ───────────────────────────────────────────────────────────────

const EMAIL_RE    = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE      = /^https?:\/\/.+/i;
// A basic Stellar/Diamante public-key validator (G + 55 base-32 chars)
const PUB_KEY_RE  = /^G[A-Z2-7]{55}$/;

/**
 * Check one field value against a descriptor.
 * Returns an error string if invalid, or null if valid.
 *
 * @param {string} field   - human-readable field name
 * @param {*}      value   - the value to check
 * @param {object} desc    - rule descriptor
 */
function checkField(field, value, desc) {
  const missing =
    value === undefined || value === null || value === '';

  if (desc.required && missing) {
    return `${field} is required`;
  }

  // If the field is optional and missing, skip further checks
  if (missing) return null;

  if (desc.type === 'string' && typeof value !== 'string') {
    return `${field} must be a string`;
  }

  if (desc.type === 'boolean' && typeof value !== 'boolean') {
    return `${field} must be a boolean`;
  }

  if (desc.type === 'array' && !Array.isArray(value)) {
    return `${field} must be an array`;
  }

  if (desc.type === 'string') {
    const trimmed = value.trim();

    if (desc.minLength && trimmed.length < desc.minLength) {
      return `${field} must be at least ${desc.minLength} characters`;
    }

    if (desc.maxLength && trimmed.length > desc.maxLength) {
      return `${field} must be at most ${desc.maxLength} characters`;
    }

    if (desc.email && !EMAIL_RE.test(trimmed)) {
      return `${field} must be a valid email address`;
    }

    if (desc.url && !URL_RE.test(trimmed)) {
      return `${field} must be a valid URL (http/https)`;
    }

    if (desc.pubKey && !PUB_KEY_RE.test(trimmed)) {
      return `${field} must be a valid Diamante public key`;
    }
  }

  if (desc.type === 'array' && desc.minItems && value.length < desc.minItems) {
    return `${field} must contain at least ${desc.minItems} item(s)`;
  }

  if (desc.custom) {
    return desc.custom(value);  // returns string (error) or null
  }

  return null;
}

// ─── middleware factory ─────────────────────────────────────────────────────

/**
 * Returns an Express middleware that validates `req.body` against `schema`.
 *
 * @param {Object<string, object>} schema - map of field -> rule descriptor
 * @param {'body'|'query'|'params'} [source='body']
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const data = req[source] || {};
    const errors = [];

    for (const [field, desc] of Object.entries(schema)) {
      const err = checkField(field, data[field], desc);
      if (err) errors.push(err);
    }

    if (errors.length > 0) {
      return res.status(422).json({
        result : 'error',
        code   : 422,
        desc   : 'Validation failed',
        errors,
      });
    }

    next();
  };
}

// ─── rule presets ──────────────────────────────────────────────────────────

const rules = {
  /** POST /customers/create */
  createCustomer: {
    name: {
      type: 'string',
      required: true,
      minLength: 1,
      maxLength: 100,
    },
    companyEmail: {
      type: 'string',
      required: true,
      email: true,
      maxLength: 254,
    },
    walletAddress: {
      type: 'string',
      required: true,
      minLength: 26,
      maxLength: 100,
    },
  },

  /** POST /customers/login */
  loginCustomer: {
    walletAddress: {
      type: 'string',
      required: true,
      minLength: 26,
      maxLength: 100,
    },
  },

  /** POST /customers/sendotp */
  sendOtp: {
    email: {
      type: 'string',
      required: true,
      email: true,
    },
    otp: {
      type: 'string',
      required: true,
      minLength: 4,
      maxLength: 10,
    },
  },

  /** POST /customers/sendmoney */
  sendMoney: {
    key: {
      type: 'string',
      required: true,
      pubKey: true,
    },
  },

  /** POST /questions */
  createQuestion: {
    productName: {
      type: 'string',
      required: true,
      minLength: 1,
      maxLength: 200,
    },
    productDescription: {
      type: 'string',
      required: true,
      minLength: 1,
      maxLength: 2000,
    },
    productImageUrl: {
      type: 'string',
      required: true,
      url: true,
    },
    isOrderIdTracking: {
      type: 'boolean',
      required: true,
    },
    questions: {
      type: 'array',
      required: true,
      minItems: 1,
    },
  },
};

module.exports = { validate, rules };
