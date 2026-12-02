"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import { WeeklyComparisonChart } from "@/components/weekly-comparison-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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

const MOBILE_INITIAL_ITEMS = 5;

export function AnalyticsSection({
  stats,
  accessToken,
  adminKey,
  selectedScopeHash,
}: {
  stats: DashboardStats;
  accessToken?: string;
  adminKey?: string;
  selectedScopeHash?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showAllMembers, setShowAllMembers] = useState(false);
  const [rightTab, setRightTab] = useState<"compliance" | "residivis">("compliance");

  const pendingMembers = stats.members.filter(
    (member) => member.status === "pending",
  );
  const observationMembers = stats.members.filter(
    (member) => member.status === "exempt",
  );
  const listMembers = stats.enforced ? pendingMembers : observationMembers;
  const activeCount =
    rightTab === "compliance" ? listMembers.length : stats.repeatViolators.length;
  const hasMoreMembers = activeCount > MOBILE_INITIAL_ITEMS;

  const selectedWeekLabel =
    stats.availableWeeks.find((w) => w.key === stats.selectedWeekKey)?.label ??
    stats.range;

  const deltaText =
    stats.change === null
      ? "Belum ada pembanding minggu sebelumnya"
      : `${stats.change >= 0 ? "+" : ""}${stats.change}% dibanding minggu sebelumnya`;

  function handleWeekChange(value: string | null) {
    if (!value || value === stats.selectedWeekKey) return;
    setShowAllMembers(false);
    const currentKey = stats.availableWeeks[0]?.key;
    const params = new URLSearchParams();
    if (accessToken) params.set("t", accessToken);
    if (adminKey) params.set("admin", adminKey);
    if (selectedScopeHash) params.set("scope", selectedScopeHash);
    if (value !== currentKey) params.set("week", value);
    const query = params.toString();
    const target = query ? `/?${query}#analitik` : "/#analitik";
    startTransition(() => {
      router.push(target, { scroll: false });
    });
  }

  return (
    <section
      id="analitik"
      aria-labelledby="analytics-title"
      className="flex flex-col bg-background lg:h-dvh lg:overflow-hidden"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 pt-16 pb-6 sm:px-6 lg:min-h-0 lg:pt-16 lg:pb-6">
        {/* Section Header + Week Selector */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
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

          <div className="flex w-full items-center gap-2.5 sm:w-auto">
            {isPending ? (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground"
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
                className="min-h-10 w-full bg-card tabular-nums sm:w-auto sm:min-w-48"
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
          <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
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

          {/* Weekly Fun Titles Strip (Kalong, Pejuang Deadline, Langganan Sidang) */}
          {stats.weeklyTitles.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {stats.weeklyTitles.map((item) => (
                <div
                  key={item.title}
                  className="inline-flex items-center gap-2 rounded-lg border border-border/70 bg-card px-3 py-1.5 text-xs"
                >
                  <span className="font-semibold text-primary">{item.title}</span>
                  <span className="font-medium text-foreground">{item.holder}</span>
                  <span className="text-muted-foreground">· {item.detail}</span>
                </div>
              ))}
            </div>
          ) : null}

          {/* Main Analytical Area: 2-Week Comparison Line Chart (7 cols) + Compliance / Residivis Card (5 cols) */}
          <div className="grid flex-1 gap-4 lg:min-h-0 lg:grid-cols-12">
            <WeeklyComparisonChart
              data={stats.week}
              isCurrentWeek={stats.isCurrentWeek}
            />

            <Card className="flex flex-col border-border/70 bg-card lg:col-span-5 lg:min-h-0">
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={rightTab === "compliance" ? "secondary" : "ghost"}
                      onClick={() => {
                        setRightTab("compliance");
                        setShowAllMembers(false);
                      }}
                      className="h-8 px-2.5 text-xs font-semibold"
                    >
                      {stats.enforced ? "Belum Aman" : "Observasi"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={rightTab === "residivis" ? "secondary" : "ghost"}
                      onClick={() => {
                        setRightTab("residivis");
                        setShowAllMembers(false);
                      }}
                      className="h-8 px-2.5 text-xs font-semibold"
                    >
                      Residivis
                    </Button>
                  </div>
                  <Badge variant="secondary" className="tabular-nums">
                    {activeCount} warga
                  </Badge>
                </div>
                <CardDescription>
                  {rightTab === "residivis"
                    ? "Diurutkan dari warga yang paling sering melanggar batas mingguan."
                    : !stats.complianceEnabled
                      ? "Batas minimal pesan sedang dinonaktifkan untuk grup ini."
                      : stats.enforced
                        ? stats.isCurrentWeek
                          ? `Menuju batas minimal ${stats.minimum} pesan sebelum Minggu 23:59 WIB.`
                          : `Warga di bawah batas minimal ${stats.minimum} pesan pada minggu ini.`
                        : "Data dihitung, penindakan berlaku mulai periode penuh berikutnya."}
                </CardDescription>
              </CardHeader>

              <CardContent
                data-lenis-prevent
                className="theater-scroll flex-1 pt-2 pb-4 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain"
              >
                {rightTab === "residivis" ? (
                  stats.repeatViolators.length > 0 ? (
                    <ol
                      className="space-y-2.5"
                      aria-label="Daftar warga paling sering melanggar"
                    >
                      {stats.repeatViolators.map((item, index) => (
                        <li
                          key={item.userHash}
                          className={cn(
                            "items-center justify-between gap-3 py-0.5 text-sm",
                            !showAllMembers && index >= MOBILE_INITIAL_ITEMS
                              ? "hidden lg:flex"
                              : "flex",
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold tabular-nums text-muted-foreground">
                              {index + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-foreground">
                                {item.name}
                              </p>
                              {item.pendingPunishments > 0 ? (
                                <p className="text-xs text-primary">
                                  {item.pendingPunishments} hukuman belum lunas
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <span className="shrink-0 font-bold tabular-nums text-foreground">
                            {item.violationCount}x
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <div className="flex min-h-24 flex-col items-center justify-center text-center lg:h-full">
                      <p className="font-medium text-foreground">
                        Belum ada catatan pelanggar
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Daftar residivis akan terisi otomatis setiap minggu selesai.
                      </p>
                    </div>
                  )
                ) : listMembers.length > 0 ? (
                  <ul
                    className="space-y-3.5"
                    aria-label={
                      stats.enforced
                        ? "Warga belum memenuhi target"
                        : "Progres warga dalam observasi"
                    }
                  >
                    {listMembers.map((member, index) => {
                      const remaining = Math.max(
                        0,
                        stats.minimum - member.count,
                      );
                      const pct = Math.min(
                        100,
                        Math.round((member.count / stats.minimum) * 100),
                      );
                      return (
                        <li
                          key={member.userHash}
                          className={cn(
                            "space-y-1.5",
                            !showAllMembers && index >= MOBILE_INITIAL_ITEMS
                              ? "hidden lg:block"
                              : "block",
                          )}
                        >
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
                  <div className="flex min-h-24 flex-col items-center justify-center text-center lg:h-full">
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

              {hasMoreMembers ? (
                <CardFooter className="pt-0 pb-3 lg:hidden">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAllMembers((prev) => !prev)}
                    className="min-h-10 w-full gap-1.5 text-muted-foreground hover:text-foreground"
                  >
                    {showAllMembers ? (
                      <>
                        Sembunyikan
                        <ChevronUp className="size-4" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        Tampilkan semua ({activeCount})
                        <ChevronDown className="size-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                </CardFooter>
              ) : null}
            </Card>
          </div>
        </div>

        {/* Footer with honest status & registry note */}
        <footer className="flex flex-col items-center justify-center gap-1.5 pt-2 text-center text-xs text-muted-foreground sm:flex-row sm:flex-wrap sm:justify-between sm:gap-2 sm:text-left">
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
