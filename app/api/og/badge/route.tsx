import { ImageResponse } from "next/og";
import { db, hasDatabase } from "@/lib/db";
import { loadOgFonts } from "@/lib/og-fonts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function safeHex(raw: string | null, fallback: string) {
  const trimmed = raw?.trim();
  return trimmed && /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const scopeHash = searchParams.get("scope")?.trim() || null;
  const userHash = searchParams.get("user")?.trim() || null;
  const title = (searchParams.get("title")?.trim() || "Warga Teladan").slice(0, 40);
  const accentColor = safeHex(searchParams.get("accent"), "#E0B45A");
  const pedestalBg = safeHex(searchParams.get("bg"), "#4a3414");

  let name = searchParams.get("name")?.trim() || "Warga";
  let pictureUrl: string | null = null;

  if (scopeHash && userHash && hasDatabase()) {
    try {
      const sql = db();
      const rows = await sql`
        SELECT display_name, picture_url
        FROM participants
        WHERE scope_hash=${scopeHash} AND user_hash=${userHash}
        LIMIT 1`;
      if (rows[0]) {
        name = String(rows[0].display_name);
        pictureUrl = rows[0].picture_url ? String(rows[0].picture_url) : null;
      }
    } catch {
      // Fallback to query params
    }
  }

  const fonts = await loadOgFonts();
  const avatarSize = 220;
  const handWidth = 48;
  const handHeight = 40;
  const footWidth = 58;
  const footHeight = 30;
  const footGap = 40;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "52px 72px 0 72px",
          backgroundColor: "#0c0406",
          backgroundImage:
            "linear-gradient(180deg, #3a0d19 0%, #1d070e 52%, #0c0406 100%)",
          color: "#faf3ea",
          fontFamily: "Fraunces",
        }}
      >
        {/* Top title: Julukan only (no date subtitle) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <span
            style={{
              fontSize: 68,
              fontWeight: 700,
              fontFamily: "Fraunces",
              color: "#faf3ea",
              lineHeight: 1.1,
            }}
          >
            {title}
          </span>
        </div>

        {/* Single centered Kirby mascot (no crown) + single pedestal */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            width: "360px",
          }}
        >
          {/* Circular Avatar + Round Kirby Hands */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
              width: `${avatarSize + handWidth + 14}px`,
              height: `${avatarSize}px`,
            }}
          >
            {/* Left hand behind */}
            <div
              style={{
                position: "absolute",
                left: "2px",
                top: `${Math.round(avatarSize * 0.56)}px`,
                width: `${handWidth}px`,
                height: `${handHeight}px`,
                borderRadius: "999px",
                backgroundColor: accentColor,
                opacity: 0.78,
                display: "flex",
              }}
            />

            {/* Circular Avatar */}
            <div
              style={{
                width: `${avatarSize}px`,
                height: `${avatarSize}px`,
                borderRadius: "999px",
                backgroundColor: "#31121b",
                overflow: "hidden",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                position: "relative",
              }}
            >
              {pictureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={pictureUrl}
                  alt={name}
                  width={avatarSize}
                  height={avatarSize}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
              ) : (
                <span
                  style={{
                    fontSize: 64,
                    fontWeight: 700,
                    color: "#faf3ea",
                    fontFamily: "Plus Jakarta Sans",
                  }}
                >
                  {initials(name)}
                </span>
              )}
            </div>

            {/* Right hand in front */}
            <div
              style={{
                position: "absolute",
                right: "2px",
                top: `${Math.round(avatarSize * 0.58)}px`,
                width: `${handWidth}px`,
                height: `${handHeight}px`,
                borderRadius: "999px",
                backgroundColor: accentColor,
                display: "flex",
              }}
            />
          </div>

          {/* Round Kirby feet planted on pedestal */}
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              gap: `${footGap}px`,
              marginTop: "14px",
            }}
          >
            <div
              style={{
                width: `${footWidth}px`,
                height: `${footHeight}px`,
                borderRadius: "999px",
                backgroundColor: accentColor,
                opacity: 0.78,
                display: "flex",
              }}
            />
            <div
              style={{
                width: `${footWidth}px`,
                height: `${footHeight}px`,
                borderRadius: "999px",
                backgroundColor: accentColor,
                display: "flex",
              }}
            />
          </div>

          {/* Single Pedestal (name only, top-aligned) */}
          <div
            style={{
              width: "100%",
              height: "145px",
              backgroundColor: pedestalBg,
              borderTopLeftRadius: "16px",
              borderTopRightRadius: "16px",
              padding: "26px 24px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "flex-start",
            }}
          >
            <span
              style={{
                fontSize: 36,
                fontWeight: 700,
                fontFamily: "Plus Jakarta Sans",
                color: "#faf3ea",
                maxWidth: "312px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {name}
            </span>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 660,
      fonts,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
