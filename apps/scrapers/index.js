import "dotenv/config";
import { scrapeCostco } from "./stores/costco/index.js";
import { connectDB } from "@price-tracker/db";

async function main() {
    console.log("🚀 Starting Price Tracker Scrapers...");

    // Ensure DB connection works first
    await connectDB();

    // Run scrapers sequentially or parallel
    await scrapeCostco();

    console.log("✅ Scraping complete!");
    process.exit(0);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
