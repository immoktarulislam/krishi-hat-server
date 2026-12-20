import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema(
  {
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch', required: true },
    batchTitle: { type: String, required: true },
    cropName: { type: String, required: true },
    image: { type: String, default: '' },
    harvestDate: { type: Date },
    operatorEmail: { type: String, required: true },
    farmName: { type: String, default: '' },
    buyerName: { type: String, required: true },
    buyerEmail: { type: String, required: true },
    buyerPhone: { type: String, required: true },
    deliveryAddress: { type: String, required: true },
    deliveryDistrict: { type: String, required: true },
    quantityKg: { type: Number, required: true },
    pricePerKg: { type: Number, required: true },
    deliveryCharge: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'dispatched', 'delivered', 'failed', 'cancelled'],
      default: 'pending',
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'paid', 'refund_pending'],
      default: 'unpaid',
    },
    tranId: { type: String, required: true, unique: true },
  },
  { timestamps: true, collection: 'orders' }
);

orderSchema.index({ buyerEmail: 1, createdAt: -1 });
orderSchema.index({ operatorEmail: 1, status: 1 });

export const Order = mongoose.model('Order', orderSchema);
