"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { WeeklyComparisonChart } from "@/components/weekly-comparison-chart";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { DashboardStats } from "@/lib/stats";
import { cn } from "@/lib/utils";

export function AnalyticsSection({ stats }: { stats: DashboardStats }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const pendingMembers = stats.members.filter(
    (member) => member.status === "pending",
  );
  const observationMembers = stats.members.filter(
    (member) => member.status === "exempt",
  );
  const listMembers = stats.enforced ? pendingMembers : observationMembers;

  const selectedWeekLabel =
    stats.availableWeeks.find((w) => w.key === stats.selectedWeekKey)?.label ??
    stats.range;

  const deltaText =
    stats.change === null
      ? "Belum ada pembanding minggu sebelumnya"
      : `${stats.change >= 0 ? "+" : ""}${stats.change}% dibanding minggu sebelumnya`;

  function handleWeekChange(value: string | null) {
    if (!value || value === stats.selectedWeekKey) return;
    const currentKey = stats.availableWeeks[0]?.key;
    const target =
      value === currentKey
        ? "/#analitik"
        : `/?week=${encodeURIComponent(value)}#analitik`;
    startTransition(() => {
      router.push(target, { scroll: false });
    });
  }

  return (
    <section
      id="analitik"
      aria-labelledby="analytics-title"
      className="flex min-h-dvh flex-col bg-background lg:h-dvh lg:overflow-hidden"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6 lg:min-h-0 lg:py-7">
        {/* Section Header + Week Selector */}
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="analytics-title"
              className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
            >
              {stats.isCurrentWeek ? "Analitik Minggu Ini" : "Laporan Mingguan"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {stats.range} ·{" "}
              {stats.isCurrentWeek
                ? `Sisa waktu ${stats.countdown}`
                : stats.countdown}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {isPending ? (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
              >
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                Memuat...
              </span>
            ) : null}

            <Select
              value={stats.selectedWeekKey}
              onValueChange={handleWeekChange}
              disabled={isPending}
            >
              <SelectTrigger
                aria-label="Pilih periode minggu"
                className="min-h-10 min-w-48 bg-card tabular-nums"
              >
                <SelectValue placeholder="Pilih minggu">
                  {selectedWeekLabel}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                {stats.availableWeeks.map((week) => (
                  <SelectItem
                    key={week.key}
                    value={week.key}
                    className="tabular-nums"
                  >
                    {week.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </header>

        {/* Analytical Content (dimmed smoothly during week change transition) */}
        <div
          aria-busy={isPending}
          className={cn(
            "flex flex-1 flex-col gap-4 transition-opacity duration-200 lg:min-h-0",
            isPending && "pointer-events-none opacity-60",
          )}
        >
          {/* Summary Row: 3 Cards from Real Data */}
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="border-border/70 bg-card">
              <CardHeader className="pb-2">
                <CardDescription>Total Pesan</CardDescription>
                <CardTitle className="font-heading text-3xl tabular-nums">
                  {stats.total}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 text-xs text-muted-foreground">
                {deltaText}
              </CardContent>
            </Card>

            <Card className="border-border/70 bg-card">
              <CardHeader className="pb-2">
                <CardDescription>Kepatuhan</CardDescription>
                <CardTitle className="font-heading text-3xl tabular-nums">
                  {stats.safeCount} aman
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 text-xs text-muted-foreground">
                {stats.enforced
                  ? `${stats.pendingCount} warga belum memenuhi batas`
                  : `${stats.exemptCount} warga dalam masa observasi`}
              </CardContent>
            </Card>

            <Card className="border-border/70 bg-card">
              <CardHeader className="pb-2">
                <CardDescription>Hari Paling Ramai</CardDescription>
                <CardTitle className="font-heading text-3xl">
                  {stats.peak.value > 0 ? stats.peak.day : "Belum ada"}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 text-xs text-muted-foreground">
                {stats.peak.value > 0
                  ? `${stats.peak.value} pesan`
                  : "Belum ada aktivitas"}
              </CardContent>
            </Card>
          </div>

          {/* Main Analytical Area: 2-Week Comparison Bar Chart (7 cols) + Scrollable Compliance List (5 cols) */}
          <div className="grid flex-1 gap-4 lg:min-h-0 lg:grid-cols-12">
            <WeeklyComparisonChart
              data={stats.week}
              isCurrentWeek={stats.isCurrentWeek}
            />

            <Card className="flex flex-col border-border/70 bg-card lg:col-span-5 lg:min-h-0">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="font-heading text-lg">
                    {stats.enforced ? "Belum Aman" : "Progres Observasi"}
                  </CardTitle>
                  <Badge variant="secondary" className="tabular-nums">
                    {listMembers.length} warga
                  </Badge>
                </div>
                <CardDescription>
                  {stats.enforced
                    ? stats.isCurrentWeek
                      ? `Menuju batas minimal ${stats.minimum} pesan sebelum Minggu 23:59 WIB.`
                      : `Warga di bawah batas minimal ${stats.minimum} pesan pada minggu ini.`
                    : "Data dihitung, penindakan berlaku mulai periode penuh berikutnya."}
                </CardDescription>
              </CardHeader>

              <CardContent
                data-lenis-prevent
                className="theater-scroll flex-1 overflow-y-auto overscroll-contain pt-2 pb-4 lg:min-h-0"
              >
                {listMembers.length > 0 ? (
                  <ul
                    className="space-y-3.5"
                    aria-label={
                      stats.enforced
                        ? "Warga belum memenuhi target"
                        : "Progres warga dalam observasi"
                    }
                  >
                    {listMembers.map((member) => {
                      const remaining = Math.max(
                        0,
                        stats.minimum - member.count,
                      );
                      const pct = Math.min(
                        100,
                        Math.round((member.count / stats.minimum) * 100),
                      );
                      return (
                        <li key={member.userHash} className="space-y-1.5">
                          <div className="flex items-baseline justify-between gap-2 text-sm">
                            <span className="truncate font-medium text-foreground">
                              {member.name}
                            </span>
                            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                              {member.count}/{stats.minimum} pesan
                              {stats.enforced ? ` · kurang ${remaining}` : ""}
                            </span>
                          </div>
                          <Progress
                            value={pct}
                            aria-label={`Progres ${member.name}: ${member.count} dari ${stats.minimum} pesan`}
                          />
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="flex h-full min-h-32 flex-col items-center justify-center text-center">
                    <p className="font-medium text-foreground">
                      Semua warga sudah aman
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Tidak ada anggota yang berada di bawah {stats.minimum}{" "}
                      pesan pada minggu ini.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Footer with honest status & registry note */}
        <footer className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-muted-foreground">
          <p>
            Chatpol PP · {stats.isDemo ? "Data demo" : "Data langsung"} · Isi
            chat tidak disimpan
          </p>
          <p>
            {!stats.registryComplete
              ? `Registry: ${stats.members.length}${
                  stats.reportedMemberCount == null
                    ? ""
                    : ` dari ${stats.reportedMemberCount}`
                } anggota terdata · `
              : ""}
            {stats.lastEventLabel}
          </p>
        </footer>
      </div>
    </section>
  );
}
