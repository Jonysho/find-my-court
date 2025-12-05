import { CourtAdapter } from "../framework/adapter.interface";
import { AvailabilityResult, Venue } from "../models/types";
import { addHours, format, startOfHour } from "date-fns";

export class MockAdapter implements CourtAdapter {
    platform = "mock";

    canHandle(url: string): boolean {
        return url.includes("mock-venue");
    }

    async fetchAvailability(venue: Venue, date: Date): Promise<AvailabilityResult> {
        // Simulate network delay
        await new Promise((resolve) => setTimeout(resolve, 1000));

        const courts = [
            { name: "Court 1", slots: [] as any[] },
            { name: "Court 2", slots: [] as any[] },
            { name: "Court 3", slots: [] as any[] },
        ];

        // Generate slots for the given date from 9am to 10pm
        const startHour = 9;
        const endHour = 22;

        for (const court of courts) {
            for (let hour = startHour; hour < endHour; hour++) {
                const slotTime = new Date(date);
                slotTime.setHours(hour, 0, 0, 0);

                const isAvailable = Math.random() > 0.4; // 60% chance of being available

                court.slots.push({
                    start: format(slotTime, "HH:mm"),
                    end: format(addHours(slotTime, 1), "HH:mm"),
                    price: 12 + Math.floor(Math.random() * 5), // Random price 12-16
                    currency: "GBP",
                    available: isAvailable,
                });
            }
        }

        return {
            venueName: venue.name,
            address: venue.address,
            courts: courts,
        };
    }
}
