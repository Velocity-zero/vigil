import mongoose from 'mongoose';

const webhookEventSchema = new mongoose.Schema(
  {
    endpointId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Endpoint',
      required: true,
    },
    headers: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'DELIVERED', 'RETRYING', 'DEAD_LETTER'],
      default: 'PENDING',
    },
    attemptCount: {
      type: Number,
      default: 0,
    },
    nextRetryAt: {
      type: Date,
      default: null,
    },
    lastError: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Fast dashboard filtering by endpoint, delivery status, and newest first
webhookEventSchema.index({ endpointId: 1, status: 1, createdAt: -1 });

// Retry worker query index for picking up due retries
webhookEventSchema.index({ status: 1, nextRetryAt: 1 });

// Auto-delete events older than 7 days (604,800 seconds)
webhookEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 604800 });

const WebhookEvent = mongoose.model('WebhookEvent', webhookEventSchema);

export default WebhookEvent;
