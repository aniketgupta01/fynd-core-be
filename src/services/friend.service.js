'use strict';

const mongoose = require('mongoose');
const User = require('../models/User.model');
const FriendRequest = require('../models/FriendRequest.model');
const cacheService = require('./cache.service');
const AppError = require('../utils/AppError');
const { CACHE_KEYS, HTTP_STATUS, FRIEND_REQUEST_STATUS } = require('../config/constants');
const logger = require('../utils/logger');

/**
 * Sends a friend request from sender to receiver.
 */
const sendRequest = async (senderId, receiverId) => {
  if (senderId === receiverId) {
    throw new AppError('Cannot send a friend request to yourself', HTTP_STATUS.BAD_REQUEST, 'SELF_REQUEST');
  }

  const [sender, receiver] = await Promise.all([
    User.findOne({ _id: senderId, isActive: true }, { username: 1 }).lean(),
    User.findOne({ _id: receiverId, isActive: true }, { username: 1 }).lean(),
  ]);

  if (!receiver) throw new AppError('User not found', HTTP_STATUS.NOT_FOUND, 'USER_NOT_FOUND');

  // Check if already friends
  const alreadyFriends = await User.findOne({
    _id: senderId,
    friends: new mongoose.Types.ObjectId(receiverId),
  }).lean();

  if (alreadyFriends) {
    throw new AppError('You are already friends with this user', HTTP_STATUS.CONFLICT, 'ALREADY_FRIENDS');
  }

  // Check existing pending request in either direction
  const existing = await FriendRequest.hasPendingRequest(senderId, receiverId);
  if (existing) {
    throw new AppError('A pending friend request already exists', HTTP_STATUS.CONFLICT, 'REQUEST_EXISTS');
  }

  const request = await FriendRequest.create({
    sender: senderId,
    receiver: receiverId,
    senderUsername: sender.username,
    receiverUsername: receiver.username,
    status: FRIEND_REQUEST_STATUS.PENDING,
  });

  return request;
};

/**
 * Accepts a friend request.
 * Atomically adds both users to each other's friends list
 * and increments denormalised friend counts.
 * Invalidates all related caches.
 */
const acceptRequest = async (requestId, receiverId) => {
  const request = await FriendRequest.findOne({
    _id: requestId,
    receiver: receiverId,
    status: FRIEND_REQUEST_STATUS.PENDING,
  });

  if (!request) {
    throw new AppError('Friend request not found or already handled', HTTP_STATUS.NOT_FOUND, 'REQUEST_NOT_FOUND');
  }

  const senderId = request.sender.toString();

  // Atomic update of both adjacency lists + counts
  await Promise.all([
    User.updateOne(
      { _id: senderId },
      {
        $addToSet: { friends: receiverId },
        $inc: { friendCount: 1 },
      },
    ),
    User.updateOne(
      { _id: receiverId },
      {
        $addToSet: { friends: senderId },
        $inc: { friendCount: 1 },
      },
    ),
    FriendRequest.findByIdAndUpdate(requestId, { $set: { status: FRIEND_REQUEST_STATUS.ACCEPTED } }),
  ]);

  // Invalidate recommendations, mutual caches, and friend list caches for both users
  await Promise.all([
    cacheService.del(
      CACHE_KEYS.RECOMMENDATION(senderId),
      CACHE_KEYS.RECOMMENDATION(receiverId),
      CACHE_KEYS.FRIEND_LIST(senderId),
      CACHE_KEYS.FRIEND_LIST(receiverId),
      CACHE_KEYS.MUTUAL(senderId, receiverId),
    ),
  ]);

  return { message: 'Friend request accepted' };
};

/**
 * Rejects a friend request.
 */
const rejectRequest = async (requestId, receiverId) => {
  const request = await FriendRequest.findOneAndUpdate(
    { _id: requestId, receiver: receiverId, status: FRIEND_REQUEST_STATUS.PENDING },
    { $set: { status: FRIEND_REQUEST_STATUS.REJECTED } },
    { new: true },
  );

  if (!request) {
    throw new AppError('Friend request not found', HTTP_STATUS.NOT_FOUND, 'REQUEST_NOT_FOUND');
  }

  return { message: 'Friend request rejected' };
};

/**
 * Cancels a friend request sent by the caller.
 */
const cancelRequest = async (requestId, senderId) => {
  const request = await FriendRequest.findOneAndUpdate(
    { _id: requestId, sender: senderId, status: FRIEND_REQUEST_STATUS.PENDING },
    { $set: { status: FRIEND_REQUEST_STATUS.CANCELLED } },
    { new: true },
  );

  if (!request) {
    throw new AppError('Friend request not found', HTTP_STATUS.NOT_FOUND, 'REQUEST_NOT_FOUND');
  }

  return { message: 'Friend request cancelled' };
};

/**
 * Returns paginated list of friends for a user.
 */
const listFriends = async (userId, { skip = 0, limit = 20 } = {}) => {
  const cacheKey = CACHE_KEYS.FRIEND_LIST(userId);
  const user = await User.findById(userId, { friends: 1, friendCount: 1 }).lean();
  if (!user) throw new AppError('User not found', HTTP_STATUS.NOT_FOUND, 'USER_NOT_FOUND');

  const friendIds = user.friends.slice(skip, skip + limit);

  const friends = await User.find(
    { _id: { $in: friendIds }, isActive: true },
    { username: 1, 'profile.fullName': 1, 'profile.avatar': 1, 'profile.location': 1, friendCount: 1 },
  ).lean();

  return { friends, total: user.friendCount };
};

/**
 * Removes an existing friendship (bidirectional).
 */
const removeFriend = async (userId, friendId) => {
  const [userExists, friendExists] = await Promise.all([
    User.findOne({ _id: userId, friends: new mongoose.Types.ObjectId(friendId) }, { _id: 1 }).lean(),
    User.findOne({ _id: friendId, isActive: true }, { _id: 1 }).lean(),
  ]);

  if (!userExists) {
    throw new AppError('This user is not in your friends list', HTTP_STATUS.NOT_FOUND, 'NOT_FRIENDS');
  }

  await Promise.all([
    User.updateOne({ _id: userId }, { $pull: { friends: friendId }, $inc: { friendCount: -1 } }),
    User.updateOne({ _id: friendId }, { $pull: { friends: userId }, $inc: { friendCount: -1 } }),
  ]);

  // Invalidate caches
  await cacheService.del(
    CACHE_KEYS.RECOMMENDATION(userId),
    CACHE_KEYS.RECOMMENDATION(friendId),
    CACHE_KEYS.FRIEND_LIST(userId),
    CACHE_KEYS.FRIEND_LIST(friendId),
    CACHE_KEYS.MUTUAL(userId, friendId),
  );

  return { message: 'Friend removed' };
};

/**
 * Returns pending friend requests received by a user.
 */
const getPendingRequests = async (userId, { skip = 0, limit = 20 } = {}) => {
  const [requests, total] = await Promise.all([
    FriendRequest.find(
      { receiver: userId, status: FRIEND_REQUEST_STATUS.PENDING },
      { sender: 1, senderUsername: 1, createdAt: 1 },
    )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    FriendRequest.countDocuments({ receiver: userId, status: FRIEND_REQUEST_STATUS.PENDING }),
  ]);

  return { requests, total };
};

module.exports = {
  sendRequest,
  acceptRequest,
  rejectRequest,
  cancelRequest,
  listFriends,
  removeFriend,
  getPendingRequests,
};
