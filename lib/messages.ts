import { signDashboardToken } from "@/lib/access-token";
import type { UserBadge } from "@/lib/badges";
import {
  complianceTotals,
  type ComplianceSnapshot,
  type MemberCompliance,
} from "@/lib/compliance";
import type { GroupSettings } from "@/lib/group-settings";
import type { LineOutboundMessage } from "@/lib/line";
import type { RepeatViolator, SpinResultItem, ViolationRecord } from "@/lib/violations";
import {
  formatDataTimestamp,
  formatPeriod,
  remainingLabel,
  WEEKLY_MINIMUM,
} from "@/lib/weekly";

const HEADER = "[🚨 CHATPOL PP]";

function dashboardUrl() {
  return process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "") || null;
}

export function signedDashboardUrl(scopeHash: string, path = "/") {
  const base = dashboardUrl();
  if (!base || !base.startsWith("https://")) return null;
  const token = signDashboardToken(scopeHash);
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalizedPath}?t=${encodeURIComponent(token)}`;
}

function registryLine(snapshot: ComplianceSnapshot) {
  if (snapshot.registryComplete) return null;

  const known = snapshot.members.length;
  const reported = snapshot.reportedMemberCount;

  return `- Baru ${known}${
    reported == null ? "" : ` dari ${reported}`
  } anggota terdata di grup.`;
}

function notesSection(lines: Array<string | null>) {
  const valid = lines.filter((line): line is string => Boolean(line));
  if (!valid.length) return "";
  return `\n\nCatatan:\n${valid.join("\n")}`;
}

function detailSection() {
  const url = dashboardUrl();
  return url ? `\n\nDetail: ${url}` : "";
}

function safeNumberedLines(members: MemberCompliance[]) {
  if (!members.length) return "Belum ada";
  return members
    .map((member, index) => `${index + 1}. ${member.name} (${member.count})`)
    .join("\n");
}

function mostAndLeast(snapshot: ComplianceSnapshot) {
  const most = snapshot.members[0];

  const least = [...snapshot.members].sort(
    (a, b) => a.count - b.count || a.name.localeCompare(b.name),
  )[0];

  return {
    most: most ? `${most.name} (${most.count})` : "Belum ada data",
    least: least ? `${least.name} (${least.count})` : "Belum ada data",
  };
}

/**
 * Presentation-only classification.
 *
 * Ini sengaja mengabaikan eligibility agar periode observasi tetap
 * terlihat seperti periode normal.
 *
 * Enforcement sebenarnya tetap menggunakan complianceTotals()
 * di domain/business logic dan weekly report.
 */
function visualCompliance(snapshot: ComplianceSnapshot) {
  const min = snapshot.weeklyMinimum ?? WEEKLY_MINIMUM;
  const safe = snapshot.members.filter((member) => member.count >= min);
  const pending = snapshot.members.filter((member) => member.count < min);

  return { safe, pending, min };
}

export function chatpolMessage(
  snapshot: ComplianceSnapshot,
  now = new Date(),
) {
  const visual = visualCompliance(snapshot);

  const pending = visual.pending.length
    ? visual.pending
        .map((member) => `${member.name} (${member.count}/${WEEKLY_MINIMUM})`)
        .join("\n")
    : "Semua aman";

  const leaders = mostAndLeast(snapshot);
  const observationLine = snapshot.enforced
    ? null
    : "- Masih masa observasi (mulai di tengah minggu), belum ada penindakan.";

  const url = dashboardUrl();
  const footerLines = [
    ...(url ? ["Detail:", url] : []),
    "Update:",
    formatDataTimestamp(snapshot.lastDataAt ?? now),
  ];

  return (
    [
      HEADER,
      formatPeriod(snapshot.period),
      "",
      "Aman:",
      safeNumberedLines(visual.safe),
      "",
      "Belum aman:",
      pending,
      "",
      "Teraktif:",
      leaders.most,
      "Tersepi:",
      leaders.least,
    ].join("\n") +
    notesSection([observationLine, registryLine(snapshot)]) +
    `\n\n${footerLines.join("\n")}`
  );
}

export function personalMessage(
  snapshot: ComplianceSnapshot,
  userHash: string,
) {
  const member = snapshot.members.find((item) => item.userHash === userHash);

  if (!member) {
    return [
      HEADER,
      "",
      "Data anggota belum ditemukan.",
      "Kirim satu bubble lalu coba lagi.",
    ].join("\n");
  }

  const status = member.count >= WEEKLY_MINIMUM ? "Aman." : "Belum aman.";

  return [
    HEADER,
    "",
    "Nama:",
    `${member.name} (${member.count}/${WEEKLY_MINIMUM})`,
    "Status:",
    status,
  ].join("\n");
}

export function rankMessage(
  snapshot: ComplianceSnapshot,
  now = new Date(),
) {
  const ranking = snapshot.members.length
    ? snapshot.members.map(
        (member, index) => `${index + 1}. ${member.name}: ${member.count}`,
      )
    : ["Belum ada aktivitas tercatat minggu ini."];

  return [
    "[🚨 CHATPOL PP Ranking]",
    formatPeriod(snapshot.period),
    "",
    ...ranking,
    "",
    "Update:",
    formatDataTimestamp(snapshot.lastDataAt ?? now),
  ].join("\n");
}

export function helpMessage() {
  return [
    "[🚨 CHATPOL PP Help]",
    "",
    "!chatpol:",
    "Cek status grup minggu ini",
    "!saya:",
    "Cek jumlah bubble kamu",
    "!rank:",
    "Lihat urutan keaktifan grup",
    "!help:",
    "Daftar perintah ini",
    "",
    "Aturan:",
    `minimal ${WEEKLY_MINIMUM} bubble/minggu (Senin 00:00 - Minggu 23:59 WIB).`,
  ].join("\n");
}

export function weeklyReportMessage(snapshot: ComplianceSnapshot) {
  /**
   * IMPORTANT:
   *
   * Weekly report tetap memakai complianceTotals(), bukan visualCompliance().
   * Jadi eligibility/enforcement observation period tetap mengikuti
   * business logic existing.
   */
  const totals = complianceTotals(snapshot);
  const violators = totals.pending;
  const most = snapshot.members[0];

  const mostActive = most
    ? `${most.name} (${most.count}/${WEEKLY_MINIMUM})`
    : "Belum ada data";

  const violatorLines = violators.length
    ? violators.map(
        (member, index) =>
          `${index + 1}. ${member.name} (${member.count}/${WEEKLY_MINIMUM})`,
      )
    : ["Tidak ada (semua aman)."];

  return (
    [
      "[🚨 CHATPOL PP Report]",
      formatPeriod(snapshot.period),
      "",
      "Paling Aktif:",
      mostActive,
      "",
      "Pelanggar:",
      ...violatorLines,
    ].join("\n") +
    notesSection([registryLine(snapshot)]) +
    detailSection()
  );
}

export function podiumImageUrl(snapshot: ComplianceSnapshot, cacheBust?: string) {
  const base = dashboardUrl();
  if (!base || !base.startsWith("https://")) return null;
  const params = new URLSearchParams({
    scope: snapshot.scopeHash,
    week: snapshot.period.key,
  });
  if (cacheBust) params.set("t", cacheBust);
  return `${base}/api/og/podium?${params.toString()}`;
}

export function badgeImageUrl(
  scopeHash: string,
  userHash: string,
  name: string,
  badge: UserBadge,
  cacheBust?: string,
) {
  const base = dashboardUrl();
  if (!base || !base.startsWith("https://")) return null;
  const params = new URLSearchParams({
    scope: scopeHash,
    user: userHash,
    name,
    key: badge.key,
    title: badge.title,
    accent: badge.accentColor,
    bg: badge.pedestalBg,
  });
  if (cacheBust) params.set("t", cacheBust);
  return `${base}/api/og/badge?${params.toString()}`;
}

function flexSection(label: string, text: string, bold = false, margin: "md" | "lg" = "md") {
  return {
    type: "box",
    layout: "vertical",
    margin,
    spacing: "xs",
    contents: [
      { type: "text", text: label, size: "sm", color: "#cbb4b9" },
      {
        type: "text",
        text,
        size: "sm",
        ...(bold ? { weight: "bold" } : {}),
        color: "#faf3ea",
        wrap: true,
      },
    ],
  };
}

function buildFlexCard({
  eyebrow,
  title,
  altText,
  bodyContents,
  heroUrl,
  postbackAction,
  detailUrl,
  buttonLabel = "Lihat Detail",
  size = "mega",
}: {
  eyebrow: string;
  title?: string;
  altText: string;
  bodyContents: Array<Record<string, unknown>>;
  heroUrl?: string | null;
  postbackAction?: { label: string; data: string } | null;
  detailUrl?: string | null;
  buttonLabel?: string;
  size?: "kilo" | "mega";
}): LineOutboundMessage {
  const headerContents: Array<Record<string, unknown>> = [
    {
      type: "text",
      text: eyebrow,
      size: "sm",
      weight: "bold",
      color: "#e0b45a",
    },
  ];
  if (title) {
    headerContents.push({
      type: "text",
      text: title,
      size: "sm",
      weight: "bold",
      color: "#faf3ea",
      margin: "xs",
    });
  }

  const innerContents: Array<Record<string, unknown>> = [
    ...headerContents,
    ...bodyContents,
  ];

  if (postbackAction) {
    innerContents.push({
      type: "box",
      layout: "vertical",
      margin: "lg",
      backgroundColor: "#4a1824",
      cornerRadius: "8px",
      paddingAll: "10px",
      action: {
        type: "postback",
        label: postbackAction.label,
        data: postbackAction.data,
      },
      contents: [
        {
          type: "text",
          text: postbackAction.label,
          size: "sm",
          weight: "bold",
          color: "#faf3ea",
          align: "center",
        },
      ],
    });
  }

  if (detailUrl && detailUrl.startsWith("https://")) {
    innerContents.push({
      type: "box",
      layout: "vertical",
      margin: postbackAction ? "sm" : "lg",
      backgroundColor: "#e0b45a",
      cornerRadius: "8px",
      paddingAll: "10px",
      action: {
        type: "uri",
        label: buttonLabel,
        uri: detailUrl,
      },
      contents: [
        {
          type: "text",
          text: buttonLabel,
          size: "sm",
          weight: "bold",
          color: "#15070b",
          align: "center",
        },
      ],
    });
  }

  // Single unified body container avoids LINE's 1px light seam between hero/body/footer blocks.
  const rootContents: Array<Record<string, unknown>> = [];
  if (heroUrl) {
    rootContents.push({
      type: "image",
      url: heroUrl,
      size: "full",
      aspectRatio: "20:11",
      aspectMode: "cover",
    });
  }
  rootContents.push({
    type: "box",
    layout: "vertical",
    paddingAll: "18px",
    contents: innerContents,
  });

  const bubble: Record<string, unknown> = {
    type: "bubble",
    size,
    body: {
      type: "box",
      layout: "vertical",
      backgroundColor: "#15070b",
      paddingAll: "0px",
      contents: rootContents,
    },
  };

  return { type: "flex", altText, contents: bubble };
}

export function chatpolFlexMessage(
  snapshot: ComplianceSnapshot,
  now = new Date(),
): LineOutboundMessage {
  const visual = visualCompliance(snapshot);
  const min = visual.min;
  const pending = visual.pending.length
    ? visual.pending
        .map((member) => `${member.name} (${member.count}/${min})`)
        .join("\n")
    : "Semua aman";
  const leaders = mostAndLeast(snapshot);
  const notes = [
    snapshot.complianceEnabled === false
      ? "- Batas minimal pesan sedang nonaktif (mode leaderboard)."
      : snapshot.enforced
        ? null
        : "- Masih masa observasi (mulai di tengah minggu), belum ada penindakan.",
    registryLine(snapshot),
  ].filter((line): line is string => Boolean(line));

  const bodyContents: Array<Record<string, unknown>> =
    snapshot.complianceEnabled === false
      ? [
          flexSection("Teraktif", leaders.most, true, "lg"),
          flexSection("Tersepi", leaders.least),
        ]
      : [
          flexSection("Aman", safeNumberedLines(visual.safe), false, "lg"),
          flexSection("Belum aman", pending),
          flexSection("Teraktif", leaders.most, true),
          flexSection("Tersepi", leaders.least),
        ];

  if (notes.length) {
    bodyContents.push(flexSection("Catatan", notes.join("\n")));
  }

  bodyContents.push({
    type: "text",
    text: `Update: ${formatDataTimestamp(snapshot.lastDataAt ?? now)}`,
    size: "sm",
    color: "#cbb4b9",
    margin: "lg",
  });

  return buildFlexCard({
    eyebrow: "CHATPOL PP",
    title: formatPeriod(snapshot.period),
    altText: `CHATPOL PP (${formatPeriod(snapshot.period)})`,
    bodyContents,
    detailUrl: signedDashboardUrl(snapshot.scopeHash),
  });
}

export function personalFlexMessage(
  snapshot: ComplianceSnapshot,
  userHash: string,
  badge?: UserBadge,
  cacheBust?: string,
  pendingPunishment?: string | null,
  safeStreak?: number | null,
): LineOutboundMessage {
  const memberIndex = snapshot.members.findIndex((item) => item.userHash === userHash);
  const member = memberIndex >= 0 ? snapshot.members[memberIndex] : undefined;
  const min = snapshot.weeklyMinimum ?? WEEKLY_MINIMUM;

  if (!member) {
    return buildFlexCard({
      eyebrow: "CHATPOL PP",
      altText: "CHATPOL PP: Data anggota belum ditemukan.",
      size: "kilo",
      bodyContents: [
        {
          type: "text",
          text: "Data anggota belum ditemukan.\nKirim satu bubble lalu coba lagi.",
          size: "sm",
          color: "#faf3ea",
          wrap: true,
          margin: "md",
        },
      ],
    });
  }

  const isSafe = snapshot.complianceEnabled === false || member.count >= min;
  const heroUrl = badge
    ? badgeImageUrl(snapshot.scopeHash, userHash, member.name, badge, cacheBust)
    : null;

  const bodyContents: Array<Record<string, unknown>> = [];

  if (badge?.reason) {
    bodyContents.push({
      type: "text",
      text: badge.reason,
      size: "sm",
      color: "#cbb4b9",
      wrap: true,
      margin: "sm",
    });
  }

  const metricCols: Array<Record<string, unknown>> = [
    {
      type: "box",
      layout: "vertical",
      flex: 1,
      contents: [
        { type: "text", text: "Status", size: "sm", color: "#cbb4b9" },
        {
          type: "text",
          text:
            snapshot.complianceEnabled === false
              ? "Bebas"
              : isSafe
                ? "Aman"
                : "Belum",
          size: "sm",
          weight: "bold",
          color: isSafe ? "#7cc99a" : "#e89b6c",
        },
      ],
    },
    {
      type: "box",
      layout: "vertical",
      flex: 1,
      contents: [
        { type: "text", text: "Peringkat", size: "sm", color: "#cbb4b9" },
        {
          type: "text",
          text: `#${memberIndex + 1}/${snapshot.members.length}`,
          size: "sm",
          weight: "bold",
          color: "#faf3ea",
        },
      ],
    },
  ];

  if (snapshot.complianceEnabled !== false && typeof safeStreak === "number") {
    metricCols.push({
      type: "box",
      layout: "vertical",
      flex: 1,
      contents: [
        { type: "text", text: "Streak", size: "sm", color: "#cbb4b9" },
        {
          type: "text",
          text: `${safeStreak} mgg`,
          size: "sm",
          weight: "bold",
          color: safeStreak > 0 ? "#e0b45a" : "#cbb4b9",
        },
      ],
    });
  }

  bodyContents.push({
    type: "box",
    layout: "horizontal",
    margin: "md",
    spacing: "sm",
    contents: metricCols,
  });

  if (pendingPunishment) {
    bodyContents.push(
      flexSection("Tunggakan Hukuman", pendingPunishment, false, "md"),
    );
  }

  return buildFlexCard({
    eyebrow: "CHATPOL PP",
    title:
      snapshot.complianceEnabled === false
        ? `${member.name} (${member.count} pesan)`
        : `${member.name} (${member.count}/${min})`,
    altText: `CHATPOL PP: ${member.name} (${member.count}/${min}) - ${isSafe ? "Aman" : "Belum aman"}`,
    heroUrl,
    size: heroUrl ? "mega" : "kilo",
    bodyContents,
  });
}

export function rankFlexMessage(
  snapshot: ComplianceSnapshot,
  now = new Date(),
): LineOutboundMessage {
  const rows: Array<Record<string, unknown>> = snapshot.members.length
    ? snapshot.members.map((member, index) => ({
        type: "box",
        layout: "horizontal",
        margin: index === 0 ? "lg" : "sm",
        contents: [
          {
            type: "text",
            text: `${index + 1}. ${member.name}`,
            size: "sm",
            color: "#faf3ea",
            flex: 5,
            wrap: true,
          },
          {
            type: "text",
            text: String(member.count),
            size: "sm",
            weight: "bold",
            color: index === 0 ? "#e0b45a" : "#faf3ea",
            align: "end",
            flex: 1,
          },
        ],
      }))
    : [
        {
          type: "text",
          text: "Belum ada aktivitas tercatat minggu ini.",
          size: "sm",
          color: "#cbb4b9",
          wrap: true,
          margin: "md",
        },
      ];

  rows.push({
    type: "text",
    text: `Update: ${formatDataTimestamp(snapshot.lastDataAt ?? now)}`,
    size: "sm",
    color: "#cbb4b9",
    margin: "lg",
  });

  return buildFlexCard({
    eyebrow: "CHATPOL PP RANKING",
    title: formatPeriod(snapshot.period),
    altText: `CHATPOL PP Ranking (${formatPeriod(snapshot.period)})`,
    bodyContents: rows,
    detailUrl: signedDashboardUrl(snapshot.scopeHash),
  });
}

export function helpFlexMessage(): LineOutboundMessage {
  const commands: Array<[string, string]> = [
    ["@Chatpol status", "Cek status grup minggu ini"],
    ["@Chatpol saya", "Cek jumlah bubble & julukan kamu"],
    ["@Chatpol rank", "Lihat urutan keaktifan grup"],
    ["@Chatpol hukuman", "Lihat daftar hukuman belum lunas"],
    ["@Chatpol lunas", "Ajukan verifikasi hukuman kamu"],
    ["@Chatpol residivis", "Daftar warga paling sering melanggar"],
    ["@Chatpol setting", "Atur target pesan & daftar hukuman grup"],
    ["@Chatpol help", "Daftar perintah ini"],
  ];

  const bodyContents: Array<Record<string, unknown>> = [
    ...commands.map(([cmd, desc], index) => ({
      type: "box",
      layout: "vertical",
      margin: index === 0 ? "lg" : "sm",
      contents: [
        { type: "text", text: cmd, size: "sm", weight: "bold", color: "#e0b45a" },
        { type: "text", text: desc, size: "sm", color: "#faf3ea", wrap: true },
      ],
    })),
    flexSection(
      "Periode",
      "Senin 00:00 - Minggu 23:59 WIB (target bisa diubah di @Chatpol setting).",
      false,
      "lg",
    ),
  ];

  return buildFlexCard({
    eyebrow: "CHATPOL PP HELP",
    title: "Daftar Perintah",
    altText: "CHATPOL PP Help: @Chatpol status, saya, rank, hukuman, lunas, residivis, setting",
    bodyContents,
  });
}

export function unknownCommandMessage() {
  return "Perintah tidak dikenal. Ketik @Chatpol help untuk melihat daftar perintah.";
}

export function punishmentProcessingMessage(actorName: string) {
  return `${actorName} memutar hukuman, sedang diacak.`;
}

export function punishmentVerdictFlexMessage(
  scopeHash: string,
  periodLabel: string,
  results: SpinResultItem[],
  periodStartIso?: string,
): LineOutboundMessage {
  const bodyContents: Array<Record<string, unknown>> = results.map((item, index) => ({
    type: "box",
    layout: "vertical",
    margin: index === 0 ? "lg" : "md",
    spacing: "xs",
    contents: [
      {
        type: "text",
        text: `${index + 1}. ${item.name}`,
        size: "sm",
        weight: "bold",
        color: "#e0b45a",
        wrap: true,
      },
      {
        type: "text",
        text: item.punishmentText,
        size: "sm",
        color: "#faf3ea",
        wrap: true,
      },
    ],
  }));

  return buildFlexCard({
    eyebrow: "CHATPOL PP VONIS",
    title: `Hasil Hukuman (${periodLabel})`,
    altText: `CHATPOL PP: Hasil hukuman ${periodLabel} sudah keluar.`,
    bodyContents,
    postbackAction: {
      label: "Ajukan Lunas",
      data: periodStartIso
        ? `action=claim_done&period=${encodeURIComponent(periodStartIso)}`
        : "action=claim_done",
    },
    detailUrl: signedDashboardUrl(scopeHash, "/spin"),
    buttonLabel: "Lihat Status Hukuman",
  });
}

export function activePunishmentsFlexMessage(
  scopeHash: string,
  pending: ViolationRecord[],
): LineOutboundMessage {
  const bodyContents: Array<Record<string, unknown>> = pending.length
    ? pending.map((item, index) => ({
        type: "box",
        layout: "vertical",
        margin: index === 0 ? "lg" : "md",
        spacing: "xs",
        contents: [
          {
            type: "text",
            text: `${index + 1}. ${item.name} (${item.periodLabel})`,
            size: "sm",
            weight: "bold",
            color: "#e0b45a",
            wrap: true,
          },
          {
            type: "text",
            text: item.punishmentText ?? "-",
            size: "sm",
            color: "#faf3ea",
            wrap: true,
          },
        ],
      }))
    : [
        flexSection(
          "Status",
          "Tidak ada hukuman yang masih berjalan. Semua lunas.",
          false,
          "lg",
        ),
      ];

  return buildFlexCard({
    eyebrow: "CHATPOL PP HUKUMAN",
    title: "Tunggakan Hukuman",
    altText: pending.length
      ? `CHATPOL PP: ${pending.length} hukuman belum lunas.`
      : "CHATPOL PP: Semua hukuman sudah lunas.",
    bodyContents,
    postbackAction: pending.length
      ? {
          label: "Ajukan Lunas",
          data: "action=claim_done",
        }
      : null,
    detailUrl: signedDashboardUrl(scopeHash, "/spin"),
    buttonLabel: "Lihat Status Hukuman",
  });
}

export function selectPunishmentToClaimFlexMessage(
  violatorName: string,
  pending: ViolationRecord[],
): LineOutboundMessage {
  const bodyContents: Array<Record<string, unknown>> = [
    {
      type: "text",
      text: "Pilih hukuman yang sudah kamu selesaikan:",
      size: "sm",
      color: "#cbb4b9",
      wrap: true,
      margin: "md",
    },
    ...pending.slice(0, 5).map((item, index) => ({
      type: "box",
      layout: "vertical",
      margin: "md",
      spacing: "xs",
      contents: [
        {
          type: "text",
          text: `${index + 1}. ${item.periodLabel}`,
          size: "sm",
          weight: "bold",
          color: "#e0b45a",
          wrap: true,
        },
        {
          type: "text",
          text: item.punishmentText ?? "-",
          size: "sm",
          color: "#faf3ea",
          wrap: true,
        },
        {
          type: "box",
          layout: "vertical",
          margin: "sm",
          backgroundColor: "#4a1824",
          cornerRadius: "8px",
          paddingAll: "8px",
          action: {
            type: "postback",
            label: `Ajukan #${index + 1}`,
            data: `action=claim_done&period=${encodeURIComponent(item.periodStart)}`,
          },
          contents: [
            {
              type: "text",
              text: `Ajukan #${index + 1}`,
              size: "sm",
              weight: "bold",
              color: "#faf3ea",
              align: "center",
            },
          ],
        },
      ],
    })),
  ];

  return buildFlexCard({
    eyebrow: "PILIH HUKUMAN",
    title: `${violatorName} (${pending.length} tunggakan)`,
    altText: `Pilih hukuman yang mau diajukan lunas (${pending.length} tunggakan).`,
    size: "kilo",
    bodyContents,
  });
}

export function verifyPunishmentFlexMessage(
  violatorName: string,
  punishmentText: string,
  periodStartIso: string,
  violatorUserHash: string,
  periodLabel?: string,
): LineOutboundMessage {
  return buildFlexCard({
    eyebrow: "VERIFIKASI HUKUMAN",
    title: `${violatorName} mengajukan lunas`,
    altText: `Verifikasi hukuman ${violatorName}: ${punishmentText}`,
    size: "kilo",
    bodyContents: [
      flexSection(
        periodLabel ? `Hukuman (${periodLabel})` : "Hukuman",
        punishmentText,
        false,
        "md",
      ),
      {
        type: "text",
        text: "Butuh 1 warga lain untuk mengesahkan.",
        size: "sm",
        color: "#cbb4b9",
        wrap: true,
        margin: "md",
      },
    ],
    postbackAction: {
      label: "Sahkan Lunas",
      data: `action=approve_done&period=${encodeURIComponent(periodStartIso)}&target=${encodeURIComponent(violatorUserHash)}`,
    },
  });
}

export function repeatViolatorsFlexMessage(
  scopeHash: string,
  violators: RepeatViolator[],
): LineOutboundMessage {
  const bodyContents: Array<Record<string, unknown>> = violators.length
    ? violators.slice(0, 10).map((item, index) => ({
        type: "box",
        layout: "horizontal",
        margin: index === 0 ? "lg" : "sm",
        contents: [
          {
            type: "text",
            text: `${index + 1}. ${item.name}`,
            size: "sm",
            color: "#faf3ea",
            flex: 4,
            wrap: true,
          },
          {
            type: "text",
            text: `${item.violationCount}x`,
            size: "sm",
            weight: "bold",
            color: index === 0 ? "#e89b6c" : "#faf3ea",
            align: "end",
            flex: 1,
          },
        ],
      }))
    : [
        flexSection(
          "Catatan",
          "Belum ada warga yang tercatat melanggar di grup ini.",
          false,
          "lg",
        ),
      ];

  return buildFlexCard({
    eyebrow: "CHATPOL PP RESIDIVIS",
    title: "Paling Sering Melanggar",
    altText: "CHATPOL PP: Daftar warga paling sering melanggar",
    bodyContents,
    detailUrl: signedDashboardUrl(scopeHash, "/"),
  });
}

export function settingsFlexMessage(
  scopeHash: string,
  settings: GroupSettings,
): LineOutboundMessage {
  const bodyContents: Array<Record<string, unknown>> = [
    flexSection(
      "Batas Minimal Pesan",
      settings.complianceEnabled
        ? `Aktif (${settings.weeklyMinimum} pesan / minggu)`
        : "Nonaktif (mode leaderboard saja)",
      true,
      "lg",
    ),
    flexSection(
      "Sistem Hukuman",
      settings.punishmentEnabled
        ? `Aktif (${settings.punishments.length} pilihan hukuman)`
        : "Nonaktif",
    ),
    flexSection(
      "Laporan Mingguan",
      settings.weeklyReportEnabled ? "Aktif" : "Nonaktif",
    ),
  ];

  return buildFlexCard({
    eyebrow: "CHATPOL PP SETTING",
    title: "Pengaturan Grup",
    altText: "CHATPOL PP: Pengaturan Grup",
    bodyContents,
    detailUrl: signedDashboardUrl(scopeHash, "/settings"),
    buttonLabel: "Buka Pengaturan",
  });
}

export function reminderFlexMessage(
  snapshot: ComplianceSnapshot,
  now = new Date(),
): LineOutboundMessage {
  const pending = complianceTotals(snapshot).pending;
  const min = snapshot.weeklyMinimum ?? WEEKLY_MINIMUM;
  const listText = pending
    .map((member, index) => `${index + 1}. ${member.name} (${member.count}/${min})`)
    .join("\n");

  return buildFlexCard({
    eyebrow: "CHATPOL PP PATROLI",
    title: `Sisa ${remainingLabel(now, snapshot.period.endExclusive)}`,
    altText: `CHATPOL PP: ${pending.length} warga belum memenuhi batas minggu ini.`,
    bodyContents: [
      flexSection("Masih Rawan Sidang", listText, false, "lg"),
    ],
    detailUrl: signedDashboardUrl(snapshot.scopeHash, "/"),
  });
}

export function weeklyReportFlexMessage(
  snapshot: ComplianceSnapshot,
  options?: { cacheBust?: string; alreadySpun?: boolean },
): LineOutboundMessage {
  const min = snapshot.weeklyMinimum ?? WEEKLY_MINIMUM;
  const totals = complianceTotals(snapshot);
  const violators = totals.pending;
  const most = snapshot.members[0];
  const mostActive = most
    ? snapshot.complianceEnabled === false
      ? `${most.name} (${most.count} pesan)`
      : `${most.name} (${most.count}/${min})`
    : "Belum ada data";

  const violatorText =
    snapshot.complianceEnabled === false
      ? "Batas minimal dinonaktifkan (mode leaderboard)."
      : violators.length
        ? violators
            .map(
              (member, index) =>
                `${index + 1}. ${member.name} (${member.count}/${min})`,
            )
            .join("\n")
        : "Tidak ada (semua aman).";

  const note = registryLine(snapshot);
  const bodyContents: Array<Record<string, unknown>> = [
    flexSection("Paling Aktif", mostActive, true, "lg"),
    flexSection("Pelanggar", violatorText),
  ];

  if (note) {
    bodyContents.push({
      type: "text",
      text: note,
      size: "sm",
      color: "#cbb4b9",
      wrap: true,
      margin: "md",
    });
  }

  const canPunish =
    !options?.alreadySpun &&
    snapshot.complianceEnabled !== false &&
    snapshot.punishmentEnabled !== false &&
    violators.length > 0;

  return buildFlexCard({
    eyebrow: "CHATPOL PP REPORT",
    title: formatPeriod(snapshot.period),
    altText: `CHATPOL PP Report (${formatPeriod(snapshot.period)})`,
    bodyContents,
    heroUrl: podiumImageUrl(snapshot, options?.cacheBust),
    postbackAction: canPunish
      ? {
          label: "Berikan Hukuman",
          data: `action=spin&period=${encodeURIComponent(snapshot.period.start.toISOString())}`,
        }
      : null,
    detailUrl: signedDashboardUrl(snapshot.scopeHash),
  });
}
