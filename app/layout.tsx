import type { Metadata } from "next";
import Script from "next/script";
import PendoInitializer from "./PendoInitializer";
import "./globals.css";

export const metadata: Metadata = {
  title: "Atlas & Ember | Travel Itinerary Generator",
  description: "Generate polished travel guides with current local recommendations."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <Script id="pendo-install" strategy="beforeInteractive">{`
(function(apiKey){
    (function(p,e,n,d,o){var v,w,x,y,z;o=p[d]=p[d]||{};o._q=o._q||[];
    v=['initialize','identify','updateOptions','pageLoad','track', 'trackAgent'];for(w=0,x=v.length;w<x;++w)(function(m){
    o[m]=o[m]||function(){o._q[m===v[0]?'unshift':'push']([m].concat([].slice.call(arguments,0)));};})(v[w]);
    y=e.createElement(n);y.async=!0;y.src='https://cdn.pendo.io/agent/static/'+apiKey+'/pendo.js';
    z=e.getElementsByTagName(n)[0];z.parentNode.insertBefore(y,z);})(window,document,'script','pendo');
})('f4e92fbe-a168-405d-a937-c91ec330b8c3');
`}</Script>
      </head>
      <body className="font-sans antialiased">
        <PendoInitializer />
        {children}
      </body>
    </html>
  );
}
