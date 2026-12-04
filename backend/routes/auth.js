'use strict';
const express = require('express');
const rateLimit = require('express-rate-limit');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const ctrl = require('../controllers/authController');
const { registerSchema, loginSchema, updateProfileSchema, changePasswordSchema } = require('../validators/authSchemas');

const router = express.Router();

// Much stricter than the global limiter: slows password guessing and mass sign-ups.
// Disabled under test so the test suite is not throttled.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { success: false, message: 'Too many attempts, please try again in 15 minutes.' },
});

router.post('/register', authLimiter, validate(registerSchema), ctrl.register);
router.post('/login', authLimiter, validate(loginSchema), ctrl.login);

router.get('/me', protect, ctrl.me);
router.patch('/me', protect, validate(updateProfileSchema), ctrl.updateProfile);
router.put('/password', protect, authLimiter, validate(changePasswordSchema), ctrl.changePassword);

module.exports = router;
