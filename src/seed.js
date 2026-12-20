import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { auth, initAuth } from './config/auth.js';
import { Crop } from './modules/crop/crop.model.js';
import { Batch } from './modules/batch/batch.model.js';
import { Order } from './modules/order/order.model.js';
import { Payment } from './modules/payment/payment.model.js';
import { usersCol } from './lib/db.js';

const IMG = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1000&q=80`;
const daysFromNow = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);

const CROPS = [
  { name: 'Himsagar Mango', category: 'Fruit', season: 'May to July', image: IMG('photo-1553279768-865429fa0078'), description: 'Fragrant, fibreless Rajshahi mangoes picked at peak ripeness.' },
  { name: 'Bombai Lychee', category: 'Fruit', season: 'May to June', image: IMG('photo-1490474418585-ba9bad8fd0ea'), description: 'Juicy, sweet lychees harvested fresh at dawn.' },
  { name: 'Chinigura Rice', category: 'Rice & Grain', season: 'Year-round harvest', image: IMG('photo-1586201375761-83865001e31c'), description: 'Aromatic slender-grain rice from Dinajpur farmers.' },
  { name: 'Sundarbans Honey', category: 'Honey & Dairy', season: 'April to June', image: IMG('photo-1587049352846-4a222e784d38'), description: 'Raw wild honey collected by Sundarbans mouals.' },
  { name: 'Padma Hilsa', category: 'Fish', season: 'Monsoon: July to October', image: IMG('photo-1615141982883-c7ad0e69fd62'), description: 'Silver hilsa from Padma river, ice-fresh and traceable.' },
  { name: 'Bogura Potato', category: 'Vegetable', season: 'Winter to Spring', image: IMG('photo-1518977676601-b53f82aba655'), description: 'Firm, low-sugar potatoes perfect for everyday cooking.' },
  { name: 'Sylhet Pineapple', category: 'Fruit', season: 'June to August', image: IMG('photo-1550258987-190a2d41a8ba'), description: 'Sweet queen pineapple grown in Sylhet hill soil.' },
  { name: 'Natore Green Chili', category: 'Spice', season: 'Winter', image: IMG('photo-1596040033229-a9821ebd058d'), description: 'Bright, fiery green chilies from Natore farms.' },
];

export const runSeed = async ({ silent = false, force = false } = {}) => {
  const log = (...a) => !silent && console.log(...a);
  const cropCount = await Crop.countDocuments();
  if (cropCount > 0 && !force) {
    log('Seed skipped: database already has data');
    return;
  }

  // Clear all collections (including BetterAuth managed)
  await Promise.all([
    Crop.deleteMany({}),
    Batch.deleteMany({}),
    Order.deleteMany({}),
    Payment.deleteMany({}),
    usersCol().deleteMany({}),
  ]);
  await Promise.all([
    mongoose.connection.db.collection('session').deleteMany({}),
    mongoose.connection.db.collection('account').deleteMany({}),
    mongoose.connection.db.collection('verification').deleteMany({}),
  ]);

  // ---- Users (through BetterAuth so passwords are hashed correctly) ----
  const accounts = [
    { name: 'KrishiHaat Admin', email: 'admin@krishihaat.com', password: 'Admin@1234', role: 'admin', phone: '01700000001', district: 'Dhaka', address: 'Gulshan, Dhaka' },
    { name: 'Rafiqul Islam', email: 'barind@krishihaat.com', password: 'Operator@1234', role: 'operator', phone: '01700000002', district: 'Rajshahi', address: 'Paba, Rajshahi', farmName: 'Barind Mango Growers' },
    { name: 'Momena Begum', email: 'sundarban@krishihaat.com', password: 'Operator@1234', role: 'operator', phone: '01700000003', district: 'Khulna', address: 'Dacope, Khulna', farmName: 'Sundarban Natural Collectors' },
    { name: 'Jahangir Alam', email: 'pending@krishihaat.com', password: 'Operator@1234', role: 'operator', phone: '01700000004', district: 'Rangamati', address: 'Kaptai, Rangamati', farmName: 'Hill Fresh Growers' },
    { name: 'Nusrat Jahan', email: 'buyer@krishihaat.com', password: 'Buyer@1234', role: 'user', phone: '01700000005', district: 'Dhaka', address: 'House 12, Road 5, Dhanmondi, Dhaka' },
  ];

  for (const acc of accounts) {
    try {
      await auth.api.signUpEmail({
        body: {
          name: acc.name,
          email: acc.email,
          password: acc.password,
          role: acc.role,
          phone: acc.phone,
          district: acc.district,
          address: acc.address,
          farmName: acc.farmName || '',
        },
      });
    } catch (err) {
      log(`Signup note for ${acc.email}:`, err.message);
    }
    await usersCol().updateOne(
      { email: acc.email },
      {
        $set: {
          role: acc.role,
          phone: acc.phone,
          district: acc.district,
          address: acc.address,
          farmName: acc.farmName || '',
          isVerified: acc.role === 'operator' ? acc.email !== 'pending@krishihaat.com' : false,
          updatedAt: new Date(),
        },
      }
    );
  }

  const admin = await usersCol().findOne({ email: 'admin@krishihaat.com' });
  const op1 = await usersCol().findOne({ email: 'barind@krishihaat.com' });
  const op2 = await usersCol().findOne({ email: 'sundarban@krishihaat.com' });
  const buyer = await usersCol().findOne({ email: 'buyer@krishihaat.com' });

  // ---- Crops ----
  const cropDocs = await Crop.insertMany(CROPS);
  const crop = Object.fromEntries(cropDocs.map((c) => [c.name, c]));

  // ---- Batches ----
  const batchDefs = [
    { crop: 'Himsagar Mango', title: 'Rajshahi Himsagar Mango, early harvest', district: 'Rajshahi', harvest: 18, total: 2000, avail: 2000, price: 120, min: 5, delivery: 150, status: 'open', op: op1, image: crop['Himsagar Mango'].image, description: 'Hand-picked Himsagar from 12 small orchards in Paba, Rajshahi. Naturally ripened, fibreless and packed in ventilated crates.' },
    { crop: 'Himsagar Mango', title: 'Rajshahi Himsagar Mango, premium orchard', district: 'Rajshahi', harvest: 24, total: 100, avail: 0, price: 135, min: 5, delivery: 150, status: 'open', op: op1, image: crop['Himsagar Mango'].image, description: 'Limited premium-grade mangoes, tree-ripened and hand-sorted for city buyers.' },
    { crop: 'Bogura Potato', title: 'Bogura Potato, cold-store fresh', district: 'Bogura', harvest: 14, total: 3000, avail: 3000, price: 32, min: 20, delivery: 120, status: 'open', op: op1, image: crop['Bogura Potato'].image, description: 'Freshly graded Bogura potatoes from farmer cooperative storage, firm and low-sugar.' },
    { crop: 'Natore Green Chili', title: 'Natore Green Chili, farm fresh', district: 'Natore', harvest: 11, total: 600, avail: 450, price: 180, min: 2, delivery: 100, status: 'open', op: op1, image: crop['Natore Green Chili'].image, description: 'Bright green chilies harvested to order from Natore farms, packed the same morning.' },
    { crop: 'Himsagar Mango', title: 'Rajshahi Himsagar Mango, bulk deal', district: 'Rajshahi', harvest: -8, total: 1000, avail: 0, price: 110, min: 5, delivery: 150, status: 'delivered', op: op1, image: crop['Himsagar Mango'].image, description: 'Bulk harvest lot delivered to city buyers across Dhaka.' },
    { crop: 'Bogura Potato', title: 'Bogura Potato, wholesale lot', district: 'Bogura', harvest: -2, total: 1200, avail: 400, price: 32, min: 20, delivery: 120, status: 'dispatched', op: op1, image: crop['Bogura Potato'].image, description: 'Wholesale lot currently on the way to Dhaka cold chain hubs.' },
    { crop: 'Sundarbans Honey', title: 'Sundarbans Raw Honey, wild collected', district: 'Khulna', harvest: 16, total: 30, avail: 18, price: 950, min: 1, delivery: 120, status: 'open', op: op2, image: crop['Sundarbans Honey'].image, description: 'Wild-flower honey collected by Sundarbans mouals, unheated and unfiltered for natural taste.' },
    { crop: 'Bombai Lychee', title: 'Khulna Bombai Lychee, morning picked', district: 'Khulna', harvest: 12, total: 600, avail: 500, price: 160, min: 5, delivery: 140, status: 'open', op: op2, image: crop['Bombai Lychee'].image, description: 'Sweet Bombai lychees picked at dawn and packed with leaves to keep them fresh.' },
    { crop: 'Padma Hilsa', title: 'Padma Hilsa, ice-fresh catch', district: 'Barishal', harvest: 9, total: 400, avail: 300, price: 680, min: 2, delivery: 200, status: 'open', op: op2, image: crop['Padma Hilsa'].image, description: 'Line-caught Padma hilsa from Barishal, cleaned and ice-packed for next-day delivery.' },
    { crop: 'Sundarbans Honey', title: 'Sundarbans Honey, family pack', district: 'Khulna', harvest: -20, total: 20, avail: 0, price: 900, min: 1, delivery: 120, status: 'delivered', op: op2, image: crop['Sundarbans Honey'].image, description: 'Delivered family pack of raw Sundarbans honey.' },
    { crop: 'Bombai Lychee', title: 'Khulna Lychee, season cancelled', district: 'Khulna', harvest: 8, total: 500, avail: 500, price: 150, min: 5, delivery: 140, status: 'cancelled', op: op2, image: crop['Bombai Lychee'].image, description: 'Harvest cancelled after unseasonal storms; paid orders moved to refund pending.' },
    { crop: 'Sylhet Pineapple', title: 'Sylhet Pineapple, sweet queen', district: 'Sylhet', harvest: 14, total: 1000, avail: 820, price: 55, min: 5, delivery: 160, status: 'open', op: op2, image: crop['Sylhet Pineapple'].image, description: 'Hill-grown sweet queen pineapples, hand-harvested and loaded fresh for Dhaka.' },
    { crop: 'Chinigura Rice', title: 'Dinajpur Chinigura Rice, aromatic', district: 'Dinajpur', harvest: 28, total: 2500, avail: 2200, price: 105, min: 10, delivery: 150, status: 'open', op: op2, image: crop['Chinigura Rice'].image, description: 'Aromatic Chinigura rice milled from freshly harvested paddy of Dinajpur cooperatives.' },
  ];

  const opInfo = { [String(op1.email)]: op1, [String(op2.email)]: op2 };
  const batchDocs = [];
  for (const b of batchDefs) {
    const c = crop[b.crop];
    const op = opInfo[b.op.email];
    const doc = await Batch.create({
      cropId: c._id,
      cropName: c.name,
      category: c.category,
      title: b.title,
      description: b.description,
      image: b.image,
      district: b.district,
      harvestDate: daysFromNow(b.harvest),
      totalKg: b.total,
      availableKg: b.avail,
      pricePerKg: b.price,
      minOrderKg: b.min,
      deliveryCharge: b.delivery,
      status: b.status,
      operatorName: op.name,
      operatorEmail: op.email,
      farmName: op.farmName,
    });
    batchDocs.push({ doc, def: b });
  }
  const B = Object.fromEntries(batchDocs.map(({ doc, def }) => [def.title, { doc, def }]));

  // ---- Orders & Payments ----
  let seq = 0;
  const makeOrder = async (title, qty, status, paymentStatus, payStatus, cardType) => {
    const { doc: batch, def } = B[title];
    seq += 1;
    const total = qty * def.price + def.delivery;
    const tranId = `SEED-TRAN-${String(seq).padStart(4, '0')}`;
    const order = await Order.create({
      batchId: batch._id,
      batchTitle: batch.title,
      cropName: batch.cropName,
      image: batch.image,
      harvestDate: batch.harvestDate,
      operatorEmail: batch.operatorEmail,
      farmName: batch.farmName,
      buyerName: buyer.name,
      buyerEmail: buyer.email,
      buyerPhone: buyer.phone,
      deliveryAddress: buyer.address,
      deliveryDistrict: buyer.district,
      quantityKg: qty,
      pricePerKg: def.price,
      deliveryCharge: def.delivery,
      totalAmount: total,
      status,
      paymentStatus,
      tranId,
    });
    await Payment.create({
      orderId: order._id,
      batchId: batch._id,
      tranId,
      valId: payStatus === 'VALID' ? `SEED-VAL-${String(seq).padStart(4, '0')}` : '',
      amount: total,
      currency: 'BDT',
      status: payStatus,
      cardType,
      buyerEmail: buyer.email,
      operatorEmail: batch.operatorEmail,
      cropName: batch.cropName,
    });
  };

  await makeOrder('Rajshahi Himsagar Mango, bulk deal', 500, 'delivered', 'paid', 'VALID', 'Visa (Stripe)');
  await makeOrder('Rajshahi Himsagar Mango, bulk deal', 300, 'delivered', 'paid', 'VALID', 'Mastercard (Stripe)');
  await makeOrder('Rajshahi Himsagar Mango, bulk deal', 200, 'delivered', 'paid', 'VALID', 'Amex (Stripe)');
  await makeOrder('Bogura Potato, wholesale lot', 800, 'dispatched', 'paid', 'VALID', 'Visa (Stripe)');
  await makeOrder('Sundarbans Honey, family pack', 20, 'delivered', 'paid', 'VALID', 'Mastercard (Stripe)');
  await makeOrder('Rajshahi Himsagar Mango, premium orchard', 100, 'confirmed', 'paid', 'VALID', 'Amex (Stripe)');
  await makeOrder('Khulna Bombai Lychee, morning picked', 100, 'confirmed', 'paid', 'VALID', 'Visa (Stripe)');
  await makeOrder('Padma Hilsa, ice-fresh catch', 100, 'confirmed', 'paid', 'VALID', 'Mastercard (Stripe)');
  await makeOrder('Dinajpur Chinigura Rice, aromatic', 300, 'confirmed', 'paid', 'VALID', 'Visa (Stripe)');
  await makeOrder('Sundarbans Raw Honey, wild collected', 12, 'confirmed', 'paid', 'VALID', 'Amex (Stripe)');
  await makeOrder('Sylhet Pineapple, sweet queen', 180, 'confirmed', 'paid', 'VALID', 'Visa (Stripe)');
  await makeOrder('Natore Green Chili, farm fresh', 150, 'confirmed', 'paid', 'VALID', 'Mastercard (Stripe)');
  await makeOrder('Rajshahi Himsagar Mango, early harvest', 10, 'failed', 'unpaid', 'FAILED', 'Visa (Stripe)');

  log('✅ Seed complete');
  log('Accounts:');
  log('  Admin:    admin@krishihaat.com / Admin@1234');
  log('  Operator: barind@krishihaat.com / Operator@1234 (verified)');
  log('  Operator: sundarban@krishihaat.com / Operator@1234 (verified)');
  log('  Operator: pending@krishihaat.com / Operator@1234 (unverified)');
  log('  Buyer:    buyer@krishihaat.com / Buyer@1234');
  log(`  ${cropDocs.length} crops, ${batchDocs.length} batches, ${seq} orders/payments`);
};

const isDirectRun = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('/seed.js');

if (isDirectRun) {
  const main = async () => {
    await connectDB();
    initAuth(mongoose.connection.db, mongoose.connection.getClient());
    await runSeed({ force: process.argv.includes('--force') });
    await mongoose.disconnect();
    if (global.__mongoMemoryServer) await global.__mongoMemoryServer.stop();
    process.exit(0);
  };
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
