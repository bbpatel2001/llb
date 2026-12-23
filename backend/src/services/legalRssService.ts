import { SourceFeed, ISourceFeed } from '../models/SourceFeed';
import { StagedCaseLaw } from '../models/StagedCaseLaw';

export interface ParsedRssItem {
  title: string;
  link: string;
  pubDate?: Date;
  description: string;
}

export interface FeedSyncResult {
  feedId: string;
  name: string;
  status: 'ok' | 'error';
  parsed: number;
  inserted: number;
  error?: string;
}

function stripTags(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  return match ? stripTags(match[1]) : '';
}

export function parseRssXml(xml: string): ParsedRssItem[] {
  const items: ParsedRssItem[] = [];
  const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) || [];

  for (const block of itemMatches) {
    const title = extractTag(block, 'title');
    const link = extractTag(block, 'link');
    const pubDateRaw = extractTag(block, 'pubDate');
    const description = extractTag(block, 'description');

    if (!title || !link) continue;

    const pubDate = pubDateRaw ? new Date(pubDateRaw) : undefined;
    items.push({
      title,
      link,
      pubDate: pubDate && !Number.isNaN(pubDate.getTime()) ? pubDate : undefined,
      description: description.slice(0, 600),
    });
  }

  return items;
}

export async function syncSingleFeed(feed: ISourceFeed): Promise<FeedSyncResult> {
  try {
    const response = await fetch(feed.url, {
      headers: { 'User-Agent': 'LLB-Learning-Platform-FeedBot/1.0' },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`);
    }

    const xml = await response.text();
    const items = parseRssXml(xml);
    let inserted = 0;

    for (const item of items) {
      const result = await StagedCaseLaw.updateOne(
        { sourceUrl: item.link },
        {
          $setOnInsert: {
            feedId: feed._id,
            title: item.title,
            sourceName: feed.name,
            sourceUrl: item.link,
            publishedAt: item.pubDate,
            summary: item.description,
            category: feed.category,
            status: 'pending',
          },
        },
        { upsert: true }
      );

      if (result.upsertedCount > 0) inserted += 1;
    }

    feed.lastFetchedAt = new Date();
    feed.lastStatus = 'ok';
    feed.lastError = undefined;
    feed.errorCount = 0;
    feed.itemsFetchedTotal += inserted;
    await feed.save();

    return {
      feedId: String(feed._id),
      name: feed.name,
      status: 'ok',
      parsed: items.length,
      inserted,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    feed.lastFetchedAt = new Date();
    feed.lastStatus = 'error';
    feed.lastError = message;
    feed.errorCount += 1;
    await feed.save();

    return {
      feedId: String(feed._id),
      name: feed.name,
      status: 'error',
      parsed: 0,
      inserted: 0,
      error: message,
    };
  }
}

export async function syncAllEnabledFeeds(): Promise<{
  totalInserted: number;
  results: FeedSyncResult[];
}> {
  const feeds = await SourceFeed.find({ enabled: true });
  const results: FeedSyncResult[] = [];
  let totalInserted = 0;

  for (const feed of feeds) {
    const result = await syncSingleFeed(feed);
    results.push(result);
    totalInserted += result.inserted;
  }

  return { totalInserted, results };
}
