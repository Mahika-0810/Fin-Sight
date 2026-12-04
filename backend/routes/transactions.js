'use strict';
const express = require('express');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { syncRecurring } = require('../middleware/syncRecurring');
const ctrl = require('../controllers/transactionController');
const {
  createTransactionSchema, updateTransactionSchema, listQuerySchema, exportQuerySchema, importSchema, suggestSchema,
} = require('../validators/transactionSchemas');

const router = express.Router();

// Every transaction route requires a logged-in user.
router.use(protect);

// Reads first create any recurring transactions that have become due (see middleware/syncRecurring.js).
const readOnlySync = [syncRecurring];

router.get('/', readOnlySync, validate(listQuerySchema, 'query'), ctrl.list);
router.post('/', validate(createTransactionSchema), ctrl.create);

// Fixed paths must be declared before "/:id" or Express would treat "import" as an id.
router.get('/export', readOnlySync, validate(exportQuerySchema, 'query'), ctrl.exportAll);
router.post('/import', validate(importSchema), ctrl.importTransactions);
router.post('/suggest-category', validate(suggestSchema), ctrl.suggestCategory);

router.get('/:id', ctrl.getOne);
router.patch('/:id', validate(updateTransactionSchema), ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
