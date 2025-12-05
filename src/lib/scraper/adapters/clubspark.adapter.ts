import { CourtAdapter } from "../framework/adapter.interface";
import { AvailabilityResult, Venue, Court, Slot } from "../models/types";
import { Browser } from "../framework/browser";
import { format } from "date-fns";

export class ClubSparkAdapter implements CourtAdapter {
    platform = "clubspark";

    canHandle(url: string): boolean {
        return url.includes("clubspark.lta.org.uk");
    }

    async fetchAvailability(venue: Venue, date: Date): Promise<AvailabilityResult> {
        const browser = Browser.getInstance();
        const page = await browser.newPage();

        try {
            // ClubSpark allows date in query param: ?date=YYYY-MM-DD
            const dateStr = format(date, "yyyy-MM-dd");
            const url = new URL(venue.url);
            url.searchParams.set("date", dateStr);

            console.log(`Navigating to ${url.toString()}`);
            await page.goto(url.toString(), { waitUntil: "networkidle" });

            // Wait for the calendar container
            // Note: Selectors might need tuning based on specific venue themes, 
            // but .resource-view or .day-view is common.
            // We'll try to find any element that looks like a slot.
            try {
                await page.waitForSelector('.resource-view, .day-view', { timeout: 10000 });
            } catch (e) {
                console.warn("Could not find .resource-view or .day-view, proceeding anyway to check for slots...");
            }

            // Scrape courts and slots
            // This is a heuristic approach based on common ClubSpark layouts
            const courts: Court[] = [];

            // Attempt to find court headers
            const courtHeaders = await page.$$('.resource-header .resource-name, th.resource-name');

            if (courtHeaders.length > 0) {
                for (const header of courtHeaders) {
                    const name = await header.innerText();
                    courts.push({ name: name.trim(), slots: [] });
                }
            } else {
                // Fallback: if no headers found, maybe it's a list view or we just create a generic court
                courts.push({ name: "Court 1", slots: [] });
            }

            // Find all slots
            // Slots often have classes like 'interval', 'booking-slot', 'available', 'unavailable'
            const slotElements = await page.$$('.interval, .booking-slot');

            console.log(`Found ${slotElements.length} potential slots`);

            for (const el of slotElements) {
                const isAvailable = await el.evaluate(node =>
                    node.classList.contains('available') ||
                    !node.classList.contains('unavailable') && !node.classList.contains('booked')
                );

                // Try to extract time and price
                // Often stored in data attributes or child text
                const timeText = await el.innerText();
                const dataTime = await el.getAttribute('data-time'); // e.g. "09:00"
                const dataLength = await el.getAttribute('data-length'); // e.g. "60"

                let start = "00:00";
                let end = "00:00";

                if (dataTime) {
                    start = dataTime;
                    // Calculate end time if length is available
                    if (dataLength) {
                        const [h, m] = start.split(':').map(Number);
                        const len = parseInt(dataLength);
                        const endDate = new Date();
                        endDate.setHours(h, m + len);
                        end = format(endDate, "HH:mm");
                    } else {
                        // Default to 1 hour
                        const [h, m] = start.split(':').map(Number);
                        end = `${h + 1}:${m.toString().padStart(2, '0')}`;
                    }
                } else {
                    // Try parsing text like "09:00 - 10:00"
                    const match = timeText.match(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/);
                    if (match) {
                        start = match[1];
                        end = match[2];
                    }
                }

                // Price
                let price = 0;
                const priceMatch = timeText.match(/£(\d+(\.\d{2})?)/);
                if (priceMatch) {
                    price = parseFloat(priceMatch[1]);
                }

                // Assign to a court (simple round-robin or based on column index if we had it)
                // For now, we'll just add to the first court if we can't distinguish
                // In a real implementation, we'd map columns to courts more precisely
                if (courts.length > 0) {
                    // If we have multiple courts, we need to know which one this slot belongs to.
                    // Often slots are in a grid. 
                    // For this MVP, we will just add to "Court 1" or try to find the court index.
                    courts[0].slots.push({
                        start,
                        end,
                        price,
                        available: isAvailable,
                        currency: "GBP"
                    });
                }
            }

            return {
                venueName: venue.name,
                address: venue.address,
                courts,
            };

        } catch (error: any) {
            console.error(`Error scraping ClubSpark venue ${venue.name}:`, error);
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
