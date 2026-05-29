import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Atlas & Ember | Travel Itinerary Generator",
  description: "Generate polished travel guides with current local recommendations."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
