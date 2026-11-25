import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { siteConfig } from "@/config/site";
import { en } from "@/copy/en";
import { loadShareFonts } from "@/lib/og-fonts";
import { summaryFromUrl } from "@/lib/share-data";
import type { ShareSummary } from "@/lib/share-summary";
import { loadUrlState } from "@/lib/url-state";

// Flat colors only: the image renderer supports flexbox and a subset of CSS (no blur, no grid).
const INK = "#141A2E";
const MEME = "#FFE14D";
const WIN = "#0F7A3A";
const LOSE = "#B3122D";
const MUTED = "#4A5470";
const host = new URL(siteConfig.url).host;

function Rows({ summary, size }: { summary: ShareSummary; size: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: size * 0.45 }}>
      {summary.rows.map((row) => (
        <div key={row.name} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: size }}>
          <span style={{ fontFamily: "Body" }}>{row.name}</span>
          <div style={{ display: "flex", alignItems: "center", gap: size * 0.6 }}>
            <span style={{ fontFamily: "Num", color: MUTED }}>{row.gain}</span>
            <span
              style={{
                fontFamily: "Body",
                fontSize: size * 0.8,
                color: "#fff",
                background: row.won ? WIN : LOSE,
                padding: `${size * 0.15}px ${size * 0.5}px`,
                borderRadius: 999,
              }}
            >
              {row.won ? en.share.won : en.share.lost}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

function GainCard({ summary, big }: { summary: ShareSummary; big: number }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        background: "#fff",
        border: `6px solid ${INK}`,
        borderRadius: 28,
        boxShadow: `10px 10px 0 ${INK}`,
        padding: big * 0.3,
        gap: big * 0.18,
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-end", gap: big * 0.2 }}>
        <span style={{ fontFamily: "Num", fontSize: big, lineHeight: 1, color: INK }}>{summary.realGain}</span>
        <span style={{ flex: 1, fontFamily: "Body", fontSize: big * 0.24, color: MUTED, marginBottom: big * 0.1 }}>
          {en.share.realGain}
        </span>
      </div>
      <div style={{ display: "flex", fontFamily: "Body", fontSize: big * 0.24, color: MUTED }}>
        {`${summary.paperGain} ${en.share.onPaper}`}
        {summary.amounts ? ` · ${summary.amounts.putIn} → ${summary.amounts.endValue}` : ""}
      </div>
      <div style={{ display: "flex", height: 3, background: "#E3E8F3" }} />
      <Rows summary={summary} size={big * 0.3} />
    </div>
  );
}

function OgCard({ summary }: { summary: ShareSummary }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: MEME, padding: 48, color: INK }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontFamily: "Anton", fontSize: 34, letterSpacing: 2 }}>{siteConfig.name.toUpperCase()}</span>
        <span style={{ fontFamily: "Body", fontSize: 24, color: MUTED }}>{host}</span>
      </div>
      <div style={{ display: "flex", flex: 1, gap: 44, marginTop: 28 }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>
          <span style={{ fontFamily: "Num", fontSize: 32 }}>{summary.subject}</span>
          <span style={{ fontFamily: "Anton", fontSize: 118, lineHeight: 1, marginTop: 8 }}>{summary.title.toUpperCase()}</span>
          <span style={{ fontFamily: "Body", fontSize: 34, marginTop: 18 }}>{summary.line}</span>
        </div>
        <div style={{ display: "flex", width: 500, alignItems: "center" }}>
          <GainCard summary={summary} big={96} />
        </div>
      </div>
      <span style={{ fontFamily: "Body", fontSize: 26, marginTop: 20 }}>{en.share.cta}</span>
    </div>
  );
}

function StoryCard({ summary }: { summary: ShareSummary }) {
  const bar = { display: "flex", background: INK, color: "#fff", padding: "34px 56px" } as const;
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: MEME, color: INK }}>
      <div style={{ ...bar, justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontFamily: "Anton", fontSize: 44, letterSpacing: 2 }}>{siteConfig.name.toUpperCase()}</span>
        <span style={{ fontFamily: "Num", fontSize: 32 }}>{summary.subject}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", padding: "56px 64px", gap: 56 }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontFamily: "Anton", fontSize: 168, lineHeight: 1 }}>{summary.title.toUpperCase()}</span>
          <span style={{ fontFamily: "Body", fontSize: 48, marginTop: 20 }}>{summary.line}</span>
        </div>
        <GainCard summary={summary} big={170} />
      </div>
      <div style={{ ...bar, flexDirection: "column", gap: 8 }}>
        <span style={{ fontFamily: "Body", fontSize: 44 }}>{en.share.cta}</span>
        <span style={{ fontFamily: "Num", fontSize: 34, color: MEME }}>{host}</span>
      </div>
    </div>
  );
}

function BrandCard() {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", background: MEME, padding: 72, color: INK }}>
      <span style={{ fontFamily: "Anton", fontSize: 40, letterSpacing: 2 }}>{siteConfig.name.toUpperCase()}</span>
      <span style={{ fontFamily: "Anton", fontSize: 96, lineHeight: 1.05, marginTop: 20 }}>{en.hero.title.toUpperCase()}</span>
    </div>
  );
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const story = params.get("format") === "story";
  const size = story ? { width: 1080, height: 1440 } : { width: 1200, height: 630 };
  const result = await summaryFromUrl(loadUrlState(params));

  const summary = result?.summary;
  const text = summary
    ? [siteConfig.name.toUpperCase(), host, summary.subject, summary.title.toUpperCase(), summary.line, summary.realGain,
        summary.paperGain, en.share.realGain, en.share.onPaper, en.share.cta, en.share.won, en.share.lost,
        ...summary.rows.flatMap((r) => [r.name, r.gain]), summary.amounts?.putIn ?? "", summary.amounts?.endValue ?? "", "→·"].join("")
    : siteConfig.name.toUpperCase() + en.hero.title.toUpperCase();

  const element = !summary ? <BrandCard /> : story ? <StoryCard summary={summary} /> : <OgCard summary={summary} />;
  return new ImageResponse(element, {
    ...size,
    fonts: await loadShareFonts(text),
    headers: {
      // The image only depends on the query (and the data version), so let CDNs keep it.
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
    },
  });
}
