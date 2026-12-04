'use strict';
const express = require('express');
const { z } = require('zod');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const ctrl = require('../controllers/recurringController');
const { createRecurringSchema, updateRecurringSchema } = require('../validators/recurringSchemas');

const router = express.Router();
const idParams = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id') });

router.use(protect);
router.get('/', ctrl.list);
router.post('/', validate(createRecurringSchema), ctrl.create);
router.patch('/:id', validate(idParams, 'params'), validate(updateRecurringSchema), ctrl.update);
router.delete('/:id', validate(idParams, 'params'), ctrl.remove);

module.exports = router;
