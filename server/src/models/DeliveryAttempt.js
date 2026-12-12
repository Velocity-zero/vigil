import mongoose from 'mongoose';

const deliveryAttemptSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WebhookEvent',
      required: true,
    },
    attemptNumber: {
      type: Number,
      required: true,
    },
    httpStatus: {
      type: Number,
      default: null,
    },
    responseBody: {
      type: String,
      default: '',
    },
    latencyMs: {
      type: Number,
      default: 0,
    },
    error: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

deliveryAttemptSchema.index({ eventId: 1, attemptNumber: 1 });

const DeliveryAttempt = mongoose.model('DeliveryAttempt', deliveryAttemptSchema);

export default DeliveryAttempt;
