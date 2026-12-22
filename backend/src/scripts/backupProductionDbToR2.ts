import 'dotenv/config';
import crypto from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { PutObjectCommand, S3Client, HeadObjectCommand } from '@aws-sdk/client-s3';
import { EJSON } from 'bson';
import { connectDB, disconnectDB } from '../config/database';

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required`);
  return value;
}

async function main() {
  await connectDB();
  const mongoose = (await import('mongoose')).default;
  const db = mongoose.connection.db!;
  const collections = (await db.listCollections().toArray()).map((item) => item.name).sort();
  const lines: string[] = [EJSON.stringify({
    kind: 'llb-mongodb-backup',
    version: 1,
    database: mongoose.connection.name,
    createdAt: new Date(),
    collections,
  })];
  const counts: Record<string, number> = {};

  for (const name of collections) {
    const collection = db.collection(name);
    lines.push(EJSON.stringify({ kind: 'collection', name, indexes: await collection.indexes() }));
    let count = 0;
    for await (const document of collection.find({}).batchSize(500)) {
      lines.push(EJSON.stringify({ kind: 'document', collection: name, document }));
      count += 1;
    }
    counts[name] = count;
  }

  const raw = Buffer.from(`${lines.join('\n')}\n`, 'utf8');
  const body = gzipSync(raw, { level: 9 });
  const hash = crypto.createHash('sha256').update(body).digest('hex');
  const timestamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const key = `backups/llb_platform/pre-sync-${timestamp}.ejsonl.gz`;
  const client = new S3Client({
    region: 'auto',
    endpoint: required('R2_ENDPOINT'),
    forcePathStyle: true,
    credentials: {
      accessKeyId: required('R2_ACCESS_KEY_ID'),
      secretAccessKey: required('R2_SECRET_ACCESS_KEY'),
    },
  });
  const bucket = required('R2_BUCKET');
  await client.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: body,
    ContentType: 'application/x-ndjson',
    ContentEncoding: 'gzip',
    Metadata: { database: 'llb_platform', sha256: hash, rawBytes: String(raw.byteLength) },
  }));
  const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
  console.log(JSON.stringify({ key, bytes: body.byteLength, sha256: hash, verifiedBytes: head.ContentLength, counts }));
  await disconnectDB();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await disconnectDB();
  process.exitCode = 1;
});
