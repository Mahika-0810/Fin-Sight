'use strict';
const express = require('express');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { syncRecurring } = require('../middleware/syncRecurring');
const ctrl = require('../controllers/budgetController');
const { createBudgetSchema, updateBudgetSchema, budgetQuerySchema, copyBudgetsSchema } = require('../validators/budgetSchemas');

const router = express.Router();
router.use(protect);

router.get('/', syncRecurring, validate(budgetQuerySchema, 'query'), ctrl.list);
router.post('/', validate(createBudgetSchema), ctrl.create);
router.post('/copy', validate(copyBudgetsSchema), ctrl.copy); // before /:id
router.patch('/:id', validate(updateBudgetSchema), ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
