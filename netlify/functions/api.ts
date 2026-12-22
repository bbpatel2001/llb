import serverless from "serverless-http";
import app from "../../backend/src/index";
import { connectDB } from "../../backend/src/config/database";
import { ensureDemoUser } from "../../backend/src/services/demoUserService";

let databasePromise: ReturnType<typeof connectDB> | undefined;

export const handler = async (event: any, context: any) => {
  databasePromise ??= connectDB().catch((error) => {
    databasePromise = undefined;
    throw error;
  });
  await databasePromise;
  await ensureDemoUser();
  return serverless(app)(event, context);
};
