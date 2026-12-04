'use strict';
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../services/tokenService');

// Cost 12 ~ a quarter second per hash: slow enough to hurt brute force, fast enough for users.
const BCRYPT_ROUNDS = 12;

// A real-looking hash to compare against when the email is unknown, so "no such user" and
// "wrong password" take the same time and cannot be told apart by timing.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

const authResponse = (user, status, res) =>
  res.status(status).json({ success: true, token: signToken(user._id), user: user.toJSON() });

// POST /api/auth/register
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (await User.exists({ email })) throw ApiError.conflict('An account with this email already exists');

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  let user;
  try {
    user = await User.create({ name, email, passwordHash });
  } catch (err) {
    // Two simultaneous sign-ups can both pass the check above; the unique index stops the second.
    if (err.code === 11000) throw ApiError.conflict('An account with this email already exists');
    throw err;
  }
  authResponse(user, 201, res);
});

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  // One generic message for both failures, so attackers cannot discover which emails exist.
  if (!user || !ok) throw ApiError.unauthorized('Invalid email or password');

  authResponse(user, 200, res);
});

// GET /api/auth/me
const me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user.toJSON() });
});

// PATCH /api/auth/me
const updateProfile = asyncHandler(async (req, res) => {
  const { name, currency } = req.body;
  if (name !== undefined) req.user.name = name;
  if (currency !== undefined) req.user.currency = currency;
  await req.user.save();
  res.json({ success: true, user: req.user.toJSON() });
});

// PUT /api/auth/password
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw ApiError.badRequest('Validation failed', { currentPassword: 'Current password is incorrect' });
  }
  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  // Old tokens (e.g. on a stolen device) stop working; the caller gets a fresh one.
  user.passwordChangedAt = new Date();
  await user.save();
  res.json({ success: true, message: 'Password updated', token: signToken(user._id) });
});

module.exports = { register, login, me, updateProfile, changePassword };
