import type { Metadata, Viewport } from "next";
import { Fraunces, Hanken_Grotesk, IBM_Plex_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { AuthProvider } from "@/components/social/auth-provider";
import { GlobalHeader } from "@/components/social/global-header";

// Display serif for headlines and key numerals, a plain grotesk for UI text, a mono only for prices and raw JSON.
const display = Fraunces({ variable: "--font-display", subsets: ["latin"], axes: ["opsz"] });
const sans = Hanken_Grotesk({ variable: "--font-body", subsets: ["latin"] });
const mono = IBM_Plex_Mono({ variable: "--font-data", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "CallSheet – can you beat the coin flip?",
  description: "A daily crypto calls journal. Call UP or DOWN, tag your reason, settle on live CoinMarketCap prices, and see if you beat a 50/50 coin flip.",
  metadataBase: new URL("https://callsheet-steel.vercel.app"),
  openGraph: {
    title: "CallSheet – can you beat the coin flip?",
    description: "Call crypto UP or DOWN, settle on live CoinMarketCap prices, and see if you beat a 50/50 coin flip. No money at risk.",
    url: "https://callsheet-steel.vercel.app",
    siteName: "CallSheet",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "CallSheet – can you beat the coin flip?",
    description: "Call crypto UP or DOWN, settle on live CoinMarketCap prices, and see if you beat a 50/50 coin flip.",
  },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#10161f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${display.variable} ${sans.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <AuthProvider>
          <Suspense fallback={null}><GlobalHeader /></Suspense>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
