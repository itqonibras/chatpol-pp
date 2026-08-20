import { getDashboardStats } from "@/lib/stats";

export const dynamic="force-dynamic";

export default async function Home() {
  const stats=await getDashboardStats();
  const maxDay=Math.max(...stats.week.map((day)=>day.value),1);
  const warnings=stats.members.filter((member)=>member.status==="pending");
  const exempt=stats.members.filter((member)=>member.status==="exempt");
  return <main className="shell">
    <header className="topbar">
      <a className="brand" href="#top"><span className="brand-mark">PP</span><span><strong>Chatpol PP</strong><small>Operasi Ketertiban Grup</small></span></a>
      <div className="privacy-pill"><span/>Isi chat tidak disimpan</div>
    </header>
    <section className="hero compliance-hero" id="top">
      <div><p className="eyebrow">{stats.scopeName} · {stats.range}</p><h1>Status warga<br/><em>minggu ini.</em></h1>
        <p className="hero-copy">Minimum {stats.minimum} bubble per minggu kalender. Belum memenuhi bukan pelanggar sampai periode berakhir.</p></div>
      <aside className={`total-card ${stats.enforced?"":"observation"}`}><span>{stats.enforced?"Belum mencapai batas":"Periode observasi"}</span><strong>{stats.enforced?stats.pendingCount:"—"}</strong>
        <p>{stats.enforced?`${stats.safeCount} aman · ${stats.exemptCount} exempt`:"Penindakan belum berlaku"}</p><small>⏳ {stats.countdown} tersisa</small></aside>
    </section>
    {!stats.registryComplete&&<div className="registry-warning">Registry LINE terbatas: {stats.members.length}{stats.reportedMemberCount==null?"":` dari ${stats.reportedMemberCount}`} anggota diketahui. Anggota tak dikenal tidak ditebak.</div>}
    <section className="status-grid">
      <article className="panel warning-panel"><div className="panel-head"><div><p className="kicker">Prioritas patroli</p><h2>Belum memenuhi</h2></div><span className="live"><i/>{stats.lastEventLabel}</span></div>
        <div className="compliance-list">{warnings.map((member)=><div className="compliance-row" key={member.userHash}><div><strong>{member.name}</strong><span>{member.count} / {stats.minimum} bubble</span></div><b>kurang {stats.minimum-member.count}</b><div className="progress"><i style={{width:`${Math.min(100,member.count/stats.minimum*100)}%`}}/></div></div>)}
          {!warnings.length&&<div className="empty"><b>Semua warga aman</b><span>Tidak ada yang berada di bawah batas saat ini.</span></div>}</div>
        {exempt.length>0&&<p className="exempt-note">🟡 {exempt.length} warga masih exempt / observasi.</p>}
      </article>
      <article className="panel summary-panel"><p className="kicker">Pemeriksaan minggu ini</p><h2>{stats.safeCount} aman</h2><div className="summary-numbers"><div><b>{stats.minimum}</b><span>batas wajib</span></div><div><b>{stats.total}</b><span>total bubble</span></div></div><p>Periode selalu Senin 00:00 sampai Minggu 23:59 WIB.</p></article>
    </section>
    <section className="content-grid supporting">
      <article className="panel leaderboard"><div className="panel-head"><div><p className="kicker">Statistik pendukung</p><h2>Leaderboard</h2></div></div><div className="leader-list">{stats.leaders.map((leader)=><div className="leader" key={leader.name}><span className={`avatar ${leader.color}`}>{leader.name.slice(0,1)}</span><div className="leader-main"><div><strong>{leader.name}</strong><span>{leader.count} bubble</span></div><div className="meter"><i style={{width:`${leader.share}%`}}/></div></div><b className={leader.rank<=3?"rank top":"rank"}>#{leader.rank}</b></div>)}</div></article>
      <article className="panel activity"><div className="panel-head"><div><p className="kicker">Kalender minggu ini</p><h2>Aktivitas harian</h2></div></div><div className="chart">{stats.week.map((item)=><div className="bar-wrap" key={item.day}><span>{item.value}</span><i style={{height:`${Math.max(10,item.value/maxDay*100)}%`}}/><small>{item.day}</small></div>)}</div><div className="peak"><span>⚡</span><p><b>{stats.peak.day} paling ramai</b><small>{stats.peak.value} bubble terkirim</small></p></div></article>
    </section>
    <section className="privacy-strip"><div className="lock">⌁</div><div><p className="kicker">Privacy-first</p><h2>Isi percakapan tetap privat.</h2></div><p>Hanya metadata minimum untuk hitung, identitas anggota/grup, waktu, tipe pesan, idempotency, dan unsend. Konten pesan tidak disimpan.</p></section>
    <footer><p>Chatpol PP <span>·</span> {stats.isDemo?"data demo":"data langsung"}{stats.redeliveryCount?` · ${stats.redeliveryCount} duplikat ditangani`:""}</p><p>Asia/Jakarta · Senin–Minggu</p></footer>
  </main>;
}
