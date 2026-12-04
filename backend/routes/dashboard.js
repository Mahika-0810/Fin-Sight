'use strict';
const express = require('express');
const { z } = require('zod');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { syncRecurring } = require('../middleware/syncRecurring');
const { MONTH_REGEX } = require('../utils/constants');
const { dashboard } = require('../controllers/dashboardController');

const router = express.Router();

const querySchema = z.object({
  month: z.string().regex(MONTH_REGEX, 'Month must be in YYYY-MM format').optional(),
});

router.get('/', protect, syncRecurring, validate(querySchema, 'query'), dashboard);

module.exports = router;
