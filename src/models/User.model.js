'use strict';

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 12;

/**
 * User schema with adjacency-list approach for the friends graph.
 * The `friends` array is the core data structure used by BFS traversal.
 */
const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      lowercase: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [30, 'Username cannot exceed 30 characters'],
      match: [/^[a-z0-9_]+$/, 'Username may only contain lowercase letters, numbers, and underscores'],
      index: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email format'],
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false, // Never returned in queries unless explicitly projected
    },
    profile: {
      fullName: {
        type: String,
        trim: true,
        maxlength: [100, 'Full name cannot exceed 100 characters'],
      },
      bio: {
        type: String,
        trim: true,
        maxlength: [500, 'Bio cannot exceed 500 characters'],
        default: '',
      },
      avatar: {
        type: String,
        default: '',
      },
      location: {
        type: String,
        trim: true,
        maxlength: [100, 'Location cannot exceed 100 characters'],
        default: '',
      },
    },
    // Adjacency list — core of the friends graph
    friends: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
      index: true, // Enables efficient $in queries during BFS
    },
    // Denormalised count to avoid COUNT queries
    friendCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.__v;
        delete ret.passwordHash;
        return ret;
      },
    },
    toObject: { virtuals: true },
  },
);

// ─── Compound indexes for BFS and search ─────────────────────────────────────
userSchema.index({ username: 'text', 'profile.fullName': 'text' });
userSchema.index({ createdAt: -1 });

// ─── Instance Methods ─────────────────────────────────────────────────────────

/**
 * Compares a plain-text password against the stored hash.
 * Note: passwordHash field must be explicitly selected for this to work.
 */
userSchema.methods.comparePassword = async function (plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

/**
 * Returns a safe public representation (no password).
 */
userSchema.methods.toPublicJSON = function () {
  return {
    id: this._id,
    username: this.username,
    profile: this.profile,
    friendCount: this.friendCount,
    createdAt: this.createdAt,
  };
};

// ─── Static Methods ───────────────────────────────────────────────────────────

/**
 * Finds a user by email and explicitly selects the passwordHash for login.
 */
userSchema.statics.findByEmailWithPassword = function (email) {
  return this.findOne({ email, isActive: true }).select('+passwordHash');
};

// ─── Pre-save hook: hash password ────────────────────────────────────────────
userSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash')) return next();
  this.passwordHash = await bcrypt.hash(this.passwordHash, SALT_ROUNDS);
  next();
});

const User = mongoose.model('User', userSchema);

module.exports = User;
