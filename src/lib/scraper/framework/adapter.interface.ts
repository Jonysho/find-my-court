import { AvailabilityResult, Venue } from "../models/types";

export interface CourtAdapter {
    platform: string;

    /**
     * Determines if this adapter can handle the given URL.
     */
    canHandle(url: string): boolean;

    /**
     * Fetches availability for a specific venue and date.
     */
    fetchAvailability(venue: Venue, date: Date): Promise<AvailabilityResult>;
}
