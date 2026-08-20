import { getDashboardStats } from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function Home() {
  const stats = await getDashboardStats();
  const maximumActivity = Math.max(...stats.week.map((day) => day.value), 1);
  const pendingMembers = stats.members.filter((member) => member.status === "pending");
  const safeMembers = stats.members.filter((member) => member.status === "safe");
  const observationMembers = stats.members.filter((member) => member.status === "exempt");
  const orderedMembers = [...stats.members].sort(
    (first, second) => second.count - first.count || first.name.localeCompare(second.name, "id"),
  );
  const mostActive = orderedMembers[0];
  const leastActive = orderedMembers[orderedMembers.length - 1];
  const activitySummary = stats.week.map((day) => `${day.day} ${day.value}`).join(", ");

  return (
    <div className="app-shell">
      <header className="top-app-bar">
        <a className="brand" href="#main-content" aria-label="Chatpol PP, ke konten utama">
          <span className="brand-monogram" aria-hidden="true">PP</span>
          <span className="brand-copy">
            <strong>Chatpol PP</strong>
            <span>Operasi Ketertiban Grup</span>
          </span>
        </a>
        <p className="privacy-status">
          <span className="status-dot status-dot--safe" aria-hidden="true" />
          Isi chat tidak disimpan
        </p>
      </header>

      <main id="main-content" className="dashboard">
        <header className="page-header">
          <div className="page-heading">
            <p className="group-label">{stats.scopeName}</p>
            <h1>Operasi Ketertiban Grup</h1>
            <p className="period-label">{stats.range}</p>
            <p className="period-boundary">Senin 00:00 – Minggu 23:59 WIB</p>
          </div>
          <aside className={`period-state ${stats.enforced ? "period-state--active" : "period-state--observation"}`} aria-label="Status periode">
            <p className="period-state__label">{stats.enforced ? "Status minggu berjalan" : "Status periode"}</p>
            <strong>{stats.enforced ? `${stats.pendingCount} belum memenuhi` : "Periode observasi"}</strong>
            <span>{stats.enforced ? `${stats.countdown} tersisa` : "Penindakan belum berlaku minggu ini"}</span>
          </aside>
        </header>

        {!stats.registryComplete && (
          <aside className="info-banner" role="status" aria-label="Keterbatasan registry anggota">
            <div>
              <strong>Registry anggota terbatas</strong>
              <p>
                {stats.members.length}{stats.reportedMemberCount == null ? "" : ` dari ${stats.reportedMemberCount}`} anggota diketahui.
                Anggota yang belum teridentifikasi tidak ditebak.
              </p>
            </div>
          </aside>
        )}

        <section className="priority-layout" aria-label="Status kepatuhan utama">
          <article className="section-surface priority-section" aria-labelledby="priority-title">
            <div className="section-heading">
              <div>
                <p className="section-overline">Prioritas pemeriksaan</p>
                <h2 id="priority-title">{stats.enforced ? "Belum memenuhi" : "Periode observasi"}</h2>
                <p>
                  {stats.enforced
                    ? `Warga di bawah batas ${stats.minimum} bubble. Status ini belum merupakan pelanggaran final.`
                    : "Aktivitas tetap dihitung, tetapi penindakan baru berlaku pada periode penuh berikutnya."}
                </p>
              </div>
              <span className="freshness-label">{stats.lastEventLabel}</span>
            </div>

            {stats.enforced ? (
              pendingMembers.length ? (
                <ul className="member-list" aria-label="Warga belum memenuhi">
                  {pendingMembers.map((member) => {
                    const remaining = Math.max(0, stats.minimum - member.count);
                    return (
                      <li className="member-row member-row--warning" key={member.userHash}>
                        <div className="member-identity">
                          <strong>{member.name}</strong>
                          <span>Kurang {remaining} bubble</span>
                        </div>
                        <div className="member-progress">
                          <div className="progress-label">
                            <span>Progres mingguan</span>
                            <strong>{member.count} / {stats.minimum}</strong>
                          </div>
                          <progress
                            max={stats.minimum}
                            value={Math.min(member.count, stats.minimum)}
                            aria-label={`Progres ${member.name}: ${member.count} dari ${stats.minimum} bubble`}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="empty-state empty-state--safe" role="status">
                  <strong>Seluruh warga yang eligible sudah aman</strong>
                  <p>Tidak ada warga yang berada di bawah batas saat ini.</p>
                </div>
              )
            ) : (
              <div className="observation-state">
                <strong>Penindakan belum berlaku minggu ini</strong>
                <p>Data di bawah adalah progres sementara, bukan daftar pelanggar.</p>
                {observationMembers.length > 0 && (
                  <ul className="compact-member-list" aria-label="Progres warga dalam observasi">
                    {observationMembers.map((member) => (
                      <li key={member.userHash}>
                        <span>{member.name}</span>
                        <strong>{member.count} / {stats.minimum}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </article>

          <aside className="summary-pane" aria-labelledby="summary-title">
            <div className="summary-pane__heading">
              <p className="section-overline">Ringkasan periode</p>
              <h2 id="summary-title">Menuju {stats.minimum}</h2>
            </div>
            <dl className="summary-list">
              <div><dt>Aman</dt><dd>{stats.safeCount}</dd></div>
              <div><dt>{stats.enforced ? "Belum memenuhi" : "Observasi"}</dt><dd>{stats.enforced ? stats.pendingCount : stats.exemptCount}</dd></div>
              <div><dt>Total aktivitas</dt><dd>{stats.total}</dd></div>
            </dl>
            <div className="countdown-block">
              <span>Sisa waktu periode</span>
              <strong>{stats.countdown}</strong>
            </div>
            {stats.enforced && observationMembers.length > 0 && (
              <p className="supporting-note">{observationMembers.length} warga masih dalam observasi dan belum dinilai.</p>
            )}
          </aside>
        </section>

        <section className="section-surface safe-section" aria-labelledby="safe-title">
          <div className="section-heading section-heading--compact">
            <div><p className="section-overline">Status terpenuhi</p><h2 id="safe-title">Aman</h2></div>
            <span className="count-label">{safeMembers.length} warga</span>
          </div>
          {safeMembers.length ? (
            <ul className="safe-list" aria-label="Warga aman">
              {safeMembers.map((member) => (
                <li key={member.userHash}>
                  <span className="status-dot status-dot--safe" aria-hidden="true" />
                  <strong>{member.name}</strong>
                  <span>{member.count} / {stats.minimum} bubble</span>
                </li>
              ))}
            </ul>
          ) : <p className="section-empty-copy">Belum ada warga yang mencapai batas minggu ini.</p>}
        </section>

        <section className="analytics-layout" aria-label="Aktivitas dan ranking minggu ini">
          <article className="section-surface activity-section" aria-labelledby="activity-title">
            <div className="section-heading section-heading--compact">
              <div><p className="section-overline">Aktivitas minggu ini</p><h2 id="activity-title">Bubble per hari</h2></div>
              <span className="count-label">Total {stats.total}</span>
            </div>
            <figure className="activity-figure">
              <div className="activity-chart" role="img" aria-label={`Aktivitas harian: ${activitySummary}. Puncak ${stats.peak.day}, ${stats.peak.value} bubble.`}>
                {stats.week.map((item) => {
                  const isPeak = item.value === stats.peak.value && stats.peak.value > 0;
                  return (
                    <div className={`activity-bar ${isPeak ? "activity-bar--peak" : ""}`} key={item.day}>
                      <span className="activity-bar__value">{item.value}</span>
                      <i style={{ height: `${Math.max(3, (item.value / maximumActivity) * 100)}%` }} aria-hidden="true" />
                      <span className="activity-bar__day">{item.day}</span>
                    </div>
                  );
                })}
              </div>
              <figcaption><strong>{stats.peak.day}</strong> paling aktif dengan {stats.peak.value} bubble.</figcaption>
            </figure>
          </article>

          <article className="section-surface ranking-section" aria-labelledby="ranking-title">
            <div className="section-heading section-heading--compact">
              <div><p className="section-overline">Statistik pendukung</p><h2 id="ranking-title">Ranking</h2></div>
            </div>
            {stats.leaders.length ? (
              <ol className="ranking-list">
                {stats.leaders.map((leader) => (
                  <li key={`${leader.rank}-${leader.name}`}>
                    <span className="rank-number">{leader.rank}</span>
                    <strong>{leader.name}</strong>
                    <span>{leader.count} bubble</span>
                  </li>
                ))}
              </ol>
            ) : <p className="section-empty-copy">Belum ada aktivitas untuk diranking.</p>}
          </article>
        </section>

        <section className="supporting-insights" aria-label="Aktivitas tertinggi dan terendah">
          <div><span>Paling Berisik</span><strong>{mostActive ? `${mostActive.name} · ${mostActive.count} bubble` : "Belum ada data"}</strong></div>
          <div><span>Paling Sepi</span><strong>{leastActive ? `${leastActive.name} · ${leastActive.count} bubble` : "Belum ada data"}</strong></div>
        </section>

        <aside className="privacy-note">
          <div>
            <strong>Penghitungan privacy-first</strong>
            <p>Chatpol PP menyimpan metadata minimum untuk menghitung aktivitas, idempotency, dan unsend—bukan isi percakapan.</p>
          </div>
          <span>Asia/Jakarta · Senin–Minggu</span>
        </aside>
      </main>

      <footer className="page-footer">
        <p>Chatpol PP · {stats.isDemo ? "data demo" : "data langsung"}</p>
        <p>{stats.lastEventLabel}{stats.redeliveryCount ? ` · ${stats.redeliveryCount} duplikat ditangani` : ""}</p>
      </footer>
    </div>
  );
}
