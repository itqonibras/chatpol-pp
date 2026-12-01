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

export function podiumImageUrl(snapshot: ComplianceSnapshot) {
  const base = dashboardUrl();
  if (!base || !base.startsWith("https://")) return null;
  const params = new URLSearchParams({
    scope: snapshot.scopeHash,
    week: snapshot.period.key,
  });
  return `${base}/api/og/podium?${params.toString()}`;
}

export function weeklyReportFlexMessage(
  snapshot: ComplianceSnapshot,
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
  const heroUrl = podiumImageUrl(snapshot);
  const url = dashboardUrl();

  const bodyContents: Array<Record<string, unknown>> = [
    {
      type: "text",
      text: "CHATPOL PP REPORT",
      size: "xs",
      weight: "bold",
      color: "#e0b45a",
    },
    {
      type: "text",
      text: formatPeriod(snapshot.period),
      size: "lg",
      weight: "bold",
      color: "#faf3ea",
      margin: "xs",
    },
    {
      type: "box",
      layout: "vertical",
      margin: "lg",
      spacing: "xs",
      contents: [
        {
          type: "text",
          text: "Paling Aktif",
          size: "xs",
          color: "#cbb4b9",
        },
        {
          type: "text",
          text: mostActive,
          size: "sm",
          weight: "bold",
          color: "#faf3ea",
          wrap: true,
        },
      ],
    },
    {
      type: "box",
      layout: "vertical",
      margin: "md",
      spacing: "xs",
      contents: [
        {
          type: "text",
          text: "Pelanggar",
          size: "xs",
          color: "#cbb4b9",
        },
        {
          type: "text",
          text: violatorText,
          size: "sm",
          color: "#faf3ea",
          wrap: true,
        },
      ],
    },
  ];

  if (note) {
    bodyContents.push({
      type: "text",
      text: note,
      size: "xs",
      color: "#cbb4b9",
      wrap: true,
      margin: "md",
    });
  }

  const bubble: Record<string, unknown> = {
    type: "bubble",
    size: "mega",
    body: {
      type: "box",
      layout: "vertical",
      backgroundColor: "#15070b",
      paddingAll: "18px",
      contents: bodyContents,
    },
  };

  if (heroUrl) {
    bubble.hero = {
      type: "image",
      url: heroUrl,
      size: "full",
      aspectRatio: "20:11",
      aspectMode: "cover",
    };
  }

  if (url && url.startsWith("https://")) {
    bubble.footer = {
      type: "box",
      layout: "vertical",
      backgroundColor: "#15070b",
      paddingAll: "14px",
      paddingTop: "0px",
      contents: [
        {
          type: "button",
          style: "primary",
          color: "#e0b45a",
          height: "sm",
          action: {
            type: "uri",
            label: "Lihat Detail",
            uri: url,
          },
        },
      ],
    };
  }

  return {
    type: "flex",
    altText: `CHATPOL PP Report (${formatPeriod(snapshot.period)})`,
    contents: bubble,
  };
}
