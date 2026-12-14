import cron from "node-cron";
import { emailReportsToEveryone } from "../controllers/reportController.js";
import { previousMonth } from "./impactStats.js";

// Emails last month's impact report to every user on the 1st of each month at 9:00 AM (Bangladesh time).
// Only runs when MONTHLY_REPORTS_ENABLED=true in .env, so 4 laptops running the project
// do not all send the same emails.
export const startMonthlyReportJob = () => {
  if (process.env.MONTHLY_REPORTS_ENABLED !== "true") {
    console.log("Monthly report emails: off (set MONTHLY_REPORTS_ENABLED=true to turn on)");
    return;
  }

  cron.schedule(
    "0 9 1 * *",
    async () => {
      try {
        const result = await emailReportsToEveryone(previousMonth());
        console.log(`Monthly reports for ${result.month}: ${result.sent} emailed, ${result.skipped} skipped`);
      } catch (error) {
        console.error("Monthly report job failed:", error.message);
      }
    },
    { timezone: "Asia/Dhaka" }
  );

  console.log("Monthly report emails: on (1st of every month, 9:00 AM Bangladesh time)");
};
