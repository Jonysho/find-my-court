import { Browser } from "../framework/browser";
import { Venue } from "../models/types";

export interface VenueDiscoveryOptions {
    location: string; // Postcode or town name
    radiusMiles?: number; // Default 5
    activity?: string; // e.g., "badminton-60min"
}

export class BetterVenueDiscovery {
    async discoverVenues(options: VenueDiscoveryOptions): Promise<Venue[]> {
        const browser = Browser.getInstance();
        const page = await browser.newPage();
        const venues: Venue[] = [];

        try {
            console.log(`Discovering Better venues near ${options.location}...`);

            // Navigate to Better booking page
            await page.goto("https://bookings.better.org.uk/", {
                waitUntil: "domcontentloaded",
                timeout: 30000,
            });

            // Wait for page to load
            await page.waitForTimeout(2000);

            // Find and fill the search input
            const searchInput = await page.$('input[class*="SearchBar__StyledInput"]');
            if (!searchInput) {
                throw new Error("Could not find search input");
            }

            await searchInput.fill(options.location);
            await page.keyboard.press("Enter");

            // Wait for results to load
            console.log("Waiting for venue results...");
            await page.waitForTimeout(3000);

            // Find all venue cards
            const venueCards = await page.$$('div[class*="VenueCard__Wrap"]');
            console.log(`Found ${venueCards.length} venue cards`);

            for (const card of venueCards) {
                try {
                    // Extract venue name
                    const nameEl = await card.$('div');
                    const name = nameEl ? (await nameEl.innerText()).split('\n')[0] : '';

                    // Extract address
                    const addressEls = await card.$$('div');
                    let address = '';
                    if (addressEls.length > 1) {
                        address = await addressEls[1].innerText();
                    }

                    if (!name) {
                        console.log('Skipping card - no name found');
                        continue;
                    }

                    // Generate URL slug from name
                    const slug = name
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-|-$/g, '');

                    const activity = options.activity || 'badminton-60min';
                    const url = `https://bookings.better.org.uk/location/${slug}/${activity}`;

                    venues.push({
                        name,
                        address,
                        url,
                    });

                    console.log(`Discovered: ${name} - ${address}`);
                } catch (err) {
                    console.error('Error parsing venue card:', err);
                }
            }

            return venues;
        } catch (error: any) {
            console.error('Error discovering venues:', error);
            throw error;
        } finally {
            await page.close();
        }
    }
}
