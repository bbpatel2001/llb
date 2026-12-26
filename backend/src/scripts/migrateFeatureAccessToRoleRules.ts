import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/database';
import { FeatureAccessMode, PaidFeature } from '../models/PaidFeature';

function accessRulesFor(feature: { allowedRoles?: string[]; requiresPayment?: boolean; accessRules?: Array<{ role: string; access: FeatureAccessMode }> }) {
  if (feature.accessRules?.length) return feature.accessRules;
  const access: FeatureAccessMode = feature.requiresPayment === false ? 'free' : 'paid';
  return (feature.allowedRoles || []).map((role) => ({ role, access }));
}

async function main() {
  const target = process.env.IMPORT_TARGET || 'local';
  dotenv.config({ path: '../backend/.env' });
  if (target === 'production') {
    dotenv.config({ path: '../eduction-atlas-credentials.env', override: true });
    process.env.MONGODB_URI = '';
    process.env.MONGODB_DB_NAME = 'llb_platform';
  } else {
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/llb';
    process.env.MONGODB_DB_NAME = 'llb';
  }

  const apply = process.argv.includes('--apply');
  await connectDB();
  const features = await PaidFeature.find({}).sort({ key: 1 });
  const summary = [];
  for (const feature of features) {
    const accessRules = accessRulesFor(feature);
    summary.push({ key: feature.key, accessRules, changed: !feature.accessRules?.length });
    if (apply && !feature.accessRules?.length) {
      feature.accessRules = accessRules;
      feature.allowedRoles = accessRules.filter((rule) => rule.access !== 'denied').map((rule) => rule.role);
      feature.requiresPayment = false;
      await feature.save();
    }
  }
  console.log(JSON.stringify({ target, apply, features: summary }, null, 2));
  await disconnectDB();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await disconnectDB();
  process.exitCode = 1;
});
