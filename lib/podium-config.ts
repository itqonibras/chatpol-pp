export type PodiumFontFamily = "Fraunces" | "Plus Jakarta Sans";
export type PodiumDebugLayer =
  | "all"
  | "none"
  | "header"
  | "crown"
  | "avatar"
  | "hands"
  | "feet"
  | "pedestal";

export type PodiumLayoutConfig = {
  // Canvas
  width: number;
  height: number;
  paddingTop: number;
  paddingX: number;
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  // Visibility (On/Off per component)
  showTitle: boolean;
  showSubtitle: boolean;
  showCrown: boolean;
  showHands: boolean;
  showFeet: boolean;
  showRank: boolean;
  showName: boolean;
  showCount: boolean;
  // Header
  titleText: string;
  titleSize: number;
  titleWeight: 400 | 700;
  titleFont: PodiumFontFamily;
  subtitleSize: number;
  subtitleWeight: 400 | 700;
  subtitleFont: PodiumFontFamily;
  subtitleGap: number;
  headerOffsetX: number;
  headerOffsetY: number;
  // Mascot (relative scale + position offsets)
  mascot1Scale: number;
  mascotOtherScale: number;
  mascotOffsetY: number;
  crownOffsetX: number;
  crownOffsetY: number;
  handsOffsetX: number;
  handsOffsetY: number;
  feetOffsetY: number;
  // Podium
  slotWidth: number;
  slotGap: number;
  pedestal1Height: number;
  pedestal2Height: number;
  pedestal3Height: number;
  pedestalRadius: number;
  pedestalPaddingY: number;
  podiumOffsetX: number;
  podiumOffsetY: number;
  // Pedestal Typography
  rankSize: number;
  rankWeight: 400 | 700;
  rankFont: PodiumFontFamily;
  rankOffsetY: number;
  nameSize: number;
  nameWeight: 400 | 700;
  nameFont: PodiumFontFamily;
  countSize: number;
  countWeight: 400 | 700;
  nameGroupOffsetY: number;
};

export const DEFAULT_PODIUM_CONFIG: PodiumLayoutConfig = {
  width: 1200,
  height: 660,
  paddingTop: 44,
  paddingX: 72,
  bgTop: "#3a0d19",
  bgMid: "#1d070e",
  bgBottom: "#0c0406",
  showTitle: true,
  showSubtitle: true,
  showCrown: true,
  showHands: true,
  showFeet: true,
  showRank: false,
  showName: true,
  showCount: true,
  titleText: "Panggung Juara!",
  titleSize: 68,
  titleWeight: 700,
  titleFont: "Fraunces",
  subtitleSize: 26,
  subtitleWeight: 400,
  subtitleFont: "Plus Jakarta Sans",
  subtitleGap: 11,
  headerOffsetX: 0,
  headerOffsetY: 0,
  mascot1Scale: 180,
  mascotOtherScale: 180,
  mascotOffsetY: 0,
  crownOffsetX: 0,
  crownOffsetY: 0,
  handsOffsetX: 0,
  handsOffsetY: 0,
  feetOffsetY: 0,
  slotWidth: 267,
  slotGap: 96,
  pedestal1Height: 160,
  pedestal2Height: 126,
  pedestal3Height: 109,
  pedestalRadius: 14,
  pedestalPaddingY: 23,
  podiumOffsetX: 0,
  podiumOffsetY: 0,
  rankSize: 33,
  rankWeight: 700,
  rankFont: "Fraunces",
  rankOffsetY: -10,
  nameSize: 34,
  nameWeight: 700,
  nameFont: "Plus Jakarta Sans",
  countSize: 18,
  countWeight: 400,
  nameGroupOffsetY: 0,
};

function numParam(
  params: URLSearchParams,
  key: keyof PodiumLayoutConfig,
  fallback: number,
  min: number,
  max: number,
) {
  const raw = params.get(key);
  if (raw === null) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.round(parsed)));
}

function boolParam(
  params: URLSearchParams,
  key: keyof PodiumLayoutConfig,
  fallback: boolean,
) {
  const raw = params.get(key);
  if (raw === "1" || raw === "true") return true;
  if (raw === "0" || raw === "false") return false;
  return fallback;
}

function weightParam(
  params: URLSearchParams,
  key: keyof PodiumLayoutConfig,
  fallback: 400 | 700,
): 400 | 700 {
  const raw = params.get(key);
  return raw === "400" ? 400 : raw === "700" ? 700 : fallback;
}

function fontParam(
  params: URLSearchParams,
  key: keyof PodiumLayoutConfig,
  fallback: PodiumFontFamily,
): PodiumFontFamily {
  const raw = params.get(key);
  return raw === "Fraunces" || raw === "Plus Jakarta Sans" ? raw : fallback;
}

function hexParam(
  params: URLSearchParams,
  key: keyof PodiumLayoutConfig,
  fallback: string,
) {
  const raw = params.get(key)?.trim();
  return raw && /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : fallback;
}

export function parsePodiumConfig(params: URLSearchParams): PodiumLayoutConfig {
  const d = DEFAULT_PODIUM_CONFIG;
  return {
    width: numParam(params, "width", d.width, 600, 1600),
    height: numParam(params, "height", d.height, 400, 1200),
    paddingTop: numParam(params, "paddingTop", d.paddingTop, 0, 160),
    paddingX: numParam(params, "paddingX", d.paddingX, 0, 200),
    bgTop: hexParam(params, "bgTop", d.bgTop),
    bgMid: hexParam(params, "bgMid", d.bgMid),
    bgBottom: hexParam(params, "bgBottom", d.bgBottom),
    showTitle: boolParam(params, "showTitle", d.showTitle),
    showSubtitle: boolParam(params, "showSubtitle", d.showSubtitle),
    showCrown: boolParam(params, "showCrown", d.showCrown),
    showHands: boolParam(params, "showHands", d.showHands),
    showFeet: boolParam(params, "showFeet", d.showFeet),
    showRank: boolParam(params, "showRank", d.showRank),
    showName: boolParam(params, "showName", d.showName),
    showCount: boolParam(params, "showCount", d.showCount),
    titleText: (params.get("titleText")?.trim() || d.titleText).slice(0, 60),
    titleSize: numParam(params, "titleSize", d.titleSize, 16, 96),
    titleWeight: weightParam(params, "titleWeight", d.titleWeight),
    titleFont: fontParam(params, "titleFont", d.titleFont),
    subtitleSize: numParam(params, "subtitleSize", d.subtitleSize, 12, 48),
    subtitleWeight: weightParam(params, "subtitleWeight", d.subtitleWeight),
    subtitleFont: fontParam(params, "subtitleFont", d.subtitleFont),
    subtitleGap: numParam(params, "subtitleGap", d.subtitleGap, 0, 40),
    headerOffsetX: numParam(params, "headerOffsetX", d.headerOffsetX, -300, 300),
    headerOffsetY: numParam(params, "headerOffsetY", d.headerOffsetY, -100, 200),
    mascot1Scale: numParam(params, "mascot1Scale", d.mascot1Scale, 50, 180),
    mascotOtherScale: numParam(params, "mascotOtherScale", d.mascotOtherScale, 50, 180),
    mascotOffsetY: numParam(params, "mascotOffsetY", d.mascotOffsetY, -80, 80),
    crownOffsetX: numParam(params, "crownOffsetX", d.crownOffsetX, -60, 60),
    crownOffsetY: numParam(params, "crownOffsetY", d.crownOffsetY, -40, 40),
    handsOffsetX: numParam(params, "handsOffsetX", d.handsOffsetX, -30, 30),
    handsOffsetY: numParam(params, "handsOffsetY", d.handsOffsetY, -40, 40),
    feetOffsetY: numParam(params, "feetOffsetY", d.feetOffsetY, -30, 30),
    slotWidth: numParam(params, "slotWidth", d.slotWidth, 160, 380),
    slotGap: numParam(params, "slotGap", d.slotGap, 0, 120),
    pedestal1Height: numParam(params, "pedestal1Height", d.pedestal1Height, 80, 420),
    pedestal2Height: numParam(params, "pedestal2Height", d.pedestal2Height, 60, 380),
    pedestal3Height: numParam(params, "pedestal3Height", d.pedestal3Height, 60, 340),
    pedestalRadius: numParam(params, "pedestalRadius", d.pedestalRadius, 0, 48),
    pedestalPaddingY: numParam(params, "pedestalPaddingY", d.pedestalPaddingY, 8, 60),
    podiumOffsetX: numParam(params, "podiumOffsetX", d.podiumOffsetX, -200, 200),
    podiumOffsetY: numParam(params, "podiumOffsetY", d.podiumOffsetY, -120, 120),
    rankSize: numParam(params, "rankSize", d.rankSize, 16, 72),
    rankWeight: weightParam(params, "rankWeight", d.rankWeight),
    rankFont: fontParam(params, "rankFont", d.rankFont),
    rankOffsetY: numParam(params, "rankOffsetY", d.rankOffsetY, -40, 40),
    nameSize: numParam(params, "nameSize", d.nameSize, 14, 52),
    nameWeight: weightParam(params, "nameWeight", d.nameWeight),
    nameFont: fontParam(params, "nameFont", d.nameFont),
    countSize: numParam(params, "countSize", d.countSize, 12, 40),
    countWeight: weightParam(params, "countWeight", d.countWeight),
    nameGroupOffsetY: numParam(params, "nameGroupOffsetY", d.nameGroupOffsetY, -40, 40),
  };
}

export function podiumConfigToQuery(
  config: PodiumLayoutConfig,
  debugLayer: PodiumDebugLayer,
) {
  const params = new URLSearchParams({ demo: "1" });
  if (debugLayer !== "none") params.set("debug", debugLayer);
  for (const key of Object.keys(DEFAULT_PODIUM_CONFIG) as Array<keyof PodiumLayoutConfig>) {
    if (config[key] !== DEFAULT_PODIUM_CONFIG[key]) {
      const value = config[key];
      params.set(key, typeof value === "boolean" ? (value ? "1" : "0") : String(value));
    }
  }
  return params.toString();
}
