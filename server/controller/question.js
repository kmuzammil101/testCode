/**
 * controller/question.js  (hardened)
 *
 * Thin HTTP layer — all business logic lives in QuestionService.
 *
 * Changes vs. original:
 *  - Delegates document construction to QuestionService.build()
 *  - Explicit 409 for duplicate productName on create
 *  - Explicit 404 when QuestionSet not found by ID
 *  - Invalid ObjectId (CastError) is forwarded to the global error handler → 400
 *  - wrapAsync wraps every handler
 */

'use strict';

const { wrapAsync }   = require('../lib/wrapAsync');
const QuestionService = require('../services/question');

// ── create ─────────────────────────────────────────────────────────────────

const create = async (req, res) => {
  const { productName } = req.body;

  // 409 – duplicate productName guard
  if (await QuestionService.existsByProduct(productName)) {
    return res.status(409).json({
      result : 'error',
      code   : 409,
      desc   : `A question set for product "${productName}" already exists.`,
    });
  }

  const doc  = QuestionService.build(req.body);
  const data = await QuestionService.create(doc);

  return res.status(201).json({
    data,
    message : 'Question set created successfully!',
  });
};

// ── getById ────────────────────────────────────────────────────────────────

const getById = async (req, res) => {
  const { id } = req.params;

  // findById will throw a CastError for an invalid ObjectId → global handler → 400
  const questionSet = await QuestionService.getById(id);

  if (!questionSet) {
    return res.status(404).json({
      result : 'error',
      code   : 404,
      desc   : `No question set found with id "${id}".`,
    });
  }

  return res.status(200).json({
    isOrderIdTracking : questionSet.isOrderIdTracking,
    questions         : questionSet.questions,
  });
};

// ── export ─────────────────────────────────────────────────────────────────

const QuestionController = {
  create  : wrapAsync(create),
  getById : wrapAsync(getById),
};

module.exports = QuestionController;
