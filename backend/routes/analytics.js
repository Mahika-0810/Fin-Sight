'use strict';
const express = require('express');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { syncRecurring } = require('../middleware/syncRecurring');
const { analyticsQuerySchema } = require('../validators/analyticsSchemas');
const { analytics } = require('../controllers/analyticsController');

const router = express.Router();
router.get('/', protect, syncRecurring, validate(analyticsQuerySchema, 'query'), analytics);

module.exports = router;
