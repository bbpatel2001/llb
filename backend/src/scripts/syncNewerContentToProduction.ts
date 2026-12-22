import 'dotenv/config';
import { connectDB, disconnectDB } from '../config/database';

const CONTENT_COLLECTIONS = [
  'questions',
  'answers',
  'paper',
  'papers',
  'flashcards',
  'flashcarddecks',
  'syllabuses',
  'caselaws',
] as const;

function timeOf(document: any): number {
  const value = document?.updatedAt || document?.createdAt;
  return value ? new Date(value).getTime() : 0;
}

async function main() {
  const mongoose = (await import('mongoose')).default;
  const local = await mongoose.createConnection('mongodb://localhost:27017/llb').asPromise();
  await connectDB();
  const localDb = local.db!;
  const production = mongoose.connection.db!;
  const summary: Array<Record<string, unknown>> = [];

  for (const name of CONTENT_COLLECTIONS) {
    const localDocs = await localDb.collection(name).find({}).toArray();
    const productionCollection = production.collection(name);
    const productionDocs = await productionCollection.find({}).toArray();
    const productionById = new Map(productionDocs.map((document) => [String(document._id), document]));
    let inserted = 0;
    let updated = 0;
    let skippedProductionNewer = 0;
    let skippedSame = 0;
    let failed = 0;

    for (const document of localDocs) {
      const existing = productionById.get(String(document._id));
      if (existing && timeOf(existing) > timeOf(document)) {
        skippedProductionNewer += 1;
        continue;
      }
      if (existing && timeOf(existing) === timeOf(document)) {
        skippedSame += 1;
        continue;
      }

      try {
        if (!existing) {
          await productionCollection.insertOne(document);
          inserted += 1;
        } else {
          const { _id, ...fields } = document;
          await productionCollection.updateOne({ _id }, { $set: fields });
          updated += 1;
        }
      } catch (error) {
        failed += 1;
        console.error(JSON.stringify({ collection: name, id: String(document._id), error: error instanceof Error ? error.message : String(error) }));
      }
    }
    summary.push({ collection: name, inserted, updated, skippedProductionNewer, skippedSame, failed });
  }

  const localRoles = await localDb.collection('roles').find({}).toArray();
  const productionRoles = await production.collection('roles').find({}).toArray();
  const productionRoleByKey = new Map(productionRoles.map((role) => [role.key, role]));
  let roleInserted = 0;
  let roleUpdated = 0;
  let roleSkippedProductionNewer = 0;
  let roleSkippedSame = 0;
  for (const role of localRoles) {
    const existing = productionRoleByKey.get(role.key);
    if (existing && timeOf(existing) > timeOf(role)) {
      roleSkippedProductionNewer += 1;
      continue;
    }
    if (existing && timeOf(existing) === timeOf(role)) {
      roleSkippedSame += 1;
      continue;
    }
    const { _id, ...fields } = role;
    if (!existing) {
      await production.collection('roles').insertOne(role);
      roleInserted += 1;
    } else {
      await production.collection('roles').updateOne({ key: role.key }, { $set: fields });
      roleUpdated += 1;
    }
  }
  summary.push({ collection: 'roles(by key)', inserted: roleInserted, updated: roleUpdated, skippedProductionNewer: roleSkippedProductionNewer, skippedSame: roleSkippedSame, failed: 0 });
  console.log(JSON.stringify(summary));
  await local.close();
  await disconnectDB();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await disconnectDB();
  process.exitCode = 1;
});
