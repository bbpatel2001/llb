import 'dotenv/config';
import mongoose from 'mongoose';
import { SourceFeed } from '../models/SourceFeed';

const DEFAULT_FEEDS = [
  {
    name: 'LiveLaw - Supreme Court',
    url: 'https://www.livelaw.in/rss/supreme-court',
    category: 'case_law' as const,
    enabled: true,
  },
  {
    name: 'LiveLaw - Top Stories',
    url: 'https://www.livelaw.in/rss/top-stories',
    category: 'news' as const,
    enabled: true,
  },
  {
    name: 'Bar & Bench',
    url: 'https://www.barandbench.com/stories.rss',
    category: 'news' as const,
    enabled: true,
  },
];

async function run() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('MONGODB_URI is not set.');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB');

  for (const feed of DEFAULT_FEEDS) {
    const result = await SourceFeed.updateOne(
      { url: feed.url },
      { $setOnInsert: feed },
      { upsert: true }
    );
    console.log(`${result.upsertedCount > 0 ? '[ADDED]' : '[EXISTS]'} ${feed.name}`);
  }

  await mongoose.disconnect();
  console.log('Done seeding default RSS feeds.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
