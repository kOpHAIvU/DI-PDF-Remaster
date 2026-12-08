/**
 * One-off data fix for the Recent documents redesign. Safe to run more than once.
 *
 * 1. `pdffiles.ownerId`: string → ObjectId.
 * 2. `recentdocuments.openedAt`: filled from the legacy `date` string (`vi-VN`, Asia/Ho_Chi_Minh). Until then those
 *    entries sort as the oldest.
 * 3. `recentdocuments.fileId` / `userId`: string → ObjectId. These paths used to be Mixed, so uploads stored strings
 *    and opening a file stored ObjectIds, and the list only saw one kind. When both kinds exist for the same file and
 *    user, the most recently opened entry is kept and the other is deleted (the pair is unique).
 *
 *   npm run migrate:recent-opened-at
 *
 * Reads `MONGODB_URI` from the environment or `.env`.
 */
import 'dotenv/config';
import mongoose, { Types } from 'mongoose';

import { parseLegacyDate } from '../src/module/recent-document/recent-document.dates';

const BATCH_SIZE = 500;

type Collection = mongoose.mongo.Collection;

const toObjectId = (value: unknown) =>
  typeof value === 'string' && Types.ObjectId.isValid(value) ? new Types.ObjectId(value) : value;

async function normaliseOwnerIds(files: Collection) {
  const { modifiedCount } = await files.updateMany({ ownerId: { $type: 'string' } }, [
    { $set: { ownerId: { $toObjectId: '$ownerId' } } },
  ]);
  return modifiedCount;
}

async function fillOpenedAt(recent: Collection) {
  const cursor = recent.find({ openedAt: { $exists: false } }, { projection: { _id: 1, date: 1 } });
  let operations: mongoose.mongo.AnyBulkWriteOperation[] = [];
  let updated = 0;
  let unreadable = 0;

  for await (const entry of cursor) {
    const openedAt = parseLegacyDate(entry.date as string | undefined);
    if (!openedAt) {
      unreadable += 1;
      continue;
    }
    operations.push({ updateOne: { filter: { _id: entry._id }, update: { $set: { openedAt } } } });
    if (operations.length >= BATCH_SIZE) {
      updated += (await recent.bulkWrite(operations)).modifiedCount;
      operations = [];
    }
  }
  if (operations.length) updated += (await recent.bulkWrite(operations)).modifiedCount;
  return { updated, unreadable };
}

const openedTime = (entry: mongoose.mongo.Document | null) =>
  entry?.openedAt instanceof Date ? entry.openedAt.getTime() : -Infinity;

async function normaliseRecentIds(recent: Collection) {
  const cursor = recent.find({ $or: [{ fileId: { $type: 'string' } }, { userId: { $type: 'string' } }] });
  let converted = 0;
  let merged = 0;

  for await (const entry of cursor) {
    const fileId = toObjectId(entry.fileId);
    const userId = toObjectId(entry.userId);
    const twin = await recent.findOne({ _id: { $ne: entry._id }, fileId, userId });

    if (!twin) {
      await recent.updateOne({ _id: entry._id }, { $set: { fileId, userId } });
      converted += 1;
      continue;
    }

    // Keep whichever was opened last, under the ObjectId ids; drop the other.
    const keepThis = openedTime(entry) > openedTime(twin);
    await recent.deleteOne({ _id: keepThis ? twin._id : entry._id });
    if (keepThis) await recent.updateOne({ _id: entry._id }, { $set: { fileId, userId } });
    merged += 1;
  }
  return { converted, merged };
}

async function main() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error('MONGODB_URI is not set');

  await mongoose.connect(uri);
  const { db } = mongoose.connection;
  if (!db) throw new Error('No database connection');
  const files = db.collection('pdffiles');
  const recent = db.collection('recentdocuments');

  const owners = await normaliseOwnerIds(files);
  const openedAt = await fillOpenedAt(recent);
  const ids = await normaliseRecentIds(recent);

  console.log(`pdffiles.ownerId converted to ObjectId: ${owners}`);
  console.log(
    `openedAt filled: ${openedAt.updated} (no readable date, still sort as the oldest: ${openedAt.unreadable})`,
  );
  console.log(`Recent ids converted to ObjectId: ${ids.converted}; duplicate entries merged: ${ids.merged}`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => void mongoose.disconnect());
