const mongoose = require('mongoose');

const preregisterSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      index: true,
    },
    source: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
      default: 'apple-store-preregister',
      index: true,
    },
  },
  { timestamps: true }
);

preregisterSchema.index({ email: 1, source: 1 }, { unique: true });

module.exports = mongoose.model('Preregister', preregisterSchema);
