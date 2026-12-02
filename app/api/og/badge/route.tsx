import { ImageResponse } from "next/og";
import { BADGE_CATALOG, type BadgeKey } from "@/lib/badges";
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

function resolveBadgeKey(rawKey: string | null, title: string): BadgeKey {
  const normalizedKey = rawKey?.trim().toLowerCase();
  const byKey = BADGE_CATALOG.find((b) => b.key === normalizedKey);
  if (byKey) return byKey.key;
  const normalizedTitle = title.trim().toLowerCase();
  const byTitle = BADGE_CATALOG.find((b) => b.title.toLowerCase() === normalizedTitle);
  return byTitle?.key ?? "warga-teladan";
}

const BADGE_BG_GRADIENTS: Record<BadgeKey, string> = {
  "raja-panggung": "linear-gradient(180deg, #42260d 0%, #24110a 52%, #0c0406 100%)",
  "langganan-sidang": "linear-gradient(180deg, #461214 0%, #24090d 52%, #0c0406 100%)",
  "hantu-grup": "linear-gradient(180deg, #1b1d2b 0%, #11101a 52%, #09080f 100%)",
  "kalong": "linear-gradient(180deg, #211033 0%, #140920 52%, #09040e 100%)",
  "anak-pagi": "linear-gradient(180deg, #4a2811 0%, #28130d 52%, #0d0607 100%)",
  "kolektor-stiker": "linear-gradient(180deg, #421728 0%, #230b16 52%, #0c0408 100%)",
  "tukang-pap": "linear-gradient(180deg, #3c1224 0%, #200914 52%, #0b0408 100%)",
  "pejuang-deadline": "linear-gradient(180deg, #481a10 0%, #250c09 52%, #0c0405 100%)",
  "warga-teladan": "linear-gradient(180deg, #123326 0%, #0b1e17 52%, #060d0a 100%)",
  "warga-santai": "linear-gradient(180deg, #142736 0%, #0c1721 52%, #060a0f 100%)",
};

function renderBadgeScene(key: BadgeKey) {
  switch (key) {
    case "raja-panggung":
      return (
        <svg width="1200" height="660" viewBox="0 0 1200 660" fill="none">
          {/* Twin stage spotlights */}
          <polygon points="120,0 310,0 640,660 400,660" fill="#E0B45A" opacity="0.11" />
          <polygon points="890,0 1080,0 800,660 560,660" fill="#E0B45A" opacity="0.11" />
          {/* Golden stage sparkles */}
          <path d="M230 250 L242 282 L274 294 L242 306 L230 338 L218 306 L186 294 L218 282 Z" fill="#E0B45A" opacity="0.9" />
          <path d="M970 230 L980 256 L1006 266 L980 276 L970 302 L960 276 L934 266 L960 256 Z" fill="#F6D98B" opacity="0.9" />
          <path d="M310 430 L317 448 L335 455 L317 462 L310 480 L303 462 L285 455 L303 448 Z" fill="#F6D98B" opacity="0.7" />
          <path d="M895 445 L902 463 L920 470 L902 477 L895 495 L888 477 L870 470 L888 463 Z" fill="#E0B45A" opacity="0.7" />
          {/* Floating confetti dots */}
          <circle cx="155" cy="390" r="8" fill="#E0B45A" opacity="0.6" />
          <circle cx="345" cy="215" r="6" fill="#FAF3EA" opacity="0.65" />
          <circle cx="855" cy="210" r="6" fill="#FAF3EA" opacity="0.65" />
          <circle cx="1045" cy="380" r="8" fill="#E0B45A" opacity="0.6" />
          {/* Subtle mic silhouette on right */}
          <rect x="936" y="340" width="28" height="54" rx="14" stroke="#E0B45A" strokeWidth="5" opacity="0.75" />
          <path d="M922 374 C922 394 978 394 978 374" stroke="#E0B45A" strokeWidth="5" strokeLinecap="round" opacity="0.75" />
          <line x1="950" y1="398" x2="950" y2="424" stroke="#E0B45A" strokeWidth="5" strokeLinecap="round" opacity="0.75" />
          <line x1="932" y1="424" x2="968" y2="424" stroke="#E0B45A" strokeWidth="5" strokeLinecap="round" opacity="0.75" />
        </svg>
      );

    case "langganan-sidang":
      return (
        <svg width="1200" height="660" viewBox="0 0 1200 660" fill="none">
          {/* Courtroom diagonal warning stripes in corners */}
          <rect x="0" y="590" width="1200" height="70" fill="#E89B6C" opacity="0.06" />
          {/* Judge's gavel on right */}
          <g transform="translate(885 265) rotate(-32)">
            <rect x="0" y="0" width="96" height="44" rx="10" fill="#E89B6C" opacity="0.9" />
            <rect x="-8" y="-4" width="20" height="52" rx="6" fill="#FAF3EA" opacity="0.85" />
            <rect x="84" y="-4" width="20" height="52" rx="6" fill="#FAF3EA" opacity="0.85" />
            <rect x="40" y="44" width="16" height="108" rx="8" fill="#C9784F" opacity="0.9" />
          </g>
          {/* Sound block */}
          <rect x="875" y="425" width="130" height="22" rx="8" fill="#E89B6C" opacity="0.7" />
          {/* Impact shock lines */}
          <line x1="850" y1="385" x2="875" y2="395" stroke="#FAF3EA" strokeWidth="5" strokeLinecap="round" opacity="0.7" />
          <line x1="1015" y1="378" x2="1040" y2="368" stroke="#FAF3EA" strokeWidth="5" strokeLinecap="round" opacity="0.7" />
          {/* Balance scales icon on left */}
          <line x1="230" y1="260" x2="230" y2="415" stroke="#E89B6C" strokeWidth="6" strokeLinecap="round" opacity="0.78" />
          <line x1="165" y1="290" x2="295" y2="290" stroke="#E89B6C" strokeWidth="6" strokeLinecap="round" opacity="0.78" />
          <line x1="190" y1="415" x2="270" y2="415" stroke="#E89B6C" strokeWidth="6" strokeLinecap="round" opacity="0.78" />
          <path d="M165 290 L145 342 L185 342 Z" stroke="#E89B6C" strokeWidth="4" fill="#E89B6C" fillOpacity="0.22" />
          <path d="M295 290 L275 342 L315 342 Z" stroke="#E89B6C" strokeWidth="4" fill="#E89B6C" fillOpacity="0.22" />
          <circle cx="230" cy="252" r="10" fill="#FAF3EA" opacity="0.85" />
        </svg>
      );

    case "hantu-grup":
      return (
        <svg width="1200" height="660" viewBox="0 0 1200 660" fill="none">
          {/* Misty rings behind character */}
          <circle cx="600" cy="340" r="210" stroke="#C8CDD3" strokeWidth="2" strokeDasharray="10 14" opacity="0.2" />
          <circle cx="600" cy="340" r="275" stroke="#C8CDD3" strokeWidth="2" strokeDasharray="6 18" opacity="0.12" />
          {/* Cute ghost left */}
          <g transform="translate(175 260)">
            <path
              d="M55 0 C22 0 0 26 0 60 L0 116 L18 102 L36 116 L55 102 L74 116 L92 102 L110 116 L110 60 C110 26 88 0 55 0 Z"
              fill="#C8CDD3"
              opacity="0.26"
            />
            <circle cx="38" cy="52" r="7" fill="#FAF3EA" opacity="0.85" />
            <circle cx="72" cy="52" r="7" fill="#FAF3EA" opacity="0.85" />
            <ellipse cx="55" cy="70" rx="7" ry="9" fill="#FAF3EA" opacity="0.6" />
          </g>
          {/* Cute ghost right */}
          <g transform="translate(920 295)">
            <path
              d="M44 0 C18 0 0 20 0 48 L0 94 L15 82 L30 94 L44 82 L58 94 L73 82 L88 94 L88 48 C88 20 70 0 44 0 Z"
              fill="#C8CDD3"
              opacity="0.22"
            />
            <circle cx="30" cy="42" r="6" fill="#FAF3EA" opacity="0.85" />
            <circle cx="58" cy="42" r="6" fill="#FAF3EA" opacity="0.85" />
          </g>
          {/* Floating spirit wisps */}
          <circle cx="290" cy="215" r="8" fill="#C8CDD3" opacity="0.4" />
          <circle cx="910" cy="220" r="6" fill="#C8CDD3" opacity="0.4" />
          <circle cx="150" cy="445" r="10" fill="#C8CDD3" opacity="0.25" />
          <circle cx="1055" cy="435" r="9" fill="#C8CDD3" opacity="0.25" />
        </svg>
      );

    case "kalong":
      return (
        <svg width="1200" height="660" viewBox="0 0 1200 660" fill="none">
          {/* Crescent moon on top-left */}
          <path
            d="M235 205 C190 205 155 242 155 288 C155 334 192 370 238 370 C264 370 288 358 303 338 C288 342 273 340 258 332 C224 314 210 272 228 238 C233 226 242 214 252 206 C246 205 241 205 235 205 Z"
            fill="#E0B45A"
            opacity="0.92"
          />
          {/* Twinkling stars */}
          <path d="M335 225 L341 241 L357 247 L341 253 L335 269 L329 253 L313 247 L329 241 Z" fill="#FAF3EA" opacity="0.85" />
          <path d="M980 200 L987 218 L1005 225 L987 232 L980 250 L973 232 L955 225 L973 218 Z" fill="#E0B45A" opacity="0.9" />
          <circle cx="880" cy="255" r="5" fill="#FAF3EA" opacity="0.7" />
          <circle cx="1045" cy="295" r="4" fill="#FAF3EA" opacity="0.6" />
          <circle cx="145" cy="410" r="4" fill="#FAF3EA" opacity="0.55" />
          {/* Bat silhouettes on right */}
          <path
            d="M890 365 C908 338 938 336 954 358 C960 350 968 350 974 358 C990 336 1020 338 1038 365 C1018 362 1004 370 996 382 C986 372 976 372 964 384 C952 372 942 372 932 382 C924 370 910 362 890 365 Z"
            fill="#E0B45A"
            opacity="0.78"
          />
          <path
            d="M210 435 C222 418 240 416 250 430 C254 425 260 425 264 430 C274 416 292 418 304 435 C290 433 282 438 277 446 C270 440 264 440 257 448 C250 440 244 440 237 446 C232 438 224 433 210 435 Z"
            fill="#E0B45A"
            opacity="0.5"
          />
        </svg>
      );

    case "anak-pagi":
      return (
        <svg width="1200" height="660" viewBox="0 0 1200 660" fill="none">
          {/* Warm rising sun behind character */}
          <circle cx="600" cy="360" r="230" fill="#F5C76B" opacity="0.1" />
          <circle cx="600" cy="360" r="170" fill="#F5C76B" opacity="0.14" />
          {/* Rising sun icon on left */}
          <circle cx="235" cy="330" r="46" fill="#F5C76B" opacity="0.92" />
          <line x1="235" y1="252" x2="235" y2="270" stroke="#F5C76B" strokeWidth="7" strokeLinecap="round" />
          <line x1="235" y1="390" x2="235" y2="408" stroke="#F5C76B" strokeWidth="7" strokeLinecap="round" />
          <line x1="157" y1="330" x2="175" y2="330" stroke="#F5C76B" strokeWidth="7" strokeLinecap="round" />
          <line x1="295" y1="330" x2="313" y2="330" stroke="#F5C76B" strokeWidth="7" strokeLinecap="round" />
          <line x1="180" y1="275" x2="193" y2="288" stroke="#F5C76B" strokeWidth="7" strokeLinecap="round" />
          <line x1="277" y1="372" x2="290" y2="385" stroke="#F5C76B" strokeWidth="7" strokeLinecap="round" />
          <line x1="290" y1="275" x2="277" y2="288" stroke="#F5C76B" strokeWidth="7" strokeLinecap="round" />
          <line x1="193" y1="372" x2="180" y2="385" stroke="#F5C76B" strokeWidth="7" strokeLinecap="round" />
          {/* Steaming coffee cup on right */}
          <rect x="910" y="325" width="82" height="72" rx="14" fill="#F5C76B" opacity="0.88" />
          <path d="M992 340 C1018 340 1018 380 992 380" stroke="#F5C76B" strokeWidth="8" fill="none" opacity="0.88" />
          <line x1="896" y1="408" x2="1006" y2="408" stroke="#FAF3EA" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
          <path d="M934 308 C930 294 942 288 938 274" stroke="#FAF3EA" strokeWidth="5" strokeLinecap="round" opacity="0.75" />
          <path d="M966 308 C962 294 974 288 970 274" stroke="#FAF3EA" strokeWidth="5" strokeLinecap="round" opacity="0.75" />
        </svg>
      );

    case "kolektor-stiker":
      return (
        <svg width="1200" height="660" viewBox="0 0 1200 660" fill="none">
          {/* Die-cut star sticker left */}
          <g transform="translate(170 235) rotate(-12)">
            <rect x="0" y="0" width="112" height="112" rx="28" fill="#FAF3EA" opacity="0.92" />
            <rect x="8" y="8" width="96" height="96" rx="22" fill="#E59866" />
            <path d="M56 24 L65 45 L88 47 L70 62 L76 84 L56 72 L36 84 L42 62 L24 47 L47 45 Z" fill="#FAF3EA" />
          </g>
          {/* Die-cut smiley sticker right */}
          <g transform="translate(915 245) rotate(11)">
            <circle cx="58" cy="58" r="56" fill="#FAF3EA" opacity="0.92" />
            <circle cx="58" cy="58" r="48" fill="#E0B45A" />
            <circle cx="42" cy="48" r="6" fill="#230b16" />
            <circle cx="74" cy="48" r="6" fill="#230b16" />
            <path d="M38 66 C44 80 72 80 78 66" stroke="#230b16" strokeWidth="6" strokeLinecap="round" fill="none" />
          </g>
          {/* Mini heart sticker bottom-left */}
          <g transform="translate(235 415) rotate(10)">
            <circle cx="34" cy="34" r="34" fill="#FAF3EA" opacity="0.88" />
            <circle cx="34" cy="34" r="28" fill="#E07A8C" />
            <path d="M34 48 C22 39 18 31 22 25 C26 20 32 22 34 27 C36 22 42 20 46 25 C50 31 46 39 34 48 Z" fill="#FAF3EA" />
          </g>
          {/* Mini sparkle sticker bottom-right */}
          <g transform="translate(875 415) rotate(-10)">
            <rect x="0" y="0" width="68" height="68" rx="18" fill="#FAF3EA" opacity="0.88" />
            <rect x="6" y="6" width="56" height="56" rx="14" fill="#7CC99A" />
            <path d="M34 15 L39 29 L53 34 L39 39 L34 53 L29 39 L15 34 L29 29 Z" fill="#FAF3EA" />
          </g>
        </svg>
      );

    case "tukang-pap":
      return (
        <svg width="1200" height="660" viewBox="0 0 1200 660" fill="none">
          {/* Camera viewfinder corner brackets */}
          <path d="M88 150 L88 92 L146 92" stroke="#FAF3EA" strokeWidth="6" strokeLinecap="round" opacity="0.55" />
          <path d="M1112 150 L1112 92 L1054 92" stroke="#FAF3EA" strokeWidth="6" strokeLinecap="round" opacity="0.55" />
          <path d="M88 510 L88 568 L146 568" stroke="#FAF3EA" strokeWidth="6" strokeLinecap="round" opacity="0.55" />
          <path d="M1112 510 L1112 568 L1054 568" stroke="#FAF3EA" strokeWidth="6" strokeLinecap="round" opacity="0.55" />
          {/* REC indicator dot */}
          <circle cx="152" cy="145" r="8" fill="#E07A8C" />
          {/* Camera icon right */}
          <g transform="translate(895 295)">
            <rect x="0" y="20" width="124" height="86" rx="18" fill="#E07A8C" opacity="0.88" />
            <path d="M34 20 L46 4 L78 4 L90 20 Z" fill="#E07A8C" opacity="0.88" />
            <circle cx="62" cy="63" r="24" fill="#200914" />
            <circle cx="62" cy="63" r="14" stroke="#FAF3EA" strokeWidth="4" />
            <circle cx="100" cy="38" r="6" fill="#FAF3EA" />
          </g>
          {/* Flash burst left */}
          <path d="M235 265 L247 305 L287 317 L247 329 L235 369 L223 329 L183 317 L223 305 Z" fill="#FAF3EA" opacity="0.85" />
          <circle cx="235" cy="317" r="62" stroke="#E07A8C" strokeWidth="3" strokeDasharray="8 10" opacity="0.5" />
        </svg>
      );

    case "pejuang-deadline":
      return (
        <svg width="1200" height="660" viewBox="0 0 1200 660" fill="none">
          {/* Speed rush lines */}
          <line x1="90" y1="240" x2="290" y2="240" stroke="#E89B6C" strokeWidth="5" strokeLinecap="round" opacity="0.35" />
          <line x1="130" y1="275" x2="320" y2="275" stroke="#E89B6C" strokeWidth="4" strokeLinecap="round" opacity="0.25" />
          <line x1="880" y1="245" x2="1080" y2="245" stroke="#E89B6C" strokeWidth="5" strokeLinecap="round" opacity="0.35" />
          <line x1="910" y1="435" x2="1075" y2="435" stroke="#E89B6C" strokeWidth="4" strokeLinecap="round" opacity="0.25" />
          {/* Alarm clock on right */}
          <g transform="translate(895 275)">
            <circle cx="58" cy="66" r="50" stroke="#E89B6C" strokeWidth="8" fill="#250c09" />
            <line x1="58" y1="66" x2="58" y2="38" stroke="#FAF3EA" strokeWidth="6" strokeLinecap="round" />
            <line x1="58" y1="66" x2="82" y2="66" stroke="#E89B6C" strokeWidth="6" strokeLinecap="round" />
            <circle cx="24" cy="22" r="14" fill="#E89B6C" opacity="0.9" />
            <circle cx="92" cy="22" r="14" fill="#E89B6C" opacity="0.9" />
            <line x1="28" y1="112" x2="18" y2="128" stroke="#E89B6C" strokeWidth="7" strokeLinecap="round" />
            <line x1="88" y1="112" x2="98" y2="128" stroke="#E89B6C" strokeWidth="7" strokeLinecap="round" />
          </g>
          {/* Lightning bolt on left */}
          <path
            d="M250 265 L198 345 L236 345 L218 422 L280 332 L242 332 Z"
            fill="#E89B6C"
            opacity="0.9"
          />
        </svg>
      );

    case "warga-teladan":
      return (
        <svg width="1200" height="660" viewBox="0 0 1200 660" fill="none">
          {/* Soft emerald halo */}
          <circle cx="600" cy="340" r="220" fill="#7CC99A" opacity="0.09" />
          {/* Ribbon medal on right */}
          <g transform="translate(910 275)">
            <path d="M32 82 L18 140 L44 126 L56 144 L66 86 Z" fill="#5aa878" opacity="0.85" />
            <path d="M76 82 L90 140 L64 126 L52 144 L42 86 Z" fill="#7CC99A" opacity="0.9" />
            <circle cx="54" cy="54" r="44" fill="#7CC99A" />
            <circle cx="54" cy="54" r="32" stroke="#FAF3EA" strokeWidth="4" fill="none" />
            <path d="M40 55 L50 65 L70 44" stroke="#0b1e17" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          {/* Checkmark shield on left */}
          <g transform="translate(185 280)">
            <path
              d="M52 0 L104 20 L104 64 C104 98 80 122 52 134 C24 122 0 98 0 64 L0 20 Z"
              fill="#7CC99A"
              fillOpacity="0.22"
              stroke="#7CC99A"
              strokeWidth="6"
            />
            <path d="M32 66 L46 80 L74 50" stroke="#FAF3EA" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          {/* Sparkles */}
          <path d="M335 235 L341 251 L357 257 L341 263 L335 279 L329 263 L313 257 L329 251 Z" fill="#7CC99A" opacity="0.8" />
          <path d="M865 235 L871 251 L887 257 L871 263 L865 279 L859 263 L843 257 L859 251 Z" fill="#FAF3EA" opacity="0.7" />
        </svg>
      );

    case "warga-santai":
      return (
        <svg width="1200" height="660" viewBox="0 0 1200 660" fill="none">
          {/* Floating soft clouds */}
          <g transform="translate(135 275)" opacity="0.78">
            <circle cx="48" cy="48" r="32" fill="#9EC5D6" opacity="0.32" />
            <circle cx="88" cy="36" r="40" fill="#9EC5D6" opacity="0.32" />
            <circle cx="132" cy="50" r="30" fill="#9EC5D6" opacity="0.32" />
            <rect x="44" y="48" width="90" height="32" rx="16" fill="#9EC5D6" opacity="0.32" />
          </g>
          <g transform="translate(890 315)" opacity="0.78">
            <circle cx="42" cy="42" r="28" fill="#9EC5D6" opacity="0.28" />
            <circle cx="78" cy="32" r="34" fill="#9EC5D6" opacity="0.28" />
            <circle cx="114" cy="44" r="26" fill="#9EC5D6" opacity="0.28" />
            <rect x="40" y="42" width="76" height="28" rx="14" fill="#9EC5D6" opacity="0.28" />
          </g>
          {/* Music notes floating */}
          <g transform="translate(945 210)">
            <line x1="22" y1="54" x2="22" y2="12" stroke="#9EC5D6" strokeWidth="6" strokeLinecap="round" />
            <line x1="62" y1="46" x2="62" y2="4" stroke="#9EC5D6" strokeWidth="6" strokeLinecap="round" />
            <line x1="22" y1="12" x2="62" y2="4" stroke="#9EC5D6" strokeWidth="8" strokeLinecap="round" />
            <ellipse cx="14" cy="56" rx="12" ry="9" fill="#FAF3EA" opacity="0.9" />
            <ellipse cx="54" cy="48" rx="12" ry="9" fill="#FAF3EA" opacity="0.9" />
          </g>
          {/* Chill wave lines */}
          <path d="M165 425 Q205 405 245 425 T325 425" stroke="#9EC5D6" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.55" />
          <path d="M875 440 Q915 420 955 440 T1035 440" stroke="#9EC5D6" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.55" />
        </svg>
      );
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const scopeHash = searchParams.get("scope")?.trim() || null;
  const userHash = searchParams.get("user")?.trim() || null;
  const title = (searchParams.get("title")?.trim() || "Warga Teladan").slice(0, 40);
  const badgeKey = resolveBadgeKey(searchParams.get("key"), title);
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
          backgroundImage: BADGE_BG_GRADIENTS[badgeKey],
          color: "#faf3ea",
          fontFamily: "Fraunces",
          position: "relative",
        }}
      >
        {/* Per-badge custom SVG illustration layer */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "1200px",
            height: "660px",
            display: "flex",
          }}
        >
          {renderBadgeScene(badgeKey)}
        </div>

        {/* Top title: Julukan only (no date subtitle) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            position: "relative",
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
            position: "relative",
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
