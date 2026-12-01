import { ImageResponse } from "next/og";
import { getCompliance, type MemberCompliance } from "@/lib/compliance";
import { hasDatabase } from "@/lib/db";
import { loadOgFonts } from "@/lib/og-fonts";
import { formatPeriod, previousWeeklyPeriod, rollingLast7Days, weeklyPeriodAt } from "@/lib/weekly";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function resolvePeriod(weekParam: string | null) {
  if (weekParam === "rolling-7d") {
    return rollingLast7Days(new Date());
  }
  if (weekParam && /^\d{4}-\d{2}-\d{2}$/.test(weekParam)) {
    const parsed = new Date(`${weekParam}T12:00:00+07:00`);
    if (!Number.isNaN(parsed.getTime())) return weeklyPeriodAt(parsed);
  }
  return previousWeeklyPeriod(new Date());
}

function PodiumSlot({
  rank,
  member,
  pedestalHeight,
  pedestalBg,
  rankColor,
  limbColor,
  backLimbColor,
}: {
  rank: 1 | 2 | 3;
  member?: MemberCompliance;
  pedestalHeight: number;
  pedestalBg: string;
  rankColor: string;
  limbColor: string;
  backLimbColor: string;
}) {
  const isFirst = rank === 1;
  const avatarSize = isFirst ? 132 : 108;

  if (!member) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          width: "260px",
          opacity: 0.45,
        }}
      >
        <div
          style={{
            width: "100%",
            height: `${pedestalHeight}px`,
            backgroundColor: pedestalBg,
            borderTopLeftRadius: "20px",
            borderTopRightRadius: "20px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            color: "#cbb4b9",
          }}
        >
          <span style={{ fontSize: 32, fontWeight: 700 }}>#{rank}</span>
          <span style={{ fontSize: 18, marginTop: "6px" }}>Belum ada</span>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        width: "260px",
      }}
    >
      {/* Crown for #1 */}
      {isFirst ? (
        <svg
          width="52"
          height="32"
          viewBox="0 0 64 38"
          style={{ marginBottom: "4px" }}
        >
          <path d="M8 34L12 10L24 22L32 6L40 22L52 10L56 34H8Z" fill="#E0B45A" />
        </svg>
      ) : (
        <div style={{ height: "36px", display: "flex" }} />
      )}

      {/* Kirby circular avatar + round hands */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          width: `${avatarSize + 36}px`,
          height: `${avatarSize}px`,
        }}
      >
        {/* Left round hand behind */}
        <div
          style={{
            position: "absolute",
            left: "4px",
            top: `${Math.round(avatarSize * 0.56)}px`,
            width: "28px",
            height: "24px",
            borderRadius: "999px",
            backgroundColor: backLimbColor,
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
          {member.pictureUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={member.pictureUrl}
              alt={member.name}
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
                fontSize: isFirst ? 36 : 30,
                fontWeight: 700,
                color: "#faf3ea",
                fontFamily: "Plus Jakarta Sans",
              }}
            >
              {initials(member.name)}
            </span>
          )}
        </div>

        {/* Right round hand in front */}
        <div
          style={{
            position: "absolute",
            right: "6px",
            top: `${Math.round(avatarSize * 0.58)}px`,
            width: "28px",
            height: "24px",
            borderRadius: "999px",
            backgroundColor: limbColor,
            display: "flex",
          }}
        />
      </div>

      {/* Round Kirby feet planted on podium (slightly separated from body) */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          gap: "24px",
          marginTop: "10px",
        }}
      >
        <div
          style={{
            width: "34px",
            height: "18px",
            borderRadius: "999px",
            backgroundColor: backLimbColor,
            display: "flex",
          }}
        />
        <div
          style={{
            width: "34px",
            height: "18px",
            borderRadius: "999px",
            backgroundColor: limbColor,
            display: "flex",
          }}
        />
      </div>

      {/* Pedestal */}
      <div
        style={{
          width: "100%",
          height: `${pedestalHeight}px`,
          backgroundColor: pedestalBg,
          borderTopLeftRadius: "20px",
          borderTopRightRadius: "20px",
          padding: "22px 18px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span
          style={{
            fontSize: 34,
            fontWeight: 700,
            color: rankColor,
          }}
        >
          #{rank}
        </span>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "4px",
            width: "100%",
          }}
        >
          <span
            style={{
              fontSize: 24,
              fontWeight: 700,
              color: "#faf3ea",
              fontFamily: "Plus Jakarta Sans",
              maxWidth: "220px",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {member.name}
          </span>
          <span
            style={{
              fontSize: 18,
              color: "#cbb4b9",
              fontFamily: "Plus Jakarta Sans",
            }}
          >
            {member.count} pesan
          </span>
        </div>
      </div>
    </div>
  );
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const scopeHash = searchParams.get("scope")?.trim() || null;
  const period = resolvePeriod(searchParams.get("week"));

  let members: MemberCompliance[] = [];
  if (scopeHash && hasDatabase()) {
    try {
      const snapshot = await getCompliance(scopeHash, period);
      members = snapshot?.members ?? [];
    } catch {
      members = [];
    }
  }

  const topThree = members.slice(0, 3);
  const periodLabel = formatPeriod(period);
  const fonts = await loadOgFonts();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "44px 72px 0 72px",
          backgroundColor: "#0c0406",
          backgroundImage:
            "linear-gradient(180deg, #3a0d19 0%, #1d070e 52%, #0c0406 100%)",
          color: "#faf3ea",
          fontFamily: "Fraunces",
        }}
      >
        {/* Top title + period */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "6px",
          }}
        >
          <span
            style={{
              fontSize: 48,
              fontWeight: 700,
              color: "#faf3ea",
              lineHeight: 1.1,
            }}
          >
            Panggung Juara
          </span>
          <span
            style={{
              fontSize: 22,
              fontFamily: "Plus Jakarta Sans",
              color: "#cbb4b9",
            }}
          >
            {periodLabel}
          </span>
        </div>

        {/* Podium 2 - 1 - 3 flush to bottom */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            gap: "32px",
            width: "100%",
          }}
        >
          <PodiumSlot
            rank={2}
            member={topThree[1]}
            pedestalHeight={185}
            pedestalBg="#26141b"
            rankColor="#C8CDD3"
            limbColor="#C8CDD3"
            backLimbColor="#9FA6AE"
          />
          <PodiumSlot
            rank={1}
            member={topThree[0]}
            pedestalHeight={240}
            pedestalBg="#4a3414"
            rankColor="#E0B45A"
            limbColor="#E0B45A"
            backLimbColor="#BA8F3E"
          />
          <PodiumSlot
            rank={3}
            member={topThree[2]}
            pedestalHeight={145}
            pedestalBg="#241214"
            rankColor="#CD8B5A"
            limbColor="#CD8B5A"
            backLimbColor="#A86F45"
          />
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
