"use client";

import { useState } from "react";
import { format, addDays } from "date-fns";
import { Loader2, Search, MapPin, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";
import { AvailabilityResult, Slot } from "@/lib/scraper/models/types";

export default function CourtSearch() {
    const [loading, setLoading] = useState(false);
    // Store results per date so switching tabs doesn't lose data
    const [resultsByDate, setResultsByDate] = useState<Record<string, AvailabilityResult[]>>({});
    // Default to today
    const [selectedDate, setSelectedDate] = useState<Date>(new Date());

    // Search filters
    const [location, setLocation] = useState("London"); // Default to London
    const [duration, setDuration] = useState<"40min" | "60min">("60min");
    const [radiusMiles, setRadiusMiles] = useState(5);
    const [error, setError] = useState<string | null>(null);

    const selectedDateStr = format(selectedDate, "yyyy-MM-dd");
    const results = resultsByDate[selectedDateStr] || [];

    const handleSearch = async () => {
        setLoading(true);
        setError(null);
        try {
            // Step 1: Discover venues from Better.org.uk badminton page
            console.log(`Discovering badminton venues from Better.org.uk...`);
            const discoverRes = await fetch("/api/discover", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    location,
                    onlyAvailable: false, // Get all venues, we'll check availability ourselves
                }),
            });

            const discoverData = await discoverRes.json();

            if (discoverData.error) {
                setError(`Error discovering venues: ${discoverData.error}`);
                return;
            }

            const venues = discoverData.venues || [];
            console.log(`✓ Discovered ${venues.length} venues`);

            if (venues.length === 0) {
                setError("No venues found. Please try again later.");
                setResultsByDate(prev => ({
                    ...prev,
                    [selectedDateStr]: []
                }));
                return;
            }

            // Step 2: For each venue, add the activity (duration) to the URL
            const venuesWithActivity = venues.map((v: any) => ({
                ...v,
                url: `${v.url}/badminton-${duration}`,
            }));

            console.log(`Searching ${venuesWithActivity.length} venues for ${selectedDate.toDateString()}...`);

            // Step 3: Search all venues for the selected date
            const searchRes = await fetch("/api/search", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    date: selectedDate,
                    venues: venuesWithActivity,
                }),
            });
            const data = await searchRes.json();

            // Store results for this specific date
            setResultsByDate(prev => ({
                ...prev,
                [selectedDateStr]: data.results
            }));
        } catch (error) {
            console.error("Error fetching courts:", error);
            setError(`Error: ${error}. Please check the console for details.`);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-5xl mx-auto p-6 space-y-8">
            <div className="text-center space-y-4">
                <h1 className="text-4xl font-bold tracking-tight text-slate-900">
                    Find Badminton Courts
                </h1>
                <p className="text-lg text-slate-600">
                    Showing availability for {format(selectedDate, "EEEE, MMMM d, yyyy")}
                </p>
            </div>

            {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">
                    <p className="font-medium">Error</p>
                    <p className="text-sm">{error}</p>
                </div>
            )}

            <div className="space-y-4">
                {/* Search Filters */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <h2 className="text-lg font-semibold text-slate-900 mb-4">Search Filters</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {/* Location Input */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Location (Postcode or Town)
                            </label>
                            <input
                                type="text"
                                value={location}
                                onChange={(e) => setLocation(e.target.value)}
                                placeholder="e.g., EC1V 3PU or London"
                                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                        </div>

                        {/* Duration Selector */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Session Duration
                            </label>
                            <select
                                value={duration}
                                onChange={(e) => setDuration(e.target.value as "40min" | "60min")}
                                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            >
                                <option value="40min">40 minutes</option>
                                <option value="60min">60 minutes</option>
                            </select>
                        </div>

                        {/* Radius Slider */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Search Radius: {radiusMiles} miles
                            </label>
                            <input
                                type="range"
                                min="1"
                                max="20"
                                value={radiusMiles}
                                onChange={(e) => setRadiusMiles(parseInt(e.target.value))}
                                className="w-full"
                            />
                        </div>
                    </div>
                </div>

                {/* Date Selector */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="flex gap-2 w-full md:w-auto flex-wrap">
                        {[0, 1, 2, 3, 4, 5, 6].map((offset) => {
                            const date = new Date();
                            date.setDate(date.getDate() + offset);
                            const dateStr = format(date, "yyyy-MM-dd");
                            const isSelected = format(selectedDate, "yyyy-MM-dd") === dateStr;
                            const label = offset === 0 ? "Today" : offset === 1 ? "Tomorrow" : format(date, "MMM d");

                            return (
                                <button
                                    key={offset}
                                    onClick={() => setSelectedDate(date)}
                                    className={cn(
                                        "px-4 py-2 rounded-lg text-sm font-medium transition-colors",
                                        isSelected
                                            ? "bg-slate-900 text-white"
                                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                    )}
                                >
                                    {label}
                                </button>
                            );
                        })}
                    </div>

                    <button
                        onClick={handleSearch}
                        disabled={loading}
                        className="w-full md:w-auto px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {loading ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                            <Search className="w-5 h-5" />
                        )}
                        Find Courts
                    </button>
                </div>

                <div className="space-y-4">
                    {results.map((venue, idx) => (
                        <VenueCard key={idx} venue={venue} />
                    ))}

                    {results.length === 0 && !loading && (
                        <div className="text-center py-12 text-slate-500">
                            Click "Find Courts" to see availability.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function VenueCard({ venue }: { venue: AvailabilityResult }) {
    const allSlots = venue.courts.flatMap(c => c.slots);
    const availableSlots = allSlots.filter(s => s.available);
    const bookedSlots = allSlots.filter(s => !s.available);

    if (venue.error) {
        return (
            <div className="bg-white rounded-xl border border-red-200 overflow-hidden">
                <div className="p-4 border-b border-red-100 bg-red-50">
                    <h3 className="text-lg font-semibold text-red-900">{venue.venueName}</h3>
                    <div className="flex items-center gap-1 text-red-600 text-sm mt-1">
                        <MapPin className="w-4 h-4" />
                        {venue.address}
                    </div>
                </div>
                <div className="p-4">
                    <div className="text-red-600 text-sm">Error: {venue.error}</div>
                </div>
            </div>
        );
    }

    if (allSlots.length === 0) {
        return (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="p-4 border-b border-slate-100">
                    <h3 className="text-lg font-semibold text-slate-900">{venue.venueName}</h3>
                    <div className="flex items-center gap-1 text-slate-500 text-sm mt-1">
                        <MapPin className="w-4 h-4" />
                        {venue.address}
                    </div>
                </div>
                <div className="p-4">
                    <div className="text-slate-500 text-sm">No slots found for this date</div>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden hover:shadow-md transition-shadow">
            <div className="p-4 border-b border-slate-100 flex justify-between items-start">
                <div>
                    <h3 className="text-lg font-semibold text-slate-900">{venue.venueName}</h3>
                    <div className="flex items-center gap-1 text-slate-500 text-sm mt-1">
                        <MapPin className="w-4 h-4" />
                        {venue.address}
                    </div>
                </div>
                <div className="text-right">
                    <div className="flex gap-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            {availableSlots.length} available
                        </span>
                        {bookedSlots.length > 0 && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                                {bookedSlots.length} booked
                            </span>
                        )}
                    </div>
                </div>
            </div>

            <div className="p-4">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                    {/* Show all slots sorted by time */}
                    {allSlots
                        .sort((a, b) => a.start.localeCompare(b.start))
                        .map((slot, i) => {
                            const handleSlotClick = () => {
                                if (slot.available && slot.bookingUrl) {
                                    window.open(slot.bookingUrl, '_blank');
                                }
                            };

                            return (
                                <div
                                    key={i}
                                    onClick={handleSlotClick}
                                    className={cn(
                                        "px-3 py-2 rounded text-sm transition-colors",
                                        slot.available
                                            ? "bg-green-100 text-green-800 hover:bg-green-200 cursor-pointer"
                                            : "bg-red-100 text-red-800"
                                    )}
                                    title={slot.available ? `Click to book - ${slot.spaces || 0} spaces available` : 'Fully booked'}
                                >
                                    <div className="font-medium">{slot.start}–{slot.end}</div>
                                    <div className="text-xs mt-1">
                                        £{slot.price?.toFixed(2) || "N/A"}
                                        {slot.available && slot.spaces !== undefined && (
                                            <span className="ml-1">• {slot.spaces} {slot.spaces === 1 ? 'space' : 'spaces'}</span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                </div>
            </div>
        </div>
    );
}
