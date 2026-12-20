import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch', required: true },
    tranId: { type: String, required: true },
    valId: { type: String, default: '' },
    sessionId: { type: String, default: '' },
    provider: { type: String, default: 'stripe' },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'BDT' },
    status: { type: String, enum: ['VALID', 'FAILED', 'CANCELLED'], required: true },
    cardType: { type: String, default: '' },
    buyerEmail: { type: String, required: true },
    operatorEmail: { type: String, required: true },
    cropName: { type: String, required: true },
  },
  { timestamps: true, collection: 'payments' }
);

paymentSchema.index({ buyerEmail: 1, createdAt: -1 });
paymentSchema.index({ operatorEmail: 1, status: 1 });
paymentSchema.index({ tranId: 1 });

export const Payment = mongoose.model('Payment', paymentSchema);
