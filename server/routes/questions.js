/**
 * routes/questions.js  (hardened)
 *
 * Wires body validation before hitting the QuestionController.
 */

'use strict';

const express            = require('express');
const QuestionController = require('../controller/question');
const { validate, rules } = require('../middlewares/validate');

const router = express.Router();

// POST /api/questions
router.post('/', validate(rules.createQuestion), QuestionController.create);

// GET /api/questions/:id
router.get('/:id', QuestionController.getById);

module.exports = router;
