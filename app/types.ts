export type TravelerType = "solo" | "couple" | "family" | "group";
export type BudgetLevel = "budget" | "mid-range" | "luxury";
export type TravelStyle =
  | "food & drink"
  | "nature"
  | "culture & history"
  | "shopping"
  | "nightlife"
  | "relaxation";

export type TripForm = {
  destination: string;
  startDate: string;
  endDate: string;
  days: number;
  travelers: TravelerType;
  budget: BudgetLevel;
  styles: TravelStyle[];
  departureCity: string;
  specialRequirements: string;
};

export type ItineraryBlock = {
  title: string;
  place: string;
  time: string;
  tips: string;
};

export type Guide = {
  title: string;
  dek: string;
  generatedAt: string;
  destinationImage: string;
  itinerary: Array<{
    day: number;
    headline: string;
    morning: ItineraryBlock;
    afternoon: ItineraryBlock;
    evening: ItineraryBlock;
  }>;
  restaurants: Record<
    "breakfast" | "lunch" | "dinner",
    Array<{
      name: string;
      cuisine: string;
      priceRange: string;
      mustOrder: string;
      note: string;
    }>
  >;
  accommodations: Array<{
    name: string;
    tier: string;
    locationAdvantage: string;
    estimatedPricePerNight: string;
  }>;
  transportation: {
    gettingThere: string;
    localTransport: Array<{ mode: string; bestFor: string; estimatedCost: string }>;
  };
  budgetBreakdown: {
    totalPerPerson: string;
    items: Array<{ category: string; estimate: string; notes: string }>;
  };
  tips: Array<{ title: string; detail: string }>;
  sources?: string[];
};
