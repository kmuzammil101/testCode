/**
 * controller/customer.js  (hardened)
 *
 * Thin HTTP layer — all business logic lives in CustomerService.
 *
 * Changes vs. original:
 *  - Removed all direct DB / nodemailer / blockchain code
 *  - Added explicit 409 for duplicate email/wallet on signup
 *  - Added explicit 401 on login (wallet not found)
 *  - All functions wrapped with wrapAsync → errors forwarded to global handler
 *  - No hardcoded credentials
 */

'use strict';

const { wrapAsync }      = require('../lib/wrapAsync');
const CustomerService    = require('../services/customer');

// ── createCustomer ─────────────────────────────────────────────────────────

const createCustomer = async (req, res) => {
  const { name, companyEmail, walletAddress } = req.body;

  // 409 – duplicate email
  if (await CustomerService.existsByEmail(companyEmail)) {
    return res.status(409).json({
      result : 'error',
      code   : 409,
      desc   : 'A customer with this email already exists.',
    });
  }

  // 409 – duplicate wallet
  if (await CustomerService.existsByWallet(walletAddress)) {
    return res.status(409).json({
      result : 'error',
      code   : 409,
      desc   : 'A customer with this wallet address already exists.',
    });
  }

  // Delegate blockchain account creation to the service
  const { pkey, skey } = await CustomerService.createBlockchainAccount();

  const payload = {
    name,
    email         : companyEmail.toLowerCase().trim(),
    walletAddress : walletAddress.trim(),
    type          : 'user',
    pkey,
    skey,
  };

  const customer = await CustomerService.create(payload);

  return res.status(201).json({
    message    : 'Signup successful!',
    customerId : customer._id,
    pkey,
  });
};

// ── loginCustomer ──────────────────────────────────────────────────────────

const loginCustomer = async (req, res) => {
  const wallet = req.body.walletAddress.trim();

  const user = await CustomerService.getOne({ walletAddress: wallet });

  if (!user) {
    return res.status(401).json({
      result : 'error',
      code   : 401,
      desc   : 'Wallet address not found. Please sign up first.',
    });
  }

  return res.status(200).json({
    message : 'Login successful!',
    user,
  });
};

// ── sendOtp ────────────────────────────────────────────────────────────────

const sendOtp = async (req, res) => {
  const { email, otp } = req.body;

  // Delegate email dispatch to the service (async, awaited for proper error propagation)
  await CustomerService.sendOtpEmail(email, otp);

  return res.status(200).json({ message: 'OTP sent successfully!' });
};

// ── sendMoney ──────────────────────────────────────────────────────────────

const sendMoney = async (req, res) => {
  const { key } = req.body;

  const txResult = await CustomerService.transferDiam(key);

  return res.status(200).json({
    message : `Payment of ${txResult.amount} DIAM made to ${txResult.to} successfully`,
    status  : true,
    hash    : txResult.hash,
  });
};

// ── getBalance ─────────────────────────────────────────────────────────────

const getBalance = async (req, res) => {
  const pkey = (req.query.pkey || '').trim();

  if (!pkey) {
    return res.status(422).json({
      result : 'error',
      code   : 422,
      desc   : 'Query parameter `pkey` is required.',
    });
  }

  const { balance, assetType } = await CustomerService.fetchBalance(pkey);

  return res.status(200).json({ balance, assetType, status: true });
};

// ── getAll ─────────────────────────────────────────────────────────────────

const getAll = async (req, res) => {
  const customers = await CustomerService.getAll();
  return res.status(200).json(customers);
};

// ── export ─────────────────────────────────────────────────────────────────

const CustomerController = {
  createCustomer : wrapAsync(createCustomer),
  loginCustomer  : wrapAsync(loginCustomer),
  sendOtp        : wrapAsync(sendOtp),
  sendMoney      : wrapAsync(sendMoney),
  getBalance     : wrapAsync(getBalance),
  getAll         : wrapAsync(getAll),
};

module.exports = CustomerController;
