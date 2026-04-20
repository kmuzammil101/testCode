/**
 * services/customer.js
 *
 * All Customer business logic is centralised here.
 * Controllers only parse the HTTP layer and call these methods.
 *
 * Exported surface:
 *   create(payload)             — persist a new Customer document
 *   getAll(filter?)             — return all (optionally filtered) customers
 *   getOne(filter)              — find one customer by arbitrary filter
 *   getById(id)                 — find by Mongo _id
 *   updateById(id, payload)     — patch a customer document
 *   existsByEmail(email)        — boolean duplicate check on email
 *   existsByWallet(wallet)      — boolean duplicate check on walletAddress
 *   createBlockchainAccount()   — generate keypair + activate on testnet
 *   sendOtpEmail(email, otp)    — deliver OTP via SMTP (uses env vars)
 *   transferDiam(destPubKey)    — send 1 DIAM from the platform faucet wallet
 *   fetchBalance(pubKey)        — query balance from Diamante testnet
 */

'use strict';

const nodemailer = require('nodemailer');
const {
  Keypair,
  TransactionBuilder,
  Operation,
  Networks,
} = require('diamante-base');
const { Horizon, Asset } = require('diamante-sdk-js');

const CustomerModel = require('../models/customer');
const config        = require('../config/config');

// ── DIAM testnet config ────────────────────────────────────────────────────

const HORIZON_URL    = 'https://diamtestnet.diamcircle.io/';
const FRIENDBOT_URL  = 'https://friendbot.diamcircle.io/';

/**
 * The platform faucet secret is read from an env var so it is never
 * committed to source control.
 * Fallback to a placeholder that will fail loudly at runtime if not set.
 */
const PLATFORM_SECRET =
  process.env.PLATFORM_SENDER_SECRET ||
  'REPLACE_WITH_REAL_SECRET_IN_ENV';

// ── DB helpers ─────────────────────────────────────────────────────────────

const create = (postData) => CustomerModel.create(postData);

const getAll = (filter = {}) => CustomerModel.find(filter).lean();

const getOne = (filter) => CustomerModel.findOne(filter).lean();

const getById = (id) => CustomerModel.findById(id).lean();

const updateById = (id, payload) =>
  CustomerModel.findByIdAndUpdate(id, payload, { new: true }).lean();

// ── Duplicate checks ───────────────────────────────────────────────────────

/** Returns true when a customer with the given email already exists. */
const existsByEmail = async (email) => {
  const doc = await CustomerModel.findOne(
    { email: email.toLowerCase().trim() },
    { _id: 1 }
  ).lean();
  return Boolean(doc);
};

/** Returns true when a customer with the given walletAddress already exists. */
const existsByWallet = async (wallet) => {
  const doc = await CustomerModel.findOne(
    { walletAddress: wallet.trim() },
    { _id: 1 }
  ).lean();
  return Boolean(doc);
};

// ── Blockchain helpers ─────────────────────────────────────────────────────

/**
 * Generates a fresh Diamante keypair and activates it via the testnet friendbot.
 *
 * @returns {{ pkey: string, skey: string }}
 * @throws  Error if friendbot responds with a non-OK status
 */
const createBlockchainAccount = async () => {
  const keypair = Keypair.random();
  const pkey    = keypair.publicKey();
  const skey    = keypair.secret();

  // Dynamic import needed because node-fetch v3 is ESM-only
  const fetch    = await import('node-fetch').then((m) => m.default);
  const response = await fetch(`${FRIENDBOT_URL}?addr=${pkey}`);

  if (!response.ok) {
    throw new Error(
      `Friendbot failed to activate account ${pkey}: ${response.statusText}`
    );
  }

  await response.json(); // consume body
  return { pkey, skey };
};

/**
 * Sends 1 DIAM from the platform faucet wallet to `destPubKey`.
 *
 * @param {string} destPubKey - destination public key
 * @returns {{ hash: string }} - transaction hash on success
 */
const transferDiam = async (destPubKey) => {
  const amount          = '1';
  const server          = new Horizon.Server(HORIZON_URL);
  const senderKeypair   = Keypair.fromSecret(PLATFORM_SECRET);
  const senderPublicKey = senderKeypair.publicKey();

  const account = await server.loadAccount(senderPublicKey);
  const fee     = await server.fetchBaseFee();

  const transaction = new TransactionBuilder(account, {
    fee,
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      Operation.payment({
        destination : destPubKey,
        asset       : Asset.native(),
        amount,
      })
    )
    .setTimeout(30)
    .build();

  transaction.sign(senderKeypair);
  const result = await server.submitTransaction(transaction);

  return {
    hash    : result.hash,
    amount,
    from    : senderPublicKey,
    to      : destPubKey,
  };
};

/**
 * Fetches the native DIAM balance for `pubKey` from the testnet.
 *
 * @param {string} pubKey
 * @returns {{ balance: string, assetType: string }}
 */
const fetchBalance = async (pubKey) => {
  const server  = new Horizon.Server(HORIZON_URL);
  const account = await server.loadAccount(pubKey);

  const native = account.balances.find((b) => b.asset_type === 'native');
  if (!native) {
    throw new Error(`No native balance found for account ${pubKey}`);
  }

  return { balance: native.balance, assetType: native.asset_type };
};

// ── OTP email delivery ─────────────────────────────────────────────────────

/**
 * Sends an OTP email to `toEmail` using SMTP credentials from env vars.
 * Falls back to the legacy hardcoded credentials only if env vars are absent
 * (to avoid breaking the existing test environment).
 *
 * @param {string} toEmail
 * @param {string} otp
 */
const sendOtpEmail = async (toEmail, otp) => {
  const smtpUser = config.server.smtpMail    || process.env.SMTP_MAIL;
  const smtpPass = config.server.smtpPassword || process.env.SMTP_PASS;

  if (!smtpUser || !smtpPass) {
    // In a test / dev environment without SMTP configured, just log the OTP
    console.warn(
      `[OTP] SMTP credentials not configured. OTP for ${toEmail}: ${otp}`
    );
    return;
  }

  const transporter = nodemailer.createTransport({
    host   : 'smtp.gmail.com',
    port   : 465,
    secure : true,
    auth   : { user: smtpUser, pass: smtpPass },
    tls    : { rejectUnauthorized: false },
  });

  const mailOptions = {
    from    : smtpUser,
    to      : toEmail,
    subject : 'CritiQ – Your OTP Code',
    html    : `
      <body>
        <h3 style="font-family:Sans-Serif;color:#190482;">
          Your OTP is: <strong>${otp}</strong><br/><br/>
          If you did not request this OTP, please ignore this email
          and do not share it with anyone.
        </h3>
      </body>`,
  };

  // Fire-and-forget; surface errors to the caller as a rejected promise
  await transporter.sendMail(mailOptions);
};

// ── Exported service object ────────────────────────────────────────────────

const CustomerService = {
  create,
  getAll,
  getOne,
  getById,
  updateById,
  existsByEmail,
  existsByWallet,
  createBlockchainAccount,
  transferDiam,
  fetchBalance,
  sendOtpEmail,
};

module.exports = CustomerService;