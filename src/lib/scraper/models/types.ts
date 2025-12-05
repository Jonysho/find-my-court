export interface Slot {
  start: string; // ISO string or HH:mm
  end: string;   // ISO string or HH:mm
  price?: number;
  currency?: string;
  available: boolean;
  bookingUrl?: string; // URL to book this slot
  spaces?: number; // Number of spaces available
}

export interface Court {
  name: string;
  slots: Slot[];
}

export interface AvailabilityResult {
  venueName: string;
  address: string;
  courts: Court[];
  error?: string;
}

export interface Venue {
  name: string;
  url: string;
  address: string;
  platform?: string; // e.g., 'clubspark', 'better', 'playfinder'
}

export interface ScraperRequest {
  venue: Venue;
  date: Date;
}
