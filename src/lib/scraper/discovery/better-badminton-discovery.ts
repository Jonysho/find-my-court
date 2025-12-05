import { Browser } from "../framework/browser";
import { Venue } from "../models/types";

export interface BetterBadmintonSearchOptions {
    location: string; // Not used - we search "London" to get all venues
    onlyAvailable?: boolean;
}

export class BetterBadmintonDiscovery {
    // Cache venues so we don't need to re-fetch for every date
    private static cachedVenues: Venue[] | null = null;
    private static cacheTimestamp: number | null = null;
    private static readonly CACHE_DURATION_MS = 60 * 60 * 1000; // 1 hour

    async discoverVenues(options: BetterBadmintonSearchOptions): Promise<Venue[]> {
        // Check if we have cached venues that are still fresh
        if (BetterBadmintonDiscovery.cachedVenues && BetterBadmintonDiscovery.cacheTimestamp) {
            const age = Date.now() - BetterBadmintonDiscovery.cacheTimestamp;
            if (age < BetterBadmintonDiscovery.CACHE_DURATION_MS) {
                console.log(`\n💾 Using cached venues(${BetterBadmintonDiscovery.cachedVenues.length} venues, age: ${Math.round(age / 1000)}s)`);
                return BetterBadmintonDiscovery.cachedVenues;
            } else {
                console.log(`\n🔄 Cache expired(age: ${Math.round(age / 1000)}s), re - fetching venues...`);
            }
        }

        const browser = Browser.getInstance();
        const page = await browser.newPage();
        const venues: Venue[] = [];

        try {
            console.log(`\n ========================================`);
            console.log(`🔍 VENUE DISCOVERY STARTED`);
            console.log(`========================================`);

            // Navigate to the badminton page
            console.log(`📄 Navigating to Better.org.uk badminton page...`);
            await page.goto("https://www.better.org.uk/what-we-offer/activities/badminton", {
                waitUntil: "domcontentloaded",
                timeout: 30000, // 30 second timeout
            });
            console.log(`✓ Page loaded`);

            await page.waitForTimeout(2000);

            // Dismiss cookie banner if present
            console.log(`🍪 Checking for cookie banner...`);
            try {
                const acceptButton = await page.$('button#onetrust-accept-btn-handler');
                if (acceptButton) {
                    await acceptButton.click();
                    console.log(`✓ Cookie banner dismissed`);
                    await page.waitForTimeout(1000);
                } else {
                    console.log(`ℹ️  No cookie banner found`);
                }
            } catch (e) {
                console.log(`ℹ️  No cookie banner`);
            }

            // Fill in "London" to get a broad list of venues
            console.log(`🔎 Searching for "London" venues...`);
            const searchInput = await page.$('input[name="venue_search[searchterm]"]');
            if (searchInput) {
                await searchInput.fill("London");
                await searchInput.press("Enter");
                console.log(`✓ Search submitted`);

                // Wait for AJAX results - the page uses remote: true so it's AJAX
                console.log(`⏳ Waiting for venue results to load...`);

                // Wait for the results section to appear
                try {
                    await page.waitForSelector('section.facility-finder__results', { timeout: 30000 });
                    console.log(`✓ Results section appeared`);
                } catch (e) {
                    console.log(`⚠️  Results section didn't appear within 30s, continuing anyway...`);
                }

                // Give it extra time for all venues to load
                await page.waitForTimeout(3000);
                console.log(`✓ Wait complete`);
            } else {
                console.log(`❌ Could not find search input!`);
            }

            // Now scrape the venue list
            console.log(`\n📋 Extracting venue information...`);
            const venueArticles = await page.$$('article.facility-finder__result');
            console.log(`✓ Found ${venueArticles.length} venue articles on page`);

            if (venueArticles.length === 0) {
                console.log(`⚠️  WARNING: No venue articles found! The page structure might have changed.`);
            }

            for (let i = 0; i < venueArticles.length; i++) {
                const article = venueArticles[i];
                try {
                    // Extract venue name
                    const nameLink = await article.$('.facility-finder__result-heading a');
                    const name = nameLink ? await nameLink.innerText() : '';

                    // Extract address - clean up formatting
                    const addressDiv = await article.$('.facility-finder__address');
                    let address = '';
                    if (addressDiv) {
                        const rawAddress = await addressDiv.innerText();
                        // Replace newlines with comma-space
                        // Add space before capital letters that follow lowercase (e.g., "RoadHackney" -> "Road Hackney")
                        address = rawAddress
                            .replace(/\n+/g, ', ')
                            .replace(/([a-z])([A-Z])/g, '$1, $2')
                            .replace(/\s+/g, ' ')
                            .replace(/,\s*,+/g, ',')
                            .replace(/^,\s*/, '')
                            .replace(/,\s*$/, '')
                            .trim();
                    }

                    // Extract booking URL
                    const bookLink = await article.$('a[href*="bookings.better.org.uk"]');
                    const bookingUrl = bookLink ? await bookLink.getAttribute('href') : null;

                    if (!name || !bookingUrl) {
                        console.log(`⚠️  Venue ${i + 1}: Missing name or booking URL, skipping`);
                        continue;
                    }

                    // Extract slug from booking URL
                    const slugMatch = bookingUrl.match(/\/location\/([^\/]+)/);
                    const slug = slugMatch ? slugMatch[1] : null;

                    if (!slug) {
                        console.log(`⚠️  Venue ${i + 1} (${name}): Could not extract slug, skipping`);
                        continue;
                    }

                    venues.push({
                        name: name.trim(),
                        address: address.trim(),
                        url: `https://bookings.better.org.uk/location/${slug}`,
                    });

                    console.log(`✓ Venue ${i + 1}: ${name} (${slug})`);
                } catch (err) {
                    console.error(`❌ Error parsing venue ${i + 1}:`, err);
                }
            }

            console.log(`\n========================================`);
            console.log(`✅ VENUE DISCOVERY COMPLETE`);
            console.log(`📊 Total venues discovered: ${venues.length}`);
            console.log(`========================================\n`);

            // Cache the venues
            BetterBadmintonDiscovery.cachedVenues = venues;
            BetterBadmintonDiscovery.cacheTimestamp = Date.now();
            console.log(`💾 Venues cached for future requests\n`);

            return venues;
        } catch (error: any) {
            console.error('Error discovering venues:', error);
            throw error;
        } finally {
            await page.close();
        }
    }
}
