'use strict';
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

const ALGORITHM = 'HS256';

/** The token carries only the user id (`sub`). Everything else is looked up fresh from the DB. */
function signToken(userId) {
  return jwt.sign({}, env.jwtSecret, {
    subject: String(userId),
    expiresIn: env.jwtExpiresIn,
    algorithm: ALGORITHM,
  });
}

/** Throws if the token is invalid, expired or signed with another key/algorithm. */
function verifyToken(token) {
  // Pinning `algorithms` blocks the classic "alg: none" and algorithm-swap attacks.
  return jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITHM] });
}

module.exports = { signToken, verifyToken };
