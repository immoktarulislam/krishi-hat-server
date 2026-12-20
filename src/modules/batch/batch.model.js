import mongoose from 'mongoose';

const batchSchema = new mongoose.Schema(
  {
    cropId: { type: mongoose.Schema.Types.ObjectId, ref: 'Crop', required: true },
    cropName: { type: String, required: true },
    category: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    district: { type: String, required: true },
    harvestDate: { type: Date, required: true },
    totalKg: { type: Number, required: true },
    availableKg: { type: Number, required: true },
    pricePerKg: { type: Number, required: true },
    minOrderKg: { type: Number, required: true },
    deliveryCharge: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['open', 'dispatched', 'delivered', 'cancelled'],
      default: 'open',
    },
    operatorName: { type: String, default: '' },
    operatorEmail: { type: String, required: true },
    farmName: { type: String, default: '' },
  },
  { timestamps: true, collection: 'batches' }
);

batchSchema.index({ status: 1, cropName: 1, district: 1, pricePerKg: 1 });

export const Batch = mongoose.model('Batch', batchSchema);
