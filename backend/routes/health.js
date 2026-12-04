'use strict';
const express = require('express');
const mongoose = require('mongoose');

const router = express.Router();

const DB_STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'];

// GET /api/health - used by deploy platforms and by humans checking the stack
router.get('/', (req, res) => {
  res.json({
    success: true,
    service: 'finsight-backend',
    status: 'ok',
    database: DB_STATES[mongoose.connection.readyState] || 'unknown',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
