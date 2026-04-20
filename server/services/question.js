/**
 * services/question.js  (hardened)
 *
 * Business logic for the QuestionSet module.
 *
 * Added vs. original:
 *  - build(payload)   : constructs the correct document shape (keeps controller thin)
 *  - existsByProduct  : lightweight duplicate product-name guard
 */

'use strict';

const QuestionSetModel = require('../models/Question');

// ── CRUD helpers ───────────────────────────────────────────────────────────

const create = (postData) => QuestionSetModel.create(postData);

const getAll = (filter = {}) => QuestionSetModel.find(filter).lean();

const getOne = (filter) => QuestionSetModel.findOne(filter).lean();

const getById = (id) => QuestionSetModel.findById(id).lean();

const updateById = (id, payload) =>
  QuestionSetModel.findByIdAndUpdate(id, payload, { new: true }).lean();

// ── Business helpers ───────────────────────────────────────────────────────

/**
 * Constructs a safe QuestionSet document from raw request body fields.
 * Enforces the conditional reviewDate / excelFile logic.
 *
 * @param {object} body - raw req.body
 * @returns {object}    - shaped document ready for DB insert
 */
function build(body) {
  const isOrderIdTracking = Boolean(body.isOrderIdTracking);
  return {
    productName        : body.productName.trim(),
    productDescription : body.productDescription.trim(),
    productImageUrl    : body.productImageUrl.trim(),
    isOrderIdTracking,
    reviewDate         : isOrderIdTracking ? body.reviewDate || null : null,
    excelFile          : !isOrderIdTracking ? body.excelFile  || null : null,
    questions          : body.questions,
  };
}

/**
 * Returns true if a QuestionSet with the same productName already exists.
 * Useful for 409 duplicate guard in the controller.
 *
 * @param {string} productName
 * @returns {Promise<boolean>}
 */
async function existsByProduct(productName) {
  const doc = await QuestionSetModel.findOne(
    { productName: productName.trim() },
    { _id: 1 }
  ).lean();
  return Boolean(doc);
}

// ── Exported service ───────────────────────────────────────────────────────

const QuestionService = {
  create,
  getAll,
  getOne,
  getById,
  updateById,
  build,
  existsByProduct,
};

module.exports = QuestionService;