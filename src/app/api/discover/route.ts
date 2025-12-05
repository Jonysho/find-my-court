import { NextRequest, NextResponse } from "next/server";
import { BetterBadmintonDiscovery } from "@/lib/scraper/discovery/better-badminton-discovery";

export async function POST(req: NextRequest) {
    try {
        const { location, onlyAvailable } = await req.json();

        if (!location) {
            return NextResponse.json(
                { error: "Location is required" },
                { status: 400 }
            );
        }

        const discovery = new BetterBadmintonDiscovery();
        const venues = await discovery.discoverVenues({
            location,
            onlyAvailable: onlyAvailable || false,
        });

        return NextResponse.json({ venues });
    } catch (error: any) {
        console.error("Error in discover API:", error);
        return NextResponse.json(
            { error: error.message || "Failed to discover venues" },
            { status: 500 }
        );
    }
}
