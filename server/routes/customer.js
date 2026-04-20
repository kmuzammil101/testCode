/**
 * routes/customer.js  (hardened)
 *
 * Wires validation middleware and per-endpoint rate limiters before handing
 * off to CustomerController.
 */

'use strict';

const { Router }    = require('express');
const CustomerController = require('../controller/customer');
const { validate, rules }            = require('../middlewares/validate');
const { loginLimiter, sendOtpLimiter, sendMoneyLimiter } = require('../middlewares/rateLimiters');

const router = Router();

// POST /api/customers/create
router.post(
  '/create',
  validate(rules.createCustomer),
  CustomerController.createCustomer
);

// POST /api/customers/login  — rate limited
router.post(
  '/login',
  loginLimiter,
  validate(rules.loginCustomer),
  CustomerController.loginCustomer
);

// POST /api/customers/sendotp  — rate limited
router.post(
  '/sendotp',
  sendOtpLimiter,
  validate(rules.sendOtp),
  CustomerController.sendOtp
);

// POST /api/customers/sendmoney  — rate limited
router.post(
  '/sendmoney',
  sendMoneyLimiter,
  validate(rules.sendMoney),
  CustomerController.sendMoney
);

// GET /api/customers/getbalance?pkey=...
router.get('/getbalance', CustomerController.getBalance);

// GET /api/customers/getall
router.get('/getall', CustomerController.getAll);

module.exports = router;
