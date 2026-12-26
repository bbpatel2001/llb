import { User } from '../models/User';
import { Role } from '../models/Role';

const DEMO_EMAIL = process.env.DEMO_USER_EMAIL?.trim().toLowerCase() || 'demo@demo.com';
const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD || 'demo@1234';

let demoUserPromise: Promise<void> | undefined;

/** Creates or refreshes the shared demo account in the database used by this process. */
export function ensureDemoUser(): Promise<void> {
  demoUserPromise ??= upsertDemoUser().catch((error) => {
    demoUserPromise = undefined;
    throw error;
  });
  return demoUserPromise;
}

async function upsertDemoUser(): Promise<void> {
  await Role.updateOne(
    { key: 'demo' },
    {
      $set: {
        key: 'demo',
        name: 'Demo User',
        description: 'Can view only IMP-Dec-26 questions and answers.',
        permissions: [],
        system: true,
        active: true,
      },
    },
    { upsert: true },
  );
  const user = await User.findOne({ email: DEMO_EMAIL });
  if (user) {
    user.name = 'Demo User';
    user.role = 'demo';
    user.active = true;
    user.verified = true;
    user.university = 'Gujarat University';
    user.llbSemester = 1;
    user.passwordHash = DEMO_PASSWORD;
    user.examLanguage = 'gu';
    await user.save();
    return;
  }

  await User.create({
    name: 'Demo User',
    email: DEMO_EMAIL,
    passwordHash: DEMO_PASSWORD,
    role: 'demo',
    active: true,
    verified: true,
    university: 'Gujarat University',
    llbSemester: 1,
    examLanguage: 'gu',
  });
}
