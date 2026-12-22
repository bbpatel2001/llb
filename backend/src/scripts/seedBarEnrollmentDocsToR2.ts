import dotenv from 'dotenv';
import { uploadBarEnrollmentDocsToR2 } from '../services/barEnrollmentDocsService';

dotenv.config();

async function main() {
  const result = await uploadBarEnrollmentDocsToR2();
  console.log('Uploaded Bar Enrollment docs to R2:', result.uploaded);
  process.exit(0);
}

main().catch((err) => {
  console.error('Failed to upload Bar Enrollment docs to R2:', err);
  process.exit(1);
});
