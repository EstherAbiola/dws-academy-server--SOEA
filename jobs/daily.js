import "dotenv/config";
// Importing the app registers every model and association, as for API requests.
import "../server.js";
import { connectDB } from "../config/db.js";
import { runDailyJob } from "../services/dailyJob.js";

/** AWS Lambda entry point for the once-a-day schedule in serverless.yml. */
export async function handler() {
  await connectDB();
  return runDailyJob(new Date());
}
