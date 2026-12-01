type OgFont = {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 700;
  style: "normal";
};

let cachedFonts: Promise<OgFont[]> | null = null;

async function fetchGoogleFont(family: string, weight: 400 | 700): Promise<ArrayBuffer | null> {
  try {
    const cssRes = await fetch(
      `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}&display=swap`,
      {
        headers: {
          // Legacy Safari UA makes Google Fonts serve TrueType (.ttf) compatible with next/og Satori.
          "User-Agent":
            "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; en-us) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1",
        },
        signal: AbortSignal.timeout(4_000),
      },
    );
    if (!cssRes.ok) return null;
    const css = await cssRes.text();
    const match = css.match(/src:\s*url\((https:[^)]+)\)/i);
    if (!match?.[1]) return null;
    const fontRes = await fetch(match[1], { signal: AbortSignal.timeout(4_000) });
    if (!fontRes.ok) return null;
    return await fontRes.arrayBuffer();
  } catch {
    return null;
  }
}

export function loadOgFonts(): Promise<OgFont[]> {
  if (!cachedFonts) {
    cachedFonts = (async () => {
      const [frauncesBold, jakartaRegular, jakartaBold] = await Promise.all([
        fetchGoogleFont("Fraunces", 700),
        fetchGoogleFont("Plus Jakarta Sans", 400),
        fetchGoogleFont("Plus Jakarta Sans", 700),
      ]);
      const fonts: OgFont[] = [];
      if (frauncesBold) {
        fonts.push({ name: "Fraunces", data: frauncesBold, weight: 700, style: "normal" });
      }
      if (jakartaRegular) {
        fonts.push({ name: "Plus Jakarta Sans", data: jakartaRegular, weight: 400, style: "normal" });
      }
      if (jakartaBold) {
        fonts.push({ name: "Plus Jakarta Sans", data: jakartaBold, weight: 700, style: "normal" });
      }
      return fonts;
    })();
  }
  return cachedFonts;
}
