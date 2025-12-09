import { chromium } from "playwright";
import { connectDB } from "@price-tracker/db";
import { normalizeName } from "@price-tracker/matching";

export async function scrapeCostco() {
    console.log("Starting Costco Scraper...");
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    });
    const page = await context.newPage();
    const db = await connectDB();

    try {
        console.log("Navigating to Costco...");
        await page.goto("https://www.costco.ca/CatalogSearch?keyword=pampers", { timeout: 60000 });

        console.log("Parsing results...");
        await page.waitForSelector(".product", { timeout: 10000 }).catch(() => console.log("No products found or timeout"));

        const products = await page.$$eval(".product", items =>
            items.map(el => ({
                name: el.querySelector(".description")?.innerText.trim(),
                price: el.querySelector(".price")?.innerText.replace(/[^\d.]/g, ""),
                url: el.querySelector("a")?.href,
                image: el.querySelector("img")?.src
            }))
        );

        console.log(`Found ${products.length} products.`);

        let count = 0;
        for (const p of products) {
            if (!p.name || !p.price) continue;

            const price = parseFloat(p.price);
            if (isNaN(price)) continue;

            const existing = await db.collection("products_raw").findOne({ url: p.url });
            let productId;

            if (existing) {
                productId = existing._id;
                await db.collection("products_raw").updateOne(
                    { _id: existing._id },
                    { $set: { price, timestamp: new Date() } }
                );
            } else {
                const res = await db.collection("products_raw").insertOne({
                    store: "costco",
                    name: p.name,
                    normalizedName: normalizeName(p.name),
                    price: price,
                    url: p.url,
                    image: p.image,
                    timestamp: new Date()
                });
                productId = res.insertedId;
            }

            await db.collection("prices").insertOne({
                productId: productId.toString(),
                store: "costco",
                price: price,
                timestamp: new Date()
            });

            count++;
        }
        console.log(`Saved ${count} products to DB.`);

    } catch (error) {
        console.error("Error scraping Costco:", error);
    } finally {
        await browser.close();
    }
}
