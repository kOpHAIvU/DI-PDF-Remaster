/**
 * One-off: fills `RecentDocument.openedAt` from the legacy `date` string (`vi-VN`, Asia/Ho_Chi_Minh) for every entry
 * that has none. Safe to run more than once. Until it has run, those entries sort as the oldest.
 *
 *   npx ts-node -r tsconfig-paths/register scripts/migrate-recent-opened-at.ts
 *
 * Reads `MONGODB_URI` from the environment or `.env`.
 */
import 'dotenv/config';
import mongoose from 'mongoose';

import { parseLegacyDate } from '../src/module/recent-document/recent-document.dates';

const BATCH_SIZE = 500;

async function main() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error('MONGODB_URI is not set');

  await mongoose.connect(uri);
  const collection = mongoose.connection.collection('recentdocuments');

  const cursor = collection.find({ openedAt: { $exists: false } }, { projection: { _id: 1, date: 1 } });
  let operations: mongoose.mongo.AnyBulkWriteOperation[] = [];
  let updated = 0;
  let skipped = 0;

  for await (const entry of cursor) {
    const openedAt = parseLegacyDate(entry.date as string | undefined);
    if (!openedAt) {
      skipped += 1;
      continue;
    }
    operations.push({ updateOne: { filter: { _id: entry._id }, update: { $set: { openedAt } } } });
    if (operations.length >= BATCH_SIZE) {
      updated += (await collection.bulkWrite(operations)).modifiedCount;
      operations = [];
    }
  }
  if (operations.length) updated += (await collection.bulkWrite(operations)).modifiedCount;

  console.log(`openedAt set on ${updated} entries; ${skipped} had no readable date and still sort as the oldest.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => void mongoose.disconnect());
