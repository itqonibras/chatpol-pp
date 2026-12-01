import { ImageResponse } from "next/og";
import { getCompliance, type MemberCompliance } from "@/lib/compliance";
import { hasDatabase } from "@/lib/db";
import { loadOgFonts } from "@/lib/og-fonts";
import {
  parsePodiumConfig,
  type PodiumDebugLayer,
  type PodiumLayoutConfig,
} from "@/lib/podium-config";
import { formatPeriod, previousWeeklyPeriod, rollingLast7Days, weeklyPeriodAt } from "@/lib/weekly";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEMO_MEMBERS: MemberCompliance[] = [
  { userHash: "1", name: "Nibras", pictureUrl: null, count: 27, eligible: true, status: "safe", eligibleFrom: new Date(0) },
  { userHash: "2", name: "Kiki", pictureUrl: null, count: 19, eligible: true, status: "safe", eligibleFrom: new Date(0) },
  { userHash: "3", name: "Rafli", pictureUrl: null, count: 14, eligible: true, status: "safe", eligibleFrom: new Date(0) },
];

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

function parseDebugLayer(raw: string | null): PodiumDebugLayer {
  if (!raw || raw === "0" || raw === "none") return "none";
  if (raw === "1" || raw === "all") return "all";
  if (["header", "crown", "avatar", "hands", "feet", "pedestal"].includes(raw)) {
    return raw as PodiumDebugLayer;
  }
  return "none";
}

function debugOutline(debugLayer: PodiumDebugLayer, layer: Exclude<PodiumDebugLayer, "all" | "none">, color: string) {
  if (debugLayer !== "all" && debugLayer !== layer) return {};
  return {
    outline: `2px dashed ${color}`,
    outlineOffset: "2px",
  };
}

function PodiumSlot({
  rank,
  member,
  pedestalHeight,
  pedestalBg,
  rankColor,
  limbColor,
  backLimbColor,
  config,
  debugLayer,
}: {
  rank: 1 | 2 | 3;
  member?: MemberCompliance;
  pedestalHeight: number;
  pedestalBg: string;
  rankColor: string;
  limbColor: string;
  backLimbColor: string;
  config: PodiumLayoutConfig;
  debugLayer: PodiumDebugLayer;
}) {
  const isFirst = rank === 1;
  const scale = (isFirst ? config.mascot1Scale : config.mascotOtherScale) / 100;

  // Base mascot geometry scaled proportionally as one cohesive unit
  const avatarSize = Math.round((isFirst ? 132 : 108) * scale);
  const crownWidth = Math.round(52 * scale);
  const crownHeight = Math.round(32 * scale);
  const crownGap = Math.round(4 * scale);
  const handWidth = Math.round(28 * scale);
  const handHeight = Math.round(24 * scale);
  const footWidth = Math.round(34 * scale);
  const footHeight = Math.round(18 * scale);
  const footGap = Math.round(24 * scale);
  const footMarginTop = Math.round(10 * scale);

  if (!member) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          width: `${config.slotWidth}px`,
          opacity: 0.45,
        }}
      >
        <div
          style={{
            width: "100%",
            height: `${pedestalHeight}px`,
            backgroundColor: pedestalBg,
            borderTopLeftRadius: `${config.pedestalRadius}px`,
            borderTopRightRadius: `${config.pedestalRadius}px`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            color: "#cbb4b9",
            ...debugOutline(debugLayer, "pedestal", "#f59e0b"),
          }}
        >
          {config.showRank ? (
            <span
              style={{
                fontSize: config.rankSize,
                fontWeight: config.rankWeight,
                fontFamily: config.rankFont,
              }}
            >
              #{rank}
            </span>
          ) : null}
          <span
            style={{
              fontSize: config.countSize,
              marginTop: "6px",
              fontFamily: "Plus Jakarta Sans",
            }}
          >
            Belum ada
          </span>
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
        width: `${config.slotWidth}px`,
      }}
    >
      {/* Entire Mascot Unit (scaled proportionally + vertical offset) */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          transform: `translateY(${config.mascotOffsetY}px)`,
        }}
      >
        {/* Crown for #1 */}
        {isFirst && config.showCrown ? (
          <div
            style={{
              display: "flex",
              marginBottom: `${crownGap}px`,
              transform: `translate(${config.crownOffsetX}px, ${config.crownOffsetY}px)`,
              ...debugOutline(debugLayer, "crown", "#facc15"),
            }}
          >
            <svg width={crownWidth} height={crownHeight} viewBox="0 0 64 38">
              <path d="M8 34L12 10L24 22L32 6L40 22L52 10L56 34H8Z" fill="#E0B45A" />
            </svg>
          </div>
        ) : (
          <div
            style={{
              height: config.showCrown ? `${crownHeight + crownGap}px` : "0px",
              display: "flex",
            }}
          />
        )}

        {/* Kirby circular avatar + round hands */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
            width: `${avatarSize + (config.showHands ? handWidth + 8 : 0)}px`,
            height: `${avatarSize}px`,
            ...debugOutline(debugLayer, "hands", "#ec4899"),
          }}
        >
          {/* Left round hand behind */}
          {config.showHands ? (
            <div
              style={{
                position: "absolute",
                left: `${2 - config.handsOffsetX}px`,
                top: `${Math.round(avatarSize * 0.56) + config.handsOffsetY}px`,
                width: `${handWidth}px`,
                height: `${handHeight}px`,
                borderRadius: "999px",
                backgroundColor: backLimbColor,
                display: "flex",
              }}
            />
          ) : null}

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
              ...debugOutline(debugLayer, "avatar", "#38bdf8"),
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
                  fontSize: Math.round(avatarSize * 0.28),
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
          {config.showHands ? (
            <div
              style={{
                position: "absolute",
                right: `${2 - config.handsOffsetX}px`,
                top: `${Math.round(avatarSize * 0.58) + config.handsOffsetY}px`,
                width: `${handWidth}px`,
                height: `${handHeight}px`,
                borderRadius: "999px",
                backgroundColor: limbColor,
                display: "flex",
              }}
            />
          ) : null}
        </div>

        {/* Round Kirby feet planted on podium */}
        {config.showFeet ? (
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              gap: `${footGap}px`,
              marginTop: `${Math.max(0, footMarginTop + config.feetOffsetY)}px`,
              ...debugOutline(debugLayer, "feet", "#4ade80"),
            }}
          >
            <div
              style={{
                width: `${footWidth}px`,
                height: `${footHeight}px`,
                borderRadius: "999px",
                backgroundColor: backLimbColor,
                display: "flex",
              }}
            />
            <div
              style={{
                width: `${footWidth}px`,
                height: `${footHeight}px`,
                borderRadius: "999px",
                backgroundColor: limbColor,
                display: "flex",
              }}
            />
          </div>
        ) : null}
      </div>

      {/* Pedestal */}
      <div
        style={{
          width: "100%",
          height: `${pedestalHeight}px`,
          backgroundColor: pedestalBg,
          borderTopLeftRadius: `${config.pedestalRadius}px`,
          borderTopRightRadius: `${config.pedestalRadius}px`,
          padding: `${config.pedestalPaddingY}px 18px`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          ...debugOutline(debugLayer, "pedestal", "#f59e0b"),
        }}
      >
        {config.showRank ? (
          <span
            style={{
              fontSize: config.rankSize,
              fontWeight: config.rankWeight,
              fontFamily: config.rankFont,
              color: rankColor,
              transform: `translateY(${config.rankOffsetY}px)`,
            }}
          >
            #{rank}
          </span>
        ) : (
          <div style={{ display: "flex" }} />
        )}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "4px",
            width: "100%",
            transform: `translateY(${config.nameGroupOffsetY}px)`,
          }}
        >
          {config.showName ? (
            <span
              style={{
                fontSize: config.nameSize,
                fontWeight: config.nameWeight,
                fontFamily: config.nameFont,
                color: "#faf3ea",
                maxWidth: `${Math.max(100, config.slotWidth - 36)}px`,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {config.showCount ? member.name : `${member.name} (${member.count})`}
            </span>
          ) : null}
          {config.showCount ? (
            <span
              style={{
                fontSize: config.countSize,
                fontWeight: config.countWeight,
                color: "#cbb4b9",
                fontFamily: "Plus Jakarta Sans",
              }}
            >
              {member.count} pesan
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const scopeHash = searchParams.get("scope")?.trim() || null;
  const isDemo = searchParams.get("demo") === "1";
  const period = resolvePeriod(searchParams.get("week"));
  const config = parsePodiumConfig(searchParams);
  const debugLayer = parseDebugLayer(searchParams.get("debug"));

  let members: MemberCompliance[] = isDemo ? DEMO_MEMBERS : [];
  if (!isDemo && scopeHash && hasDatabase()) {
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
          padding: `${config.paddingTop}px ${config.paddingX}px 0 ${config.paddingX}px`,
          backgroundColor: config.bgBottom,
          backgroundImage: `linear-gradient(180deg, ${config.bgTop} 0%, ${config.bgMid} 52%, ${config.bgBottom} 100%)`,
          color: "#faf3ea",
          fontFamily: config.titleFont,
        }}
      >
        {/* Top title + period */}
        {config.showTitle || config.showSubtitle ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: `${config.subtitleGap}px`,
              transform: `translate(${config.headerOffsetX}px, ${config.headerOffsetY}px)`,
              ...debugOutline(debugLayer, "header", "#a855f7"),
            }}
          >
            {config.showTitle ? (
              <span
                style={{
                  fontSize: config.titleSize,
                  fontWeight: config.titleWeight,
                  fontFamily: config.titleFont,
                  color: "#faf3ea",
                  lineHeight: 1.1,
                }}
              >
                {config.titleText}
              </span>
            ) : null}
            {config.showSubtitle ? (
              <span
                style={{
                  fontSize: config.subtitleSize,
                  fontWeight: config.subtitleWeight,
                  fontFamily: config.subtitleFont,
                  color: "#cbb4b9",
                }}
              >
                {periodLabel}
              </span>
            ) : null}
          </div>
        ) : (
          <div style={{ display: "flex" }} />
        )}

        {/* Podium 2 - 1 - 3 flush to bottom */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            gap: `${config.slotGap}px`,
            width: "100%",
            transform: `translate(${config.podiumOffsetX}px, ${config.podiumOffsetY}px)`,
          }}
        >
          <PodiumSlot
            rank={2}
            member={topThree[1]}
            pedestalHeight={config.pedestal2Height}
            pedestalBg="#26141b"
            rankColor="#C8CDD3"
            limbColor="#C8CDD3"
            backLimbColor="#9FA6AE"
            config={config}
            debugLayer={debugLayer}
          />
          <PodiumSlot
            rank={1}
            member={topThree[0]}
            pedestalHeight={config.pedestal1Height}
            pedestalBg="#4a3414"
            rankColor="#E0B45A"
            limbColor="#E0B45A"
            backLimbColor="#BA8F3E"
            config={config}
            debugLayer={debugLayer}
          />
          <PodiumSlot
            rank={3}
            member={topThree[2]}
            pedestalHeight={config.pedestal3Height}
            pedestalBg="#241214"
            rankColor="#CD8B5A"
            limbColor="#CD8B5A"
            backLimbColor="#A86F45"
            config={config}
            debugLayer={debugLayer}
          />
        </div>
      </div>
    ),
    {
      width: config.width,
      height: config.height,
      fonts,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
