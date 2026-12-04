'use strict';
const express = require('express');
const { z } = require('zod');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const { USER_ROLES } = require('../utils/constants');
const { stats, users, changeRole } = require('../controllers/adminController');

const router = express.Router();

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
const idParams = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id') });
const roleBody = z.object({ role: z.enum(USER_ROLES, { errorMap: () => ({ message: 'Role must be user or admin' }) }) });

// Order matters: log in first (401), then check the role (403).
router.use(protect, authorize('admin'));

router.get('/stats', stats);
router.get('/users', validate(listQuery, 'query'), users);
router.patch('/users/:id/role', validate(idParams, 'params'), validate(roleBody), changeRole);

module.exports = router;
