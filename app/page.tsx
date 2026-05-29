"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  Clipboard,
  Clock,
  Cloud,
  CloudRain,
  Compass,
  Download,
  Droplets,
  Hotel,
  Loader2,
  MapPin,
  Plane,
  Sparkles,
  Sun,
  Thermometer,
  Trash2,
  Utensils,
  Wind
} from "lucide-react";
import type { BudgetLevel, Guide, TravelStyle, TravelerType, TripForm } from "@/app/types";

type WeatherDay = {
  date: string;
  maxTemp: number;
  minTemp: number;
  precipitation: number;
  windSpeed: number;
  weatherCode: number;
};

type WeatherData = {
  days: WeatherDay[];
  timezone: string;
};

type HistoryEntry = {
  id: string;
  destination: string;
  savedAt: string;
  guide: Guide;
};

const HISTORY_KEY = "atlas_ember_history";
const MAX_HISTORY = 10;

function loadHistory(): HistoryEntry[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveToHistory(destination: string, guide: Guide) {
  const entries = loadHistory();
  const newEntry: HistoryEntry = {
    id: Date.now().toString(),
    destination,
    savedAt: new Date().toISOString(),
    guide
  };
  const updated = [newEntry, ...entries].slice(0, MAX_HISTORY);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  return updated;
}

function weatherDescription(code: number): string {
  if (code === 0) return "Clear sky";
  if (code <= 3) return "Partly cloudy";
  if (code <= 49) return "Foggy";
  if (code <= 59) return "Drizzle";
  if (code <= 69) return "Rain";
  if (code <= 79) return "Snow";
  if (code <= 82) return "Rain showers";
  if (code <= 86) return "Snow showers";
  return "Thunderstorm";
}

function WeatherIcon({ code, size = 18 }: { code: number; size?: number }) {
  if (code === 0) return <Sun size={size} className="text-brass" />;
  if (code <= 3) return <Cloud size={size} className="text-forest/60" />;
  if (code <= 69) return <CloudRain size={size} className="text-forest/70" />;
  return <Cloud size={size} className="text-forest/50" />;
}

async function fetchWeather(destination: string, startDate: string, endDate: string): Promise<WeatherData | null> {
  try {
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(destination)}&count=1&language=en&format=json`
    );
    const geoData = await geoRes.json();
    if (!geoData.results?.length) return null;
    const { latitude, longitude, timezone } = geoData.results[0];
    const start = startDate || new Date().toISOString().split("T")[0];
    const end = endDate || new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
    const weatherRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max&timezone=${encodeURIComponent(timezone)}&start_date=${start}&end_date=${end}`
    );
    const weatherData = await weatherRes.json();
    if (!weatherData.daily) return null;
    const days: WeatherDay[] = weatherData.daily.time.map((date: string, i: number) => ({
      date,
      maxTemp: Math.round(weatherData.daily.temperature_2m_max[i]),
      minTemp: Math.round(weatherData.daily.temperature_2m_min[i]),
      precipitation: Math.round(weatherData.daily.precipitation_sum[i] * 10) / 10,
      windSpeed: Math.round(weatherData.daily.windspeed_10m_max[i]),
      weatherCode: weatherData.daily.weathercode[i]
    }));
    return { days, timezone };
  } catch {
    return null;
  }
}

const styles: TravelStyle[] = ["food & drink", "nature", "culture & history", "shopping", "nightlife", "relaxation"];

const initialForm: TripForm = {
  destination: "Kyoto, Japan",
  startDate: "",
  endDate: "",
  days: 4,
  travelers: "couple",
  budget: "mid-range",
  styles: ["food & drink", "culture & history", "relaxation"],
  departureCity: "San Francisco",
  specialRequirements: ""
};

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-forest/10 bg-linen p-5 shadow-[0_12px_36px_rgba(24,63,53,0.08)] sm:p-7">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest text-linen">{icon}</span>
        <h2 className="font-serif text-2xl text-forest sm:text-3xl">{title}</h2>
      </div>
      {children}
    </section>
  );
}

export default function Home() {
  const [form, setForm] = useState<TripForm>(initialForm);
  const [guide, setGuide] = useState<Guide | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [demo, setDemo] = useState(false);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [streamStatus, setStreamStatus] = useState("");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => { setHistory(loadHistory()); }, []);

  const heroImage = useMemo(() => `https://picsum.photos/seed/${encodeURIComponent(form.destination || "travel")}/1800/1100`, [guide]);
  const fallbackHeroImage = "https://picsum.photos/seed/travel/1800/1100";

  function update<K extends keyof TripForm>(key: K, value: TripForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleStyle(style: TravelStyle) {
    setForm((prev) => ({
      ...prev,
      styles: prev.styles.includes(style) ? prev.styles.filter((s) => s !== style) : [...prev.styles, style]
    }));
  }

  async function generateGuide(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setCopied(false);
    setWeather(null);
    setStreamStatus("Starting up...");

    if (form.startDate && form.endDate) {
      setWeatherLoading(true);
      fetchWeather(form.destination, form.startDate, form.endDate).then((w) => {
        setWeather(w);
        setWeatherLoading(false);
      });
    }

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form)
      });

      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.error || "We couldn't generate your guide. Please try again.");
      }

      const contentType = response.headers.get("content-type") ?? "";
      if (contentType.includes("application/json")) {
        const payload = await response.json();
        setGuide(payload.guide);
        setDemo(Boolean(payload.demo));
        return;
      }

      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const msg = JSON.parse(trimmed);
            if (msg.status) {
              setStreamStatus(msg.status);
            } else if (msg.error) {
              throw new Error(msg.error);
            } else if (msg.guide) {
              setGuide(msg.guide);
              setDemo(Boolean(msg.demo));
              setStreamStatus("");
              if (!msg.demo) {
                const updated = saveToHistory(form.destination, msg.guide);
                setHistory(updated);
              }
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message !== "Unexpected token") throw parseErr;
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't generate your guide. Please try again.");
    } finally {
      setLoading(false);
      setStreamStatus("");
    }
  }

  function loadGuideFromHistory(entry: HistoryEntry) {
    setGuide(entry.guide);
    setDemo(false);
    setWeather(null);
    setShowHistory(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function deleteHistoryEntry(id: string) {
    const updated = history.filter((e) => e.id !== id);
    setHistory(updated);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  }

  function clearHistory() {
    setHistory([]);
    localStorage.removeItem(HISTORY_KEY);
    setShowHistory(false);
  }

  async function copyGuide() {
    if (!guide) return;
    const text = [
      guide.title, guide.dek, "",
      "DAY-BY-DAY ITINERARY",
      ...guide.itinerary.flatMap((d) => [
        `Day ${d.day}: ${d.headline}`,
        `Morning - ${d.morning.title} (${d.morning.place}, ${d.morning.time}): ${d.morning.tips}`,
        `Afternoon - ${d.afternoon.title} (${d.afternoon.place}, ${d.afternoon.time}): ${d.afternoon.tips}`,
        `Evening - ${d.evening.title} (${d.evening.place}, ${d.evening.time}): ${d.evening.tips}`, ""
      ]),
      "RESTAURANTS",
      "Breakfast:", ...guide.restaurants.breakfast.map((r) => `${r.name} (${r.cuisine}, ${r.priceRange}) - ${r.mustOrder}. ${r.note}`),
      "Lunch:", ...guide.restaurants.lunch.map((r) => `${r.name} (${r.cuisine}, ${r.priceRange}) - ${r.mustOrder}. ${r.note}`),
      "Dinner:", ...guide.restaurants.dinner.map((r) => `${r.name} (${r.cuisine}, ${r.priceRange}) - ${r.mustOrder}. ${r.note}`), "",
      "ACCOMMODATIONS", ...guide.accommodations.map((a) => `${a.name} (${a.tier}) - ${a.locationAdvantage} ${a.estimatedPricePerNight}/night`), "",
      "TRANSPORTATION", guide.transportation.gettingThere,
      ...guide.transportation.localTransport.map((t) => `${t.mode}: ${t.bestFor} (~${t.estimatedCost})`), "",
      "BUDGET", `Total per person: ${guide.budgetBreakdown.totalPerPerson}`,
      ...guide.budgetBreakdown.items.map((i) => `${i.category}: ${i.estimate} - ${i.notes}`), "",
      "TIPS", ...guide.tips.map((t) => `${t.title}: ${t.detail}`)
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.top = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function downloadPdf() {
    if (!guide) return;
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const margin = 48;
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    let y = margin;
    const addText = (text: string, size = 11, bold = false) => {
      doc.setFont("times", bold ? "bold" : "normal");
      doc.setFontSize(size);
      const wrapped = doc.splitTextToSize(text, pageWidth - margin * 2);
      wrapped.forEach((line: string) => {
        if (y > pageHeight - margin) { doc.addPage(); y = margin; }
        doc.text(line, margin, y);
        y += size * 1.55;
      });
    };
    const lines = [
      guide.title, "", guide.dek, "", `Generated: ${new Date(guide.generatedAt).toLocaleDateString()}`, "",
      "Day-by-Day Itinerary",
      ...guide.itinerary.flatMap((d) => [`Day ${d.day}: ${d.headline}`, `Morning: ${d.morning.title} — ${d.morning.place} (${d.morning.time})`, d.morning.tips, `Afternoon: ${d.afternoon.title} — ${d.afternoon.place} (${d.afternoon.time})`, d.afternoon.tips, `Evening: ${d.evening.title} — ${d.evening.place} (${d.evening.time})`, d.evening.tips, ""]),
      "Restaurants",
      ...["breakfast","lunch","dinner"].flatMap((meal) => [(meal.charAt(0).toUpperCase()+meal.slice(1))+":", ...(guide.restaurants[meal as "breakfast"|"lunch"|"dinner"]).map((r) => `${r.name} (${r.cuisine}, ${r.priceRange}) — Try: ${r.mustOrder}. ${r.note}`)]),
      "", "Accommodations", ...guide.accommodations.map((a) => `${a.name} (${a.tier}): ${a.locationAdvantage} — ${a.estimatedPricePerNight}/night`),
      "", "Transportation Guide", guide.transportation.gettingThere, ...guide.transportation.localTransport.map((t) => `${t.mode}: ${t.bestFor} — ${t.estimatedCost}`),
      "", "Budget Breakdown", `Total per person: ${guide.budgetBreakdown.totalPerPerson}`, ...guide.budgetBreakdown.items.map((i) => `${i.category}: ${i.estimate} — ${i.notes}`),
      "", "Tips & Reminders", ...guide.tips.map((t) => `${t.title}: ${t.detail}`),
      ...(guide.sources?.length ? ["", "Sources", ...guide.sources] : [])
    ];
    lines.forEach((line) => {
      const isHeading = ["Day-by-Day Itinerary","Restaurants","Accommodations","Transportation Guide","Budget Breakdown","Tips & Reminders","Sources"].includes(line);
      addText(line || " ", isHeading ? 16 : 10.5, isHeading);
    });
    doc.save(`${guide.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "travel-guide"}.pdf`);
  }

  return (
    <main>
      {showHistory && (
        <div className="fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={() => setShowHistory(false)} />
          <div className="relative ml-auto flex h-full w-full max-w-sm flex-col bg-linen shadow-2xl">
            <div className="flex items-center justify-between border-b border-forest/10 px-5 py-4">
              <h2 className="font-serif text-xl text-forest">History</h2>
              <div className="flex items-center gap-3">
                {history.length > 0 && <button onClick={clearHistory} className="text-xs text-ink/50 hover:text-red-600">Clear all</button>}
                <button onClick={() => setShowHistory(false)} className="text-ink/50 hover:text-ink">✕</button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {history.length === 0 ? (
                <p className="mt-8 text-center text-sm text-ink/50">No saved guides yet.</p>
              ) : (
                <div className="grid gap-3">
                  {history.map((entry) => (
                    <article key={entry.id} className="rounded-lg border border-forest/10 bg-white/70 p-4">
                      <button className="w-full text-left" onClick={() => loadGuideFromHistory(entry)}>
                        <p className="font-bold text-forest">{entry.destination}</p>
                        <p className="mt-1 text-xs text-ink/50">{new Date(entry.savedAt).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
                        <p className="mt-2 text-sm text-ink/70 line-clamp-2">{entry.guide.dek}</p>
                      </button>
                      <button onClick={() => deleteHistoryEntry(entry.id)} className="mt-3 flex items-center gap-1 text-xs text-ink/40 hover:text-red-500">
                        <Trash2 size={12} /> Delete
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <section className="relative min-h-[760px] overflow-hidden bg-forest text-linen">
        <div className="absolute inset-0 bg-cover bg-center opacity-70" style={{ backgroundImage: `url(${heroImage}), url(${fallbackHeroImage})` }} aria-hidden="true" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/60 via-ink/35 to-cream" />
        <div className="relative mx-auto grid min-h-[760px] max-w-7xl items-end gap-10 px-5 pb-14 pt-8 sm:px-8 lg:grid-cols-[0.88fr_1.12fr] lg:px-10">
          <div className="pb-3">
            <p className="mb-4 flex items-center justify-between text-sm uppercase tracking-[0.28em] text-sand">
              <span className="flex items-center gap-2"><Compass size={17} /> Atlas & Ember</span>
              {history.length > 0 && (
                <button onClick={() => setShowHistory(true)} className="flex items-center gap-1.5 rounded-full border border-sand/30 bg-linen/10 px-3 py-1 text-xs text-sand hover:bg-linen/20">
                  <Clock size={13} /> History ({history.length})
                </button>
              )}
            </p>
            <h1 className="max-w-3xl font-serif text-5xl leading-[0.96] text-linen sm:text-7xl lg:text-8xl">Travel Guide Generator</h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-linen/88">Build a researched, printable itinerary with daily plans, restaurants, stays, transport, costs, and local reminders.</p>
          </div>

          <div className="magazine-card rounded-2xl p-6 sm:p-8">
            <form onSubmit={generateGuide} className="grid gap-5">
              <label>
                <span className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-forest/70">Destination</span>
                <input className="field rounded-md px-4 py-3" value={form.destination} onChange={(e) => update("destination", e.target.value)} required placeholder="City, Country" />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label>
                  <span className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-forest/70">Start date</span>
                  <input type="date" className="field rounded-md px-4 py-3" value={form.startDate} onChange={(e) => { update("startDate", e.target.value); if (form.endDate && e.target.value) { const d = Math.ceil((new Date(form.endDate).getTime() - new Date(e.target.value).getTime()) / 86400000) + 1; if (d > 0) update("days", d); } }} />
                </label>
                <label>
                  <span className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-forest/70">End date</span>
                  <input type="date" className="field rounded-md px-4 py-3" value={form.endDate} onChange={(e) => { update("endDate", e.target.value); if (form.startDate && e.target.value) { const d = Math.ceil((new Date(e.target.value).getTime() - new Date(form.startDate).getTime()) / 86400000) + 1; if (d > 0) update("days", d); } }} />
                </label>
                <label>
                  <span className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-forest/70">Days</span>
                  <input type="number" min={1} max={14} className="field rounded-md px-4 py-3" value={form.days} onChange={(e) => update("days", Number(e.target.value))} required />
                </label>
                <label>
                  <span className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-forest/70">Travelers</span>
                  <select className="field rounded-md px-4 py-3" value={form.travelers} onChange={(e) => update("travelers", e.target.value as TravelerType)}>
                    <option value="solo">Solo</option><option value="couple">Couple</option><option value="family">Family</option><option value="group">Group</option>
                  </select>
                </label>
                <label>
                  <span className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-forest/70">Budget</span>
                  <select className="field rounded-md px-4 py-3" value={form.budget} onChange={(e) => update("budget", e.target.value as BudgetLevel)}>
                    <option value="budget">Budget</option><option value="mid-range">Mid-range</option><option value="luxury">Luxury</option>
                  </select>
                </label>
                <label>
                  <span className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-forest/70">Departure city</span>
                  <input className="field rounded-md px-4 py-3" value={form.departureCity} onChange={(e) => update("departureCity", e.target.value)} required />
                </label>
              </div>
              <div>
                <span className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-forest/70">Travel style</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {styles.map((style) => {
                    const active = form.styles.includes(style);
                    return (
                      <button key={style} type="button" onClick={() => toggleStyle(style)} className={`flex min-h-11 items-center justify-center gap-2 rounded-md border px-3 text-sm capitalize transition ${active ? "border-forest bg-forest text-linen" : "border-forest/15 bg-linen text-ink hover:border-forest/45"}`}>
                        {active && <Check size={15} />}{style}
                      </button>
                    );
                  })}
                </div>
              </div>
              <label className="sm:col-span-2">
                <span className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-forest/70">Special requirements</span>
                <textarea className="field min-h-[88px] resize-y rounded-md px-4 py-3" value={form.specialRequirements} onChange={(e) => update("specialRequirements", e.target.value)} placeholder="Wheelchair accessible, vegetarian, traveling with kids..." />
              </label>
              {error && <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
              <button type="submit" disabled={loading} className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-forest px-6 text-base font-bold text-linen transition hover:bg-ink disabled:opacity-60">
                {loading ? <Loader2 size={20} className="animate-spin" /> : <Sparkles size={20} />}
                {loading ? (streamStatus || "Generating...") : "Generate Travel Guide"}
              </button>
            </form>
          </div>
        </div>
      </section>

      {loading && (
        <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
          <div className="rounded-lg border border-forest/10 bg-linen p-8 text-center shadow-magazine">
            <div className="mx-auto travel-spinner" />
            <p className="mt-5 font-serif text-3xl text-forest">{streamStatus || "Searching the world for you..."}</p>
            <div className="mx-auto mt-8 grid max-w-3xl gap-3">
              {[0,1,2].map((i) => <div key={i} className="h-5 animate-pulse rounded-full bg-forest/10" />)}
            </div>
          </div>
        </section>
      )}

      {guide && !loading && (
        <article className="mx-auto max-w-6xl px-5 py-12 sm:px-8 print-guide">
          <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
            <div>
              {demo && <p className="mb-2 inline-block rounded-full bg-sand/40 px-3 py-1 text-xs font-bold uppercase tracking-widest text-brass">Demo Guide</p>}
              <h1 className="font-serif text-4xl text-forest sm:text-5xl">{guide.title}</h1>
              <p className="mt-3 max-w-2xl text-lg text-ink/70">{guide.dek}</p>
            </div>
            <div className="flex gap-3">
              <button onClick={copyGuide} className="flex items-center gap-2 rounded-lg border border-forest/20 bg-linen px-4 py-2.5 text-sm font-medium text-ink hover:border-forest/50">
                {copied ? <Check size={16} className="text-forest" /> : <Clipboard size={16} />}{copied ? "Copied!" : "Copy to Clipboard"}
              </button>
              <button onClick={downloadPdf} className="flex items-center gap-2 rounded-lg bg-forest px-4 py-2.5 text-sm font-bold text-linen hover:bg-ink">
                <Download size={16} /> Download as PDF
              </button>
            </div>
          </header>

          <div className="grid gap-6">
            {(weather || weatherLoading) && (
              <section className="rounded-lg border border-forest/10 bg-linen p-5 shadow-[0_12px_36px_rgba(24,63,53,0.08)] sm:p-7">
                <div className="mb-5 flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest text-linen"><Sun size={19} /></span>
                  <h2 className="font-serif text-2xl text-forest sm:text-3xl">Weather Forecast</h2>
                </div>
                {weatherLoading ? <p className="text-sm text-ink/60">Loading weather data...</p> : weather && weather.days.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
                    {weather.days.map((day) => (
                      <article key={day.date} className="rounded-lg border border-forest/10 bg-white/55 p-4 text-center">
                        <p className="text-xs font-bold uppercase tracking-[0.14em] text-forest/60">{new Date(day.date + "T12:00:00").toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" })}</p>
                        <div className="my-3 flex justify-center"><WeatherIcon code={day.weatherCode} size={28} /></div>
                        <p className="text-xs text-ink/60">{weatherDescription(day.weatherCode)}</p>
                        <div className="mt-3 flex items-center justify-center gap-2">
                          <Thermometer size={13} className="text-brass" />
                          <span className="text-sm font-bold text-ink">{day.maxTemp}°</span>
                          <span className="text-sm text-ink/50">{day.minTemp}°</span>
                        </div>
                        {day.precipitation > 0 && <div className="mt-2 flex items-center justify-center gap-1"><Droplets size={12} className="text-forest/60" /><span className="text-xs text-ink/60">{day.precipitation}mm</span></div>}
                        <div className="mt-1 flex items-center justify-center gap-1"><Wind size={12} className="text-forest/50" /><span className="text-xs text-ink/50">{day.windSpeed}km/h</span></div>
                      </article>
                    ))}
                  </div>
                ) : <p className="text-sm text-ink/60">Weather data unavailable for this destination or date range.</p>}
              </section>
            )}

            <Section icon={<CalendarDays size={19} />} title="Day-by-Day Itinerary">
              <div className="grid gap-6">
                {guide.itinerary.map((day) => (
                  <div key={day.day} className="rounded-lg border border-forest/10 bg-white/55 p-5">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-brass">Day {day.day}</p>
                    <h3 className="mt-1 font-serif text-xl text-forest">{day.headline}</h3>
                    <div className="mt-4 grid gap-4 sm:grid-cols-3">
                      {[["Morning", day.morning],["Afternoon", day.afternoon],["Evening", day.evening]].map(([label, block]) => {
                        const b = block as {title:string;place:string;time:string;tips:string};
                        return (
                          <div key={label as string} className="rounded-md border border-forest/8 bg-linen/60 p-4">
                            <p className="text-xs font-bold uppercase tracking-[0.14em] text-forest/60">{label as string}</p>
                            <p className="mt-1 font-bold text-ink">{b.title}</p>
                            <p className="mt-1 text-sm text-ink/60">{b.place}</p>
                            <p className="mt-2 text-xs font-bold text-brass">{b.time}</p>
                            <p className="mt-2 text-sm leading-6 text-ink/70">{b.tips}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </Section>

            <Section icon={<Utensils size={19} />} title="Restaurants">
              <div className="grid gap-6 sm:grid-cols-3">
                {(["breakfast","lunch","dinner"] as const).map((meal) => (
                  <div key={meal}>
                    <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-forest/60">{meal}</p>
                    <div className="grid gap-3">
                      {guide.restaurants[meal].map((r) => (
                        <div key={r.name} className="rounded-md border border-forest/10 bg-white/55 p-4">
                          <p className="font-bold text-ink">{r.name}</p>
                          <p className="text-sm text-ink/60">{r.cuisine} · {r.priceRange}</p>
                          <p className="mt-2 text-xs font-bold text-brass">Try: {r.mustOrder}</p>
                          <p className="mt-1 text-sm text-ink/70">{r.note}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Section>

            <Section icon={<Hotel size={19} />} title="Accommodations">
              <div className="grid gap-4 sm:grid-cols-3">
                {guide.accommodations.map((a) => (
                  <div key={a.name} className="rounded-md border border-forest/10 bg-white/55 p-4">
                    <p className="font-bold text-ink">{a.name}</p>
                    <p className="mt-1 text-xs font-bold uppercase tracking-wider text-brass">{a.tier}</p>
                    <p className="mt-2 text-sm text-ink/70">{a.locationAdvantage}</p>
                    <p className="mt-3 text-sm font-bold text-forest">{a.estimatedPricePerNight} / night</p>
                  </div>
                ))}
              </div>
            </Section>

            <Section icon={<Plane size={19} />} title="Transportation">
              <p className="mb-4 text-ink/80">{guide.transportation.gettingThere}</p>
              <div className="grid gap-3 md:grid-cols-3">
                {guide.transportation.localTransport.map((t) => (
                  <article key={t.mode} className="rounded-lg border border-forest/10 bg-white/55 p-4">
                    <h3 className="font-bold text-forest">{t.mode}</h3>
                    <p className="mt-2 text-sm leading-6 text-ink/72">{t.bestFor}</p>
                    <p className="mt-3 text-sm font-bold text-brass">{t.estimatedCost}</p>
                  </article>
                ))}
              </div>
            </Section>

            <Section icon={<MapPin size={19} />} title="Budget Breakdown">
              <p className="mb-5 font-serif text-3xl text-forest">{guide.budgetBreakdown.totalPerPerson}</p>
              <div className="grid gap-3 md:grid-cols-5">
                {guide.budgetBreakdown.items.map((item) => (
                  <div key={item.category} className="rounded-md border border-forest/10 bg-white/55 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-forest/60">{item.category}</p>
                    <p className="mt-2 text-2xl font-bold text-forest">{item.estimate}</p>
                    <p className="mt-1 text-xs text-ink/60">{item.notes}</p>
                  </div>
                ))}
              </div>
            </Section>

            <Section icon={<Compass size={19} />} title="Tips & Reminders">
              <div className="grid gap-4 sm:grid-cols-2">
                {guide.tips.map((tip) => (
                  <div key={tip.title} className="rounded-md border border-forest/10 bg-white/55 p-4">
                    <p className="font-bold text-forest">{tip.title}</p>
                    <p className="mt-2 text-sm leading-6 text-ink/70">{tip.detail}</p>
                  </div>
                ))}
              </div>
            </Section>
          </div>
        </article>
      )}
    </main>
  );
}
