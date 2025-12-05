import { NextRequest, NextResponse } from "next/server";
import { ScraperDispatcher } from "@/lib/scraper/dispatcher";
import { Venue } from "@/lib/scraper/models/types";
import { VENUES } from "@/lib/venues";

export async function POST(req: NextRequest) {
    try {
        const { date, venues } = await req.json();
        const searchDate = new Date(date);

        // Use provided venues or fall back to default
        const venuesToSearch: Venue[] = venues || VENUES;

        console.log(`Searching ${venuesToSearch.length} venues for ${searchDate.toDateString()}`);

        const dispatcher = new ScraperDispatcher();

        // Scrape all venues in parallel (with some concurrency control)
        const results = await Promise.all(
            venuesToSearch.map((venue) => dispatcher.scrapeVenue(venue, searchDate))
        );

        return NextResponse.json({ results });
    } catch (error: any) {
        console.error("Error in search API:", error);
        return NextResponse.json(
            { error: error.message || "Failed to search courts" },
            { status: 500 }
        );
    }
}
