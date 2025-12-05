import { CourtAdapter } from "../framework/adapter.interface";
import { AvailabilityResult, Venue, Court, Slot } from "../models/types";
import { Browser } from "../framework/browser";
import { format } from "date-fns";

export class BetterAdapter implements CourtAdapter {
    platform = "better";

    canHandle(url: string): boolean {
        return url.includes("better.org.uk");
    }

    async fetchAvailability(venue: Venue, date: Date): Promise<AvailabilityResult> {
        const browser = Browser.getInstance();
        const page = await browser.newPage();

        try {
            // Construct URL: https://bookings.better.org.uk/location/{slug}/{activity}/{date}/by-time
            // We expect venue.url to be the base location URL, e.g. https://bookings.better.org.uk/location/finsbury-leisure-centre
            // And we need to append the activity. For now, we'll hardcode 'badminton-60min' or try to detect.
            // A robust way is to let venue.url be the FULL url to the activity if possible, or just the location.

            let targetUrl = venue.url;
            const dateStr = format(date, "yyyy-MM-dd");

            if (!targetUrl.includes(dateStr)) {
                // If URL doesn't have date, append it. 
                // Assumption: venue.url ends with /badminton-60min or similar
                if (targetUrl.endsWith('/')) {
                    targetUrl = targetUrl.slice(0, -1);
                }
                targetUrl = `${targetUrl}/${dateStr}/by-time`;
            }

            console.log(`\n🌐 Navigating to: ${targetUrl}`);

            try {
                const response = await page.goto(targetUrl, {
                    waitUntil: "domcontentloaded",
                    timeout: 30000
                });

                // Check if page loaded successfully (not 404)
                if (!response || response.status() === 404) {
                    console.log(`Venue doesn't have badminton (404)`);
                    return {
                        venueName: venue.name,
                        address: venue.address,
                        courts: [],
                    };
                }
            } catch (error: any) {
                if (error.message.includes('Timeout')) {
                    console.log('Page load timed out, but continuing anyway...');
                } else {
                    throw error;
                }
            }


            // Wait for dynamic content - Better uses React so we need to wait for it to render
            console.log("Waiting for page to render...");
            await page.waitForTimeout(3000);

            // Check for "No results"
            const bodyText = await page.textContent('body').catch(() => '');
            if (bodyText && bodyText.includes("No results were found")) {
                console.log("No results found for this date.");
                return {
                    venueName: venue.name,
                    address: venue.address,
                    courts: [],
                };
            }

            console.log(`\n📅 Scraping slots for ${venue.name}...`);
            console.log(`   URL: ${targetUrl}`);

            const courts: Court[] = [{ name: "Main Hall", slots: [] }];

            // Better uses ClassCardComponent with obfuscated class names
            // Look for the wrapper divs that contain class cards
            const classCards = await page.$$('div[class*="ClassCardComponent__Wrap"]');
            console.log(`   Found ${classCards.length} class cards`);

            for (const card of classCards) {
                try {
                    // Get the time (e.g., "11:00 - 12:00")
                    const timeEl = await card.$('div[class*="ClassCardComponent__ClassTime"]');
                    const timeText = timeEl ? await timeEl.innerText() : '';

                    // Get the price (e.g., "£21.40")
                    const priceEl = await card.$('div[class*="ClassCardComponent__Price"]');
                    const priceText = priceEl ? await priceEl.innerText() : '';

                    // Check for "spaces available" text to determine actual availability
                    const spacesEl = await card.$('span[class*="ContextualComponent__BookWrap"]');
                    const spacesText = spacesEl ? await spacesEl.innerText() : '';

                    // Check if there's a book button AND if spaces > 0
                    const bookButton = await card.$('button:has-text("Book"), a:has-text("Book")');
                    const spacesMatch = spacesText.match(/(\d+)\s*space/);
                    const spacesCount = spacesMatch ? parseInt(spacesMatch[1]) : 0;
                    const isAvailable = !!bookButton && spacesCount > 0;

                    // Extract booking URL from the link
                    const bookLink = await card.$('a[href*="/slot/"]');
                    const bookingUrl = bookLink ? await bookLink.getAttribute('href') : null;
                    const fullBookingUrl = bookingUrl ? `https://bookings.better.org.uk${bookingUrl}` : undefined;

                    console.log(`   📍 Slot: ${timeText} | £${priceText} | ${spacesCount} spaces | ${isAvailable ? '✅ Available' : '❌ Booked'}`);

                    // Parse time
                    const timeMatch = timeText.match(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/);
                    if (!timeMatch) {
                        console.log(`   ⚠️  Skipping - couldn't parse time from: ${timeText}`);
                        continue;
                    }

                    // Parse price
                    const priceMatch = priceText.match(/£(\d+(\.\d{2})?)/);
                    const price = priceMatch ? parseFloat(priceMatch[1]) : 0;

                    courts[0].slots.push({
                        start: timeMatch[1],
                        end: timeMatch[2],
                        price,
                        currency: "GBP",
                        available: isAvailable,
                        bookingUrl: fullBookingUrl,
                        spaces: spacesCount,
                    } as any); // Cast to any to allow bookingUrl
                } catch (err) {
                    console.error('   ❌ Error parsing class card:', err);
                }
            }

            console.log(`   ✅ Extracted ${courts[0].slots.length} total slots for ${venue.name}\n`);

            return {
                venueName: venue.name,
                address: venue.address,
                courts,
            };

        } catch (error: any) {
            console.error(`Error scraping Better venue ${venue.name}:`, error);
            return {
                venueName: venue.name,
                address: venue.address,
                courts: [],
                error: error.message
            };
        } finally {
            await page.close();
        }
    }
}
