/**
 * One-off script — write the RepairMyPair, MaintainMyPair and WashMyPair tile
 * content to the database.
 *
 * Updates name, description, price and order on the service-level rows
 * (matched by serviceType + code). Creates a row if one is missing. Progress
 * steps and estimate days on existing rows are left untouched.
 *
 * Usage (from /server, with MONGODB_URI set in .env):
 *   npm run update-repair-content
 *   npm run update-repair-content -- --dry-run   (preview only, no writes)
 *   DRY_RUN=1 node src/scripts/update-repair-content.js
 */
require('dotenv').config();

const mongoose = require('mongoose');
const config = require('../config/env');
const CareServiceProblem = require('../models/careServiceProblem.model');
const {
  REPAIR_SERVICE_CONTENT,
  MAINTENANCE_SERVICE_CONTENT,
  WASH_SERVICE_CONTENT,
} = require('../data/repairServiceContent');
const { CARE_PROBLEM_PROGRESS } = require('../data/careProblemProgress.seed');

// npm swallows `--dry-run` as its own flag, so also honour DRY_RUN=1 and
// npm's own `npm_config_dry_run` env var (set when the flag is passed).
const dryRun =
  process.argv.includes('--dry-run') ||
  process.env.DRY_RUN === '1' ||
  process.env.npm_config_dry_run === 'true';

const GROUPS = [
  { serviceType: 'repair', items: REPAIR_SERVICE_CONTENT },
  { serviceType: 'maintenance', items: MAINTENANCE_SERVICE_CONTENT },
  { serviceType: 'wash', items: WASH_SERVICE_CONTENT },
];

async function run() {
  await mongoose.connect(config.MONGODB_URI);
  console.log(`Connected to MongoDB${dryRun ? ' (dry run — no writes)' : ''}`);

  for (const { serviceType, items } of GROUPS) {
    console.log(`\n${serviceType}`);
    for (const item of items) {
      const filter = { serviceType, code: item.code };
      const existing = await CareServiceProblem.findOne(filter).lean();

      if (dryRun) {
        console.log(
          existing
            ? `• would update ${item.code} (${existing.name})`
            : `• would create ${item.code}`
        );
        continue;
      }

      const progress = CARE_PROBLEM_PROGRESS[item.code];
      const result = await CareServiceProblem.updateOne(
        filter,
        {
          $set: {
            name: item.name,
            description: item.description,
            priceRupees: item.priceRupees,
            sortOrder: item.sortOrder,
            isActive: true,
            categoryCodes: [],
          },
          $setOnInsert: {
            estimateDays: progress?.estimateDays ?? 7,
            progressSteps: progress?.progressSteps ?? [],
          },
        },
        { upsert: true }
      );
      console.log(
        `✓ ${item.code}: ${result.upsertedCount ? 'created' : result.modifiedCount ? 'updated' : 'already up to date'}`
      );
    }
  }

  await mongoose.disconnect();
  console.log('\nDone.');
}

run().catch(async (err) => {
  console.error('update-repair-content failed:', err.message);
  try {
    await mongoose.disconnect();
  } catch (_) {}
  process.exit(1);
});
