/**
 * ----------------------------------------------------------------------------
 * Project    : GetMypair
 * File       : user.model.js
 * Description: User schema – mobile, name, dateOfBirth, gender, role, isPhoneVerified
 * ----------------------------------------------------------------------------
 * Developer  : C Ranjith Kumar
 * LinkedIn         : https://www.linkedin.com/in/coding-ranjith/
 * Personal GitHub  : https://github.com/CodingRanjith
 * Project GitHub   : https://github.com/Ranjithgmp
 * Personal Email   : ranjith.c96me@gmail.com
 * Project Email    : ranjith.kumar@getmypair.com
 * ----------------------------------------------------------------------------
 * Last modified : 2025-03-03
 * ----------------------------------------------------------------------------
 */

const mongoose = require('mongoose');
const { COBBLER_SUPPORTED_LANGUAGES, DEFAULT_LANGUAGE } = require('../config/languages');

const userSchema = new mongoose.Schema(
  {
    mobile: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    dateOfBirth: {
      type: Date,
      required: true,
    },
    gender: {
      type: String,
      required: true,
      enum: ['male', 'female', 'other'],
      lowercase: true,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: undefined,
    },
    role: {
<<<<<<< HEAD
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
      required: false,
=======
      type: String,
      enum: ['user', 'customer', 'cobbler', 'admin', 'moderator'],
      default: 'user',
      lowercase: true,
>>>>>>> origin/main
      index: true,
    },
    isPhoneVerified: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLogin: {
      type: Date,
    },
<<<<<<< HEAD
    location: {
      lat: { type: Number },
      lng: { type: Number },
      address: { type: String, trim: true },
    },
    preferredLanguage: {
      type: String,
      enum: COBBLER_SUPPORTED_LANGUAGES,
      default: DEFAULT_LANGUAGE,
      lowercase: true,
      trim: true,
=======
    preferredLanguage: {
      type: String,
      enum: ['en', 'kn', 'ta', 'hi', 'te'],
      default: 'en',
      lowercase: true,
>>>>>>> origin/main
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: false,
      transform(doc, ret) {
        return ret;
      },
    },
    toObject: { virtuals: false },
  }
);

userSchema.index({ mobile: 1 });
userSchema.index({ role: 1 });
userSchema.index({ email: 1 }, { sparse: true, unique: true });

const User = mongoose.model('User', userSchema);

module.exports = User;
