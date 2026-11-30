import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
  display: "swap",
  // Weights needed for the DESIGN-framer token scale
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Riyaz – Voice-Controlled Skill Training",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    shortcut: "/favicon.svg",
  },
  description:
    "Play a story with your voice. Take the call, make the repair, and learn from every consequence – safely. First case: Blackout: The Night Shift (electrician safety). Free, English and हिन्दी.",
  keywords: [
    "vocational training",
    "electrician safety",
    "voice game",
    "skill training",
    "hindi",
    "ITI",
  ],
  openGraph: {
    title: "Riyaz – The lights just went out. What do you do next?",
    description:
      "Voice-controlled skill training. Free first case: Blackout: The Night Shift. English and हिन्दी.",
    type: "website",
    locale: "en_IN",
    // images: [{ url: "/og-image.png", width: 1200, height: 630 }], // TODO: add OG image
  },
  twitter: {
    card: "summary_large_image",
    title: "Riyaz – Voice-Controlled Skill Training",
    description:
      "Play a story with your voice. Take the call, make the repair, learn from every consequence.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#090909] text-white">{children}</body>
    </html>
  );
}
