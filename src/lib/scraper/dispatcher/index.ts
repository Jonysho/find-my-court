import { CourtAdapter } from "../framework/adapter.interface";
import { MockAdapter } from "../adapters/mock.adapter";
import { BetterAdapter } from "../adapters/better.adapter";
import { Venue, AvailabilityResult } from "../models/types";

export class ScraperDispatcher {
    private adapters: CourtAdapter[] = [];

    constructor() {
        this.registerAdapter(new MockAdapter());
        this.registerAdapter(new BetterAdapter());
        // this.registerAdapter(new ClubSparkAdapter());
    }

    registerAdapter(adapter: CourtAdapter) {
        this.adapters.push(adapter);
    }

    getAdapter(venue: Venue): CourtAdapter {
        const adapter = this.adapters.find((a) => a.canHandle(venue.url));
        if (!adapter) {
            throw new Error(`No adapter found for venue: ${venue.name} (${venue.url})`);
        }
        return adapter;
    }

    async scrapeVenue(venue: Venue, date: Date): Promise<AvailabilityResult> {
        try {
            const adapter = this.getAdapter(venue);
            console.log(`Scraping ${venue.name} using ${adapter.platform} adapter...`);
            return await adapter.fetchAvailability(venue, date);
        } catch (error: any) {
            console.error(`Error scraping ${venue.name}:`, error);
            return {
                venueName: venue.name,
                address: venue.address,
                courts: [],
                error: error.message || "Unknown error",
            };
        }
    }
}

export const dispatcher = new ScraperDispatcher();
