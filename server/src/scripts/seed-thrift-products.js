/**
 * Seed / refresh the starter Thrift Store footwear in the database.
 * Matched by brand + title, so it is safe to run more than once.
 *
 * Usage (from /server, with MONGODB_URI set in .env):
 *   npm run seed-thrift
 *   DRY_RUN=1 node src/scripts/seed-thrift-products.js   (preview only, no writes)
 */
require('dotenv').config();

const mongoose = require('mongoose');
const config = require('../config/env');
const ThriftProduct = require('../models/thriftProduct.model');
const { THRIFT_SEED_PRODUCTS } = require('../data/thriftSeed');

// npm swallows `--dry-run` as its own flag, so also honour DRY_RUN=1 and npm_config_dry_run.
const dryRun =
  process.argv.includes('--dry-run') ||
  process.env.DRY_RUN === '1' ||
  process.env.npm_config_dry_run === 'true';

async function run() {
  await mongoose.connect(config.MONGODB_URI);
  console.log(`Connected to MongoDB${dryRun ? ' (dry run — no writes)' : ''}`);

  for (const item of THRIFT_SEED_PRODUCTS) {
    const existing = await ThriftProduct.findOne({ brand: item.brand, title: item.title });
    const label = `${item.brand} — ${item.title}`;

    if (dryRun) {
      console.log(existing ? `• would update ${label}` : `• would create ${label}`);
      continue;
    }

    if (existing) {
      Object.assign(existing, item, { isActive: true });
      await existing.save();
      console.log(`✓ updated ${label}`);
    } else {
      await ThriftProduct.create({ ...item, isActive: true });
      console.log(`✓ created ${label}`);
    }
  }

  const total = await ThriftProduct.countDocuments();
  const live = await ThriftProduct.countDocuments({ isActive: true, stock: { $gt: 0 } });
  console.log(`\nThrift products in DB: ${total} (${live} live in the app)`);
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('seed-thrift failed:', err.message);
  try {
    await mongoose.disconnect();
  } catch (_) {}
  process.exit(1);
});
