import { signDashboardToken } from "@/lib/access-token";
import {
  complianceTotals,
  type ComplianceSnapshot,
  type MemberCompliance,
} from "@/lib/compliance";
import type { LineOutboundMessage } from "@/lib/line";
import {
  formatDataTimestamp,
  formatPeriod,
  WEEKLY_MINIMUM,
} from "@/lib/weekly";

const HEADER = "[🚨 CHATPOL PP]";

function dashboardUrl() {
  return process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "") || null;
}

export function signedDashboardUrl(scopeHash: string) {
  const base = dashboardUrl();
  if (!base || !base.startsWith("https://")) return null;
  const token = signDashboardToken(scopeHash);
  return `${base}/?t=${encodeURIComponent(token)}`;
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
  const safe = snapshot.members.filter(
    (member) => member.count >= WEEKLY_MINIMUM,
  );

  const pending = snapshot.members.filter(
    (member) => member.count < WEEKLY_MINIMUM,
  );

  return { safe, pending };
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
  detailUrl,
  size = "mega",
}: {
  eyebrow: string;
  title?: string;
  altText: string;
  bodyContents: Array<Record<string, unknown>>;
  heroUrl?: string | null;
  detailUrl?: string | null;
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

  if (detailUrl && detailUrl.startsWith("https://")) {
    innerContents.push({
      type: "box",
      layout: "vertical",
      margin: "lg",
      backgroundColor: "#e0b45a",
      cornerRadius: "8px",
      paddingAll: "10px",
      action: {
        type: "uri",
        label: "Lihat Detail",
        uri: detailUrl,
      },
      contents: [
        {
          type: "text",
          text: "Lihat Detail",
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
  const pending = visual.pending.length
    ? visual.pending
        .map((member) => `${member.name} (${member.count}/${WEEKLY_MINIMUM})`)
        .join("\n")
    : "Semua aman";
  const leaders = mostAndLeast(snapshot);
  const notes = [
    snapshot.enforced
      ? null
      : "- Masih masa observasi (mulai di tengah minggu), belum ada penindakan.",
    registryLine(snapshot),
  ].filter((line): line is string => Boolean(line));

  const bodyContents: Array<Record<string, unknown>> = [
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
): LineOutboundMessage {
  const member = snapshot.members.find((item) => item.userHash === userHash);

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

  const isSafe = member.count >= WEEKLY_MINIMUM;

  return buildFlexCard({
    eyebrow: "CHATPOL PP",
    title: `${member.name} (${member.count}/${WEEKLY_MINIMUM})`,
    altText: `CHATPOL PP: ${member.name} (${member.count}/${WEEKLY_MINIMUM}) - ${isSafe ? "Aman" : "Belum aman"}`,
    size: "kilo",
    bodyContents: [
      {
        type: "box",
        layout: "vertical",
        margin: "md",
        spacing: "xs",
        contents: [
          { type: "text", text: "Status", size: "sm", color: "#cbb4b9" },
          {
            type: "text",
            text: isSafe ? "Aman." : "Belum aman.",
            size: "sm",
            weight: "bold",
            color: isSafe ? "#7cc99a" : "#e89b6c",
          },
        ],
      },
    ],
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
    ["!chatpol", "Cek status grup minggu ini"],
    ["!saya", "Cek jumlah bubble kamu"],
    ["!rank", "Lihat urutan keaktifan grup"],
    ["!help", "Daftar perintah ini"],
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
      "Aturan",
      `Minimal ${WEEKLY_MINIMUM} bubble/minggu (Senin 00:00 - Minggu 23:59 WIB).`,
      false,
      "lg",
    ),
  ];

  return buildFlexCard({
    eyebrow: "CHATPOL PP HELP",
    title: "Daftar Perintah",
    altText: "CHATPOL PP Help: !chatpol, !saya, !rank, !help",
    bodyContents,
  });
}

export function weeklyReportFlexMessage(
  snapshot: ComplianceSnapshot,
  options?: { cacheBust?: string },
): LineOutboundMessage {
  const totals = complianceTotals(snapshot);
  const violators = totals.pending;
  const most = snapshot.members[0];
  const mostActive = most
    ? `${most.name} (${most.count}/${WEEKLY_MINIMUM})`
    : "Belum ada data";

  const violatorText = violators.length
    ? violators
        .map(
          (member, index) =>
            `${index + 1}. ${member.name} (${member.count}/${WEEKLY_MINIMUM})`,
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

  return buildFlexCard({
    eyebrow: "CHATPOL PP REPORT",
    title: formatPeriod(snapshot.period),
    altText: `CHATPOL PP Report (${formatPeriod(snapshot.period)})`,
    bodyContents,
    heroUrl: podiumImageUrl(snapshot, options?.cacheBust),
    detailUrl: signedDashboardUrl(snapshot.scopeHash),
  });
}
