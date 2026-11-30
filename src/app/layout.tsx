import type { Metadata } from "next";
import { Anton, Bricolage_Grotesque, Space_Grotesk } from "next/font/google";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import Analytics from "@/components/Analytics";
import AuroraBackground from "@/components/AuroraBackground";
import { siteConfig } from "@/config/site";
import { en } from "@/copy/en";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });
const space = Space_Grotesk({ variable: "--font-space", subsets: ["latin"] });
const anton = Anton({ variable: "--font-anton", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: `${siteConfig.name} — ${en.hero.title}`,
  description: en.hero.body,
  // The image route without a query renders the brand card, so shared home links get a preview.
  openGraph: {
    title: en.hero.title,
    description: en.hero.body,
    siteName: siteConfig.name,
    url: "/",
    images: [{ url: "/api/og", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", title: en.hero.title, description: en.hero.body, images: ["/api/og"] },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bricolage.variable} ${space.variable} ${anton.variable} h-full antialiased`}>
      <head>
        {/* Impact.com affiliate site-ownership check. Impact wants `value`, not `content`, so it is written by hand. */}
        <meta name="impact-site-verification" {...{ value: "30106c7c-5e50-4041-a32a-380c5a56c96e" }} />
      </head>
      <body className="min-h-full">
        <AuroraBackground />
        <NuqsAdapter>{children}</NuqsAdapter>
        <Analytics />
      </body>
    </html>
  );
}
