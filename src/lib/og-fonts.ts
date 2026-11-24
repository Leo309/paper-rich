// Load a Google Font as TTF for the image renderer (it cannot read woff2).
// The `text` parameter asks Google for a subset with only the glyphs we draw,
// which keeps each request to a few kilobytes.
async function loadGoogleFont(family: string, weight: number | null, text: string): Promise<ArrayBuffer | null> {
  try {
    const spec = weight === null ? family : `${family}:wght@${weight}`;
    const cssUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(spec)}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(cssUrl)).text();
    const match = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/);
    if (!match) return null;
    const font = await fetch(match[1]);
    return font.ok ? font.arrayBuffer() : null;
  } catch {
    // Offline or blocked: the renderer falls back to its built-in font.
    return null;
  }
}

export async function loadShareFonts(text: string) {
  const unique = Array.from(new Set(text + "0123456789+−%$.,—")).join("");
  const specs = [
    { name: "Anton", family: "Anton", weight: null, as: 400 },
    { name: "Num", family: "Space Grotesk", weight: 700, as: 700 },
    { name: "Body", family: "Bricolage Grotesque", weight: 700, as: 700 },
  ] as const;
  const loaded = await Promise.all(specs.map((s) => loadGoogleFont(s.family, s.weight, unique)));
  return specs.flatMap((s, i) => {
    const data = loaded[i];
    return data ? [{ name: s.name, data, weight: s.as, style: "normal" as const }] : [];
  });
}
