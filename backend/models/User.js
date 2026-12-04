'use strict';
const mongoose = require('mongoose');
const { USER_ROLES } = require('../utils/constants');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, minlength: 2, maxlength: 80 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true, // creates a unique index; also prevents duplicate accounts under race conditions
      lowercase: true,
      trim: true,
      match: [EMAIL_REGEX, 'Invalid email address'],
    },
    // Only the bcrypt hash is ever stored. `select: false` keeps it out of normal queries;
    // the login code must opt in with .select('+passwordHash').
    passwordHash: { type: String, required: true, select: false },
    // Tokens issued before this moment are rejected (set when the password changes).
    passwordChangedAt: { type: Date },
    // Roles are never accepted from the API on register/update. The first admin is created with
    // `npm run make-admin -- <email>` (needs database access), then admins can promote others.
    role: { type: String, enum: USER_ROLES, default: 'user', index: true },
    currency: { type: String, default: 'INR', uppercase: true, minlength: 3, maxlength: 3 },
  },
  { timestamps: true }
);

// Belt and braces: even if a query does select it, it never leaves the server in JSON.
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.passwordHash;
    delete ret.passwordChangedAt;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
