import 'dotenv/config';
import mongoose from 'mongoose';
import { syncAllEnabledFeeds } from '../services/legalRssService';

async function run() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('MONGODB_URI is not set.');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB');

  const { totalInserted, results } = await syncAllEnabledFeeds();
  if (results.length === 0) {
    console.log('No enabled SourceFeed records found. Add one via /api/admin/legal-feeds/feeds and re-run.');
  } else {
    for (const r of results) {
      if (r.status === 'ok') {
        console.log(`[OK] ${r.name}: ${r.inserted} new item(s) staged (parsed ${r.parsed})`);
      } else {
        console.error(`[ERR] ${r.name}: ${r.error}`);
      }
    }
    console.log(`Done. Total newly staged items: ${totalInserted}`);
  }

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
