'use strict';

const mongoose = require('mongoose');
const { FRIEND_REQUEST_STATUS } = require('../config/constants');

const friendRequestSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(FRIEND_REQUEST_STATUS),
      default: FRIEND_REQUEST_STATUS.PENDING,
      index: true,
    },
    // Denormalised for quick lookups without populate
    senderUsername: String,
    receiverUsername: String,
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  },
);

// ─── Indexes ──────────────────────────────────────────────────────────────────

// Prevent duplicate pending requests between the same pair
friendRequestSchema.index({ sender: 1, receiver: 1 }, { unique: true });

// Efficient lookup of all pending requests for a user
friendRequestSchema.index({ receiver: 1, status: 1 });
friendRequestSchema.index({ sender: 1, status: 1 });

// ─── Static: check if a pending request already exists ───────────────────────
friendRequestSchema.statics.hasPendingRequest = function (userA, userB) {
  return this.findOne({
    $or: [
      { sender: userA, receiver: userB, status: FRIEND_REQUEST_STATUS.PENDING },
      { sender: userB, receiver: userA, status: FRIEND_REQUEST_STATUS.PENDING },
    ],
  }).lean();
};

const FriendRequest = mongoose.model('FriendRequest', friendRequestSchema);

module.exports = FriendRequest;
