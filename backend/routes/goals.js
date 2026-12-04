'use strict';
const express = require('express');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const ctrl = require('../controllers/goalController');
const { createGoalSchema, updateGoalSchema, contributeSchema } = require('../validators/budgetSchemas');

const router = express.Router();
router.use(protect);

router.get('/', ctrl.list);
router.post('/', validate(createGoalSchema), ctrl.create);
router.patch('/:id', validate(updateGoalSchema), ctrl.update);
router.delete('/:id', ctrl.remove);
router.post('/:id/contribute', validate(contributeSchema), ctrl.contribute);

module.exports = router;
