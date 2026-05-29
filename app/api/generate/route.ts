import { NextResponse } from "next/server";
import type { Guide, TripForm } from "@/app/types";

export const runtime = "nodejs";
export const maxDuration = 120;

const MODEL = "claude-sonnet-4-5";

function daysFromForm(form: TripForm) {
  if (form.startDate && form.endDate) {
    const start = new Date(form.startDate);
    const end = new Date(form.endDate);
    const diff = Math.ceil((end.getTime() - start.getTime()) / 86_400_000) + 1;
    return Number.isFinite(diff) && diff > 0 ? diff : form.days;
  }
  return form.days;
}

function destinationPhoto(_destination: string) {
  return `https://picsum.photos/seed/${encodeURIComponent(_destination)}/1800/1100`;
}

function sanitizeGuide(guide: Guide): Guide {
  return {
    ...guide,
    transportation: {
      gettingThere: String(guide.transportation?.gettingThere ?? ""),
      localTransport: (guide.transportation?.localTransport ?? []).map((t: {mode?: unknown, bestFor?: unknown, estimatedCost?: unknown}) => ({
        mode: String(t.mode ?? ""),
        bestFor: String(t.bestFor ?? ""),
        estimatedCost: String(t.estimatedCost ?? "")
      }))
    },
    budgetBreakdown: {
      totalPerPerson: String(guide.budgetBreakdown?.totalPerPerson ?? ""),
      items: (guide.budgetBreakdown?.items ?? []).map((i: {category?: unknown, estimate?: unknown, notes?: unknown}) => ({
        category: String(i.category ?? ""),
        estimate: String(i.estimate ?? ""),
        notes: String(i.notes ?? "")
      }))
    }
  };
}

function parseGuide(raw: string, fallbackImage: string): Guide {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  const parsed = JSON.parse(cleaned) as Guide;
  const guide = {
    ...parsed,
    destinationImage: parsed.destinationImage || fallbackImage,
    generatedAt: parsed.generatedAt || new Date().toISOString()
  };
  return sanitizeGuide(guide);
}

function demoGuide(form: TripForm): Guide {
  const dayCount = Math.max(1, Math.min(daysFromForm(form) || 3, 7));
  return {
    title: `${form.destination || "Your Destination"}: A Tailored Field Guide`,
    dek: "A polished sample guide is shown because no Claude API key is configured.",
    generatedAt: new Date().toISOString(),
    destinationImage: destinationPhoto(form.destination || "travel"),
    itinerary: Array.from({ length: dayCount }, (_, index) => ({
      day: index + 1,
      headline: index === 0 ? "Arrival, orientation, and first flavors" : "Local rhythm with room to wander",
      morning: { title: "Settle into the neighborhood", place: "Central historic district", time: "2-3 hours", tips: "Start early and keep the first morning flexible." },
      afternoon: { title: "Signature sights and a slow lunch", place: "Main museum quarter", time: "3-4 hours", tips: "Book timed-entry tickets where available." },
      evening: { title: "Dinner with a view", place: "Riverside restaurant district", time: "2-3 hours", tips: "Reserve ahead for popular tables." }
    })),
    restaurants: {
      breakfast: [{ name: "Neighborhood Bakery", cuisine: "Cafe", priceRange: "$", mustOrder: "House pastry and espresso", note: "Best for an easy first morning." }],
      lunch: [{ name: "Old Town Kitchen", cuisine: "Regional", priceRange: "$$", mustOrder: "Daily lunch set", note: "Convenient after museum visits." }],
      dinner: [{ name: "Harbor Room", cuisine: "Contemporary", priceRange: "$$$", mustOrder: "Chef's seasonal main", note: "Reserve for the final night." }]
    },
    accommodations: [
      { name: "Central Guesthouse", tier: "Budget", locationAdvantage: "Walkable base near transit.", estimatedPricePerNight: "$90-$140" },
      { name: "The Quarter Hotel", tier: "Mid-range", locationAdvantage: "Close to major sights.", estimatedPricePerNight: "$180-$260" },
      { name: "Grand Maison", tier: "Luxury", locationAdvantage: "Full-service with excellent views.", estimatedPricePerNight: "$420+" }
    ],
    transportation: {
      gettingThere: `From ${form.departureCity || "your departure city"}, compare direct flights and rail connections.`,
      localTransport: [
        { mode: "Public transit", bestFor: "Daily sightseeing", estimatedCost: "$5-$12 per day" },
        { mode: "Taxi or rideshare", bestFor: "Late evenings", estimatedCost: "$12-$35 per ride" },
        { mode: "Walking", bestFor: "Historic center", estimatedCost: "Free" }
      ]
    },
    budgetBreakdown: {
      totalPerPerson: form.budget === "luxury" ? "$1,800-$3,200" : form.budget === "mid-range" ? "$900-$1,600" : "$450-$850",
      items: [
        { category: "Accommodation", estimate: "45%", notes: "Varies by neighborhood and season." },
        { category: "Food", estimate: "25%", notes: "Mix casual lunches with nicer dinners." },
        { category: "Transport", estimate: "15%", notes: "Local daily costs only." },
        { category: "Activities", estimate: "10%", notes: "Museums and tours." },
        { category: "Misc", estimate: "5%", notes: "Tips and small purchases." }
      ]
    },
    tips: [
      { title: "Booking", detail: "Reserve hotels and popular restaurants early." },
      { title: "Accessibility", detail: form.specialRequirements || "Add special requirements for tailored routing." }
    ],
    sources: []
  };
}

// Stream a status message as a JSON line
function statusLine(status: string): Uint8Array {
  return new TextEncoder().encode(JSON.stringify({ status }) + "\n");
}

export async function POST(request: Request) {
  const form = (await request.json()) as TripForm;
  const fallbackImage = destinationPhoto(form.destination || "travel");

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ guide: demoGuide(form), demo: true });
  }

  const system = `You are a meticulous luxury travel editor and local trip planner. Generate a detailed, accurate travel guide based on your knowledge. Return only valid JSON matching the requested schema. Do not include markdown fences. Write with specific place names and practical local texture.`;

  const prompt = {
    request: "Generate a complete travel guide.",
    form: { ...form, days: daysFromForm(form) },
    schema: {
      title: "string",
      dek: "string",
      generatedAt: "ISO timestamp",
      destinationImage: "empty string",
      itinerary: "array of days with day, headline, morning, afternoon, evening. Each block has title, place, time, tips.",
      restaurants: "object with breakfast, lunch, dinner arrays. Each item has name, cuisine, priceRange, mustOrder, note.",
      accommodations: "array of 3 items with name, tier, locationAdvantage, estimatedPricePerNight.",
      transportation: "object with gettingThere and localTransport array of mode, bestFor, estimatedCost.",
      budgetBreakdown: "object with totalPerPerson and items array of category, estimate, notes.",
      tips: "array of title/detail covering visa, seasonality, customs, safety, packing.",
      sources: "empty array"
    }
  };

  // Use a ReadableStream to stream status updates then the final guide
  const stream = new ReadableStream({
    async start(controller) {
      try {
        controller.enqueue(statusLine("Thinking about your destination..."));

        const response = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": process.env.ANTHROPIC_API_KEY!,
            "anthropic-version": "2023-06-01"
          },
          body: JSON.stringify({
            model: MODEL,
            max_tokens: 8000,
            temperature: 0.6,
            system,
            stream: true,
            messages: [{ role: "user", content: JSON.stringify(prompt) }]
          })
        });

        if (!response.ok) {
          const details = await response.text();
          controller.enqueue(
            new TextEncoder().encode(JSON.stringify({ error: "We couldn't generate your guide. Please try again.", details }) + "\n")
          );
          controller.close();
          return;
        }

        // Read SSE stream from Anthropic and collect text
        const reader = response.body!.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let collectedText = "";
        let inputTokens = 0;
        let statusSent = 0;

        const statusMessages = [
          "Researching local highlights...",
          "Planning your daily itinerary...",
          "Finding the best restaurants...",
          "Checking accommodation options...",
          "Calculating your budget...",
          "Adding local tips and reminders...",
          "Almost done..."
        ];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6).trim();
            if (data === "[DONE]") continue;

            try {
              const event = JSON.parse(data);

              // Collect streamed text
              if (event.type === "content_block_delta" && event.delta?.type === "text_delta") {
                collectedText += event.delta.text;

                // Send status updates based on approximate progress
                const approxProgress = Math.min(collectedText.length / 6000, 1);
                const statusIndex = Math.floor(approxProgress * statusMessages.length);
                if (statusIndex > statusSent && statusIndex < statusMessages.length) {
                  controller.enqueue(statusLine(statusMessages[statusIndex]));
                  statusSent = statusIndex;
                }
              }

              if (event.type === "message_start") {
                inputTokens = event.message?.usage?.input_tokens ?? 0;
              }

              if (event.type === "message_stop") {
                // Parse and send final guide
                try {
                  controller.enqueue(statusLine("Putting it all together..."));
                  const guide = parseGuide(collectedText, fallbackImage);
                  controller.enqueue(
                    new TextEncoder().encode(JSON.stringify({ guide, demo: false }) + "\n")
                  );
                } catch {
                  controller.enqueue(
                    new TextEncoder().encode(JSON.stringify({ error: "The guide came back in an unexpected format. Please try again.", raw: collectedText.slice(0, 200) }) + "\n")
                  );
                }
              }
            } catch {
              // Skip malformed SSE lines
            }
          }
        }
      } catch (err) {
        controller.enqueue(
          new TextEncoder().encode(JSON.stringify({ error: "We couldn't generate your guide. Please try again." }) + "\n")
        );
      } finally {
        controller.close();
      }
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Transfer-Encoding": "chunked",
      "X-Accel-Buffering": "no"
    }
  });
}
