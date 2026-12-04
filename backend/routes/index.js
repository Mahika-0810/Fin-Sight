'use strict';
const express = require('express');

const router = express.Router();

router.use('/health', require('./health'));
router.use('/auth', require('./auth'));
router.use('/transactions', require('./transactions'));
router.use('/dashboard', require('./dashboard'));
router.use('/analytics', require('./analytics'));
router.use('/admin', require('./admin'));
router.use('/recurring', require('./recurring'));
router.use('/budgets', require('./budgets'));
router.use('/goals', require('./goals'));

module.exports = router;
