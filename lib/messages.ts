import { complianceTotals, type ComplianceSnapshot } from "@/lib/compliance";
import { CHATPOL_TIME_ZONE, formatDataTimestamp, formatPeriod, remainingLabel, WEEKLY_MINIMUM } from "@/lib/weekly";

const date = new Intl.DateTimeFormat("id-ID", { weekday:"long",day:"numeric",month:"long",timeZone:CHATPOL_TIME_ZONE });

function registryNote(snapshot: ComplianceSnapshot) {
  if (snapshot.registryComplete) return "";
  const known = snapshot.members.length;
  const reported = snapshot.reportedMemberCount;
  return `\n\nℹ️ Registry terbatas: ${known}${reported == null ? "" : ` dari ${reported}`} anggota diketahui. Akun LINE ini tidak memberi daftar anggota lengkap.`;
}

export function chatpolMessage(snapshot: ComplianceSnapshot, now = new Date()) {
  const totals = complianceTotals(snapshot);
  const safe = totals.safe.length ? totals.safe.map((m) => `${m.name} — ${m.count}`).join("\n") : "Belum ada";
  const pending = totals.pending.length ? totals.pending.map((m) => `${m.name} — ${m.count} · kurang ${WEEKLY_MINIMUM-m.count}`).join("\n") : "Tidak ada";
  const exempt = totals.exempt.length ? `\n\n🟡 EXEMPT / OBSERVASI\n${totals.exempt.map((m) => `${m.name} — ${m.count}`).join("\n")}` : "";
  const most = snapshot.members[0];
  const least = [...snapshot.members].sort((a,b) => a.count-b.count || a.name.localeCompare(b.name))[0];
  return [
    "🚨 CHATPOL PP","Operasi Ketertiban Grup","",`Periode: ${formatPeriod(snapshot.period)}`,
    "Senin 00:00 – Minggu 23:59 WIB","",`Batas wajib: ${WEEKLY_MINIMUM} bubble / minggu`,"",
    snapshot.enforced ? `🟢 AMAN\n${safe}\n\n⚠️ BELUM MEMENUHI\n${pending}` : "🟡 PERIODE OBSERVASI\nPenindakan belum berlaku.",
    exempt, "", `👑 Paling Berisik\n${most ? `${most.name} — ${most.count}` : "Belum ada data"}`,
    "", `💀 Paling Sepi\n${least ? `${least.name} — ${least.count}` : "Belum ada data"}`,
    "", `⏳ Sisa waktu\n${remainingLabel(now,snapshot.period.endExclusive)}`,
    "", `Data sampai:\n${formatDataTimestamp(snapshot.lastDataAt ?? now)}`,
  ].join("\n") + registryNote(snapshot);
}

export function personalMessage(snapshot: ComplianceSnapshot, userHash: string) {
  const member = snapshot.members.find((item) => item.userHash === userHash);
  if (!member) return "🪪 PEMERIKSAAN WARGA\n\nData anggota belum ditemukan. Kirim satu bubble lalu coba lagi.";
  const base = ["🪪 PEMERIKSAAN WARGA","",member.name,formatPeriod(snapshot.period),"",`${member.count} / ${WEEKLY_MINIMUM} bubble`,""];
  if (!member.eligible) {
    base.push("🟡 EXEMPT / OBSERVASI","Belum dikenai penindakan minggu ini.","",`Mulai eligible: ${date.format(member.eligibleFrom)}`);
  } else if (member.count >= WEEKLY_MINIMUM) {
    base.push("🟢 AMAN","Kewajiban telah dipenuhi.","",`Kelebihan: +${member.count-WEEKLY_MINIMUM} bubble`);
  } else {
    base.push("⚠️ BELUM MEMENUHI",`Kurang ${WEEKLY_MINIMUM-member.count} bubble.`,"",`Batas waktu:\n${date.format(snapshot.period.endInclusive)}\n23:59 WIB`);
  }
  return base.join("\n");
}

export function rankMessage(snapshot: ComplianceSnapshot) {
  if (!snapshot.members.length) return "Belum ada anggota yang tercatat minggu ini 👀";
  return [
    `🏆 RANK CHATPOL · ${formatPeriod(snapshot.period)}`,
    ...snapshot.members.map((member,index) => `${index+1}. ${member.name} — ${member.count}`),
    "","Kalender Senin–Minggu WIB · isi chat tidak disimpan.",
  ].join("\n");
}

export function weeklyReportMessage(snapshot: ComplianceSnapshot) {
  const totals = complianceTotals(snapshot);
  const violators = totals.pending;
  const most = snapshot.members[0];
  const least = [...snapshot.members].sort((a,b) => a.count-b.count || a.name.localeCompare(b.name))[0];
  const list = violators.length
    ? violators.map((m,i) => `${i+1}. ${m.name}\n   ${m.count} / ${WEEKLY_MINIMUM} bubble\n   Kekurangan: ${WEEKLY_MINIMUM-m.count}`).join("\n\n")
    : "Tidak ada. Seluruh warga memenuhi kewajiban.";
  return [
    "🚨 HASIL OPERASI MINGGUAN","CHATPOL PP","",`Periode: ${formatPeriod(snapshot.period)}`,"",
    `👮 ${totals.checked} warga diperiksa`,`🟢 ${totals.safe.length} memenuhi kewajiban`,`🔴 ${violators.length} melanggar`,"",
    "DAFTAR PELANGGAR","",list,"",`🏆 Warga Paling Aktif\n${most ? `${most.name} — ${most.count} bubble` : "Belum ada data"}`,
    "",`🪦 Warga Paling Sepi\n${least ? `${least.name} — ${least.count} bubble` : "Belum ada data"}`,
    "",violators.length ? `Putusan:\n${violators.length} warga diserahkan kepada grup\nuntuk menerima sanksi.` : "Putusan:\nSeluruh warga dinyatakan aman.",
  ].join("\n") + registryNote(snapshot);
}
