import crypto from 'node:crypto';
import mongoose from 'mongoose';

const retryPolicySchema = new mongoose.Schema(
  {
    strategy: {
      type: String,
      enum: ['EXPONENTIAL', 'FIXED'],
      default: 'EXPONENTIAL',
    },
    maxRetries: {
      type: Number,
      default: 3,
      min: 0,
      max: 10,
    },
    baseDelaySec: {
      type: Number,
      default: 10,
      min: 5,
      max: 300,
    },
  },
  {
    _id: false,
  }
);

const endpointSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    targetUrl: {
      type: String,
      required: true,
      trim: true,
    },
    secret: {
      type: String,
      required: true,
      default: () => crypto.randomBytes(32).toString('hex'),
    },
    retryPolicy: {
      type: retryPolicySchema,
      default: () => ({}),
    },
    alertEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const Endpoint = mongoose.model('Endpoint', endpointSchema);

export default Endpoint;
