import {
  complianceTotals,
  type ComplianceSnapshot,
  type MemberCompliance,
} from "@/lib/compliance";
import {
  CHATPOL_TIME_ZONE,
  formatDataTimestamp,
  formatPeriod,
  remainingLabel,
  WEEKLY_MINIMUM,
} from "@/lib/weekly";

const HEADER = "[🚨 CHATPOL PP]";
const SAFE_PREVIEW_LIMIT = 3;

const fullDate = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: CHATPOL_TIME_ZONE,
});

function dashboardUrl() {
  return process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "") || null;
}

function dashboardSection(label: string) {
  const url = dashboardUrl();
  return url ? `\n\n📊 ${label}\n${url}` : "";
}

function registryNote(snapshot: ComplianceSnapshot) {
  if (snapshot.registryComplete) return "";

  const known = snapshot.members.length;
  const reported = snapshot.reportedMemberCount;

  return `\n\nCatatan registry:\n${known}${
    reported == null ? "" : ` dari ${reported}`
  } anggota diketahui. Daftar anggota LINE belum lengkap.`;
}

function observationNote(snapshot: ComplianceSnapshot) {
  if (snapshot.enforced) return "";

  return [
    "",
    "",
    "Catatan:",
    "Periode ini masih observasi karena Chatpol PP mulai memantau di tengah minggu.",
    "Data tetap dihitung, tetapi belum digunakan untuk penindakan.",
  ].join("\n");
}

function personalObservationNote(member: MemberCompliance) {
  if (member.eligible) return "";

  return [
    "",
    "",
    "Catatan:",
    "Kamu masih dalam periode observasi.",
    "Data tetap dihitung, tetapi belum digunakan untuk penindakan.",
  ].join("\n");
}

function memberLines(members: MemberCompliance[], limit?: number) {
  const shown = limit == null ? members : members.slice(0, limit);
  const remainder = members.length - shown.length;

  return [
    ...shown.map((member) => `${member.name} — ${member.count}`),
    ...(remainder > 0 ? [`... dan ${remainder} lainnya`] : []),
  ].join("\n");
}

function mostAndLeast(snapshot: ComplianceSnapshot) {
  const most = snapshot.members[0];

  const least = [...snapshot.members].sort(
    (a, b) => a.count - b.count || a.name.localeCompare(b.name),
  )[0];

  return {
    most: most ? `${most.name} — ${most.count}` : "Belum ada data",
    least: least ? `${least.name} — ${least.count}` : "Belum ada data",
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

  const safe = visual.safe.length
    ? memberLines(visual.safe, SAFE_PREVIEW_LIMIT)
    : "Belum ada";

  const pending = visual.pending.length
    ? visual.pending
        .map(
          (member) =>
            `${member.name} — ${member.count} · kurang ${
              WEEKLY_MINIMUM - member.count
            }`,
        )
        .join("\n")
    : "Tidak ada";

  const leaders = mostAndLeast(snapshot);

  return (
    [
      HEADER,
      "Operasi Ketertiban Grup",
      "",
      "Periode",
      formatPeriod(snapshot.period),
      "Senin 00:00 – Minggu 23:59 WIB",
      "",
      "Batas wajib",
      `${WEEKLY_MINIMUM} bubble / minggu`,
      "",
      `🟢 AMAN — ${visual.safe.length} warga`,
      safe,
      "",
      `⚠️ BELUM MEMENUHI — ${visual.pending.length} warga`,
      pending,
      "",
      "👑 Paling Berisik",
      leaders.most,
      "",
      "💀 Paling Sepi",
      leaders.least,
      "",
      "⏳ Sisa waktu",
      remainingLabel(now, snapshot.period.endExclusive),
      "",
      "Data sampai",
      formatDataTimestamp(snapshot.lastDataAt ?? now),
    ].join("\n") +
    observationNote(snapshot) +
    registryNote(snapshot) +
    dashboardSection("Dashboard lengkap")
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
      "Pemeriksaan Warga",
      "",
      "Data anggota belum ditemukan.",
      "Kirim satu bubble lalu coba lagi.",
    ].join("\n");
  }

  const lines = [
    HEADER,
    "Pemeriksaan Warga",
    "",
    member.name,
    formatPeriod(snapshot.period),
    "",
    `${member.count} / ${WEEKLY_MINIMUM} bubble`,
    "",
  ];

  if (member.count >= WEEKLY_MINIMUM) {
    lines.push(
      "🟢 AMAN",
      "Kewajiban minggu ini telah dipenuhi.",
      "",
      `Surplus: +${member.count - WEEKLY_MINIMUM} bubble`,
    );
  } else {
    lines.push(
      "⚠️ BELUM MEMENUHI",
      `Kurang ${WEEKLY_MINIMUM - member.count} bubble.`,
      "",
      "Batas waktu:",
      `${fullDate.format(snapshot.period.endInclusive)} 23:59 WIB`,
    );
  }

  return lines.join("\n") + personalObservationNote(member);
}

export function rankMessage(snapshot: ComplianceSnapshot) {
  const medals = ["🥇", "🥈", "🥉"];

  const ranking = snapshot.members.length
    ? snapshot.members.map(
        (member, index) =>
          `${medals[index] ?? `${index + 1}.`} ${member.name} — ${member.count}`,
      )
    : ["Belum ada anggota yang tercatat minggu ini."];

  const total = snapshot.members.reduce(
    (sum, member) => sum + member.count,
    0,
  );

  return [
    HEADER,
    "Ranking Mingguan",
    "",
    formatPeriod(snapshot.period),
    "",
    ...ranking,
    "",
    `Total grup: ${total} bubble`,
  ].join("\n");
}

export function privacyMessage() {
  return [
    HEADER,
    "Privasi",
    "",
    "Yang disimpan:",
    "• waktu pesan",
    "• jenis bubble",
    "• identitas teknis grup/anggota",
    "• metadata idempotency & unsend",
    "",
    "Yang tidak disimpan:",
    "• isi teks",
    "• foto",
    "• sticker",
    "• audio",
    "• video",
    "• file",
    "",
    "Chatpol PP menghitung aktivitas,",
    "bukan membaca percakapan.",
  ].join("\n");
}

export function helpMessage() {
  return [
    HEADER,
    "Daftar Perintah",
    "",
    "!chatpol",
    "Status ketertiban grup minggu ini.",
    "",
    "!saya",
    "Cek progres bubble kamu.",
    "",
    "!rank",
    "Lihat ranking minggu berjalan.",
    "",
    "!privacy",
    "Lihat data yang disimpan Chatpol PP.",
    "",
    "!help",
    "Tampilkan daftar perintah.",
    "",
    "Periode audit:",
    "Senin 00:00 – Minggu 23:59 WIB",
    "",
    "Batas wajib:",
    `${WEEKLY_MINIMUM} bubble / minggu`,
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
  const leaders = mostAndLeast(snapshot);

  const summary = [
    HEADER,
    "HASIL OPERASI MINGGUAN",
    "",
    "Periode",
    formatPeriod(snapshot.period),
    "",
    `👮 Diperiksa: ${totals.checked} warga`,
    `🟢 Aman: ${totals.safe.length}`,
    `🔴 Pelanggar: ${violators.length}`,
  ];

  if (violators.length) {
    summary.push(
      "",
      "🔴 DAFTAR PELANGGAR",
      "",
      violators
        .map(
          (member, index) =>
            `${index + 1}. ${member.name} — ${
              member.count
            } / ${WEEKLY_MINIMUM}\n   Kekurangan: ${
              WEEKLY_MINIMUM - member.count
            }`,
        )
        .join("\n\n"),
    );
  } else {
    summary.push("", "🟢 Seluruh warga memenuhi kewajiban minggu ini.");
  }

  summary.push(
    "",
    "👑 Paling Berisik",
    leaders.most,
    "",
    "💀 Paling Sepi",
    leaders.least,
  );

  if (violators.length) {
    summary.push(
      "",
      "📜 PUTUSAN",
      `${violators.length} warga diserahkan kepada grup`,
      "untuk menerima sanksi.",
    );
  }

  return (
    summary.join("\n") +
    registryNote(snapshot) +
    dashboardSection("Lihat laporan lengkap")
  );
}
