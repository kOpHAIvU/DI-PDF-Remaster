/**
 * One-off clean-up after the move to per-annotation storage (docs/design/pdf-engine-decision.md, section 4).
 * Deletes the old one-per-file `{ pdfId, xfdf }` documents from the `annotations` collection. The viewer no longer
 * reads them (they have no `annotationId`), so this only frees space; the annotations in them are dropped, which the
 * decision allows for this demo.
 *
 *   MONGODB_URI=... npx ts-node scripts/drop-xfdf-annotations.ts          # count only
 *   MONGODB_URI=... npx ts-node scripts/drop-xfdf-annotations.ts --apply  # delete
 */
import mongoose from 'mongoose';

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Set MONGODB_URI');
  const apply = process.argv.includes('--apply');

  await mongoose.connect(uri);
  const collection = mongoose.connection.collection('annotations');
  const filter = { annotationId: { $exists: false } };
  const count = await collection.countDocuments(filter);
  console.log(`${count} XFDF annotation document(s) found.`);
  if (apply && count > 0) {
    const { deletedCount } = await collection.deleteMany(filter);
    console.log(`Deleted ${deletedCount}.`);
  } else if (count > 0) {
    console.log('Run again with --apply to delete them.');
  }
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
