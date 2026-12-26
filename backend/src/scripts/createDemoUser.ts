import 'dotenv/config';
import { connectDB, disconnectDB } from '../config/database';
import { ensureDemoUser } from '../services/demoUserService';

async function main() {
  await connectDB();
  await ensureDemoUser();
  console.log('Demo user ready: demo@demo.com');
  await disconnectDB();
}

main().catch(async (error) => {
  console.error('Failed to create demo user:', error);
  await disconnectDB();
  process.exitCode = 1;
});
