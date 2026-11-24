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
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bricolage.variable} ${space.variable} ${anton.variable} h-full antialiased`}>
      <body className="min-h-full">
        <AuroraBackground />
        <NuqsAdapter>{children}</NuqsAdapter>
        <Analytics />
      </body>
    </html>
  );
}
